'use strict';

// The entrance in three dimensions, posed from the mechanism.
//
// Across and up, the Otis's working parts stand where the Windows app draws
// them and the GAL's where clutch.js has them, so what touches in the physics
// touches here. The depths are what lets the car pass a landing: the hoistway
// door's rollers stop short of the car's sill, the car door's vanes stop
// short of the landing's, and the two overlap between, by 5/8 in. for the GAL.
//
// z = 0 is the hoistway door's face toward the car, which stands toward +z.
const Scene = (() => {
  const M = Mechanism, C = Clutch, A = DriveArm, In = 0.0254;
  const { box, disc, discAt, lathe, circle, rect, roundRect, curve, hull, plate, tube, coil, bolt, Shape } = Shapes;
  const { cos, sin, PI, asin, min, max, abs } = Math;
  const clamp = (v, lo, hi) => min(max(v, lo), hi);

  const Hd = M.DoorHeight, PW = M.PanelWidth, H = M.Half, R = M.RollerRadius;

  // ---- Where things stand, across and up. ----

  const HatchRail = Hd + 0.17, CarRail = Hd + 0.2, WheelRadius = 0.03;

  // The GAL release rollers, level with the clutch's hub, the link up the
  // door, and the beak at its top.
  const HubX = A.HubAt, RollerY = Hd - A.HubDown;
  const LockX = HubX + C.SensingFace + C.FrontGap + R;
  const PickupX = LockX + C.RollerSpacing;
  const CrankArm = 0.035, LiftArm = 0.048;
  const LinkX = LockX - LiftArm;
  const BeakY = Hd + 0.09, BeakClevis = 0.04;
  const BeakLength = (BeakClevis * M.HookLift * CrankArm) / LiftArm;
  const BeakPivotX = LinkX + BeakClevis;
  const NoseWidth = 0.008, NoseHang = 0.03;
  const NoseRight = BeakPivotX - BeakLength + NoseWidth / 2;
  const KeeperFace = NoseRight + M.HookPlay;
  const KeeperTopY = BeakY - NoseHang + M.HookDepth;
  const LockBox = { left: KeeperFace - 0.105, bottom: BeakY - 0.055, right: KeeperFace + M.HookRamp + 0.016, top: BeakY + 0.03 };

  // The LWZ-2, about its hub: the sensing vane's pins and links, the
  // retracting arm they lift, and the locking rod at its end.
  const BarX = C.SensingFace - 0.0024, BarPins = [3.9 * In, -5.2 * In];
  const LiftPivot = [BarX + C.ArmPin, BarPins[0]], RodX = LiftPivot[0] - C.ArmLength;
  const CouplerHalf = 0.007, CouplerSpring = 0.026;
  // And its zone lock, over the car door: the bracket's pivot, the level its
  // tab rides at, and the locking cam's roller.
  const TabY = Hd + 0.125, TabRise = 0.0075;
  const LockPivot = [HubX + RodX - C.RodArm, TabY - TabRise];
  const CamRollerX = LockPivot[0] + C.TabArm;

  // The Otis 6940A.
  const ClutchAt = 0.1, OtisLockX = ClutchAt + M.FrontGap + R;
  const VaneReach = M.Zone + R + 0.004;
  const OtisRollerY = Hd + 0.03;
  const LatchLeg = 0.04, LatchArm = M.HookLift * LatchLeg;
  const LatchPivotY = OtisRollerY + LatchLeg;
  const HookX = OtisLockX - LatchArm, HookWidth = 0.008, HookTopY = LatchPivotY + 0.022;
  const OtisKeeperFace = HookX + HookWidth / 2 + M.HookPlay;
  const KeeperBottomY = HookTopY - M.HookDepth;
  const InterlockBox = { left: OtisKeeperFace - 0.065, bottom: LatchPivotY + 0.01, right: OtisKeeperFace + M.HookRamp + 0.004, top: HookTopY + 0.045 };
  const GripX = ClutchAt - M.VaneThickness + M.GripSet - R;
  const GripPivot = [GripX - M.GripArm * cos(M.GripOver), OtisRollerY - M.GripArm * sin(M.GripOver)];
  const TailArm = 0.045, TailHeading = (165 * PI) / 180, TailRadius = 0.005;
  const GripStopAt = 0.022, GripStopRadius = 0.003;
  const SpringY = 0.036;  // the latch's spring, over its pivot

  // The operator.
  const PulleyY = Hd + 0.42, LinkPinAt = 0.3, DriveRadius = 0.18, StopRadius = 0.15, StopRoller = 0.02;
  const StopAhead = (70 * PI) / 180, GalStopAhead = (222 * PI) / 180;
  const Intermediate = [-0.5, Hd + 0.74], Motor = [-0.86, Hd + 0.5];
  const IntermediateBig = 0.1, IntermediateSmall = 0.02, MotorPulley = 0.025, MotorRadius = 0.11;

  const CloserX = 1.19, CloserSheave = 0.022;
  const HatchSheaveX = 1.12, CarSheaveX = 1.205, SheaveRadius = 0.02;

  // ---- How deep they stand. ----

  const Z = {
    roller: [0.022, 0.044], vaneTip: 0.026, vaneSolid: 0.052,
    galRoller: [0.0185, 0.0405], galTip: 0.0405 - C.Engagement, base: 0.0405 - C.Engagement + C.Reach, baseBack: 0.0865,
    clutchLink: [0.0868, 0.0918], arm: [0.0925, 0.1], armLink: [0.0845, 0.0905], rod: 0.1045, bracket: [0.1085, 0.111], guide: [0.1113, 0.1136], tab: [0.109, 0.118], lockingCam: [0.1145, 0.1197],
    carDoor: [0.125, 0.157], hatchDoor: [-0.032, 0],
    hatchCable: -0.047, carCable: 0.137,
    frame: [0.2, 0.206], firstBelt: [0.212, 0.226], secondBelt: [0.232, 0.25], stop: [0.2505, 0.2575], crank: [0.26, 0.268], link: [0.271, 0.277],
  };

  // ---- What they are made of. ----

  const Zinc = { color: [0.6, 0.62, 0.64], metal: 1, rough: 0.36 };
  const Bright = { color: [0.78, 0.79, 0.8], metal: 1, rough: 0.2 };
  const Aluminum = { color: [0.66, 0.67, 0.69], metal: 1, rough: 0.42 };
  const Stainless = { color: [0.58, 0.585, 0.59], metal: 1, rough: 0.27, pattern: 1 };
  const CarStainless = { ...Stainless, phantom: true };
  // The car door's own brackets, which stand before the interlock.
  const CarZinc = { ...Zinc, phantom: true }, CarBracket = { color: [0.2, 0.21, 0.22], rough: 0.45, phantom: true };
  const CarPaint = { color: [0.16, 0.26, 0.42], rough: 0.5, phantom: true };
  const HeaderPaint = { color: [0.055, 0.075, 0.115], rough: 0.42, pattern: 4 };
  const DoorPaint = { color: [0.24, 0.26, 0.27], rough: 0.5, pattern: 4 };
  const GrayPaint = { color: [0.2, 0.21, 0.22], rough: 0.45, pattern: 4 };
  const Rubber = { color: [0.018, 0.018, 0.02], rough: 0.7 };
  const Nylon = { color: [0.72, 0.68, 0.56], rough: 0.4 };
  const Brass = { color: [0.72, 0.5, 0.17], metal: 1, rough: 0.28 };
  const Olive = { color: [0.42, 0.31, 0.12], metal: 1, rough: 0.36 };  // the beak's dichromate
  const Copper = { color: [0.85, 0.42, 0.26], metal: 1, rough: 0.25 };
  const Casting = { color: [0.028, 0.029, 0.031], rough: 0.5, metal: 0.25 };
  const BlackSteel = { color: [0.02, 0.021, 0.023], rough: 0.36 };
  const Insulator = { color: [0.012, 0.012, 0.012], rough: 0.32 };
  const VanePaint = { color: [0.02, 0.2, 0.55], rough: 0.32, metal: 0.1 };
  // What stands between the car and the rollers: the Otis vane's blade back
  // of them, and the GAL clutch's base.
  const CarPlate = { color: [0.66, 0.67, 0.68], metal: 1, rough: 0.34, phantom: true };
  const VaneBack = { ...VanePaint, phantom: true };
  const Tag = { color: [0.9, 0.62, 0.03], rough: 0.5 };
  const StopRed = { color: [0.5, 0.05, 0.035], rough: 0.4 };
  const Block = { color: [0.19, 0.185, 0.175], rough: 0.92, pattern: 3 };
  const Plaster = { color: [0.56, 0.51, 0.43], rough: 0.9 };
  const Tile = { color: [0.36, 0.33, 0.3], rough: 0.35, pattern: 2 };
  const Carpet = { color: [0.06, 0.075, 0.1], rough: 0.95 };
  const Wood = { color: [0.52, 0.33, 0.15], rough: 0.65, pattern: 5 };
  const Skin = { color: [0.6, 0.33, 0.21], rough: 0.55 };
  const Sleeve = { color: [0.07, 0.11, 0.2], rough: 0.9 };
  const DialFace = { color: [0.85, 0.83, 0.76], rough: 0.5 };
  const DialInk = { color: [0.03, 0.03, 0.03], rough: 0.6 };
  const Stone = { color: [0.3, 0.26, 0.21], rough: 0.95 };
  const Grease = { color: [0.09, 0.05, 0.02], rough: 0.25 };
  const Beam = { ink: [1, 0.25, 0.2, 0.22] };
  const lamp = (color) => ({ color, rough: 0.3, glow: 0 });
  const Red = [0.85, 0.05, 0.03], Green = [0.03, 0.72, 0.2], Amber = [1, 0.55, 0.04];

  // ---- Shapes used over and over. ----

  const at = (shape, x, y, z = 0) => shape.move(x, y, z);
  // A straight run of cable along x.
  const runX = (x0, x1, y, z, r = 0.0016) => at(disc(r, 0, x1 - x0, { segments: 8 }).alongX(), x0, y, z);
  // A unit long along x, to be stretched between two points.
  const strut = (half, z0, z1) => plate(rect(0, -half, 1, half), z0, z1, { bevel: 0.0004 });

  // A grooved wheel on a rail, and a cable's sheave.
  const wheel = (r, z0, z1) =>
    lathe([[0, z0], [r + 0.005, z0], [r + 0.005, z0 + 0.003], [r, z0 + 0.0045], [r, z1 - 0.0045], [r + 0.005, z1 - 0.003], [r + 0.005, z1], [0, z1]], 40);
  const sheave = (r, z) =>
    lathe([[0, z - 0.006], [r + 0.003, z - 0.006], [r + 0.003, z - 0.004], [r - 0.002, z], [r + 0.003, z + 0.004], [r + 0.003, z + 0.006], [0, z + 0.006]], 32);

  // Bent plate and bar: an outline across and deep, run up from y0 to y1.
  const prism = (outline, y0, y1, options) => plate(outline.map(([x, z]) => [z, x]), y0, y1, options).alongY();
  const arc = (r, from, to, n = 24) => Array.from({ length: n + 1 }, (_, k) => { const a = from + ((to - from) * k) / n; return [r * cos(a), r * sin(a)]; });
  // An arched slot or window about the origin.
  const sector = (r0, r1, from, to, n) => [...arc(r1, from, to, n), ...arc(r0, to, from, n)];
  // A cone spring along z, wide at its foot.
  const cone = (r0, r1, wire, length, turns, steps = 18) =>
    tube(Array.from({ length: turns * steps + 1 }, (_, k) => {
      const s = k / (turns * steps), r = r0 + (r1 - r0) * s, a = (2 * PI * k) / steps;
      return [r * cos(a), r * sin(a), length * s];
    }), wire, 7);
  // Swung about an upright pin at x, z, its outer side toward the car.
  const swung = (part, x, y, z, turn) => { const c = cos(turn), s = sin(turn); part.local = [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, y, z, 1]; };

  // A hoistway door roller: a rubber tire on a hub, on a stud from the plate.
  function putRoller(part, x, y, hub, stud, [z0, z1] = Z.roller) {
    part.put(Rubber, at(lathe([[0.42 * R, z0], [R - 0.0022, z0], [R - 0.0006, z0 + 0.0008], [R, z0 + 0.0026], [R, z1 - 0.0026], [R - 0.0006, z1 - 0.0008],
                               [R - 0.0022, z1], [0.42 * R, z1], [0.42 * R, z0]], 48), x, y));
    part.put(hub, discAt(x, y, 0.44 * R, z0 - 0.0006, z1 + 0.0006));
    part.put(Bright, discAt(x, y, 0.0042, stud, z1 + 0.0028, { segments: 20 }));
  }

  // A hanger's plate: wide at its foot, narrower by the wheel.
  const hanger = (x, y0, y1, z0, z1, foot = 0.06, head = 0.042) =>
    plate([[x - foot, y0], [x + foot, y0], [x + foot, y0 + 0.05], [x + head, y0 + 0.095], [x + head, y1 - 0.012], [x + head - 0.012, y1],
           [x - head + 0.012, y1], [x - head, y1 - 0.012], [x - head, y0 + 0.095], [x - foot, y0 + 0.05]], z0, z1);

  const followerAt = (turn) => [GripPivot[0] + TailArm * cos(TailHeading - turn), GripPivot[1] + TailArm * sin(TailHeading - turn)];

  return class Scene {
    constructor() {
      this.root = new Part();
      this.lamps = {};
      // What only one of the two interlocks has.
      this.only = { gal: [], otis: [] };
      this.buildLanding();
      this.buildHoistwayDoor();
      this.buildGal();
      this.buildOtis();
      this.buildCar();
      this.buildOperator();
      this.buildDoorway();
    }

    lampFor(name, color) { return (this.lamps[name] = lamp(color)); }

    // The hoistway wall round the opening, the landing beyond it, the frame
    // and the sill.
    buildLanding() {
      const walls = (this.walls = new Part(this.root));
      const outer = rect(-1.5, -0.5, 1.5, Hd + 0.98), opening = rect(-H - 0.05, -0.035, H + 0.05, Hd + 0.05);
      walls.put(Block, plate(outer, -0.25, -0.078, { holes: [opening], bevel: 0.002 }));
      const [w, over] = [H + 0.05, Hd + 0.05];
      walls.put(Plaster, plate([[-1.5, 0], [-w, 0], [-w, over], [w, over], [w, 0], [1.5, 0], [1.5, Hd + 0.98], [-1.5, Hd + 0.98]], -0.262, -0.25));
      // The frame, brushed stainless, its trim proud of the lobby's wall.
      walls.put(Stainless, box(-H - 0.05, 0, -0.27, -H, Hd + 0.05, -0.048), box(H, 0, -0.27, H + 0.05, Hd + 0.05, -0.048), box(-H, Hd, -0.27, H, Hd + 0.05, -0.048),
                box(-H - 0.09, 0, -0.276, -H - 0.002, Hd + 0.09, -0.262), box(H + 0.002, 0, -0.276, H + 0.09, Hd + 0.09, -0.262),
                box(-H - 0.002, Hd + 0.002, -0.276, H + 0.002, Hd + 0.09, -0.262));
      // The hall lantern over the door, and the call button beside it.
      walls.put(Stainless, box(-0.15, Hd + 0.18, -0.27, 0.15, Hd + 0.29, -0.262), box(0.79, 0.93, -0.268, 0.89, 1.17, -0.262));
      walls.put(this.lampFor('lantern', [0.95, 0.9, 0.78]), discAt(-0.06, Hd + 0.235, 0.036, -0.276, -0.27), discAt(0.06, Hd + 0.235, 0.036, -0.276, -0.27));
      walls.put(this.lampFor('call', [0.95, 0.9, 0.78]), discAt(0.84, 1.05, 0.017, -0.273, -0.268));

      const floor = new Part(this.root);
      floor.put(Tile, box(-1.5, -0.05, -1.6, 1.5, 0, -0.1, 0.002));
      // The landing's sill, with the groove the door's gibs run in.
      floor.put(Aluminum, box(-1.15, -0.035, -0.1, 1.15, 0, -0.022), box(-1.15, -0.035, -0.01, 1.15, 0, 0.018), box(-1.15, -0.035, -0.022, 1.15, -0.018, -0.01));
      floor.put(GrayPaint, box(-1.15, -0.2, -0.076, 1.15, -0.036, -0.07), box(-1.15, -0.2, -0.07, 1.15, -0.194, -0.02));
    }

    // The hoistway door: its header and track, the panels on their hangers,
    // the relating cable that drives the left one, and the closer.
    buildHoistwayDoor() {
      const header = new Part(this.root);
      header.put(HeaderPaint, box(-1.27, Hd + 0.075, -0.074, 1.27, Hd + 0.36, -0.068), box(-1.27, Hd + 0.354, -0.074, 1.27, Hd + 0.36, -0.03),
                 box(-1.27, Hd + 0.075, -0.074, 1.27, Hd + 0.081, -0.05));
      header.put(Zinc, box(-1.16, HatchRail - 0.012, -0.034, 1.16, HatchRail, -0.014, 0.003), box(-1.16, HatchRail - 0.022, -0.068, 1.16, HatchRail - 0.012, -0.018));
      const cy = HatchRail + 0.065;
      header.put(Zinc, runX(-HatchSheaveX, HatchSheaveX, cy + SheaveRadius, Z.hatchCable), runX(-HatchSheaveX, HatchSheaveX, cy - SheaveRadius, Z.hatchCable));
      for (const x of [-HatchSheaveX, HatchSheaveX]) {
        header.put(Nylon, at(sheave(SheaveRadius, Z.hatchCable), x, cy));
        header.put(Zinc, bolt(x, cy, Z.hatchCable + 0.006, 0.006), discAt(x, cy, 0.005, -0.068, -0.04));
      }

      // The closer: a sash weight in an open channel at the end of the
      // header, on a cable over a sheave to the right panel.
      const sheaveY = Hd + 0.12, cz = -0.02;
      header.put(HeaderPaint, box(CloserX - 0.03, Hd + 0.08, -0.05, CloserX + 0.055, sheaveY + 0.03, -0.044));
      header.put(Zinc, box(CloserX + 0.002, Hd - 0.86, -0.046, CloserX + 0.046, sheaveY - 0.03, -0.044), box(CloserX + 0.002, Hd - 0.86, -0.046, CloserX + 0.004, sheaveY - 0.03, 0.004),
                 box(CloserX + 0.044, Hd - 0.86, -0.046, CloserX + 0.046, sheaveY - 0.03, 0.004), box(CloserX + 0.002, Hd - 0.862, -0.046, CloserX + 0.046, Hd - 0.86, 0.004));
      header.put(Nylon, at(sheave(CloserSheave, cz), CloserX, sheaveY));
      header.put(Zinc, bolt(CloserX, sheaveY, cz + 0.006, 0.006), discAt(CloserX, sheaveY, 0.005, -0.046, cz));
      this.weight = new Part(header);
      this.weight.put(GrayPaint, at(disc(0.0155, 0, 0.2, { bevel: 0.003 }).alongY(), CloserX + CloserSheave, -0.2, cz));
      this.weightCable = new Part(header).put(Zinc, strut(0.0012, cz - 0.0012, cz + 0.0012));
      this.closerCable = new Part(header).put(Zinc, strut(0.0012, cz - 0.0012, cz + 0.0012));

      this.hatch = [0, 1].map((i) => {
        const way = i === 0 ? 1 : -1, along = (from) => way * from;
        const door = new Part(this.root), panel = door;
        const [z0, z1] = Z.hatchDoor;
        const [a, b] = [along(0.004), along(PW)];
        door.put(DoorPaint, box(a, 0.006, z0 + 0.002, b, Hd, z1, 0.0015));
        door.put(Stainless, box(a, 0.006, z0, b, Hd, z0 + 0.002));
        door.put(Rubber, box(along(0), 0.01, z0 + 0.005, a, Hd - 0.004, z1 - 0.005, 0.0015));
        // A stiffener down the leading edge, and the gibs in the sill.
        door.put(DoorPaint, box(along(0.008), 0.03, z1, along(0.034), Hd - 0.02, z1 + 0.0025));
        for (const y of [0.25, 0.8, 1.35, 1.9]) door.put(Zinc, at(disc(0.0035, 0, 0.002, { segments: 16 }), along(0.021), y, z1 + 0.0025));
        for (const x of [0.09, PW - 0.09]) door.put(Nylon, box(along(x - 0.03), -0.012, -0.0205, along(x + 0.03), 0.01, -0.0115));
        [0.16, PW - 0.13].forEach((from, k) => {
          const x = along(from), door = new Part(panel);
          // The right panel's inner one stands farther out for the GAL, clear
          // of its lock box.
          if (i === 0 && k === 0) this.innerHanger = door;
          door.put(HeaderPaint, hanger(x, Hd - 0.035, HatchRail + WheelRadius + 0.034, 0.0002, 0.0052));
          door.put(Nylon, at(wheel(WheelRadius - 0.004, -0.033, -0.015), x, HatchRail + WheelRadius - 0.004));
          door.put(Zinc, bolt(x, HatchRail + WheelRadius - 0.004, 0.0052, 0.008), discAt(x, HatchRail + WheelRadius - 0.004, 0.006, -0.036, 0.004),
                   bolt(x - 0.032, Hd - 0.016, 0.0052, 0.0055), bolt(x + 0.032, Hd - 0.016, 0.0052, 0.0055));
        });
        // The clip on the relating cable, up from the panel's top.
        const clipY = i === 0 ? cy + SheaveRadius : cy - SheaveRadius, x = along(0.33);
        door.put(Zinc, box(x - 0.012, Hd - 0.03, 0.0002, x + 0.012, clipY + 0.012, 0.0032), box(x - 0.014, clipY - 0.008, Z.hatchCable - 0.004, x + 0.014, clipY + 0.008, 0.0002),
                 bolt(x, Hd - 0.014, 0.0032, 0.005), bolt(x, clipY, 0.0032, 0.0045));
        return door;
      });
      this.hatch[0].put(Zinc, box(PW - 0.05, Hd + 0.1, -0.03, PW - 0.02, Hd + 0.155, -0.012), box(PW - 0.05, Hd - 0.03, -0.012, PW - 0.02, Hd + 0.155, -0.008).move(0, 0, 0.0086));

      // The left panel's contact, on the header over its hanger.
      header.put(GrayPaint, box(-0.2, Hd + 0.092, -0.068, -0.14, Hd + 0.138, -0.046));
      header.put(this.lampFor('hatchContact', Red), box(-0.19, Hd + 0.1, -0.046, -0.15, Hd + 0.13, -0.038, 0.003));

      // The hoistway door unlocking device: its escutcheon through the door,
      // and the tab the key turns.
      const door = this.hatch[0];
      this.keyAt = { otis: [0.2, Hd - 0.2], gal: [LinkX + 0.06, Hd - 0.2] };
      this.keyhole = new Part(door).put(Bright, disc(0.014, -0.0345, 0.003, { bore: 0.006, bevel: 0.002 }));
      this.key = new Part(door);
      this.key.put(Zinc, plate(hull([[0, 0, 0.008], [-0.045, 0, 0.005]]), 0.0036, 0.0062), bolt(0, 0, 0.0062, 0.004));
      this.dropKey = new Part(this.key);
      this.dropKey.put(Bright, discAt(0, 0, 0.0042, -0.12, 0.004, { segments: 18 }), box(-0.03, -0.0035, -0.128, 0.03, 0.0035, -0.119, 0.002));

      this.grit = new Part(this.root);
      [[-0.006, 0.006, -0.02], [0.004, 0.008, -0.006], [0.0005, 0.007, -0.013], [0.011, 0.004, -0.016], [-0.013, 0.004, -0.008]].forEach(([x, r, z], k) => {
        const turn = 0.7 * k;
        this.grit.put(Stone, at(lathe([[0, -r], [0.75 * r, -0.6 * r], [r, 0.1 * r], [0.6 * r, 0.8 * r], [0, r]], 7, 0.2).turnZ(turn).alongY(), x, 0.8 * r - 0.004, z));
      });
    }

    // The GAL interlock: the release roller assembly on the door's face, the
    // link up the door, the beak at its top, and the lock box on the header
    // with the door lock contact in it, its cover off.
    buildGal() {
      const door = this.hatch[0];
      const gal = (this.gal = new Part(door));
      this.galStill = new Part(this.root);
      this.only.gal.push(gal, this.galStill);

      // The rollers' plate, bolted through slots, with its label.
      const p = { left: LinkX - 0.035, right: PickupX + 0.045, bottom: RollerY - CrankArm - 0.032, top: RollerY + 0.045 };
      const slots = [[p.left + 0.013, p.top - 0.011], [p.right - 0.013, p.top - 0.011], [p.left + 0.013, p.bottom + 0.011], [p.right - 0.013, p.bottom + 0.011]];
      gal.put(Zinc, plate(roundRect(p.left, p.bottom, p.right, p.top, 0.005), 0.0001, 0.0035, { holes: slots.map(([x, y]) => roundRect(x - 0.009, y - 0.003, x + 0.009, y + 0.003, 0.0029, 3)) }));
      gal.put(Brass, ...slots.map(([x, y]) => bolt(x, y, 0.0035, 0.0048)));
      gal.put(Tag, box(PickupX - 0.026, p.top - 0.0245, 0.0034, PickupX + 0.012, p.top - 0.005, 0.0038, 0.0001));

      putRoller(gal, PickupX, RollerY, Brass, 0.0035, Z.galRoller);
      gal.put(Zinc, discAt(PickupX, RollerY, 0.0075, 0.0035, Z.galRoller[0] - 0.0006));

      // The bell crank, cast: up to the release roller, and in to the link.
      this.bell = new Part(gal);
      this.bell.put(Aluminum, plate(hull([[0, 0, 0.0085], [0, CrankArm, 0.007]]), 0.0085, 0.0155), plate(hull([[0, 0, 0.0085], [-LiftArm, 0, 0.006]]), 0.0085, 0.0155),
                    plate([[0, 0], [0, 0.026], ...curve([-0.004, 0.026], [-0.007, 0.007], [-0.032, 0.004]), [-0.032, 0]], 0.0095, 0.0145), discAt(0, 0, 0.0098, 0.0045, 0.0175));
      this.bell.put(Brass, bolt(0, 0, 0.0175, 0.0055));
      this.bell.put(Zinc, discAt(-LiftArm, 0, 0.0035, 0.008, 0.024, { segments: 20 }), discAt(0, CrankArm, 0.0065, 0.0155, Z.galRoller[0] - 0.0006));
      putRoller(this.bell, 0, CrankArm, Brass, 0.009, Z.galRoller);

      // The link: a galvanized strap, punched, in two lengths bolted where
      // they lap.
      this.link = new Part(gal);
      const y0 = RollerY - CrankArm - 0.06, y1 = BeakY + 0.012, lap = Hd - 0.135, holes = [];
      for (let y = y0 + 0.02; y < lap - 0.03; y += 0.05) if (abs(y - RollerY + CrankArm) > 0.012) holes.push(circle(0, y, 0.003, 12));
      this.link.put(Zinc, plate(roundRect(-0.0085, y0, 0.0085, lap + 0.05, 0.002), 0.0165, 0.019, { holes }), plate(roundRect(-0.0075, lap - 0.03, 0.0075, y1, 0.002), 0.0192, 0.0212));
      this.link.put(Brass, bolt(0, lap - 0.012, 0.0212, 0.0048), bolt(0, lap + 0.03, 0.0212, 0.0048));

      // The beak on its bracket at the top of the door: a latch with a brass
      // finish, an insulated nose toward the center line, and the bridge that
      // makes the contact.
      gal.put(Zinc, plate(roundRect(LinkX - 0.024, Hd - 0.03, BeakPivotX + 0.03, BeakY + 0.032, 0.004), 0.0054, 0.0082), discAt(BeakPivotX, BeakY, 0.009, 0.0082, 0.0098));
      gal.put(Tag, box(LinkX + 0.016, Hd - 0.018, 0.0081, BeakPivotX + 0.022, Hd + 0.022, 0.0085, 0.0001));
      gal.put(Brass, bolt(LinkX - 0.014, Hd - 0.02, 0.0082, 0.0045), bolt(BeakPivotX + 0.018, Hd + 0.045, 0.0082, 0.0045));
      this.beak = new Part(gal);
      const nose = NoseRight - NoseWidth - BeakPivotX, face = NoseRight - BeakPivotX;
      this.beak.put(Olive, plate(hull([[0, 0, 0.0095], [face + 0.012, 0.0005, 0.0065]]), 0.01, 0.0162), discAt(0, 0, 0.011, 0.0098, 0.0166),
                    plate([[face + 0.02, 0.007], [face + 0.004, 0.0095], [face - 0.002, 0.007], [face - 0.002, -0.006], [face + 0.02, -0.006]], 0.01, 0.0162));
      this.beak.put(Insulator, plate([[face, -NoseHang + 0.0012], [face, 0.006], [face - 0.004, 0.0085], [nose - 0.010, 0.0085], [nose - 0.019, -0.002], [nose - 0.016, -0.01],
                                      [nose - 0.004, -NoseHang + 0.006], [nose + 0.002, -NoseHang + 0.0012]], 0.0094, 0.0168));
      this.beak.put(Copper, box(nose + 0.002, -NoseHang, 0.0094, face - 0.0002, -NoseHang + 0.0013, 0.0168, 0.0003));
      this.beak.put(Brass, bolt(0, 0, 0.0166, 0.0055), discAt(-BeakClevis, 0, 0.0034, 0.0095, 0.0235, { segments: 20 }));
      this.galGrease = new Part(gal).put(Grease, at(disc(0.0125, 0.0165, 0.0178, { segments: 11 }), BeakPivotX, BeakY), discAt(BeakPivotX - 0.009, BeakY - 0.009, 0.005, 0.016, 0.0175, { segments: 9 }));

      // The lock box, on a bracket from the header.
      const b = LockBox, still = this.galStill, mid = (b.left + b.right) / 2, depth = [0.0056, 0.034];
      still.put(Zinc, box(b.left, b.bottom, 0.0056, b.right - 0.024, b.top, 0.0072), box(b.left, b.bottom, depth[0], b.right, b.bottom + 0.0018, depth[1]),
                box(b.left, b.top - 0.0018, depth[0], b.right - 0.01, b.top, depth[1]), box(b.left, b.bottom, depth[0], b.left + 0.0018, b.top, depth[1]));
      still.put(Olive, box(mid - 0.03, b.top - 0.02, 0.0072, mid + 0.03, HatchRail + 0.112, 0.0102), box(mid - 0.03, HatchRail + 0.109, -0.068, mid + 0.03, HatchRail + 0.112, 0.0102));
      still.put(Brass, bolt(mid - 0.018, b.top + 0.03, 0.0102, 0.005), bolt(mid + 0.018, b.top + 0.03, 0.0102, 0.005));
      still.put(Zinc, tube([[b.left + 0.02, b.top - 0.002, 0.02], [b.left + 0.02, b.top + 0.03, 0.02], [b.left + 0.012, b.top + 0.06, 0.016], [b.left - 0.02, b.top + 0.09, 0.0],
                            [b.left - 0.07, b.top + 0.1, -0.02], [b.left - 0.13, b.top + 0.1, -0.03], [b.left - 0.17, b.top + 0.1, -0.066]], 0.0065, 14),
                at(disc(0.0095, 0, 0.008, { segments: 6 }).alongY(), b.left + 0.02, b.top, 0.02));
      // The keeper, a wedge with its face to the nose and its ramp outward,
      // and in the pocket behind it the contact's two fingers.
      still.put(Bright, plate([[KeeperFace, b.bottom + 0.0018], [KeeperFace + M.HookRamp + 0.004, b.bottom + 0.0018], [KeeperFace + M.HookRamp + 0.004, KeeperTopY - M.HookDepth - 0.002],
                               [KeeperFace + M.HookRamp, KeeperTopY - M.HookDepth], [KeeperFace, KeeperTopY]], 0.0088, 0.0205));
      this.galBase = b.bottom + 0.0078;
      still.put(Insulator, box(KeeperFace - 0.02, b.bottom + 0.0018, 0.0085, KeeperFace - 0.0004, this.galBase, 0.0185));
      this.galFingers = new Part(still).put(Copper, box(-0.0019, 0, 0.0098, 0.0019, 1, 0.0118, 0.0003), box(-0.0019, 0, 0.0146, 0.0019, 1, 0.0166, 0.0003));
      still.put(this.lampFor('galLock', Red), box(KeeperFace - 0.034, b.bottom + 0.0018, 0.012, KeeperFace - 0.024, b.bottom + 0.0118, 0.022, 0.002));
    }

    // The Otis 6940A, from the photographs: a black plate with slotted ears;
    // the latch, a black casting on a big pivot, its leg down to the lock
    // roller, its arm in to the hook, its spring on a bolt across the top;
    // and the gripping roller on a bright bell crank over its torsion spring.
    buildOtis() {
      const otis = (this.otis = new Part(this.hatch[0]));
      this.otisStill = new Part(this.root);
      this.only.otis.push(otis, this.otisStill);
      const y = OtisRollerY, pivot = [OtisLockX, LatchPivotY];

      otis.put(Zinc, box(0, Hd - 0.04, 0.0054, 0.176, Hd + 0.004, 0.0072));
      const slot = (x) => roundRect(x - 0.004, y - 0.013, x + 0.004, y + 0.007, 0.0039, 4);
      const back = [[0.002, Hd - 0.004], [0.174, Hd - 0.004], [0.174, Hd + 0.052], [0.158, Hd + 0.056], [0.1555, LatchPivotY + 0.05], [0.150, LatchPivotY + 0.056], [0.112, LatchPivotY + 0.056],
                    [0.104, LatchPivotY + 0.05], ...curve([0.098, LatchPivotY - 0.012], [0.094, Hd + 0.047], [0.066, Hd + 0.047]), [0.026, Hd + 0.047], [0.022, Hd + 0.052], [0.002, Hd + 0.052]];
      otis.put(BlackSteel, plate(back, 0.0072, 0.0098, { holes: [slot(0.0115), slot(0.1655)] }));
      otis.put(Zinc, ...[0.0115, 0.1655].map((x) => bolt(x, y - 0.003, 0.0098, 0.0056)));
      // The upright flange the latch's bolt goes through, and its bumper.
      otis.put(BlackSteel, box(0.1512, Hd + 0.03, 0.0098, 0.1548, LatchPivotY + 0.05, 0.0245));
      otis.put(Rubber, box(0.139, LatchPivotY + 0.026, 0.0105, 0.1512, LatchPivotY + 0.048, 0.0215, 0.0012));
      otis.put(Insulator, box(0.1435, Hd + 0.036, 0.0105, 0.1512, Hd + 0.056, 0.0205, 0.0012));

      // The latch.
      const [l0, l1] = [0.0108, 0.0186];
      const latch = (this.latch = new Part(otis));
      const hr = HookX + HookWidth / 2 - OtisLockX, hl = hr - HookWidth, top = HookTopY - LatchPivotY;
      latch.put(Casting,
        plate(hull([[-0.004, 0, 0.0115], [-0.072, -0.0008, 0.0056]]), l0, l1, { bevel: 0.001 }),
        plate(hull([[0, 0, 0.0115], [0, -LatchLeg, 0.0095]]), l0, l1, { bevel: 0.001 }),
        plate(hull([[0, 0, 0.0115], [0.006, SpringY, 0.0072]]), l0, l1, { bevel: 0.001 }),
        plate([[0, 0], [-0.058, -0.002], ...curve([-0.058, -0.0055], [-0.012, -0.0095], [-0.0085, -0.034]), [0, -0.036]], l0 + 0.0012, l1 - 0.0016),
        plate([[-0.068, -0.0064], [-0.068, 0.0048], [hr, 0.0048], [hr, top - 0.0012], [hl, top - 0.0012], [hl - 0.013, top - 0.012], [hl - 0.013, 0.0045], [hl - 0.004, -0.0064]], l0, l1, { bevel: 0.001 }),
        discAt(0.0062, SpringY, 0.0085, l0 - 0.0006, l1 + 0.002), discAt(0, 0, 0.0135, l0 - 0.0008, l1 + 0.0006));
      latch.put(Insulator, plate([[hr, top - 0.0065], [hr, top - 0.0012], [hl, top - 0.0012], [hl + 0.001, top - 0.0065]], l0 - 0.0004, l1 + 0.0004));
      latch.put(Copper, box(hl + 0.0005, top - 0.0012, l0 - 0.0002, hr - 0.0002, top, l1 + 0.0002, 0.0003));
      latch.put(Zinc, discAt(0, 0, 0.0132, l1 + 0.0006, l1 + 0.0022, { bore: 0.0098, segments: 44 }));
      latch.put(Bright, discAt(0, 0, 0.0098, l1 + 0.0004, l1 + 0.0026, { segments: 40 }));
      latch.put(Casting, discAt(0.0035, 0.0062, 0.0008, l1 + 0.002, l1 + 0.0029, { segments: 10 }));
      latch.put(Olive, discAt(0, 0, 0.0043, l1 + 0.0026, l1 + 0.0054));
      latch.put(Casting, discAt(0, -LatchLeg, 0.0082, l1 - 0.0002, Z.roller[0] - 0.0004));
      putRoller(latch, 0, -LatchLeg, Bright, l1);
      this.slotHead(latch, 0, -LatchLeg);

      // Its spring, on a bolt through the latch's lug to the flange, pushing
      // the lug outboard, which holds the hook up.
      const zs = (l0 + l1) / 2, sy = LatchPivotY + SpringY;
      this.springFrom = OtisLockX - 0.043;
      otis.put(Zinc, at(disc(0.0026, 0, 0.1615 - this.springFrom, { segments: 14 }).alongX(), this.springFrom, sy, zs), at(disc(0.0062, 0, 0.0045, { segments: 6 }).alongX(), this.springFrom - 0.0045, sy, zs),
               at(disc(0.0062, 0, 0.0045, { segments: 6 }).alongX(), 0.1549, sy, zs), at(disc(0.0075, 0, 0.0014, { segments: 24 }).alongX(), this.springFrom, sy, zs));
      this.latchSpring = new Part(otis).put(Brass, coil(0.0052, 0.00085, 1, 7).alongX());
      this.springCup = new Part(otis).put(Zinc, disc(0.0082, 0, 0.0014, { segments: 24 }).alongX());
      this.springAt = [sy, zs];

      // The gripping lever: a bright bell crank, its arm out to the roller
      // and its arm up and in to the follower.
      const grip = (this.grip = new Part(otis));
      const [g0, g1] = [0.0192, 0.0216];
      const out = [M.GripArm * cos(M.GripOver), M.GripArm * sin(M.GripOver)], tail = [TailArm * cos(TailHeading), TailArm * sin(TailHeading)];
      grip.put(Bright, plate(hull([[0, 0, 0.0128], [...out, 0.0098]]), g0, g1), plate(hull([[0, 0, 0.0115], [tail[0] * 0.8, tail[1] * 0.8, 0.0062], [...tail, 0.0058]]), g0, g1));
      grip.put(Zinc, discAt(0, 0, 0.0118, g1, g1 + 0.0062, { segments: 44 }), discAt(0, 0, 0.0126, g1 + 0.0062, g1 + 0.0078, { segments: 44 }));
      grip.put(Casting, discAt(0.0062, -0.0042, 0.0009, g1 + 0.0072, g1 + 0.0081, { segments: 10 }));
      grip.put(Zinc, discAt(...tail, 0.0028, g1, g1 + 0.0118, { segments: 18 }));
      grip.put(Rubber, at(disc(TailRadius, 0.0226, 0.0322, { bevel: 0.001 }), ...tail));
      grip.put(Zinc, discAt(...out, 0.0075, g1, Z.roller[0] - 0.0002));
      putRoller(grip, ...out, Bright, g1);
      this.slotHead(grip, ...out);
      otis.put(Olive, discAt(...GripPivot, 0.0042, 0.0098, g1 + 0.0105), at(coil(0.0098, 0.0011, 0.0078, 3.2, 26), ...GripPivot, 0.0106));
      const alongArm = [cos(M.GripOver), sin(M.GripOver)];
      this.stopPin = [GripPivot[0] + GripStopAt * alongArm[0] - 0.0122 * alongArm[1] - GripStopRadius * alongArm[1], GripPivot[1] + GripStopAt * alongArm[1] + (0.0122 + GripStopRadius) * alongArm[0]];
      otis.put(Zinc, discAt(...this.stopPin, GripStopRadius, 0.0098, g1 + 0.003, { segments: 20 }));
      this.otisGrease = new Part(otis).put(Grease, discAt(...pivot, 0.0085, l1 + 0.0024, l1 + 0.0034, { segments: 9 }), discAt(OtisLockX - 0.009, LatchPivotY - 0.011, 0.005, l1, l1 + 0.0016, { segments: 9 }));

      // The interlock box on the header, its cover off: the keeper hanging
      // from its top, and the contact over the hook.
      const b = InterlockBox, still = this.otisStill, mid = (b.left + b.right) / 2, z0 = 0.0065, z1 = 0.036;
      still.put(BlackSteel, box(b.left, b.bottom, z0, b.right, b.top, z0 + 0.0016), box(b.left, b.top - 0.0016, z0, b.right, b.top, z1), box(b.left, b.bottom, z0, b.left + 0.0016, b.top, z1),
                box(b.right - 0.0016, b.bottom + 0.018, z0, b.right, b.top, z1), box(b.left, b.bottom, z0, b.left + 0.018, b.bottom + 0.0016, z1));
      still.put(Olive, box(mid - 0.025, b.top - 0.02, z0 + 0.0016, mid + 0.025, HatchRail + 0.112, z0 + 0.0044), box(mid - 0.025, HatchRail + 0.1092, -0.068, mid + 0.025, HatchRail + 0.112, z0 + 0.0044));
      still.put(Zinc, bolt(mid - 0.014, b.top + 0.02, z0 + 0.0044, 0.005), bolt(mid + 0.014, b.top + 0.02, z0 + 0.0044, 0.005));
      still.put(Bright, plate([[OtisKeeperFace, KeeperBottomY], [OtisKeeperFace + M.HookRamp, KeeperBottomY + M.HookDepth], [OtisKeeperFace + M.HookRamp, b.top - 0.0016], [OtisKeeperFace, b.top - 0.0016]], 0.0094, 0.0205));
      this.otisBlock = HookTopY + 0.008;
      still.put(Insulator, box(OtisKeeperFace - 0.034, this.otisBlock, 0.0086, OtisKeeperFace - 0.0006, this.otisBlock + 0.014, 0.0205, 0.0012));
      still.put(Brass, bolt(OtisKeeperFace - 0.027, this.otisBlock + 0.007, 0.0205, 0.003), bolt(OtisKeeperFace - 0.0085, this.otisBlock + 0.007, 0.0205, 0.003));
      this.otisFingers = new Part(still).put(Copper, box(-0.0019, 0, 0.0112, 0.0019, 1, 0.0132, 0.0003), box(-0.0019, 0, 0.0162, 0.0019, 1, 0.0182, 0.0003));
      still.put(this.lampFor('otisLock', Red), box(b.left + 0.005, this.otisBlock + 0.004, 0.012, b.left + 0.015, this.otisBlock + 0.014, 0.022, 0.002));

      // The retracting plate, hung from the box's lower corner: its edge is
      // where the follower's rim runs as the door comes shut.
      const path = [];
      for (let i = 0; i <= 240; ++i) {
        const h = -0.004 + ((M.PlateReach + 0.008) * i) / 240, f = followerAt(M.plateTurn(h));
        path.push([f[0] + h, f[1]]);
      }
      const left = followerAt(M.PlateTurn)[0] - 0.004 - TailRadius - 0.0015, right = followerAt(0)[0] + M.PlateReach + 0.004;
      const rim = (x) => {
        let lowest = Infinity;
        for (const [cx, cy] of path) if (abs(x - cx) <= TailRadius) lowest = min(lowest, cy - Math.sqrt(TailRadius * TailRadius - (x - cx) * (x - cx)));
        return lowest;
      };
      const flat = rim(left + TailRadius + 0.0015), hang = b.bottom + 0.016;
      const edge = [[left - 0.014, hang], [left, hang], [left, flat]];
      for (let x = left + 0.0016; x <= right; x += 0.0012) edge.push([x, rim(x)]);
      const end = rim(right);
      edge.push([right, end], [right + 0.003, end - 0.004], [right + 0.003, end - 0.009], [left - 0.014, flat - 0.016]);
      still.put(Zinc, plate(edge, 0.0232, 0.0262), box(left - 0.014, hang - 0.003, z0 + 0.001, left, hang, 0.0262));
      still.put(Brass, bolt(left - 0.007, hang - 0.012, 0.0262, 0.004));
      this.plateRest = [left - 0.004, flat - 0.01, 0.0262];
    }

    // The slot across a 6940A roller's screw.
    slotHead(part, x, y) {
      const z = Z.roller[1];
      part.put(Bright, discAt(x, y, 0.0098, z - 0.001, z + 0.0016, { bevel: 0.001 }));
      part.put(DialInk, box(x - 0.0007, y - 0.0088, z + 0.0012, x + 0.0007, y + 0.0088, z + 0.00175, 0.0001));
    }

    // The car: its platform, sill and header, and the car door with its
    // hangers, light curtain and clutch or vane.
    buildCar() {
      const car = (this.car = new Part(this.root));
      const cut = 0.62;
      car.put(GrayPaint, box(-1.3, -0.16, 0.06, 1.3, -0.03, cut, 0.003));
      car.put(Carpet, box(-1.3, -0.03, 0.19, 1.3, 0, cut, 0.003));
      car.put(Aluminum, box(-1.15, -0.03, 0.05, 1.15, 0, 0.132), box(-1.15, -0.03, 0.15, 1.15, 0, 0.19), box(-1.15, -0.03, 0.13, 1.15, -0.016, 0.152));
      car.put(Zinc, box(-0.62, -0.62, 0.054, 0.62, -0.16, 0.057));

      // The header, its track and the relating cable.
      const cy = CarRail + 0.1;
      const header = new Part(car);
      header.put(CarPaint, box(-1.27, Hd + 0.165, 0.112, 1.27, Hd + 0.36, 0.118));
      header.put(CarPaint, box(-1.27, Hd + 0.354, 0.118, 1.27, Hd + 0.36, 0.2));
      const rail = new Part(car);
      rail.put(Zinc, box(-1.19, CarRail - 0.012, 0.128, 1.19, CarRail, 0.146, 0.003), box(-1.19, CarRail - 0.02, 0.118, 1.19, CarRail - 0.012, 0.142));
      rail.put(Zinc, runX(-CarSheaveX, CarSheaveX, cy + SheaveRadius, Z.carCable), runX(-CarSheaveX, CarSheaveX, cy - SheaveRadius, Z.carCable));
      for (const x of [-CarSheaveX, CarSheaveX]) {
        rail.put(Nylon, at(sheave(SheaveRadius, Z.carCable), x, cy));
        rail.put(Zinc, bolt(x, cy, Z.carCable + 0.006, 0.006), discAt(x, cy, 0.005, 0.118, 0.14));
      }
      rail.put(GrayPaint, box(0.01, Hd + 0.168, 0.118, 0.07, Hd + 0.2, 0.121));
      rail.put(this.lampFor('gateSwitch', Red), box(0.02, Hd + 0.172, 0.121, 0.06, Hd + 0.194, 0.1275, 0.002));

      this.carDoor = [0, 1].map((i) => {
        const way = i === 0 ? 1 : -1, along = (from) => way * from;
        const door = new Part(car);
        const [z0, z1] = Z.carDoor;
        door.put(CarStainless, box(along(0.001), 0.008, z0, along(PW), Hd, z1, 0.0015));
        door.put(Rubber, box(along(0), 0.012, z0 + 0.004, along(0.003), Hd - 0.004, z1 - 0.004));
        door.put(CarPaint, box(along(0.01), Hd, z0 + 0.004, along(PW - 0.01), Hd + 0.03, z1 + 0.004));
        for (const x of [0.09, PW - 0.09]) door.put(Nylon, box(along(x - 0.03), -0.012, 0.136, along(x + 0.03), 0.012, 0.146));
        // The light curtain's edge.
        door.put(Insulator, box(along(0.001), 0.05, z0 - 0.02, along(0.022), 1.95, z0 - 0.0005, 0.002));
        for (const from of [0.06, PW - 0.06]) {
          const x = along(from), y = CarRail + WheelRadius - 0.004;
          door.put(CarPaint, hanger(x, Hd - 0.002, y + 0.036, 0.1612, 0.1662, 0.05, 0.036));
          door.put(Nylon, at(wheel(WheelRadius - 0.004, 0.128, 0.146), x, y));
          door.put(Zinc, bolt(x, y, 0.1662, 0.008), discAt(x, y, 0.006, 0.126, 0.164));
        }
        const clipY = i === 0 ? cy + SheaveRadius : cy - SheaveRadius, x = along(0.45);
        door.put(Zinc, box(x - 0.012, Hd, 0.1612, x + 0.012, clipY + 0.012, 0.1642), box(x - 0.014, clipY - 0.008, Z.carCable - 0.005, x + 0.014, clipY + 0.008, 0.1612), bolt(x, clipY, 0.1642, 0.0045));
        return door;
      });

      // The bracket up to the Otis's link's pin, jogged out to it.
      const pinY = PulleyY - M.Drop, door = this.carDoor[0], own = new Part(door);
      own.put(Zinc, box(LinkPinAt - 0.02, Hd + 0.002, 0.1612, LinkPinAt + 0.02, Hd + 0.212, 0.1672), box(LinkPinAt - 0.02, Hd + 0.206, 0.1612, LinkPinAt + 0.02, Hd + 0.212, 0.26),
               plate(roundRect(LinkPinAt - 0.02, Hd + 0.206, LinkPinAt + 0.02, pinY + 0.022, 0.006), 0.254, 0.26), bolt(LinkPinAt, Hd + 0.016, 0.1672, 0.006), bolt(LinkPinAt, Hd + 0.05, 0.1672, 0.006));

      // The restrictor's latch, on the panel's outer edge.
      this.lampFor('restrictor', Red);
      own.put(this.lamps.restrictor, box(PW - 0.08, 0.9, 0.108, PW - 0.04, 1.0, 0.1248, 0.004));

      // The light curtain's beams.
      const beams = new Shape();
      for (let k = 0; k < 16; ++k) beams.lines.push(0, 0.1 + k * 0.115, 0.115, 1, 0.1 + k * 0.115, 0.115);
      this.beams = new Part(car).put(Beam, beams);

      this.buildClutch(car, door);

      // The Otis vane: one blade, its ends chamfered to lead it in between
      // the rollers, on a foot bolted to the hanger.
      const vane = (this.vane = new Part(door));
      this.only.otis.push(vane, own);
      const front = ClutchAt, back = front - M.VaneThickness, low = OtisRollerY - VaneReach, high = OtisRollerY + VaneReach;
      for (const [paint, z0, z1] of [[VanePaint, Z.vaneTip, Z.vaneSolid], [VaneBack, Z.vaneSolid, 0.112]]) {
        const lead = (y0, y1) => plate([[back, y0], [front, y0], [front - 0.004, y1], [back + 0.004, y1]], z0, z1, { bevel: 0.0003 });
        vane.put(paint, box(back, low + 0.012, z0, front, high - 0.012, z1, 0.0003), lead(low + 0.012, low), lead(high - 0.012, high));
      }
      vane.put(CarZinc, box(back - 0.03, high - 0.075, 0.1105, front + 0.03, Hd + 0.15, 0.1146), box(back - 0.03, Hd + 0.128, 0.1105, front + 0.03, Hd + 0.15, 0.1612));
      vane.put(CarZinc, ...[back - 0.017, front + 0.017].flatMap((x) => [bolt(x, high - 0.055, 0.1146, 0.0045), bolt(x, high - 0.015, 0.1146, 0.0045)]));
    }

    // GAL's LWZ-2 on the right car door panel, about its hub. From the
    // landing back: the vanes, the close vane's frame with the clutch roller,
    // the cam, the base, and behind it the clutch link and the retracting arm.
    buildClutch(car, door) {
      const clutch = (this.clutch = new Part(door).at(HubX, RollerY));
      this.only.gal.push(clutch);
      const tip = Z.galTip, face = Z.base, back = Z.baseBack, pin = face - C.PinOut;

      // The base, with the holes the sensing vane's pins come through, on its
      // four studs.
      const throwOut = C.hangOut(C.HangDown) + 0.004, throwDown = C.hangDrop(C.HangDown) + 0.004;
      clutch.put(CarPlate, plate(roundRect(C.BaseIn, -C.BaseHalf, C.BaseOut, C.BaseHalf, 0.006), face, back, {
        holes: [circle(0, 0, 0.0135, 30), ...BarPins.map((y) => rect(BarX - 0.004, y - throwDown, BarX + throwOut, y + 0.004))] }));
      for (const x of [-2.3 * In, 0.55 * In]) for (const y of [-5.5 * In, 5.5 * In])
        clutch.put(CarZinc, discAt(x, y, 0.008, back, Z.carDoor[0]), discAt(x, y, 0.0062, face - 0.004, face, { segments: 6 }));
      // The pin both vanes hang on.
      for (const y of [-5.6 * In, 5.6 * In]) clutch.put(Zinc, box(C.PinAt - 0.007, y - 0.003, pin - 0.007, C.PinAt + 0.007, y + 0.003, face));
      clutch.put(Bright, at(disc(0.0046, -5.85 * In, 5.85 * In, { segments: 20 }).alongY(), C.PinAt, 0, pin));

      // The open vane: a wedge from the pin out to its edge, held off the base
      // by two screws against their springs.
      const x0 = -3.05 * In, x1 = -1.0 * In, x2 = -0.85 * In;
      clutch.put(Casting, prism([[x0, 0.0455], [x1, tip], [x2, tip], [x2, 0.05], [x1, 0.05], [x1, tip + 0.0062], [x0, 0.0495]], -5.6 * In, 5.6 * In),
                 ...[-4.6 * In, 4.6 * In].map((y) => prism(hull([[C.PinAt, pin, 0.0078], [x0 + 0.002, 0.0478, 0.0022]]), y - 0.009, y + 0.009)));
      for (const y of [-4.1 * In, 4.1 * In]) {
        clutch.put(Brass, at(coil(0.0045, 0.0005, face - 0.0392, 12), -2 * In, y, 0.0392));
        clutch.put(Zinc, discAt(-2 * In, y, 0.0022, 0.0335, back + 0.007, { segments: 16 }), discAt(-2 * In, y, 0.005, 0.0325, 0.0352, { segments: 6 }), discAt(-2 * In, y, 0.0048, back, back + 0.0035, { segments: 6 }));
      }

      // The sensing vane: a bar on two links from the open vane's edge, with
      // rubber stops behind it and a spring to throw it out.
      const half = C.SensingHalf, bar = [C.SensingFace - 0.0048, C.SensingFace];
      this.sensing = new Part(clutch).put(VanePaint, plate([[bar[0], -half], [bar[1] - 0.003, -half], [bar[1], -half + 0.012], [bar[1], half - 0.012], [bar[1] - 0.003, half], [bar[0], half]], tip, 0.0515));
      this.sensing.put(Bright, discAt(BarX, BarPins[0], 0.0028, 0.046, 0.0925, { segments: 18 }), discAt(BarX, BarPins[1], 0.0028, 0.046, back - 0.001, { segments: 18 }));
      this.hangers = BarPins.map((y) => {
        const from = [BarX - C.HangLink * sin(C.HangUp), y + C.HangLink * cos(C.HangUp)];
        clutch.put(Bright, discAt(...from, 0.0028, 0.045, 0.0566, { segments: 18 }));
        const link = new Part(clutch).put(Brass, plate(hull([[0, 0, 0.0052], [0, -C.HangLink, 0.0048]]), 0.0525, 0.0548));
        return { link, from };
      });
      for (const y of [-2.2 * In, 2.2 * In]) clutch.put(Rubber, at(disc(0.005, 0, bar[0] - x2, { segments: 20 }).alongX(), x2, y, 0.038));
      this.throwSpring = new Part(clutch).put(Brass, coil(0.0032, 0.0004, bar[0] - x2, 6).alongX());
      this.throwAt = [x2, 0.7 * In, 0.038, bar[0] - x2];

      // The retracting arm, on the base's back, its slot over the sensing
      // vane's upper pin; and at its end the coupler on the locking rod.
      this.liftArm = new Part(clutch).put(Brass, plate(hull([[0, 0, 0.0082], [-C.ArmLength, 0, 0.0075]]), 0.087, 0.09,
        { holes: [roundRect(-C.ArmPin - 0.0032, -0.0031, -C.ArmPin + C.hangOut(C.HangDown) + 0.0032, 0.0031, 0.003)] }));
      this.liftArm.put(Zinc, bolt(0, 0, 0.09, 0.0045), discAt(-C.ArmLength, 0, 0.0042, 0.0865, Z.rod - 0.0062));
      this.coupler = new Part(clutch).put(Zinc, box(-0.0066, -CouplerHalf, Z.rod - 0.0065, 0.0066, CouplerHalf, Z.rod + 0.0065));
      this.rod = new Part(clutch);
      const nut = (y, height) => at(disc(0.0058, 0, height, { segments: 6 }).alongY(), RodX, y, Z.rod);
      const low = BarPins[0] - CouplerHalf - CouplerSpring;
      this.rod.put(Bright, at(disc(0.0021, low - 0.014, LockPivot[1] - RollerY + 0.012, { segments: 16 }).alongY(), RodX, 0, Z.rod));
      this.rod.put(Brass, nut(BarPins[0] + CouplerHalf, 0.004), nut(BarPins[0] + CouplerHalf + 0.0044, 0.0035), nut(low - 0.004, 0.004), nut(low - 0.0082, 0.0038));
      this.couplerSpring = new Part(clutch).put(Copper, cone(0.0088, 0.0048, 0.0008, CouplerSpring, 6).alongY());

      // The close vane: the flared vane at the end of two arms from the pin,
      // and the clutch roller on a tie behind the pin.
      const E = C.EdgeAcross, O = C.EdgeOut;
      const vane = (this.closeVane = new Part(clutch));
      vane.put(VanePaint, prism([[E, -O], [E + 0.0033, -O], [E + 0.0259, -O + 0.0197], [E + 0.0259, -O + 0.0237], [E + 0.0036, -O + 0.0045], [E + 0.0036, 0.001], [E, 0.001]], -C.VaneHalf, C.VaneHalf));
      for (const y of [-3.1 * In, 3.1 * In])
        vane.put(Zinc, box(0.004, y - 0.4 * In, -0.0015, E + 0.0034, y + 0.4 * In, 0.0015), at(disc(0.0078, -0.4 * In, 0.4 * In).alongY(), 0, y, 0), box(-0.0075, y - 0.003, 0, 0.0075, y + 0.003, 0.0192));
      vane.put(Zinc, box(-0.0075, -3.3 * In, 0.0172, 0.0075, 3.3 * In, 0.0192));
      vane.put(Bright, disc(C.FollowerRadius, C.FollowerBehind - 0.004, C.FollowerBehind + 0.004));
      vane.put(Brass, disc(0.0062, C.FollowerBehind - 0.0055, 0.0172));
      // The cone spring that swings it out.
      this.vaneSpring = new Part(clutch).put(Copper, cone(0.0048, 0.0095, 0.0008, 0.0231, 7));
      this.vaneSpringAt = [-0.6 * In, -3.1 * In];

      // The clutch cam: its rim holds the roller, and past the rim's end it
      // drops away. It is bolted through a slot to a lever on the clutch
      // link's hub, which sets when it lets the vane go.
      this.cam = new Part(clutch);
      const boss = 0.0225, step = 2.4 * In, bolted = 1.66 * In;
      this.cam.put(StopRed, plate([...arc(C.CamRadius, PI + C.CamEdge, PI - 0.7), ...arc(boss, PI - 1.2, 1 - PI, 36), ...arc(step, PI + 0.42, PI + C.CamEdge + 0.02, 10)], pin + 0.0095, pin + 0.016,
        { holes: [sector(bolted - 0.0045, bolted + 0.0045, PI - 0.2, PI + 0.2, 12)] }));
      this.clutchLink = new Part(clutch);
      const lever = [bolted * cos(PI - A.LinkShut), bolted * sin(PI - A.LinkShut)];
      this.clutchLink.put(Aluminum, plate(hull([[0, 0, 0.017], [A.ClutchLink, 0, 0.0125]]), ...Z.clutchLink, { bevel: 0.001 }));
      this.clutchLink.put(Zinc, disc(0.0125, 0.062, 0.0922), plate(hull([[0, 0, 0.0165], [...lever, 0.0078]]), pin + 0.0164, pin + 0.0193), bolt(0, 0, 0.0922, 0.0075),
                          discAt(A.ClutchLink, 0, 0.0062, 0.086, 0.1022));
      this.clutchLink.put(Brass, discAt(...lever, 0.0036, pin + 0.0075, pin + 0.0164, { segments: 18 }), discAt(...lever, 0.0072, pin + 0.006, pin + 0.0092, { segments: 6 }), bolt(A.ClutchLink, 0, 0.1022, 0.0055));

      this.buildZoneLock(car, door);
      this.buildDriveArm(car);
    }

    // The zone lock, over the car door: the locking bracket on its guide
    // plate, hung on the locking rod, and on the car's track the locking cam,
    // a nylon roller with a catch beyond it.
    buildZoneLock(car, door) {
      const [px, py] = LockPivot, [b0, b1] = Z.bracket;
      // The pin in the bracket's slot, which keeps it from falling farther.
      const half = C.BracketDown / 2, limit = [px + 0.0235 * cos(half), py - 0.0235 * sin(half)];
      const still = new Part(door);
      still.put(CarZinc, plate(roundRect(px - 0.016, Hd - 0.05, px + 0.09, TabY + 0.026, 0.004), ...Z.guide, { holes: [rect(px + 0.05, TabY - 0.0195, px + 0.0815, TabY + 0.0205)] }), ...[px - 0.004, px + 0.076].map((x) => discAt(x, Hd - 0.034, 0.0075, Z.guide[1], Z.carDoor[0])));
      still.put(Zinc, discAt(px, py, 0.0045, 0.106, Z.guide[1] - 0.0005), discAt(px, py, 0.0078, 0.1058, b0), discAt(...limit, 0.003, 0.106, Z.guide[1] - 0.0005, { segments: 18 }), discAt(...limit, 0.0045, 0.1058, b0));
      const bracket = (this.bracket = new Part(door));
      bracket.put(Olive, plate(hull([[0, 0, 0.0115], [0.054, 0, 0.0132], [0.072, 0, 0.011]]), b0, b1, { holes: [sector(0.02, 0.027, -half - 0.15, half + 0.14, 10)] }), plate(rect(0.056, 0.004, 0.0785, TabRise + 0.0045), b0, b1));
      // The tab, its trailing end turned up.
      const inner = C.TabArm - C.TabLead, outer = C.TabArm + C.TabTrail, lip = C.TabLipRise / Math.tan(C.TabLip);
      bracket.put(Olive, plate([[inner, TabRise], [outer, TabRise], [outer, TabRise + 0.0024], [inner + 0.0014, TabRise + 0.0024], [inner - lip + 0.0025, TabRise + C.TabLipRise], [inner - lip, TabRise + C.TabLipRise]], ...Z.tab, { bevel: 0.0003 }));
      bracket.put(Zinc, discAt(C.RodArm, 0, 0.0068, Z.rod - 0.0035, b0));

      const cam = (this.lockingCam = new Part(car)), [c0, c1] = Z.lockingCam;
      const x = CamRollerX, near = x + C.TabTrail + C.CatchAt, far = near + C.CatchLength, floor = TabY - 0.0225, ry = TabY + C.CamRaise - C.LockRoller;
      cam.put(StopRed, plate([[x - 0.01, floor], [far, floor], [far, TabY - C.CatchTop], [near, TabY - C.CatchTop], [near, floor + 0.0035], [x - 0.01, floor + 0.0035]], c0, c1),
              plate(hull([[x, ry, 0.0044], [x, floor + 0.004, 0.0035]]), c1 - 0.0012, c1));
      cam.put(CarZinc, box(near + 0.002, floor, c1, far + 0.014, Hd + 0.179, c1 + 0.0023));
      cam.put(Zinc, discAt(x, ry, 0.0018, c0 - 0.0008, c1, { segments: 16 }));
      cam.put(Nylon, discAt(x, ry, C.LockRoller, c0, c1 - 0.0014));
      this.only.gal.push(still, bracket, cam);
    }

    // The drive arm on its bracket on the header, its upper end to the
    // connecting link, its lower to the clutch link.
    buildDriveArm(car) {
      const [x, y] = [A.Pivot[0], Hd + A.Pivot[1]], [z0, z1] = Z.arm;
      const bracket = new Part(car).put(CarBracket, plate(roundRect(x - 0.05, y - 0.045, x + 0.05, y + 0.045, 0.006), 0.1055, 0.112));
      bracket.put(CarZinc, ...[-0.036, 0.036].flatMap((a) => [-0.031, 0.031].map((b) => discAt(x + a, y + b, 0.0055, 0.102, 0.1055, { segments: 6 }))));
      const arm = (this.driveArm = new Part(car));
      arm.put(Aluminum, plate(hull([[-A.Lower, 0, 0.0165], [0, 0, 0.026], [A.Upper, 0, 0.0155]]), z0, z1, { bevel: 0.001 }));
      arm.put(Zinc, disc(0.021, z1, 0.1056), disc(0.016, z0 - 0.0045, z0), discAt(A.Upper, 0, 0.0062, Z.armLink[0] - 0.002, z1 + 0.002), discAt(A.Upper, 0, 0.0155, ...Z.armLink));
      arm.put(Brass, discAt(-A.Lower, 0, 0.011, z0 - 0.0006, z1 + 0.0006), disc(0.0085, z0 - 0.008, z0 - 0.0045, { segments: 6 }));
      this.armLink = new Part(car).put(Zinc, strut(0.0105, Z.armLink[0] + 0.0003, Z.armLink[1] - 0.0003));
      this.only.gal.push(bracket, arm, this.armLink);
    }

    // The operator on the car's header: the motor through its frame, two belt
    // stages to the drive pulley, the crank and its stops, and the link.
    buildOperator() {
      const op = (this.operator = new Part(this.car));
      this.drive = [LinkPinAt - this.reachShut(), PulleyY];
      const [dx, dy] = this.drive, [mx, my] = Motor, [ix, iy] = Intermediate;

      op.put(GrayPaint, plate(roundRect(-1.02, Hd + 0.24, 0.24, Hd + 0.9, 0.02), ...Z.frame, {
        holes: [sector(0.047, 0.158, 0.03, PI - 0.03, 40).map(([x, y]) => [dx + x, dy + y]), circle(mx, my, MotorRadius - 0.004, 40), roundRect(-0.66, Hd + 0.3, -0.32, Hd + 0.52, 0.03), roundRect(-0.3, Hd + 0.76, 0.17, Hd + 0.86, 0.02)] }));
      for (const x of [-0.95, -0.28, 0.16]) op.put(GrayPaint, box(x - 0.025, Hd + 0.33, 0.118, x + 0.025, Hd + 0.352, 0.2), bolt(x, Hd + 0.341, 0.206, 0.007));

      // For the GAL it all stands a little higher, over the drive arm's reach,
      // on feet on the header.
      this.galLift = [A.Pulley[0] - dx, Hd + A.Pulley[1] - dy];
      const feet = new Part(op).put(GrayPaint, ...[-0.95, -0.28, 0.16].map((x) => box(x - 0.025, Hd + 0.36 - this.galLift[1], 0.13, x + 0.025, Hd + 0.33, 0.19)));

      // The motor, finned, its end bells and terminal box.
      const fins = [];
      for (let k = 0; k < 30; ++k) for (const [r, d] of [[0.095, 0.1], [MotorRadius, 0.36], [MotorRadius, 0.64], [0.095, 0.9]]) {
        const a = (2 * PI * (k + d)) / 30;
        fins.push([mx + r * cos(a), my + r * sin(a)]);
      }
      op.put(HeaderPaint, plate(fins, 0.075, 0.18, { crease: 0.1 }), at(lathe([[0, 0.18], [0.1, 0.18], [0.1, 0.19], [0.085, 0.202], [0.03, 0.208], [0, 0.208]], 48), mx, my),
             at(lathe([[0, 0.056], [0.08, 0.058], [0.1, 0.066], [0.1, 0.075], [0, 0.075]], 48), mx, my), box(mx - 0.05, my + MotorRadius - 0.012, 0.09, mx + 0.05, my + MotorRadius + 0.05, 0.165, 0.004));
      op.put(Bright, discAt(mx, my, 0.0095, 0.2, 0.23));

      // The belts, and the pulleys they run on.
      const belt = (a, ra, b, rb, z0, z1) => plate(hull([[...a, ra + 0.0035], [...b, rb + 0.0035]], 64), z0, z1, { holes: [hull([[...a, ra], [...b, rb]], 64)], bevel: 0.0004 });
      op.put(Rubber, belt(Motor, MotorPulley, Intermediate, IntermediateBig, Z.firstBelt[0] + 0.002, Z.firstBelt[1] - 0.002), belt(Intermediate, IntermediateSmall, this.drive, DriveRadius, Z.secondBelt[0] + 0.002, Z.secondBelt[1] - 0.002));
      op.put(Zinc, discAt(ix, iy, 0.02, 0.206, 0.211), discAt(dx, dy, 0.035, 0.206, 0.231));

      // A cast pulley: a rim with flanges round a web with holes in it.
      const ring = (count, hole, r) => Array.from({ length: count }, (_, k) => { const a = (2 * PI * (k + 0.5)) / count + 0.17; return circle(r * cos(a), r * sin(a), hole, 20); });
      const pulley = (r, [z0, z1], holes) => {
        const s = lathe([[r - 0.012, z0 + 0.0002], [r + 0.004, z0 + 0.0002], [r + 0.004, z0 + 0.0014], [r, z0 + 0.002], [r, z1 - 0.002], [r + 0.004, z1 - 0.0014], [r + 0.004, z1 - 0.0002], [r - 0.012, z1 - 0.0002], [r - 0.012, z0 + 0.0002]], 72);
        const zm = (z0 + z1) / 2;
        return s.add(plate(circle(0, 0, r - 0.011, 72), zm - 0.0025, zm + 0.0025, { holes }));
      };
      this.motorPulley = new Part(op).at(mx, my);
      this.motorPulley.put(Aluminum, disc(MotorPulley, Z.firstBelt[0], Z.firstBelt[1]), disc(MotorPulley + 0.004, Z.firstBelt[1] - 0.0012, Z.firstBelt[1] + 0.001));
      this.motorPulley.put(Casting, box(-0.002, 0.008, Z.firstBelt[1], 0.002, 0.021, Z.firstBelt[1] + 0.0016));
      this.intermediate = new Part(op).at(ix, iy);
      this.intermediate.put(Aluminum, pulley(IntermediateBig, Z.firstBelt, ring(5, 0.021, 0.056)), disc(0.024, Z.firstBelt[0], Z.firstBelt[1] + 0.004), disc(IntermediateSmall, Z.firstBelt[1], Z.secondBelt[1]),
                            disc(IntermediateSmall + 0.004, Z.secondBelt[1] - 0.001, Z.secondBelt[1] + 0.001));
      this.intermediate.put(Zinc, bolt(0, 0, Z.secondBelt[1] + 0.001, 0.007));
      this.pulley = new Part(op).at(dx, dy);
      this.pulley.put(Aluminum, pulley(DriveRadius, Z.secondBelt, ring(6, 0.036, 0.108)), disc(0.045, Z.secondBelt[0], Z.secondBelt[1] + 0.008));
      // The stop roller, ahead of the crank, on a boss on the web.
      const stopRoller = (part, ahead) => {
        const sx = StopRadius * cos(ahead), sy = StopRadius * sin(ahead);
        part.put(Aluminum, discAt(sx, sy, 0.012, 0.238, 0.2496));
        part.put(Rubber, discAt(sx, sy, StopRoller, Z.stop[0], Z.stop[1], { bore: 0.008 }));
        part.put(Zinc, discAt(sx, sy, 0.0082, Z.stop[0] - 0.001, Z.stop[1] + 0.0008));
      };
      stopRoller(this.pulley, StopAhead);
      // The crank arm.
      this.pulley.put(StopRed, plate(hull([[0, 0, 0.032], [M.Crank, 0, 0.018]]), ...Z.crank, { bevel: 0.0012 }));
      this.pulley.put(Zinc, disc(0.024, 0.25, Z.crank[1] + 0.003), bolt(0, 0, Z.crank[1] + 0.003, 0.012), discAt(M.Crank, 0, 0.007, Z.crank[0] - 0.003, Z.link[1] + 0.004), bolt(M.Crank, 0, Z.link[1], 0.008));

      // The GAL's pulley: on its shaft, the crank arm, out on the drive arm's
      // side of the frame and seen through the web's windows.
      this.galPulley = new Part(op).at(dx, dy);
      this.galPulley.put(Aluminum, pulley(DriveRadius, Z.secondBelt, [0, 1, 2, 3].map((k) => sector(0.054, 0.15, (k * PI) / 2 - 0.58, (k * PI) / 2 + 0.58, 14))), disc(0.045, Z.secondBelt[0], Z.secondBelt[1] + 0.006));
      stopRoller(this.galPulley, GalStopAhead);
      this.galPulley.put(StopRed, plate(hull([[0, 0, 0.028], [A.Crank, 0, 0.0165]]), ...Z.arm, { bevel: 0.0012 }));
      this.galPulley.put(Zinc, disc(0.014, Z.arm[1], 0.258), bolt(0, 0, 0.258, 0.01), disc(0.018, Z.arm[0] - 0.004, Z.arm[0]), discAt(A.Crank, 0, 0.0062, Z.armLink[0] - 0.002, Z.arm[1] + 0.003), discAt(A.Crank, 0, 0.0155, ...Z.armLink));

      // The stop plates, on the frame outside the pulley, shut and open.
      const m = new Mechanism(), gap = (StopRoller + 0.007) / StopRadius, plates = { gal: new Part(op).at(dx, dy), otis: new Part(op).at(dx, dy) };
      m.setEquipment('otis');
      const angles = { otis: [m.phiShut + StopAhead + gap, m.phiShut - m.psiOpen + StopAhead - gap] };
      m.setEquipment('gal');
      angles.gal = [m.phiShut + GalStopAhead - gap, m.phiShut + m.psiOpen + GalStopAhead + gap];
      for (const key of ['gal', 'otis']) for (const a of angles[key]) {
        const arm = new Shape().add(plate(rect(StopRadius - 0.032, -0.006, 0.232, 0.006), Z.stop[0] + 0.0004, Z.stop[1] - 0.0004), box(0.2, -0.009, Z.frame[1], 0.232, 0.009, Z.stop[0] + 0.001));
        plates[key].put(Brass, arm.turnZ(a));
      }

      // The link, from the crank's end to the bracket's pin.
      this.connecting = new Part(op).put(Zinc, strut(0.012, ...Z.link));
      this.connectingEnd = new Part(op).put(Zinc, disc(0.018, Z.link[0] - 0.0004, Z.link[1] + 0.0004), disc(0.007, 0.258, Z.link[1] + 0.003), bolt(0, 0, Z.link[1], 0.008));
      this.connectingStart = new Part(op).put(Zinc, disc(0.018, Z.link[0] - 0.0004, Z.link[1] + 0.0004));
      this.only.gal.push(feet, this.galPulley, plates.gal);
      this.only.otis.push(this.pulley, plates.otis, this.connecting, this.connectingEnd, this.connectingStart);

      // The control board's cabinet, with its lamps for the two limits.
      const [cx0, cx1, cy0, cy1] = [-0.27, 0.1, Hd + 0.68, Hd + 0.86];
      op.put(GrayPaint, box(cx0, cy0, Z.frame[1], cx1, cy1, 0.25, 0.004));
      op.put(Aluminum, box(cx0 + 0.012, cy0 + 0.012, 0.25, cx1 - 0.012, cy1 - 0.012, 0.2515));
      op.put(Tag, box(cx0 + 0.03, cy1 - 0.055, 0.2514, cx0 + 0.11, cy1 - 0.03, 0.252, 0.0001));
      op.put(this.lampFor('closeLimit', Amber), at(disc(0.005, 0, 0.004, { bevel: 0.0018 }), cx1 - 0.075, cy1 - 0.042, 0.2512));
      op.put(this.lampFor('openLimit', Amber), at(disc(0.005, 0, 0.004, { bevel: 0.0018 }), cx1 - 0.045, cy1 - 0.042, 0.2512));
    }

    // How far the Otis's link's pin stands from the drive shaft, shut.
    reachShut() {
      const m = new Mechanism();
      m.setEquipment('otis');
      return m.reachShut;
    }

    // What can stand in the doorway: a passenger's hand, or a door force
    // gauge in the middle of a spacer. And the arrows for hands on the doors.
    buildDoorway() {
      const hand = (this.hand = new Part(this.car));
      const y = 1.08;
      hand.put(Skin, tube([[0, y, 0.5], [0, y, 0.3], [0, y, 0.17]], 0.029, 20), box(-0.047, y - 0.015, 0.045, 0.047, y + 0.015, 0.165, 0.013));
      for (let k = 0; k < 4; ++k) {
        const x = -0.0385 + 0.0257 * k, far = -0.045 - 0.01 * (k === 1 || k === 2);
        hand.put(Skin, tube([[x * 0.92, y, 0.055], [x, y + 0.002, 0.0], [x * 1.02, y - 0.004, far + 0.012]], 0.0105, 12), at(lathe([[0, -0.0105], [0.0074, -0.0074], [0.0105, 0], [0, 0]], 12, 2), x * 1.02, y - 0.004, far + 0.012));
      }
      hand.put(Skin, tube([[-0.028, y - 0.004, 0.14], [-0.041, y - 0.012, 0.105], [-0.038, y - 0.018, 0.07]], 0.0112, 12));
      hand.put(Sleeve, at(lathe([[0, 0.27], [0.03, 0.27], [0.044, 0.272], [0.05, 0.3], [0.056, 0.62], [0, 0.62]], 28), 0, y));

      // An arm in from the landing, its fingers' pads flat against the sensing
      // vane's outer face at x = 0.
      const arm = (this.arm = new Part(this.root));
      arm.put(Skin, box(0.003, -0.045, -0.105, 0.0275, 0.045, -0.012, 0.009), tube([[0.015, 0, -0.095], [0.019, -0.006, -0.14], [0.034, -0.05, -0.28]], 0.027, 20));
      const tipped = (path, r) => arm.put(Skin, tube(path, r, 16), at(lathe([[0, 0], ...arc(r, 0, PI / 2, 6)], 16), ...path[path.length - 1]));
      tipped([[0.016, 0.036, -0.085], [0.0205, 0.056, -0.055], [0.021, 0.059, -0.022]], 0.0108);
      for (let k = 0; k < 4; ++k) {
        const across = -0.0345 + 0.023 * k, tip = 0.05 - 0.006 * (k === 0 || k === 3);
        tipped([[0.0145, across, -0.02], [0.0135, across, 0.018], [0.0102, across, tip]], 0.0102);
      }
      arm.put(Sleeve, tube([[0.0275, -0.032, -0.22], [0.07, -0.175, -0.64]], 0.045, 24));

      const gauge = (this.gauge = new Part(this.root)), reach = H / 2;
      gauge.put(Wood, box(-reach, 0.975, -0.03, -0.045, 1.025, 0.155, 0.002), box(0.045, 0.975, -0.03, reach, 1.025, 0.155, 0.002));
      gauge.put(GrayPaint, plate(roundRect(-0.07, 0.94, 0.07, 1.09, 0.015), 0.02, 0.166, { bevel: 0.003 }));
      const dial = [0, 1.02];
      gauge.put(DialFace, discAt(...dial, 0.055, 0.165, 0.1675, { segments: 56 }));
      gauge.put(Bright, discAt(...dial, 0.06, 0.165, 0.171, { bore: 0.0545, segments: 56 }));
      // Full scale 300 N round three quarters of the dial, a red mark at the
      // code's 135 N.
      const angle = (newtons) => PI * 1.25 - 1.5 * PI * clamp(newtons / 300, 0, 1);
      const tick = (newtons, r0, r1, half) => at(plate(rect(r0, -half, r1, half), 0.1674, 0.1679, { bevel: 0.0001 }).turnZ(angle(newtons)), ...dial);
      for (let k = 0; k <= 30; ++k) gauge.put(DialInk, tick(10 * k, k % 5 ? 0.046 : 0.041, 0.05, k % 5 ? 0.0004 : 0.0008));
      gauge.put(StopRed, tick(135, 0.034, 0.051, 0.0013));
      this.needle = new Part(gauge).put(StopRed, plate([[-0.012, -0.0016], [0.044, -0.0004], [0.044, 0.0004], [-0.012, 0.0016]], 0.1682, 0.1692, { bevel: 0.0001 }), disc(0.004, 0.168, 0.1705));
      this.dial = [dial, angle];

      const arrow = (color) => {
        const part = new Part(this.root);
        part.put({ color, rough: 0.4, glow: 0.55 }, plate([[0, -0.014], [0.12, -0.014], [0.12, -0.036], [0.18, 0], [0.12, 0.036], [0.12, 0.014], [0, 0.014]], -0.006, 0.006, { bevel: 0.002 }));
        return part;
      };
      this.pryArrow = arrow(Red);
      this.pushArrow = arrow(Amber);
    }

    // Everything where the mechanism has it.
    pose(doors, { walls = true } = {}) {
      const m = doors.mechanism, c = doors.control;
      const otis = m.equipment === 'otis';
      const xh = m.hatch[0], xc = m.car[0], z = m.z;
      this.walls.visible = walls;
      for (const part of this.only.gal) part.visible = !otis;
      for (const part of this.only.otis) part.visible = otis;
      this.innerHanger.at(otis ? 0 : 0.04, 0);

      // The hoistway door and its closer.
      this.hatch[0].at(xh, 0);
      this.hatch[1].at(-m.hatch[1], 0);
      const weightTop = Hd - 0.62 + xh, sheaveY = Hd + 0.12;
      this.weight.at(0, weightTop);
      this.weightCable.stretch([CloserX + CloserSheave, sheaveY, 0], [CloserX + CloserSheave, weightTop]);
      this.closerCable.stretch([xh + PW - 0.03, sheaveY + CloserSheave, 0], [CloserX, sheaveY + CloserSheave]);
      this.keyhole.at(...this.keyAt[m.equipment]);
      this.key.at(...this.keyAt[m.equipment], 0, m.key ? -0.7 : 0);
      this.dropKey.visible = m.key;
      this.grit.visible = m.settings.debris;

      // The GAL interlock: the release roller turns the bell crank, which
      // lifts the link, which lifts the beak.
      const u = m.u;
      this.bell.at(LockX, RollerY - CrankArm, 0, -asin(clamp(u / CrankArm, -1, 1)));
      this.link.at(LinkX, (u * LiftArm) / CrankArm);
      this.beak.at(BeakPivotX, BeakY, 0, -asin(clamp(m.hookLift / BeakLength, -1, 1)));
      this.galGrease.visible = this.otisGrease.visible = m.settings.stickyLock;
      const finger = (part, x, from, to) => { part.local = [1, 0, 0, 0, 0, to - from, 0, 0, 0, 0, 1, 0, x, from, 0, 1]; };
      {
        const nose = xh + NoseRight, over = nose > KeeperFace - 0.0065 && nose - NoseWidth + 0.002 < KeeperFace - 0.0027;
        const bottom = KeeperTopY - M.HookDepth + m.hookLift, free = KeeperTopY - M.ContactDepth;
        finger(this.galFingers, KeeperFace - 0.0046, this.galBase - 0.002, over ? min(free, max(bottom, this.galBase + 0.004)) : free);
      }

      // The Otis: the latch as far as the lock roller has turned it, and the
      // gripping lever as far back from its stop as the plate has it.
      const turn = asin(clamp(u / LatchLeg, -1, 1));
      this.latch.at(OtisLockX, LatchPivotY, 0, turn);
      const lug = OtisLockX + 0.0062 * cos(turn) - SpringY * sin(turn) - 0.0092;
      this.latchSpring.local = [lug - this.springFrom - 0.0014, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, this.springFrom + 0.0014, ...this.springAt, 1];
      this.springCup.at(lug - 0.0002, ...this.springAt);
      this.grip.at(...GripPivot, 0, -m.grip);
      {
        const hook = xh + HookX + HookWidth / 2, under = hook > OtisKeeperFace - 0.0065 && hook - HookWidth + 0.002 < OtisKeeperFace - 0.0027;
        const free = KeeperBottomY + M.ContactDepth, tip = under ? max(free, min(HookTopY - m.hookLift, this.otisBlock - 0.004)) : free;
        finger(this.otisFingers, OtisKeeperFace - 0.0046, tip, this.otisBlock + 0.002);
      }

      // The car and its door.
      this.car.at(0, z);
      this.carDoor[0].at(xc, 0);
      this.carDoor[1].at(-m.car[1], 0);
      if (!otis) this.poseClutch(m);
      const gap = xc + m.car[1];
      this.beams.visible = c.settings.lightCurtain && doors.sim.power && gap > 0.05;
      Beam.ink = m.obstructionIn ? [1, 0.12, 0.08, 0.95] : [1, 0.3, 0.25, 0.3];
      this.beams.local = [gap, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -m.car[1], 0, 0, 1];

      // The operator.
      const phi = m.crankAngle, [dx, dy] = this.drive;
      this.operator.at(...(otis ? [0, 0] : this.galLift));
      this.pulley.at(dx, dy, 0, phi);
      this.galPulley.at(dx, dy, 0, phi);
      this.intermediate.at(...Intermediate, 0, (phi * M.Reduction) / M.FirstStage);
      this.motorPulley.at(...Motor, 0, phi * M.Reduction);
      const tip = [dx + M.Crank * cos(phi), dy + M.Crank * sin(phi), 0], pin = [xc + LinkPinAt, PulleyY - M.Drop];
      this.connecting.stretch(tip, pin);
      this.connectingStart.at(tip[0], tip[1]);
      this.connectingEnd.at(...pin);

      // The lamps and contacts.
      const show = (name, on, color, glow = 0.75) => Object.assign(this.lamps[name], { color, glow: on ? glow : 0 });
      const contact = (name, made) => show(name, true, made ? Green : Red);
      contact('galLock', m.doorLock);
      contact('otisLock', m.doorLock);
      contact('hatchContact', m.hatchContact);
      contact('gateSwitch', m.gateSwitch);
      show('closeLimit', doors.sim.power && c.closeLimit, Amber, 1);
      show('openLimit', doors.sim.power && c.openLimit, Amber, 1);
      show('restrictor', m.restricted, m.restricted ? Red : [0.35, 0.36, 0.38]);
      show('lantern', ['opening', 'open'].includes(c.state), [0.95, 0.9, 0.78], 0.9);
      show('call', false, [0.95, 0.9, 0.78]);

      // The doorway.
      this.hand.visible = m.obstruction === 'hand';
      this.gauge.visible = m.obstruction === 'gauge';
      // Held back in the car until the doors have opened wide enough.
      this.hand.at(0, 0, m.obstructionIn ? 0 : 0.24);
      this.gauge.at(0, z, m.obstructionIn ? 0 : 0.32);
      this.needle.at(...this.dial[0], 0, this.dial[1](doors.sim.needle));
      this.arm.visible = !otis && (m.reaching || m.arm > 0);
      this.arm.at(...this.armAt(m));
      this.pryArrow.visible = m.pry;
      this.pryArrow.at(xh + 0.06, 1.45, 0.02);
      this.pushArrow.visible = m.push;
      this.pushArrow.at(xc + 0.06, z + 1.25, 0.19);
    }

    // The arm's hand: on the sensing vane, or drawn back at the hoistway
    // door's edge, clear of the vanes going by.
    armAt(m) {
      const vane = HubX + m.car[0] + C.SensingFace + m.clutch.sensingOut, back = M.ArmAt - 0.032;
      return [back + (vane - back) * m.arm, RollerY + m.z, -0.045 * (1 - m.arm)];
    }

    // The clutch, its zone lock and the drive arm, as clutch.js has them.
    poseClutch(m) {
      const k = m.clutch, arm = k.arm.turn(m.psi), pin = Z.base - C.PinOut;
      const out = k.sensingOut, drop = C.hangDrop(k.hang), lift = C.armTurn(k.hang);
      this.sensing.at(out, -drop);
      for (const { link, from } of this.hangers) link.at(...from, 0, k.hang);
      const [tx, ty, tz, length] = this.throwAt;
      this.throwSpring.local = [(length + out) / length, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, ty, tz, 1];
      this.liftArm.at(...LiftPivot, 0, lift);
      const down = C.ArmLength * sin(lift), rod = C.RodArm * sin(k.bracket);
      this.coupler.at(RodX + C.ArmLength * (1 - cos(lift)), BarPins[0] - down);
      this.rod.at(0, -rod);
      this.couplerSpring.local = [1, 0, 0, 0, 0, (CouplerSpring - down + rod) / CouplerSpring, 0, 0, 0, 0, 1, 0, RodX, BarPins[0] - CouplerHalf - CouplerSpring - rod, Z.rod, 1];
      this.bracket.at(...LockPivot, 0, -k.bracket);
      this.lockingCam.at(k.camOut, 0);

      swung(this.closeVane, C.PinAt, 0, pin, k.swing);
      const [sx, sy] = this.vaneSpringAt, foot = pin + (sx - C.PinAt) * Math.tan(k.swing) + 0.0015;
      this.vaneSpring.local = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, (Z.base - foot) / 0.0231, 0, sx, sy, foot, 1];
      this.cam.at(0, 0, 0, -k.camTurned);

      // The arm's two ends, and the links to them.
      const [ax, ay] = [A.Pivot[0], Hd + A.Pivot[1]], c = cos(arm.lean), s = sin(arm.lean);
      this.driveArm.at(ax, ay, 0, arm.lean);
      this.armLink.stretch([A.Pulley[0] + A.Crank * cos(m.crankAngle), Hd + A.Pulley[1] + A.Crank * sin(m.crankAngle), 0], [ax + A.Upper * c, ay + A.Upper * s]);
      this.clutchLink.at(0, 0, 0, Math.atan2(ay - A.Lower * s - RollerY, ax - A.Lower * c - HubX - m.car[0]));
    }

    // The parts' names and where each stands: from afar the assemblies,
    // close up their parts, and from the landing what shows there. Hidden is
    // whether the car door, solid, stands before the clutch.
    labels(doors, { close, landing, walls, hidden }) {
      const m = doors.mechanism, z = m.z, xh = m.hatch[0], xc = m.car[0];
      const out = [];
      const add = (text, x, y, depth, tone) => out.push({ text, at: [x, y, depth], tone });
      if (landing && walls) {
        if (m.hatch[1] < H - 0.12) add('hoistway door', max(-H + 0.06, -m.hatch[1] - 0.2), 1.2, -0.032);
        if (m.reaching) add('hand at the zone lock’s sensing vane', this.armAt(m)[0] + 0.02, RollerY + z - 0.01, -0.09);
        add('entrance frame', H + 0.045, 1.5, -0.276);
        add('hall lantern', 0.1, Hd + 0.27, -0.276);
        add('call button', 0.84, 1.05, -0.276);
        add('landing sill', 0.35, 0, -0.09);
        return out;
      }
      const phi = m.crankAngle, k = m.clutch, otis = m.equipment === 'otis';
      const [ax, ay] = [A.Pivot[0], Hd + A.Pivot[1] + z], lean = k.arm.lean;
      if (!close) {
        const lift = otis ? [0, 0] : this.galLift, dx = this.drive[0] + lift[0], dy = this.drive[1] + lift[1] + z;
        add('motor', Motor[0] - 0.07 + lift[0], Motor[1] + 0.07 + lift[1] + z, 0.2);
        add('drive pulley', dx - 0.12, dy - 0.1, 0.25);
        add('control board', -0.24 + lift[0], Hd + 0.72 + lift[1] + z, 0.25);
        if (otis) {
          add('crank arm', dx + 0.75 * M.Crank * cos(phi), dy + 0.75 * M.Crank * sin(phi), 0.268);
          add('connecting link', (dx + M.Crank * cos(phi) + xc + LinkPinAt) / 2, (dy + M.Crank * sin(phi) + PulleyY - M.Drop + z) / 2, 0.277);
        } else {
          const tip = [dx + A.Crank * cos(phi), dy + A.Crank * sin(phi)];
          add('crank arm', dx + 0.8 * A.Crank * cos(phi), dy + 0.8 * A.Crank * sin(phi), Z.arm[1]);
          add('connecting link', 0.4 * tip[0] + 0.6 * (ax + A.Upper * cos(lean)), 0.4 * tip[1] + 0.6 * (ay + A.Upper * sin(lean)), Z.armLink[1]);
          add('drive arm', ax - 0.35 * A.Lower * cos(lean), ay - 0.35 * A.Lower * sin(lean), Z.arm[1]);
        }
        add('closer', CloserX + CloserSheave, Hd - 0.72 + xh, 0);
        add('car door', -m.car[1] - PW + 0.08, 0.62 + z, 0.157, 'car');
        add('hoistway door', -m.hatch[1] - PW + 0.05, 0.32, 0);
      }
      if (m.equipment === 'otis') {
        const g = M.GripOver - m.grip, roller = [xh + GripPivot[0] + M.GripArm * cos(g), GripPivot[1] + M.GripArm * sin(g)];
        const front = ClutchAt + xc;
        if (!close) {
          add('vane', front - 0.005, z + OtisRollerY - VaneReach + 0.01, 0.04);
          add('6940A rollers and latch', xh + OtisLockX + 0.03, OtisRollerY - 0.02, 0.01);
          add('interlock box', InterlockBox.left + 0.01, InterlockBox.top - 0.01, 0.03);
          return out;
        }
        add('vane', front - M.VaneThickness / 2, z + OtisRollerY - VaneReach + 0.02, Z.vaneTip);
        add('lock roller', xh + OtisLockX + m.u + 0.007, OtisRollerY - 0.009, Z.roller[1]);
        add('gripping roller', roller[0] - 0.005, roller[1] - 0.011, Z.roller[1]);
        add('gripping lever', xh + GripPivot[0] + 0.022 * cos(g), GripPivot[1] + 0.022 * sin(g) - 0.004, 0.0216);
        add('torsion spring', xh + GripPivot[0] - 0.006, GripPivot[1] - 0.009, 0.026);
        add('stop', xh + this.stopPin[0], this.stopPin[1], 0.0245);
        add('latch', xh + OtisLockX - 0.045, LatchPivotY + 0.002, 0.0186);
        add('latch spring', xh + OtisLockX - 0.022, LatchPivotY + SpringY + 0.004, 0.02);
        add('hook', xh + HookX - 0.008, LatchPivotY + 0.006 - m.hookLift, 0.0186);
        add('keeper', OtisKeeperFace + 0.006, KeeperBottomY + 0.022, 0.0205);
        add('retracting plate', ...this.plateRest);
        add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', OtisKeeperFace - 0.016, this.otisBlock + 0.01, 0.0205, m.doorLock ? 'made' : 'open');
        if (!m.inZone) add('car out of the unlocking zone', front, z + OtisRollerY + (z > 0 ? -VaneReach : VaneReach), 0.06, 'open');
        return out;
      }
      const hub = HubX + xc, level = z + RollerY;
      if (m.reaching && !hidden) {
        const [x, y, depth] = this.armAt(m);
        add(m.handOnVane ? 'hand, holding the sensing vane back' : 'hand, keeping the hoistway door open', x + 0.015, y - 0.01, depth - 0.06);
      }
      if (!close) {
        add('interlock', LockBox.left + 0.01, LockBox.top - 0.02, 0.03);
        if (hidden) return out;
        add('clutch', hub + C.BaseIn + 0.008, level - 0.13, Z.base);
        add('zone lock', LockPivot[0] + xc, LockPivot[1] + z, Z.bracket[0]);
        add('release rollers', xh + PickupX + 0.03, RollerY - 0.03, 0.004);
        return out;
      }
      if (!hidden) {
        const pin = [hub + C.PinAt, Z.base - C.PinOut], c = cos(k.swing), s = sin(k.swing);
        add('sensing vane', hub + BarX + k.sensingOut, level - 5.3 * In - C.hangDrop(k.hang), Z.galTip);
        add('open vane', hub - 1.9 * In, level - 5.1 * In, 0.034);
        add('close vane', pin[0] + (C.EdgeAcross + 0.012) * c + C.EdgeOut * s, level - 4.3 * In, pin[1] + C.EdgeAcross * s - (C.EdgeOut - 0.01) * c);
        add('clutch roller', pin[0] - C.FollowerBehind * s - 0.008, level + 0.004, pin[1] + C.FollowerBehind * c);
        const cam = PI - 0.45 - k.camTurned;
        add('clutch cam', hub + 0.9 * C.CamRadius * cos(cam), level + 0.9 * C.CamRadius * sin(cam), pin[1] + 0.016);
        const link = k.arm.link;
        add('clutch link', hub + 0.6 * A.ClutchLink * cos(link), level + 0.6 * A.ClutchLink * sin(link), Z.clutchLink[1]);
        add('drive arm', ax - 0.86 * A.Lower * cos(lean), ay - 0.86 * A.Lower * sin(lean), Z.arm[1]);
        add('retracting arm', hub + LiftPivot[0] - 0.006, level + LiftPivot[1], 0.0945);
        add('coupler', hub + RodX, level + BarPins[0] - 0.02, Z.rod + 0.008);
        add('locking rod', hub + RodX, level + 0.24, Z.rod);
        const b = k.bracket, reach = C.RodArm * 0.4;
        add(k.locked ? 'locking bracket: caught' : 'locking bracket', LockPivot[0] + xc + reach * cos(b), LockPivot[1] + z - reach * sin(b), Z.bracket[1], k.locked ? 'open' : undefined);
        add('locking cam', CamRollerX + k.camOut + 0.032, TabY + z - 0.012, Z.lockingCam[1]);
        add('lock release roller', xh + LockX + m.u, RollerY + 0.01, Z.galRoller[1]);
        add('pickup roller', xh + PickupX + 0.004, RollerY - 0.011, Z.galRoller[1]);
        add('bell crank', xh + LockX - 0.02, RollerY - CrankArm, 0.0155);
        add('link', xh + LinkX, Hd - 0.17, 0.019);
      }
      add('beak', xh + BeakPivotX - 0.012, BeakY + 0.004, 0.0162);
      add('beak pivot', xh + BeakPivotX, BeakY, 0.022);
      add('lock box', LockBox.left + 0.004, LockBox.top - 0.004, 0.034);
      add('keeper', KeeperFace + M.HookRamp, KeeperTopY - M.HookDepth - 0.004, 0.0205);
      add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', KeeperFace - 0.012, LockBox.bottom + 0.004, 0.0185, m.doorLock ? 'made' : 'open');
      if (!m.inZone) add('car out of the unlocking zone', hub + C.CloseFace, level + (z > 0 ? -C.VaneHalf : C.VaneHalf), 0.06, 'open');
      return out;
    }

    // Where to look for the interlock fitted: used only to start there from
    // the address bar.
    static Interlock = { gal: [[0.24, Hd - 0.17, 0.06], 1.45], otis: [[0.07, Hd + 0.065, 0.02], 0.62] };
    static CarDoorFace = Z.carDoor[0];
    static Materials = { Rubber, VanePaint, Bright, Zinc, Copper, Casting, Insulator, Olive, Nylon, StopRed };
    static Places = { Hd, HubX, LockX, PickupX, RollerY, R };
  };
})();
