'use strict';

// GAL's MONXT drawn: on the car's header the motor, its toothed belt and the
// controls; on the car door the NXT clutch and its keeper; on the hoistway door
// the roller release; and on both headers an NXTi interlock, the wide one, with
// a rocker for both panels' keepers, on center-opening doors.
//
// Laid out as its installation manual has it, with proportions scaled from the
// figures there. nxt.js has what moves, and by how much; here it is given
// shape. Most measures below are in inches, from the bolt in the middle of the
// clutch, or for a keeper and its interlock from the keeper's pivot.
const Monxt = (() => {
  const { box, disc, discAt, lathe, circle, rect, roundRect, hull, plate, coil, tube, bolt, Shape } = Shapes;
  const { Paint, Lit, lamp, at, strut, belt: loop, letters } = Look;
  const { Zinc, Bright, Aluminum, Rubber, Nylon, Brass, Bronze, BlackSteel, Insulator, Copper, Tag, StopRed, CarPlate, CarZinc, Galvanized, GrayPaint, WhitePlastic,
          PlugGreen, KeyBlue, DialInk, Olive, Screen, DrivePanel } = Paint;
  const { cos, sin, PI, asin, atan2, hypot, abs, min, max, floor } = Math;
  const In = 0.0254, Hd = Entrance.Height, N = Nxt;
  const own = (outline) => outline.map(([x, y]) => [x * In, y * In]);
  const round = (x0, y0, x1, y1, r) => roundRect(x0 * In, y0 * In, x1 * In, y1 * In, r * In);
  const slab = (x0, y0, z0, x1, y1, z1, bevel) => box(x0 * In, y0 * In, z0, x1 * In, y1 * In, z1, bevel);
  const pin = (x, y, r, z0, z1, options) => discAt(x * In, y * In, r * In, z0, z1, options);
  const links = (...circles) => hull(circles.map(([x, y, r]) => [x * In, y * In, r * In]));

  // A strip bent along a path, as thick as it says to the left of that.
  const ribbon = (path, thick) => {
    const way = path.slice(1).map((p, i) => { const d = [p[0] - path[i][0], p[1] - path[i][1]], l = hypot(...d); return [-d[1] / l, d[0] / l]; });
    const inner = path.map((p, i) => {
      const a = way[max(0, i - 1)], b = way[min(way.length - 1, i)], k = thick / (1 + a[0] * b[0] + a[1] * b[1]);
      return [p[0] + k * (a[0] + b[0]), p[1] + k * (a[1] + b[1])];
    });
    return [...path, ...inner.reverse()];
  };

  // The clutch's middle: how far in from the leading edge, and how high.
  const HubX = 0.2, HubY = Hd + 0.095;
  // Fixed and release rollers from there.
  const Fixed = N.FixedRoller / In, Release = N.ReleaseRoller / In;

  // ---- How deep things stand. ----

  const Z = {
    roller: [0.0185, 0.0405], vane: [0.0246, 0.0475], crank: [0.0482, 0.0512], strip: [0.0517, 0.0542], bar: [0.055, 0.058], lever: [0.0595, 0.064],
    base: [0.07, 0.075], arm: [0.0775, 0.08], armRoller: [0.082, 0.0925], strap: [0.1165, 0.1193],
    belt: [0.0745, 0.0895], pulley: [0.073, 0.0925], motorPlate: [0.1, 0.1035], 
    // The header's ledge over the track, and what stands behind that, and its
    // top.
    ledge: [Hd + 0.14, Hd + 0.146], headerFace: 0.112, back: 0.199, shelfY: [Hd + 0.23, Hd + 0.236],
    release: [0.0056, 0.0092], releaseArm: [0.0098, 0.0145], link: [0.015, 0.0172], bell: [0.0102, 0.0134],
  };
  // The two interlocks: where the keeper's pivot is, how thick that is and its
  // head, and how deep the box is. Each is open to where its cover would be: the
  // car's toward the landing, the other toward the car.
  const CarLock = { pivot: [-1.5, 4.78], keeper: [0.06, 0.0632], head: [0.0565, 0.0668], box: [0.0508, 0.0728], front: -1 };
  const HatchLock = { pivot: [Fixed - 0.99, -0.28], keeper: Z.bell, head: [0.0074, 0.0166], box: [0.0054, 0.0236], front: 1 };

  // ---- The operator. ----

  const Pulley = N.PulleyRadius, MotorY = Hd + 0.325, Teeth = 28, Pitch = (2 * PI * Pulley) / Teeth;
  // From the clutch's middle to the motor's.
  const MotorIn = 4.52 * In;
  const hitchAt = (lever) => [N.HitchArm * sin(N.Spread - lever), N.LeverUp + N.HitchArm * cos(N.Spread - lever)];

  // ---- The interlock's parts, from the keeper's pivot. ----

  // The keeper's head: its catching face, the bottom of it with the copper
  // bridge, and the contacts under that.
  const Head = { face: -2.9, foot: -0.42, middle: -3.98 }, Play = N.CarLatch.play / In, Depth = N.CarLatch.depth / In;
  const Arm = [[0.3, -0.39], [-1.26, -0.39], [-1.96, 0.29], [-3.2, 0.29], [-3.2, 0.98], [-1.9, 1.02], [-1.2, 0.4], [0.3, 0.4]];
  const Tips = [[-4.95, -4.28], [-2.95, -3.66]];
  const ContactFree = Head.foot + (N.CarLatch.depth - N.CarLatch.contact) / In;
  // The rocker, about its pivot, traced from the manual's figure of it.
  const Rocker = { pivot: [-5.92, -0.56], tip: 1.94, hook: -2.88 };
  const RockerShape = [[1.89, 0.1], [1.97, 0.1], [2.07, -0.41], [1.94, -1.02], [1.63, -1.44], [-1.36, -1.48], [-3.1, -1.02], [-3.24, -0.68], [-2.99, -0.03], [-2.89, -0.03], [-2.84, -0.27], [-2.84, -0.61],
                       [-2.72, -0.78], [-1.39, -1.11], [-0.34, -1.09], [-0.24, -0.68], [-0.19, 1.09], [0.07, 1.22], [1.09, 1.63], [1.17, 1.51], [0.34, 1.02], [0.17, 0.75], [0.27, -0.54], [0.34, -1.09],
                       [1.5, -1.09], [1.72, -0.82], [1.8, -0.41]];
  const RockerDrop = 0.5;
  // The contact the other panel's fixed keeper makes: a block on end, its
  // springs toward that keeper, whose bridge is here once that panel is shut.
  const Second = { bridge: -7.3, free: -7.42, screws: [[-7.08, 1.33], [-7.08, -1.24]], tips: [0.38, -0.29] };

  return class Monxt {
    static HubX = HubX;
    static HubY = HubY;
    static Z = Z;
    // Where the car door's track and header go with it, and from end to end.
    static Rail = Hd + 0.055;
    static HeaderTop = Z.shelfY[0];
    static KeyAt = [HubX + (Fixed + 3.43) * In, Hd - 0.152];
    // Pivots of the two keepers, from the leading edge.
    static CarPivot = [HubX + CarLock.pivot[0] * In, HubY + CarLock.pivot[1] * In];
    static HatchPivot = [HubX + HatchLock.pivot[0] * In, HubY + HatchLock.pivot[1] * In];

    constructor(scene) {
      this.scene = scene;
      this.kind = scene.kind;
      this.lamps = scene.lamps;
      this.both = !scene.kind.side;
      this.buildOperator(scene.car);
      this.buildClutch(scene.carDoor[0]);
      this.units = scene.carDoor.slice(0, this.both ? 2 : 1).map((door, i) => this.buildBase(door, i ? -1 : 1));
      this.buildRelease(scene.hatch[0]);
      this.carBox = this.buildInterlock(scene.car, scene.kind.strike, Monxt.CarPivot, CarLock, 'gateSwitch');
      this.hatchBox = this.buildInterlock(scene.root, scene.kind.strike, Monxt.HatchPivot, HatchLock, 'doorLock');
      this.buildMounts(scene);
      if (this.both) this.buildFixedKeepers(scene);
    }

    // ---- Building it. ----

    // A pulley with teeth for the belt, and a hub.
    static pulley(part) {
      const outline = [];
      for (let k = 0; k < Teeth; ++k)
        for (const [r, d] of [[Pulley - 0.0024, 0.14], [Pulley - 0.0002, 0.24], [Pulley - 0.0002, 0.76], [Pulley - 0.0024, 0.86]]) {
          const a = (2 * PI * (k + d)) / Teeth;
          outline.push([r * cos(a), r * sin(a)]);
        }
      part.put(Aluminum, plate(outline, ...Z.pulley, { crease: 0.2, bevel: 0.0003 }), disc(0.0105, Z.pulley[0] - 0.0016, Z.pulley[0] + 0.001));
      part.put(Bright, disc(0.0042, Z.pulley[0] - 0.0052, Z.pulley[0] - 0.001, { segments: 6 }));
      return part;
    }

    // A run of the belt's teeth, on the side toward the pulleys.
    static teeth(from, to, y, up) {
      const s = new Shape(), [z0, z1] = [Z.belt[0] + 0.0004, Z.belt[1] - 0.0004], deep = 0.0017;
      for (let x = from; x < to; x += Pitch) {
        const [a, b, c, d] = [x, x + 0.2 * Pitch, x + 0.42 * Pitch, x + 0.62 * Pitch], tip = y + up * deep, root = y - up * 0.0002;
        for (const [[x0, y0], [x1, y1]] of [[[a, root], [b, tip]], [[b, tip], [c, tip]], [[c, tip], [d, root]], [[d, root], [a, root]]]) {
          const way = [(y0 - y1) * up, (x1 - x0) * up, 0];
          s.quad(s.vertex(x0, y0, z0, ...way), s.vertex(x1, y1, z0, ...way), s.vertex(x1, y1, z1, ...way), s.vertex(x0, y0, z1, ...way));
        }
        for (const [z, n] of [[z0, -1], [z1, 1]]) s.quad(s.vertex(a, root, z, 0, 0, n), s.vertex(b, tip, z, 0, 0, n), s.vertex(c, tip, z, 0, 0, n), s.vertex(d, root, z, 0, 0, n));
      }
      return s;
    }

    // The motor at the closing end of the header, or at one end of a
    // center-opening one; the belt from its pulley to another, on a bracket that
    // takes up the slack; what hitches the panels to the belt; and the controls.
    buildOperator(car) {
      const { kind, both } = this, S = kind.strike, still = (this.still = new Part(car));
      const motorX = (this.motorX = both ? -(HubX + kind.bumper + 0.16) : S + HubX - MotorIn);
      const farX = (this.farX = both ? HubX + kind.bumper + 0.16 : S + HubX + kind.bumper + 0.16);
      const [sy, top] = Z.shelfY, back = Z.back + (kind.panels > 1 && kind.side ? 0.054 : 0);

      // The motor's plate, bent back at its sides, with the motor through it,
      // on a foot across the header.
      const [p0, p1] = Z.motorPlate, w = 0.089, y0 = top + 0.007, y1 = Hd + 0.419, r = 0.0635;
      still.put(CarZinc, plate(rect(motorX - w, y0, motorX + w, y1), p0, p1, { holes: [circle(motorX, MotorY, r + 0.001, 48)] }));
      for (const s of [-1, 1]) still.put(CarZinc, plate([[p1, y0], [p1 + 0.066, y0], [p1 + 0.066, y0 + 0.055], [p1 + 0.03, y1], [p1, y1]].map(([z, y]) => [y, z]), motorX + s * w - 0.0016, motorX + s * w + 0.0016).alongX());
      still.put(CarZinc, box(motorX - w - 0.012, top, p0, motorX + w + 0.012, y0, back - 0.02));
      for (const [a, b] of [[-0.066, 0.084], [0.066, 0.084], [-0.066, -0.066], [0.066, -0.066]]) still.put(Brass, discAt(motorX + a, MotorY + b, 0.0062, p0 - 0.0045, p0, { segments: 6 }), discAt(motorX + a, MotorY + b, 0.0085, p0 - 0.0012, p0));
      still.put(BlackSteel, at(lathe([[0, 0.0965], [0.019, 0.0965], [0.021, 0.0985], [0.021, 0.1005], [0.052, 0.1005], [0.053, 0.0985], [r - 0.001, 0.0985], [r, 0.0995], [r, 0.153], [0, 0.153]], 56), motorX, MotorY),
                plate(roundRect(motorX - 0.074, MotorY - 0.074, motorX + 0.074, MotorY + 0.074, 0.03, 8), 0.106, 0.128, { bevel: 0.002 }), plate(roundRect(motorX - 0.074, MotorY - 0.074, motorX + 0.074, MotorY + 0.074, 0.03, 8), 0.14, 0.1545, { bevel: 0.002 }));
      for (let k = 0; k < 8; ++k) still.put(BlackSteel, at(box(0.02, -0.0013, 0.0975, 0.0525, 0.0013, 0.1008, 0.0003).turnZ((k * PI) / 4), motorX, MotorY));
      still.put(Aluminum, discAt(motorX, MotorY, 0.034, 0.154, 0.1562, { segments: 48 }));
      still.put(Insulator, box(motorX - 0.011, MotorY - 0.016, 0.1555, motorX + 0.011, MotorY + 0.016, 0.1568));
      for (const [a, b] of [[-0.062, 0.062], [0.062, 0.062], [-0.062, -0.062], [0.062, -0.062]]) still.put(Bright, discAt(motorX + a, MotorY + b, 0.0052, 0.1545, 0.158));
      still.put(Bright, discAt(motorX, MotorY, 0.007, Z.pulley[1] - 0.001, 0.098));

      // The other pulley's bracket, with its slots and the bolt that draws the
      // belt tight.
      const fw = 0.052;
      still.put(CarZinc, box(farX - fw, MotorY - 0.04, p0, farX + fw, MotorY + 0.03, p0 + 0.003), box(farX - fw, MotorY + 0.027, p0 + 0.003, farX + fw, MotorY + 0.03, p0 + 0.06), box(farX - fw, y0, back - 0.075, farX + fw, y0 + 0.003, back - 0.02),
                box(farX - fw - 0.012, top, p0, farX + fw + 0.012, y0, back - 0.02));
      for (const s of [-1, 1]) {
        still.put(CarZinc, plate([[p0, y0], [p0 + 0.078, y0], [p0 + 0.078, y0 + 0.03], [p0 + 0.03, MotorY + 0.03], [p0, MotorY + 0.03]].map(([z, y]) => [y, z]), farX + s * fw - 0.0015, farX + s * fw + 0.0015).alongX());
        for (const y of [y0 + 0.012, y0 + 0.028]) still.put(Brass, at(disc(0.0058, 0, 0.0045, { segments: 6 }).alongX(), farX + s * fw + (s > 0 ? 0.0015 : -0.006), y, p0 + 0.055));
      }
      still.put(Zinc, at(disc(0.0034, 0, 0.034, { segments: 14 }).alongX(), farX + fw - 0.014, MotorY - 0.012, p0 + 0.026), at(disc(0.0064, 0, 0.0045, { segments: 6 }).alongX(), farX + fw + 0.018, MotorY - 0.012, p0 + 0.026));
      still.put(Bright, discAt(farX, MotorY, 0.006, Z.pulley[1] - 0.001, p0));

      this.pulleys = [motorX, farX].map((x) => { const p = Monxt.pulley(new Part(car)); p.x = x; return p; });
      still.put(Rubber, loop([motorX, MotorY], Pulley, [farX, MotorY], Pulley, ...Z.belt));
      this.lower = new Part(car).put(Rubber, Monxt.teeth(motorX + 0.002, farX - Pitch, MotorY - Pulley, 1));
      this.upper = new Part(car).put(Rubber, Monxt.teeth(motorX + Pitch, farX - 0.002, MotorY + Pulley, -1));

      // The hitches: a clamp on the belt, and in its slot the bolt from the
      // clutch's lever. The other panel's is on the belt's upper run.
      this.hitches = (both ? [-1, 1] : [-1]).map((run) => {
        const h = new Part(car), y = MotorY + run * (Pulley + 0.0017), low = HubY + N.LeverUp + N.HitchArm - 0.0125;
        const slot = roundRect(-0.0052, low + 0.004, 0.0052, low + 0.015, 0.005), [z0, z1] = [Z.belt[0] - 0.0046, Z.belt[1] + 0.0022];
        h.put(Zinc, plate(run < 0 ? [[-0.054, y - 0.0052], [-0.017, y - 0.0052], [-0.013, low], [0.013, low], [0.017, y - 0.0052], [0.054, y - 0.0052], [0.054, y + 0.0078], [-0.054, y + 0.0078]]
                                  : [[-0.054, y - 0.0065], [-0.013, y - 0.0065], [-0.013, low], [0.013, low], [0.013, y - 0.0065], [0.054, y - 0.0065], [0.054, y + 0.0078], [-0.054, y + 0.0078]], z0, z0 + 0.0026, { holes: [slot] }),
              box(-0.054, y + 0.0052, z0, 0.054, y + 0.0078, z1), box(-0.054, y - 0.0052, z1 - 0.0022, 0.054, y + 0.0078, z1), box(-0.054, y - 0.0052, z0 + 0.0026, 0.054, y - 0.0028, z1 - 0.0022));
        for (const x of [-0.044, 0.044]) h.put(Bright, discAt(x, y + 0.0014, 0.0036, z0 - 0.0014, z0, { segments: 20 }));
        for (const x of [-0.023, 0.023]) h.put(Insulator, discAt(x, y + 0.0014, 0.0024, z0 - 0.0002, z0 + 0.0002, { segments: 14 }));
        h.way = -run;
        return h;
      });

      this.buildControls(car, both ? -0.3 : motorX + 0.305);
    }

    // The controls, in a long box on two straps above the header: louvers toward
    // the landing, and toward the car the board, with its parameter unit.
    buildControls(car, x0) {
      const part = (this.controls = new Part(car)), x1 = x0 + 0.615, y0 = Hd + 0.404, y1 = Hd + 0.505, z0 = 0.096, z1 = 0.158, f = z1 + 0.004;
      part.put(Galvanized, box(x0, y0, z0, x1, y0 + 0.002, z1), box(x0, y1 - 0.002, z0, x1, y1, z1), box(x0, y0, z0, x0 + 0.002, y1, z1), box(x1 - 0.002, y0, z0, x1, y1, z1),
               box(x0, y0, z0, x1, y1, z0 + 0.002), box(x0 - 0.012, y0, z1 - 0.002, x1 + 0.012, y1, z1));
      for (const x of [0.075, 0.28, 0.485]) for (const y of [0.028, 0.078]) part.put(Insulator, plate(roundRect(x0 + x, y0 + y, x0 + x + 0.08, y0 + y + 0.009, 0.0044), z0 - 0.0004, z0 + 0.0004));
      for (const x of [x0 + 0.031, x1 - 0.074]) {
        const z = Z.headerFace;
        part.put(CarZinc, box(x, Hd + 0.155, z - 0.003, x + 0.043, y0, z));
        part.put(Brass, discAt(x + 0.0215, Hd + 0.19, 0.005, z - 0.007, z - 0.003, { segments: 6 }));
      }

      // The board: a dark cover stepped round its terminals.
      const mm = (x, y) => [x0 + 0.00043 * x, y1 - 0.002 - 0.00021 * y], area = (a, b, c, d, z, z2, bevel) => box(...mm(a, d), z, ...mm(c, b), z2, bevel);
      const outline = [[60, 15], [1395, 15], [1395, 405], [320, 405], [320, 275], [60, 275]].map(([x, y]) => mm(x, y));
      part.put(DrivePanel, plate(outline, z1, f, { bevel: 0.0008 }));
      part.put(Zinc, area(60, 280, 316, 455, z1, z1 + 0.0015));
      part.put(StopRed, plate(roundRect(...mm(126, 415), ...mm(238, 335), 0.004), z1 + 0.0015, z1 + 0.0025));
      part.put(WhitePlastic, discAt(...mm(182, 375), 0.0062, z1 + 0.0025, z1 + 0.006), at(box(-0.0085, -0.0016, z1 + 0.006, 0.0085, 0.0016, z1 + 0.0105, 0.0008).turnZ(0.45), ...mm(182, 375)));
      part.put(DialInk, letters('ON', ...mm(100, 375), 0.0042, z1 + 0.0014, z1 + 0.0018), letters('OFF', ...mm(272, 375), 0.0042, z1 + 0.0014, z1 + 0.0018));
      part.put(WhitePlastic, letters('MONXT', ...mm(1062, 200), 0.0088, f - 0.0002, f + 0.0003));

      // The parameter unit: its screen, and its keys.
      part.put(WhitePlastic, plate(roundRect(...mm(470, 345), ...mm(930, 85), 0.004), f, f + 0.006, { bevel: 0.0012 }));
      part.put(DrivePanel, plate(roundRect(...mm(492, 330), ...mm(908, 100), 0.003), f + 0.006, f + 0.007));
      part.put(Screen, area(505, 135, 645, 295, f + 0.007, f + 0.0078));
      ['', '', '', ''].forEach((_, row) => {
        for (let k = 0; k < 6; ++k) {
          const color = k === 0 || row === 0 || k === 5 ? Tag : KeyBlue, [a, b] = [668 + 39.5 * k, 128 + 47 * row];
          part.put(row === 3 && k === 5 ? StopRed : color, area(a, b, a + 32, b + 36, f + 0.007, f + 0.0088, 0.0006));
        }
      });
      this.digits = [0, 1, 2].map((d) => {
        const [x, y] = mm(530 + 38 * d, 240), w = 0.0088, h = 0.0066;
        return [[0, 2, 1, 2], [1, 1, 1, 2], [1, 0, 1, 1], [0, 0, 1, 0], [0, 0, 0, 1], [0, 1, 0, 2], [0, 1, 1, 1]].map(([a, b, c, e]) => {
          const g = 0.0011;
          return new Part(car).put(DialInk, box(x + a * w - g / 2 + (a === c ? 0 : g), y + b * h - g / 2 + (a === c ? g : 0), f + 0.0077, x + c * w + g / 2 - (a === c ? 0 : g), y + e * h + g / 2 - (a === c ? g : 0), f + 0.0082, 0.0001));
        });
      });
      this.point = new Part(car).put(DialInk, area(600, 236, 604, 245, f + 0.0077, f + 0.0082, 0.0001));

      // Its lamps: the car's commands, and what the drive is doing.
      const led = (name, x, y, color = Lit.Red) => part.put((this.lamps[`monxt ${name}`] = lamp(color)), discAt(...mm(x, y), 0.0021, f, f + 0.0018, { segments: 14, bevel: 0.0008 }));
      ['close', 'open', 'nudge', 'heavy'].forEach((name, k) => led(name, 1055 + 46 * k, 300));
      ['DPM', 'REOPEN', 'STALL', 'EDGE', 'DCL', 'DOL'].forEach((name, k) => led(name, 1250, 75 + 26 * k, Lit.Amber));
      ['CLOSE', 'NUDG', 'CLOSE SLOW', 'HOLD'].forEach((name, k) => led(name, 1305, 88 + 26 * k, Lit.Green));
      ['OPEN', 'OPEN SLOW', 'FAULT'].forEach((name, k) => led(name, 1352, 100 + 26 * k, k === 2 ? Lit.Red : Lit.Green));
      // The terminals.
      for (const [paint, a, b, n] of [[Insulator, 385, 590, 8], [WhitePlastic, 612, 668, 0], [PlugGreen, 835, 1045, 12], [PlugGreen, 1067, 1155, 5], [Insulator, 1195, 1238, 0], [Paint.Orange, 1282, 1395, 6]]) {
        part.put(paint, area(a, 412, b, 460, z1, z1 + 0.0085, 0.0006));
        for (let k = 0; k < n; ++k) part.put(Zinc, discAt(...mm(a + ((k + 0.5) * (b - a)) / n, 446), 0.0017, z1 + 0.0084, z1 + 0.009, { segments: 10 }));
      }
    }

    // What of the clutch each car door panel's hitch has: a cast base on four
    // posts, the lever at its top with a spring on a rod to help it over, and
    // the locking arm behind. The left one is the right one mirrored.
    buildBase(door, way) {
      const mirrored = (o) => (way > 0 ? o : o.map(([x, y]) => [-x, y])), [b0, b1] = Z.base;
      const unit = { way, still: new Part(door).at(way * HubX, HubY) }, { still } = unit;
      still.put(CarPlate, plate(mirrored(own([[-2.1, -1.6], [2.1, -1.6], [2.1, 3.6], [0.95, 5.2], [0.95, 6.8], [0.6, 7.28], [-1.7, 7.28], [-1.7, 7.55], [-2.1, 7.55]])), b0, b1,
        { holes: [round(-1.72, 1.3, -0.45, 2.75, 0.25), round(-1.45, 5.45, -0.68, 7.16, 0.2), circle(0, 0, 0.3 * In, 24)].map(mirrored), bevel: 0.001 }));
      still.put(CarPlate, box(way * -2.1 * In, 5.9 * In, 0.0505, way * -1.96 * In, 7.55 * In, b0 + 0.001), ...[[-1.98, -1.6, 2.1, -1.48], [1.98, -1.48, 2.1, 3.55], [-2.1, -1.6, -1.98, 5.6]].map(([x0, y0, x1, y1]) => box(way * x0 * In, y0 * In, b0 - 0.004, way * x1 * In, y1 * In, b0 + 0.001)));
      for (const x of [-1.55, 1.55]) for (const y of [-1.05, 0.72]) {
        still.put(CarZinc, discAt(x * In, y * In, 0.0068, b1, Z.strap[0]));
        still.put(Brass, discAt(x * In, y * In, 0.0058, b0 - 0.0042, b0, { segments: 6 }));
      }
      // The lever's pivot, through the base.
      still.put(Bright, discAt(0, N.LeverUp, 0.0055, 0.0535, b1 + 0.004), discAt(0, N.LeverUp, 0.0085, 0.0545, 0.0585, { segments: 6 }));
      still.put(Zinc, discAt(0, N.LeverUp, 0.0105, Z.lever[1], b0));

      const a = N.Ear / In, [hx, hy] = [1.53 * sin(N.Spread), 1.53 * cos(N.Spread)];
      const lever = (unit.lever = new Part(still));
      lever.put(Bronze, plate(mirrored(links([-a, 0, 0.34], [0, -0.02, 0.5], [a, 0, 0.34])), ...Z.lever, { bevel: 0.001 }), plate(mirrored(links([0, 0, 0.42], [hx, hy, 0.36])), Z.lever[0] + 0.0004, Z.lever[1] - 0.0002, { bevel: 0.001 }),
                discAt(way * hx * In, hy * In, 0.0088, Z.lever[0] - 0.001, Z.belt[0] - 0.005));
      lever.put(Bright, discAt(way * hx * In, hy * In, 0.0046, Z.lever[0] - 0.0062, Z.belt[1] + 0.0065, { segments: 20 }), discAt(way * hx * In, hy * In, 0.0078, Z.lever[0] - 0.006, Z.lever[0] - 0.001, { segments: 6 }));
      const lug = [0.5 * hx, 0.5 * hy];
      lever.put(Zinc, discAt(way * lug[0] * In, lug[1] * In, 0.0034, 0.0525, Z.lever[0], { segments: 18 }));
      lever.put(Insulator, discAt(way * lug[0] * In, lug[1] * In, 0.0052, 0.0521, 0.0532, { segments: 18 }));
      unit.lug = lug;
      if (way < 0) for (const s of [-a, a]) lever.put(Zinc, discAt(s * In, 0, 0.0046, Z.lever[0] - 0.003, Z.lever[1] + 0.002, { segments: 20 }));

      // The rod, from the lever's arm out through the ear, with the spring
      // between that and a collar, and an adjusting nut outside.
      const z = 0.0562, reach = 2.98;
      unit.rod = new Part(still).put(Bright, at(disc(0.0031, 0, reach * In, { segments: 16 }).alongX(), way > 0 ? -reach * In : 0, 0, z), at(disc(0.0062, 0, 0.62 * In).alongX(), way > 0 ? -0.72 * In : 0.1 * In, 0, z), box(-0.0055, -0.0055, z - 0.003, 0.0055, 0.0055, z + 0.003, 0.002));
      unit.rod.put(Zinc, at(disc(0.0066, 0, 0.0065, { segments: 6 }).alongX(), way * -2.7 * In - 0.0032, 0, z));
      unit.springLength = 1.5 * In;
      unit.spring = new Part(still).put(Nylon, coil(0.0056, 0.0011, unit.springLength, 9).alongX());

      // The locking arm: its upper end stands under the lever's ear, and its
      // roller is where the plate on the header can push it.
      const [z0, z1] = Z.arm;
      unit.arm = new Part(still);
      unit.arm.put(Galvanized, plate(mirrored(links([0, 1.42, 0.17], [0, 0, 0.26], [0, -2.76, 0.28])), z0, z1));
      unit.arm.put(Bright, discAt(0, 0, 0.0042, b1, z1 + 0.004), discAt(0, -2.76 * In, 0.0036, z0, Z.armRoller[1] + 0.002));
      unit.arm.put(WhitePlastic, discAt(0, -2.76 * In, 0.25 * In, ...Z.armRoller));
      unit.arm.put(Insulator, discAt(0, -2.76 * In, 0.0052, Z.armRoller[1], Z.armRoller[1] + 0.001));
      // The pin of the ear it holds, through the base's window.
      lever.put(Zinc, discAt(way * -a * In, 0, 0.0028, Z.lever[1], z1 + 0.002, { segments: 18 }));
      return unit;
    }

    // The clutch itself, on the leading panel: two bars hung between two levers,
    // the closing side's vane pinned to one, the sensing vane on cranks on the
    // other, and the strip they hold down, up to the car door's keeper.
    buildClutch(door) {
      const clutch = (this.clutch = new Part(door).at(HubX, HubY)), a = N.Ear / In, top = N.LeverUp / In;
      const clip = (part, x, y, z, r = 0.0052) => part.put(Bright, discAt(x * In, y * In, 0.0034, z - 0.0012, z + 0.004, { segments: 18 })).put(Insulator, discAt(x * In, y * In, r, z - 0.0004, z + 0.0006, { bore: 0.0033, segments: 18 }));

      // The lower lever, on the bolt in the middle.
      this.low = new Part(clutch).put(Bronze, plate(links([-a, 0, 0.34], [0, 0, 0.55], [a, 0, 0.34]), ...Z.lever, { bevel: 0.001 }));
      clutch.put(Nylon, discAt(0, 0, 0.25 * In, Z.crank[1] - 0.001, Z.lever[0]));
      clutch.put(Zinc, discAt(0, 0, 0.0088, Z.crank[0] - 0.0004, Z.crank[1] - 0.0008), discAt(0, 0, 0.0075, Z.crank[0] - 0.0052, Z.crank[0], { segments: 6 }), discAt(0, 0, 0.0046, Z.crank[0] - 0.009, Z.base[1]));

      const pivots = (this.pivots = [2.38, -3.16]), ends = pivots.map((y) => y + N.CrankUp / In), out = N.CrankOut / In;
      const bar = (x) => plate(links([0, top, 0.32], [0, -3.2, 0.32]), ...Z.bar, { holes: [top - 1.6, 1.1, -1.2].map((y, k) => circle(0, y * In, 0.0022, 12, 0.1 + 0.07 * k)) }).move(x, 0);
      this.bars = [new Part(clutch).put(Zinc, bar(0)), new Part(clutch).put(Zinc, bar(0))];
      for (const b of this.bars) for (const y of [0, top]) clip(b, 0, y, Z.bar[0] - 0.0006);

      // A vane: a flat face the rollers run on, drawn in at both ends, with a
      // web behind it that its pins go through. Its face is at 0, and it goes
      // in that way.
      const vane = (way, ys) => {
        const { VaneTop: t, VaneFoot: f } = N, x = (v) => way * v;
        const strip = ribbon([[1.26 * In, 5.3 * In], [0, t], [0, f], [1.26 * In, -5.46 * In]], 0.115 * In).map(([p, q]) => [x(p), q]);
        const web = [[0.02, 4.1], [0.02, -4.05], [0.5, -4.3], [0.42, -3.6], ...ys.slice().reverse().flatMap((y) => [[0.42, y - 0.5], [0.83, y - 0.24], [0.83, y + 0.24], [0.42, y + 0.5]]), [0.42, 3.85], [0.5, 4.35]].map(([p, q]) => [x(p * In), q * In]);
        return [plate(strip, ...Z.vane, { bevel: 0.0006 }), plate(web, Z.vane[1] - 0.0032, Z.vane[1] - 0.0001), ...[[0.05, 1.6], [0.05, -0.9]].map(([p, q]) => box(x(p * In), q * In, Z.vane[0] + 0.004, x((p + 0.36) * In), (q + 0.09) * In, Z.vane[1] - 0.002)),
                ...ys.map((y) => discAt(x(0.54 * In), y * In, 0.0062, Z.vane[1] - 0.0105, Z.vane[1]))];
      };
      const fixedYs = [2.37, -3.04], face = -N.ClosingFace / In - N.Ear * cos(N.Turn) / In;
      // The closing side's goes with its bar.
      this.bars[0].put(Aluminum, ...vane(1, fixedYs).map((s) => s.move(-face * In, 0)));
      for (const y of fixedYs) {
        this.bars[0].put(Zinc, discAt((0.54 - face) * In, y * In, 0.0042, Z.vane[1], Z.bar[0]));
        clip(this.bars[0], 0.54 - face, y, Z.vane[1] - 0.011);
      }
      this.sensing = new Part(clutch).put(Aluminum, ...vane(-1, ends));
      for (const y of ends) clip(this.sensing, -0.54, y, Z.vane[1] - 0.011);
      // Where its face is, from its bar's middle with the cranks level.
      this.sensingFace = (N.OpeningFace - N.Ear * cos(N.Turn) - N.crankOut(N.CrankFolded)) / In;

      this.cranks = pivots.map(() => {
        const crank = new Part(clutch).put(Bronze, plate(links([-a, 0, 0.24], [0, 0, 0.3]), ...Z.crank), plate(links([0, 0, 0.3], [out, N.CrankUp / In, 0.24]), ...Z.crank));
        crank.put(Bright, discAt(0, 0, 0.0036, Z.crank[0] - 0.003, Z.bar[1], { segments: 18 }), discAt(-a * In, 0, 0.0036, Z.crank[0] - 0.003, Z.strip[1], { segments: 18 }), discAt(out * In, N.CrankUp, 0.0036, Z.vane[1] - 0.002, Z.crank[1], { segments: 18 }));
        crank.put(Insulator, ...[0, -a].map((x) => discAt(x * In, 0, 0.0054, Z.crank[0] - 0.0014, Z.crank[0] - 0.0004, { bore: 0.0035, segments: 18 })));
        return crank;
      });

      // The strip, with room round the bolt to go down and across.
      const [px, py] = CarLock.pivot, head = py - N.StripTravel / In;
      this.strip = new Part(clutch).put(Zinc, plate(own([[-0.3, -3.45], [0.3, -3.45], [0.3, -1.25], [0.72, -0.95], [0.72, 0.55], [0.3, 0.85], [0.3, head + 0.28], [-0.3, head + 0.28], [-0.3, 0.85], [-0.5, 0.55], [-0.5, -0.95], [-0.3, -1.25]]), ...Z.strip,
        { holes: [round(-0.3, -0.78, 0.53, 0.38, 0.26)] }));
      this.strip.put(Bright, discAt(0, head * In, 0.0032, Z.strip[0] - 0.0015, CarLock.keeper[1] + 0.001, { segments: 18 }));

      this.carKeeper = this.buildKeeper(clutch, CarLock, px, 1.5);
      clutch.put(Zinc, discAt(px * In, py * In, 0.0075, CarLock.keeper[1], Z.base[0]));
      clutch.put(Bright, discAt(px * In, py * In, 0.0045, CarLock.keeper[0] - 0.0014, Z.base[1]));
    }

    // A keeper on its pivot: a bronze arm, and on its end the black head that
    // drops into the interlock, a copper bridge under it. The car door's goes on
    // past the pivot to the strip.
    buildKeeper(parent, { keeper, head }, _, tail = 0) {
      const part = new Part(parent), [k0, k1] = keeper, [h0, h1] = head;
      const arm = tail ? [[-0.2, -0.36], ...Arm.slice(1, 7), [0.3, 0.38], [tail + 0.4, 0.26], [tail + 0.4, -0.26], [0.3, -0.36]] : Arm;
      part.put(Bronze, plate(own(arm), k0, k1, { bevel: 0.0008, holes: tail ? [round(tail - 0.4, -0.15, tail + 0.26, 0.15, 0.14)] : [] }), discAt(0, 0, 0.44 * In, k0 - 0.0004, k1 + 0.0004));
      part.put(Insulator, plate(own([[-5.06, 0.47], [-3.72, 0.47], [-3.72, 0.95], [-2.95, 0.95], [-2.95, 0.52], [Head.face, 0.52], [Head.face, Head.foot], [-3.2, Head.foot], [-3.2, Head.foot + 0.03], [-4.46, Head.foot + 0.03]]), h0, h1, { bevel: 0.0008 }));
      part.put(Copper, slab(-4.47, Head.foot, h0 + 0.0014, -3.22, Head.foot + 0.034, h1 - 0.0014, 0.0002));
      part.put(Bright, at(disc(0.0032, 0, 0.0055).alongX(), -3.9 * In, 0.7 * In, (h0 + h1) / 2));
      // The car's goes close behind a bar.
      if (!tail) part.put(Bright, discAt(0, 0, 0.0036, k0 - 0.0032, k1, { segments: 18 }));
      part.put(Insulator, discAt(0, 0, 0.0056, k0 - 0.0013, k0 - 0.0005, { bore: 0.0035, segments: 18 }));
      return part;
    }

    // An NXTi interlock with its cover off: a cast box with slots for the keepers
    // in its sides, the black block they drop into, and two springy contacts
    // under the bridge. The wide one has the rocker, with a contact of its own.
    buildInterlock(parent, strike, pivot, { box: deep, head, front }, name) {
      const lock = { still: new Part(parent).at(strike + pivot[0], pivot[1]) }, { both } = this, middle = (head[0] + head[1]) / 2;
      // Laid out as open toward the car, and turned about the keeper's head to
      // open the other way.
      const [z0, z1] = front > 0 ? deep : [2 * middle - deep[1], 2 * middle - deep[0]];
      const turned = (s) => {
        if (front > 0) return s;
        s.map(([x, y, z]) => [x, y, 2 * middle - z], ([x, y, z]) => [x, y, -z]);
        for (let i = 0; i < s.faces.length; i += 3) [s.faces[i], s.faces[i + 1]] = [s.faces[i + 1], s.faces[i]];
        return s;
      };
      const into = (part) => ({ put: (paint, ...shapes) => part.put(paint, ...shapes.map(turned)) }), still = into(lock.still), Case = front > 0 ? Aluminum : CarPlate;
      const right = -1.92, left = both ? right - 7.4 : right - 3.93, top = 2.6, foot = -2.65, wall = 0.0022;
      still.put(Case, slab(left, foot, z0, right, top, z0 + 0.0014), slab(left - 0.05, top - 0.13, z0, right + 0.05, top, z1), slab(left - 0.05, foot, z0, right + 0.05, foot + 0.13, z1));
      const slotted = (x, way, from, to) => {
        const [a, b] = [x * In, x * In - way * wall];
        still.put(Case, box(a, foot * In, z0, b, from * In, z1), box(a, to * In, z0, b, top * In, z1), box(a, from * In, z0, b, to * In, z0 + 0.0014), box(a, from * In, z1 - 0.0016, b, to * In, z1));
      };
      slotted(right, 1, -0.55, 1.95);
      slotted(left, -1, both ? -1.2 : 0.6, both ? 1.95 : 1.9);

      // The block, its near horn just where the keeper's face comes to rest.
      const horn = Head.face + Play, high = Head.foot + Depth, d = [head[0] - 0.0006, min(head[1] + 0.0022, z1 - 0.0012)];
      const far = both ? -4.98 : -5.52;
      if (both) {
        // Slotted, for the rocker to come up through it.
        const bar = [[far, -1.35], [-2.05, -1.35], [-2.05, -0.15], [-2.25, high], [horn, high], [horn, -0.85], [far, -0.85]], slot = [middle - 0.0032, middle + 0.0032];
        still.put(Insulator, plate(own(bar), d[0], slot[0]), plate(own(bar), slot[1], d[1], { bevel: 0.0008 }), plate(own([[-3.62, -1.35], ...bar.slice(1, 6), [-3.62, -0.85]]), ...slot), slab(far, -1.35, slot[0], -4.42, -0.85, slot[1]));
      } else {
        still.put(Insulator, plate(own([[far, -1.55], [-2.05, -1.55], [-2.05, -0.15], [-2.25, high], [horn, high], [horn, -0.85], [-4.72, -0.85], [-5.16, 0.3], [-5.3, 0.42], [far, 0.42]]), ...d, { bevel: 0.0008 }));
      }
      for (const x of [both ? -4.7 : -5.2, -2.42]) still.put(Zinc, pin(x, -1.02, 0.16, d[1], d[1] + 0.0022), pin(x - (both ? 0 : 0.02), -1.02, 0.09, d[1] + 0.002, d[1] + 0.003, { segments: 12 }));
      lock.leaves = Tips.map(([from, to]) => ({ part: new Part(lock.still).put(Copper, strut(0.0004, middle - 0.0026, middle + 0.0026)), from: both ? max(from, -4.9) : from, to }));
      still.put((this.lamps[name] = lamp(Lit.Red)), slab(-4.25, -1.24, d[1] - 0.0002, -3.7, -0.98, d[1] + 0.0016, 0.0004));
      still.put(Tag, slab(both ? -8.4 : -5.4, foot + 0.3, z0 + 0.0014, both ? -7.9 : -4.95, foot + 0.82, z0 + 0.0024, 0.0002));
      still.put(PlugGreen, pin(-3.7, foot + 0.19, 0.12, z0 + 0.004, z0 + 0.0085, { segments: 6 }));

      if (both) {
        const [px, py] = Rocker.pivot, own2 = name === 'doorLock' ? 'hatchContact' : 'carContact';
        still.put(Zinc, pin(px, py, 0.17, z0 + 0.0014, middle - 0.0025), pin(px, py, 0.1, middle - 0.003, middle + 0.0045));
        lock.rocker = new Part(lock.still).put(Zinc, plate(own(RockerShape), middle - 0.0022, middle + 0.0022, { bevel: 0.0008 }), disc(0.23 * In, middle - 0.0026, middle + 0.0026));
        lock.rocker.put(Insulator, plate(own([[1.86, 0.14], [2.0, 0.14], [2.09, -0.35], [1.77, -0.35]]), middle - 0.0028, middle + 0.0028));
        still.put(Insulator, plate(own([[-7.39, -1.58], [-6.47, -1.58], [-6.37, -1.48], [-6.37, 1.56], [-6.47, 1.66], [-7.39, 1.66], [-7.39, 1.08], [-7.15, 0.98], [-7.15, -0.9], [-7.39, -1.0]]), z0 + 0.0014, middle - 0.0032, { bevel: 0.0008 }),
                  slab(-7.3, 0.98, middle - 0.0034, -6.9, 1.58, middle + 0.003), slab(-7.3, -1.5, middle - 0.0034, -6.9, -0.9, middle + 0.003));
        for (const [x, y] of Second.screws) still.put(Zinc, pin(x, y, 0.16, middle + 0.003, middle + 0.0052));
        lock.second = Second.screws.map(([x, y], k) => ({ part: new Part(lock.still).put(Copper, strut(0.0004, middle - 0.0026, middle + 0.0026)), from: [x - 0.12, y], to: Second.tips[k] }));
        still.put((this.lamps[own2] = lamp(Lit.Red)), slab(-6.85, -0.2, middle - 0.0034, -6.55, 0.35, middle - 0.0012, 0.0004));
      }
      return lock;
    }

    // What holds the two boxes to their headers, and the plate that pushes the
    // locking arm over.
    buildMounts(scene) {
      const { car, root, kind } = scene, S = kind.strike, [l0, ledge] = Z.ledge, face = Z.headerFace;
      const width = (pivot) => [S + pivot[0] - (this.both ? 9.32 : 5.85) * In, S + pivot[0] - 1.92 * In];
      const own = new Part(car), [a, b] = width(Monxt.CarPivot), low = Monxt.CarPivot[1] - 2.65 * In;
      own.put(CarZinc, box(a - 0.012, ledge, CarLock.box[0], b + 0.022, low, face - 0.0002));
      for (const x of [a + 0.03, b - 0.03]) own.put(Brass, at(disc(0.0082, 0, 0.0012).alongY(), x, low, 0.092), at(disc(0.0058, 0, 0.0055, { segments: 6 }).alongY(), x, low, 0.092));

      // The unlock plate, an angle on the header: one for each panel's arm.
      for (const way of this.both ? [1, -1] : [1]) {
        const x = S + way * (HubX + (-1.1 + N.ArmOver / In - 0.25) * In), t = 0.0028, z = Z.armRoller[0] + 0.0005, y0 = Hd + 0.131, y1 = Hd + 0.2;
        own.put(CarZinc, box(x, y0, z, x - way * t, y1, 0.0995), box(x, ledge + 0.001, 0.0995, x - way * t, y1, face), box(x - way * t, ledge + 0.001, face - t, x - way * 0.034, y1, face));
        for (const y of [Hd + 0.158, Hd + 0.186]) own.put(Brass, discAt(x - way * 0.02, y, 0.0082, face - t - 0.0012, face - t), discAt(x - way * 0.02, y, 0.0056, face - t - 0.0055, face - t, { segments: 6 }));
      }

      // The hoistway door's, over the hangers and back.
      const hall = new Part(root), [c, d] = width(Monxt.HatchPivot), high = Monxt.HatchPivot[1] + 2.6 * In, over = Hd + 0.282, mid = (c + d) / 2, back = kind.side && kind.panels > 1 ? -0.0355 : -0.068, z0 = HatchLock.box[0];
      hall.put(Zinc, box(mid - 0.036, high - 0.03, z0 - 0.0026, mid + 0.036, over, z0), box(mid - 0.036, over - 0.0028, back, mid + 0.036, over, z0));
      for (const x of [mid - 0.022, mid + 0.022]) hall.put(Brass, at(disc(0.0056, 0, 0.0045, { segments: 6 }).alongY(), x, over, -0.03), discAt(x, high + 0.014, 0.005, z0, z0 + 0.004, { segments: 6 }));
      hall.put(Zinc, tube([[c + 0.014, high - 0.002, 0.0145], [c + 0.014, high + 0.03, 0.0145], [c + 0.004, high + 0.075, 0.012], [c - 0.03, high + 0.13, 0.0], [c - 0.07, high + 0.14, -0.02], [c - 0.1, high + 0.14, back + 0.002]], 0.0065, 14),
               at(disc(0.0092, 0, 0.007, { segments: 6 }).alongY(), c + 0.014, high, 0.0145));
    }

    // Center-opening doors' other panels have keepers that don't move; a tongue
    // of each hangs before the rocker's hook, and a bridge on its end makes its
    // own contact.
    buildFixedKeepers(scene) {
      const [px, py] = Rocker.pivot, catchX = px + Rocker.hook + 0.04 + Play, low = py - 0.03 - Depth;
      const keeper = (door, pivot, { keeper: [k0, k1], head: [h0, h1] }, paint) => {
        const part = new Part(door).at(pivot[0], pivot[1]), out = (-HubX - pivot[0]) / In;
        part.put(paint, plate(own([[catchX + 0.55, 0.32], [catchX + 0.55, 0.92], [catchX - 1.4, 0.92], [catchX - 2.1, 0.2], [out - 0.6, 0.2], [out - 0.6, -0.55], [catchX - 1.9, -0.55], [catchX - 1.2, 0.32]]), k0, k1, { bevel: 0.0008 }));
        part.put(Insulator, plate(own([[catchX, low], [catchX + 0.62, low], [catchX + 0.7, low + 0.12], [catchX + 0.7, -0.55], [Second.bridge - 0.12, -0.5], [Second.bridge - 0.03, -0.42], [Second.bridge - 0.03, 0.68], [Second.bridge - 0.2, 0.98], [catchX - 0.55, 0.98], [catchX - 0.55, 0.26], [catchX, 0.16]]), h0, h1, { bevel: 0.0008 }));
        part.put(Copper, slab(Second.bridge - 0.034, -0.42, h0 + 0.0014, Second.bridge, 0.52, h1 - 0.0014, 0.0002));
        return part;
      };
      this.fixedCar = keeper(scene.carDoor[1], Monxt.CarPivot, CarLock, Aluminum);
      this.fixedHatch = keeper(scene.hatch[1], Monxt.HatchPivot, HatchLock, Zinc);
      // Each on a plate from its panel's hanger, or its clutch base.
      this.fixedHatch.put(Zinc, box(-0.26 - Monxt.HatchPivot[0], -0.022, 0.0054, -0.155 - Monxt.HatchPivot[0], 0.022, 0.0078), box(-0.215 - Monxt.HatchPivot[0], -0.014, 0.0078, -0.175 - Monxt.HatchPivot[0], 0.014, HatchLock.keeper[0]));
      for (const x of [-0.245, -0.165]) this.fixedHatch.put(Brass, discAt(x - Monxt.HatchPivot[0], 0, 0.0055, 0.0078, 0.012, { segments: 6 }));
      this.fixedCar.put(CarPlate, box(-HubX - Monxt.CarPivot[0] - 0.02, -0.012, CarLock.keeper[1], -HubX - Monxt.CarPivot[0] + 0.02, 0.012, Z.base[0]));
    }

    // The roller release, on the hoistway door's hanger: the fixed roller, the
    // release roller on its arm with its stop screw, the link to the keeper's
    // tail, and the key's rod hung from that.
    buildRelease(door) {
      const release = (this.release = new Part(door).at(HubX, HubY)), F = Fixed, [z0, z1] = Z.release, PW = this.kind.width;
      const slots = [0.96, -0.91].flatMap((y) => [[-0.46, 1.91], [2.62, 6.98]].map(([a, b]) => round(F + a, y - 0.14, F + b, y + 0.14, 0.135)));
      release.put(Aluminum, plate(round(F - 1.74, -1.37, F + 7.75, 1.37, 0.2), z0, z1, { holes: slots }), plate(links([F + 4.65, 1.2, 0.12], [F + 6.05, 1.2, 0.12], [F + 5.35, 1.75, 0.3]), z0, z1));
      const end = this.both ? 0.475 : PW - 0.09;
      release.put(Galvanized, box((F + 7.78) * In, -1.3 * In, z0 - 0.0002, end - HubX, 1.3 * In, z0 + 0.0024));
      const bolts = [[0.69, 0.96], [0.69, -0.91], [7.4, 0.96], [7.4, -0.91]].map(([x, y]) => [F + x, y, z1]);
      for (const x of [F + 8.2, (end - HubX) / In - 0.6]) for (const y of [0.96, -0.91]) bolts.push([x, y, z0 + 0.0024]);
      release.put(Brass, ...bolts.map(([x, y, z]) => bolt(x * In, y * In, z, 0.0048)));
      // What carries its far end, up from the door.
      release.put(Zinc, box((F + 6.9) * In, Hd - 0.03 - HubY, 0.0002, (F + 7.7) * In, 1.2 * In, z0 - 0.0002));

      const tire = (part, x, y, stud) => {
        const r = N.RollerRadius, [r0, r1] = Z.roller;
        part.put(Paint.RollerRed, at(lathe([[0.5 * r, r0], [r - 0.0016, r0], [r, r0 + 0.0016], [r, r1 - 0.0016], [r - 0.0016, r1], [0.5 * r, r1], [0.5 * r, r0]], 48), x, y));
        part.put(Olive, discAt(x, y, 0.52 * r, r0 - 0.0004, r1 + 0.0004));
        part.put(Bright, discAt(x, y, 0.0038, stud, r1 + 0.0024, { segments: 20 }));
      };
      tire(release, F * In, 0, z1);
      release.put(Aluminum, at(lathe([[0, z1 - 0.001], [0.0115, z1 - 0.001], [0.0078, z1 + 0.0035], [0.0078, Z.roller[0] - 0.0006], [0, Z.roller[0] - 0.0006]], 28), F * In, 0));

      // The release roller's arm, about its pivot below.
      const pivot = (this.armPivot = [F + 5.4, -1.64]), swing = (this.swing = new Part(release));
      swing.put(Aluminum, plate(links([0, 0, 0.27], [-0.4, 1.64, 0.3]), ...Z.releaseArm, { bevel: 0.001 }), plate(links([0, 0, 0.27], [-1.23, -0.91, 0.2]), ...Z.releaseArm, { bevel: 0.001 }), discAt(-0.4 * In, 1.64 * In, 0.0072, Z.releaseArm[1], Z.roller[0] - 0.0006),
                plate(links([-0.4, 1.64, 0.22], [0.02, 1.64, 0.14]), ...Z.releaseArm));
      swing.put(Zinc, disc(0.0048, z1, Z.releaseArm[1] + 0.0022), discAt(-1.23 * In, -0.91 * In, 0.0034, Z.releaseArm[0], Z.link[1] + 0.0016, { segments: 18 }));
      tire(swing, -0.4 * In, 1.64 * In, Z.releaseArm[1]);
      release.put(Aluminum, discAt(pivot[0] * In, pivot[1] * In, 0.0085, z0, Z.releaseArm[0]), box((F + 5.0) * In, -1.95 * In, z0, (F + 5.8) * In, -1.2 * In, z1));
      // The stop screw in its ear, and the nut that locks it.
      const ear = F + 6.62;
      release.put(Aluminum, slab(ear - 0.12, -0.34, z1 - 0.0005, ear + 0.12, 0.34, 0.0168));
      this.stop = new Part(release).put(Brass, at(disc(0.0028, 0, 0.034, { segments: 14 }).alongX(), 0, 0, 0.0128), at(disc(0.0052, 0, 0.0045, { segments: 6 }).alongX(), 0, 0, 0.0128), at(disc(0.0052, 0, 0.004, { segments: 6 }).alongX(), (ear + 0.14 - F - 5.0) * In - 0.0126, 0, 0.0128));
      this.returnLength = 0.95 * In;
      this.returnSpring = new Part(release).put(Zinc, coil(0.0034, 0.0005, this.returnLength, 9).alongX());

      // The keeper on its pivot by the fixed roller, and its short tail to the
      // link.
      const [kx, ky] = HatchLock.pivot;
      release.put(Aluminum, discAt(kx * In, ky * In, 0.0092, z1 - 0.0005, Z.bell[0]));
      release.put(Bright, discAt(kx * In, ky * In, 0.0042, z1, Z.bell[1] + 0.001));
      this.hatchKeeper = this.buildKeeper(release, HatchLock);
      this.tail = 0.59;
      this.hatchKeeper.put(Bronze, plate(links([0, 0, 0.36], [0, -this.tail, 0.2]), ...Z.bell));
      this.hatchKeeper.put(Zinc, discAt(0, -this.tail * In, 0.0032, Z.bell[0], Z.link[1] + 0.0014, { segments: 18 }));
      const tailAt = [kx, ky - this.tail], linkAt = [pivot[0] - 1.23, pivot[1] - 0.91];
      this.linkLength = hypot(linkAt[0] - tailAt[0], linkAt[1] - tailAt[1]);
      this.link = new Part(release).put(Zinc, plate(links([0, 0, 0.25], [this.linkLength, 0, 0.25]), ...Z.link));
      this.hung = 0.86;
      const hook = new Part(this.link.parent || release);
      this.rod = hook;
      const [x, y] = [-0.5, -1.72];
      hook.put(Aluminum, plate(links([0, 0, 0.23], [0, -1.6, 0.2]), Z.link[1] + 0.0004, Z.link[1] + 0.0034), slab(-0.82, -2.0, 0.0125, 0.2, -1.5, Z.link[1] + 0.0034));
      hook.put(Zinc, disc(0.0032, Z.link[0], Z.link[1] + 0.0048, { segments: 18 }), at(disc(0.0026, -6.84 * In, -0.55 * In, { segments: 14 }).alongY(), x * In, 0, 0.0185));
      hook.put(Insulator, disc(0.0062, Z.link[1] + 0.0034, Z.link[1] + 0.0042, { bore: 0.0033, segments: 20 }));
      hook.put(Zinc, at(disc(0.004, 0, 0.0012, { segments: 14 }).alongY(), x * In, -6.3 * In, 0.0185));

      // The rod's bracket on the door, and the spring that keeps it down.
      const d = -HubY;
      release.put(Galvanized, box((F - 0.17) * In, Hd - 0.09 + d, 0.0001, (F + 3.3) * In, Hd - 0.051 + d, 0.0026), box((F - 0.17) * In, Hd - 0.0925 + d, 0.0001, (F + 3.3) * In, Hd - 0.09 + d, 0.0235));
      for (const v of [0.4, 2.35]) release.put(Brass, bolt((F + v) * In, Hd - 0.063 + d, 0.0026, 0.0045));
      this.rodSpring = new Part(release);
      this.rodSpringLength = 0.0195;
      this.rodSpring.put(Zinc, coil(0.0042, 0.0005, this.rodSpringLength, 7).alongY());
      this.bracketFoot = Hd - 0.0925 + d;
    }

    // ---- Posing it. ----

    // A coil drawn along x, stretched between two points.
    static spanning(part, length, [x0, y0], [x1, y1], z = 0) {
      const l = hypot(x1 - x0, y1 - y0), c = (x1 - x0) / l, s = (y1 - y0) / l, k = l / length;
      part.local = [c * k, s * k, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x0, y0, z, 1];
    }

    pose(m, control, power) {
      const b = m.belt, S = this.kind.strike, a = N.Ear;

      // The belt and what turns with it.
      for (const p of this.pulleys) p.at(p.x, MotorY, 0, b.belt / Pulley);
      const gone = b.belt / Pitch, shift = (gone - floor(gone)) * Pitch;
      this.lower.at(shift, 0);
      this.upper.at(-shift, 0);
      for (const h of this.hitches) h.at(S + h.way * (HubX + N.HitchArm * sin(N.Folded) + b.belt), 0);

      // Each panel's lever, its rod and spring, and its locking arm.
      this.units.forEach((unit, i) => {
        const { way } = unit, lever = b.lever[i], lug = unit.lug;
        unit.lever.at(0, N.LeverUp, 0, way * lever);
        const x = lug[0] * In * cos(lever) - lug[1] * In * sin(lever), y = N.LeverUp + lug[0] * In * sin(lever) + lug[1] * In * cos(lever);
        const lean = way * (atan2(y - 6.98 * In, x + 2.03 * In));
        unit.rod.at(way * x, y, 0, lean);
        Monxt.spanning(unit.spring, unit.springLength, [way * -1.94 * In, 6.98 * In], [way * (x - 0.72 * In), y - 0.0004], 0.0562);
        unit.arm.at(way * -1.1 * In, 4.66 * In, 0, way * asin(N.armOver(m.car[i]) / (2.76 * In)));
      });

      // The clutch: one bar down and the other up, the cranks between the strip
      // and the sensing vane.
      const lever = b.lever[0], crank = N.crankFor(lever, b.down), bx = a * cos(lever), by = a * sin(lever);
      this.low.at(0, 0, 0, lever);
      this.bars[0].at(-bx, -by);
      this.bars[1].at(bx, by);
      this.cranks.forEach((part, i) => part.at(bx, by + this.pivots[i] * In, 0, -crank));
      this.strip.at(bx - a * cos(crank), by + a * sin(crank));
      const out = N.crankOut(crank), rise = N.CrankUp * cos(crank) - N.CrankOut * sin(crank) - N.CrankUp;
      this.sensing.at(bx + this.sensingFace * In + out, by + rise);
      this.carKeeper.at(CarLock.pivot[0] * In, CarLock.pivot[1] * In, 0, -N.keeperTurn(lever, b.down));

      // The roller release, its link and the keeper.
      const pivot = this.armPivot, turn = asin(min(1, m.u / (1.64 * In)));
      this.swing.at(pivot[0] * In, pivot[1] * In, 0, -turn);
      this.stop.at((Fixed + 5.17) * In + m.lockStroke, 0);
      const roller = [(pivot[0] - 0.4 * cos(turn) + 1.64 * sin(turn)) * In, (pivot[1] + 1.64 * cos(turn) + 0.4 * sin(turn)) * In];
      Monxt.spanning(this.returnSpring, this.returnLength, [(Fixed + 5.35) * In, 1.72 * In], [roller[0], roller[1] + 0.008], 0.0118);
      const lift = asin(min(1, m.hookLift / (3.3 * In)));
      const [kx, ky] = HatchLock.pivot;
      this.hatchKeeper.at(kx * In, ky * In, 0, -lift);
      const tail = [kx - this.tail * sin(lift), ky - this.tail * cos(lift)];
      const far = [pivot[0] - 1.23 * cos(turn) - 0.91 * sin(turn), pivot[1] - 0.91 * cos(turn) + 1.23 * sin(turn)];
      const angle = atan2(far[1] - tail[1], far[0] - tail[0]), hung = this.linkLength * this.hung;
      this.link.at(tail[0] * In, tail[1] * In, 0, angle);
      const at = [tail[0] + hung * cos(angle), tail[1] + hung * sin(angle)];
      this.rod.at(at[0] * In, at[1] * In);
      const collar = (at[1] - 6.3) * In;
      this.rodSpring.local = [1, 0, 0, 0, 0, (this.bracketFoot - collar - 0.0012) / this.rodSpringLength, 0, 0, 0, 0, 1, 0, (at[0] - 0.5) * In, collar + 0.0012, 0.0185, 1];

      this.poseLock(this.carBox, m.car, b.lift, abs(b.lift) / (3.3 * In));
      this.poseLock(this.hatchBox, m.hatch, m.hookLift, lift);

      this.poseBoard(m, control, power);
    }

    // The contacts of an interlock bear up on the bridge while it is over them,
    // and the rocker goes up behind the other keeper as the live one comes down
    // on it.
    poseLock(lock, [open, other], lift, turn) {
      const over = open < 0.02, low = Head.foot * In + lift;
      for (const { part, from, to } of lock.leaves) {
        const up = over ? min(ContactFree * In, low + (to - Head.middle) * In * -turn) : ContactFree * In;
        part.stretch([from * In, -0.8 * In, 0], [to * In, max(up, -0.75 * In) - 0.0004, 0]);
      }
      if (!lock.rocker) return;
      const pushed = open < 0.03 ? max(0, RockerDrop - lift / In) : 0, tilt = asin(((RockerDrop - pushed) * 0.66) / Rocker.tip);
      const [px, py] = Rocker.pivot;
      lock.rocker.at(px * In, py * In, 0, tilt);
      const bridge = Second.bridge * In - other;
      for (const { part, from, to } of lock.second) part.stretch([from[0] * In, from[1] * In, 0], [max(Second.free * In, bridge) + 0.0004, to * In, 0]);
    }

    // The board's lamps and the parameter unit's figures.
    poseBoard(m, c, power) {
      const show = (name, on) => { const l = this.lamps[`monxt ${name}`]; l.lit ??= l.color; l.glow = power && on ? 1 : 0; l.color = power && on ? l.lit : l.lit.map((v) => 0.07 + 0.12 * v); };
      const { state, zone } = c, opening = state === 'opening', closing = state === 'closing';
      show('open', c.request === 'open' || opening);
      show('close', c.request === 'close' && !opening);
      show('nudge', c.request === 'nudge' || c.nudging);
      show('heavy', false);
      show('DPM', c.fraction <= 0.075);
      show('REOPEN', c.reopen || c.reopening);
      show('STALL', state === 'stalled');
      show('EDGE', c.reopen);
      show('DCL', c.closeLimit);
      show('DOL', c.openLimit);
      show('CLOSE', closing && !c.nudging);
      show('NUDG', c.nudging);
      show('CLOSE SLOW', closing && (zone === 'SDC' || zone === 'FSC'));
      show('OPEN', opening);
      show('OPEN SLOW', opening && (zone === 'SDO' || zone === 'FSO'));
      show('HOLD', state === 'open' || state === 'closed' || state === 'stalled');
      show('FAULT', false);
      const hertz = Math.round(10 * abs(c.frequency)).toString().padStart(3, '0'), shapes = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
      this.point.visible = power;
      this.digits.forEach((segments, d) => {
        const lit = d === 0 && hertz[0] === '0' ? 0 : shapes[Number(hertz.at(-3 + d))];
        segments.forEach((part, k) => { part.visible = power && !!(lit & (1 << k)); });
      });
    }

    // ---- Its parts' names. ----

    labels(add, m, { close, fromCar, hidden }) {
      const b = m.belt, S = this.kind.strike, z = m.z, hub = S + HubX + m.car[0], level = HubY + z, inch = (v) => v * In;
      add('motor', this.motorX - 0.04, MotorY + 0.06 + z, fromCar ? 0.156 : 0.098);
      add('toothed belt', 0.4 * this.motorX + 0.6 * this.farX, MotorY + Pulley + z, Z.belt[0]);
      add('controls', (this.both ? -0.3 : this.motorX + 0.305) + 0.5, Hd + 0.48 + z, fromCar ? 0.17 : 0.096);
      if (!close) {
        const xh = S + m.hatch[0];
        if (!hidden) {
          add('clutch', hub + inch(1.2), level - inch(3.6), Z.vane[0]);
          add('roller release', xh + HubX + inch(Fixed + 7), HubY - inch(1), Z.release[1]);
        }
        add('car door interlock', S + Monxt.CarPivot[0] - inch(3), Monxt.CarPivot[1] + inch(2.4) + z, CarLock.box[0]);
        add('interlock', S + Monxt.HatchPivot[0] - inch(4), Monxt.HatchPivot[1] - inch(2.4), HatchLock.box[1]);
        return;
      }
      add('drive pulley', this.motorX, MotorY + z, Z.pulley[0]);
      add('idler and tensioner', this.farX, MotorY + z, Z.pulley[0]);
      const lever = b.lever[0], [hx, hy] = hitchAt(lever);
      add('belt hitch', hub + hx + 0.03, HubY + hy + 0.012 + z, Z.belt[0] - 0.005);
      add(m.gateSwitch ? 'car door contact: made' : 'car door contact: open', S + Monxt.CarPivot[0] + inch(-4.1), Monxt.CarPivot[1] + inch(-1.1) + z, CarLock.head[1], m.gateSwitch ? 'made' : 'open');
      add('car door keeper', hub + inch(CarLock.pivot[0] - 1.6), level + inch(CarLock.pivot[1]) + 0.6 * b.lift, CarLock.keeper[0]);
      add('car door interlock', S + Monxt.CarPivot[0] - inch(2.4), Monxt.CarPivot[1] + inch(2.4) + z, CarLock.box[0]);
      const px = S + HubX - inch(1.1 + 0.25) + N.ArmOver;
      add('unlock plate', px - 0.012, Hd + 0.18 + z, 0.095);
      if (!hidden) {
        const bx = N.Ear * cos(lever), by = N.Ear * sin(lever);
        add('lever', hub, level + N.LeverUp, 0.054);
        add('spring', hub - inch(1.3), level + inch(7), 0.053);
        add('closing vane', hub + N.ClosingFace - N.closingOut(lever), level - inch(2) - by, Z.vane[0]);
        add('sensing vane', hub + N.OpeningFace + N.sensingOut(lever, b.down), level - inch(1.6) + by, Z.vane[0]);
        add('crank', hub + bx + 0.012, level + by + inch(this.pivots[1]) + 0.006, Z.crank[0]);
        add('strip to the keeper', hub, level + inch(3.2) - b.down, Z.strip[0]);
        add(b.held[0] ? 'locking arm: holding' : 'locking arm', hub - inch(1.1), level + inch(3.6), Z.arm[1]);
        const xh = S + HubX + m.hatch[0];
        add('fixed roller', xh + N.FixedRoller, HubY - 0.006, Z.roller[1]);
        add('release roller', xh + N.ReleaseRoller + m.u, HubY + 0.006, Z.roller[1]);
        add('its stop screw', xh + inch(Fixed + 6.9), HubY, 0.0168);
        add('link', xh + inch(Fixed + 1.2), HubY - inch(1.55), Z.link[1]);
        add('key’s rod', xh + inch(Fixed + 2.93), HubY - inch(6), 0.021);
      }
      add('hoistway keeper', S + Monxt.HatchPivot[0] + m.hatch[0] - inch(1.6), Monxt.HatchPivot[1] + inch(0.4) + 0.5 * m.hookLift, HatchLock.keeper[1]);
      add('interlock', S + Monxt.HatchPivot[0] - inch(3), Monxt.HatchPivot[1] + inch(2.4), HatchLock.box[1]);
      add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', S + Monxt.HatchPivot[0] + inch(-4.1), Monxt.HatchPivot[1] + inch(-1.1), HatchLock.box[1], m.doorLock ? 'made' : 'open');
      if (this.both) add('rocker', S + Monxt.HatchPivot[0] + inch(Rocker.pivot[0]), Monxt.HatchPivot[1] + inch(Rocker.pivot[1]), HatchLock.box[1]);
      if (!m.inZone) add('car out of the unlocking zone', hub + N.OpeningFace, level + inch(z > 0 ? -3.7 : 3.7), 0.05, 'open');
    }
  };
})();
