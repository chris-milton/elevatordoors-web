'use strict';

// What the drawing is made of and out of: metals, paints and lamps, and the
// small shapes used over and over. All in meters; x is outward to the right
// seen from the car, y up, z from the landing toward the car.
const Look = (() => {
  const { box, disc, discAt, lathe, circle, rect, hull, plate, tube, Shape } = Shapes;
  const { cos, sin, PI, hypot } = Math;

  // ---- Materials. Those marked phantom can be shown see-through. ----

  const Zinc = { color: [0.6, 0.62, 0.64], metal: 1, rough: 0.36 };
  const Stainless = { color: [0.58, 0.585, 0.59], metal: 1, rough: 0.27, pattern: 1 };
  const VanePaint = { color: [0.02, 0.2, 0.55], rough: 0.32, metal: 0.1 };
  const Paint = {
    Zinc, Stainless, VanePaint,
    SillSteel: { color: [0.36, 0.355, 0.35], metal: 0.9, rough: 0.42, pattern: 4 },
    Bright: { color: [0.78, 0.79, 0.8], metal: 1, rough: 0.2 },
    Aluminum: { color: [0.66, 0.67, 0.69], metal: 1, rough: 0.42 },
    CarStainless: { ...Stainless, phantom: true },
    // The car door's own brackets, which stand before the interlock.
    CarZinc: { ...Zinc, phantom: true },
    CarBracket: { color: [0.2, 0.21, 0.22], rough: 0.45, phantom: true },
    CarPaint: { color: [0.16, 0.26, 0.42], rough: 0.5, phantom: true },
    HeaderPaint: { color: [0.055, 0.075, 0.115], rough: 0.42, pattern: 4 },
    DoorPaint: { color: [0.24, 0.26, 0.27], rough: 0.5, pattern: 4 },
    GrayPaint: { color: [0.2, 0.21, 0.22], rough: 0.45, pattern: 4 },
    Rubber: { color: [0.018, 0.018, 0.02], rough: 0.7 },
    Nylon: { color: [0.72, 0.68, 0.56], rough: 0.4 },
    Brass: { color: [0.72, 0.5, 0.17], metal: 1, rough: 0.28 },
    Olive: { color: [0.42, 0.31, 0.12], metal: 1, rough: 0.36 },  // the beak's dichromate
    Gold: { color: [0.62, 0.5, 0.25], metal: 1, rough: 0.38 },  // a lighter one, on the E5A's base
    BeakFiber: { color: [0.16, 0.14, 0.075], rough: 0.5 },
    Bronze: { color: [0.52, 0.31, 0.09], metal: 1, rough: 0.34 },  // the NXT clutch's levers and keepers
    RollerRed: { color: [0.42, 0.018, 0.018], rough: 0.35 },
    Copper: { color: [0.85, 0.42, 0.26], metal: 1, rough: 0.25 },
    Casting: { color: [0.028, 0.029, 0.031], rough: 0.5, metal: 0.25 },
    MachineGray: { color: [0.092, 0.098, 0.105], rough: 0.4 },  // the Master type operator
    BlackSteel: { color: [0.02, 0.021, 0.023], rough: 0.36 },
    Insulator: { color: [0.012, 0.012, 0.012], rough: 0.32 },
    // The clutch's base, which stands between the car and the rollers.
    CarNylon: { color: [0.72, 0.68, 0.56], rough: 0.4, phantom: true },
    CarPlate: { color: [0.66, 0.67, 0.68], metal: 1, rough: 0.34, phantom: true },
    Tag: { color: [0.9, 0.62, 0.03], rough: 0.5 },
    StopRed: { color: [0.5, 0.05, 0.035], rough: 0.4 },
    // The MOVFR: its wheels' gray casting, chain, motor, drive and board.
    GrayCast: { color: [0.36, 0.37, 0.385], rough: 0.5, metal: 0.55 },
    Galvanized: { color: [0.62, 0.64, 0.65], metal: 1, rough: 0.46, pattern: 4 },
    ChainSteel: { color: [0.3, 0.29, 0.28], metal: 1, rough: 0.34 },
    MotorPaint: { color: [0.09, 0.14, 0.2], rough: 0.42, pattern: 4 },
    WhitePlastic: { color: [0.8, 0.8, 0.77], rough: 0.45 },
    BoardBlue: { color: [0.015, 0.075, 0.3], rough: 0.4 },
    PlugGreen: { color: [0.02, 0.32, 0.11], rough: 0.45 },
    KeyBlue: { color: [0.03, 0.13, 0.5], rough: 0.5 },
    // The MONXT's controls.
    DrivePanel: { color: [0.075, 0.08, 0.088], rough: 0.5 },
    Screen: { color: [0.36, 0.44, 0.27], rough: 0.4 },
    Orange: { color: [0.72, 0.2, 0.02], rough: 0.45 },
    // Building and car.
    Block: { color: [0.19, 0.185, 0.175], rough: 0.92, pattern: 3 },
    Plaster: { color: [0.56, 0.51, 0.43], rough: 0.9 },
    Tile: { color: [0.36, 0.33, 0.3], rough: 0.35, pattern: 2 },
    Carpet: { color: [0.06, 0.075, 0.1], rough: 0.95 },
    Wood: { color: [0.52, 0.33, 0.15], rough: 0.65, pattern: 5 },
    Laminate: { color: [0.36, 0.2, 0.095], rough: 0.36, pattern: 6 },
    // The doorway's visitors.
    Skin: { color: [0.6, 0.33, 0.21], rough: 0.55 },
    Sleeve: { color: [0.07, 0.11, 0.2], rough: 0.9 },
    DialFace: { color: [0.85, 0.83, 0.76], rough: 0.5 },
    DialInk: { color: [0.03, 0.03, 0.03], rough: 0.6 },
    Stone: { color: [0.3, 0.26, 0.21], rough: 0.95 },
    Grease: { color: [0.09, 0.05, 0.02], rough: 0.25 },
  };
  const lamp = (color) => ({ color, rough: 0.3, glow: 0 });
  const Lit = { Red: [0.85, 0.05, 0.03], Green: [0.03, 0.72, 0.2], Amber: [1, 0.55, 0.04] };

  // ---- Shapes. ----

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

  // A fixed vane: one long channel of bent steel, from one edge to the other, its
  // rounded tip toward the landing, and its ends drawn in to a lead.
  const vane = ({ x0, x1, tip, r, back, half, taper, thick: t }) => {
    const mid = (x0 + x1) / 2, web = back - t;
    const bend = (x, from) => Array.from({ length: 6 }, (_, k) => { const a = PI * (from + 0.1 * k); return [x + r * cos(a), tip + r + r * sin(a)]; });
    const channel = [[x0, web], ...bend(x0 + r, 1), ...bend(x1 - r, 1.5), [x1, web], [x1 - t, web], [x1 - t, tip + t], [x0 + t, tip + t], [x0 + t, web]];
    const lead = (way) => {
      // Drawn in toward the middle, and back, by the end.
      const s = prism(channel, 0, taper, { bevel: 0.0003 });
      s.map(([x, y, z]) => { const k = y / taper; return [mid + (x - mid) * (1 - 0.6 * k), way * (half + y), z + (web - z) * 0.45 * k]; }, ([a, b, c]) => [a, way * b, c]);
      if (way < 0) for (let k = 0; k < s.faces.length; k += 3) [s.faces[k + 1], s.faces[k + 2]] = [s.faces[k + 2], s.faces[k + 1]];
      return s;
    };
    return [prism(channel, -half, half, { bevel: 0.0003 }), lead(1), lead(-1)];
  };

  // Shapes seen from the side: an outline up and deep, cut so thick across.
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

  // A hanger's plate: wide at its foot, narrower by the wheel.
  const hanger = (x, y0, y1, z0, z1, foot = 0.06, head = 0.042) =>
    plate([[x - foot, y0], [x + foot, y0], [x + foot, y0 + 0.05], [x + head, y0 + 0.095], [x + head, y1 - 0.012], [x + head - 0.012, y1],
           [x - head + 0.012, y1], [x - head, y1 - 0.012], [x - head, y0 + 0.095], [x - foot, y0 + 0.05]], z0, z1);

  // A belt round two pulleys, [x, y] and radius each.
  const belt = (a, ra, b, rb, z0, z1) =>
    plate(hull([[...a, ra + 0.0035], [...b, rb + 0.0035]], 64), z0, z1, { holes: [hull([[...a, ra], [...b, rb]], 64)], bevel: 0.0004 });

  // Plain letters, each a few strokes on a grid 4 across and 6 high.
  const Strokes = {
    A: [[0, 0, 2, 6], [2, 6, 4, 0], [0.8, 2.2, 3.2, 2.2]], B: [[0, 0, 0, 6], [0, 6, 3.4, 6], [3.4, 6, 3.4, 3], [0, 3, 4, 3], [4, 3, 4, 0], [4, 0, 0, 0]], C: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0]], D: [[0, 0, 0, 6], [0, 6, 3, 6], [3, 6, 4, 4.8], [4, 4.8, 4, 1.2], [4, 1.2, 3, 0], [3, 0, 0, 0]],
    0: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 0], [4, 0, 0, 0], [0.8, 1.2, 3.2, 4.8]], 3: [[0, 6, 4, 6], [4, 6, 4, 0], [4, 0, 0, 0], [1, 3, 4, 3]], 4: [[0, 6, 0, 2.6], [0, 2.6, 4, 2.6], [3, 6, 3, 0]],
    5: [[4, 6, 0, 6], [0, 6, 0, 3], [0, 3, 4, 3], [4, 3, 4, 0], [4, 0, 0, 0]], 6: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3]], 7: [[0, 6, 4, 6], [4, 6, 1.4, 0]],
    8: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 0], [4, 0, 0, 0], [0, 3, 4, 3]], 9: [[4, 3, 0, 3], [0, 3, 0, 6], [0, 6, 4, 6], [4, 6, 4, 0], [4, 0, 0, 0]],
    H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], K: [[0, 0, 0, 6], [0, 2.4, 4, 6], [1.3, 3.5, 4, 0]],
    E: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0], [0, 3, 3, 3]], F: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 3, 3, 3]],
    G: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 2.2, 3]], I: [[2, 0, 2, 6], [1, 6, 3, 6], [1, 0, 3, 0]],
    L: [[0, 6, 0, 0], [0, 0, 4, 0]], M: [[0, 0, 0, 6], [0, 6, 2, 2.6], [2, 2.6, 4, 6], [4, 6, 4, 0]], N: [[0, 0, 0, 6], [0, 6, 4, 0], [4, 0, 4, 6]],
    O: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 0], [4, 0, 0, 0]], P: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 3], [4, 3, 0, 3]],
    R: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 3], [4, 3, 0, 3], [1.6, 3, 4, 0]], S: [[4, 6, 0, 6], [0, 6, 0, 3], [0, 3, 4, 3], [4, 3, 4, 0], [4, 0, 0, 0]],
    T: [[0, 6, 4, 6], [2, 6, 2, 0]], U: [[0, 6, 0, 0], [0, 0, 4, 0], [4, 0, 4, 6]], V: [[0, 6, 2, 0], [2, 0, 4, 6]],
    W: [[0, 6, 0.9, 0], [0.9, 0, 2, 3.6], [2, 3.6, 3.1, 0], [3.1, 0, 4, 6]], X: [[0, 0, 4, 6], [0, 6, 4, 0]], Y: [[0, 6, 2, 3], [4, 6, 2, 3], [2, 3, 2, 0]],
    Z: [[0, 6, 4, 6], [4, 6, 0, 0], [0, 0, 4, 0]], 1: [[2, 0, 2, 6], [2, 6, 0.8, 4.8], [0.8, 0, 3.2, 0]], 2: [[0, 6, 4, 6], [4, 6, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0], [0, 0, 4, 0]],
    Δ: [[0, 0, 2, 6], [2, 6, 4, 0], [4, 0, 0, 0]],
  };
  // One letter, its middle at the origin, so high.
  const letter = (c, height, z0, z1) => {
    const s = new Shape(), k = height / 6, half = height / 13;
    for (const [x0, y0, x1, y1] of Strokes[c]) {
      const length = Math.hypot(x1 - x0, y1 - y0) * k;
      s.add(plate(rect(-half, -half, length + half, half), z0, z1, { bevel: 0.0001 }).turnZ(Math.atan2(y1 - y0, x1 - x0)).move((x0 - 2) * k, (y0 - 3) * k));
    }
    return s;
  };
  const Advance = 1.02;
  const letters = (text, x, y, height, z0, z1) =>
    new Shape().add(...[...text].map((c, i) => letter(c, height, z0, z1).move(x + (i - (text.length - 1) / 2) * Advance * height, y)));
  // Round a circle, to be read from the landing with its middle on top.
  const lettersRound = (text, radius, height, z0, z1) =>
    new Shape().add(...[...text].map((c, i) => {
      const s = letter(c, height, z0, z1);
      // Seen from behind, a letter runs the other way.
      s.map(([a, b, d]) => [-a, b, d], ([a, b, d]) => [-a, b, d]);
      for (let k = 0; k < s.faces.length; k += 3) [s.faces[k + 1], s.faces[k + 2]] = [s.faces[k + 2], s.faces[k + 1]];
      return s.move(0, radius).turnZ(((i - (text.length - 1) / 2) * Advance * height) / radius);
    }));

  return { Paint, Lit, lamp, at, runX, strut, wheel, sheave, prism, arc, sector, cone, swung, vane, sidePlate, sideDisc, sideHull, tilt, span, hanger, belt, letters, lettersRound };
})();
