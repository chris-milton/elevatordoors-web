'use strict';

// The MONXT's control board, a closed-loop drive: the same commands, reopening
// and nudging as the MOVFR's (control.js), but it knows the doors' place by the
// motor's encoder, has no cams, and slows them by how far they have left.
//
// Opening it starts slowly (SSO) till the clutch has both doors, runs up to high
// speed (HSO), slows down (SDO) to its final speed (FSO) by a set place, and at
// the open limit (DOL) holds them there by torque. Closing, high speed (HSC),
// a slowdown (SDC), and a final speed (FSC) that also folds the clutch; and at
// the close limit (DCL) torque holds it folded.
const BeltControl = (() => {
  const Inch = 0.0254;
  // Its speeds change smoothly, over about this long.
  const Ease = 0.05;

  return class BeltControl extends Control {
    // High speed, nudging speed, the closing and holding torques, and where the
    // slow start ends are the manual's. Its slow and final speeds are lower
    // than these, and its ramps longer, to be raised on the job; closing, it
    // sets its own high speed by the doors' weight, for an average of so much
    // kinetic energy.
    static Speeds = {
      slowStart: 5.5, highOpen: 28.2, finalOpen: 3, highClose: 17, finalClose: 5, nudging: 8.6, hold: 3,
      openAccel: 45, openDecel: 40, closeAccel: 40, closeDecel: 30, closeTorque: 0.38 * Nxt.RatedTorque, holdOpen: 3.25, holdClose: 2.79,
    };
    static ClosingEnergy = 6;

    static defaults(mechanism) {
      return { ...BeltControl.Speeds, ...BeltControl.Closing[mechanism.entrance.key], lightCurtain: true };
    }
    // What that tuning comes to on these doors, and on side-opening ones the
    // closing torque turned down till they push no harder than the code allows.
    static Closing = { center: { highClose: 16.7 }, single: { highClose: 17.6, closeTorque: 1.4 }, two: { highClose: 18, closeTorque: 1.5 } };

    // The places the encoder's count stands for, as shares of the belt's travel;
    // that begins with the clutch's.
    static camsFor(mechanism) {
      const { belt } = mechanism, at = (v) => v / belt.whole;
      return {
        closeLimit: at(0.002), slowStart: at(1.745 * Inch), finalOpen: at(belt.whole - 0.6 * Inch), openLimit: at(belt.whole - 0.2 * Inch),
        finalClose: at(Nxt.Slack + 0.5 * Inch),
      };
    }

    fit(mechanism) {
      this.whole = mechanism.belt.whole;
      super.fit(mechanism);
    }
    reset() {
      super.reset();
      this.ramp = 0;
    }

    get nearShut() { return this.cams.finalClose; }
    get creep() { return 1.5; }

    // The fastest it may still go, so far short of where it must be down to its
    // final speed.
    slowing(final, decel, left) { return Math.sqrt(final * final + (2 * decel * Math.max(0, left) * this.whole) / Nxt.PerHertz); }

    zoneFor(fraction, opening) {
      const { cams, settings: s } = this;
      if (fraction <= cams.closeLimit) return 'DCL';
      if (fraction >= cams.openLimit) return 'DOL';
      if (opening) {
        if (fraction < cams.slowStart) return 'SSO';
        if (fraction >= cams.finalOpen) return 'FSO';
        return this.slowing(s.finalOpen, s.openDecel, cams.finalOpen - fraction) < s.highOpen ? 'SDO' : 'HSO';
      }
      if (fraction <= cams.finalClose) return 'FSC';
      return this.slowing(s.finalClose, s.closeDecel, fraction - cams.finalClose) < (this.nudging ? s.nudging : s.highClose) ? 'SDC' : 'HSC';
    }

    speedFor() {
      const { cams, settings: s, fraction, state } = this, opening = state !== 'closing' && state !== 'closed';
      this.zone = this.zoneFor(fraction, opening);
      if (state === 'closed') return -s.hold;
      if (state === 'open' || state === 'stalled') return s.hold;
      if (opening) return this.zone === 'DCL' || this.zone === 'SSO' ? s.slowStart : Math.min(s.highOpen, this.slowing(s.finalOpen, s.openDecel, cams.finalOpen - fraction));
      return -Math.min(this.nudging ? s.nudging : s.highClose, this.slowing(s.finalClose, s.closeDecel, fraction - cams.finalClose));
    }

    // The slowdown is already a ramp, by distance; only speeding up, and turning
    // round, are ramps by time.
    ramped(dt) {
      const s = this.settings, { target } = this, was = this.ramp;
      if (target * was < 0) this.ramp += Math.sign(target) * Math.min(Math.abs(was), 2 * s.openDecel * dt);
      else if (Math.abs(target) > Math.abs(was)) this.ramp += Math.sign(target) * Math.min(Math.abs(target - was), (target > 0 ? s.openAccel : s.closeAccel) * dt);
      else this.ramp += Math.max(-1, Math.min(1, (target - was) / (2 * s.openDecel * dt))) * 2 * s.openDecel * dt;
      const eased = this.frequency + ((this.ramp - this.frequency) * dt) / Ease;
      return Math.abs(eased - target) < 1e-6 ? target : eased;
    }

    torqueLimit() {
      const { settings: s, state } = this;
      if (state === 'closed') return s.holdClose;
      if (this.frequency < 0) return s.closeTorque;
      return state === 'open' ? s.holdOpen : state === 'opening' ? 1.5 * Nxt.RatedTorque : Nxt.RatedTorque;
    }
  };
})();
