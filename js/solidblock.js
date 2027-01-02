'use strict';

// The Westinghouse B-2 interlock and the drive block that goes with it. The block,
// where the pickup rollers of a clutch would be, is solid, with a slot in it and no
// moving parts, and a vane fixed to the car door stands in the slot. It only drives.
// The door is locked by a latch on its hanger, whose nose drops in behind the low end
// wall of a box on the header, and a retiring cam on the car is what lifts that.
//
// To open, the cam is let down. It pushes a roller in, whose arm is clamped on a
// shaft along the header. That turns, and a pin across it, inside the box, rocks a
// lever, whose lip lifts the latch's nose clear of the wall. A switch the cam works
// then lets the operator start. The vane crosses what play it has in the slot and takes
// the door along by one side of it; closing, by the other, or the closer brings the
// door after it. Shut, it stays unlocked while the car stands there. The cam's motor
// lifts it away only for the car to run, and the latch drops then.
//
// The lock's parts, and how they go together, are after the exploded view in a parts
// catalog, and so are the block's length and its slot; how it is mounted is after a
// photograph of one. The catalog gives no measures of the lock: they are reckoned from
// the picture, by the door hanger's roller in it. The cam, and the order of things, are
// the freight doors' (freight.js). Everything else is this simulation's own.
//
// Lengths are meters. Across is outward from the leading edge of the door, and
// what the lock does is reckoned at its roller, which the cam pushes toward the
// landing.
const SolidBlock = (() => {
  const Inch = 0.0254;
  const stop = (depth, rate, stiffness, damping) => (depth > 0 ? Math.max(0, stiffness * depth + damping * rate) : 0);

  // Molded, and hard.
  const Stiffness = 5e5, Damping = 350;

  return class SolidBlock {
    // The block on its base, the longest of the four there were: how long it lies along
    // the door, how long its base, and how thick it is.
    static Long = 7.5 * Inch;
    static Base = 10 * Inch;
    static Thick = 1 * Inch;
    // Its slot, and the vane in the middle of that.
    static Slot = 1.625 * Inch;
    static VaneWide = 1 * Inch;
    static Gap = (SolidBlock.Slot - SolidBlock.VaneWide) / 2;
    // The vane is two feet long, and has the block as far as that goes.
    static VaneHalf = 12 * Inch;
    static VaneZone = SolidBlock.VaneHalf - SolidBlock.Thick / 2;
    // The cam, dropped, unlocks the door not quite so far off level.
    static Zone = Freight.RetiringCam.Flat + 0.008;

    // The lock: the roller's arm, and how far that leans out toward the car; the pin
    // across the shaft; the lever, from its own pin to the eye that one is in and to the
    // lip; and the latch, from its pin to the back of its nose and to where the lip is
    // under that.
    static Arm = 0.112;
    static Lean = 0.051;
    static Pin = 0.026;
    static Lever = { eye: 0.046, lip: 0.054 };
    static Latched = { nose: 0.065, lip: 0.074 };
    // How far the cam pushes the roller in, and how far that turns the shaft.
    static Throw = 0.03;
    static turnAt(pushed) { const { Arm, Lean } = SolidBlock; return Math.asin(Lean / Arm) - Math.asin((Lean - Math.min(Math.max(pushed, -0.01), 0.045)) / Arm); }
    // The pin is as far up at one end of that as it is down at the other.
    static PinUp = SolidBlock.turnAt(SolidBlock.Throw) / 2;
    static eyeAt(pushed) { return SolidBlock.Pin * Math.sin(SolidBlock.PinUp - SolidBlock.turnAt(pushed)); }
    static Latch = {
      stroke: SolidBlock.Throw + 0.0012,
      lift: ((2 * SolidBlock.Pin * Math.sin(SolidBlock.PinUp)) / SolidBlock.Throw) * (SolidBlock.Lever.lip / SolidBlock.Lever.eye) * (SolidBlock.Latched.nose / SolidBlock.Latched.lip),
      // The wall is 2.5 mm thick, and the nose 24 long underneath; the slope before that
      // is the ramp, gentle enough for the weakest closer to bring the latch up over the wall.
      depth: 0.0061, play: 0.0016, contact: 0.0042, top: 0.0265, ramp: 0.014,
      mass: 0.3, weight: 1.6, rate: 15, damping: 4, stopDamping: 120, sticky: 5,
      wall: 4e6, wallDamping: 9000,
    };
    // As with any fixed vane, the operator is set to slow the doors no quicker than
    // the closer can, or the door would run on ahead across the slot and knock.
    static Speeds = {
      center: { highOpen: 28, openAccel: 45, openDecel: 26, mediumOpen: 16 },
      single: { highOpen: 22, openAccel: 45, openDecel: 20, mediumOpen: 16 },
      two: { highOpen: 22, openAccel: 45, openDecel: 20, mediumOpen: 16 },
    };
    // The cam's face against the roller.
    static RollerStiffness = 2.5e4;
    static RollerDamping = 60;

    reset(settings) {
      this.meshed = true;
      this.onCar = this.onHatch = this.onLock = this.onCrank = 0;
      this.frontForce = this.rearForce = 0;
      this.across = 0;
      this.setTiming(settings);
    }

    // The adjustment: the block moved along the door by the slots in its base, outward.
    setTiming({ blockSet = 0 }) { this.blockSet = blockSet; }

    // What is open on either side of the vane, the outer side of the slot first.
    get gaps() { const ahead = this.across - this.blockSet; return [SolidBlock.Gap - ahead, SolidBlock.Gap + ahead]; }

    get locked() { return false; }
    get atRest() { return true; }

    // Leaves what the vane pushes on the block, and the block on the vane, the
    // doors where they are. The vane comes up or down into the slot only where
    // it has room to.
    step(dt, car, carV, hatch, hatchV, lock, lockV, inZone) {
      this.across = car - hatch;
      const ahead = this.across - this.blockSet, aheadV = carV - hatchV, past = [ahead - SolidBlock.Gap, -ahead - SolidBlock.Gap];
      if (!inZone) this.meshed = false;
      else if (!this.meshed) this.meshed = past[0] < 0.001 && past[1] < 0.001;
      this.frontForce = this.meshed ? stop(past[0], aheadV, Stiffness, Damping) : 0;
      this.rearForce = this.meshed ? stop(past[1], -aheadV, Stiffness, Damping) : 0;
      this.onCar = this.rearForce - this.frontForce;
      this.onHatch = this.frontForce - this.rearForce;
    }
  };
})();
