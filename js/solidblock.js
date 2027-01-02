'use strict';

// The drive block of early Westinghouse hoistway doors: a solid block with a
// notch in it, where the pickup rollers of a clutch would be, that has no moving
// parts, and the vane fixed to the car door that stands in the notch. It only drives. The door is locked by
// an interlock of its own, over it, whose roller is off to the side where a
// retiring cam on the car can push it.
//
// To open, the cam is let down. It pushes the roller in, and a bell crank and a
// rod along the header lift the hook off its keeper. A switch the cam works then
// lets the operator start. The vane crosses what play it has in the notch and
// takes the door along by one side of it; closing, by the other, or the closer
// brings the door after it. Shut, it stays unlocked while the car stands there. The
// cam's motor lifts it away only for the car to run, and the hook drops then.
//
// The block is after a photograph of one: a thick molded block with a square
// notch, bolted through slots in an angle on the door. Its measures are reckoned
// from the bolts in that. How a lock on the header is worked by a cam, a roller, a
// lever and a rod is from a patent for one; that cam, and the order of things,
// are the freight doors' (freight.js). Everything else is this simulation's own.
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
    // The block: how long it lies along the door, and how thick it is.
    static Long = 7.5 * Inch;
    static Thick = 1 * Inch;
    // Its notch, and the vane in the middle of that.
    static Notch = 1.75 * Inch;
    static VaneWide = 1.125 * Inch;
    static Gap = (SolidBlock.Notch - SolidBlock.VaneWide) / 2;
    // The vane is two feet long, and has the block as far as that goes.
    static VaneHalf = 12 * Inch;
    static VaneZone = SolidBlock.VaneHalf - SolidBlock.Thick / 2;
    // The cam, dropped, unlocks the door not quite so far off level.
    static Zone = Freight.RetiringCam.Flat + 0.012;

    // The lock: from the bell crank's pin to the roller, and to the rod; and from
    // the hook's pin to that, and to the hook's nose.
    static RollerArm = 0.105;
    static RodArm = 0.045;
    static HookDrop = 0.045;
    static HookArm = 0.0766;
    static Throw = Freight.BiParting.Throw;
    static turnAt(pushed) { return Math.asin(pushed / SolidBlock.RollerArm); }
    static Latch = {
      stroke: SolidBlock.Throw + 0.0012, lift: (SolidBlock.HookArm / SolidBlock.HookDrop) * (SolidBlock.RodArm / SolidBlock.RollerArm),
      depth: 0.0095, play: 0.0016, contact: 0.0064,
      // The keeper is 16 mm across and the hook's foot 4; the hook's sloped nose
      // is the ramp.
      top: 0.02, ramp: 0.018,
      mass: 1.3, weight: 14, rate: 300, damping: 20, stopDamping: 250, sticky: 21,
      wall: 1e6, wallDamping: 4000,
    };
    // As with any fixed vane, the operator is set to slow the doors no quicker than
    // the closer can, or the door would run on ahead across the notch and knock.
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

    // The adjustment: the block moved along the door in its angle's slots, outward.
    setTiming({ blockSet = 0 }) { this.blockSet = blockSet; }

    // What is open on either side of the vane, the outer side of the notch first.
    get gaps() { const ahead = this.across - this.blockSet; return [SolidBlock.Gap - ahead, SolidBlock.Gap + ahead]; }

    get locked() { return false; }
    get atRest() { return true; }

    // Leaves what the vane pushes on the block, and the block on the vane, the
    // doors where they are. The vane comes up or down into the notch only where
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
