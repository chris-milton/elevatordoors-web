'use strict';

// GAL's MONXT, as far as it moves: a motor with a toothed belt straight along
// the car's header, no gears between, and on the car door the NXT clutch the
// belt works, which locks both doors.
//
// The belt isn't fastened to the door. It is hitched to an upright arm of a
// lever on the clutch, and has to turn that all the way over before the door
// can follow. The lever has an ear to either side with a bar hung on each, and
// a second lever lower down keeps them upright, so as it turns one bar goes up
// and the other down, and both draw apart. A vane rides on each, between the
// two rollers on the hoistway door:
// - the closing side's is pinned to its bar, and goes where that goes, against
//   the fixed roller;
// - the opening side's, the sensing vane, is on cranks pivoted on its bar, whose
//   other arms hold a strip down the clutch's middle. It meets the release
//   roller, which gives way until its stop and unlocks the hoistway door. After
//   that the vane has to, and holds the strip down with the bar. The strip lifts
//   the car door's keeper out of its interlock.
// Away from a landing there is no roller, the strip stays where it is, and so
// does the keeper: the car door is locked, and nothing else is needed for that.
// With its ears level the lever is on dead center, and a locking arm holds it
// there until the door is shut again and a plate on the header pushes the arm
// over.
//
// What each part does is read from the MONXT's installation manual, and
// their lengths are scaled from its figures. Masses, springs, and how deep the
// keepers sit are this simulation's own.
//
// Lengths are meters, angles radians. Across is outward from the bolt in the
// clutch's middle.
const Nxt = (() => {
  const Inch = 0.0254, Degree = Math.PI / 180;
  const { sin, cos, asin, sqrt, abs, min, max } = Math;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const stop = (depth, rate, stiffness, damping) => (depth > 0 ? max(0, stiffness * depth + damping * rate) : 0);

  // ---- The motor and belt. ----

  // The motor's rotor, the pulleys and the belt, as felt along the belt; and
  // what they drag, much of it the magnets' cogging.
  const BeltMass = 5.5, BeltDrag = 20, BeltViscous = 12;
  // The drive holds the speed it is asked for by this much push for each m/s
  // it is out, and for each meter it has fallen behind.
  const SpeedGain = 4000, LagGain = 5e4;
  // The hitch at either end of the lever's turn.
  const HitchStiffness = 3e5, HitchDamping = 2500;
  // The spring on the rod, folded and spread, helping the lever over.
  const SpringFolded = 9, SpringSpread = 5;

  // ---- The clutch. ----

  const TireStiffness = 2e5, TireDamping = 400;
  // The strip and the keeper it lifts, as felt at the strip: they weigh little,
  // and hang on a light spring.
  const StripMass = 0.5, StripWeight = 14, StripRate = 250, StripDamping = 12;
  const StripStiffness = 1e5, StripStopDamping = 450;

  return class Nxt {
    // Eight pole pairs and a pulley 1.78 in. through: the manual has the motor at
    // 340 W, 6.5 N·m, 500 rpm and 2.23 A.
    static PolePairs = 8;
    static RatedTorque = 6.5;
    static RatedCurrent = 2.23;
    static PulleyRadius = 0.889 * Inch;
    // How fast the belt goes for each hertz.
    static PerHertz = (2 * Math.PI * Nxt.PulleyRadius) / Nxt.PolePairs;

    // The lever: its arm up to the hitch, where that stands folded and spread
    // from upright, and its ears to the bars. How far up the levers' pins are.
    static HitchArm = 1.53 * Inch;
    static Folded = -24.1 * Degree;
    static Spread = 16.1 * Degree;
    static Turn = Nxt.Spread - Nxt.Folded;
    static Ear = 1.1 * Inch;
    static LeverUp = 6.31 * Inch;
    // How far the belt goes before the door does.
    static Slack = Nxt.HitchArm * (sin(Nxt.Spread) - sin(Nxt.Folded));

    // The vanes' faces, folded, and where they are full length.
    static ClosingFace = -1.36 * Inch;
    static OpeningFace = 1.87 * Inch;
    static VaneTop = 3.83 * Inch;
    static VaneFoot = -3.77 * Inch;
    // The sensing vane's cranks: an arm to the strip as long as the lever's ear,
    // and one to the vane, out and up.
    static CrankOut = 0.87 * Inch;
    static CrankUp = 0.62 * Inch;
    // How far the strip comes down to unlock the car door, and a little more to
    // the end of its slot. How far the car door's keeper has its pivot from the
    // clutch's middle, and from its pivot its head.
    static StripTravel = 0.45 * Inch;
    static StripSpare = 0.05 * Inch;
    static KeeperPivot = 1.5 * Inch;
    static KeeperHead = 2.8 * Inch;

    // The rollers on the hoistway door, and the room to either side of the
    // folded clutch.
    static RollerRadius = 0.625 * Inch;
    static Clearance = 0.26 * Inch;
    static FixedRoller = Nxt.ClosingFace - Nxt.Clearance - Nxt.RollerRadius;
    static ReleaseRoller = Nxt.OpeningFace + Nxt.Clearance + Nxt.RollerRadius;
    // How far off level the car may stand with both vanes full on their
    // rollers.
    static Zone = 3.5 * Inch;

    // The hoistway door's interlock, as mechanism.js has it: worked by the
    // release roller, whose stop is set for the clutch, spread, to have both
    // rollers and the strip all the way down.
    static Latch = {
      stroke: 0.00434, lift: 3.9, depth: 0.012, play: 0.0016, contact: 0.0075, top: 0.012, ramp: 0.02,
      mass: 2.3, weight: 11, rate: 400, damping: 10, stopStiffness: 1e6, stopDamping: 1800, sticky: 16, wall: 5e5, wallDamping: 2500,
    };
    // The car door's, the same but for what lifts it.
    static CarLatch = { depth: 0.012, play: 0.0016, contact: 0.0075, top: 0.012, ramp: 0.02, wall: 5e5, wallDamping: 2500 };

    // The locking arm: from how far off shut the plate on the header begins to
    // push it, how far it goes over, and how far lets the lever go.
    static ArmFrom = 0.38 * Inch;
    static ArmOver = 0.38 * Inch;
    static ArmFree = 0.25 * Inch;

    // ---- What moves with what. ----

    // How far the lever is from spread, with the belt so far ahead of the door.
    static leverFor(ahead) { return Nxt.Spread - asin(clamp(ahead / Nxt.HitchArm + sin(Nxt.Folded), -1, 1)); }
    // How far the cranks are turned, for the lever and how far down the strip is.
    static crankFor(lever, down) { return asin(clamp((Nxt.StripTravel - down) / Nxt.Ear - sin(lever), -1, 1)); }
    // How far a crank turned so far has the sensing vane out from its bar.
    static crankOut(turn) { return Nxt.CrankUp * sin(turn) - Nxt.CrankOut * (1 - cos(turn)); }
    // How far the strip, going down, has the car door's keeper turned: its pin
    // goes to and fro with the cranks, along a slot in the keeper's tail.
    static keeperTurn(lever, down) { return Math.atan2(max(0, down), Nxt.keeperTail(lever, down)); }
    static keeperTail(lever, down) { return Nxt.KeeperPivot + Nxt.Ear * (cos(lever) - cos(Nxt.crankFor(lever, down))); }
    // Folded, the cranks are turned back this much.
    static CrankFolded = Nxt.crankFor(Nxt.Turn, 0);
    // How far each vane is out from where it is folded.
    static barOut(lever) { return Nxt.Ear * (cos(lever) - cos(Nxt.Turn)); }
    static closingOut(lever) { return Nxt.barOut(lever); }
    static sensingOut(lever, down) { return Nxt.barOut(lever) + Nxt.crankOut(Nxt.crankFor(lever, down)) - Nxt.crankOut(Nxt.CrankFolded); }

    constructor(entrance) {
      this.panels = entrance.side ? 1 : 2;
      // Spread, it has the doors move together, and they stop on the hoistway
      // door's bumpers.
      this.travel = entrance.bumper;
      this.whole = Nxt.Slack + this.travel;
      this.setTiming({});
      this.reset({});
    }

    // Shut and folded, both doors locked.
    reset(settings) {
      this.belt = this.beltV = this.lag = 0;
      // Behind each panel's hitch, its lever; and whether the locking arm has it.
      this.lever = [Nxt.Turn, Nxt.Turn];
      this.held = [false, false];
      this.down = this.downV = 0;
      this.meshed = true;
      this.torque = this.current = 0;
      this.onCar = [0, 0];
      this.onHatch = [0, 0];
      this.onLock = this.keeperForce = 0;
      this.frontForce = this.rearForce = this.edgeForce = 0;
      this.setTiming(settings);
    }

    setTiming({ rollerStop = 0 }) { this.rollerStop = rollerStop; }

    // What the page and the drawing ask of any clutch.
    get locked() { return false; }
    get atRest() { return abs(this.beltV) < 1e-4 && abs(this.downV) < 1e-3; }
    get motorSpeed() { return this.beltV / Nxt.PulleyRadius; }
    get share() { return this.belt / this.whole; }

    // The car door's keeper: how far it is lifted, and how deep it still sits.
    // It is as far down as it goes, wherever the door is.
    get lift() { return Nxt.KeeperHead * sin(Nxt.keeperTurn(this.lever[0], this.down)); }
    get seated() { return max(0, Nxt.CarLatch.depth - this.lift); }
    // Whether a lifted or a parted keeper leaves the contact open.
    contact(car) {
      const { play, contact } = Nxt.CarLatch;
      return this.seated >= contact && car[0] <= play + 0.001 && (this.panels < 2 || car[1] <= play + 0.001);
    }
    // How far the locking arm is pushed over, with the panel so far off shut.
    static armOver(car) { return max(0, Nxt.ArmFrom - car); }

    // What the drive has the motor push with, as felt along the belt. Its
    // torque limit is for the way it turns; to brake, it has all of its torque.
    push(dt, { frequency, torqueLimit, on }) {
      if (!on) { this.lag = this.torque = this.current = 0; return 0; }
      const out = frequency * Nxt.PerHertz - this.beltV;
      const most = torqueLimit / Nxt.PulleyRadius, brake = max(torqueLimit, Nxt.RatedTorque) / Nxt.PulleyRadius;
      const force = SpeedGain * out + LagGain * this.lag, held = frequency < 0 ? clamp(force, -most, brake) : clamp(force, -brake, most);
      // Held to that, it doesn't go on counting what it has fallen behind.
      if (held === force || force * out < 0) this.lag += out * dt;
      this.torque = held * Nxt.PulleyRadius;
      this.current = (Nxt.RatedCurrent * abs(this.torque)) / Nxt.RatedTorque;
      return held;
    }

    // Runs the belt and clutch on, the doors where they are, and leaves their
    // pushes on the panels and on the release roller.
    step(dt, drive, car, carV, hatch, hatchV, lock, lockV, inZone) {
      const N = Nxt, { onCar, onHatch, lever } = this;
      let along = this.push(dt, drive);
      onCar[0] = onCar[1] = onHatch[0] = onHatch[1] = this.onLock = 0;
      const turning = [0, 0];

      // Each panel hangs on the belt by a lever, which may turn from folded to
      // spread.
      for (let i = 0; i < this.panels; ++i) {
        const ahead = this.belt - car[i], aheadV = this.beltV - carV[i];
        lever[i] = N.leverFor(ahead);
        // How fast it turns for the belt; none past either end.
        turning[i] = ahead > 0 && ahead < N.Slack ? -1 / (N.HitchArm * cos(N.Spread - lever[i])) : 0;
        const freed = N.armOver(car[i]) >= N.ArmFree;
        this.held[i] = !freed && (this.held[i] || ahead > N.Slack - 0.0012);
        const from = this.held[i] ? N.Slack - 0.0004 : 0;
        const pull = stop(ahead - N.Slack, aheadV, HitchStiffness, HitchDamping) - stop(from - ahead, -aheadV, HitchStiffness, HitchDamping)
                     - (SpringFolded + (SpringSpread - SpringFolded) * clamp(ahead / N.Slack, 0, 1));
        along -= pull;
        onCar[i] += pull;
      }

      // The vanes on their rollers, which they come between only where they
      // have room to.
      const t = lever[0], turn = N.crankFor(t, this.down), gone = car[0] - hatch[0], goneV = carV[0] - hatchV[0];
      const folding = -N.Ear * sin(t) * turning[0];
      // How fast the sensing vane comes out for the belt, and for the strip.
      const swing = N.CrankUp * cos(turn) - N.CrankOut * sin(turn);
      const spreading = folding - (swing * cos(t) * turning[0]) / cos(turn), sinking = -swing / (N.Ear * cos(turn));
      const past = [N.sensingOut(t, this.down) + gone - N.Clearance - lock, N.closingOut(t) - gone - N.Clearance];
      if (!inZone) this.meshed = false;
      else if (!this.meshed) this.meshed = past[0] < 0.001 && past[1] < 0.001;
      this.frontForce = this.rearForce = 0;
      const aheadV = this.beltV - carV[0];
      if (this.meshed) {
        const front = (this.frontForce = stop(past[0], spreading * aheadV + sinking * this.downV + goneV - lockV, TireStiffness, TireDamping));
        const rear = (this.rearForce = stop(past[1], folding * aheadV - goneV, TireStiffness, TireDamping));
        const back = front * spreading + rear * folding;
        along -= back;
        onCar[0] += back - front + rear;
        onHatch[0] = front - rear;
        this.onLock = front;
      }

      // The strip, held up by the keeper's weight and spring but for the
      // sensing vane.
      const { down, downV } = this;
      let on = -this.frontForce * sinking - StripWeight - StripRate * down - StripDamping * downV;
      on += stop(-down, -downV, StripStiffness, StripStopDamping) - stop(down - N.StripTravel - N.StripSpare, downV, StripStiffness, StripStopDamping);

      // The car door's keeper in its interlock, on its lip or down behind it;
      // and on center-opening doors the rocker, which that keeper pushes up into
      // the other panel's fixed one.
      const latch = N.CarLatch, farther = (N.KeeperHead * cos(N.keeperTurn(t, this.down)) ** 3) / N.keeperTail(t, this.down);
      const hold = Mechanism.hook(latch, car[0], carV[0], this.lift, farther * downV);
      onCar[0] += hold.along;
      on += farther * hold.lift;
      this.keeperForce = max(abs(hold.along), hold.lift);
      if (this.panels > 1 && this.seated > 0 && car[0] < latch.play + 0.001 && car[1] < latch.play + 0.006)
        onCar[1] -= stop(car[1] - latch.play, carV[1], latch.wall, latch.wallDamping);

      this.downV += (on / StripMass) * dt;
      this.down += this.downV * dt;
      this.beltV += ((along - BeltViscous * this.beltV) / BeltMass) * dt;
      const drag = (BeltDrag / BeltMass) * dt;
      this.beltV = abs(this.beltV) <= drag ? 0 : this.beltV - (this.beltV < 0 ? -drag : drag);
      this.belt += this.beltV * dt;
    }
  };
})();
