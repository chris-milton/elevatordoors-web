'use strict';

// The elevator's cab, standing on the car's platform behind the car door: its
// front returns and transom, walls with handrails, ceiling with lights, floor,
// and the car operating panel. Its size and finish are this simulation's own.
//
// It is drawn like a doll's house, open on whatever side it is looked at from,
// so the doors can still be seen from inside the car. Or it can be shown
// see-through with the car door: its front, its top and all of its walls.
class Cab {
  // Inside height, to the ceiling.
  static Height = Entrance.Height + 0.19;

  // How far the car goes to either side, behind the doors.
  static span(kind) {
    return !kind.side ? [-1.02, 1.02] : kind.panels > 1 ? [-0.72, 1.02] : [-0.72, 1.55];
  }

  // How near the front comes to the car door's panels, and how thick the
  // transom's lip is, which goes under their hangers.
  static Clear = 0.0065;
  static Lip = 0.008;

  // The front stands at that depth, and the backs of the panels at theirs: from
  // one x to another, how deep.
  constructor(car, kind, front, panels) {
    const { box, disc, discAt, tube, plate, roundRect, Shape } = Shapes;
    const { Stainless, CarStainless, CarBracket, CarZinc, GrayPaint, Laminate, Carpet, Insulator, WhitePlastic, DialInk, Bright } = Look.Paint;
    const H = Entrance.Half, Hd = Entrance.Height, Hi = Cab.Height, depth = 1.36;
    const [x0, x1] = Cab.span(kind), z0 = front, z1 = front + 0.035, z2 = z1 + depth;
    this.box = { x0, x1, z2, top: Hi };
    this.lamps = {};
    const part = () => { const p = new Part(car); p.airy = true; return p; };
    this.floor = part();
    this.front = part();
    this.left = part();
    this.right = part();
    this.back = part();
    this.roof = part();

    // The platform, on back from where the doors' own floor ends.
    this.floor.put(GrayPaint, box(x0 - 0.06, -0.16, Cab.FloorEnd, x1 + 0.06, -0.03, z2 + 0.05, 0.003));
    this.floor.put(Carpet, box(x0 - 0.06, -0.03, Cab.FloorEnd, x1 + 0.06, 0, z2 + 0.05, 0.003));

    // The front: a return to either side of the opening, and the transom.
    this.front.put(CarStainless, box(x0 - 0.03, 0, z0, -H, Hi, z1, 0.0015), box(H, 0, z0, x1 + 0.03, Hi, z1, 0.0015), box(-H, Hd, z0, H, Hi, z1, 0.0015));
    // What closes the space between it and the panels: a lip back from the
    // transom, and a leg from each return, but where side-opening doors have
    // their strike.
    const { Clear, Lip } = Cab, inner = z1 - 0.004;
    for (const [a, b, back] of panels) this.front.put(CarStainless, box(a, Hd, back + Clear, b, Hd + Lip, inner));
    const [, , back] = panels[panels.length - 1];
    for (const way of kind.side ? [1] : [-1, 1]) this.front.put(CarStainless, box(way * H, 0, back + Clear, way * (H + 0.02), Hd + Lip, inner));

    // The car operating panel, on the return to the right: an indicator, the
    // floors' buttons, and below them the doors' and the alarm.
    const cx = H + 0.2, face = z1 + 0.004, sign = 1.365;
    this.front.put(Stainless, box(cx - 0.1, 0.68, z1, cx + 0.1, 1.46, face, 0.0012));
    this.front.put(DialInk, box(cx - 0.055, sign - 0.045, face - 0.0005, cx + 0.055, sign + 0.045, face + 0.001, 0.0004));
    const glow = (name, color) => (this.lamps[name] = Look.lamp(color));
    this.front.put(glow('floor', [1, 0.35, 0.06]), plate([[-0.004, -0.024], [0.004, -0.024], [0.004, 0.024], [-0.001, 0.024], [-0.012, 0.014], [-0.009, 0.0105], [-0.004, 0.0148]], face + 0.0008, face + 0.0016, { bevel: 0.0001 }).move(cx + 0.018, sign));
    this.front.put(glow('up', [1, 0.35, 0.06]), plate([[-0.016, -0.01], [0.016, -0.01], [0, 0.016]], face + 0.0008, face + 0.0016, { bevel: 0.0001 }).move(cx - 0.024, sign));
    const button = (x, y, name, color) => {
      this.front.put(Bright, discAt(x, y, 0.017, face - 0.0005, face + 0.0022, { bore: 0.0125 }));
      this.front.put(name ? glow(name, color) : WhitePlastic, discAt(x, y, 0.0122, face - 0.0005, face + 0.0032, { bevel: 0.001 }));
    };
    for (let k = 0; k < 4; ++k) for (const x of [-0.036, 0.036]) button(cx + x, 1.034 + 0.062 * k);
    button(cx - 0.036, 0.952, 'doorOpen', [0.95, 0.9, 0.78]);
    button(cx + 0.036, 0.952, 'doorClose', [0.95, 0.9, 0.78]);
    button(cx, 0.895, 'alarm', [0.75, 0.05, 0.03]);
    for (let k = 0; k < 6; ++k) this.front.put(DialInk, box(cx - 0.04, 0.73 + 0.012 * k, face - 0.0005, cx + 0.04, 0.735 + 0.012 * k, face + 0.0003, 0.0001));

    // The walls: a steel shell, raised panels with dark reveals between them,
    // a base, and a handrail. See-through, all but the handrail is one clear
    // sheet instead: that much, drawn in outline, would hide the doors again.
    this.solids = [];
    this.sheets = [];
    const wall = (p, from, to, place, count) => {
      const solid = new Part(p), sheet = new Part(p), long = to - from, each = long / count;
      this.solids.push(solid);
      this.sheets.push(sheet);
      sheet.put(CarStainless, place(box(from, 0, -0.03, to, Hi, 0.02, 0.001)));
      const s = (m, ...shapes) => solid.put(m, ...shapes.map(place));
      s(GrayPaint, box(from, 0, -0.03, to, Hi, 0, 0.001));
      s(Insulator, box(from, 0.1, 0, to, Hi - 0.02, 0.002, 0.0003));
      s(Stainless, box(from, 0, 0, to, 0.1, 0.006, 0.0012), box(from, Hi - 0.02, 0, to, Hi, 0.006, 0.0012));
      for (let k = 0; k < count; ++k) s(Laminate, box(from + k * each + 0.009, 0.115, 0.002, from + (k + 1) * each - 0.009, 0.8, 0.02, 0.002), box(from + k * each + 0.009, 0.93, 0.002, from + (k + 1) * each - 0.009, Hi - 0.035, 0.02, 0.002));
      p.put(CarStainless, place(tube([[from + 0.09, 0.865, 0.068], [to - 0.09, 0.865, 0.068]], 0.019, 20)));
      for (let k = 0; k < 3; ++k) p.put(CarZinc, place(disc(0.008, 0.002, 0.062, { segments: 16 }).move(from + 0.16 + ((long - 0.32) * k) / 2, 0.865)));
    };
    // Each wall is built facing the car's inside along z, and turned to stand.
    const turned = (way, x) => (shape) => { const f = ([a, b, c]) => [way * c, b, -way * a]; return shape.map(f, f).move(x, 0, 0); };
    wall(this.left, -z2, -z1, turned(1, x0), 3);
    wall(this.right, z1, z2, turned(-1, x1), 3);
    const facing = (shape) => { const f = ([a, b, c]) => [-a, b, -c]; return shape.map(f, f).move(0, 0, z2); };
    wall(this.back, -x1, -x0, facing, x1 - x0 > 2 ? 4 : 3);

    // The ceiling, with six lights in it, under a steel top; see-through with
    // the front.
    // The Windows app's operator, on center-opening doors, reaches down over
    // its front edge.
    const edge = kind.side ? z0 : z0 + 0.078, clear = (m) => Object.assign(m, { phantom: true });
    this.roof.put(CarBracket, box(x0 - 0.03, Hi + 0.004, edge, x1 + 0.03, Hi + 0.034, z2 + 0.03, 0.002));
    const mx = (x0 + x1) / 2, mz = (z1 + z2) / 2, w = x1 - x0 - 0.2;
    this.roof.put(clear({ ...WhitePlastic }), box(x0, Hi, Math.max(edge, z1), x1, Hi + 0.004, z2, 0.0005));
    this.roof.put(CarStainless, box(mx - w / 2, Hi - 0.05, z1 + 0.1, mx + w / 2, Hi - 0.035, z2 - 0.1, 0.002));
    const ceiling = clear(glow('ceiling', [1, 0.93, 0.8]));
    for (const a of [-0.34, 0, 0.34]) for (const b of [-0.3, 0.3]) {
      const down = (r, y0, y1, bore = 0) => disc(r, y0, y1, { bore }).alongY().move(mx + a * w, 0, mz + b * depth);
      this.roof.put(CarZinc, down(0.062, Hi - 0.054, Hi - 0.05, 0.05));
      this.roof.put(ceiling, down(0.05, Hi - 0.053, Hi - 0.05));
    }
    this.roof.put(CarZinc, new Shape().add(box(mx + 0.2, Hi + 0.034, mz + 0.2, mx + 0.5, Hi + 0.05, mz + 0.5, 0.002), plate(roundRect(-0.09, -0.06, 0.09, 0.06, 0.01), 0.05, 0.09).alongY().move(mx - 0.35, Hi - 0.01, mz + 0.35)));
  }

  // Open toward the eye, or see-through all round, and with its lights as the
  // doors have them.
  pose(eye, { cab = true, phantom = false }, control) {
    const { x0, x1, z2 } = this.box;
    this.floor.visible = this.front.visible = this.roof.visible = cab;
    this.left.visible = cab && (phantom || eye[0] > x0);
    this.right.visible = cab && (phantom || eye[0] < x1);
    this.back.visible = cab && (phantom || eye[2] < z2);
    for (const solid of this.solids) solid.visible = !phantom;
    for (const sheet of this.sheets) sheet.visible = phantom;
    const show = (name, on, glow = 0.9) => { this.lamps[name].glow = on ? glow : 0; };
    show('ceiling', true, 1);
    show('floor', true, 1);
    show('up', false);
    show('doorOpen', control.request === 'open');
    show('doorClose', control.request === 'close' && control.state === 'closing');
    show('alarm', false);
  }

  labels(add, height) {
    const { x0, z2, top } = this.box;
    add('car operating panel', Entrance.Half + 0.2, 1.43 + height, 0.3);
    if (this.left.visible) add('handrail', x0 + 0.07, 0.865 + height, z2 - 0.3);
    add('cab ceiling', x0 + 0.35, top - 0.05 + height, z2 - 0.4);
  }

  // Where the doors' own floor ends and the cab's begins.
  static FloorEnd = 0.62;
}
