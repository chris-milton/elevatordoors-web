'use strict';

// The door operator's control board and its drive, with as much of the car
// controller's door logic as the doors need: the open and close commands, the
// reopening device, nudging. Carried over from the Windows app's
// src/control.cpp, and fitted here with the MOVFR's cams and factory speeds.
//
// Optical cams on the drive pulley split the travel into zones, and in each
// the board asks the drive for a speed: opening, a slow start (SSO), high
// speed (HSO), a medium speed (MSO) and a final speed (FSO) into the open
// limit (DOL); closing, high speed (HSC) and a final speed (FSC) into the
// close limit (DCL).
const Control = (() => {
  // Open with a close called for, the doors wait this long once the light
  // curtain is clear. This long after it first held them and still not shut,
  // however often it has been clear since, they nudge.
  const Dwell = 1.0;
  const NudgeAfter = 20.0;
  // A stall: the cams advancing less than this share of the travel in this
  // long, with the motor driven (opening, rather longer).
  const StallProgress = 0.006;
  const StallTime = 0.5;
  const OpenStallTime = 1.2;
  const ReverseRate = 150;
  // The MOVFR's drive brakes the motor with direct current at either limit,
  // then holds; reckoned as this quick a ramp down.
  const BrakeRate = 150;
  const DriveLimit = 1.5 * Mechanism.RatedTorque;

  class Control {
    // The cams, as fractions of the drive pulley's travel, set where the
    // MOVFR's manual has them set by the car door's:
    // slow until the clutch is made up, high speed to three quarters of the
    // way, medium, and final speed over the last 4 in.; closing, high speed
    // until 4 in. are left; the limits 1/4 in. from either end.
    static camsFor(mechanism) {
      const inch = 0.0254, { travel } = mechanism.entrance, at = (open) => mechanism.crankShare(open);
      return {
        closeLimit: at(0.25 * inch), slowStart: at(0.5 * inch), mediumOpen: at(0.75 * travel), finalOpen: at(travel - 4 * inch),
        openLimit: at(travel - 0.25 * inch), finalClose: at(4 * inch),
      };
    }
    // Its speeds as they leave the factory, in Hz. The ramps too, which are given
    // there in seconds (4 and 10 opening, 6 and 10 closing), taken here to be
    // for 120 Hz, so that 45 Hz is reached before the medium cam.
    static Speeds = {
      slowStart: 5, highOpen: 45, mediumOpen: 20, finalOpen: 5, highClose: 19, finalClose: 5, nudging: 9, hold: 2,
      openAccel: 30, openDecel: 12, closeAccel: 20, closeDecel: 12, closeTorque: 1.3,
    };

    // The settings the operator starts with on these doors, with what couples
    // them.
    static defaults(mechanism) {
      const { entrance, clutch } = mechanism, coupled = clutch.constructor.Speeds;
      return { ...Control.Speeds, ...entrance.control, ...(coupled && coupled[entrance.key]), lightCurtain: true };
    }

    constructor(mechanism) {
      this.settings = this.constructor.defaults(mechanism);
      this.fit(mechanism);
    }

    // Set up for the doors fitted. Settings that were changed
    // from where the last one started are kept.
    fit(mechanism) {
      const defaults = this.constructor.defaults(mechanism);
      for (const [name, was] of Object.entries(this.settings))
        if (!this.started || was === this.started[name]) this.settings[name] = defaults[name];
      this.started = defaults;
      this.cams = this.constructor.camsFor(mechanism);
      this.retires = !!mechanism.cam;
      this.reset();
    }

    configure(settings) { this.settings = { ...settings }; }

    // The share of the travel it closes the last of without watching for a
    // stall, and the speed, in Hz, too slow to tell one at.
    get nearShut() { return 0.06; }
    get creep() { return 2.5; }

    // Doors held shut, a close called for.
    reset() {
      this.request = 'close';  // open, close or nudge
      this.state = 'closed';   // closed, opening, open, closing, stalled or off
      this.zone = 'DCL';
      this.frequency = this.target = this.fraction = 0;
      this.nudging = this.reopen = this.reopening = false;
      // With a retiring cam on the car, whether its motor is fed, to hold it away from
      // the lock, which is only while the car runs; and whether the operator is waiting
      // for it to come down.
      this.cam = false;
      this.waiting = false;
      this.dwell = this.blocked = this.stall = this.stallMark = 0;
      this.reversals = this.stalls = 0;
    }

    get closeLimit() { return this.fraction <= this.cams.closeLimit; }
    get openLimit() { return this.fraction >= this.cams.openLimit; }

    zoneFor(fraction, opening) {
      const { cams } = this;
      if (fraction <= cams.closeLimit) return 'DCL';
      if (fraction >= cams.openLimit) return 'DOL';
      if (!opening) return fraction < cams.finalClose ? 'FSC' : 'HSC';
      if (fraction < cams.slowStart) return 'SSO';
      if (fraction < cams.mediumOpen) return 'HSO';
      return fraction < cams.finalOpen ? 'MSO' : 'FSO';
    }

    enter(state) {
      this.state = state;
      this.dwell = 0;
      this.stall = 0;
      this.stallMark = this.fraction;
      if (state !== 'opening') this.reopening = false;
      this.nudging = state === 'closing' && (this.nudging || this.request === 'nudge');
      if (state === 'closed') this.blocked = 0;
    }

    // Whether the cams have stood still too long with the motor driven.
    stalled(dt, opening, limit) {
      const progress = opening ? this.fraction - this.stallMark : this.stallMark - this.fraction;
      if (progress >= StallProgress || Math.abs(this.frequency) <= this.creep) {
        this.stallMark = this.fraction;
        this.stall = 0;
        return false;
      }
      this.stall += dt;
      return this.stall > limit;
    }

    // Turning the motor to close, the drive holds it to the closing torque,
    // in whatever state.
    torqueLimit() {
      if (this.frequency < 0) return Math.min(this.settings.closeTorque, Mechanism.RatedTorque);
      return this.state === 'opening' ? DriveLimit : Mechanism.RatedTorque;
    }

    // Runs the board on for this long, and returns what the drive feeds the
    // motor. A retiring cam works a switch as it comes all the way down, and is lifted
    // only for the car to run.
    update(dt, fraction, obstructed, power, dropped = true, run = false) {
      const s = this.settings;
      this.fraction = fraction;
      this.reopen = obstructed && s.lightCurtain;

      if (!power) {
        this.state = 'off';
        this.frequency = this.target = 0;
        this.nudging = this.reopening = false;
        this.cam = this.waiting = false;
        return { frequency: 0, torqueLimit: 0, on: false, cam: false };
      }
      if (this.state === 'off') {
        // Power back: on toward whatever is called for.
        if (this.request === 'open') this.enter(this.openLimit ? 'open' : 'opening');
        else this.enter(this.closeLimit ? 'closed' : 'closing');
      }

      if (this.request !== 'close') this.blocked = 0;
      else if (this.blocked > 0 || (this.reopen && this.state !== 'closed')) this.blocked += dt;

      switch (this.state) {
        case 'closed':
          if (this.request === 'open') this.enter('opening');
          break;
        case 'opening':
          // A close called for while opening reverses the doors; a
          // reversal's opening runs out to the limit.
          if (this.request !== 'open' && !this.reopening) {
            this.enter('closing');
          } else if (this.openLimit) {
            this.enter('open');
          } else if (this.stalled(dt, true, OpenStallTime)) {
            ++this.stalls;
            this.enter('stalled');
          }
          break;
        case 'open':
          if (this.request === 'open') {
            this.dwell = 0;
          } else if (this.request === 'nudge') {
            this.enter('closing');
          } else if (this.blocked > NudgeAfter) {
            this.nudging = true;
            this.enter('closing');
          } else if (this.reopen) {
            this.dwell = 0;
          } else {
            this.dwell += dt;
            if (this.dwell >= Dwell) this.enter('closing');
          }
          break;
        case 'closing':
          // Told to nudge with the doors on their way, it slows them there and then.
          if (this.request === 'nudge') this.nudging = true;
          if (this.closeLimit) {
            this.enter('closed');
          } else if (this.request === 'open') {
            this.enter('opening');
          } else if (this.reopen && !this.nudging) {
            ++this.reversals;
            this.enter('opening');
            this.reopening = true;
          } else if (this.fraction > this.nearShut && this.stalled(dt, false, StallTime)) {
            ++this.reversals;
            ++this.stalls;
            this.enter('opening');
            this.reopening = true;
          }
          break;
        case 'stalled':
          if (this.request !== 'open') this.enter('closing');
          break;
      }

      // The cam is lifted, the doors shut, as the car is to run, and let down when it has
      // stopped. The doors don't open before it is.
      this.cam = this.retires && run && this.state === 'closed';
      this.waiting = this.retires && this.state === 'opening' && this.closeLimit && !dropped;
      this.target = this.waiting ? -this.settings.hold : this.speedFor();
      this.frequency = this.ramped(dt);
      return { frequency: this.frequency, torqueLimit: this.torqueLimit(), on: true, cam: this.cam };
    }

    // The speed for the zone the cams show.
    speedFor() {
      const s = this.settings;
      let target = 0;
      switch (this.state) {
        case 'closed':
          this.zone = 'DCL';
          target = -s.hold;
          break;
        case 'open':
        case 'stalled':
          this.zone = this.zoneFor(this.fraction, true);
          target = s.hold;
          break;
        case 'opening':
          this.zone = this.zoneFor(this.fraction, true);
          target = this.zone === 'DCL' || this.zone === 'SSO' ? s.slowStart
                 : this.zone === 'HSO' ? s.highOpen
                 : this.zone === 'MSO' ? s.mediumOpen
                 : s.finalOpen;
          break;
        case 'closing': {
          this.zone = this.zoneFor(this.fraction, false);
          let speed = this.zone === 'FSC' || this.zone === 'DCL' ? s.finalClose : s.highClose;
          if (this.nudging) speed = Math.min(speed, s.nudging);
          target = -speed;
          break;
        }
      }
      return target;
    }

    // The drive ramps toward it: at the accelerating or decelerating rate of
    // the way it is turning, or quickly round, reversing.
    ramped(dt) {
      const s = this.settings, { target } = this;
      const way = this.frequency !== 0 ? Math.sign(this.frequency) : target >= 0 ? 1 : -1;
      const rate = target * way < 0 ? ReverseRate
                 : this.state === 'open' || this.state === 'closed' ? BrakeRate
                 : Math.abs(target) > Math.abs(this.frequency) ? (way > 0 ? s.openAccel : s.closeAccel)
                 : way > 0 ? s.openDecel : s.closeDecel;
      const change = target - this.frequency, most = rate * dt;
      return this.frequency + (change < -most ? -most : change > most ? most : change);
    }
  }

  return Control;
})();
