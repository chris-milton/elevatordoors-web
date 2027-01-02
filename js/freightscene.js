'use strict';

// The freight entrance in three dimensions, posed from freight.js.
//
// x = 0 is the middle of the opening, y = 0 the landing's floor, and z = 0 the
// hoistway's face of its wall, with the car toward +z. The platform's edge is
// 5 in. from there. The landing door runs in between, and outside the platform,
// on either side of it, what works the doors: the operators and their chains
// against the wall, and, on the car, the retiring cam to the right and the
// gate's counterweight to the left. What is there has to pass what is on the
// wall when the car runs, so nothing on the wall comes out past `Z.wall`, and
// nothing on the car nearer than `Z.car`, but the interlock's roller and the cam.
const FreightScene = (() => {
  const F = Freight, In = 0.0254, { BiParting, RetiringCam } = F;
  const { box, disc, discAt, lathe, circle, rect, roundRect, hull, plate, tube, bolt, Shape } = Shapes;
  const { Paint, Lit, lamp, at } = Look;
  const { Zinc, Bright, Stainless, GrayPaint, Rubber, Brass, Casting, BlackSteel, Insulator, ChainSteel, MotorPaint, Galvanized, WhitePlastic, Block, Plaster, Tag, StopRed, Wood, DialFace, DialInk, Nylon, GrayCast } = Paint;
  const { cos, sin, asin, acos, PI, min, max, abs, hypot, round, sign } = Math;
  const clamp = (v, lo, hi) => min(max(v, lo), hi);

  const DoorGray = { color: [0.1, 0.115, 0.097], rough: 0.5, pattern: 4 };
  const GateGray = { color: [0.13, 0.145, 0.125], rough: 0.5, pattern: 4 };
  const Mesh = { color: [0.3, 0.31, 0.31], metal: 0.6, rough: 0.5, pattern: 9 };
  const RailSteel = { color: [0.3, 0.31, 0.32], metal: 0.8, rough: 0.5, pattern: 4 };
  const SillSteel = { color: [0.36, 0.355, 0.35], metal: 0.9, rough: 0.42, pattern: 4 };
  const BarPaint = { color: [0.1, 0.106, 0.115], rough: 0.5, pattern: 4 };
  const Glass = { color: [0.5, 0.62, 0.58], clear: 0.2 };
  const Concrete = { color: [0.27, 0.262, 0.25], rough: 0.88, pattern: 4 };
  const Plated = { color: [0.6, 0.47, 0.2], metal: 1, rough: 0.38 };  // zinc, dipped yellow
  const Carton = { color: [0.4, 0.26, 0.135], rough: 0.85, pattern: 4 };

  const H = F.Half, Hd = F.Height, Hm = Hd / 2, Top = Hd + F.Lap, T = F.Travel;

  // ---- Where things stand, across and up. ----

  // The sections' half width, the guide rails, and the operators' sheaves, whose
  // chains come down inside and outside of the interlock.
  const Wide = H + 1 * In, Rail = [1.262, 1.324], SheaveR = 0.0826, InnerX = 1.345, SheaveX = InnerX + SheaveR, OuterX = SheaveX + SheaveR, SheaveY = 2.68;
  // The lower section's hanger bar, the top of the hook on it, and the
  // interlock, whose arm is pivoted below the hook and has its roller above.
  const Bar = [Hm - 0.165, Hm - 0.085], HookY = Hm - 0.075, LockX = 1.43;
  const PivotY = HookY - 0.1425, RollerArm = 0.25, RollerY = PivotY + RollerArm, RollerR = 0.03;
  // The upper section's latches, where the chains are held, and the lower one's
  // rods.
  const LatchY = Hm + 0.09, RodTop = Hm + 0.8;
  const GuideTop = Top + T + 0.14, GuideFoot = -T - 0.2;
  // The gate, its rails' tops and its sheaves over them.
  const GateFoot = 0.25 * In, GateSheaveR = 0.07, GateX = 1.235, GateSheaveY = F.GateHeight + F.GateTravel + 0.13, GateTop = GateSheaveY + 0.15;
  const Weight = { x: -GateX - 2 * GateSheaveR, high: 1.4, top: 4.2 };

  // ---- How deep they stand. ----

  const Platform = 5 * In;
  const Z = {
    sheet: [0.01, 0.0127], frame: 0.0727, sill: [0.004, 0.108], rail: [0.012, 0.066], latch: [0.0675, 0.0735], bar: [0.0745, 0.0855], chain: 0.088,
    wall: 0.11, car: Platform, pivot: 0.036, roller: 0.105, gate: [0.168, 0.206], gateChain: [0.18, 0.196],
  };
  // The cam's face with the cam dropped: where it has the roller all the way in.
  const CamFace = Z.roller + RollerR - BiParting.Throw, CamPin = CamFace + 0.018, CamBack = CamPin + RetiringCam.Link * cos(RetiringCam.Dropped);
  const CamCrank = { y: 2.72, z: 0.262 };

  // ---- Shapes seen from the side: an outline up and deep, cut so thick across. ----

  const sidePlate = (outline, x0, x1, options) => plate(outline, x0, x1, options).alongX();
  const sideDisc = (y, z, r, x0, x1, options) => disc(r, x0, x1, options).alongX().move(0, y, z);
  const sideHull = (circles, x0, x1, options) => sidePlate(hull(circles), x0, x1, options);
  // Swung about a pin across: a positive turn takes its top toward the car.
  const tilt = (part, x, y, z, turn) => { const c = cos(turn), s = sin(turn); part.local = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, x, y, z, 1]; };
  // A shape a meter high, stretched from one point to another, both up and deep.
  const span = (part, x, [y0, z0], [y1, z1]) => {
    const dy = y1 - y0, dz = z1 - z0, l = hypot(dy, dz) || 1e-9;
    part.local = [1, 0, 0, 0, 0, dy, dz, 0, 0, -dz / l, dy / l, 0, x, y0, z0, 1];
  };
  // The same on the other side of the entrance.
  const both = (make) => [-1, 1].map(make);
  const across = (way, x0, y0, z0, x1, y1, z1, bevel) => box(way * x0, y0, z0, way * x1, y1, z1, bevel);

  // ---- Roller chain. ----

  const Pitch = 0.01905, Unit = 2 * Pitch;
  // One link, a pitch up from the origin, and the next.
  const link = (k) => {
    const s = new Shape(), z = k % 2 ? 0.0066 : 0.0047, y = k * Pitch;
    const side = hull([[0, y, 0.0062], [0, y + Pitch, 0.0062]], 10);
    return s.add(plate(side, -z - 0.0016, -z, { bevel: 0 }), plate(side, z, z + 0.0016, { bevel: 0 }), at(lathe([[0.0052, -0.0046], [0.0052, 0.0046]], 8), 0, y));
  };
  const strips = [64, 32, 16, 8, 4, 2, 1].map((units) => [units, new Shape().add(...Array.from({ length: 2 * units }, (_, k) => link(k)))]);
  // A run of it straight up from whatever it is made fast to, as far as a sheave.
  class Run {
    constructor(parent, x, z) {
      this.parts = strips.map(([units, shape]) => {
        const part = new Part(parent);
        part.shapes.set(ChainSteel, shape);
        return [units, part];
      });
      Object.assign(this, { x, z });
    }
    set(from, to) {
      let left = clamp(round((to - from) / Unit), 0, 127), y = from;
      for (const [units, part] of this.parts) {
        part.visible = left >= units;
        if (!part.visible) continue;
        part.at(this.x, y, this.z);
        left -= units;
        y += units * Unit;
      }
    }
  }
  // Round the top of a sheave, a little way on past either side.
  const wrap = (r, z) => {
    const s = new Shape(), count = 2 * Math.ceil((PI * r) / Unit) + 2;
    for (let k = -1; k < count; ++k) s.add(link(abs(k % 2)).move(r, k % 2 ? -Pitch : 0).move(0, -Pitch / 2).turnZ(((k + 0.5) * Pitch) / r));
    return s.move(0, 0, z);
  };
  // The sheave itself, grooved for it.
  const sheave = (r, z) => {
    const spokes = Array.from({ length: 5 }, (_, k) => circle(0.58 * r * cos((2 * PI * k) / 5), 0.58 * r * sin((2 * PI * k) / 5), 0.19 * r));
    return new Shape().add(plate(circle(0, 0, r - 0.006, 48), z - 0.003, z + 0.003, { holes: spokes }),
                           lathe([[r - 0.012, z - 0.009], [r + 0.006, z - 0.009], [r + 0.006, z - 0.0085], [r - 0.006, z - 0.004], [r - 0.006, z + 0.004], [r + 0.006, z + 0.0085], [r + 0.006, z + 0.009], [r - 0.012, z + 0.009], [r - 0.012, z - 0.009]], 48),
                           disc(0.016, z - 0.011, z + 0.011));
  };

  return class FreightScene {
    // In a building with other floors over and under it: how far its piece of the
    // wall goes, and its rails; whether it has the door's own buttons on the wall;
    // and whether the cab has its own panel.
    constructor({ wall = [-1.55, 4.72], rails = [GuideFoot, GuideTop], station = true, panel = true } = {}) {
      Object.assign(this, { root: new Part(), lamps: {}, wallFrom: wall, railsFrom: rails, station, panel });
      this.buildLanding();
      this.buildSections();
      this.buildOperators();
      this.buildInterlock();
      this.buildCar();
      this.buildGate();
      this.buildCam();
      this.buildDoorway();
      this.frame = { middle: [0, 1.5], wide: 2.3, high: 3.55, tall: [-1.3, 4.7], deep: [-1.5, 3.2] };
    }

    // How much there is to light: the renderer's room for it.
    static Room = { middle: [0, 1.5, 0.9], radius: 4.3, deep: 9, whole: 4, beyond: 14 };
    static CarDoorFace = Z.gate[0];
    // How wide its piece of the hoistway's wall is, and how far its rails go.
    static Wall = [-1.98, 1.98];
    static Rails = [GuideFoot, GuideTop];
    static Paint = { DoorGray, GateGray, SillSteel };
    // Nearer than this its parts are named, and not only its assemblies.
    static Near = 3.2;
    static Places = { Platform, Z, Wide, SheaveY, InnerX, OuterX, LockX, RollerY, RollerR, CamFace, GateFoot, GateTop, Bar, HookY, Weight };

    lampFor(name, color) { return (this.lamps[name] = lamp(color)); }

    // The hoistway's wall, with its steel frame round the opening, the landing's
    // floor, and what is on the wall there.
    buildLanding() {
      const walls = (this.walls = new Part(this.root)), [, x] = FreightScene.Wall, [y0, y1] = this.wallFrom, [foot, head] = this.railsFrom;
      const w = H + 0.05, over = Hd + 0.05;
      walls.put(Block, plate(rect(-x, y0, x, y1), -0.25, 0, { holes: [rect(-w, -0.2, w, over)], bevel: 0.002 }));
      walls.put(Plaster, plate([[-x, 0], [-w, 0], [-w, over], [w, over], [w, 0], [x, 0], [x, y1], [-x, y1]], -0.262, -0.25));
      walls.put(DoorGray, box(-w, 0, -0.27, -H, over, 0.008), box(H, 0, -0.27, w, over, 0.008), box(-H, Hd, -0.27, H, over, 0.008),
                box(-H - 0.1, 0, -0.276, -H, Hd + 0.1, -0.262), box(H, 0, -0.276, H + 0.1, Hd + 0.1, -0.262), box(-H, Hd, -0.276, H, Hd + 0.1, -0.262));
      // Its flanges on the hoistway's side, that the guide rails are bolted to.
      for (const way of [-1, 1]) walls.put(GrayPaint, across(way, H + 0.03, foot, 0, H + 0.125, head, 0.0095));

      // What it is, over it, and any buttons beside it.
      walls.put(BlackSteel, box(-0.62, Hd + 0.17, -0.27, 0.62, Hd + 0.33, -0.262));
      const back = (shape) => { const f = ([a, b, c]) => [-a, b, -c]; return shape.map(f, f); };
      walls.put(WhitePlastic, back(Lettering.words('FREIGHT ELEVATOR', 0, Hd + 0.25, 0.085, 0.2712)));
      if (this.station) this.buildStation(walls, back);
      // The key box of the emergency unlocking device, level with the interlock,
      // its chain going through the wall to the arm.
      const ky = 1.5;
      walls.put(DoorGray, box(LockX - 0.07, ky - 0.1, -0.3, LockX + 0.07, ky + 0.1, -0.262, 0.002));
      this.keyDoor = new Part(walls).put(DoorGray, box(-0.14, -0.1, -0.006, 0, 0.1, 0, 0.001)).put(Brass, discAt(-0.12, 0, 0.011, -0.01, -0.006));
      this.keyChain = new Part(walls).put(Brass, box(-0.002, 0, -0.002, 0.002, 1, 0.002, 0.0002));
      this.keyHole = [ky - 0.03, -0.02];
      walls.put(Insulator, discAt(LockX, ky - 0.03, 0.011, 0, 0.003, { bore: 0.005 }));

      // The landing door's controller, a box on the hoistway wall, and its pipes
      // to the motors and the interlock.
      const bx = 1.77;
      walls.put(Galvanized, box(bx - 0.15, 2.3, 0.0005, bx + 0.15, 2.78, 0.1, 0.003));
      walls.put(GrayPaint, box(bx - 0.143, 2.307, 0.1, bx + 0.143, 2.773, 0.1035, 0.001));
      walls.put(BlackSteel, discAt(bx - 0.115, 2.54, 0.011, 0.1035, 0.109));
      const pipe = (...path) => walls.put(Galvanized, tube(path, 0.011, 10));
      pipe([bx - 0.05, 2.78, 0.03], [bx - 0.05, 3.03, 0.03], [-SheaveX, 3.03, 0.03], [-SheaveX, SheaveY + 0.13, 0.03]);
      pipe([bx - 0.15, 2.6, 0.03], [SheaveX + 0.06, 2.6, 0.03]);
      pipe([bx - 0.1, 2.3, 0.03], [bx - 0.1, 1.42, 0.03], [LockX + 0.045, 1.42, 0.03]);

      const floor = new Part(this.root);
      floor.put(Concrete, box(-x, -0.2, -1.9, x, 0, -0.1, 0.002));
      floor.put(SillSteel, box(-H - 0.04, -0.1, -0.1, H + 0.04, 0, 0, 0.002));
    }

    // The door's own buttons beside it.
    buildStation(walls, back) {
      const cx = -(H + 0.32), face = -0.268;
      walls.put(Stainless, box(cx - 0.065, 0.98, face, cx + 0.065, 1.36, -0.262, 0.001));
      const station = [['OPEN', 1.3, 'hallOpen', [0.2, 0.9, 0.4]], ['CLOSE', 1.2, 'hallClose', [0.95, 0.9, 0.78]], ['STOP', 1.08]];
      for (const [text, y, name, color] of station) {
        walls.put(Bright, discAt(cx, y, 0.021, face - 0.003, face, { bore: 0.0155 }));
        walls.put(name ? this.lampFor(name, color) : StopRed, name ? discAt(cx, y, 0.015, face - 0.005, face) : discAt(cx, y, 0.026, face - 0.024, face - 0.012, { bevel: 0.004 }));
        if (!name) walls.put(StopRed, discAt(cx, y, 0.013, face - 0.014, face));
        walls.put(DialInk, back(Lettering.words(text, -cx, y - 0.043, 0.014, -face + 0.0003)));
      }
    }

    // Which floor it is, on a plate on either jamb.
    nameFloor(text, main = false) { this.jambs = JambPlate.put(this.walls, text, { half: H, z: -0.158, main }); }

    // The two sections in their rails.
    buildSections() {
      const guides = new Part(this.root), [r0, r1] = Rail, [z0, z1] = Z.rail, [foot, head] = this.railsFrom;
      for (const way of [-1, 1]) {
        guides.put(RailSteel, across(way, r1 - 0.005, foot, z0, r1, head, z1, 0.0008), across(way, r0, foot, z0, r1, head, z0 + 0.004, 0.0008), across(way, r0, foot, z1 - 0.004, r1, head, z1, 0.0008));
        for (let y = foot + 0.15; y < head; y += 0.62) guides.put(Zinc, at(bolt(0, 0, 0, 0.009), way * 1.337, y, 0.0095));
        // What the lower section's bar comes down on, adjusted by a bolt.
        const y = Bar[0] - T;
        guides.put(GrayPaint, across(way, r1, y - 0.1, 0.03, r1 + 0.008, y - 0.02, 0.098), across(way, r1, y - 0.045, 0.06, r1 + 0.055, y - 0.035, 0.098));
        guides.put(Zinc, disc(0.008, 0, 0.1, { segments: 16 }).alongY().move(way * (r1 + 0.032), y - 0.1, 0.08), at(disc(0.0125, -0.008, 0, { segments: 6 }).alongY(), way * (r1 + 0.032), y, 0.08));
      }

      const [s0, s1] = Z.sheet, frame = (part, y0, y1) => {
        const f = Z.frame;
        for (const way of [-1, 1]) part.put(DoorGray, across(way, Wide - 0.005, y0, s1, Wide, y1, f, 0.0008), across(way, Wide - 0.045, y0, f - 0.005, Wide, y1, f, 0.0008));
        for (const [a, b] of [[y0, y0 + 0.005], [y1 - 0.005, y1]]) part.put(DoorGray, box(-Wide, a, s1, Wide, b, f, 0.0008));
        for (const [a, b] of [[y0, y0 + 0.045], [y1 - 0.045, y1]]) part.put(DoorGray, box(-Wide, a, f - 0.005, Wide, b, f, 0.0008));
        // The stiffeners, every two feet.
        for (const x of [-24 * In, 0, 24 * In]) part.put(DoorGray, box(x - 0.003, y0 + 0.004, s1, x + 0.003, y1 - 0.004, f - 0.006, 0.0008), box(x - 0.003, y0 + 0.004, f - 0.011, x + 0.04, y1 - 0.004, f - 0.006, 0.0008));
        // Its shoes, in the rails.
        for (const way of [-1, 1]) for (const y of [y0 + 0.16, y1 - 0.2]) {
          part.put(Casting, across(way, Wide, y - 0.05, 0.02, r0 + 0.046, y + 0.05, 0.058, 0.003));
          part.put(Zinc, across(way, Wide - 0.05, y - 0.045, f, Wide + 0.004, y + 0.045, f + 0.005, 0.001), at(bolt(0, 0, 0, 0.007), way * (Wide - 0.025), y + 0.025, f + 0.005), at(bolt(0, 0, 0, 0.007), way * (Wide - 0.025), y - 0.025, f + 0.005));
        }
      };

      // The upper one: its sheet with the wire-glass window, and the rubber along
      // its foot.
      const upper = (this.upper = new Part(this.root)), pane = [0.72, 1.46, 0.84, 1.78];
      upper.put(DoorGray, plate(rect(-Wide, Hm + 0.012, Wide, Top), s0, s1, { holes: [rect(...pane)] }));
      frame(upper, Hm + 0.02, Top);
      const [p0, q0, p1, q1] = pane;
      for (const z of [s0 - 0.004, s1]) upper.put(DoorGray, plate(rect(p0 - 0.03, q0 - 0.03, p1 + 0.03, q1 + 0.03), z, z + 0.004, { holes: [rect(p0 + 0.004, q0 + 0.004, p1 - 0.004, q1 - 0.004)] }));
      upper.put(Glass, box(p0, q0, 0.0095, p1, q1, 0.0135));
      const wires = new Part(upper);
      wires.airy = true;
      for (let x = p0 + 0.0225; x < p1; x += 0.025) wires.put(BlackSteel, box(x - 0.0003, q0, 0.0112, x + 0.0003, q1, 0.0118, 0));
      for (let y = q0 + 0.0225; y < q1; y += 0.025) wires.put(BlackSteel, box(p0, y - 0.0003, 0.0112, p1, y + 0.0003, 0.0118, 0));
      upper.put(Rubber, sidePlate([[Hm + 0.022, 0.012], [Hm + 0.006, 0.014], [Hm - 0.001, 0.026], [Hm - 0.003, 0.04], [Hm - 0.001, 0.054], [Hm + 0.006, 0.066], [Hm + 0.022, 0.07]], -Wide + 0.008, Wide - 0.008));
      // The latches at its corners, which the chains pull it up by.
      const [l0, l1] = Z.latch;
      for (const way of [-1, 1]) upper.put(Zinc, across(way, Wide - 0.06, Hm + 0.03, Z.frame, Wide + 0.075, Hm + 0.13, Z.frame + 0.005, 0.001), at(bolt(0, 0, 0, 0.007), way * (Wide - 0.03), Hm + 0.1, Z.frame + 0.005), at(bolt(0, 0, 0, 0.007), way * (Wide - 0.03), Hm + 0.055, Z.frame + 0.005));
      this.latches = both((way) => {
        const part = new Part(upper), s = (x, y) => [way * x, y];
        part.put(Plated, plate([s(-0.018, 0.02), s(0.055, 0.045), s(0.062, 0.015), s(0.02, -0.02), s(0.014, -0.122), s(-0.022, -0.13), s(-0.022, -0.115), s(-0.004, -0.108), s(-0.016, -0.02)], 0.0005, 0.0065));
        part.put(Zinc, discAt(0, 0, 0.011, 0, 0.011), discAt(way * 0.053, 0.03, 0.0065, 0, 0.014));
        return part;
      });
      this.latchAt = [1.292, Hm + 0.06, Z.frame + 0.006];

      // The lower one, its trucking sill and the bar across it.
      const lower = (this.lower = new Part(this.root));
      lower.put(DoorGray, box(-Wide, -F.Lap, s0, Wide, Hm - 0.02, s1, 0.0006));
      frame(lower, -F.Lap, Hm - 0.02);
      const [a, b] = Z.sill, top = Hm - 0.003;
      lower.put(SillSteel, sidePlate([[top, a], [top, b], [top - 0.014, b], [top - 0.072, Z.frame + 0.001], [top - 0.072, Z.frame - 0.004], [top - 0.0127, b - 0.02], [top - 0.0127, 0.01], [top - 0.05, 0.01], [top - 0.05, a]], -Wide, Wide, { bevel: 0.0008 }));
      // Its bar, out past the rails, on brackets from the frame; the pins the
      // latches hook; and at its ends the shelves the chain rods stand in.
      const [b0, b1] = Bar, [y0, y1] = Z.bar;
      lower.put(BarPaint, box(-OuterX - 0.022, b0, y0, OuterX + 0.022, b1, y1, 0.0015));
      for (const way of [-1, 1]) {
        lower.put(BarPaint, across(way, OuterX - 0.022, b0 + 0.03, y1, OuterX + 0.022, b0 + 0.04, y1 + 0.02, 0.001));
        lower.put(Zinc, discAt(way * (1.292 - 0.01), b1 + 0.008, 0.008, y0 - 0.001, y1 + 0.004), across(way, 1.27, b1 - 0.01, y0, 1.294, b1 + 0.014, y0 + 0.005));
        lower.put(Zinc, box(way * OuterX - 0.005, b0 + 0.005, Z.chain + 0.004 - 0.005, way * OuterX + 0.005, RodTop, Z.chain + 0.005, 0.001));
        for (const y of [b0 + 0.024, b0 + 0.046]) lower.put(Zinc, at(disc(0.0105, -0.005, 0.005, { segments: 6 }).alongY(), way * OuterX, y, Z.chain + 0.004));
        for (const x of [0.4, 0.95]) lower.put(Zinc, at(bolt(0, 0, 0, 0.008), way * x, b0 + 0.02, y1), at(bolt(0, 0, 0, 0.008), way * x, b1 - 0.02, y1));
      }
      // The ratchet hook on the bar's top edge, turned in over the interlock.
      lower.put(Plated, sidePlate([[b1 - 0.05, y1], [b1 - 0.05, y1 + 0.008], [HookY + 0.014, y1 + 0.008], [HookY + 0.014, 0.066], [HookY, 0.056], [HookY, y1]], LockX - 0.012, LockX + 0.012));
      lower.put(Zinc, at(bolt(0, 0, 0, 0.006), LockX, b1 - 0.028, y1 + 0.008));
    }

    // An operator on either rail: a motor against the wall, geared down inside to
    // the sheave, and the chain over that.
    buildOperators() {
      this.operators = both((way) => {
        const body = new Part(this.root).at(way * SheaveX, SheaveY);
        body.put(GrayPaint, box(-way * (SheaveX - Rail[1] + 0.02), -0.11, 0.0665, way * 0.03, 0.11, 0.0715, 0.001));
        for (const y of [-0.09, 0.09]) body.put(Zinc, at(bolt(0, 0, 0, 0.009), -way * (SheaveX - Rail[1] - 0.012), y, 0.0715));
        body.put(MotorPaint, disc(0.094, 0.011, 0.058, { bevel: 0.006, segments: 48 }), box(-0.045, 0.085, 0.014, 0.045, 0.135, 0.056, 0.002));
        for (let k = 0; k < 18; ++k) body.put(MotorPaint, box(0.092, -0.002, 0.016, 0.099, 0.002, 0.053, 0).turnZ((2 * PI * k) / 18 + 0.17));
        body.put(Casting, disc(0.05, 0.056, 0.0675), disc(0.012, 0.066, 0.1));
        const wheel = new Part(body).put(Casting, sheave(SheaveR, Z.chain)).put(Zinc, bolt(0, 0, Z.chain + 0.011, 0.009));
        const over = new Part(body).put(ChainSteel, wrap(SheaveR, Z.chain));
        const inner = new Run(this.root, way * InnerX, Z.chain), outer = new Run(this.root, way * OuterX, Z.chain);
        return { way, wheel, over, inner, outer };
      });
      // The encoder's little wheel, under the left operator, against the chain's
      // outer side, where neither section comes by.
      const ex = -OuterX + 0.0265, ey = SheaveY - 0.2, holder = new Part(this.root);
      holder.put(GrayPaint, box(ex - 0.02, ey - 0.03, 0.0665, ex + 0.03, SheaveY - 0.1, 0.0715, 0.001));
      holder.put(Insulator, discAt(ex, ey, 0.0185, 0.0715, 0.08));
      this.encoder = new Part(this.root).put(Nylon, disc(0.0205, 0.081, 0.095, { segments: 24 })).put(DialInk, box(0.004, -0.0015, 0.095, 0.018, 0.0015, 0.0956, 0.0002));
      this.encoderAt = [ex, ey];
    }

    // The interlock, on the right rail. Seen edge-on its arm stands on a pivot
    // below, with the ratchet's teeth toward the car, under the hook, and the
    // roller above. At the top its contact; below, the one the bar itself makes.
    buildInterlock() {
      const still = new Part(this.root), x0 = LockX - 0.042, x1 = LockX + 0.042;
      still.put(Galvanized, box(x0, PivotY - 0.16, 0.0095, x1, RollerY + 0.24, 0.0135));
      still.put(Galvanized, box(x0, PivotY - 0.16, 0.0095, x0 + 0.003, RollerY + 0.06, 0.05), box(LockX - 0.02, PivotY - 0.018, 0.0135, LockX - 0.0165, PivotY + 0.018, 0.05), box(LockX + 0.0165, PivotY - 0.018, 0.0135, LockX + 0.02, PivotY + 0.018, 0.05));
      still.put(Bright, sideDisc(PivotY, Z.pivot, 0.005, LockX - 0.023, LockX + 0.023));
      // The lock contact's box over the arm's head, open on the side.
      const box0 = RollerY + 0.06, box1 = RollerY + 0.22;
      still.put(DoorGray, box(x0, box0, 0.0135, x1, box1, 0.02), box(x0, box1 - 0.003, 0.0135, x1, box1, 0.087), box(x0, box0, 0.0135, x0 + 0.003, box1, 0.087), box(x0, box0, 0.084, x1, box1, 0.087));
      // Its fixed contacts, in front of the arm's head, on springs: they follow
      // the bridge back as the arm is pushed, until they are out as far as they go.
      const head = (this.bridgeAt = 0.343);
      still.put(Insulator, box(LockX - 0.022, PivotY + head - 0.014, 0.0715, LockX + 0.022, PivotY + head + 0.014, 0.084));
      this.fingers = new Part(this.root);
      for (const x of [-0.01, 0.01]) {
        this.fingers.put(this.lamps.doorLock || this.lampFor('doorLock', Lit.Green), box(LockX + x - 0.004, PivotY + head - 0.0065, 0.066, LockX + x + 0.004, PivotY + head + 0.0065, 0.0695, 0.0004));
        this.fingers.put(Brass, disc(0.0022, 0.0695, 0.0845, { segments: 10 }).move(LockX + x, PivotY + head, 0));
      }

      const arm = (this.arm = new Part(this.root)), half = 0.006;
      const u = (y, z) => [y, z - Z.pivot];
      // The arm, from its pivot up past the ratchet to the contact's box. Its head
      // leans toward the car, and with it thrown stays clear of the plate behind.
      arm.put(GrayCast, sidePlate([[-0.016, -0.011], [0.016, -0.011], [0.19, 0.002], [0.36, 0.017], [0.36, 0.027], [0.2, 0.014], [0.08, 0.01], [0.016, 0.012], [-0.016, 0.011]], LockX - half, LockX + half));
      arm.put(GrayCast, sideDisc(0, 0, 0.0145, LockX - 0.013, LockX + 0.013));
      // Its teeth: flat on top, sloped away below. The lower are nearer the pivot
      // and swing less, so their tips lean, to stand in one line, clear of the
      // hook, with the arm thrown.
      const teeth = BiParting.Teeth.map((t) => 0.1425 - t), tip = (y) => u(0, 0.0528)[1] + y * (BiParting.Throw / RollerArm), root = tip(teeth[3]) - 0.0095, drop = teeth[0] - teeth[1];
      arm.put(Bright, sidePlate([...teeth.flatMap((y) => [[y, root], [y, tip(y)], [y - 0.0035, tip(y - 0.0035)]]), [teeth[3] - drop, root], [teeth[3] - drop, 0.006], [teeth[0] + 0.004, 0.006], [teeth[0] + 0.004, root]], LockX - 0.0105, LockX + 0.0105, { bevel: 0.0003 }));
      for (const y of [teeth[0] - 0.01, teeth[3] - 0.006]) arm.put(Zinc, sideDisc(y, root - 0.008, 0.0045, LockX - 0.014, LockX + 0.014, { segments: 6 }));
      // The roller, on an arm of its own that is set by a toothed joint.
      const hub = [0.19, 0.011], out = Z.roller - Z.pivot, up = Math.sqrt(RollerArm * RollerArm - out * out);
      arm.put(Zinc, sideHull([[...hub, 0.015], [up, out, 0.013]], LockX + 0.007, LockX + 0.013), sideDisc(...hub, 0.0145, LockX + 0.013, LockX + 0.019, { segments: 20 }), sideDisc(...hub, 0.006, LockX - 0.01, LockX + 0.026, { segments: 6 }));
      arm.put(Zinc, sideDisc(up, out, 0.0065, LockX - 0.016, LockX + 0.02));
      arm.put(Rubber, sideDisc(up, out, RollerR, LockX - 0.014, LockX + 0.005, { bore: 0.012, bevel: 0.002 }));
      arm.put(Brass, sideDisc(up, out, 0.0125, LockX - 0.0145, LockX + 0.0055));
      // The bridge that makes the contact as the arm comes home.
      arm.put(Brass, box(LockX - 0.016, head - 0.006, 0.0255, LockX + 0.016, head + 0.006, 0.03));
      // The eye the unlocking chain is hooked to, and the spring that pushes the
      // arm home, from the plate.
      arm.put(Zinc, sideDisc(0.3, 0.0165, 0.0032, LockX - 0.009, LockX + 0.027));
      this.armSpring = new Part(this.root).put(Bright, Shapes.coil(0.0068, 0.0009, 0.018, 4).map(([a, b, c]) => [a, c / 0.018, -b]));

      // The door's own contact, which the bar leans on with the door shut, and
      // the plug rod that keeps it open once the door has gone down.
      const c0 = Hm - 0.3;
      still.put(DoorGray, box(x0 - 0.001, c0, 0.0135, x0 + 0.032, c0 + 0.085, 0.045, 0.002));
      still.put(this.lampFor('doorClosed', Lit.Green), box(x0 + 0.008, c0 + 0.055, 0.045, x0 + 0.024, c0 + 0.07, 0.0475, 0.0005));
      this.closeArm = new Part(this.root).put(Plated, sidePlate([[-0.008, -0.006], [0.07, -0.002], [0.088, 0.016], [0.1, 0.018], [0.1, 0.008], [0.086, -0.008], [0, -0.012]], x0 + 0.01, x0 + 0.018)).put(Zinc, sideDisc(0, -0.003, 0.0055, x0 + 0.007, x0 + 0.021));
      this.closeArmAt = [Hm - 0.235, 0.0505];
    }

    // The car's platform and what stands on it: the cab and the gate's rails.
    buildCar() {
      this.car = new Part(this.root);
      this.cab = new FreightCab(this.car, Platform, { panel: this.panel });
    }

    // The gate, its counterweight and operator, the rails they run on, and what
    // stands over the car to hold them.
    buildGate() {
      const still = (this.gateFrame = new Part(this.car)), [z0, z1] = Z.gate, g0 = 1.222, g1 = 1.268;
      for (const way of [-1, 1]) {
        still.put(RailSteel, across(way, g1 - 0.004, 0, z0 - 0.01, g1, GateTop, z1 + 0.01, 0.0008), across(way, g0, 0, z0 - 0.01, g1, GateTop, z0 - 0.006, 0.0008), across(way, g0, 0, z1 + 0.006, g1, GateTop, z1 + 0.01, 0.0008));
        // Braced to the spreader, and back to the roof.
        still.put(GrayPaint, plate([[way * 1.245, GateTop - 0.75], [way * 1.245, GateTop - 0.69], [way * 0.66, GateTop - 0.02], [way * 0.6, GateTop - 0.02]], z1 + 0.011, z1 + 0.016));
        still.put(GrayPaint, tube([[way * 1.245, 3.5, z1 + 0.014], [way * 1.2, FreightCab.Roof, 1.25]], 0.011, 10));
        // The light curtain, a strip up either side before the gate.
        still.put(Insulator, across(way, H + 0.002, 0.02, Platform + 0.004, H + 0.018, Hd - 0.02, Platform + 0.026, 0.002));
      }
      for (const way of [-1, 1]) still.put(this.lamps.curtain || this.lampFor('curtain', Lit.Green), across(way, H + 0.0012, Hd - 0.06, Platform + 0.011, H + 0.004, Hd - 0.045, Platform + 0.019, 0.0003));
      still.put(GrayPaint, box(-g1, GateTop, z0 - 0.012, g1, GateTop + 0.05, z1 + 0.012, 0.0015));
      // The controller of the car's doors, and the buzzer and its lamp.
      still.put(Galvanized, box(-0.22, GateSheaveY - 0.32, 0.25, 0.22, GateSheaveY + 0.02, 0.36, 0.003), box(-0.2, GateSheaveY + 0.02, 0.235, -0.17, GateTop + 0.03, 0.241), box(0.17, GateSheaveY + 0.02, 0.235, 0.2, GateTop + 0.03, 0.241));
      still.put(GrayPaint, box(-0.213, GateSheaveY - 0.313, 0.36, 0.213, GateSheaveY + 0.013, 0.3635, 0.001));
      still.put(Insulator, at(disc(0.03, 0.25, 0.3), 0.42, GateSheaveY - 0.06), box(0.36, GateSheaveY - 0.1, 0.236, 0.56, GateTop + 0.02, 0.25));
      still.put(this.lampFor('buzzer', Lit.Amber), at(disc(0.026, 0.25, 0.305, { bevel: 0.012 }), 0.51, GateSheaveY - 0.06));

      // The gate: a frame of channels, its stiffeners, and wire mesh.
      const gate = (this.gate = new Part(this.car)), f = GateFoot, t = F.GateHeight + f, mid = (z0 + z1) / 2;
      for (const way of [-1, 1]) gate.put(GateGray, across(way, GateX - 0.05, f, z0, GateX - 0.008, t, z1, 0.001));
      for (const [a, b] of [[f, f + 0.09], [t - 0.07, t]]) gate.put(GateGray, box(-GateX + 0.05, a, z0, GateX - 0.05, b, z1, 0.001));
      for (const x of [-24 * In, 0, 24 * In]) gate.put(GateGray, box(x - 0.019, f + 0.09, mid - 0.013, x + 0.019, t - 0.07, mid + 0.013, 0.001));
      for (const way of [-1, 1]) for (const y of [f + 0.12, t - 0.12]) gate.put(Casting, across(way, GateX - 0.008, y - 0.045, mid - 0.016, g1 - 0.007, y + 0.045, mid + 0.016, 0.002));
      gate.put(Rubber, box(-GateX + 0.05, f - 0.004, mid - 0.012, GateX - 0.05, f + 0.001, mid + 0.012));
      // The lugs its chains pull it up by.
      const [near, far] = Z.gateChain;
      gate.put(Zinc, box(-GateX - 0.008, t - 0.03, near - 0.003, -GateX + 0.03, t + 0.012, near + 0.003), box(GateX - 0.03, t - 0.03, far - 0.003, GateX + 0.008, t + 0.012, far + 0.003));
      const mesh = new Part(gate);
      mesh.airy = true;
      mesh.put(Mesh, plate(rect(-GateX + 0.05, f + 0.09, GateX - 0.05, t - 0.07), mid - 0.0014, mid + 0.0014, { bevel: 0 }));

      // The operator over the counterweight, two sheaves on its shaft: one for the
      // chain down to this side of the gate, and one for the long chain across to
      // a wheel on the other rail.
      const body = new Part(this.car).at(Weight.x + GateSheaveR, GateSheaveY);
      body.put(GrayPaint, box(-0.05, -0.1, 0.2165, 0.075, 0.11, 0.2225, 0.001));
      body.put(MotorPaint, disc(0.078, 0.235, 0.4, { bevel: 0.008, segments: 40 }), box(-0.04, 0.07, 0.27, 0.04, 0.115, 0.36, 0.002));
      for (let k = 0; k < 16; ++k) body.put(MotorPaint, box(0.077, -0.002, 0.25, 0.084, 0.002, 0.365, 0).turnZ((2 * PI * k) / 16));
      body.put(Casting, disc(0.045, 0.2225, 0.236), disc(0.011, 0.166, 0.224));
      this.gateWheel = new Part(body).put(Casting, sheave(GateSheaveR, near), sheave(GateSheaveR, far)).put(Zinc, at(disc(0.016, 0.163, 0.17, { segments: 6 }), 0, 0));
      this.gateOver = new Part(body).put(ChainSteel, wrap(GateSheaveR, near), quarter(GateSheaveR, far, 1));
      const idler = new Part(this.car).at(GateX - GateSheaveR, GateSheaveY);
      idler.put(GrayPaint, box(-0.03, -0.045, 0.2165, 0.1, 0.045, 0.2225, 0.001));
      idler.put(Casting, disc(0.011, 0.184, 0.224));
      idler.put(Insulator, disc(0.024, 0.2225, 0.262));  // its encoder
      this.idlerWheel = new Part(idler).put(Casting, sheave(GateSheaveR, far));
      this.idlerOver = new Part(idler).put(ChainSteel, quarter(GateSheaveR, far, 0));
      // The long chain's run across the top, between its two wheels.
      const n = Math.ceil((GateX - GateSheaveR - Weight.x - GateSheaveR) / Unit);
      this.longRun = new Part(this.car).put(ChainSteel, new Shape().add(...Array.from({ length: 2 * (n + 1) }, (_, k) => link(k))).turnZ(-PI / 2));
      this.longAt = [Weight.x + GateSheaveR - Unit, GateSheaveY + GateSheaveR, far];
      this.runs = { short: new Run(this.car, -GateX, near), long: new Run(this.car, GateX, far), near: new Run(this.car, Weight.x, near), far: new Run(this.car, Weight.x, far) };

      // The counterweight, outside the rail, and the switch its cam works, which is
      // the gate's contact.
      const w = Weight, weight = (this.weight = new Part(this.car));
      weight.put(BarPaint, box(w.x - 0.055, w.top - w.high, 0.14, w.x + 0.085, w.top, 0.236, 0.003));
      weight.put(Zinc, box(w.x - 0.015, w.top, 0.172, w.x + 0.015, w.top + 0.035, 0.204, 0.001));
      for (const y of [w.top - 0.1, w.top - w.high + 0.1]) weight.put(Casting, box(w.x + 0.085, y - 0.04, 0.17, w.x + 0.1, y + 0.04, 0.204));
      weight.put(Zinc, sidePlate([[w.top - 0.03, 0.236], [w.top - 0.05, 0.249], [w.top - 0.12, 0.249], [w.top - 0.16, 0.236]], w.x - 0.02, w.x + 0.02));
      const sy = w.top - 0.085;
      still.put(GrayPaint, box(-g1 - 0.14, sy - 0.05, 0.282, -g1 + 0.01, sy + 0.05, 0.287), box(-g1, sy - 0.05, z1 + 0.01, -g1 + 0.005, sy + 0.05, 0.287));
      still.put(Insulator, box(w.x - 0.03, sy - 0.035, 0.2705, w.x + 0.03, sy + 0.045, 0.282, 0.002));
      still.put(this.lampFor('gateSwitch', Lit.Green), box(w.x - 0.012, sy + 0.022, 0.2675, w.x + 0.012, sy + 0.036, 0.2705, 0.0005));
      this.gateLever = new Part(this.car).put(Zinc, sidePlate([[0.004, 0.0015], [-0.055, 0.0015], [-0.055, -0.0015], [0.004, -0.0015]], -0.005, 0.005, { bevel: 0.0003 })).put(Nylon, sideDisc(-0.055, 0, 0.0075, -0.007, 0.007));
      this.gateLeverAt = [w.x, sy + 0.03, 0.266];
    }

    // The retiring cam, outside the right rail: its face on two links, and the
    // motor that lifts it by a rod.
    buildCam() {
      const still = new Part(this.car), x0 = 1.268, half = 0.02, C = RetiringCam;
      // The big bent bracket that holds it, off the gate's rail.
      still.put(Galvanized, box(x0, RollerY - 0.24, CamBack + 0.012, LockX + 0.045, RollerY + 0.24, CamBack + 0.016), box(x0, RollerY - 0.24, Z.gate[1] + 0.01, x0 + 0.004, RollerY + 0.24, CamBack + 0.016));
      still.put(GrayPaint, box(LockX - half, RollerY - 0.21, CamBack - 0.012, LockX - half + 0.004, RollerY + 0.2, CamBack + 0.012), box(LockX + half - 0.004, RollerY - 0.21, CamBack - 0.012, LockX + half, RollerY + 0.2, CamBack + 0.012));
      const rest = CamBack - 0.0125 - (CamPin + C.Out + 0.004);
      still.put(Rubber, disc(0.012, 0, max(0.006, rest)).move(LockX, RollerY - 0.04, CamPin + C.Out + 0.004));

      const face = (this.camFace = new Part(this.car)), flat = C.Flat, end = flat + C.End;
      const line = (d) => [[-end, CamFace + C.Slant + d], [-flat, CamFace + d], [flat, CamFace + d], [end, CamFace + C.Slant + d]];
      face.put(SillSteel, sidePlate([...line(0).map(([y, z]) => [RollerY + y, z]), ...line(0.008).reverse().map(([y, z]) => [RollerY + y, z])], LockX - 0.025, LockX + 0.025, { bevel: 0.001 }));
      face.put(GrayPaint, box(LockX - half + 0.005, RollerY - 0.2, CamFace + 0.008, LockX - half + 0.009, RollerY + 0.23, CamPin + 0.01), box(LockX + half - 0.009, RollerY - 0.2, CamFace + 0.008, LockX + half - 0.005, RollerY + 0.23, CamPin + 0.01));
      this.camPins = [-0.16, 0.14];
      this.camLinks = this.camPins.map(() => new Part(this.car).put(Zinc, sideHull([[0, 0, 0.0095], [0, -C.Link, 0.0095]], LockX - 0.008, LockX + 0.008)).put(Bright, sideDisc(0, 0, 0.005, LockX - half - 0.003, LockX + half + 0.003), sideDisc(0, -C.Link, 0.005, LockX - half + 0.002, LockX + half - 0.002)));

      // The motor, its belt to the big wheel, and the crank on that.
      const { y, z } = CamCrank;
      still.put(GrayPaint, box(x0, y - 0.1, 0.216, x0 + 0.005, y + 0.25, z + 0.07), box(x0, y + 0.1, z - 0.06, x0 + 0.19, y + 0.106, z + 0.07), box(x0 + 0.06, y - 0.06, z - 0.05, x0 + 0.065, y + 0.1, z + 0.05));
      still.put(MotorPaint, sideDisc(y + 0.19, z, 0.08, x0 + 0.045, x0 + 0.19, { bevel: 0.008, segments: 40 }), box(x0 + 0.07, y + 0.255, z - 0.045, x0 + 0.17, y + 0.315, z + 0.045, 0.002));
      still.put(Zinc, sideDisc(y + 0.19, z, 0.02, x0 + 0.015, x0 + 0.035), sideDisc(y, z, 0.008, x0 + 0.005, LockX + 0.002));
      still.put(Rubber, sidePlate(hull([[y + 0.19, z, 0.0235], [y, z, 0.0885]], 56), x0 + 0.02, x0 + 0.03, { holes: [hull([[y + 0.19, z, 0.0195], [y, z, 0.0845]], 56)] }));
      const spokes = Array.from({ length: 4 }, (_, k) => circle(0.05 * cos((PI * k) / 2), 0.05 * sin((PI * k) / 2), 0.019));
      this.crank = new Part(this.car).put(Casting, sidePlate(circle(0, 0, 0.084, 48), x0 + 0.018, x0 + 0.032, { holes: spokes })).put(Zinc, sideHull([[0, 0, 0.016], [-C.Lift, 0, 0.012]], LockX - 0.012, LockX - 0.004), sideDisc(-C.Lift, 0, 0.0055, LockX - 0.014, LockX + 0.01));
      this.rod = new Part(this.car).put(Bright, box(-0.004, 0, -0.004, 0.004, 1, 0.004, 0.0005));
      this.rodFoot = [RollerY + 0.215, CamPin];
      face.put(Bright, sideDisc(...this.rodFoot, 0.006, LockX - 0.014, LockX + 0.014));
    }

    // What may stand in the doorway: a loaded pallet, or a force gauge on a post
    // under the gate. And an arrow for each hand on the doors.
    buildDoorway() {
      const pallet = (this.pallet = new Part(this.root)), h = FreightMechanism.Heights.hand;
      for (const x of [-0.5, -0.045, 0.41]) pallet.put(Wood, box(x, 0.016, -0.6, x + 0.09, 0.106, 0.6, 0.002));
      for (let k = 0; k < 7; ++k) { const z = -0.6 + 0.1833 * k; pallet.put(Wood, box(-0.5, 0.106, z, 0.5, 0.122, z + 0.1, 0.0015)); }
      for (const z of [-0.6, -0.05, 0.5]) pallet.put(Wood, box(-0.5, 0, z, 0.5, 0.016, z + 0.1, 0.0015));
      const tall = (h - 0.122) / 3;
      for (let k = 0; k < 3; ++k)
        for (let i = 0; i < 2; ++i) for (let j = 0; j < 3; ++j) {
          const y = 0.122 + k * tall, x = -0.49 + 0.492 * i, z = -0.59 + 0.395 * j;
          pallet.put(Carton, box(x, y, z, x + 0.486, y + tall - 0.002, z + 0.39, 0.005));
          pallet.put(Wood, box(x + 0.215, y + 0.01, z - 0.0006, x + 0.27, y + tall - 0.001, z + 0.3906, 0.0002));
        }

      const gauge = (this.gauge = new Part(this.car)), top = FreightMechanism.Heights.gauge + GateFoot, z = (Z.gate[0] + Z.gate[1]) / 2, x = 0.3;
      gauge.put(GrayPaint, box(x - 0.16, 0, z - 0.14, x + 0.16, 0.012, z + 0.14), at(disc(0.019, 0.012, top - 0.2).alongY(), x, 0, z));
      gauge.put(GrayPaint, plate(roundRect(x - 0.075, top - 0.2, x + 0.075, top - 0.04, 0.02), z - 0.03, z + 0.03, { bevel: 0.004 }));
      gauge.put(Bright, at(disc(0.009, top - 0.04, top - 0.012).alongY(), x, 0, z));
      gauge.put(Rubber, at(disc(0.032, top - 0.014, top).alongY(), x, 0, z));
      const dial = [x, top - 0.12], face = z + 0.03, angle = (newtons) => PI * 1.25 - 1.5 * PI * clamp(newtons / 1000, 0, 1);
      gauge.put(DialFace, discAt(...dial, 0.058, face - 0.001, face + 0.0015, { segments: 48 }));
      gauge.put(Bright, discAt(...dial, 0.063, face - 0.001, face + 0.005, { bore: 0.0575, segments: 48 }));
      for (let k = 0; k <= 20; ++k) gauge.put(DialInk, at(plate(rect(k % 5 ? 0.048 : 0.042, -0.0006, 0.053, 0.0006), face + 0.0014, face + 0.0019, { bevel: 0.0001 }).turnZ(angle(50 * k)), ...dial));
      this.needle = new Part(gauge).put(StopRed, plate([[-0.012, -0.0018], [0.046, -0.0004], [0.046, 0.0004], [-0.012, 0.0018]], face + 0.0022, face + 0.0032, { bevel: 0.0001 }), disc(0.005, face + 0.002, face + 0.0045));
      this.dial = [dial, angle];

      const arrow = (parent, color) => new Part(parent).put({ color, rough: 0.4, glow: 0.55 }, plate([[0, -0.02], [0.17, -0.02], [0.17, -0.05], [0.26, 0], [0.17, 0.05], [0.17, 0.02], [0, 0.02]], -0.008, 0.008, { bevel: 0.002 }));
      this.pullUp = arrow(this.root, Lit.Red);
      this.pullDown = arrow(this.root, Lit.Red);
      this.pushUp = arrow(this.car, Lit.Amber);
    }

    // Everything where the mechanism has it.
    pose(doors, { walls = true, eye = [0, 1.5, 7], phantom = false, cab = true } = {}) {
      const m = doors.mechanism, c = doors.control, { landing: l, gate: g, cam } = m;
      this.walls.visible = walls;
      const phase = (v) => ((v % Unit) + Unit) % Unit;

      // The sections, their latches, and the chains over the operators.
      this.upper.at(0, l.up);
      this.lower.at(0, -l.down);
      const loose = clamp(l.apart / 0.012, 0, 1);
      this.latches.forEach((part, k) => part.at((k ? 1 : -1) * this.latchAt[0], this.latchAt[1], this.latchAt[2], (k ? 1 : -1) * 0.16 * loose));
      for (const { way, wheel, over, inner, outer } of this.operators) {
        wheel.at(0, 0, 0, (-way * l.chain) / SheaveR);
        // The chain goes over from inside to outside as the door opens.
        over.at(0, 0, 0, way > 0 ? -phase(l.chain) / SheaveR : phase(l.chain) / SheaveR);
        inner.set(LatchY + l.up, SheaveY);
        outer.set(RodTop - l.down, SheaveY);
      }
      this.encoder.at(...this.encoderAt, 0, l.chain / 0.0205);

      // The interlock.
      const lean = -asin(clamp(l.arm / RollerArm, -0.1, 0.3));
      tilt(this.arm, 0, PivotY, Z.pivot, lean);
      const on = (y, z) => [PivotY + y * cos(lean) - z * sin(lean), Z.pivot + y * sin(lean) + z * cos(lean)];
      span(this.armSpring, LockX, [PivotY + 0.105, 0.0135], on(0.105, -0.0045));
      this.fingers.at(0, 0, on(this.bridgeAt, 0.03)[1] < 0.066 ? -min(0.066 - on(this.bridgeAt, 0.03)[1], (BiParting.ContactAt * this.bridgeAt) / RollerArm) : 0);
      const shut = clamp(1 - l.down / BiParting.ClosedAt, 0, 1);
      tilt(this.closeArm, 0, ...this.closeArmAt, 0.16 - 0.1 * shut);
      tilt(this.keyDoor, LockX + 0.07, 1.5, -0.3, 0);
      if (m.key) this.keyDoor.local = [cos(1.9), 0, sin(1.9), 0, 0, 1, 0, 0, -sin(1.9), 0, cos(1.9), 0, LockX + 0.07, 1.5, -0.3, 1];
      span(this.keyChain, LockX + 0.024, this.keyHole, on(0.3, 0.0165));

      // The car, with its gate, counterweight and chains.
      this.car.at(0, m.z);
      const up = g.up + GateFoot, down = g.weight;
      this.gate.at(0, g.up);
      this.weight.at(0, -down);
      this.gateWheel.at(0, 0, 0, g.chain / GateSheaveR);
      this.gateOver.at(0, 0, 0, phase(g.chain) / GateSheaveR);
      this.idlerWheel.at(0, 0, 0, g.chain / GateSheaveR);
      this.idlerOver.at(0, 0, 0, phase(g.chain) / GateSheaveR);
      const [lx, ly, lz] = this.longAt;
      this.longRun.at(lx - phase(g.chain) + Unit, ly, lz);
      const lug = F.GateHeight + up, over = Weight.top + 0.03 - down;
      this.runs.short.set(lug, GateSheaveY);
      this.runs.long.set(lug, GateSheaveY);
      this.runs.near.set(over, GateSheaveY);
      this.runs.far.set(over, GateSheaveY);
      // The counterweight's cam lets the switch's lever out within 2 in. of the top.
      tilt(this.gateLever, ...this.gateLeverAt, clamp((down - 0.02) / 0.03, 0, 1) * 0.16 - 0.16);

      // The retiring cam, and the crank and rod that lift it.
      this.camFace.at(0, cam.rise, cam.back);
      this.camLinks.forEach((part, k) => tilt(part, 0, RollerY + this.camPins[k] - RetiringCam.Link * sin(RetiringCam.Dropped), CamBack, cam.angle));
      const turn = acos(clamp(1 - cam.rise / RetiringCam.Lift, -1, 1));
      tilt(this.crank, 0, CamCrank.y, CamCrank.z, turn);
      const r = RetiringCam.Lift;
      span(this.rod, LockX, [this.rodFoot[0] + cam.rise, this.rodFoot[1] + cam.back], [CamCrank.y - r * cos(turn), CamCrank.z - r * sin(turn)]);
      this.cab.pose(eye, { cab, phantom }, c);

      // The lamps and contacts.
      const show = (name, on, glow = 0.85) => { this.lamps[name].glow = on ? glow : 0; };
      const contact = (name, made) => Object.assign(this.lamps[name], { color: made ? Lit.Green : Lit.Red, glow: 0.8 });
      contact('doorLock', m.doorLock);
      contact('doorClosed', m.doorClosed);
      contact('gateSwitch', m.gateSwitch);
      contact('curtain', !(m.obstructionIn && c.settings.lightCurtain));
      show('buzzer', c.buzzer && (c.settings.constant || Math.floor(m.time * 2.5) % 2 === 0));
      if (this.station) {
        show('hallOpen', c.request === 'open' && c.state !== 'off');
        show('hallClose', c.state === 'closing');
      }

      // The doorway.
      this.pallet.visible = m.obstruction === 'hand';
      this.pallet.at(0, m.obstructionIn ? 0 : m.z, m.obstructionIn ? 0.08 : 1.25);
      this.gauge.visible = m.obstruction === 'gauge';
      this.gauge.at(0, 0, m.obstructionIn ? 0 : 0.34);
      this.needle.at(...this.dial[0], 0, this.dial[1](doors.sim.needle));
      this.pullUp.visible = this.pullDown.visible = m.pry;
      this.pullUp.at(-0.5, Hm + l.up + 0.06, 0.13, PI / 2);
      this.pullDown.at(-0.5, Hm - l.down - 0.06, 0.13, -PI / 2);
      this.pushUp.visible = m.push;
      this.pushUp.at(-0.4, g.up + 0.12, 0.25, PI / 2);
    }

    // The parts' names and where each stands.
    labels(doors, { close, landing, above, walls, aside, cab, phantom }) {
      const m = doors.mechanism, { landing: l, gate: g } = m, z = m.z, out = [];
      const add = (text, x, y, depth, tone) => out.push({ text, at: [x, y, depth], tone });
      const made = (name, on) => [`${name}: ${on ? 'made' : 'open'}`, on ? 'made' : 'open'];
      if (landing && walls) {
        if (l.up < T - 0.25) add('upper section', -0.6, Hm + l.up + 0.55, Z.sheet[0]);
        if (l.down < T - 0.2) add('lower section', 0.5, max(0.1, Hm - l.down - 0.5), Z.sheet[0]);
        add('trucking sill', -0.9, Hm - l.down - 0.02, Z.sill[0]);
        add('rubber astragal', 0.55, Hm + l.up + 0.004, 0.012);
        if (l.up < T - 0.35) add('wire-glass window', 0.78, 1.64 + l.up, Z.sheet[0]);
        add('entrance frame', H + 0.06, 2, -0.276);
        if (this.station) add('open, close and stop buttons', -(H + 0.32), 1.3, -0.27);
        add('key box of the unlocking device', LockX, 1.5, -0.3);
        if (this.jambs) { const [x, y, depth] = this.jambs[aside < 0 ? 1 : 0]; add('braille plate', x, y, depth); }
        return out;
      }
      const fold = m.cam.back;
      if (close) {
        add('chain from the upper section', InnerX, min(SheaveY - 0.15, 1.95 + 0.4 * l.up), Z.chain);
        add('chain to the lower section', OuterX, 2.42, Z.chain);
        add('chain rod', OuterX, RodTop - l.down - 0.3, Z.chain);
        add('latch', this.latchAt[0], Hm + l.up + 0.03, Z.latch[1]);
        add('hanger bar', 1.1, (Bar[0] + Bar[1]) / 2 - l.down, Z.bar[1]);
        add('ratchet hook', LockX, HookY - l.down + 0.012, 0.09);
        add('guide rail', Rail[1], 0.9, Z.rail[1]);
        add('guide shoe', Wide + 0.02, Hm + l.up + 0.18, 0.06);
        add('locking arm', LockX, PivotY + 0.06, 0.045);
        add('ratchet', LockX, HookY - 0.03, 0.062);
        add('roller', LockX, RollerY, Z.roller + 0.02 - l.arm);
        add(...made('lock contact', m.doorLock).slice(0, 1), LockX + 0.01, PivotY + this.bridgeAt, 0.068, m.doorLock ? 'made' : 'open');
        add(made('door contact', m.doorClosed)[0], LockX - 0.03, Hm - 0.24, 0.047, m.doorClosed ? 'made' : 'open');
        add(m.cam.lifted ? 'retiring cam, lifted' : 'retiring cam, dropped', LockX, RollerY + z + m.cam.rise - 0.2, CamFace + fold, 'car');
        add('the cam’s links', LockX, RollerY + z + 0.16, CamBack - 0.03, 'car');
        add('the cam’s rod', LockX, 2.1 + z, 0.2, 'car');
        add('the cam’s motor', 1.4, CamCrank.y + 0.19 + z, CamCrank.z, 'car');
        add('sill stop', Rail[1] + 0.03, Bar[0] - T - 0.03, 0.08);
      } else {
        add('upper section', -0.75, Hm + l.up + 0.9, Z.frame);
        if (!cab || l.down < T / 2) add('lower section', -0.75, Hm - l.down - 0.75, Z.frame);
        add('trucking sill', -0.3, Hm - l.down - 0.012, Z.sill[1]);
        add('door operator', SheaveX, SheaveY, 0.1);
        add('door operator', -SheaveX, SheaveY, 0.1);
        add('interlock', LockX, RollerY + 0.13, 0.05);
        add('retiring cam', LockX, RollerY + z - 0.25, CamFace + 0.02, 'car');
        add('the cam’s motor', 1.4, CamCrank.y + 0.19 + z, CamCrank.z, 'car');
        add('guide rail', Rail[1], 3.6, Z.rail[1]);
        add('landing door’s controller', 1.77, 2.55, 0.1);
      }
      if (!close || above) {
        add('gate', -0.35, g.up + 1.25 + z, 0.206, 'car');
        add('gate’s counterweight', Weight.x, Weight.top - 0.5 - g.weight + z, 0.19, 'car');
        add('gate operator', Weight.x + GateSheaveR, GateSheaveY + z, 0.3, 'car');
        add('spreader', 0.8, GateTop + 0.03 + z, 0.19, 'car');
        add('controller of the car’s doors', 0, GateSheaveY - 0.15 + z, 0.36, 'car');
        add('buzzer', 0.42, GateSheaveY - 0.06 + z, 0.3, 'car');
        if (cab) this.cab.labels(add, z, phantom);
      }
      if (close) add(made('gate contact', m.gateSwitch)[0], Weight.x, Weight.top - 0.06 + z, 0.27, m.gateSwitch ? 'made' : 'open');
      if (!m.inZone) add('car too far off for its cam to unlock the door', LockX, RollerY + z + (z > 0 ? -0.3 : 0.3), CamFace + 0.03, 'open');
      return out;
    }

    // Where to look for the interlock: with the cam before it, from the right.
    get interlockView() { return [[LockX, RollerY - 0.06, 0.1], 1.4, 1.48, 0.04]; }
  };

  // A quarter of a sheave's chain, over its left side or its right.
  function quarter(r, z, left) {
    const s = new Shape(), count = 2 * Math.ceil(((PI / 2) * r) / Unit) + 2, from = left ? PI / 2 : 0;
    for (let k = -1; k < count; ++k) s.add(link(abs(k % 2)).move(r, k % 2 ? -Pitch : 0).move(0, -Pitch / 2).turnZ(from + ((k + 0.5) * Pitch) / r));
    return s.move(0, 0, z);
  }
})();
