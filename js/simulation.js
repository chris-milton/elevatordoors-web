'use strict';

// The entrance and its operator's control, run together in small steps, and
// what a mechanic would measure of each cycle: how long the doors take to
// open and to close and lock, the closing kinetic energy as the code reckons
// it, and the force the doors close on something with. Carried over from the
// Windows app's src/simulation.cpp.
class Simulation {
  static Step = 1e-4;
  // The closing door is timed from 1 in. off open to 1 in. short of shut.
  static CodeMargin = 0.0254;
  // How slowly a door force gauge's needle follows the force on it.
  static NeedleLag = 0.15;

  constructor() {
    this.mechanism = new Mechanism();
    this.control = new Control(this.mechanism);
    // Each operator's board, kept with its settings while the other is on.
    this.boards = { movfr: this.control };
    this.reset();
  }

  // Other doors, another interlock or another operator, shut and at rest.
  fit(entrance, interlock, operator) {
    const { mechanism, boards } = this, { lightCurtain } = this.control.settings;
    mechanism.fit(entrance, interlock, operator);
    if (boards[mechanism.operator]) boards[mechanism.operator].fit(mechanism);
    else boards[mechanism.operator] = new (mechanism.belt ? BeltControl : Control)(mechanism);
    this.control = boards[mechanism.operator];
    this.control.configure({ ...this.control.settings, lightCurtain });
    this.reset();
  }

  // Shut and locked, at rest, a close called for.
  reset() {
    this.mechanism.reset();
    this.control.reset();
    this.power = true;
    this.run = false;  // the car called to run, for as long as that is so
    // The last cycle's measurements, negative where there is none.
    this.measures = {
      openTime: -1, closeTime: -1, averageSpeed: -1, averageEnergy: -1, peakEnergy: -1,
      nudged: false, peakForce: 0, stallForce: -1, gaugeForce: 0,
    };
    this.openStart = this.closeStart = this.zoneStart = this.zoneEnd = -1;
    this.zonePeak = 0;
    this.closeNudged = false;
    this.forcePeak = 0;
    this.needle = this.needlePeak = 0;
    this.stallsSeen = 0;
  }

  get time() { return this.mechanism.time; }

  advance(seconds) {
    while (seconds > 1e-9) {
      const dt = Math.min(seconds, Simulation.Step);
      this.step(dt);
      seconds -= dt;
    }
  }

  step(dt) {
    const m = this.mechanism;
    const before = this.control.state;
    // The light curtain's beams cross the car door's opening. The last is the switch
    // a retiring cam works.
    const drive = this.control.update(dt, m.operatorShare, m.obstructionIn, this.power, !m.cam || m.cam.dropped, this.run || m.z !== m.zTarget);
    m.step(dt, drive);
    this.watch(before, dt);
  }

  watch(before, dt) {
    const m = this.mechanism, c = this.control, now = c.state, t = m.time, measures = this.measures;

    // Opening: timed from the command at the close limit to the open limit.
    if (now === 'opening' && before === 'closed') this.openStart = t;
    if (now === 'open' && before === 'opening' && this.openStart >= 0) {
      measures.openTime = t - this.openStart;
      this.openStart = -1;
    }
    if (now === 'closing' && before !== 'closing') {
      this.openStart = -1;
      // Timed only from fully open.
      this.closeStart = before === 'open' ? t : -1;
      this.zoneStart = this.zoneEnd = -1;
      this.zonePeak = 0;
      this.forcePeak = 0;
      this.needlePeak = 0;
    }
    if (now === 'closing') this.closeNudged = c.nudging;
    if (now === 'opening' && before === 'closing') {
      // Reversed: this close counts for nothing but the force it struck with.
      this.closeStart = -1;
      this.zoneStart = -1;
    }
    // A door force gauge's needle is damped, so it shows the steady push, not
    // the blow of the door striking.
    this.needle += (m.obstructionForce - this.needle) * Math.min(1, dt / Simulation.NeedleLag);
    if (now === 'closing' || now === 'closed') {
      this.forcePeak = Math.max(this.forcePeak, m.obstructionForce);
      this.needlePeak = Math.max(this.needlePeak, this.needle);
    }
    if (before === 'closing' && now !== 'closing') {
      measures.peakForce = this.forcePeak;
      measures.gaugeForce = this.needlePeak;
    }
    if (c.stalls !== this.stallsSeen) {
      this.stallsSeen = c.stalls;
      if (before === 'closing') measures.stallForce = m.obstructionForce;
    }

    // The code zone, on the car door's leading panel.
    const CarOpen = m.entrance.travel;
    if (now === 'closing' && this.closeStart >= 0) {
      const x = m.car[0];
      if (this.zoneStart < 0 && x <= CarOpen - Simulation.CodeMargin) this.zoneStart = t;
      if (this.zoneStart >= 0 && this.zoneEnd < 0) {
        this.zonePeak = Math.max(this.zonePeak, m.kineticEnergy);
        if (x <= Simulation.CodeMargin) this.zoneEnd = t;
      }
    }
    // The close counts once the door lock makes, or, where that waits for the car to run,
    // once they are shut.
    if (this.closeStart >= 0 && now === 'closed' && (m.cam ? m.doorsShut : m.doorLock)) {
      measures.closeTime = t - this.closeStart;
      if (this.zoneStart >= 0 && this.zoneEnd > this.zoneStart) {
        const v = (CarOpen - 2 * Simulation.CodeMargin) / (this.zoneEnd - this.zoneStart);
        measures.averageSpeed = v;
        measures.averageEnergy = 0.5 * m.movingMass * v * v;
        measures.peakEnergy = this.zonePeak;
        measures.nudged = this.closeNudged;
      }
      this.closeStart = -1;
    }
  }

  // The door lock, gate switch and other hoistway panel's contact all made:
  // the car could run.
  get doorsProved() {
    const m = this.mechanism;
    return m.doorLock && m.gateSwitch && m.hatchContact;
  }

  // Nothing moving, nothing about to.
  get atRest() {
    const s = this.control.state, r = this.control.request, m = this.mechanism;
    const settled = (s === 'closed' && r !== 'open') || (s === 'open' && r === 'open') || s === 'off' || s === 'stalled';
    return settled && m.atRest && !m.pry && !m.key && !m.push
           && Math.abs(this.control.frequency - this.control.target) < 1e-6;
  }
}
