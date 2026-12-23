'use strict';

// The moving parts of an elevator entrance, with the car standing at a
// landing: the car door and its harmonic door operator, the clutch on the car
// door, and the hoistway door with its rollers, interlock and closer.
// entrance.js has the kinds of doors, and what each panel's position means.
//
// Center opening and fitted with the Otis 6940A this is the Windows app's
// src/mechanism.cpp, carried over line for line: the same constants, the same
// contacts, the same steps, and tests/ checks it against motion recorded from
// the original. Everything else is this version's own: the GAL MOVFR operator
// with its drive arms (it works the Otis's side-opening doors too), clutch.js's
// LWZ-2 clutch, and the side-opening doors.
const Mechanism = (() => {
  const Gravity = 9.81;

  // The closer's sash weight.
  const CloserMass = 4.5;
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
  const IntermediateInertia = 0.004;
  const PulleyInertia = 0.08;
  const CrankFriction = 1.2;
  const CrankViscous = 1.0;
  const CrankStopStiffness = 4e4;
  const CrankStopDamping = 800;
  // Open, the crank would line up with its link 1/8 in. past the bumpers,
  // and its open stop holds the door 0.5 mm into them.
  const DeadCenterBeyond = 0.003;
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
  // The Otis's latch bottoms iron on iron.
  const LatchStopStiffness = 2e6;
  const LatchStopDamping = 200;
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

  class Mechanism {
    // The Windows app's operator, its crank and link straight to the car door:
    // crank arm, link, the drop from the drive pulley's center to the link's
    // pin, and the belts' reduction, which is the MOVFR's too.
    static Crank = 0.275;
    static Link = 0.6;
    static Drop = 0.03;
    static FirstStage = 4.0;
    static Reduction = 36.0;
    static MotorPoles = 6;
    static RatedTorque = 3.12;
    static RatedCurrent = 2.2;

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
    // The Otis 6940A: its vane, and the gripping roller's lever, which its
    // spring swings 3° over dead center onto a stop, and which the plate on
    // the interlock box swings back 48° over the door's last 2 in.
    static VaneThickness = 0.0127;
    static GripArm = 0.0508;
    static GripOver = 0.0524;
    static GripSet = Mechanism.FrontGap + Mechanism.LockStroke + 0.0008;
    static PlateTurn = 0.8378;
    static PlateReach = 0.0508;
    static PlateDwell = 0.0032;

    static Zone = 0.0762;
    // An arm in from the landing: how far open it keeps the hoistway door, and
    // the room its hand takes beyond the GAL's sensing vane.
    static ArmAt = 12 * 0.0254;
    static HandRoom = 0.045;
    static RestrictorStop = 0.1016;
    static ContactReach = 0.0064;

    // The clutch cam is set in degrees down from its mark, and the locking cam
    // in meters outward along the track.
    static defaults() {
      return { carWeight: 1, hatchWeight: 1, closer: 1, friction: 1, clutchCam: 0, lockingCam: 0, debris: false, stickyLock: false };
    }

    constructor() {
      this.time = 0;
      this.settings = Mechanism.defaults();
      this.fit('gal', 'center');
    }

    // Fits the equipment and hangs the doors, which leaves them shut and
    // locked, and the settings as they were.
    fit(equipment, entrance = this.entrance.key) {
      this.equipment = equipment;
      this.entrance = Entrance[entrance];
      // How far each panel goes, the car door's and the hoistway door's.
      const { travel, bumper, ratio } = this.entrance;
      this.carTravel = [travel, travel / ratio];
      this.hatchTravel = [bumper, bumper / ratio];
      // The MOVFR's drive arms: the one with the clutch, and on a center
      // opening another for the left panel.
      this.arms = equipment === 'otis' && entrance === 'center' ? [] : this.entrance.arms.map((kind) => new DriveArm(kind));
      this.clutch = new Clutch(this.arms[0]);
      this.crankInertia = this.arms.length ? MovfrInertia : CrankInertia;
      this.fitOperator();
      this.configure(this.settings);
      this.reset();
    }

    // Where the crank stands shut and open.
    fitOperator() {
      const { Crank, Link, Drop } = Mechanism, CarOpen = this.entrance.travel;
      if (this.arms.length) {
        const [arm] = this.arms;
        this.phiShut = arm.crankShut;
        this.psiOpen = arm.turned(CarOpen);
        this.psiStop = arm.turned(CarOpen + OpenStopPreload);
        return;
      }
      // The crank's geometry. Open, crank and link would line up a little
      // past the bumpers; shut, the crank stands a few degrees short of
      // folding over its link.
      const extended = Math.sqrt((Crank + Link) * (Crank + Link) - Drop * Drop);
      this.reachShut = extended - (CarOpen + DeadCenterBeyond);
      const folded = Math.sqrt((Link - Crank) * (Link - Crank) - Drop * Drop);
      const phiFold = Math.PI - Math.atan2(Drop, folded);
      const solve = (lo, hi, target) => {
        for (let k = 0; k < 80; ++k) {
          const mid = 0.5 * (lo + hi);
          if (this.reach(mid) - this.reachShut > target) lo = mid;
          else hi = mid;
        }
        return 0.5 * (lo + hi);
      };
      this.phiShut = solve(Math.PI / 2, phiFold, 0);
      const phiDead = Math.atan2(-Drop, extended);
      this.psiOpen = this.phiShut - solve(phiDead, Math.PI / 2, CarOpen);
      this.psiStop = this.phiShut - solve(phiDead, Math.PI / 2, CarOpen + OpenStopPreload);
    }

    reach(phi) {
      const { Crank, Link, Drop } = Mechanism;
      const rise = Drop + Crank * Math.sin(phi);
      return Crank * Math.cos(phi) + Math.sqrt(Math.max(0, Link * Link - rise * rise));
    }

    reachRate(phi) {
      const { Crank, Link, Drop } = Mechanism;
      const rise = Drop + Crank * Math.sin(phi);
      const run = Math.sqrt(Math.max(1e-12, Link * Link - rise * rise));
      return -Crank * Math.sin(phi) - (rise * Crank * Math.cos(phi)) / run;
    }

    // How much of the crank's travel has the car door so far open, for the
    // MOVFR's cams.
    crankShare(open) { return this.arms[0].turned(open) / this.psiOpen; }

    linkPosition(psi) { return this.reach(this.phiShut - psi) - this.reachShut; }
    linkRate(psi) { return -this.reachRate(this.phiShut - psi); }

    configure(settings) {
      this.settings = { ...settings };
      this.carMass = this.entrance.carPanel * Math.max(0.2, settings.carWeight);
      this.hatchMass = this.entrance.hatchPanel * Math.max(0.2, settings.hatchWeight);
      this.closerMass = CloserMass * Math.max(0, settings.closer);
      this.clutch.setTiming(settings);
    }

    // Doors shut and locked, all at rest, the car level.
    reset() {
      this.psi = this.psiV = 0;
      this.car = [0, 0];
      this.carV = [0, 0];
      this.hatch = [0, 0];
      this.hatchV = [0, 0];
      // Shut, the cam holds the close vane (or the plate the gripping lever)
      // all the way back, and the hook is home.
      this.grip = Mechanism.PlateTurn;
      this.gripV = 0;
      this.r = Mechanism.gripBack(Mechanism.PlateTurn);
      this.rV = 0;
      this.clutch.reset(this.settings);
      this.u = this.uV = 0;
      this.z = this.zTarget = 0;
      this.restricted = false;
      this.obstruction = 'none';
      this.obstructionIn = false;
      this.pry = this.key = this.push = false;
      this.reaching = false;
      this.arm = 0;
      this.motorTorque = this.motorCurrent = this.linkForce = 0;
      this.frontForce = this.rearForce = this.keeperForce = this.obstructionForce = 0;
    }

    static gripBack(turn) {
      return Mechanism.GripArm * (Math.cos(Mechanism.GripOver) - Math.cos(Mechanism.GripOver - turn));
    }

    // How far the plate holds the Otis's lever back, the door so far open.
    static plateTurn(xh) {
      const { PlateTurn, PlateReach, PlateDwell } = Mechanism;
      return PlateTurn * clamp((PlateReach - xh) / (PlateReach - PlateDwell), 0, 1);
    }

    setCarTarget(z) { this.zTarget = clamp(z, -0.3, 0.3); }
    get inZone() { return Math.abs(this.z) <= (this.equipment === 'gal' ? Clutch.Zone : Mechanism.Zone) + 1e-9; }

    setObstruction(obstruction) {
      if (obstruction === this.obstruction) return;
      this.obstruction = obstruction;
      this.obstructionIn = false;
      this.obstructionForce = 0;
    }

    get obstructionReach() {
      return this.obstruction === 'hand' ? this.entrance.hand : this.obstruction === 'gauge' ? this.entrance.gauge : 0;
    }

    // Reaching in from the landing to work the GAL's zone lock by hand: the
    // hoistway door has to stand a foot open, and clear of the sensing vane by
    // the breadth of a hand.
    get vaneInReach() { return this.hatch[0] - this.car[0] - this.arms[0].hubAt - Clutch.SensingFace - this.clutch.sensingOut > Mechanism.HandRoom; }
    get canReachIn() { return this.equipment === 'gal' && this.hatch[0] > Mechanism.ArmAt - 0.004 && this.vaneInReach; }
    get handOnVane() { return this.arm === 1; }

    get crankAngle() { return this.arms.length ? this.phiShut + this.psi : this.phiShut - this.psi; }
    get crankFraction() { return this.psi / this.psiOpen; }
    get motorSpeed() { return Mechanism.Reduction * this.psiV; }

    get hookLift() { return Mechanism.HookLift * this.u; }
    // Pressed against the keeper's face, prying, the hook is still home.
    get hookEngagement() {
      if (this.hatch[0] > Mechanism.HookPlay + 0.001) return 0;
      return Math.max(0, Mechanism.HookDepth - this.hookLift);
    }
    get doorLock() { return this.hookEngagement >= Mechanism.ContactDepth; }
    // The panel without the interlock has a contact of its own; a single
    // slide has no such panel.
    get hatchContact() { return this.hatch[1] <= Mechanism.ContactReach; }
    get gateSwitch() { return this.car[0] <= Mechanism.ContactReach && this.car[1] <= Mechanism.ContactReach; }

    // As the leading panels' speed makes it.
    get movingMass() { return this.entrance.share * this.carMass + this.entrance.share * this.hatchMass + this.closerMass; }
    get kineticEnergy() {
      let energy = 0;
      for (let i = 0; i < 2; ++i)
        energy += 0.5 * this.carMass * this.carV[i] * this.carV[i] + 0.5 * this.hatchMass * this.hatchV[i] * this.hatchV[i];
      return energy + 0.5 * this.closerMass * this.hatchV[0] * this.hatchV[0];
    }

    get atRest() {
      const still = 1e-4;
      if (Math.abs(this.psiV) > still / 10 || Math.abs(this.rV) > still || Math.abs(this.gripV) > 10 * still
          || Math.abs(this.uV) > still || (this.equipment === 'gal' && (!this.clutch.atRest || this.arm % 1 !== 0)))
        return false;
      for (let i = 0; i < 2; ++i)
        if (Math.abs(this.carV[i]) > still || Math.abs(this.hatchV[i]) > still) return false;
      return this.z === this.zTarget;
    }

    step(dt, drive) {
      const M = Mechanism;
      const { car, carV, hatch, hatchV, clutch, arms, carTravel, hatchTravel } = this;
      const { side, panels, ratio } = this.entrance;
      const otis = this.equipment === 'otis';
      this.time += dt;

      // The car levels toward where it was sent.
      if (this.z !== this.zTarget) {
        const move = LevelingSpeed * dt;
        const left = this.zTarget - this.z;
        this.z = Math.abs(left) <= move ? this.zTarget : this.z + (left < 0 ? -move : move);
      }
      const zone = this.inZone;
      // Out of the zone, the restrictor catches the car door once it is
      // within its reach; it can't catch a door standing open wider.
      if (!otis) this.restricted = clutch.locked;
      else if (zone) this.restricted = false;
      else if (car[0] <= M.RestrictorStop && car[1] <= M.RestrictorStop) this.restricted = true;

      // Something placed in the doorway goes in once the doors stand wider
      // than it.
      const reach = this.obstructionReach;
      const struck = side ? 1 : 2;
      if (this.obstruction !== 'none' && !this.obstructionIn) {
        let clear = true;
        for (let i = 0; i < struck; ++i) clear = clear && car[i] > reach + 0.002 && hatch[i] > reach + 0.002;
        this.obstructionIn = clear;
      }

      // The motor, on whatever the drive gives it.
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

      const fc = [0, 0], fh = [0, 0];
      let fr = 0, fu = 0;

      // The crank pushes the car door's leading panel through the link, or
      // through the drive arm and the clutch link.
      for (const arm of arms) arm.turn(this.psi);
      const [first, second] = arms;
      const rate = first ? first.doorRate : this.linkRate(this.psi);
      const drawn = first ? first.door : this.linkPosition(this.psi);
      const fLink = LinkStiffness * (drawn - car[0]) + LinkDamping * (rate * this.psiV - carV[0]);
      this.linkForce = fLink;
      fc[0] += fLink;
      let crankTorque = M.Reduction * torque - fLink * rate - CrankViscous * this.psiV;
      crankTorque += stop(-this.psi, -this.psiV, CrankStopStiffness, CrankStopDamping);
      crankTorque -= stop(this.psi - this.psiStop, this.psiV, CrankStopStiffness, CrankStopDamping);

      // The car door's other panel has an arm of its own, or a relating cable
      // ties it to the leading one, as one ties the hoistway door's: evenly
      // on center-opening doors, and at half the speed, and so with twice the
      // pull, on two-speed ones.
      if (second) {
        const push = LinkStiffness * (second.door - car[1]) + LinkDamping * (second.doorRate * this.psiV - carV[1]);
        fc[1] += push;
        crankTorque -= push * second.doorRate;
      } else if (panels > 1) {
        const carCable = RelatingStiffness * (car[0] - ratio * car[1]) + RelatingDamping * (carV[0] - ratio * carV[1]);
        fc[0] -= carCable;
        fc[1] += ratio * carCable;
      }
      if (panels > 1) {
        const hatchCable = RelatingStiffness * (hatch[0] - ratio * hatch[1]) + RelatingDamping * (hatchV[0] - ratio * hatchV[1]);
        fh[0] -= hatchCable;
        fh[1] += ratio * hatchCable;
      }

      // The panels' stops: shut, on each other or the strike jamb; the open
      // bumpers; and, outside the unlocking zone, the Otis's car door
      // restrictor.
      for (let i = 0; i < 2; ++i) {
        fc[i] += stop(-car[i], -carV[i], MeetStiffness, MeetDamping);
        fc[i] -= stop(car[i] - carTravel[i], carV[i], BumperStiffness, BumperDamping);
        if (otis && this.restricted) fc[i] -= stop(car[i] - M.RestrictorStop, carV[i], BumperStiffness, BumperDamping);
        fh[i] += stop(-hatch[i], -hatchV[i], MeetStiffness, MeetDamping);
        fh[i] -= stop(hatch[i] - hatchTravel[i], hatchV[i], BumperStiffness, BumperDamping);
      }

      // The closer pulls the hoistway door shut.
      fh[0] -= this.closerMass * Gravity;

      // The GAL's clutch has the pickup rollers and the car door between its
      // vanes, and the crank turns its cam.
      this.frontForce = this.rearForce = 0;
      if (!otis) {
        // The arm keeps the hoistway door from closing on it. The hand comes
        // off the sensing vane where the car door carries that out of reach,
        // and out altogether once the clutch has the hoistway door.
        if (this.reaching && clutch.frontForce > 0 && car[0] > M.ArmAt) this.reaching = false;
        this.arm = clamp(this.arm + (this.reaching && this.vaneInReach ? ArmRate : -ArmRate) * dt, 0, 1);
        if (this.reaching) fh[0] += stop(M.ArmAt - hatch[0], -hatchV[0], HandStiffness, HandDamping);
        clutch.step(dt, car[0], carV[0], hatch[0], hatchV[0], this.u, this.uV, zone, this.handOnVane);
        this.frontForce = clutch.frontForce;
        this.rearForce = clutch.rearForce;
        fc[0] += clutch.onCar;
        fh[0] += clutch.onHatch;
        fu += clutch.onLock;
        crankTorque += clutch.onCrank;
      } else {
        // The Otis's vane bears on the lock roller from the center side, and
        // the gripping roller on the vane from the other. The vane's push on
        // it turns its lever only as far as the arm stands out of square to
        // the vane: back below dead center, onto its stop above it.
        const lever = M.GripArm * Math.sin(this.grip - M.GripOver);
        if (zone) {
          const front = car[0] - hatch[0] - this.u - M.FrontGap;
          const frontRate = carV[0] - (hatchV[0] + this.uV);
          this.frontForce = stop(front, frontRate, VaneStiffness, VaneDamping);
          fc[0] -= this.frontForce;
          fh[0] += this.frontForce;
          fu += this.frontForce;

          const rear = hatch[0] - car[0] + M.GripSet - this.r;
          const rearRate = hatchV[0] - carV[0] - this.rV;
          this.rearForce = stop(rear, rearRate, VaneStiffness, VaneDamping);
          fh[0] -= this.rearForce;
          fc[0] += this.rearForce;
          fr += this.rearForce * lever;
        }

        // Its spring presses the lever toward its stop, and the interlock
        // box's plate holds it back over the hoistway door's last 2 in.
        fr -= GripPreload + GripRate * Math.max(0, this.grip) + GripDamping * this.gripV;
        fr += stop(-this.grip, -this.gripV, GripStiffness, GripStopDamping);
        const slope = hatch[0] > M.PlateDwell && hatch[0] < M.PlateReach ? M.PlateTurn / (M.PlateReach - M.PlateDwell) : 0;
        const held = M.PlateTurn * clamp((M.PlateReach - hatch[0]) / (M.PlateReach - M.PlateDwell), 0, 1);
        const press = stop(held - this.grip, -slope * hatchV[0] - this.gripV, GripStiffness, GripStopDamping);
        fr += press;
        fh[0] += press * slope;
      }

      // The lock arm: its weight and spring bear the hook home, and it
      // bottoms at the end of the roller's stroke.
      fu -= LockWeight + LockRate * Math.max(0, this.u) + LockDamping * this.uV;
      fu += stop(-this.u, -this.uV, VaneStiffness, VaneDamping);
      fu -= otis ? stop(this.u - M.LockStroke, this.uV, LatchStopStiffness, LatchStopDamping)
                 : stop(this.u - M.LockStroke, this.uV, VaneStiffness, VaneDamping);
      if (this.key) fu += KeyForce;

      // The hook on its keeper. Within the hook's play it may drop home.
      // Beyond it the keeper's top holds the hook up, or, if the hook is
      // down, the keeper's face catches it and holds the door. Further out,
      // the nose's ramp lifts the hook as the door comes shut on the keeper.
      this.keeperForce = 0;
      {
        const xi = hatch[0], xiV = hatchV[0];
        const y = M.HookLift * this.u, yV = M.HookLift * this.uV;
        const rampStart = M.HookPlay + M.KeeperTop;
        const rampEnd = rampStart + M.HookRamp;
        let lift = 0, along = 0;
        if (xi > M.HookPlay && xi < rampEnd) {
          if (xi <= rampStart) {
            const down = M.HookDepth - y, out = xi - M.HookPlay;
            if (down > 0) {
              if (out < down) along = -stop(out, xiV, WallStiffness, WallDamping);
              else lift = stop(down, -yV, HookStiffness, HookDamping);
            }
          } else {
            const slope = M.HookDepth / M.HookRamp;
            const under = (M.HookDepth * (rampEnd - xi)) / M.HookRamp - y;
            lift = stop(under, -slope * xiV - yV, HookStiffness, HookDamping);
            along = lift * slope;
          }
        }
        fh[0] += along;
        fu += M.HookLift * lift;
        this.keeperForce = Math.max(Math.abs(along), lift);
      }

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

      this.psiV += (crankTorque / this.crankInertia) * dt;
      this.psiV = rub(this.psiV, CrankFriction / this.crankInertia);
      for (let i = 0; i < 2; ++i) {
        const hatchMass = i === 0 ? this.hatchMass + this.closerMass : this.hatchMass;
        carV[i] += ((fc[i] - PanelViscous * carV[i]) / this.carMass) * dt;
        carV[i] = rub(carV[i], CarDrag * friction * Gravity);
        hatchV[i] += ((fh[i] - PanelViscous * hatchV[i]) / hatchMass) * dt;
        hatchV[i] = rub(hatchV[i], (HatchDrag * friction * Gravity * this.hatchMass) / hatchMass);
      }
      if (otis) this.gripV += (fr / GripInertia) * dt;
      this.uV += (fu / LockMass) * dt;
      if (this.settings.stickyLock) this.uV = rub(this.uV, StickyFriction / LockMass);

      this.psi += this.psiV * dt;
      for (let i = 0; i < 2; ++i) {
        car[i] += carV[i] * dt;
        hatch[i] += hatchV[i] * dt;
      }
      if (otis) {
        this.grip += this.gripV * dt;
        this.r = M.gripBack(this.grip);
        this.rV = M.GripArm * Math.sin(this.grip - M.GripOver) * this.gripV;
      }
      this.u += this.uV * dt;
    }
  }

  // What turns with the drive pulley, reckoned there: the motor, the
  // intermediate shaft, and the pulley. The MOVFR's belt and chain each step
  // down about six to one, over pulleys of cast aluminum.
  const MovfrInertia = MotorInertia * Mechanism.Reduction * Mechanism.Reduction + 0.025 * 6 * 6 + PulleyInertia;
  const CrankInertia = MotorInertia * Mechanism.Reduction * Mechanism.Reduction
                       + IntermediateInertia * (Mechanism.Reduction / Mechanism.FirstStage)
                             * (Mechanism.Reduction / Mechanism.FirstStage)
                       + PulleyInertia;
  // The Otis's gripping lever, reckoned about its pivot: its torsion spring
  // snaps it over center, yet is light enough that the closer can still press
  // its follower along the plate.
  const GripInertia = 0.15 * Mechanism.GripArm * Mechanism.GripArm;
  const GripPreload = 0.4;
  const GripRate = 0.45;
  const GripDamping = 6 * Mechanism.GripArm * Mechanism.GripArm;
  const GripStiffness = VaneStiffness * Mechanism.GripArm * Mechanism.GripArm;
  const GripStopDamping = VaneDamping * Mechanism.GripArm * Mechanism.GripArm;

  // An induction motor's torque for its slip, on constant volts per hertz
  // (Kloss).
  const Breakdown = BreakdownRatio * Mechanism.RatedTorque;
  const BreakdownSlip = (BreakdownRatio + Math.sqrt(BreakdownRatio * BreakdownRatio - 1)) * RatedSlip;
  const motorTorqueFor = (slip) =>
    Math.abs(slip) < 1e-9 ? 0 : (2 * Breakdown) / (slip / BreakdownSlip + BreakdownSlip / slip);

  return Mechanism;
})();
