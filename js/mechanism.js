'use strict';

// The moving parts of an elevator entrance, with the car standing at a
// landing: the car door and its harmonic door operator, the clutch on the car
// door, and the hoistway door with its rollers, interlock and closer.
// entrance.js has the kinds of doors, and what each panel's position means.
//
// It grew from the Windows app's src/mechanism.cpp, and has its panels, motor,
// hook and closer. The GAL MOVFR operator with its drive arms, clutch.js's
// LWZ-2 clutch, blocks.js's drive blocks, nxt.js's MONXT and the side-opening
// doors are this version's own.
const Mechanism = (() => {
  const Gravity = 9.81;

  // The hangers' rollers and the gibs, as a share of the panel's weight, and
  // a little drag growing with speed.
  const CarDrag = 0.03;
  const HatchDrag = 0.03;
  const PanelViscous = 4.0;

  // The motor: six poles, 60 rpm of slip at full load, breaking down at two
  // and a half times its rated torque.
  const RatedSlip = (2 * Math.PI * 60) / 60;
  const BreakdownRatio = 2.5;
  const MagnetizingShare = 0.55;
  const MotorInertia = 0.0028;
  const PulleyInertia = 0.08;
  const CrankFriction = 1.2;
  const CrankViscous = 1.0;
  const CrankStopStiffness = 4e4;
  const CrankStopDamping = 800;
  // The crank's open stop holds the door 0.5 mm into its bumpers.
  const OpenStopPreload = 0.0005;

  // The connecting link and hangers, and the relating cables, as springs.
  const LinkStiffness = 3e5;
  const LinkDamping = 2500;
  const RelatingStiffness = 1.2e5;
  const RelatingDamping = 900;

  // The astragals where the panels meet, and the open bumpers.
  const MeetStiffness = 1e5;
  const MeetDamping = 1500;
  const BumperStiffness = 2e5;
  const BumperDamping = 2000;

  // The vanes' faces on the rollers' tires.
  const VaneStiffness = 2e5;
  const VaneDamping = 100;
  // The lock arm, reckoned at the lock release roller.
  const LockMass = 0.12;
  const LockWeight = 3.0;
  const LockRate = 150;
  const LockDamping = 1.5;
  const StickyFriction = 5.0;
  // The hook on its keeper.
  const HookStiffness = 3e4;
  const HookDamping = 30;
  const WallStiffness = 3e5;
  const WallDamping = 1500;

  // Hands on the doors.
  const PryForce = 130;
  const KeyForce = 25;
  const PushForce = 150;

  // A forearm in the doorway, and a door force gauge, which the inspector
  // eases each leading edge onto by hand.
  const HandStiffness = 2e4;
  const HandDamping = 800;
  // How fast an arm goes in and out, in shares of its reach a second.
  const ArmRate = 8;
  const GaugeStiffness = 1.5e4;
  const GaugeDamping = 600;
  const CatchReach = 0.06;
  const CatchDamping = 1500;
  const CatchCreep = 0.05;

  // Grit in the hoistway door's sill, 1/8 in. short of shut.
  const DebrisAt = 0.003;
  const DebrisForce = 90;
  const DebrisStiffness = 2e5;
  const DebrisDamping = 5000;

  const LevelingSpeed = 0.05;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // A stop's push for a penetration and the speed it grows at, never pulling.
  const stop = (depth, rate, stiffness, damping) =>
    depth > 0 ? Math.max(0, stiffness * depth + damping * rate) : 0;

  const closers = new Map();  // by the kind of doors

  class Mechanism {
    // The motor's belt and the chain after it, together.
    static Reduction = 36.0;
    static MotorPoles = 6;
    static RatedTorque = 3.12;
    static RatedCurrent = 2.2;

    // What works the car door: GAL's harmonic MOVFR, or its MONXT, with a belt, or
    // Westinghouse's Master type of 1956, with a worm gear.
    static Operators = ['movfr', 'monxt', 'master'];

    // The clutch and interlock.
    static RollerRadius = 0.0159;
    static FrontGap = 0.0048;
    static LockStroke = 0.00635;
    static HookLift = 2.4;
    static HookDepth = 0.0095;
    static HookPlay = 0.0016;
    static ContactDepth = 0.0064;
    static KeeperTop = 0.008;
    static HookRamp = 0.01;
    // An arm in from the landing: how far open it keeps the hoistway door, and
    // the room its hand takes beyond the GAL's sensing vane.
    static ArmAt = 12 * 0.0254;
    static HandRoom = 0.045;
    static ContactReach = 0.0064;

    // What couples the doors and locks the hoistway door: GAL's clutch on the
    // car door, to rollers and an interlock on the other; the Westinghouse E5A's
    // drive blocks, worked by a fixed vane; or the block of its older B-2, with no
    // moving parts, with such a vane, and a retiring cam for the lock. The MONXT
    // comes with its own, 'nxt', and takes no other.
    static Interlocks = ['gal', 'e5a', 'block'];
    // The hook, for either: how far what lifts it goes, and how far it lifts
    // for that; how deep it hangs in its keeper, its play there, and how deep
    // the contact makes; how wide the keeper and the hook's foot are, and the
    // ramp that lifts it over. Then its weight and spring, as felt where it is
    // lifted; and how stiffly the keeper stands.
    static Latch = {
      stroke: Mechanism.LockStroke, lift: Mechanism.HookLift, depth: Mechanism.HookDepth, play: Mechanism.HookPlay, contact: Mechanism.ContactDepth,
      top: Mechanism.KeeperTop, ramp: Mechanism.HookRamp,
      mass: LockMass, weight: LockWeight, rate: LockRate, damping: LockDamping, stopDamping: VaneDamping, sticky: StickyFriction,
      wall: WallStiffness, wallDamping: WallDamping,
    };

    // The clutch cam is set in degrees down from its mark, and the locking cam
    // in meters outward along the track. The E5A's vane is set in meters outward
    // along the car door, and its opening block's stop bolt in meters out; so is
    // the stop of the MONXT's release roller. The solid block is set in meters
    // outward along the hoistway door, and its retiring cam toward the landing.
    static defaults() {
      return { carWeight: 1, hatchWeight: 1, closer: 1, friction: 1, clutchCam: 0, lockingCam: 0, vaneSet: 0, blockStop: 0, rollerStop: 0, blockSet: 0, camSet: 0, debris: false, stickyLock: false };
    }

    // A hook on its keeper, the door so far open and the hook so far lifted.
    // Within the hook's play it may drop home. Beyond it the keeper's top holds
    // the hook up, or, if the hook is down, the keeper's face catches it and
    // holds the door. Further out, the nose's ramp lifts the hook as the door
    // comes shut on the keeper.
    static hook(latch, xi, xiV, y, yV) {
      const rampStart = latch.play + latch.top;
      const rampEnd = rampStart + latch.ramp;
      let lift = 0, along = 0;
      if (xi > latch.play && xi < rampEnd) {
        if (xi <= rampStart) {
          const down = latch.depth - y, out = xi - latch.play;
          if (down > 0) {
            if (out < down) along = -stop(out, xiV, latch.wall, latch.wallDamping);
            else lift = stop(down, -yV, HookStiffness, HookDamping);
          }
        } else {
          const slope = latch.depth / latch.ramp;
          const under = (latch.depth * (rampEnd - xi)) / latch.ramp - y;
          lift = stop(under, -slope * xiV - yV, HookStiffness, HookDamping);
          along = lift * slope;
        }
      }
      return { lift, along };
    }

    constructor() {
      this.time = 0;
      this.settings = Mechanism.defaults();
      this.closerShare = 1;
      this.fit('center');
    }

    // Hangs the doors with one operator and interlock or another, which leaves
    // them shut and locked, and the settings as they were.
    fit(entrance, interlock = this.coupled || 'gal', operator = this.operator || 'movfr') {
      this.entrance = Entrance[entrance];
      this.closer = Mechanism.closerOf(this.entrance);
      this.operator = operator;
      // The MOVFR's interlock is remembered while the MONXT is on.
      this.coupled = interlock;
      this.interlock = operator === 'monxt' ? 'nxt' : interlock;
      // How far each panel goes, the car door's and the hoistway door's.
      const { travel, bumper, ratio } = this.entrance;
      this.carTravel = [travel, travel / ratio];
      this.hatchTravel = [bumper, bumper / ratio];
      // The drive arms of the MOVFR, or of the Master type: the one with the
      // clutch, and on a center opening another for the left panel.
      this.arms = operator === 'monxt' ? [] : operator === 'master' ? Master.arms(this.entrance) : this.entrance.arms.map((kind) => new DriveArm(kind));
      const [arm] = this.arms;
      this.clutch = operator === 'monxt' ? new Nxt(this.entrance) : interlock === 'e5a' ? new DriveBlocks() : interlock === 'block' ? new SolidBlock() : new Clutch(arm);
      this.latch = this.clutch.constructor.Latch || Mechanism.Latch;
      this.belt = operator === 'monxt' ? this.clutch : null;
      // The car's retiring cam, where the lock is one that it works.
      this.cam = this.interlock === 'block' ? new Freight.RetiringCam(SolidBlock.Throw) : null;
      // Spread, the MONXT's clutch has the car door just where the hoistway door
      // is, and both stop together.
      if (this.belt) this.carTravel = [...this.hatchTravel];
      // Where the MOVFR's crank stands shut and open.
      this.phiShut = arm ? arm.crankShut : 0;
      this.psiOpen = arm ? arm.turned(travel) : 1;
      this.psiStop = arm ? arm.turned(travel + OpenStopPreload) : 1;
      this.configure(this.settings);
      this.reset();
    }

    // How much of the crank's travel has the car door so far open, for the
    // MOVFR's cams.
    crankShare(open) { return this.arms[0].turned(open) / this.psiOpen; }
    // How much of its travel the operator has gone, for its cams or encoder.
    get operatorShare() { return this.belt ? this.belt.share : this.crankFraction; }

    // The closer that a kind of doors has.
    static closerOf(kind) {
      if (!closers.has(kind)) closers.set(kind, new SpringCloser(kind.closer, kind.bumper));
      return closers.get(kind);
    }
    // This door's own closer: so strong, as a share of what it was designed to be.
    hangCloser(share) {
      this.closerShare = share;
      this.configure(this.settings);
    }

    configure(settings) {
      this.settings = { ...settings };
      this.carMass = this.entrance.carPanel * Math.max(0.2, settings.carWeight);
      this.hatchMass = this.entrance.hatchPanel * Math.max(0.2, settings.hatchWeight);
      // How far up its arm the spring's guide is clamped, for that.
      this.closerGuide = this.closer.guideFor(this.closerShare * Math.max(0, settings.closer));
      this.clutch.setTiming(settings);
      // How far the lock release roller, or what does its work, goes to its stop.
      this.lockStroke = this.latch.stroke + (this.belt ? settings.rollerStop : 0);
    }

    // Doors shut, all at rest, the car level or so far from it. They are locked, unless a
    // retiring cam is down there and has the lock's roller in.
    reset(z = 0) {
      this.psi = this.psiV = 0;
      this.car = [0, 0];
      this.carV = [0, 0];
      this.hatch = [0, 0];
      this.hatchV = [0, 0];
      // Shut, the cam holds the close vane all the way back, and the hook is
      // home.
      this.clutch.reset(this.settings);
      this.cam?.reset();
      this.u = this.cam ? Math.min(this.lockStroke, Math.max(0, this.cam.push(z) + this.settings.camSet)) : 0;
      this.uV = 0;
      this.shaft = this.u;
      this.z = this.zTarget = z;
      this.obstruction = 'none';
      this.obstructionIn = false;
      this.pry = this.key = this.push = false;
      this.reaching = false;
      this.arm = 0;
      this.motorTorque = this.motorCurrent = this.linkForce = 0;
      this.frontForce = this.rearForce = this.keeperForce = this.obstructionForce = 0;
    }

    setCarTarget(z) { this.zTarget = clamp(z, -0.3, 0.3); }
    get inZone() { return Math.abs(this.z) <= this.clutch.constructor.Zone + 1e-9; }
    // Whether what is on the car door can reach what is on the other, which with a cam
    // for the lock is farther than that unlocks it.
    get coupledHere() { return Math.abs(this.z) <= (this.clutch.constructor.VaneZone || this.clutch.constructor.Zone) + 1e-9; }
    // Whether the zone lock has the car door.
    get restricted() { return this.clutch.locked; }

    setObstruction(obstruction) {
      if (obstruction === this.obstruction) return;
      this.obstruction = obstruction;
      this.obstructionIn = false;
      this.obstructionForce = 0;
    }

    get obstructionReach() {
      return this.obstruction === 'hand' ? this.entrance.hand : this.obstruction === 'gauge' ? this.entrance.gauge : 0;
    }

    // Reaching in from the landing to work the zone lock by hand: the
    // hoistway door has to stand a foot open, and clear of the sensing vane by
    // the breadth of a hand. Only GAL's clutch has one.
    get vaneInReach() { return this.interlock === 'gal' && this.hatch[0] - this.car[0] - this.arms[0].hubAt - Clutch.SensingFace - this.clutch.sensingOut > Mechanism.HandRoom; }
    get canReachIn() { return this.hatch[0] > Mechanism.ArmAt - 0.004 && this.vaneInReach; }
    get handOnVane() { return this.arm === 1; }

    get crankAngle() { return this.phiShut + this.psi; }
    get crankFraction() { return this.psi / this.psiOpen; }
    get motorSpeed() { return this.belt ? this.belt.motorSpeed : Mechanism.Reduction * this.psiV; }

    get hookLift() { return this.latch.lift * this.u; }
    // Pressed against the keeper's face, prying, the hook is still home.
    get hookEngagement() {
      if (this.hatch[0] > this.latch.play + 0.001) return 0;
      return Math.max(0, this.latch.depth - this.hookLift);
    }
    // Shut, whether locked or not; and the car sent off, but waiting for the cam to let
    // the lock go home.
    get hatchShut() { return this.hatch[0] <= Mechanism.ContactReach && this.hatchContact; }
    get doorsShut() { return this.hatchShut && this.gateSwitch; }
    get waits() { return !!this.cam && this.z !== this.zTarget && this.doorsShut && !this.doorLock; }
    get doorLock() { return this.hookEngagement >= this.latch.contact; }
    // The panel without the interlock has a contact of its own; a single
    // slide has no such panel.
    get hatchContact() { return this.hatch[1] <= (this.belt ? this.latch.play + 0.001 : Mechanism.ContactReach); }
    get gateSwitch() { return this.belt ? this.belt.contact(this.car) : this.car[0] <= Mechanism.ContactReach && this.car[1] <= Mechanism.ContactReach; }

    // As the leading panels' speed makes it.
    get movingMass() { return this.entrance.share * this.carMass + this.entrance.share * this.hatchMass + this.closer.mass; }
    // What the closer pulls with, newtons: now, and with the door shut.
    get closerPull() { return this.closer.pull(this.hatch[0], this.closerGuide); }
    get closerShut() { return this.closer.pull(0, this.closerGuide); }
    get kineticEnergy() {
      let energy = 0;
      for (let i = 0; i < 2; ++i)
        energy += 0.5 * this.carMass * this.carV[i] * this.carV[i] + 0.5 * this.hatchMass * this.hatchV[i] * this.hatchV[i];
      return energy + 0.5 * this.closer.mass * this.hatchV[0] * this.hatchV[0];
    }

    get atRest() {
      const still = 1e-4;
      if (Math.abs(this.psiV) > still / 10 || Math.abs(this.uV) > still || !this.clutch.atRest || this.cam?.still === false || this.arm % 1 !== 0)
        return false;
      for (let i = 0; i < 2; ++i)
        if (Math.abs(this.carV[i]) > still || Math.abs(this.hatchV[i]) > still) return false;
      return this.z === this.zTarget;
    }

    // The MOVFR's motor, on whatever the drive gives it, turns the crank; and
    // the crank pushes the car door's leading panel through the drive arm and
    // the clutch link, and on center-opening doors the other through an arm of
    // its own. Leaves those pushes, and returns what is left to turn the crank.
    turnCrank(drive, fc) {
      const M = Mechanism, { car, carV, arms } = this;
      const motorSpeed = M.Reduction * this.psiV;
      let torque = 0;
      if (drive.on) {
        const sync = (4 * Math.PI * clamp(drive.frequency, -90, 90)) / M.MotorPoles;
        torque = clamp(motorTorqueFor(sync - motorSpeed), -drive.torqueLimit, drive.torqueLimit);
        const load = torque / M.RatedTorque;
        this.motorCurrent = M.RatedCurrent * Math.sqrt(MagnetizingShare * MagnetizingShare
                                                       + (1 - MagnetizingShare * MagnetizingShare) * load * load);
      } else {
        this.motorCurrent = 0;
      }
      this.motorTorque = torque;

      for (const arm of arms) arm.turn(this.psi);
      const [first, second] = arms;
      const rate = first.doorRate;
      const fLink = LinkStiffness * (first.door - car[0]) + LinkDamping * (rate * this.psiV - carV[0]);
      this.linkForce = fLink;
      fc[0] += fLink;
      let crankTorque = M.Reduction * torque - fLink * rate - CrankViscous * this.psiV;
      crankTorque += stop(-this.psi, -this.psiV, CrankStopStiffness, CrankStopDamping);
      crankTorque -= stop(this.psi - this.psiStop, this.psiV, CrankStopStiffness, CrankStopDamping);
      if (second) {
        const push = LinkStiffness * (second.door - car[1]) + LinkDamping * (second.doorRate * this.psiV - carV[1]);
        fc[1] += push;
        crankTorque -= push * second.doorRate;
      }
      return crankTorque;
    }

    // The MONXT's belt and clutch, run on. Leaves their pushes on the doors, and
    // returns the one on the release roller.
    runBelt(dt, drive, fc, fh) {
      const { belt } = this;
      belt.step(dt, drive, this.car, this.carV, this.hatch, this.hatchV, this.u, this.uV, this.inZone);
      this.motorTorque = belt.torque;
      this.motorCurrent = belt.current;
      this.linkForce = belt.onCar[0];
      for (let i = 0; i < 2; ++i) {
        fc[i] += belt.onCar[i];
        fh[i] += belt.onHatch[i];
      }
      return belt.onLock;
    }

    step(dt, drive) {
      const M = Mechanism;
      const { car, carV, hatch, hatchV, clutch, latch, belt, carTravel, hatchTravel } = this;
      const { side, panels, ratio } = this.entrance;
      this.time += dt;

      // The car levels toward where it was sent.
      if (this.z !== this.zTarget && !this.waits) {
        const move = LevelingSpeed * dt;
        const left = this.zTarget - this.z;
        this.z = Math.abs(left) <= move ? this.zTarget : this.z + (left < 0 ? -move : move);
      }

      // Something placed in the doorway goes in once the doors stand wider
      // than it.
      const reach = this.obstructionReach;
      const struck = side ? 1 : 2;
      if (this.obstruction !== 'none' && !this.obstructionIn) {
        let clear = true;
        for (let i = 0; i < struck; ++i) clear = clear && car[i] > reach + 0.002 && hatch[i] > reach + 0.002;
        this.obstructionIn = clear;
      }

      const fc = [0, 0], fh = [0, 0];
      let fu = 0, crankTorque = 0;

      // The operator works the car door: the MOVFR through its crank and arms,
      // the MONXT through its belt and clutch, which has the rollers too.
      if (belt) fu += this.runBelt(dt, drive, fc, fh);
      else crankTorque = this.turnCrank(drive, fc);

      // On two-speed doors a relating cable ties the car door's other panel to
      // the leading one, as one ties the hoistway door's: evenly on
      // center-opening doors, and at half the speed, and so with twice the
      // pull, on two-speed ones.
      if (side && panels > 1) {
        const carCable = RelatingStiffness * (car[0] - ratio * car[1]) + RelatingDamping * (carV[0] - ratio * carV[1]);
        fc[0] -= carCable;
        fc[1] += ratio * carCable;
      }
      if (panels > 1) {
        const hatchCable = RelatingStiffness * (hatch[0] - ratio * hatch[1]) + RelatingDamping * (hatchV[0] - ratio * hatchV[1]);
        fh[0] -= hatchCable;
        fh[1] += ratio * hatchCable;
      }

      // The panels' stops: shut, on each other or the strike jamb; and the
      // open bumpers.
      for (let i = 0; i < 2; ++i) {
        fc[i] += stop(-car[i], -carV[i], MeetStiffness, MeetDamping);
        fc[i] -= stop(car[i] - carTravel[i], carV[i], BumperStiffness, BumperDamping);
        fh[i] += stop(-hatch[i], -hatchV[i], MeetStiffness, MeetDamping);
        fh[i] -= stop(hatch[i] - hatchTravel[i], hatchV[i], BumperStiffness, BumperDamping);
      }

      // The closer's spring pulls the hoistway door shut.
      fh[0] -= this.closer.pull(hatch[0], this.closerGuide);

      // The clutch has the pickup rollers and the car door between its vanes,
      // and the crank turns its cam; or the fixed vane is between the drive
      // blocks. An arm in from the landing keeps the hoistway door from closing
      // on it. Its hand comes off the sensing vane where the car door carries
      // that out of reach, and out altogether once the clutch has the hoistway
      // door.
      if (this.reaching && clutch.frontForce > 0 && car[0] > M.ArmAt) this.reaching = false;
      this.arm = clamp(this.arm + (this.reaching && this.vaneInReach ? ArmRate : -ArmRate) * dt, 0, 1);
      if (this.reaching) fh[0] += stop(M.ArmAt - hatch[0], -hatchV[0], HandStiffness, HandDamping);
      if (!belt) {
        clutch.step(dt, car[0], carV[0], hatch[0], hatchV[0], this.u, this.uV, this.coupledHere, this.handOnVane);
        fc[0] += clutch.onCar;
        fh[0] += clutch.onHatch;
        fu += clutch.onLock;
        crankTorque += clutch.onCrank;
      }
      this.frontForce = clutch.frontForce;
      this.rearForce = clutch.rearForce;

      // The lock arm: its weight and spring bear the hook home, and it
      // bottoms at the end of the roller's stroke.
      fu -= latch.weight + latch.rate * Math.max(0, this.u) + latch.damping * this.uV;
      fu += stop(-this.u, -this.uV, VaneStiffness, latch.stopDamping);
      fu -= stop(this.u - this.lockStroke, this.uV, latch.stopStiffness || VaneStiffness, latch.stopDamping);
      if (this.key) fu += KeyForce;
      // The retiring cam pushes the lock's roller in as far as it is down.
      if (this.cam) {
        const reach = this.cam.push(this.z) + this.settings.camSet, push = stop(reach - this.u, -this.uV, SolidBlock.RollerStiffness, SolidBlock.RollerDamping);
        this.cam.step(dt, drive.cam, push);
        fu += push;
        // Its shaft goes as far as the cam has it, or the latch leans on it: the key, and the
        // wall the nose rides over, lift the latch alone.
        this.shaft = Math.max(Math.min(this.shaft, this.u), Math.min(this.u, reach));
      }

      // The hook on its keeper.
      const hold = M.hook(latch, hatch[0], hatchV[0], latch.lift * this.u, latch.lift * this.uV);
      fh[0] += hold.along;
      fu += latch.lift * hold.lift;
      this.keeperForce = Math.max(Math.abs(hold.along), hold.lift);

      // Grit in the sill holds the hoistway door short of shut.
      if (this.settings.debris)
        fh[0] += Math.min(DebrisForce, stop(DebrisAt - hatch[0], 0, DebrisStiffness, 0))
                 + stop(DebrisAt - hatch[0], -hatchV[0], 0, DebrisDamping);

      // Something in the doorway, struck by each panel's leading edge.
      this.obstructionForce = 0;
      if (this.obstructionIn) {
        const hand = this.obstruction === 'hand';
        const k = hand ? HandStiffness : GaugeStiffness;
        const c = hand ? HandDamping : GaugeDamping;
        const felt = [0, 0];
        const catchEdge = (x, v) =>
          !hand && v < -CatchCreep && x > reach && x < reach + CatchReach ? -CatchDamping * (v + CatchCreep) : 0;
        for (let i = 0; i < struck; ++i) {
          const onCar = stop(reach - car[i], -carV[i], k, c);
          const onHatch = stop(reach - hatch[i], -hatchV[i], k, c);
          fc[i] += onCar + catchEdge(car[i], carV[i]);
          fh[i] += onHatch + catchEdge(hatch[i], hatchV[i]);
          felt[i] = onCar + onHatch;
        }
        this.obstructionForce = side ? felt[0] : 0.5 * (felt[0] + felt[1]);
      }

      // Hands on the doors.
      if (this.pry) fh[0] += PryForce;
      if (this.push) fc[0] += PushForce;

      // Friction slows what moves, and holds what stands unless pushed
      // harder than it can hold.
      const rub = (v, perMass) => {
        const loss = perMass * dt;
        return Math.abs(v) <= loss ? 0 : v - (v < 0 ? -loss : loss);
      };
      const friction = Math.max(0.05, this.settings.friction);

      this.psiV += (crankTorque / CrankInertia) * dt;
      this.psiV = rub(this.psiV, CrankFriction / CrankInertia);
      for (let i = 0; i < 2; ++i) {
        const hatchMass = i === 0 ? this.hatchMass + this.closer.mass : this.hatchMass;
        carV[i] += ((fc[i] - PanelViscous * carV[i]) / this.carMass) * dt;
        carV[i] = rub(carV[i], CarDrag * friction * Gravity);
        hatchV[i] += ((fh[i] - PanelViscous * hatchV[i]) / hatchMass) * dt;
        hatchV[i] = rub(hatchV[i], (HatchDrag * friction * Gravity * this.hatchMass) / hatchMass);
      }
      this.uV += (fu / latch.mass) * dt;
      if (this.settings.stickyLock) this.uV = rub(this.uV, latch.sticky / latch.mass);

      this.psi += this.psiV * dt;
      for (let i = 0; i < 2; ++i) {
        car[i] += carV[i] * dt;
        hatch[i] += hatchV[i] * dt;
      }
      this.u += this.uV * dt;
    }
  }

  // What turns with the drive pulley, reckoned there: the motor, the
  // intermediate shaft, and the pulley. The belt and chain each step
  // down about six to one, over pulleys of cast aluminum.
  const CrankInertia = MotorInertia * Mechanism.Reduction * Mechanism.Reduction + 0.025 * 6 * 6 + PulleyInertia;

  // An induction motor's torque for its slip, on constant volts per hertz
  // (Kloss).
  const Breakdown = BreakdownRatio * Mechanism.RatedTorque;
  const BreakdownSlip = (BreakdownRatio + Math.sqrt(BreakdownRatio * BreakdownRatio - 1)) * RatedSlip;
  const motorTorqueFor = (slip) =>
    Math.abs(slip) < 1e-9 ? 0 : (2 * Breakdown) / (slip / BreakdownSlip + BreakdownSlip / slip);

  return Mechanism;
})();
