'use strict';

// The door operators, drawn on the car's header: GAL's MOVFR, and the plainer
// one the Otis's center-opening doors came with in the Windows app.

// ---- GAL's MOVFR. ----
//
// Laid out as its installation manual has it: a galvanized plate on the car's
// header with everything on it, and at the plate's edge toward the hoistway
// the motor's belt to a big cast wheel and a roller chain from that wheel's
// shaft to the drive pulley, each stepping down six to one. The crank is a bar
// across the drive pulley's face, and connecting links run from it to the
// drive arms. The pulley's shaft goes back through a box to the cams the board
// reads. Its proportions are scaled from the manual's figures and photograph.
//
// It is drawn about the drive pulley's center, x running along the plate
// toward the motor.
const Movfr = (() => {
  const { box, disc, discAt, lathe, circle, rect, roundRect, hull, plate, tube, bolt, Shape } = Shapes;
  const { Paint, Lit, lamp, at, sector, belt, letters, lettersRound } = Look;
  const { Zinc, Bright, Aluminum, Rubber, Brass, Casting, Insulator, Tag, StopRed, GrayCast, Galvanized, ChainSteel, MotorPaint, WhitePlastic, BoardBlue,
          PlugGreen, KeyBlue, GrayPaint, DialInk, CarPaint, CarBracket, CarZinc } = Paint;
  const { cos, sin, PI, asin, atan2, hypot, abs } = Math;
  const In = 0.0254, Hd = Entrance.Height;

  // How deep things stand, from the links back to the box and cams.
  const Z = {
    link: [0.0775, 0.0835], arm: [0.0925, 0.1], wheel: [0.104, 0.122], web: [0.11, 0.1155], chain: 0.113, stop: [0.1235, 0.1385],
    belt: [0.127, 0.145], plate: [0.155, 0.409], box: [0.168, 0.288], cams: 0.3,
  };
  const PlateTop = -3.97 * In, PlateThick = 0.5 * In;
  const Header = PlateTop - PlateThick;

  // The chain: half-inch pitch, on a sprocket of 14 teeth and round the drive
  // pulley's rim, six times as far round.
  const Pitch = 0.5 * In, Teeth = 14, SprocketRadius = (Teeth * Pitch) / (2 * PI), ChainRadius = 6 * SprocketRadius, RimRadius = ChainRadius - 0.0045;
  const Wrap = 2 * Pitch;
  const loopLength = (apart) => {
    const lean = asin((ChainRadius - SprocketRadius) / apart);
    return ChainRadius * (PI + 2 * lean) + SprocketRadius * (PI - 2 * lean) + 2 * apart * cos(lean);
  };
  // Taken up, by its adjusting bolts, to a whole number of links: about 17.4
  // in. between the shafts.
  const ChainPairs = Math.round(loopLength(17.4 * In) / Wrap);
  const ShaftsApart = (() => {
    let lo = 0.4, hi = 0.5;
    for (let k = 0; k < 60; ++k) (loopLength((lo + hi) / 2) < ChainPairs * Wrap ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2));
    return lo;
  })();
  const WheelRadius = 6.45 * In, MotorPulley = WheelRadius / 6, Motor = [26 * In, 1.4 * In], MotorRadius = 0.084;

  // The stop rollers ride in slots near the rim, and one or the other meets
  // the fixed stop at either end.
  const StopAt = 5.2 * In, StopRadius = 0.0135, StopHalf = 0.005;

  const Leds = ['HSC', 'FSC', 'DCL', 'SSO', 'HSO', 'MSO', 'FSO', 'DOL', 'HOLD', 'NUDG', 'REOPEN', 'STALL', 'FREQ', 'DPM', 'FAULT', 'AUX'];
  const Inputs = ['CLOSE', 'OPEN', 'NUDG', 'HEAVY'];
  // The seven segments of a digit: from, to, on a grid 1 by 2.
  const Segments = [[0, 2, 1, 2], [1, 1, 1, 2], [1, 0, 1, 1], [0, 0, 1, 0], [0, 0, 0, 1], [0, 1, 0, 2], [0, 1, 1, 1]];
  const Digits = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

  return class Movfr {
    // Where the car door's track and header go with it.
    static rail(kind) { return Hd + (kind.side ? 0.185 : 0.2); }
    static shelf(kind) { return Hd + (kind.side ? 0.25 : 0.285); }
    static Arm = Z.arm;
    static Link = Z.link;

    constructor(car, kind, mechanism, cams) {
      this.kind = kind;
      this.arms = mechanism.arms;
      const [first] = this.arms;
      // The motor is toward the drive arm on a side-opening door, and to the
      // left on a center-opening one.
      this.way = kind.side ? 1 : -1;
      this.center = [kind.strike + first.pulley[0], Hd + first.pulley[1]];
      this.parts = [];
      this.lamps = {};
      const part = (parent) => { const p = new Part(parent); if (parent === car) this.parts.push(p); return p; };
      this.header = part(car);
      this.op = part(car).at(...this.center);
      this.buildHeader();
      this.buildFrame();
      this.buildWheels(mechanism);
      this.buildChain();
      this.buildCams(mechanism, cams);
      this.buildDrive();
      this.buildBoard();
      this.swings = this.arms.map((arm, i) => this.buildArm(part, car, arm, i === 0 ? 1 : -1));
    }

    lampFor(name, color) { return (this.lamps[name] = lamp(color)); }

    // The header: a plate along the track, stepped back at its top to pass
    // the wheels, and carrying the operator.
    buildHeader() {
      const { kind } = this, shelf = Movfr.shelf(kind), top = this.center[1] + Header, [x0, x1] = Movfr.span(kind);
      const back = kind.panels > 1 && kind.side ? 0.226 : 0.172;
      this.header.put(CarPaint, box(x0, Hd + 0.165, 0.112, x1, shelf + 0.006, 0.118), box(x0, shelf, 0.118, x1, shelf + 0.006, back),
                      box(x0, shelf + 0.006, 0.166, x1, top, 0.172), box(x0, top - 0.006, 0.172, x1, top, 0.21));
    }
    // From end to end of the car door's track.
    static span(kind) { return kind.side ? [kind.strike - 0.09, kind.strike + kind.travel + kind.width + (kind.panels > 1 ? 0.07 : 0.05)] : [-1.27, 1.27]; }

    // The plate, the box the drive pulley's shaft runs in, the bearing stand,
    // and the motor on its slotted rails.
    buildFrame() {
      const { op, way, kind } = this, x = (v) => way * v;
      const [near, far] = kind.side ? [-8.75 * In, 37.19 * In] : [-9.25 * In, 35.5 * In];
      this.plateEnds = [near, far];
      op.put(Galvanized, box(x(near), PlateTop - PlateThick, Z.plate[0], x(far), PlateTop, Z.plate[1], 0.0015));
      for (const v of [near + 0.03, 0.105, 0.53, far - 0.03]) for (const z of [0.176, 0.385]) if (!kind.side || v < 0.6 || z > 0.3) op.put(Zinc, at(new Shape().add(disc(0.0085, 0, 0.002), disc(0.0065, 0.002, 0.008, { segments: 6 })).alongY(), x(v), PlateTop, z));

      // The box, open toward the plate, and the shaft through it.
      const [z0, z1] = Z.box, top = 0.074, half = 0.074;
      op.put(Galvanized, box(-half, PlateTop, z0, half, top, z0 + 0.004), box(-half, PlateTop, z1 - 0.004, half, top, z1), box(-half, top - 0.004, z0, half, top, z1),
             box(-half, PlateTop, z0 + 0.004, -half + 0.004, top - 0.004, z1 - 0.004), box(half - 0.004, PlateTop, z0 + 0.004, half, top - 0.004, z1 - 0.004));
      for (const side of [-1, 1]) op.put(Galvanized, box(side * half, PlateTop, z0, side * (half + 0.024), PlateTop + 0.004, z1));
      op.put(GrayCast, disc(0.034, z0 - 0.009, z0), disc(0.034, z1, z1 + 0.008));
      for (let k = 0; k < 4; ++k) op.put(Zinc, bolt(0.025 * cos(PI / 4 + (k * PI) / 2), 0.025 * sin(PI / 4 + (k * PI) / 2), z1 + 0.008, 0.0035));
      op.put(Tag, box(-0.052, 0.047, z1, 0.052, 0.07, z1 + 0.0006, 0.0001));
      op.put(DialInk, letters('MOVFR', 0, 0.0585, 0.014, z1 + 0.0005, z1 + 0.0009));

      // The intermediate shaft's cast stand: two bearings on one foot.
      const sx = x(ShaftsApart), foot = PlateTop + 0.012;
      for (const [a, b] of [[0.166, 0.188], [0.236, 0.258]])
        op.put(GrayCast, plate(hull([[sx, 0, 0.027], [sx - 0.047, foot, 0.006], [sx + 0.047, foot, 0.006]]), a, b, { bevel: 0.002, holes: [circle(sx, 0, 0.0096, 24)] }));
      op.put(GrayCast, box(sx - 0.062, PlateTop, 0.16, sx + 0.062, PlateTop + 0.012, 0.264, 0.003), box(sx - 0.007, PlateTop + 0.01, 0.186, sx + 0.007, -0.022, 0.238));
      for (const s of [-1, 1]) op.put(Zinc, at(disc(0.0065, 0, 0.0065, { segments: 6 }).alongY(), sx + s * 0.054, PlateTop + 0.012, 0.212));

      // The motor, on two saddle rails with slots to draw the belt up.
      const [mx, my] = [x(Motor[0]), Motor[1]];
      for (const z of [0.205, 0.33]) {
        op.put(Galvanized, plate(roundRect(mx - 0.115, PlateTop, mx + 0.115, PlateTop + 0.034, 0.003), z - 0.003, z + 0.003, { holes: [-0.075, 0.075].map((v) => roundRect(mx + v - 0.022, PlateTop + 0.015, mx + v + 0.022, PlateTop + 0.022, 0.0034, 4)) }),
               box(mx - 0.115, PlateTop + 0.031, z - 0.016, mx + 0.115, PlateTop + 0.034, z + 0.003));
        op.put(MotorPaint, box(mx - 0.062, PlateTop + 0.034, z - 0.016, mx + 0.062, my - 0.06, z + 0.002, 0.003));
      }
      const fins = [];
      for (let k = 0; k < 36; ++k) for (const [r, d] of [[0.077, 0.1], [MotorRadius, 0.34], [MotorRadius, 0.6], [0.077, 0.86]]) {
        const a = (2 * PI * (k + d)) / 36;
        fins.push([mx + r * cos(a), my + r * sin(a)]);
      }
      op.put(MotorPaint, plate(fins, 0.184, 0.35, { crease: 0.1 }), at(lathe([[0, 0.35], [0.0835, 0.35], [0.0835, 0.372], [0.074, 0.386], [0, 0.386]], 48), mx, my), box(mx - 0.04, my + MotorRadius - 0.01, 0.225, mx + 0.04, my + MotorRadius + 0.034, 0.305, 0.004));
      op.put(Aluminum, at(lathe([[0, 0.158], [0.03, 0.158], [0.036, 0.166], [0.079, 0.172], [0.0835, 0.176], [0.0835, 0.184], [0, 0.184]], 48), mx, my));
      op.put(Bright, discAt(mx, my, 0.0079, 0.124, 0.16));
    }

    // The drive pulley with its crank, the intermediate wheel and sprocket,
    // and the motor's pulley, each turned with its shaft.
    buildWheels(mechanism) {
      const { op, way } = this, [first, second] = this.arms;
      // A cast wheel: a rim, a web with four round holes, and a hub.
      const cast = (r, [z0, z1], [w0, w1], holes) =>
        lathe([[r - 0.013, z0], [r - 0.001, z0], [r, z0 + 0.001], [r, z1 - 0.001], [r - 0.001, z1], [r - 0.013, z1], [r - 0.013, z0]], 80)
          .add(plate(circle(0, 0, r - 0.012, 80), w0, w1, { holes, bevel: 0.0008 }));
      const round = (from, radius, hole, n = 4) => Array.from({ length: n }, (_, k) => { const a = from + (2 * PI * k) / n; return circle(radius * cos(a), radius * sin(a), hole, 26); });

      const pulley = (this.pulley = new Part(op));
      // Where the stop rollers go for the travel these doors have, seen in the
      // pulley as the crank's end is at 0.
      this.stopAngle = this.way * -0.27 * PI;
      const room = 2 * asin((StopRadius + StopHalf) / (2 * StopAt));
      const { phiShut, psiStop } = mechanism;
      const rollers = [this.stopAngle + room - phiShut, this.stopAngle - room - phiShut - psiStop];
      const across = second ? atan2(second.crank * sin(PI - second.crankShut - phiShut), second.crank * cos(PI - second.crankShut - phiShut)) : PI;
      pulley.put(GrayCast, cast(RimRadius, Z.wheel, Z.web, [...round(PI / 4, 0.083, 0.031), ...rollers.map((a) => sector(StopAt - 0.0045, StopAt + 0.0045, a - 0.26, a + 0.26, 14))]),
                 disc(0.03, 0.1015, 0.124, { bevel: 0.002 }));
      // The crank: a bar across the pulley's face, with a row of holes to set
      // its throw by, a link's pin at the clutch side's end and, on
      // center-opening doors, the other link's at the far one.
      const [c0, c1] = Z.arm, throws = [];
      for (let r = 0.055; r < first.crank - 0.02; r += 0.0254) throws.push(circle(r, 0, 0.0048, 14));
      const far = second ? [second.crank * cos(across), second.crank * sin(across)] : [-2.6 * In, 0];
      if (second) for (let r = 0.055; r < second.crank - 0.02; r += 0.0254) throws.push(circle(r * cos(across), r * sin(across), 0.0048, 14));
      pulley.put(Aluminum, plate(hull([[first.crank, 0, 0.0175], [...far, 0.0175]]), c0, c1, { bevel: 0.001, holes: throws }));
      const pin = (px, py) => {
        pulley.put(Zinc, discAt(px, py, 0.0062, Z.link[0] - 0.002, c1 + 0.003), discAt(px, py, 0.0125, Z.link[1], c0));
        pulley.put(Brass, discAt(px, py, 0.0095, Z.link[0] - 0.0052, Z.link[0] - 0.0004, { segments: 6 }));
      };
      pin(first.crank, 0);
      if (second) pin(...far);
      for (const r of [0.0425, -0.0425]) pulley.put(Zinc, discAt(r, 0, 0.0075, c0 - 0.0045, c0, { segments: 6 }));
      pulley.put(Bright, disc(0.0127, c0 - 0.002, 0.34));
      pulley.put(Zinc, disc(0.0165, c0 - 0.007, c0, { segments: 6 }));
      // What it says at the top, seen from the hoistway, at either end.
      pulley.put(Casting, lettersRound('CLOSED', RimRadius - 0.0066, 0.0085, Z.wheel[0] - 0.0005, Z.wheel[0] + 0.0004).turnZ(-phiShut),
                 lettersRound('OPEN', RimRadius - 0.0066, 0.0085, Z.wheel[0] - 0.0005, Z.wheel[0] + 0.0004).turnZ(-phiShut - psiStop));
      // The stop rollers, and the stop on its post.
      for (const a of rollers) {
        const [rx, ry] = [StopAt * cos(a), StopAt * sin(a)];
        pulley.put(Zinc, discAt(rx, ry, 0.0043, Z.web[0] - 0.006, Z.stop[1] + 0.002), discAt(rx, ry, 0.0082, Z.web[0] - 0.005, Z.web[0], { segments: 6 }), discAt(rx, ry, 0.0082, Z.web[1], Z.stop[0]));
        pulley.put(Rubber, discAt(rx, ry, StopRadius, ...Z.stop, { bore: 0.0043, bevel: 0.0015 }));
      }
      const [px, py] = [StopAt * cos(this.stopAngle), StopAt * sin(this.stopAngle)];
      op.put(StopRed, plate(rect(StopAt - 0.017, -StopHalf, StopAt + 0.017, StopHalf), Z.stop[0] + 0.001, Z.stop[1] + 0.0035).turnZ(this.stopAngle));
      op.put(Zinc, box(px - 0.013, PlateTop - PlateThick, Z.stop[1] + 0.0035, px + 0.013, py + 0.016, Z.plate[0]), bolt(px, py, Z.plate[0], 0.005));

      // The intermediate shaft: the big belt wheel, and the sprocket before
      // it.
      const wheel = (this.intermediate = new Part(op).at(way * ShaftsApart, 0));
      wheel.put(GrayCast, cast(WheelRadius, Z.belt, [Z.belt[0] + 0.006, Z.belt[0] + 0.0115], round(PI / 4, 0.09, 0.034)), disc(0.026, Z.belt[0] - 0.002, Z.belt[1] + 0.012, { bevel: 0.002 }));
      const teeth = [];
      for (let k = 0; k < Teeth; ++k) for (const [r, d] of [[SprocketRadius - 0.0042, -0.27], [SprocketRadius + 0.0042, -0.09], [SprocketRadius + 0.0042, 0.09], [SprocketRadius - 0.0042, 0.27]]) {
        const a = (2 * PI * (k + d)) / Teeth;
        teeth.push([r * cos(a), r * sin(a)]);
      }
      wheel.put(ChainSteel, plate(teeth, Z.chain - 0.0022, Z.chain + 0.0022, { crease: 0.3 }), disc(0.019, Z.chain - 0.0095, Z.belt[0] - 0.002));
      wheel.put(Bright, disc(0.0095, Z.chain - 0.016, 0.27));
      wheel.put(Casting, box(-0.0024, 0.007, Z.chain - 0.0102, 0.0024, 0.0135, Z.chain - 0.0092, 0.0002));

      // The motor's pulley and the belt.
      this.motorPulley = new Part(op).at(way * Motor[0], Motor[1]);
      this.motorPulley.put(Aluminum, disc(MotorPulley - 0.001, ...Z.belt), disc(MotorPulley + 0.004, Z.belt[0], Z.belt[0] + 0.002), disc(MotorPulley + 0.004, Z.belt[1] - 0.002, Z.belt[1]));
      this.motorPulley.put(Casting, box(-0.002, 0.009, Z.belt[0] - 0.0012, 0.002, 0.021, Z.belt[0] + 0.0002, 0.0002));
      op.put(Rubber, belt([way * ShaftsApart, 0], WheelRadius, [way * Motor[0], Motor[1]], MotorPulley, Z.belt[0] + 0.0035, Z.belt[1] - 0.0035));
    }

    // The roller chain, in four runs: round the drive pulley, along, round
    // the sprocket and back. Each run is carried on by up to a pair of links
    // and set back again, so together they go round and round.
    buildChain() {
      const run = new Part(this.op).at(0, 0, 0, this.way > 0 ? 0 : PI), apart = ShaftsApart;
      const lean = asin((ChainRadius - SprocketRadius) / apart), straight = apart * cos(lean), up = PI / 2 - lean;
      const round = (r) => (s) => [r * cos(s / r), r * sin(s / r)];
      const on = (r, a) => [r * cos(a), r * sin(a)];
      const [fromBig, toSmall] = [on(ChainRadius, -up), on(SprocketRadius, -up)];
      const along = [cos(PI / 2 - up), sin(PI / 2 - up)], back = [-cos(lean), sin(lean)];
      const smallTop = on(SprocketRadius, up);
      // Each: its length, where a pin so far along it stands, and about what
      // it turns, or along what it slides.
      const runs = [
        { length: ChainRadius * (PI + 2 * lean), at: (s) => round(ChainRadius)(s + ChainRadius * up), move: (part, s) => part.at(0, 0, 0, s / ChainRadius) },
        { length: straight, at: (s) => [fromBig[0] + along[0] * s, fromBig[1] + along[1] * s], move: (part, s) => part.at(along[0] * s, along[1] * s) },
        { length: SprocketRadius * (PI - 2 * lean), at: (s) => round(SprocketRadius)(s - SprocketRadius * up), move: (part, s) => part.at(apart, 0, 0, s / SprocketRadius) },
        { length: straight, at: (s) => [apart + smallTop[0] + back[0] * s, smallTop[1] + back[1] * s], move: (part, s) => part.at(back[0] * s, back[1] * s) },
      ];
      const side = (a, b, z0, z1) => plate(hull([[0, 0, 0.0047], [hypot(b[0] - a[0], b[1] - a[1]), 0, 0.0047]], 10), z0, z1, { bevel: 0.0002 }).turnZ(atan2(b[1] - a[1], b[0] - a[0])).move(...a);
      let from = 0;
      this.chain = runs.map(({ length, at: place, move }) => {
        const part = new Part(run), shape = new Shape(), z = Z.chain;
        for (let k = Math.ceil(from / Wrap - 1e-9); k * Wrap < from + length - 1e-9; ++k) {
          const s = k * Wrap - from, [a, b, c] = [place(s), place(s + Pitch), place(s + Wrap)];
          for (const [z0, z1] of [[-0.0046, -0.0038], [0.0038, 0.0046]]) shape.add(side(a, b, z + z0, z + z1));
          for (const [z0, z1] of [[-0.0036, -0.0028], [0.0028, 0.0036]]) shape.add(side(b, c, z + z0, z + z1));
          for (const p of [a, b]) shape.add(discAt(...p, 0.0038, z - 0.0028, z + 0.0028, { segments: 8 }));
        }
        part.put(ChainSteel, shape);
        from += length;
        return { part, move };
      });
    }

    // The cams behind the box, in their order from the hallway, each a disk
    // whose raised part is in its sensor while that cam is made.
    buildCams(mechanism, cams) {
      const { op } = this, { phiShut, psiOpen, psiStop } = mechanism, over = 0.12;
      const spans = [[0, cams.slowStart], [cams.finalOpen, 1], [cams.mediumOpen, 1], [cams.openLimit, 1], [0, cams.finalClose], [0, cams.closeLimit + (cams.finalClose - cams.closeLimit) * 0.08], [0, cams.closeLimit]];
      const sensor = -PI / 2;
      this.camDisks = new Part(op);
      spans.forEach(([from, to], k) => {
        const z = Z.cams + 0.0068 * k;
        // Past either end the cam stays made.
        const a = sensor - phiShut - (to === 1 ? psiStop + over : to * psiOpen), b = sensor - phiShut - (from === 0 ? -over : from * psiOpen);
        this.camDisks.put(Insulator, disc(0.027, z, z + 0.0014), plate([...Look.arc(0.0405, a, b, 20), ...Look.arc(0.02, b, a, 10)], z, z + 0.0014, { bevel: 0.0002 }));
        this.camDisks.put(Zinc, disc(0.0175, z + 0.0014, z + 0.0066, { segments: 6 }));
        op.put(Insulator, box(-0.007, -0.05, z - 0.0021, 0.007, -0.031, z - 0.0007), box(-0.007, -0.05, z + 0.0021, 0.007, -0.031, z + 0.0035));
      });
      op.put(Insulator, box(-0.012, -0.056, Z.cams - 0.004, 0.012, -0.048, Z.cams + 0.05));
      op.put(Galvanized, box(-0.02, PlateTop, Z.cams + 0.05, 0.02, -0.046, Z.cams + 0.053), box(-0.02, -0.0585, Z.box[1], 0.02, -0.056, Z.cams + 0.053));
    }

    // The drive: a white box with a display and keys, behind the chain.
    buildDrive() {
      const { op, way } = this, x = way * 0.215, half = 0.046, low = PlateTop + 0.004, high = low + 0.168, face = 0.325;
      op.put(WhitePlastic, box(x - half, low, 0.2, x + half, high, face, 0.004));
      op.put(GrayPaint, box(x - half - 0.004, low, 0.19, x + half + 0.004, high + 0.006, 0.2));
      for (let k = 0; k < 7; ++k) for (const s of [-1, 1]) op.put(DialInk, box(x + s * half - 0.0004, low + 0.03 + 0.016 * k, 0.225, x + s * half + 0.0004, low + 0.037 + 0.016 * k, 0.3, 0.0001));
      op.put(DialInk, box(x - 0.033, high - 0.05, face - 0.0005, x + 0.033, high - 0.014, face + 0.001, 0.0004));
      const glow = (this.digitGlow = lamp([1, 0.2, 0.08]));
      this.digits = [0, 1, 2].map((d) => Segments.map(([x0, y0, x1, y1]) => {
        const size = 0.0105, ox = x - 0.024 + 0.0175 * d, oy = high - 0.0425, length = hypot(x1 - x0, y1 - y0) * size;
        const s = plate(rect(0.0009, -0.0009, length - 0.0009, 0.0009), face + 0.0009, face + 0.0016, { bevel: 0.0001 }).turnZ(atan2(y1 - y0, x1 - x0)).move(ox + x0 * size, oy + y0 * size);
        return new Part(op).put(glow, s);
      }));
      // The point before the last digit.
      this.point = new Part(op).put(glow, box(x - 0.024 + 0.0145 + 0.0175 - 0.0009, high - 0.0436, face + 0.0009, x - 0.024 + 0.0145 + 0.0175 + 0.0009, high - 0.0418, face + 0.0016, 0.0001));
      for (let row = 0; row < 3; ++row) for (let k = 0; k < 3; ++k)
        op.put(row === 2 && k === 0 ? Tag : KeyBlue, box(x - 0.031 + 0.0225 * k, high - 0.075 - 0.0165 * row, face - 0.0005, x - 0.0135 + 0.0225 * k, high - 0.0635 - 0.0165 * row, face + 0.0022, 0.0008));
      op.put(PlugGreen, box(x - 0.036, low + 0.006, face - 0.006, x + 0.036, low + 0.02, face + 0.005, 0.0008));
      // Conduit from the motor, and on to the gate switch.
      const m = [way * Motor[0], Motor[1]];
      op.put(GrayPaint, tube([[m[0] - way * 0.041, m[1] + MotorRadius + 0.012, 0.27], [m[0] - way * 0.07, m[1] + MotorRadius + 0.014, 0.275], [m[0] - way * 0.115, m[1] + 0.07, 0.292], [m[0] - way * 0.15, 0.03, 0.3],
                              [m[0] - way * 0.19, -0.035, 0.302], [m[0] - way * 0.25, -0.075, 0.292], [x + way * (half + 0.03), -0.082, 0.28], [x + way * half, -0.082, 0.28]], 0.0075, 12));
    }

    // The control board on its standoffs: relays, inputs, plug, and the lamps
    // that say what it is doing.
    buildBoard() {
      const { op, way } = this, near = this.plateEnds[0], x = way * (near + 0.066), low = PlateTop + 0.012, high = low + 0.2, w = 0.066, z = 0.302;
      op.put(Galvanized, box(x - w - 0.006, PlateTop, z - 0.022, x + w + 0.006, high + 0.006, z - 0.019), box(x - w - 0.006, PlateTop, z - 0.022, x + w + 0.006, PlateTop + 0.003, z + 0.03));
      op.put(BoardBlue, box(x - w, low, z, x + w, high, z + 0.0018, 0.0003));
      for (const a of [-1, 1]) for (const b of [low + 0.006, high - 0.006]) op.put(Zinc, discAt(x + a * (w - 0.006), b, 0.003, z - 0.019, z + 0.0045, { segments: 12 }));
      const face = z + 0.0018;
      for (let k = 0; k < 5; ++k) op.put(Insulator, box(x - w + 0.01 + 0.0235 * k, low + 0.03, face, x - w + 0.0295 + 0.0235 * k, low + 0.062, face + 0.017, 0.0008));
      op.put(PlugGreen, box(x - w + 0.008, low + 0.006, face, x + w - 0.008, low + 0.022, face + 0.013, 0.0008));
      for (let k = 0; k < 14; ++k) op.put(Zinc, discAt(x - w + 0.0135 + 0.0081 * k, low + 0.014, 0.0024, face + 0.0125, face + 0.0136, { segments: 10 }));
      Inputs.forEach((name, k) => {
        const left = x - w + 0.009 + 0.0295 * k;
        op.put(Tag, box(left, low + 0.07, face, left + 0.0235, low + 0.094, face + 0.011, 0.0006));
        op.put(this.lampFor(`in ${name}`, Lit.Red), discAt(left + 0.0118, low + 0.087, 0.0024, face + 0.0105, face + 0.0125, { segments: 14 }));
      });
      op.put(Insulator, box(x - 0.017, low + 0.103, face, x + 0.017, low + 0.124, face + 0.003, 0.0003), box(x + 0.028, low + 0.104, face, x + 0.044, low + 0.12, face + 0.0028, 0.0003));
      Leds.forEach((name, k) => {
        op.put(this.lampFor(name, Lit.Red), discAt(x - w + 0.0135 + 0.015 * (k % 8), high - 0.03 - 0.017 * Math.floor(k / 8), 0.0027, face, face + 0.0042, { bevel: 0.0012, segments: 14 }));
      });
      for (const v of [-0.045, -0.032]) op.put(Zinc, discAt(x + v, low + 0.112, 0.0035, face, face + 0.004, { segments: 6 }), discAt(x + v, low + 0.113, 0.0014, face + 0.004, face + 0.012, { segments: 10 }));
    }

    // A drive arm on its pivot, the connecting link to it from the crank, and
    // the clutch link at its lower end's pin. The left one is the right one
    // mirrored.
    buildArm(part, car, arm, way) {
      const { kind } = this, px = kind.strike + way * arm.pivot[0], py = Hd + arm.pivot[1], [z0, z1] = Z.arm;
      if (arm.kind === 'side') {
        // It stands on the plate, over the header, on a tall support.
        const base = this.center[1] + PlateTop, support = part(car);
        support.put(Galvanized, plate([[px - 0.06, base], [px + 0.06, base], [px + 0.036, py + 0.036], [px - 0.036, py + 0.036]], 0.166, 0.172), box(px - 0.06, base, 0.172, px + 0.06, base + 0.005, 0.25),
                    plate([[base + 0.005, 0.172], [base + 0.005, 0.245], [py - 0.03, 0.172]], px - 0.003, px + 0.003).alongX());
        support.put(GrayCast, discAt(px, py, 0.022, 0.1055, 0.166, { bevel: 0.002 }));
        for (const s of [-1, 1]) support.put(Zinc, at(new Shape().add(disc(0.0085, 0, 0.002), disc(0.0065, 0.002, 0.008, { segments: 6 })).alongY(), px + 0.042 * s, base + 0.005, 0.225));
      } else {
        const bracket = part(car).put(CarBracket, plate(roundRect(px - 0.05, py - 0.045, px + 0.05, py + 0.045, 0.006), 0.1055, 0.112));
        bracket.put(CarZinc, ...[-0.036, 0.036].flatMap((a) => [-0.031, 0.031].map((b) => discAt(px + a, py + b, 0.0055, 0.102, 0.1055, { segments: 6 }))));
      }
      const swing = part(car), end = arm.upper;
      swing.put(Aluminum, plate(hull([[-arm.lower, 0, 0.0165], [0, 0, 0.026], ...(end > 0 ? [[end, 0, 0.0155]] : [])]), z0, z1, { bevel: 0.001 }));
      swing.put(Zinc, disc(0.021, z1, 0.1056), disc(0.016, z0 - 0.0045, z0), discAt(end, 0, 0.0062, Z.link[0] - 0.002, z1 + 0.002), discAt(end, 0, 0.0125, Z.link[1], z0));
      swing.put(Brass, discAt(-arm.lower, 0, 0.011, z0 - 0.0006, z1 + 0.0006), disc(0.0085, z0 - 0.008, z0 - 0.0045, { segments: 6 }), discAt(end, 0, 0.0095, Z.link[0] - 0.0052, Z.link[0] - 0.0004, { segments: 6 }));

      // The connecting link: two bars lapped and bolted, to set its length.
      const link = part(car), l = arm.link, [k0, k1] = Z.link, mid = (k0 + k1) / 2;
      const bar = (from, to, a, b) => plate(hull([[from, 0, 0.0125], [to, 0, 0.0125]]), a, b, { holes: [roundRect(0.5 * l - 0.075, -0.0034, 0.5 * l + 0.075, 0.0034, 0.0033, 4)] });
      link.put(Zinc, bar(0, 0.5 * l + 0.09, k0 + 0.0001, mid - 0.0001), bar(0.5 * l - 0.09, l, mid + 0.0001, k1 - 0.0001));
      for (const v of [-0.05, 0.05]) link.put(Brass, discAt(0.5 * l + v, 0, 0.0075, k0 - 0.0045, k0 + 0.0001, { segments: 6 }), discAt(0.5 * l + v, 0, 0.0075, k1 - 0.0001, k1 + 0.0016, { segments: 6 }));

      return { arm, way, swing, link, pivot: [px, py] };
    }

    // The plain bracket and link on a door the clutch isn't on, or that has no
    // clutch: the link's part, turned about the bracket's pin.
    static buildDoorLink(door, arm, way, visible) {
      const x = way * arm.hubAt, y = Hd - arm.hubDown, bracket = new Part(door), link = new Part(door).at(x, y);
      bracket.put(CarZinc, box(x - 0.045, y - 0.05, 0.121, x + 0.045, y + 0.05, 0.125), box(x - 0.02, y - 0.05, 0.1, x + 0.02, y - 0.046, 0.121), box(x - 0.02, y + 0.046, 0.1, x + 0.02, y + 0.05, 0.121), box(x - 0.02, y - 0.05, 0.096, x + 0.02, y + 0.05, 0.1),
                  ...[-0.034, 0.034].flatMap((a) => [-0.036, 0.036].map((b) => discAt(x + a, y + b, 0.0055, 0.117, 0.121, { segments: 6 }))));
      link.put(Aluminum, plate(hull([[0, 0, 0.015], [arm.clutchLink, 0, 0.0125]]), 0.0868, 0.0918, { bevel: 0.001 }));
      link.put(Zinc, disc(0.0062, 0.084, 0.0962), discAt(arm.clutchLink, 0, 0.0062, 0.086, 0.1022));
      link.put(Brass, disc(0.0105, 0.0812, 0.0866, { segments: 6 }), at(bolt(0, 0, 0.1022, 0.0055), arm.clutchLink, 0));
      visible.push(bracket, link);
      return link;
    }

    get visible() { return this.op.visible; }
    set visible(on) { for (const part of this.parts) part.visible = on; }

    // Everything as the mechanism and the board have it.
    pose(mechanism, control, power) {
      const phi = mechanism.crankAngle, S = this.kind.strike;
      this.pulley.at(0, 0, 0, phi);
      this.camDisks.at(0, 0, 0, phi);
      const fast = 6 * phi;
      this.intermediate.at(this.way * ShaftsApart, 0, 0, fast);
      this.motorPulley.at(this.way * Motor[0], Motor[1], 0, 6 * fast);
      const far = (phi * ChainRadius) / Wrap, shift = (far - Math.floor(far)) * Wrap;
      for (const { part, move } of this.chain) move(part, shift);

      for (const { arm, way, swing, link, pivot } of this.swings) {
        arm.turn(mechanism.psi);
        const lean = way > 0 ? arm.lean : PI - arm.lean, crank = arm.crankShut + arm.way * mechanism.psi;
        const tip = [S + way * (arm.pulley[0] + arm.crank * cos(crank)), Hd + arm.pulley[1] + arm.crank * sin(crank)];
        const top = [pivot[0] + arm.upper * cos(lean), pivot[1] + arm.upper * sin(lean)];
        swing.at(...pivot, 0, lean);
        link.at(...tip, 0, atan2(top[1] - tip[1], top[0] - tip[0]));
      }

      // The board's lamps, and the drive's display.
      const show = (name, on) => { this.lamps[name].glow = power && on ? 1 : 0; this.lamps[name].color = power && on ? Lit.Red : [0.22, 0.03, 0.025]; };
      const { state, zone } = control;
      for (const name of ['HSC', 'FSC', 'SSO', 'HSO', 'MSO', 'FSO']) show(name, zone === name && (state === 'opening' || state === 'closing'));
      show('DCL', control.closeLimit);
      show('DOL', control.openLimit);
      show('HOLD', state === 'open' || state === 'closed' || state === 'stalled');
      show('NUDG', control.nudging);
      show('REOPEN', control.reopen || control.reopening);
      show('STALL', state === 'stalled');
      show('DPM', control.fraction <= control.cams.closeLimit * 1.6);
      for (const name of ['FREQ', 'FAULT', 'AUX', 'in HEAVY']) show(name, false);
      show('in OPEN', control.request === 'open' || state === 'opening');
      show('in CLOSE', control.request === 'close' && state !== 'opening');
      show('in NUDG', control.request === 'nudge' || control.nudging);
      const hertz = Math.round(10 * abs(control.frequency)).toString().padStart(3, '0');
      this.digitGlow.glow = 1;
      this.point.visible = power;
      this.digits.forEach((segments, d) => {
        const lit = d === 0 && hertz[0] === '0' ? 0 : Digits[Number(hertz.at(-3 + d))];
        segments.forEach((part, k) => { part.visible = power && !!(lit & (1 << k)); });
      });
    }

    // The names of its parts, from afar and close up.
    // From the car, what is behind its plate goes unnamed.
    labels(add, mechanism, { close, fromCar }) {
      const side = this.kind.side, [cx, cy] = this.center, x = (v) => cx + this.way * v, z = mechanism.z;
      const [{ arm, link, pivot }] = this.swings;
      const lean = arm.lean, tip = [link.local[12], link.local[13]], ends = [pivot[0] + arm.upper * cos(lean), pivot[1] + arm.upper * sin(lean)];
      add('motor', x(Motor[0]), cy + Motor[1] + 0.06 + z, 0.3);
      add('drive pulley', cx - this.way * 0.07, cy + 0.145 + z, Z.wheel[0]);
      if (!fromCar) add('crank arm', cx + 0.75 * arm.crank * cos(mechanism.crankAngle), cy + 0.75 * arm.crank * sin(mechanism.crankAngle) + z, Z.arm[0]);
      if (!fromCar || !side) add('connecting link', 0.25 * tip[0] + 0.75 * ends[0], 0.25 * tip[1] + 0.75 * ends[1] + z, Z.link[0]);
      add('drive arm', pivot[0] - 0.62 * arm.lower * cos(lean), pivot[1] - 0.62 * arm.lower * sin(lean) + z, Z.arm[1]);
      add('control board', x(this.plateEnds[0] + 0.03), cy + 0.09 + z, 0.304);
      add('drive', x(0.215), cy + 0.05 + z, 0.325);
      if (!close) return;
      add('roller chain', x(0.5 * ShaftsApart), cy + 0.1 + z, Z.chain);
      add('intermediate pulley', x(ShaftsApart), cy + 0.15 + z, Z.belt[1]);
      add('V-belt', x(ShaftsApart + 0.14), cy + 0.105 + z, Z.belt[1]);
      add('cams and their sensors', cx + 0.03, cy - 0.02 + z, Z.cams + 0.045);
      if (fromCar) return;
      add('stop rollers', cx + StopAt * cos(this.stopAngle), cy + StopAt * sin(this.stopAngle) + z, Z.stop[0]);
      add('pivot', pivot[0], pivot[1] + z, Z.arm[1]);
    }

    // For the tests.
    static Sizes = { ChainRadius, SprocketRadius, ShaftsApart, ChainPairs, Wrap, StopAt, StopRadius, StopHalf };
  };
})();

// ---- The Windows app's operator. ----
//
// Two belts from the motor to a big drive pulley, and a crank whose link goes
// straight to the car door's right panel. The left one follows by a relating
// cable.
const LinkOperator = (() => {
  const M = Mechanism;
  const { box, disc, discAt, lathe, circle, rect, roundRect, hull, plate, bolt, Shape } = Shapes;
  const { Paint, Lit, lamp, at, runX, strut, sheave, sector, belt } = Look;
  const { Zinc, Bright, Aluminum, Rubber, Nylon, Brass, Casting, Tag, StopRed, HeaderPaint, GrayPaint, CarPaint } = Paint;
  const { cos, sin, PI } = Math;
  const Hd = Entrance.Height;

  const PulleyY = Hd + 0.42, LinkPinAt = 0.3, DriveRadius = 0.18, StopRadius = 0.15, StopRoller = 0.02, StopAhead = (70 * PI) / 180;
  const Intermediate = [-0.5, Hd + 0.74], Motor = [-0.86, Hd + 0.5];
  const IntermediateBig = 0.1, IntermediateSmall = 0.02, MotorPulley = 0.025, MotorRadius = 0.11;
  const SheaveX = 1.205, SheaveRadius = 0.02;
  const Z = { cable: 0.137, frame: [0.2, 0.206], firstBelt: [0.212, 0.226], secondBelt: [0.232, 0.25], stop: [0.2505, 0.2575], crank: [0.26, 0.268], link: [0.271, 0.277] };

  return class LinkOperator {
    constructor(car, doors, mechanism) {
      this.lamps = {};
      const op = (this.op = new Part(car));
      this.drive = [LinkPinAt - mechanism.reachShut, PulleyY];
      const [dx, dy] = this.drive, [mx, my] = Motor, [ix, iy] = Intermediate;
      this.parts = [op];

      // The header, and the car door's relating cable.
      const cy = Hd + 0.3;
      op.put(CarPaint, box(-1.27, Hd + 0.165, 0.112, 1.27, Hd + 0.36, 0.118), box(-1.27, Hd + 0.354, 0.118, 1.27, Hd + 0.36, 0.2));
      op.put(Zinc, runX(-SheaveX, SheaveX, cy + SheaveRadius, Z.cable), runX(-SheaveX, SheaveX, cy - SheaveRadius, Z.cable));
      for (const x of [-SheaveX, SheaveX]) {
        op.put(Nylon, at(sheave(SheaveRadius, Z.cable), x, cy));
        op.put(Zinc, bolt(x, cy, Z.cable + 0.006, 0.006), discAt(x, cy, 0.005, 0.118, 0.14));
      }
      doors.forEach((door, i) => {
        const clipY = i === 0 ? cy + SheaveRadius : cy - SheaveRadius, x = i === 0 ? 0.45 : -0.45, clip = new Part(door);
        clip.put(Zinc, box(x - 0.012, Hd, 0.1612, x + 0.012, clipY + 0.012, 0.1642), box(x - 0.014, clipY - 0.008, Z.cable - 0.005, x + 0.014, clipY + 0.008, 0.1612), bolt(x, clipY, 0.1642, 0.0045));
        this.parts.push(clip);
      });
      // The bracket up from the door to the link's pin, jogged out to it.
      const pinY = PulleyY - M.Drop, own = new Part(doors[0]);
      own.put(Zinc, box(LinkPinAt - 0.02, Hd + 0.002, 0.1612, LinkPinAt + 0.02, Hd + 0.212, 0.1672), box(LinkPinAt - 0.02, Hd + 0.206, 0.1612, LinkPinAt + 0.02, Hd + 0.212, 0.26),
              plate(roundRect(LinkPinAt - 0.02, Hd + 0.206, LinkPinAt + 0.02, pinY + 0.022, 0.006), 0.254, 0.26), bolt(LinkPinAt, Hd + 0.016, 0.1672, 0.006), bolt(LinkPinAt, Hd + 0.05, 0.1672, 0.006));
      this.parts.push(own);

      op.put(GrayPaint, plate(roundRect(-1.02, Hd + 0.24, 0.24, Hd + 0.9, 0.02), ...Z.frame, {
        holes: [sector(0.047, 0.158, 0.03, PI - 0.03, 40).map(([x, y]) => [dx + x, dy + y]), circle(mx, my, MotorRadius - 0.004, 40), roundRect(-0.66, Hd + 0.3, -0.32, Hd + 0.52, 0.03), roundRect(-0.3, Hd + 0.76, 0.17, Hd + 0.86, 0.02)] }));
      for (const x of [-0.95, -0.28, 0.16]) op.put(GrayPaint, box(x - 0.025, Hd + 0.33, 0.118, x + 0.025, Hd + 0.352, 0.2), bolt(x, Hd + 0.341, 0.206, 0.007));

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
      // The stop roller, ahead of the crank, on a boss on the web, and the
      // crank arm.
      const sx = StopRadius * cos(StopAhead), sy = StopRadius * sin(StopAhead);
      this.pulley.put(Aluminum, discAt(sx, sy, 0.012, 0.238, 0.2496));
      this.pulley.put(Rubber, discAt(sx, sy, StopRoller, Z.stop[0], Z.stop[1], { bore: 0.008 }));
      this.pulley.put(StopRed, plate(hull([[0, 0, 0.032], [M.Crank, 0, 0.018]]), ...Z.crank, { bevel: 0.0012 }));
      this.pulley.put(Zinc, discAt(sx, sy, 0.0082, Z.stop[0] - 0.001, Z.stop[1] + 0.0008), disc(0.024, 0.25, Z.crank[1] + 0.003), bolt(0, 0, Z.crank[1] + 0.003, 0.012), discAt(M.Crank, 0, 0.007, Z.crank[0] - 0.003, Z.link[1] + 0.004), bolt(M.Crank, 0, Z.link[1], 0.008));
      // The stop plates, on the frame outside the pulley, shut and open.
      const gap = (StopRoller + 0.007) / StopRadius, stops = new Part(op).at(dx, dy);
      for (const a of [mechanism.phiShut + StopAhead + gap, mechanism.phiShut - mechanism.psiOpen + StopAhead - gap]) {
        const arm = new Shape().add(plate(rect(StopRadius - 0.032, -0.006, 0.232, 0.006), Z.stop[0] + 0.0004, Z.stop[1] - 0.0004), box(0.2, -0.009, Z.frame[1], 0.232, 0.009, Z.stop[0] + 0.001));
        stops.put(Brass, arm.turnZ(a));
      }

      // The link, from the crank's end to the bracket's pin.
      this.connecting = new Part(op).put(Zinc, strut(0.012, ...Z.link));
      this.connectingEnd = new Part(op).put(Zinc, disc(0.018, Z.link[0] - 0.0004, Z.link[1] + 0.0004), disc(0.007, 0.258, Z.link[1] + 0.003), bolt(0, 0, Z.link[1], 0.008));
      this.connectingStart = new Part(op).put(Zinc, disc(0.018, Z.link[0] - 0.0004, Z.link[1] + 0.0004));

      // The control board's cabinet, with its lamps for the two limits.
      const [cx0, cx1, cy0, cy1] = [-0.27, 0.1, Hd + 0.68, Hd + 0.86];
      op.put(GrayPaint, box(cx0, cy0, Z.frame[1], cx1, cy1, 0.25, 0.004));
      op.put(Aluminum, box(cx0 + 0.012, cy0 + 0.012, 0.25, cx1 - 0.012, cy1 - 0.012, 0.2515));
      op.put(Tag, box(cx0 + 0.03, cy1 - 0.055, 0.2514, cx0 + 0.11, cy1 - 0.03, 0.252, 0.0001));
      ['closeLimit', 'openLimit'].forEach((name, k) => {
        op.put((this.lamps[name] = lamp(Lit.Amber)), at(disc(0.005, 0, 0.004, { bevel: 0.0018 }), cx1 - 0.075 + 0.03 * k, cy1 - 0.042, 0.2512));
      });
    }

    set visible(on) { for (const part of this.parts) part.visible = on; }

    pose(mechanism, control, power) {
      const phi = mechanism.crankAngle, [dx, dy] = this.drive;
      this.pulley.at(dx, dy, 0, phi);
      this.intermediate.at(...Intermediate, 0, (phi * M.Reduction) / M.FirstStage);
      this.motorPulley.at(...Motor, 0, phi * M.Reduction);
      const tip = [dx + M.Crank * cos(phi), dy + M.Crank * sin(phi), 0], pin = [mechanism.car[0] + LinkPinAt, PulleyY - M.Drop];
      this.connecting.stretch(tip, pin);
      this.connectingStart.at(tip[0], tip[1]);
      this.connectingEnd.at(...pin);
      for (const name of ['closeLimit', 'openLimit']) this.lamps[name].glow = power && control[name] ? 1 : 0;
    }

    labels(add, mechanism) {
      const [dx, dy] = this.drive, z = mechanism.z, phi = mechanism.crankAngle;
      add('motor', Motor[0] - 0.07, Motor[1] + 0.07 + z, 0.2);
      add('drive pulley', dx - 0.12, dy - 0.1 + z, 0.25);
      add('control board', -0.24, Hd + 0.72 + z, 0.25);
      add('crank arm', dx + 0.75 * M.Crank * cos(phi), dy + 0.75 * M.Crank * sin(phi) + z, 0.268);
      add('connecting link', (dx + M.Crank * cos(phi) + mechanism.car[0] + LinkPinAt) / 2, (dy + M.Crank * sin(phi) + PulleyY - M.Drop) / 2 + z, 0.277);
    }
  };
})();
