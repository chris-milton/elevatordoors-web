'use strict';

// A freight elevator's cab: as wide as its opening, ten feet deep, its walls of
// painted steel with oak rails along them for what is rolled in to knock
// against, a floor of steel plate, a flat ceiling with the lamps let into it,
// and the operating panel on the side wall by the gate. It has no front but the
// gate.
//
// Like the other cab it is open on whatever side it is looked at from, or can be
// shown see-through.
class FreightCab {
  static Height = Freight.Height + 0.05;
  static Roof = FreightCab.Height + 0.07;
  static Depth = 120 * 0.0254;
  // How far behind the platform's edge the walls begin, past the gate's rails.
  static Setback = 4.5 * 0.0254;

  // An elevator may have a panel of its own in place of this one. Its oak rails
  // leave so much of the wall by the gate free for that.
  static ForPanel = 0.56;
  constructor(car, edge, { panel: own = true } = {}) {
    const { box, discAt, plate, Shape } = Shapes;
    const { CarStainless, CarBracket, GrayPaint, Zinc } = Look.Paint;
    const Wall = { color: [0.3, 0.325, 0.3], rough: 0.55, pattern: 4 }, Trim = { color: [0.12, 0.13, 0.125], rough: 0.5, pattern: 4 };
    const Oak = { color: [0.3, 0.19, 0.09], rough: 0.7, pattern: 5 }, Floor = { color: [0.3, 0.3, 0.3], metal: 0.85, rough: 0.48, pattern: 4 };
    const H = Freight.Half, Hi = FreightCab.Height, out = H + 0.0508, z0 = edge + FreightCab.Setback, z2 = edge + FreightCab.Depth;
    this.box = { x0: -H, x1: H, z0, z2, top: Hi };
    this.lamps = {};
    const part = () => { const p = new Part(car); p.airy = true; return p; };
    this.floor = part();
    this.left = part();
    this.right = part();
    this.back = part();
    this.roof = part();
    const glow = (name, color) => (this.lamps[name] = Look.lamp(color));

    // The platform: its steel under it, the floor plates, and the sill.
    this.floor.put(GrayPaint, box(-out, -0.2, edge, out, -0.012, edge + 0.012, 0.001), box(-out, -0.2, edge + 0.012, out, -0.012, z2, 0.002));
    this.floor.put(Floor, box(-out, -0.012, edge, out, 0, z2, 0.001));
    // Raised lozenges on the plate near the edge, where it shows; farther in they
    // would only flicker.
    const tread = new Shape();
    for (let i = 0; i < 46; ++i)
      for (let j = 0; j < 14; ++j) {
        const t = ((i + j) % 2 ? 1 : -1) * (Math.PI / 4), c = Math.cos(t), s = Math.sin(t), x = -1.17 + 0.052 * i, z = edge + 0.14 + 0.052 * j;
        const p = [[0.013, 0], [0, 0.0035], [-0.013, 0], [0, -0.0035]].map(([a, b]) => [x + a * c - b * s, z + a * s + b * c]);
        const k = tread.count;
        for (const [a, b] of p) tread.vertex(a, 0.0002, b, a - x, 0.9, b - z);
        tread.vertex(x, 0.0016, z, 0, 1, 0);
        for (let n = 0; n < 4; ++n) tread.tri(k + n, k + ((n + 1) % 4), k + 4);
      }
    this.floor.put(Floor, tread);

    // The walls: flanged steel sheets, three oak rails bolted along them. Shown
    // see-through each is one clear sheet with its rails.
    this.solids = [];
    this.sheets = [];
    const wall = (p, from, to, place, count, free = 0) => {
      const solid = new Part(p), sheet = new Part(p), each = (to - from) / count;
      this.solids.push(solid);
      this.sheets.push(sheet);
      sheet.put(CarStainless, place(box(from, 0, -0.045, to, Hi, 0, 0.001)));
      const s = (m, ...shapes) => solid.put(m, ...shapes.map(place));
      for (let k = 0; k < count; ++k) s(Wall, box(from + k * each + 0.0015, 0.1, -0.045, from + (k + 1) * each - 0.0015, Hi, 0, 0.0015));
      s(Trim, box(from, 0, -0.045, to, 0.1, 0.005, 0.001));
      for (const y of [0.3, 0.74, 1.18]) {
        const end = to - Math.max(0.02, free);
        s(Oak, box(from + 0.02, y, 0, end, y + 0.14, 0.028, 0.004));
        for (let k = 0; k < count; ++k) for (const q of [y + 0.035, y + 0.105]) s(Zinc, discAt(Math.min(from + (k + 0.5) * each, end - 0.06), q, 0.009, 0.0275, 0.0305, { segments: 14 }));
      }
    };
    const turned = (way, x) => (shape) => { const f = ([a, b, c]) => [way * c, b, -way * a]; return shape.map(f, f).move(x, 0, 0); };
    wall(this.left, -z2, -z0, turned(1, -H), 5, own ? 0 : FreightCab.ForPanel);
    wall(this.right, z0, z2, turned(-1, H), 5);
    const facing = (shape) => { const f = ([a, b, c]) => [-a, b, -c]; return shape.map(f, f).move(0, 0, z2 - 0.045); };
    wall(this.back, -H, H, facing, 4);
    // The angles the walls end in, to either side of the gate.
    for (const [p, way] of [[this.left, -1], [this.right, 1]]) p.put(Trim, box(way * H, 0, z0 - 0.006, way * out, Hi, z0, 0.001), box(way * H, 0, z0 - 0.006, way * (H + 0.006), Hi, z0 + 0.045, 0.001));

    if (own) this.buildPanel(z0, glow);

    // The ceiling, its four lamps let into it behind bars, and the roof's beams.
    const clear = (m) => Object.assign({ ...m }, { phantom: true });
    const holes = [], mid = (z0 + z2) / 2, lampsAt = [-0.6, 0.6].flatMap((x) => [mid - 0.72, mid + 0.72].map((z) => [x, z]));
    for (const [x, z] of lampsAt) holes.push([[z - 0.3, x - 0.2], [z + 0.3, x - 0.2], [z + 0.3, x + 0.2], [z - 0.3, x + 0.2]]);
    this.roof.put(clear(Wall), plate([[z0, -out], [z2, -out], [z2, out], [z0, out]], Hi, Hi + 0.004, { holes, bevel: 0.0005 }).alongY());
    this.roof.put(CarBracket, box(-out, Hi + 0.004, z0, out, Hi + 0.07, z0 + 0.006, 0.001), box(-out, Hi + 0.004, z2 - 0.006, out, Hi + 0.07, z2, 0.001));
    for (let k = 1; k < 4; ++k) { const z = z0 + ((z2 - z0) * k) / 4; this.roof.put(CarBracket, box(-out, Hi + 0.004, z - 0.003, out, Hi + 0.055, z + 0.003, 0.001)); }
    const ceiling = clear(glow('ceiling', [1, 0.95, 0.85]));
    this.lamps.ceiling = ceiling;
    for (const [x, z] of lampsAt) {
      this.roof.put(ceiling, box(x - 0.2, Hi + 0.03, z - 0.3, x + 0.2, Hi + 0.045, z + 0.3, 0.001));
      for (let k = -2; k <= 2; ++k) this.roof.put(CarBracket, box(x + 0.07 * k - 0.004, Hi - 0.002, z - 0.3, x + 0.07 * k + 0.004, Hi + 0.003, z + 0.3, 0.0005));
    }
  }

  // The operating panel, on the left wall by the gate, between the rails and
  // above: made as if it faced the car's back, and turned.
  buildPanel(z0, glow) {
    const { box, discAt, plate } = Shapes, { Stainless, WhitePlastic, DialInk, Bright, StopRed } = Look.Paint, H = Freight.Half;
    const panel = (shape) => { const f = ([a, b, c]) => [c, b, -a]; return shape.map(f, f).move(-H, 0, z0 + 0.34); };
    const put = (m, ...shapes) => this.left.put(m, ...shapes.map(panel));
    const face = 0.05;
    put(Stainless, box(-0.13, 1.38, 0, 0.13, 2.0, face, 0.003));
    put(DialInk, box(-0.06, 1.865, face - 0.001, 0.06, 1.955, face + 0.0012, 0.0005));
    put(glow('floor', [1, 0.35, 0.06]), plate([[-0.004, -0.024], [0.004, -0.024], [0.004, 0.024], [-0.001, 0.024], [-0.012, 0.014], [-0.009, 0.0105], [-0.004, 0.0148]], face + 0.001, face + 0.002, { bevel: 0.0001 }).move(0, 1.91));
    const button = (x, y, text, name, color) => {
      put(Bright, discAt(x, y, 0.0205, face - 0.001, face + 0.0028, { bore: 0.0152 }));
      put(name ? glow(name, color) : WhitePlastic, discAt(x, y, 0.0148, face - 0.001, face + 0.0045, { bevel: 0.0012 }));
      if (text) put(DialInk, Lettering.words(text, x, y - 0.033, 0.0115, face + 0.0004));
    };
    for (let k = 0; k < 4; ++k) {
      button(k % 2 ? 0.05 : -0.05, 1.755 + 0.06 * (k >> 1), '');
      put(DialInk, Lettering.words(String(k + 1), (k % 2 ? 0.05 : -0.05) - 0.034, 1.755 + 0.06 * (k >> 1), 0.014, face + 0.0004));
    }
    button(-0.05, 1.655, 'OPEN', 'doorOpen', [0.3, 0.95, 0.45]);
    button(0.05, 1.655, 'CLOSE', 'doorClose', [0.95, 0.9, 0.78]);
    button(-0.05, 1.565, 'ALARM', 'alarm', [0.75, 0.3, 0.03]);
    put(StopRed, discAt(0.05, 1.565, 0.011, face, face + 0.018), discAt(0.05, 1.565, 0.0235, face + 0.016, face + 0.029, { bevel: 0.004 }));
    put(DialInk, Lettering.words('STOP', 0.05, 1.526, 0.0115, face + 0.0004));
    put(DialInk, box(-0.11, 1.4, face - 0.001, 0.11, 1.497, face + 0.0006, 0.0002));
    put(WhitePlastic, Lettering.words('CAPACITY', 0, 1.474, 0.018, face + 0.001), Lettering.words('10000 LB', 0, 1.44, 0.024, face + 0.001), Lettering.words('FREIGHT ONLY', 0, 1.412, 0.0125, face + 0.001));
  }

  // Open toward the eye, or see-through all round, its lights as the doors have
  // them.
  pose(eye, { cab = true, phantom = false }, control) {
    const { x0, x1, z2 } = this.box;
    this.floor.visible = this.roof.visible = cab;
    this.left.visible = cab && (phantom || eye[0] > x0);
    this.right.visible = cab && (phantom || eye[0] < x1);
    this.back.visible = cab && (phantom || eye[2] < z2);
    for (const solid of this.solids) solid.visible = !phantom;
    for (const sheet of this.sheets) sheet.visible = phantom;
    const show = (name, on, glow = 0.9) => { this.lamps[name].glow = on ? glow : 0; };
    show('ceiling', true, 1);
    if (!this.lamps.floor) return;
    show('floor', true, 1);
    show('doorOpen', control.request === 'open');
    show('doorClose', control.state === 'closing');
    show('alarm', false);
  }

  labels(add, height, phantom) {
    const { x0, z0, z2, top } = this.box;
    if (this.lamps.floor) add('car operating panel', x0 + 0.05, 1.96 + height, z0 + 0.34);
    if (this.left.visible && !phantom) add('oak rail', x0 + 0.03, 0.81 + height, z2 - 0.5);
    add('cab ceiling', x0 + 0.5, top + height, z2 - 0.4);
  }
}
