'use strict';

// The door operator's control board and its drive, with as much of the car
// controller's door logic as the doors need: the open and close commands, the
// reopening device, nudging. Carried over from the Windows app's
// src/control.cpp.
//
// Optical cams on the drive pulley split the travel into zones, and in each
// the board asks the drive for a speed: opening, a slow start (SSO), high
// speed (HSO), a medium speed (MSO) and a final speed (FSO) into the open
// limit (DOL); closing, high speed (HSC) and a final speed (FSC) into the
// close limit (DCL).
const Control = (() => {
  // Open with a close called for, the doors wait this long once the light
  // curtain is clear; held open by it this long, they nudge.
  const Dwell = 1.0;
  const NudgeAfter = 20.0;
  // A stall: the cams advancing less than this share of the travel in this
  // long, with the motor driven (opening, rather longer).
  const StallProgress = 0.006;
  const StallTime = 0.5;
  const OpenStallTime = 1.2;
  const ReverseRate = 150;
  const DriveLimit = 1.5 * Mechanism.RatedTorque;

  class Control {
    // The cams, as fractions of the drive pulley's travel.
    static CloseLimitCam = 0.012;
    static SlowStartCam = 0.07;
    // The GAL's stays slow until its car door is past the clutch's zone lock,
    // about an inch open.
    static ZoneLockCam = 0.1;
    static MediumOpenCam = 0.55;
    static FinalOpenCam = 0.92;
    static OpenLimitCam = 0.985;
    static FinalCloseCam = 0.25;

    static defaults() {
      return {
        slowStart: 9, highOpen: 45, mediumOpen: 24, finalOpen: 8, highClose: 24, finalClose: 6, nudging: 9, hold: 1.5,
        openAccel: 60, openDecel: 60, closeAccel: 40, closeDecel: 30, closeTorque: 1.3, lightCurtain: true,
      };
    }

    constructor() {
      this.settings = Control.defaults();
      this.slowStartCam = Control.SlowStartCam;
      this.reset();
    }

    configure(settings) { this.settings = { ...settings }; }

    // Doors held shut, a close called for.
    reset() {
      this.request = 'close';  // open, close or nudge
      this.state = 'closed';   // closed, opening, open, closing, stalled or off
      this.zone = 'DCL';
      this.frequency = this.target = this.fraction = 0;
      this.nudging = this.reopen = this.reopening = false;
      this.dwell = this.blocked = this.stall = this.stallMark = 0;
      this.reversals = this.stalls = 0;
    }

    get closeLimit() { return this.fraction <= Control.CloseLimitCam; }
    get openLimit() { return this.fraction >= Control.OpenLimitCam; }

    zoneFor(fraction, opening) {
      if (fraction <= Control.CloseLimitCam) return 'DCL';
      if (fraction >= Control.OpenLimitCam) return 'DOL';
      if (!opening) return fraction < Control.FinalCloseCam ? 'FSC' : 'HSC';
      if (fraction < this.slowStartCam) return 'SSO';
      if (fraction < Control.MediumOpenCam) return 'HSO';
      return fraction < Control.FinalOpenCam ? 'MSO' : 'FSO';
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
      if (progress >= StallProgress || Math.abs(this.frequency) <= 2.5) {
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
    // motor.
    update(dt, fraction, obstructed, power) {
      const s = this.settings;
      this.fraction = fraction;
      this.reopen = obstructed && s.lightCurtain;

      if (!power) {
        this.state = 'off';
        this.frequency = this.target = 0;
        this.nudging = this.reopening = false;
        return { frequency: 0, torqueLimit: 0, on: false };
      }
      if (this.state === 'off') {
        // Power back: on toward whatever is called for.
        if (this.request === 'open') this.enter(this.openLimit ? 'open' : 'opening');
        else this.enter(this.closeLimit ? 'closed' : 'closing');
      }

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
            this.blocked = 0;
          } else if (this.request === 'nudge') {
            this.enter('closing');
          } else if (this.reopen) {
            this.dwell = 0;
            this.blocked += dt;
            if (this.blocked > NudgeAfter) {
              this.nudging = true;
              this.enter('closing');
            }
          } else {
            this.dwell += dt;
            if (this.dwell >= Dwell) this.enter('closing');
          }
          break;
        case 'closing':
          if (this.closeLimit) {
            this.enter('closed');
          } else if (this.request === 'open') {
            this.enter('opening');
          } else if (this.reopen && !this.nudging) {
            ++this.reversals;
            this.enter('opening');
            this.reopening = true;
          } else if (this.fraction > 0.06 && this.stalled(dt, false, StallTime)) {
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

      // The speed for the zone the cams show.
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
      this.target = target;

      // The drive ramps toward it: at the accelerating or decelerating rate
      // of the way it is turning, or quickly round, reversing.
      const way = this.frequency !== 0 ? Math.sign(this.frequency) : target >= 0 ? 1 : -1;
      const rate = target * way < 0 ? ReverseRate
                 : Math.abs(target) > Math.abs(this.frequency) ? (way > 0 ? s.openAccel : s.closeAccel)
                 : way > 0 ? s.openDecel : s.closeDecel;
      const change = target - this.frequency, most = rate * dt;
      this.frequency += change < -most ? -most : change > most ? most : change;

      return { frequency: this.frequency, torqueLimit: this.torqueLimit(), on: true };
    }
  }

  return Control;
})();
