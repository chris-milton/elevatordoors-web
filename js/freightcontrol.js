'use strict';

// The freight doors' controller, on the car, and the landing's own: what runs
// the landing door, the gate and the retiring cam, and in what order.
//
// Opening, the cam is let fall, which unlocks the landing door; that opens, and
// once it is two thirds open the gate follows. Closing, a buzzer sounds first
// for five seconds and goes on till the landing door is shut; the gate closes,
// and once it is two thirds shut the landing door follows. The cam stays down, and
// that door unlocked, till the car is called to run: then it is lifted, and the
// interlock goes home. The elevator code asks for all of that but the cam's part
// where doors close by themselves. Kept closing by a hand on the button they
// need neither the wait nor the turns, but let go of it and they open again.
//
// Each motor's drive goes by how far its encoder says it has come: full speed,
// slower into the last of the way, and a light pull to hold it at either end.
const FreightControl = (() => {
  const { BiParting, CarGate } = Freight;
  const { min, max, abs, sign } = Math;
  // Full speed, along the chain: 60 Hz.
  const Full = { door: 0.36, gate: 0.72 };
  // The last of the way: this much of it slowing, and this much at the low speed.
  const Slowing = 0.1, Low = 0.1, Limit = 0.006;
  // How much speed is put on and taken off in a second, as shares of full.
  const Gaining = 1.3, Losing = 2.6;
  // Held at either end with this share of the motors' rating.
  const Hold = 0.25;
  // Open and a close called for, it waits this long once the doorway is clear;
  // and blocked for this long in all, it nudges.
  const Dwell = 1, NudgeAfter = 20;
  // No farther on than this in this long, with its motor driven, is a stall.
  const Progress = 0.004, StallTime = 1.1;
  // The lock has this long to open.
  const UnlockTime = 2.5;
  // As far open as this, the landing door has been pulled open, not just at.
  const Ajar = 0.05;

  return class FreightControl {
    static Full = Full;
    static Settings = {
      doorOpen: 99, doorClose: 99, gateOpen: 99, gateClose: 85, low: 50, nudging: 50, torque: 60,
      warning: 5, buzzer: true, follow: 67, lightCurtain: true, together: false, constant: false,
    };
    static Adjust = {
      doorOpen: [30, 100], doorClose: [30, 100], gateOpen: [30, 100], gateClose: [30, 100], low: [15, 80], nudging: [15, 60],
      torque: [25, 100], warning: [0, 10], follow: [30, 95],
    };
    static defaults() { return { ...FreightControl.Settings }; }

    constructor() {
      this.settings = FreightControl.defaults();
      this.reset();
    }
    configure(settings) { this.settings = { ...settings }; }

    // Shut, a close called for, the cam down.
    reset() {
      this.request = 'close';
      this.state = 'closed';  // closed, opening, open, closing, stalled, stranded or off
      this.door = this.fresh();
      this.gate = this.fresh();
      this.cam = false;
      this.buzzer = false;
      this.warned = this.dwell = this.blocked = this.unlocking = 0;
      this.nudging = this.reopen = this.reopening = false;
      this.reversals = this.stalls = 0;
      this.stuck = '';  // what stalled: the lock, the landing door or the gate
    }
    fresh() { return { at: 0, speed: 0, target: 0, zone: 'shut', mark: 0, stall: 0 }; }

    enter(state) {
      this.state = state;
      this.dwell = this.unlocking = 0;
      if (state !== 'opening') this.reopening = false;
      if (state !== 'closing') this.warned = 0;
      if (state !== 'stalled' && state !== 'opening') this.stuck = '';
      this.nudging = state === 'closing' && (this.nudging || this.request === 'nudge');
      if (state === 'closed') this.blocked = 0;
      for (const d of [this.door, this.gate]) Object.assign(d, { stall: 0, mark: d.at });
    }

    // What the board can tell: how far along the encoders say each is, what the
    // contacts say, whether the light curtain is broken, whether the car is at the
    // landing: only there has the landing door's motor its power; and whether the car
    // is called to run, or running.
    update(dt, { door, gate, closed, locked, gateClosed, blocked, here = true, run = false }, power) {
      const s = this.settings;
      this.door.at = door;
      this.gate.at = gate;
      this.reopen = blocked && s.lightCurtain;
      if (!power) {
        this.state = 'off';
        this.cam = this.buzzer = this.nudging = this.reopening = false;
        for (const d of [this.door, this.gate]) Object.assign(d, { speed: 0, target: 0, zone: 'off' });
        const off = { on: false, speed: 0, limit: 0, opening: false };
        return { door: off, gate: off, cam: false };
      }
      const open = door >= 1 - Limit - 0.004 && gate >= 1 - Limit - 0.004;
      const shut = closed && gateClosed && door <= 0.012 && gate <= 0.012;
      if (this.state === 'off') this.enter(this.request === 'open' ? 'opening' : shut ? 'closed' : 'closing');
      if (this.request !== 'close') this.blocked = 0;
      else if (this.blocked > 0 || (this.reopen && this.state !== 'closed')) this.blocked += dt;

      // Which way each is called to go: 1 to open, -1 to close.
      let doorWay = 0, gateWay = 0;
      this.buzzer = false;
      switch (this.state) {
        case 'closed':
          doorWay = gateWay = -1;
          this.cam = run && closed && gateClosed;
          if (this.request === 'open') this.enter('opening');
          // Pulled open from the landing.
          else if (door > Ajar) this.enter(here ? 'closing' : 'stranded');
          break;
        case 'opening': {
          this.cam = false;
          const loose = !locked || door > 0.03;
          this.unlocking = loose ? 0 : this.unlocking + dt;
          doorWay = loose ? 1 : 0;
          gateWay = s.together ? doorWay : door * 100 >= s.follow || gate > 0.03 ? 1 : 0;
          if (this.request !== 'open' && !this.reopening) this.enter('closing');
          else if (open) this.enter('open');
          else if (this.unlocking > UnlockTime) this.fail('lock');
          else if (!here && door > Ajar) this.enter('stranded');
          break;
        }
        case 'open':
          doorWay = gateWay = 1;
          this.cam = false;
          if (this.request === 'open') this.dwell = 0;
          else if (this.request === 'nudge') this.enter('closing');
          else if (this.blocked > NudgeAfter) {
            this.nudging = true;
            this.enter('closing');
          } else if (this.reopen) this.dwell = 0;
          else if ((this.dwell += dt) >= (s.constant ? 0 : Dwell)) this.enter('closing');
          break;
        case 'closing': {
          this.cam = false;
          if (this.request === 'nudge') this.nudging = true;
          // Told to by hand, they need no warning. With the buzzer turned off they don't
          // wait for it either, and it sounds only when they nudge.
          const sounds = this.nudging || (s.buzzer && !s.constant), wait = s.constant || !sounds ? 0 : s.warning;
          this.buzzer = sounds;
          this.warned += dt;
          const warned = this.warned >= wait;
          gateWay = warned ? -1 : 0;
          doorWay = warned && (s.together || gate <= 1 / 3) ? -1 : 0;
          if (shut) this.enter('closed');
          else if (this.request === 'open') this.enter('opening');
          else if (!here && door > Ajar && gate <= 0.012) this.enter('stranded');
          else if (this.reopen && !this.nudging && gate > 0.02) {
            if (warned) ++this.reversals;
            this.enter('opening');
            this.reopening = true;
          }
          break;
        }
        case 'stalled':
          // One that never opened is still shut, and the car may be sent off.
          this.cam = run && closed && gateClosed;
          if (this.request !== 'open') this.enter('closing');
          break;
        // The landing door open and the car gone: nothing there closes it.
        case 'stranded':
          this.cam = false;
          if (here) this.enter(this.request === 'open' ? 'opening' : 'closing');
          else if (shut) this.enter('closed');
          break;
      }
      if (!here) doorWay = 0;
      if (this.state !== 'closing') this.buzzer = false;

      const doorDrive = this.drive(dt, this.door, doorWay, Full.door, doorWay > 0 ? s.doorOpen : s.doorClose, BiParting.Rated);
      const gateDrive = this.drive(dt, this.gate, gateWay, Full.gate, gateWay > 0 ? s.gateOpen : this.nudging ? min(s.nudging, s.gateClose) : s.gateClose, CarGate.Rated);
      // A motor that gets nowhere.
      if (this.state === 'opening') {
        if (this.stalled(dt, this.door)) this.fail('landing door');
        else if (this.stalled(dt, this.gate)) this.fail('gate');
      } else if (this.state === 'closing') {
        const door = this.stalled(dt, this.door), gate = this.stalled(dt, this.gate);
        if (door || gate) {
          ++this.reversals;
          ++this.stalls;
          this.enter('opening');
          this.reopening = true;
          this.stuck = door ? 'landing door' : 'gate';
        }
      }
      if (!here) {
        Object.assign(this.door, { speed: 0, target: 0, zone: 'no power here' });
        doorDrive.on = false;
      }
      return { door: doorDrive, gate: gateDrive, cam: this.cam };
    }

    fail(what) {
      ++this.stalls;
      this.enter('stalled');
      this.stuck = what;
    }

    // One motor's drive: the speed for where it is, ramped to.
    drive(dt, d, way, full, high, rated) {
      const s = this.settings, left = way > 0 ? 1 - d.at : d.at;
      const low = min(s.low, high);
      const ended = way !== 0 && left <= Limit;
      const share = way === 0 || ended ? 0 : left <= Low ? low : left <= Low + Slowing ? low + (high - low) * ((left - Low) / Slowing) : high;
      d.zone = way === 0 ? 'waiting' : ended ? (way > 0 ? 'open limit' : 'close limit') : left <= Low ? 'low speed' : left <= Low + Slowing ? 'slowing' : 'high speed';
      d.target = (way * share) / 100;
      const gaining = abs(d.target) > abs(d.speed) && d.target * d.speed >= 0;
      const most = (gaining ? Gaining : Losing) * dt, change = d.target - d.speed;
      d.speed += abs(change) < most ? change : sign(change) * most;
      d.way = way;
      // At its limit a light pull holds it there; waiting, it is held still.
      const hold = ended && abs(d.speed) < 0.02;
      const closing = way < 0 || d.speed < 0;
      return { on: true, opening: way > 0, speed: (hold ? way * 0.3 : d.speed) * full, limit: rated * (hold ? Hold : closing ? s.torque / 100 : 1.5) };
    }

    stalled(dt, d) {
      const on = (d.at - d.mark) * d.way;
      if (!d.way || on >= Progress || d.zone.endsWith('limit')) {
        d.mark = d.at;
        d.stall = 0;
        return false;
      }
      return (d.stall += dt) > StallTime;
    }

    get closeLimit() { return this.door.at <= 0.012 && this.gate.at <= 0.012; }
    get openLimit() { return this.door.at >= 0.99 && this.gate.at >= 0.99; }
  };
})();

// The freight entrance and its controller run together, and what a mechanic
// would time of each cycle: how long it takes to open, and to close,
// how fast each section and the gate closed on the average, which the elevator
// code sets limits to, and how far along the one was when the other started.
class FreightSimulation {
  static Step = 2.5e-4;
  static NeedleLag = 0.15;
  // The code's most, on the average, for each section and for the gate.
  static Most = { door: 0.3048, gate: 0.6096 };

  constructor() {
    this.mechanism = new FreightMechanism();
    this.control = new FreightControl();
    this.reset();
  }

  reset() {
    this.mechanism.reset();
    this.control.reset();
    this.power = true;
    this.run = false;  // the car called to run, for as long as that is so
    this.measures = { openTime: -1, closeTime: -1, doorSpeed: -1, gateSpeed: -1, doorWaited: -1, gateWaited: -1, gaugeForce: 0 };
    this.needle = this.needlePeak = 0;
    this.began = { open: -1, close: -1, door: -1, gate: -1 };
  }
  get time() { return this.mechanism.time; }

  advance(seconds) {
    while (seconds > 1e-9) {
      const dt = Math.min(seconds, FreightSimulation.Step);
      this.step(dt);
      seconds -= dt;
    }
  }

  step(dt) {
    const { mechanism: m, control: c } = this, was = c.state;
    const drive = c.update(dt, {
      door: m.landing.share, gate: m.gate.share, closed: m.doorClosed, locked: m.doorLock, gateClosed: m.gateSwitch, blocked: m.obstructionIn, here: m.inZone,
      run: this.run || m.z !== m.zTarget,
    }, this.power);
    m.step(dt, drive);
    this.watch(was, dt);
  }

  watch(was, dt) {
    const { mechanism: m, control: c, measures: v, began } = this, now = c.state, t = m.time;
    if (now !== was) {
      if (now === 'opening') {
        began.open = was === 'closed' ? t : -1;
        began.close = began.door = began.gate = -1;
        v.gateWaited = -1;
      }
      if (now === 'open' && began.open >= 0) v.openTime = t - began.open;
      if (now === 'closing') {
        began.open = began.door = began.gate = -1;
        began.close = was === 'open' ? 0 : -1;
        v.doorWaited = -1;
        this.needlePeak = 0;
      }
    }
    if (now === 'opening' && began.open >= 0 && v.gateWaited < 0 && c.gate.way > 0) v.gateWaited = Math.max(0, m.landing.share);
    if (now === 'closing') {
      // Timed from the gate's start, after the warning.
      if (began.close === 0 && c.gate.way < 0) began.close = began.gate = t;
      if (began.close > 0 && began.door < 0 && c.door.way < 0) {
        began.door = t;
        v.doorWaited = Math.max(0, 1 - m.gate.share);
      }
      if (began.gate > 0 && m.gate.share <= 0.012) {
        v.gateSpeed = Freight.GateTravel / (t - began.gate);
        began.gate = -1;
      }
    }
    if (now === 'closed' && began.close > 0) {
      if (began.door > 0) {
        v.doorSpeed = Freight.Travel / (t - began.door);
        began.door = -1;
      }
      if (m.doorsShut) {
        v.closeTime = t - began.close;
        began.close = -1;
      }
    }
    this.needle += (m.gate.striking - this.needle) * Math.min(1, dt / FreightSimulation.NeedleLag);
    if (now === 'closing' || c.reopening) v.gaugeForce = this.needlePeak = Math.max(this.needlePeak, this.needle);
  }

  // The landing door shut and locked, and the gate shut: the car could run.
  get doorsProved() { return this.mechanism.doorsProved; }

  get atRest() {
    const { mechanism: m, control: c } = this, s = c.state;
    const settled = (s === 'closed' && c.request !== 'open') || (s === 'open' && c.request === 'open') || s === 'off' || s === 'stalled' || s === 'stranded';
    return settled && m.atRest && !m.pry && !m.shut && !m.key && !m.push && Math.abs(c.door.speed - c.door.target) < 1e-6 && Math.abs(c.gate.speed - c.gate.target) < 1e-6;
  }
}
