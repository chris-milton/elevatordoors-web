'use strict';

// The Westinghouse E5A's drive blocks on the hoistway door, and the one long
// vane, fixed to the car door, that runs between them.
//
// Each block turns on an upright pin, and a spring ties the two together. The
// car door opens; its vane meets the block on the opening side and turns it
// till its tail is down on its stop bolt. From there block, door and vane go
// together. As it turns, the block's heel pushes a bracket on the lock plate
// aside, which swings the plate about its far bolt and lifts the hook at its
// other end off the keeper: mechanism.js has the hook. Closing, the vane starts
// off quicker than the closer brings the hoistway door after it, crosses to the
// other block and knocks the door along. The closer then has the door on past
// it, and the first block is back on the vane, the hook up, well before the
// keeper. Once the door is shut the vane backs away, the spring turns the block
// back, and the plate drops by its own weight.
//
// The blocks' spacing along the door, and the clearances to either side of what
// goes between them, are from a manual for a newer operator made to work with
// this interlock. That one's clutch has the wider of the two on the opening
// side; a fixed vane has it on the other, or the hoistway door would stop short
// of the full opening. The proportions are scaled from photographs of it, and what
// moves what is read from those and from Westinghouse's patent for the drive
// blocks it grew from. Depths, weights and springs are this simulation's own.
//
// Lengths are meters, angles radians. Across is outward from the leading edge
// of the door, up is from the middle of the blocks, and deep is from the
// hoistway door's face toward the car.
const DriveBlocks = (() => {
  const Inch = 0.0254;
  const stop = (depth, rate, stiffness, damping) => (depth > 0 ? Math.max(0, stiffness * depth + damping * rate) : 0);

  // ---- Its weights and springs. ----

  const NylonStiffness = 6e5, NylonDamping = 200;
  const BlockInertia = 4e-5, BlockDamping = 6e-4;
  const StopStiffness = 1500, StopDamping = 0.15;
  const HeelStiffness = 2e5, HeelDamping = 300;
  const SpringPull = 8, SpringRate = 400;

  class Blocks {
    // The blocks' faces, their pins, and how deep those stand.
    static CloseFace = 4.823 * Inch;
    static OpenFace = Blocks.CloseFace + 1.894 * Inch;
    static FaceAt = 1.383 * Inch;
    static ClosePin = Blocks.CloseFace - Blocks.FaceAt;
    static OpenPin = Blocks.OpenFace + Blocks.FaceAt;
    static PinDeep = 0.0155;
    static BlockHalf = 0.0114;

    // The vane, shut, 0.295 in. short of the opening block, and 0.688 in. from
    // the closing one: its edge is rounded, and stands so far from the landing.
    static OpenGap = 0.295 * Inch;
    static CloseGap = 0.688 * Inch;
    static VaneOut = Blocks.OpenFace - Blocks.OpenGap;
    static VaneIn = Blocks.CloseFace + Blocks.CloseGap;
    // Two feet long, so that it still works the doors with the car a good way off level.
    static VaneHalf = 12 * Inch;
    static VaneTip = 0.032;
    static VaneRound = 0.003;
    // How far off level the car may stand with the vane still full on both.
    static Zone = Blocks.VaneHalf - 0.5 * Inch;

    // A block's tail comes down on its stop bolt, so far out from its pin.
    static TailUnder = 0.009;
    static StopAt = 0.036;
    static TurnMost = 0.33;
    // Its heel, so far behind the pin, works the lock plate.
    static Heel = 0.0105;
    // The spring's ends, from the pins, and the pins from one another.
    static SpringEnd = [-0.022, 0.003];
    static PinsApart = Blocks.OpenPin - Blocks.ClosePin;

    // The lock plate, on its far bolt: how far below that the heel works its
    // bracket, and how far off its hook and contact are. All in from the
    // leading edge, and up from the middle of the blocks.
    static Bolt = [0.2193, 0.071];
    static HeelUp = 0.0076;
    static Hook = [0.0304, 0.0625];
    static LockArm = Blocks.Bolt[1] - Blocks.HeelUp;
    static HookArm = Blocks.Bolt[0] - Blocks.Hook[0];

    // What the interlock's hook is to mechanism.js, reckoned at the bracket.
    static Latch = {
      stroke: 0.0045, lift: Blocks.HookArm / Blocks.LockArm, depth: 0.0085, play: 0.0016, contact: 0.0064,
      // The keeper is a pin 7 mm through, and the hook 4 mm wide at its foot;
      // the beak's sloping underside is the ramp.
      top: 0.011, ramp: 0.0293,
      mass: 1.4, weight: 4.5, rate: 0, damping: 3, stopDamping: 700, sticky: 7,
      wall: 1e6, wallDamping: 4000,
    };

    // A fixed vane pushes one way only, and it is the closer that keeps the
    // hoistway door on it. So opening, the operator is set to slow the doors no
    // quicker than the closer can. Closing, it runs as with any other clutch:
    // the vane is off ahead of the closer, and knocks on the closing block.
    static Speeds = {
      center: { highOpen: 28, openAccel: 45, openDecel: 26, mediumOpen: 16 },
      single: { highOpen: 20, openAccel: 45, openDecel: 20, mediumOpen: 16 },
      two: { highOpen: 22, openAccel: 45, openDecel: 20, mediumOpen: 16 },
    };

    // ---- What moves with what. ----

    // How far a block turned so far lets the vane come on, and how fast.
    static give(turn) {
      const { FaceAt, VaneRound, VaneTip, PinDeep } = Blocks;
      return (FaceAt + VaneRound) * (1 - 1 / Math.cos(turn)) + (VaneTip + VaneRound - PinDeep) * Math.tan(turn);
    }
    static giveRate(turn) {
      const { FaceAt, VaneRound, VaneTip, PinDeep } = Blocks, c = Math.cos(turn);
      return (VaneTip + VaneRound - PinDeep - (FaceAt + VaneRound) * Math.sin(turn)) / (c * c);
    }
    // How far the heel has the bracket over, the hook's lift with it.
    static heel(turn) { return Blocks.Heel * Math.tan(turn); }
    // How deep its stop bolt stands, for a block to turn so far, and back.
    static stopDeep(turn) { return Blocks.TailUnder * Math.cos(turn) - Blocks.StopAt * Math.sin(turn); }
    static turnAt(deep) {
      const { TailUnder, StopAt } = Blocks;
      return Math.acos(deep / Math.hypot(TailUnder, StopAt)) - Math.atan2(StopAt, TailUnder);
    }

    // Shut, all settled.
    reset(settings) {
      // The opening block and the closing one: how far each is turned, away
      // from the vane.
      this.turn = [0, 0];
      this.turnV = [0, 0];
      this.meshed = true;
      this.onCar = this.onHatch = this.onLock = this.onCrank = 0;
      this.frontForce = this.rearForce = this.edgeForce = 0;
      this.gaps = [Blocks.OpenGap, Blocks.CloseGap];
      this.setTiming(settings);
    }

    // The two adjustments: the vane moved along the car door, outward; and the
    // opening block's stop bolt screwed out, for it to turn less.
    setTiming({ vaneSet = 0, blockStop = 0 }) {
      this.vaneSet = vaneSet;
      this.stopOut = blockStop;
      this.turnMost = [Blocks.turnAt(Blocks.stopDeep(Blocks.TurnMost) + blockStop), Blocks.TurnMost];
    }

    // There is no zone lock with it, nor anything on the crank.
    get locked() { return false; }
    get atRest() { return Math.abs(this.turnV[0]) < 1e-2 && Math.abs(this.turnV[1]) < 1e-2; }

    // Runs the blocks on, the doors where they are, and leaves their pushes on
    // the car door, the hoistway door and the lock plate's bracket.
    step(dt, car, carV, hatch, hatchV, lock, lockV, inZone) {
      const B = Blocks, { turn, turnV } = this;
      const ahead = car - hatch + this.vaneSet, aheadV = carV - hatchV;
      this.onCar = this.onHatch = this.onLock = 0;

      // The vane comes up or down between the blocks only where it has room to.
      const past = [ahead - B.OpenGap - B.give(turn[0]), -ahead - B.CloseGap - B.give(turn[1])];
      if (!inZone) this.meshed = false;
      else if (!this.meshed) this.meshed = past[0] < 0.001 && past[1] < 0.001;

      // The spring between them: how its ends stand, and its pull on each.
      const [ex, ez] = B.SpringEnd;
      const ends = turn.map((t) => [ex * Math.cos(t) + ez * Math.sin(t), ez * Math.cos(t) - ex * Math.sin(t)]);
      const across = B.PinsApart + ends[0][0] + ends[1][0], deep = ends[0][1] - ends[1][1], length = Math.hypot(across, deep);
      const pull = (SpringPull + SpringRate * (length - B.PinsApart - 2 * ex)) / length;

      const push = [0, 0];
      for (const k of [0, 1]) {
        const [x, z] = ends[k], t = turn[k], rate = B.giveRate(t);
        let on = -pull * (across * z - (k ? -deep : deep) * x) - BlockDamping * turnV[k];
        if (this.meshed) {
          push[k] = stop(past[k], (k ? -aheadV : aheadV) - rate * turnV[k], NylonStiffness, NylonDamping);
          on += push[k] * rate;
        }
        // At rest against the plate, or turned till its tail is on its bolt.
        on += stop(-t, -turnV[k], StopStiffness, StopDamping) - stop(t - this.turnMost[k], turnV[k], StopStiffness, StopDamping);
        if (k === 0) {
          const heelRate = B.Heel / Math.cos(t) ** 2;
          this.onLock = stop(B.heel(t) - lock, heelRate * turnV[k] - lockV, HeelStiffness, HeelDamping);
          on -= this.onLock * heelRate;
        }
        turnV[k] += (on / BlockInertia) * dt;
        turn[k] += turnV[k] * dt;
      }
      [this.frontForce, this.rearForce] = push;
      this.onCar = push[1] - push[0];
      this.onHatch = push[0] - push[1];
      this.gaps = past.map((v) => -v);
    }
  }
  return Blocks;
})();
