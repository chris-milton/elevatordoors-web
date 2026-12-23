'use strict';

// The entrance in three dimensions, for one kind of doors, posed from the
// mechanism.
//
// Across and up, the Otis's working parts stand where the Windows app draws
// them and the GAL's where clutch.js has them, so what touches in the physics
// touches here. The depths are what lets the car pass a landing: the hoistway
// door's rollers stop short of the car's sill, the car door's vanes stop
// short of the landing's, and the two overlap between, by 5/8 in. for the GAL.
//
// x = 0 is the middle of the opening. What is on the leading panels is built
// about where their leading edge stands shut, which on side-opening doors is
// the strike jamb. z = 0 is the hoistway door's face toward the car, which
// stands toward +z.
const Scene = (() => {
  const M = Mechanism, C = Clutch, In = 0.0254;
  const { box, disc, discAt, lathe, circle, rect, roundRect, curve, hull, plate, tube, coil, bolt, Shape } = Shapes;
  const { Paint, lamp, at, runX, strut, wheel, sheave, prism, arc, sector, cone, swung, hanger } = Look;
  const { Zinc, Bright, Aluminum, Stainless, CarStainless, CarZinc, CarPaint, HeaderPaint, DoorPaint, GrayPaint, Rubber, Nylon, Brass, Olive, Copper, Casting,
          BlackSteel, Insulator, VanePaint, CarPlate, VaneBack, Tag, StopRed, Block, Plaster, Tile, Carpet, Wood, Skin, Sleeve, DialFace, DialInk, Stone, Grease } = Paint;
  const { Red, Green, Amber } = Look.Lit;
  const { cos, sin, PI, asin, min, max, abs } = Math;
  const clamp = (v, lo, hi) => min(max(v, lo), hi);

  const Hd = Entrance.Height, H = Entrance.Half, R = M.RollerRadius;

  // ---- Where things stand, across and up. ----

  const HatchRail = Hd + 0.17, WheelRadius = 0.03;

  // The GAL release rollers, level with the clutch's hub, the link up the
  // door, and the beak at its top; and the zone lock over the car door. All
  // go with where the drive arm has the hub.
  const CrankArm = 0.035, LiftArm = 0.048;
  const BeakY = Hd + 0.09, BeakClevis = 0.04;
  const BeakLength = (BeakClevis * M.HookLift * CrankArm) / LiftArm;
  const NoseWidth = 0.008, NoseHang = 0.03;
  const KeeperTopY = BeakY - NoseHang + M.HookDepth;
  // The LWZ-2, about its hub: the sensing vane's pins and links, the
  // retracting arm they lift, and the locking rod at its end.
  const BarX = C.SensingFace - 0.0024, BarPins = [3.9 * In, -5.2 * In];
  const LiftPivot = [BarX + C.ArmPin, BarPins[0]], RodX = LiftPivot[0] - C.ArmLength;
  const CouplerHalf = 0.007, CouplerSpring = 0.026;
  // The zone lock's tab rides at this level.
  const TabY = Hd + 0.125, TabRise = 0.0075;
  const placesFor = (arm) => {
    const HubX = arm.hubAt, RollerY = Hd - arm.hubDown;
    const LockX = HubX + C.SensingFace + C.FrontGap + R, PickupX = LockX + C.RollerSpacing;
    const LinkX = LockX - LiftArm, BeakPivotX = LinkX + BeakClevis;
    const NoseRight = BeakPivotX - BeakLength + NoseWidth / 2, KeeperFace = NoseRight + M.HookPlay;
    const LockBox = { left: KeeperFace - 0.105, bottom: BeakY - 0.055, right: KeeperFace + M.HookRamp + 0.016, top: BeakY + 0.03 };
    const LockPivot = [HubX + RodX - C.RodArm, TabY - TabRise], CamRollerX = LockPivot[0] + C.TabArm;
    return { HubX, RollerY, LockX, PickupX, LinkX, BeakPivotX, NoseRight, KeeperFace, LockBox, LockPivot, CamRollerX };
  };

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

  const CloserSheave = 0.022, HatchSheaveX = 1.12, SheaveRadius = 0.02;
  // Two-speed doors: how far behind the fast panels the slow ones run, how far
  // they lap, and about the slow panel's leading edge the sheaves of the cable
  // that relates them. One run of it is clipped to the fast panel, and the
  // other held to the header here.
  const SlowBehind = 0.054, SlowLap = 0.028;
  const Relating = { sheaves: [0.0127, H + 0.0254 + 0.059], y: Hd + 0.07, clip: 0.017, anchor: 43.7 * In };

  // ---- How deep they stand. ----

  const Z = {
    roller: [0.022, 0.044], vaneTip: 0.026, vaneSolid: 0.052,
    galRoller: [0.0185, 0.0405], galTip: 0.0405 - C.Engagement, base: 0.0405 - C.Engagement + C.Reach, baseBack: 0.0865,
    clutchLink: [0.0868, 0.0918], rod: 0.1045, bracket: [0.1085, 0.111], guide: [0.1113, 0.1136], tab: [0.109, 0.118], lockingCam: [0.1145, 0.1197],
    carDoor: [0.125, 0.157], hatchDoor: [-0.032, 0], hatchCable: -0.047,
  };

  const Beam = { ink: [1, 0.25, 0.2, 0.22] };

  // A hoistway door roller: a rubber tire on a hub, on a stud from the plate.
  function putRoller(part, x, y, hub, stud, [z0, z1] = Z.roller) {
    part.put(Rubber, at(lathe([[0.42 * R, z0], [R - 0.0022, z0], [R - 0.0006, z0 + 0.0008], [R, z0 + 0.0026], [R, z1 - 0.0026], [R - 0.0006, z1 - 0.0008],
                               [R - 0.0022, z1], [0.42 * R, z1], [0.42 * R, z0]], 48), x, y));
    part.put(hub, discAt(x, y, 0.44 * R, z0 - 0.0006, z1 + 0.0006));
    part.put(Bright, discAt(x, y, 0.0042, stud, z1 + 0.0028, { segments: 20 }));
  }

  // The slow panel's sheaves on their bar, and the cable round them, for a
  // two-speed door whose slow hangers face the cable at z one way or the
  // other.
  function putRelating(slow, z, hangers) {
    const [a, b] = Relating.sheaves, y = Relating.y, way = Math.sign(z - hangers);
    slow.put(Zinc, runX(a, b, y + SheaveRadius, z), runX(a, b, y - SheaveRadius, z), box(a - 0.02, y - 0.012, hangers, b + 0.02, y + 0.012, hangers + 0.003 * way));
    for (const x of [a, b]) {
      slow.put(Nylon, at(sheave(SheaveRadius, z), x, y));
      slow.put(Zinc, discAt(x, y, 0.005, min(hangers, z + 0.008 * way), max(hangers, z + 0.008 * way)));
    }
  }

  const followerAt = (turn) => [GripPivot[0] + TailArm * cos(TailHeading - turn), GripPivot[1] + TailArm * sin(TailHeading - turn)];

  return class Scene {
    constructor(kind = Entrance.center) {
      this.kind = kind;
      this.root = new Part();
      this.lamps = {};
      // What only one of the two interlocks has.
      this.only = { gal: [], otis: [] };
      const mechanism = new Mechanism();
      mechanism.fit('gal', kind.key);
      this.arm = mechanism.arms[0];
      this.places = placesFor(this.arm);
      // Where each panel's leading edge stands shut, and what there is behind
      // the leading panels.
      this.strike = kind.strike;
      this.slow = kind.side && kind.panels > 1;
      this.behind = this.slow ? SlowBehind : 0;
      this.slowAt = kind.strike + kind.width - SlowLap;
      // The ends of the hoistway door's track, and its closer beyond.
      this.track = kind.side ? [kind.strike - 0.05, kind.strike + kind.bumper + kind.width + (this.slow ? 0.06 : 0.03)] : [-1.16, 1.16];
      this.closerX = kind.side ? this.track[1] + 0.055 : 1.19;
      this.wall = kind.side ? [kind.strike - 0.62, this.closerX + 0.3] : [-1.5, 1.5];
      this.buildLanding();
      this.buildHoistwayDoor();
      this.buildGal();
      this.buildOtis();
      this.buildCar();
      this.buildOperator(mechanism);
      this.buildDoorway();
      // What to look at to see all of it: its middle, and how far that goes
      // to either side and up and down.
      const [x0, x1] = this.track;
      this.frame = kind.side ? { middle: [(x0 + x1) / 2 + 0.03, 1.36], wide: (x1 - x0) / 2 + 0.85, high: 1.8 } : { middle: [0, 1.42], wide: 1.95, high: 1.88 };
    }

    lampFor(name, color) { return (this.lamps[name] = lamp(color)); }

    // The hoistway wall round the opening, the landing beyond it, the frame
    // and the sill.
    buildLanding() {
      const back = this.behind, [x0, x1] = this.wall, [s0, s1] = this.kind.side ? [this.track[0] - 0.02, this.track[1]] : [-1.15, 1.15];
      const walls = (this.walls = new Part(this.root).at(0, 0, -back));
      const outer = rect(x0, -0.5, x1, Hd + 0.98), opening = rect(-H - 0.05, -0.035, H + 0.05, Hd + 0.05);
      walls.put(Block, plate(outer, -0.25, -0.078, { holes: [opening], bevel: 0.002 }));
      const [w, over] = [H + 0.05, Hd + 0.05];
      walls.put(Plaster, plate([[x0, 0], [-w, 0], [-w, over], [w, over], [w, 0], [x1, 0], [x1, Hd + 0.98], [x0, Hd + 0.98]], -0.262, -0.25));
      // The frame, brushed stainless, its trim proud of the lobby's wall.
      walls.put(Stainless, box(-H - 0.05, 0, -0.27, -H, Hd + 0.05, -0.048), box(H, 0, -0.27, H + 0.05, Hd + 0.05, -0.048), box(-H, Hd, -0.27, H, Hd + 0.05, -0.048),
                box(-H - 0.09, 0, -0.276, -H - 0.002, Hd + 0.09, -0.262), box(H + 0.002, 0, -0.276, H + 0.09, Hd + 0.09, -0.262),
                box(-H - 0.002, Hd + 0.002, -0.276, H + 0.002, Hd + 0.09, -0.262));
      // A side-opening door shuts against a strike on its jamb.
      if (this.kind.side) walls.put(Stainless, box(-H - 0.012, 0, -0.05, -H, Hd, back - 0.001));
      // The hall lantern over the door, and the call button beside it, clear of
      // where side-opening doors go.
      const call = this.kind.side ? -0.84 : 0.84;
      walls.put(Stainless, box(-0.15, Hd + 0.18, -0.27, 0.15, Hd + 0.29, -0.262), box(call - 0.05, 0.93, -0.268, call + 0.05, 1.17, -0.262));
      walls.put(this.lampFor('lantern', [0.95, 0.9, 0.78]), discAt(-0.06, Hd + 0.235, 0.036, -0.276, -0.27), discAt(0.06, Hd + 0.235, 0.036, -0.276, -0.27));
      walls.put(this.lampFor('call', [0.95, 0.9, 0.78]), discAt(call, 1.05, 0.017, -0.273, -0.268));
      this.callAt = call;

      const floor = new Part(this.root);
      floor.put(Tile, box(x0, -0.05, -1.6, x1, 0, -0.1 - back, 0.002));
      // The landing's sill, with a groove for each panel's gibs to run in.
      floor.put(Aluminum, box(s0, -0.035, -0.1 - back, s1, 0, -0.022 - back), box(s0, -0.035, -0.01, s1, 0, 0.018));
      for (const z of back ? [0, back] : [0]) floor.put(Aluminum, box(s0, -0.035, -0.022 - z, s1, -0.018, -0.01 - z));
      if (back) floor.put(Aluminum, box(s0, -0.035, -0.01 - back, s1, 0, -0.022));
      floor.put(GrayPaint, box(s0, -0.2, -0.076 - back, s1, -0.036, -0.07 - back), box(s0, -0.2, -0.07 - back, s1, -0.194, -0.02));
    }

    // The hoistway door: its header and track, the panels on their hangers,
    // the relating cable that drives the one without the interlock, and the
    // closer.
    buildHoistwayDoor() {
      const { LinkX } = this.places, { kind, slow, behind, strike: S, closerX: CloserX } = this, PW = kind.width;
      const [t0, t1] = this.track, [x0, x1] = kind.side ? [S - 0.1, CloserX + 0.08] : [-1.27, 1.27];
      const header = new Part(this.root);
      header.put(HeaderPaint, box(x0, Hd + 0.075, -0.074 - behind, x1, Hd + 0.36, -0.068 - behind), box(x0, Hd + 0.354, -0.074 - behind, x1, Hd + 0.36, -0.03),
                 box(x0, Hd + 0.075, -0.074 - behind, x1, Hd + 0.081, -0.05 - behind));
      // A track for each panel; the fast one's, of two, is hung from above, so
      // the slow panel's hangers pass behind it.
      for (const z of slow ? [0, behind] : [0]) header.put(Zinc, box(t0, HatchRail - 0.012, -0.034 - z, t1, HatchRail - 0.0065, -0.014 - z, 0.001), box(t0, HatchRail - 0.007, -0.028 - z, t1, HatchRail, -0.02 - z, 0.002));
      header.put(Zinc, box(t0, HatchRail - 0.022, -0.068 - behind, t1, HatchRail - 0.012, -0.018 - behind));
      if (slow) header.put(HeaderPaint, box(t0, HatchRail - 0.012, -0.0375, t1, Hd + 0.356, -0.0347));
      const cy = HatchRail + 0.065;
      if (!kind.side) {
        header.put(Zinc, runX(-HatchSheaveX, HatchSheaveX, cy + SheaveRadius, Z.hatchCable), runX(-HatchSheaveX, HatchSheaveX, cy - SheaveRadius, Z.hatchCable));
        for (const x of [-HatchSheaveX, HatchSheaveX]) {
          header.put(Nylon, at(sheave(SheaveRadius, Z.hatchCable), x, cy));
          header.put(Zinc, bolt(x, cy, Z.hatchCable + 0.006, 0.006), discAt(x, cy, 0.005, -0.068, -0.04));
        }
      }

      // The closer: a sash weight in an open channel at the end of the
      // header, on a cable over a sheave to the leading panel.
      const sheaveY = Hd + 0.12, cz = -0.02, foot = Hd - 0.319 - kind.bumper;
      header.put(HeaderPaint, box(CloserX - 0.03, Hd + 0.08, -0.05, CloserX + 0.055, sheaveY + 0.03, -0.044));
      header.put(Zinc, box(CloserX + 0.002, foot, -0.046, CloserX + 0.046, sheaveY - 0.03, -0.044), box(CloserX + 0.002, foot, -0.046, CloserX + 0.004, sheaveY - 0.03, 0.004),
                 box(CloserX + 0.044, foot, -0.046, CloserX + 0.046, sheaveY - 0.03, 0.004), box(CloserX + 0.002, foot - 0.002, -0.046, CloserX + 0.046, foot, 0.004));
      header.put(Nylon, at(sheave(CloserSheave, cz), CloserX, sheaveY));
      header.put(Zinc, bolt(CloserX, sheaveY, cz + 0.006, 0.006), discAt(CloserX, sheaveY, 0.005, -0.046, cz));
      this.weight = new Part(header);
      this.weight.put(GrayPaint, at(disc(0.0155, 0, 0.2, { bevel: 0.003 }).alongY(), CloserX + CloserSheave, -0.2, cz));
      this.weightCable = new Part(header).put(Zinc, strut(0.0012, cz - 0.0012, cz + 0.0012));
      this.closerCable = new Part(header).put(Zinc, strut(0.0012, cz - 0.0012, cz + 0.0012));

      this.hatch = Array.from({ length: kind.panels }, (_, i) => {
        const way = i === 1 && !kind.side ? -1 : 1, along = (from) => way * from, trailing = i === 1 && slow, back = trailing ? behind : 0;
        const panel = new Part(this.root), door = new Part(panel).at(0, 0, -back);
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
          const x = along(from), part = new Part(door);
          // The leading panel's inner one stands farther out for the GAL, clear
          // of its lock box.
          if (i === 0 && k === 0) this.innerHanger = part;
          part.put(HeaderPaint, hanger(x, Hd - 0.035, HatchRail + WheelRadius + 0.034, 0.0002, 0.0052));
          part.put(Nylon, at(wheel(WheelRadius - 0.004, -0.033, -0.015), x, HatchRail + WheelRadius - 0.004));
          part.put(Zinc, bolt(x, HatchRail + WheelRadius - 0.004, 0.0052, 0.0075), discAt(x, HatchRail + WheelRadius - 0.004, 0.006, -0.0336, 0.004),
                   bolt(x - 0.032, Hd - 0.016, 0.0052, 0.0055), bolt(x + 0.032, Hd - 0.016, 0.0052, 0.0055));
        });
        if (!kind.side) {
          // The clip on the relating cable, up from the panel's top.
          const clipY = i === 0 ? cy + SheaveRadius : cy - SheaveRadius, x = along(0.33);
          door.put(Zinc, box(x - 0.012, Hd - 0.03, 0.0002, x + 0.012, clipY + 0.012, 0.0032), box(x - 0.014, clipY - 0.008, Z.hatchCable - 0.004, x + 0.014, clipY + 0.008, 0.0002),
                   bolt(x, Hd - 0.014, 0.0032, 0.005), bolt(x, clipY, 0.0032, 0.0045));
        }
        return panel;
      });
      const lead = this.hatch[0];
      lead.put(Zinc, box(PW - 0.05, Hd + 0.1, -0.0214, PW - 0.02, Hd + 0.147, -0.0034), box(PW - 0.05, Hd - 0.03, -0.0034, PW - 0.02, Hd + 0.147, 0.0006));
      if (slow) {
        // The cable about the slow panel: clipped to the fast one, and held to
        // the header.
        const z = -0.019, { y, clip, anchor } = Relating, up = y + SheaveRadius, down = y - SheaveRadius;
        putRelating(this.hatch[1], z, -0.0488);
        lead.put(Zinc, box(PW - 0.05, Hd - 0.03, 0.0002, PW + clip + 0.011, up + 0.01, 0.0032), box(PW + clip - 0.011, up - 0.007, z - 0.004, PW + clip + 0.011, up + 0.007, 0.0002));
        header.put(Zinc, box(S + anchor - 0.004, down - 0.007, -0.0345, S + anchor + 0.004, HatchRail - 0.011, -0.0315), box(S + anchor - 0.004, down - 0.007, -0.0315, S + anchor + 0.004, down + 0.007, z + 0.004));
      }

      // The contact of the panel without the interlock, on the header by its
      // hanger.
      if (kind.panels > 1) {
        const x = kind.side ? this.slowAt + 0.2 : -0.17;
        header.put(GrayPaint, box(x - 0.03, Hd + 0.092, -0.068 - behind, x + 0.03, Hd + 0.138, -0.046 - behind));
        header.put(this.lampFor('hatchContact', Red), box(x - 0.02, Hd + 0.1, -0.046 - behind, x + 0.02, Hd + 0.13, -0.038 - behind, 0.003));
      }

      // The hoistway door unlocking device: its escutcheon through the door,
      // and the tab the key turns.
      this.keyAt = { otis: [0.2, Hd - 0.2], gal: [LinkX + 0.06, Hd - 0.2] };
      this.keyhole = new Part(lead).put(Bright, disc(0.014, -0.0345, 0.003, { bore: 0.006, bevel: 0.002 }));
      this.key = new Part(lead);
      this.key.put(Zinc, plate(hull([[0, 0, 0.008], [-0.045, 0, 0.005]]), 0.0036, 0.0062), bolt(0, 0, 0.0062, 0.004));
      this.dropKey = new Part(this.key);
      this.dropKey.put(Bright, discAt(0, 0, 0.0042, -0.12 - behind, 0.004, { segments: 18 }), box(-0.03, -0.0035, -0.128 - behind, 0.03, 0.0035, -0.119 - behind, 0.002));

      this.grit = new Part(this.root).at(S, 0);
      [[-0.006, 0.006, -0.02], [0.004, 0.008, -0.006], [0.0005, 0.007, -0.013], [0.011, 0.004, -0.016], [-0.013, 0.004, -0.008]].forEach(([x, r, z], k) => {
        const turn = 0.7 * k;
        this.grit.put(Stone, at(lathe([[0, -r], [0.75 * r, -0.6 * r], [r, 0.1 * r], [0.6 * r, 0.8 * r], [0, r]], 7, 0.2).turnZ(turn).alongY(), x, 0.8 * r - 0.004, z));
      });
    }

    // The GAL interlock: the release roller assembly on the door's face, the
    // link up the door, the beak at its top, and the lock box on the header
    // with the door lock contact in it, its cover off.
    buildGal() {
      const { RollerY, PickupX, LinkX, BeakPivotX, NoseRight, KeeperFace, LockBox } = this.places;
      const door = this.hatch[0];
      const gal = (this.gal = new Part(door));
      this.galStill = new Part(this.root).at(this.strike, 0);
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
      const b = LockBox, still = this.galStill, mid = (b.left + b.right) / 2, depth = [0.0056, 0.034], back = this.slow ? -0.0355 : -0.068;
      still.put(Zinc, box(b.left, b.bottom, 0.0056, b.right - 0.024, b.top, 0.0072), box(b.left, b.bottom, depth[0], b.right, b.bottom + 0.0018, depth[1]),
                box(b.left, b.top - 0.0018, depth[0], b.right - 0.01, b.top, depth[1]), box(b.left, b.bottom, depth[0], b.left + 0.0018, b.top, depth[1]));
      still.put(Olive, box(mid - 0.03, b.top - 0.02, 0.0072, mid + 0.03, HatchRail + 0.112, 0.0102), box(mid - 0.03, HatchRail + 0.109, back, mid + 0.03, HatchRail + 0.112, 0.0102));
      still.put(Brass, bolt(mid - 0.018, b.top + 0.03, 0.0102, 0.005), bolt(mid + 0.018, b.top + 0.03, 0.0102, 0.005));
      still.put(Zinc, tube([[b.left + 0.02, b.top - 0.002, 0.02], [b.left + 0.02, b.top + 0.03, 0.02], [b.left + 0.012, b.top + 0.06, 0.016], [b.left - 0.02, b.top + 0.09, 0.0],
                            [b.left - 0.07, b.top + 0.1, -0.02], [b.left - 0.11, b.top + 0.1, -0.03], [b.left - 0.13, b.top + 0.1, back + 0.002]], 0.0065, 14),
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
      this.otisStill = new Part(this.root).at(this.strike, 0);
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
      still.put(Olive, box(mid - 0.025, b.top - 0.02, z0 + 0.0016, mid + 0.025, HatchRail + 0.112, z0 + 0.0044), box(mid - 0.025, HatchRail + 0.1092, this.slow ? -0.0355 : -0.068, mid + 0.025, HatchRail + 0.112, z0 + 0.0044));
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

    // The car: its platform and sill, the car door on its track, with its
    // hangers, light curtain and clutch or vane, and the cab behind.
    buildCar() {
      const car = (this.car = new Part(this.root)), { kind, slow, behind, strike: S } = this, PW = kind.width;
      const [c0, c1] = Cab.span(kind).map((x, i) => x + (i ? 0.06 : -0.06)), sill = 0.19 + behind, cut = Cab.FloorEnd;
      const CarRail = (this.carRail = Movfr.rail(kind)), [t0, t1] = Movfr.span(kind).map((x, i) => x + (i ? -0.03 : 0.03));
      const [s0, s1] = kind.side ? [t0, t1] : [-1.15, 1.15];
      car.put(GrayPaint, box(c0, -0.16, 0.06, c1, -0.03, cut, 0.003));
      car.put(Carpet, box(c0, -0.03, sill, c1, 0, cut, 0.003));
      car.put(Aluminum, box(s0, -0.03, 0.05, s1, 0, 0.132), box(s0, -0.03, 0.15 + behind, s1, 0, sill), box(s0, -0.03, 0.13, s1, -0.016, 0.152 + behind));
      if (slow) car.put(Aluminum, box(s0, -0.017, 0.15, s1, 0, 0.132 + behind));
      car.put(Zinc, box(-0.62, -0.62, 0.054, 0.62, -0.16, 0.057));

      // The track, and for a slow panel another behind it, hung from the
      // header's shelf.
      const rail = new Part(car);
      const track = (z) => [box(t0, CarRail - 0.012, z - 0.009, t1, CarRail - 0.0065, z + 0.009, 0.001), box(t0, CarRail - 0.007, z - 0.004, t1, CarRail, z + 0.004, 0.002)];
      rail.put(Zinc, ...track(0.137), box(t0, CarRail - 0.02, 0.118, t1, CarRail - 0.012, 0.142));
      if (slow) rail.put(Zinc, ...track(0.137 + behind), box(t0, CarRail - 0.012, 0.1765, t1, Movfr.shelf(kind) + 0.001, 0.1795));
      rail.put(GrayPaint, box(S + 0.01, Hd + 0.168, 0.118, S + 0.07, Hd + 0.2, 0.121));
      rail.put(this.lampFor('gateSwitch', Red), box(S + 0.02, Hd + 0.172, 0.121, S + 0.06, Hd + 0.194, 0.1275, 0.002));
      // The strike's side of the light curtain, and the strike.
      if (kind.side) {
        car.put(CarStainless, box(S - 0.05, 0, 0.12, S - 0.001, Hd, 0.21 + behind, 0.0015));
        car.put(Insulator, box(S - 0.022, 0.05, 0.105, S - 0.001, 1.95, 0.1195, 0.002));
      }

      this.carDoor = Array.from({ length: kind.panels }, (_, i) => {
        const way = i === 1 && !kind.side ? -1 : 1, along = (from) => way * from, trailing = i === 1 && slow, back = trailing ? behind : 0;
        const panel = new Part(car), door = new Part(panel).at(0, 0, back);
        const [z0, z1] = Z.carDoor;
        door.put(CarStainless, box(along(0.001), 0.008, z0, along(PW), Hd, z1, 0.0015));
        door.put(Rubber, box(along(0), 0.012, z0 + 0.004, along(0.003), Hd - 0.004, z1 - 0.004));
        door.put(CarPaint, box(along(0.01), Hd, z0 + 0.004, along(PW - 0.01), Hd + 0.03, z1 + 0.004));
        for (const x of [0.09, PW - 0.09]) door.put(Nylon, box(along(x - 0.03), -0.012, 0.136, along(x + 0.03), 0.012, 0.146));
        // The light curtain's edge.
        if (!trailing) door.put(Insulator, box(along(0.001), 0.05, z0 - 0.02, along(0.022), 1.95, z0 - 0.0005, 0.002));
        for (const from of [0.06, PW - 0.06]) {
          const x = along(from), y = CarRail + WheelRadius - 0.004;
          door.put(CarPaint, hanger(x, Hd - 0.002, y + 0.036, 0.1612, 0.1662, 0.05, 0.036));
          door.put(Nylon, at(wheel(WheelRadius - 0.004, 0.128, 0.146), x, y));
          door.put(Zinc, bolt(x, y, 0.1662, 0.008), discAt(x, y, 0.006, 0.126, 0.164));
        }
        return panel;
      });
      const door = this.carDoor[0];
      if (slow) {
        const z = 0.192, { y, clip, anchor } = Relating, up = y + SheaveRadius, down = y - SheaveRadius;
        putRelating(this.carDoor[1], z, 0.1612 + behind);
        door.put(CarZinc, box(PW - 0.05, Hd - 0.002, 0.1662, PW + clip + 0.011, up + 0.01, 0.1692), box(PW + clip - 0.011, up - 0.007, 0.1692, PW + clip + 0.011, up + 0.007, z + 0.004));
        rail.put(Zinc, box(S + anchor - 0.004, down - 0.007, 0.1765, S + anchor + 0.004, CarRail - 0.011, 0.1795), box(S + anchor - 0.004, down - 0.007, 0.1795, S + anchor + 0.004, down + 0.007, z + 0.004));
      }

      // The restrictor's latch, on the panel's outer edge.
      const own = new Part(door);
      own.put(this.lampFor('restrictor', Red), box(PW - 0.08, 0.9, 0.108, PW - 0.04, 1.0, 0.1248, 0.004));

      // The light curtain's beams.
      const beams = new Shape();
      for (let k = 0; k < 16; ++k) beams.lines.push(0, 0.1 + k * 0.115, 0.115, 1, 0.1 + k * 0.115, 0.115);
      this.beams = new Part(car).put(Beam, beams);

      this.cab = new Cab(car, kind, 0.21 + behind);
      this.buildClutch(car, door);

      // The Otis vane: one blade, its ends chamfered to lead it in between
      // the rollers, on a foot bolted to the hanger.
      const vane = (this.vane = new Part(door));
      this.only.otis.push(vane, own);
      const front = ClutchAt, back = front - M.VaneThickness, low = OtisRollerY - VaneReach, high = OtisRollerY + VaneReach;
      // On side-opening doors it is cut back above, where the MOVFR's
      // connecting link swings down past it.
      const step = kind.side ? Hd + 0.09 : high, solid = kind.side ? 0.07 : 0.112, foot = kind.side ? step - 0.058 : high - 0.075;
      const lead = (y0, y1, z0, z1) => plate([[back, y0], [front, y0], [front - 0.004, y1], [back + 0.004, y1]], z0, z1, { bevel: 0.0003 });
      vane.put(VanePaint, box(back, low + 0.012, Z.vaneTip, front, high - 0.012, Z.vaneSolid, 0.0003), lead(low + 0.012, low, Z.vaneTip, Z.vaneSolid), lead(high - 0.012, high, Z.vaneTip, Z.vaneSolid));
      vane.put(VaneBack, box(back, low + 0.012, Z.vaneSolid, front, high - 0.012, solid, 0.0003), lead(low + 0.012, low, Z.vaneSolid, 0.112), lead(high - 0.012, high, Z.vaneSolid, solid));
      if (kind.side) vane.put(VaneBack, box(back, low + 0.012, solid, front, step, 0.112, 0.0003));
      vane.put(CarZinc, box(back - 0.03, foot, 0.1105, front + 0.03, Hd + 0.15, 0.1146), box(back - 0.03, Hd + 0.128, 0.1105, front + 0.03, Hd + 0.15, 0.1612));
      vane.put(CarZinc, ...[back - 0.017, front + 0.017].flatMap((x) => [bolt(x, foot + 0.02, 0.1146, 0.0045), bolt(x, foot + (kind.side ? 0.046 : 0.06), 0.1146, 0.0045)]));
    }

    // GAL's LWZ-2 on the right car door panel, about its hub. From the
    // landing back: the vanes, the close vane's frame with the clutch roller,
    // the cam, the base, and behind it the clutch link and the retracting arm.
    buildClutch(car, door) {
      const { HubX, RollerY, LockPivot } = this.places;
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
      const length = this.arm.clutchLink, lever = [bolted * cos(PI - DriveArm.LinkShut), bolted * sin(PI - DriveArm.LinkShut)];
      this.clutchLink.put(Aluminum, plate(hull([[0, 0, 0.017], [length, 0, 0.0125]]), ...Z.clutchLink, { bevel: 0.001 }));
      this.clutchLink.put(Zinc, disc(0.0125, 0.062, 0.0922), plate(hull([[0, 0, 0.0165], [...lever, 0.0078]]), pin + 0.0164, pin + 0.0193), bolt(0, 0, 0.0922, 0.0075),
                          discAt(length, 0, 0.0062, 0.086, 0.1022));
      this.clutchLink.put(Brass, discAt(...lever, 0.0036, pin + 0.0075, pin + 0.0164, { segments: 18 }), discAt(...lever, 0.0072, pin + 0.006, pin + 0.0092, { segments: 6 }), bolt(length, 0, 0.1022, 0.0055));

      this.buildZoneLock(car, door);
    }

    // The zone lock, over the car door: the locking bracket on its guide
    // plate, hung on the locking rod, and on the car's track the locking cam,
    // a nylon roller with a catch beyond it.
    buildZoneLock(car, door) {
      const { LockPivot, CamRollerX } = this.places;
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

      const cam = (this.lockingCam = new Part(car).at(this.strike, 0)), [c0, c1] = Z.lockingCam;
      const x = CamRollerX, near = x + C.TabTrail + C.CatchAt, far = near + C.CatchLength, floor = TabY - 0.0225, ry = TabY + C.CamRaise - C.LockRoller;
      cam.put(StopRed, plate([[x - 0.01, floor], [far, floor], [far, TabY - C.CatchTop], [near, TabY - C.CatchTop], [near, floor + 0.0035], [x - 0.01, floor + 0.0035]], c0, c1),
              plate(hull([[x, ry, 0.0044], [x, floor + 0.004, 0.0035]]), c1 - 0.0012, c1));
      cam.put(CarZinc, box(near + 0.002, floor, c1, far + 0.014, this.carRail - 0.021, c1 + 0.0023));
      cam.put(Zinc, discAt(x, ry, 0.0018, c0 - 0.0008, c1, { segments: 16 }));
      cam.put(Nylon, discAt(x, ry, C.LockRoller, c0, c1 - 0.0014));
      this.only.gal.push(still, bracket, cam);
    }

    // The operator on the car's header: the MOVFR, with the links from its
    // arms to the panels without the clutch; and for the Otis's
    // center-opening doors, the one those came with.
    buildOperator(mechanism) {
      const { kind, arm } = this;
      this.movfr = new Movfr(this.car, kind, mechanism, Control.movfrCams(mechanism));
      this.doorLinks = [];
      const second = mechanism.arms[1];
      if (second) this.doorLinks.push({ arm: second, way: -1, panel: 1, link: Movfr.buildDoorLink(this.carDoor[1], second, -1, this.movfr.parts) });
      if (kind.side) {
        this.doorLinks.push({ arm, way: 1, panel: 0, link: Movfr.buildDoorLink(this.carDoor[0], arm, 1, this.only.otis) });
      } else {
        const otis = new Mechanism();
        otis.fit('otis', 'center');
        this.plain = new LinkOperator(this.car, this.carDoor, otis);
      }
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
      const arm = (this.reach = new Part(this.root));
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
    pose(doors, { walls = true, eye = [0, 1.5, 7], ...shown } = {}) {
      const { LockX, RollerY, LinkX, BeakPivotX, NoseRight, KeeperFace } = this.places;
      const m = doors.mechanism, c = doors.control, { kind, strike: S } = this, PW = kind.width, CloserX = this.closerX;
      const otis = m.equipment === 'otis';
      const xh = m.hatch[0], xc = m.car[0], z = m.z;
      this.walls.visible = walls;
      for (const part of this.only.gal) part.visible = !otis;
      for (const part of this.only.otis) part.visible = otis;
      this.innerHanger.at(otis ? 0 : 0.04, 0);

      // The hoistway door and its closer.
      const other = (x) => (kind.side ? this.slowAt + x : -x);
      this.hatch[0].at(S + xh, 0);
      this.hatch[1]?.at(other(m.hatch[1]), 0);
      const weightTop = Hd - 0.079 - kind.bumper + xh, sheaveY = Hd + 0.12;
      this.weight.at(0, weightTop);
      this.weightCable.stretch([CloserX + CloserSheave, sheaveY, 0], [CloserX + CloserSheave, weightTop]);
      this.closerCable.stretch([S + xh + PW - 0.03, sheaveY + CloserSheave, 0], [CloserX, sheaveY + CloserSheave]);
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

      // The car, its door and its cab.
      this.car.at(0, z);
      this.carDoor[0].at(S + xc, 0);
      this.carDoor[1]?.at(other(m.car[1]), 0);
      if (!otis) this.poseClutch(m);
      const left = kind.side ? S : -m.car[1], gap = S + xc - left;
      this.beams.visible = c.settings.lightCurtain && doors.sim.power && gap > 0.05;
      Beam.ink = m.obstructionIn ? [1, 0.12, 0.08, 0.95] : [1, 0.3, 0.25, 0.3];
      this.beams.local = [gap, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, left, 0, 0, 1];
      this.cab.pose(eye, shown, c);

      // The operator.
      const movfr = m.arms.length > 0;
      this.movfr.visible = movfr;
      if (this.plain) this.plain.visible = !movfr;
      (movfr ? this.movfr : this.plain).pose(m, c, doors.sim.power);
      if (movfr) for (const { arm, way, panel, link } of this.doorLinks) {
        arm.turn(m.psi);
        const dx = arm.pivot[0] - arm.lower * cos(arm.lean) - arm.hubAt - m.car[panel], dy = arm.pivot[1] - arm.lower * sin(arm.lean) + arm.hubDown;
        link.at(way * arm.hubAt, Hd - arm.hubDown, 0, Math.atan2(dy, way * dx));
      }

      // The lamps and contacts.
      const show = (name, on, color, glow = 0.75) => { if (this.lamps[name]) Object.assign(this.lamps[name], { color, glow: on ? glow : 0 }); };
      const contact = (name, made) => show(name, true, made ? Green : Red);
      contact('galLock', m.doorLock);
      contact('otisLock', m.doorLock);
      contact('hatchContact', m.hatchContact);
      contact('gateSwitch', m.gateSwitch);
      show('restrictor', m.restricted, m.restricted ? Red : [0.35, 0.36, 0.38]);
      show('lantern', ['opening', 'open'].includes(c.state), [0.95, 0.9, 0.78], 0.9);
      show('call', false, [0.95, 0.9, 0.78]);

      // The doorway: a hand by the strike, or in the middle; and a gauge
      // braced on the strike, or between the two doors.
      this.hand.visible = m.obstruction === 'hand';
      this.gauge.visible = m.obstruction === 'gauge';
      // Held back in the car until the doors have opened wide enough.
      this.hand.at(kind.side ? S + kind.hand / 2 : 0, 0, m.obstructionIn ? 0 : 0.24);
      this.gauge.at(kind.side ? S + kind.gauge / 2 : 0, z, m.obstructionIn ? 0 : 0.32);
      this.needle.at(...this.dial[0], 0, this.dial[1](doors.sim.needle));
      this.reach.visible = !otis && (m.reaching || m.arm > 0);
      this.reach.at(...this.armAt(m));
      this.pryArrow.visible = m.pry;
      this.pryArrow.at(S + xh + 0.06, 1.45, 0.02);
      this.pushArrow.visible = m.push;
      this.pushArrow.at(S + xc + 0.06, z + 1.25, 0.19);
    }

    // The arm's hand: on the sensing vane, or drawn back at the hoistway
    // door's edge, clear of the vanes going by.
    armAt(m) {
      const { HubX, RollerY } = this.places, vane = HubX + m.car[0] + C.SensingFace + m.clutch.sensingOut, back = M.ArmAt - 0.032;
      return [this.strike + back + (vane - back) * m.arm, RollerY + m.z, -0.045 * (1 - m.arm)];
    }

    // The clutch and its zone lock, as clutch.js has them.
    poseClutch(m) {
      const { LockPivot } = this.places, k = m.clutch, arm = k.arm.turn(m.psi), pin = Z.base - C.PinOut;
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
      this.lockingCam.at(this.strike + k.camOut, 0);

      swung(this.closeVane, C.PinAt, 0, pin, k.swing);
      const [sx, sy] = this.vaneSpringAt, foot = pin + (sx - C.PinAt) * Math.tan(k.swing) + 0.0015;
      this.vaneSpring.local = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, (Z.base - foot) / 0.0231, 0, sx, sy, foot, 1];
      this.cam.at(0, 0, 0, -k.camTurned);

      // The clutch link, to the drive arm's lower end.
      this.clutchLink.at(0, 0, 0, Math.atan2(arm.pivot[1] - arm.lower * sin(arm.lean) + arm.hubDown, arm.pivot[0] - arm.lower * cos(arm.lean) - arm.hubAt - m.car[0]));
    }

    // The parts' names and where each stands: from afar the assemblies,
    // close up their parts, and from the landing what shows there. Hidden is
    // whether the car door, solid, stands before the clutch.
    labels(doors, { close, landing, above, walls, hidden, cab }) {
      const { HubX, RollerY, LockX, PickupX, LinkX, BeakPivotX, KeeperFace, LockBox, LockPivot, CamRollerX } = this.places;
      const m = doors.mechanism, z = m.z, { kind, strike: S, slow, behind } = this, PW = kind.width, xh = S + m.hatch[0], xc = S + m.car[0];
      const out = [];
      const add = (text, x, y, depth, tone) => out.push({ text, at: [x, y, depth], tone });
      const [slowHatch, slowCar] = [m.hatch[1], m.car[1]].map((x) => this.slowAt + x);
      if (landing && walls) {
        const edge = kind.side ? xh : -m.hatch[1];
        if (kind.side ? edge < H - 0.12 : m.hatch[1] < H - 0.12) add(slow ? 'fast panel' : 'hoistway door', kind.side ? edge + 0.1 : max(-H + 0.06, edge - 0.2), 1.2, -0.032);
        if (slow && slowHatch < H - 0.12) add('slow panel', slowHatch + 0.25, 1.4, -0.032 - behind);
        if (m.reaching) add('hand at the zone lock’s sensing vane', this.armAt(m)[0] + 0.02, RollerY + z - 0.01, -0.09);
        add('entrance frame', H + 0.045, 1.5, -0.276 - behind);
        add('hall lantern', 0.1, Hd + 0.27, -0.276 - behind);
        add('call button', this.callAt, 1.05, -0.276 - behind);
        add('landing sill', 0.35, 0, -0.09 - behind);
        return out;
      }
      const fromCar = !landing && !above, k = m.clutch, otis = m.equipment === 'otis', movfr = m.arms.length > 0, arm = this.arm;
      if (!close) {
        (movfr ? this.movfr : this.plain).labels(add, m, { close, fromCar });
        add('closer', this.closerX + CloserSheave, Hd - 0.18 - kind.bumper + m.hatch[0], 0);
        if (slow) {
          add('car door, fast panel', xc + 0.08, 0.62 + z, 0.157, 'car');
          add('car door, slow panel', slowCar + PW - 0.08, 0.5 + z, 0.157 + behind, 'car');
          add('hoistway door', slowHatch + PW - 0.05, 0.32, -behind);
        } else if (kind.side) {
          add('car door', xc + PW - 0.08, 0.62 + z, 0.157, 'car');
          add('hoistway door', xh + PW - 0.05, 0.32, 0);
        } else {
          add('car door', -m.car[1] - PW + 0.08, 0.62 + z, 0.157, 'car');
          add('hoistway door', -m.hatch[1] - PW + 0.05, 0.32, 0);
        }
        if (cab) this.cab.labels(add, z);
      }
      if (otis) {
        const g = M.GripOver - m.grip, roller = [xh + GripPivot[0] + M.GripArm * cos(g), GripPivot[1] + M.GripArm * sin(g)];
        const front = ClutchAt + xc;
        if (!close) {
          add('vane', front - 0.005, z + OtisRollerY - VaneReach + 0.01, 0.04);
          add('6940A rollers and latch', xh + OtisLockX + 0.03, OtisRollerY - 0.02, 0.01);
          add('interlock box', S + InterlockBox.left + 0.01, InterlockBox.top - 0.01, 0.03);
          return out;
        }
        if (movfr) this.movfr.labels(add, m, { close, fromCar });
        add('vane', front - M.VaneThickness / 2, z + OtisRollerY - VaneReach + 0.02, Z.vaneTip);
        add('lock roller', xh + OtisLockX + m.u + 0.007, OtisRollerY - 0.009, Z.roller[1]);
        add('gripping roller', roller[0] - 0.005, roller[1] - 0.011, Z.roller[1]);
        add('gripping lever', xh + GripPivot[0] + 0.022 * cos(g), GripPivot[1] + 0.022 * sin(g) - 0.004, 0.0216);
        add('torsion spring', xh + GripPivot[0] - 0.006, GripPivot[1] - 0.009, 0.026);
        add('stop', xh + this.stopPin[0], this.stopPin[1], 0.0245);
        add('latch', xh + OtisLockX - 0.045, LatchPivotY + 0.002, 0.0186);
        add('latch spring', xh + OtisLockX - 0.022, LatchPivotY + SpringY + 0.004, 0.02);
        add('hook', xh + HookX - 0.008, LatchPivotY + 0.006 - m.hookLift, 0.0186);
        add('keeper', S + OtisKeeperFace + 0.006, KeeperBottomY + 0.022, 0.0205);
        add('retracting plate', S + this.plateRest[0], this.plateRest[1], this.plateRest[2]);
        add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', S + OtisKeeperFace - 0.016, this.otisBlock + 0.01, 0.0205, m.doorLock ? 'made' : 'open');
        if (!m.inZone) add('car out of the unlocking zone', front, z + OtisRollerY + (z > 0 ? -VaneReach : VaneReach), 0.06, 'open');
        return out;
      }
      const hub = HubX + xc, level = z + RollerY, bracket = LockPivot[0] + xc;
      if (m.reaching && !hidden) {
        const [x, y, depth] = this.armAt(m);
        add(m.handOnVane ? 'hand, holding the sensing vane back' : 'hand, keeping the hoistway door open', x + 0.015, y - 0.01, depth - 0.06);
      }
      if (!close) {
        add('interlock', S + LockBox.left + 0.01, LockBox.top - 0.02, 0.03);
        if (hidden) return out;
        add('clutch', hub + C.BaseIn + 0.008, level - 0.13, Z.base);
        add('zone lock', bracket, LockPivot[1] + z, Z.bracket[0]);
        add('release rollers', xh + PickupX + 0.03, RollerY - 0.03, 0.004);
        return out;
      }
      this.movfr.labels(add, m, { close, fromCar });
      if (!hidden) {
        const pin = [hub + C.PinAt, Z.base - C.PinOut], c = cos(k.swing), s = sin(k.swing);
        add('sensing vane', hub + BarX + k.sensingOut, level - 5.3 * In - C.hangDrop(k.hang), Z.galTip);
        add('open vane', hub - 1.9 * In, level - 5.1 * In, 0.034);
        add('close vane', pin[0] + (C.EdgeAcross + 0.012) * c + C.EdgeOut * s, level - 4.3 * In, pin[1] + C.EdgeAcross * s - (C.EdgeOut - 0.01) * c);
        add('clutch roller', pin[0] - C.FollowerBehind * s - 0.008, level + 0.004, pin[1] + C.FollowerBehind * c);
        const cam = PI - 0.45 - k.camTurned;
        add('clutch cam', hub + 0.9 * C.CamRadius * cos(cam), level + 0.9 * C.CamRadius * sin(cam), pin[1] + 0.016);
        const link = k.arm.angle;
        add('clutch link', hub + 0.6 * arm.clutchLink * cos(link), level + 0.6 * arm.clutchLink * sin(link), Z.clutchLink[1]);
        add('retracting arm', hub + LiftPivot[0] - 0.006, level + LiftPivot[1], 0.0945);
        add('coupler', hub + RodX, level + BarPins[0] - 0.02, Z.rod + 0.008);
        add('locking rod', hub + RodX, level + 0.24, Z.rod);
        const b = k.bracket, reach = C.RodArm * 0.4;
        add(k.locked ? 'locking bracket: caught' : 'locking bracket', bracket + reach * cos(b), LockPivot[1] + z - reach * sin(b), Z.bracket[1], k.locked ? 'open' : undefined);
        add('locking cam', S + CamRollerX + k.camOut + 0.032, TabY + z - 0.012, Z.lockingCam[1]);
        add('lock release roller', xh + LockX + m.u, RollerY + 0.01, Z.galRoller[1]);
        add('pickup roller', xh + PickupX + 0.004, RollerY - 0.011, Z.galRoller[1]);
        add('bell crank', xh + LockX - 0.02, RollerY - CrankArm, 0.0155);
        add('link', xh + LinkX, Hd - 0.17, 0.019);
      }
      add('beak', xh + BeakPivotX - 0.012, BeakY + 0.004, 0.0162);
      add('beak pivot', xh + BeakPivotX, BeakY, 0.022);
      add('lock box', S + LockBox.left + 0.004, LockBox.top - 0.004, 0.034);
      add('keeper', S + KeeperFace + M.HookRamp, KeeperTopY - M.HookDepth - 0.004, 0.0205);
      add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', S + KeeperFace - 0.012, LockBox.bottom + 0.004, 0.0185, m.doorLock ? 'made' : 'open');
      if (!m.inZone) add('car out of the unlocking zone', hub + C.CloseFace, level + (z > 0 ? -C.VaneHalf : C.VaneHalf), 0.06, 'open');
      return out;
    }

    // Where to look for the interlock fitted, to start there from the address
    // bar: a point and how far off.
    interlockView(equipment) {
      return equipment === 'otis' ? [[this.strike + 0.07, Hd + 0.065, 0.02], 0.62] : [[this.strike + 0.24, this.places.RollerY + 0.21, 0.06], 1.45];
    }

    static CarDoorFace = Z.carDoor[0];
    static Places = { Hd, R };
  };
})();
