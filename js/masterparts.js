'use strict';

// The Master type operator, drawn on the car's header: a motor and a worm gear, on the
// gear's shaft one crank, flat bars, and behind it the box its cams, resistors and relays
// are in. master.js says how one thing moves the next, and what it is after.
//
// The gear is toward the first drive arm, and everything is drawn about its shaft.
const MasterParts = (() => {
  const { box, disc, discAt, lathe, hull, plate, rect, tube } = Shapes;
  const { Paint, at } = Look;
  const { Zinc, Bright, Brass, BlackSteel, Casting, MachineGray, CarBracket, CarZinc, CarPaint } = Paint;
  const { cos, sin, PI, atan2 } = Math;
  const Hd = Entrance.Height;

  // How deep things stand, from the links back to the gear's wheel, whose worm is over it,
  // and the box. The arms and links are where the MOVFR's are.
  const Z = { link: Movfr.Link, arm: Movfr.Arm, cover: 0.1045, gear: [0.12, 0.27], wheel: 0.195, box: [0.292, 0.47] };
  // The header's top under the shaft; the worm over it; the motor along that.
  const Foot = -0.127, Worm = 0.098, MotorAt = 0.262, MotorRadius = 0.072, GearRadius = 0.096;
  // The flat bars, by half their width.
  const Wide = { arm: 0.028, link: 0.021, bar: 0.0235 };

  // A flat bar along from one pin to another, a little beyond both.
  const flat = (x0, x1, half, z0, z1) => plate(rect(x0, -half, x1, half), z0, z1, { bevel: 0.0008 });
  const ring = (n, r, each) => Array.from({ length: n }, (_, k) => each(r * cos((2 * PI * (k + 0.5)) / n), r * sin((2 * PI * (k + 0.5)) / n)));

  return class MasterParts {
    constructor(car, kind, mechanism) {
      const { arms } = mechanism, [near] = arms;
      this.kind = kind;
      this.center = [kind.strike + near.pulley[0], Hd + near.pulley[1]];
      this.op = new Part(car).at(...this.center);
      Movfr.buildHeader(new Part(car), kind, this.center[1] + Foot);
      this.buildGear();
      this.buildMotor();
      this.buildBox();
      this.buildCrank(car, near);
      this.swings = arms.map((arm, i) => this.buildArm(car, arm, i ? -1 : 1));
      const far = arms[1], [l0, l1] = Z.link;
      if (far) this.bar = new Part(car).put(MachineGray, flat(-0.026, far.bar + 0.026, Wide.bar, l0, l1)).put(Zinc, discAt(0.5 * far.bar, 0, 0.005, l0 - 0.002, l0));
    }

    // The gear's case: round over the wheel, a foot under it, and a tube over it for the
    // worm, closed at its end.
    buildGear() {
      const { op } = this, [g0, g1] = Z.gear, mid = Z.wheel, along = (shape) => at(shape.alongX(), 0, Worm, mid);
      op.put(MachineGray, plate(hull([[0, 0, GearRadius], [-0.055, Foot + 0.02, 0.012], [0.055, Foot + 0.02, 0.012]], 64), g0, g1, { bevel: 0.004 }), box(-0.115, Foot, 0.114, 0.115, Foot + 0.012, g1 + 0.02, 0.002));
      op.put(MachineGray, disc(GearRadius - 0.004, 0.113, g0, { bevel: 0.003, segments: 64 }), disc(0.062, 0.1085, 0.113, { bevel: 0.002, segments: 48 }), disc(0.04, Z.cover, 0.1085, { bevel: 0.001, segments: 40 }));
      op.put(Zinc, ...ring(8, 0.0815, (x, y) => discAt(x, y, 0.0065, 0.1085, 0.113, { segments: 6 })), ...[-0.098, 0.098].flatMap((x) => [0.135, 0.25].map((z) => at(disc(0.0075, 0, 0.006, { segments: 6 }).alongY(), x, Foot + 0.012, z))));
      op.put(MachineGray, along(disc(0.041, -0.125, 0.085, { bevel: 0.003, segments: 40 })), along(disc(0.049, 0.085, 0.097, { bevel: 0.002, segments: 40 })), along(disc(0.046, -0.137, -0.125, { bevel: 0.002, segments: 40 })),
             box(-0.07, 0.05, mid - 0.032, 0.07, Worm, mid + 0.032, 0.003));
      op.put(Zinc, ...ring(6, 0.036, (y, z) => at(disc(0.0045, -0.141, -0.137, { segments: 6 }).alongX(), 0, Worm + y, mid + z)));
      op.put(Brass, at(disc(0.007, 0, 0.02).alongY(), -0.06, Worm + 0.039, mid), box(-0.02, -0.088, 0.1115, 0.02, -0.068, 0.1135, 0.0003));
    }

    // Its motor: a round frame with an end bell at either end, held by the gear's flange
    // and on a block. And the coupling between them, which turns.
    buildMotor() {
      const { op } = this, mid = Z.wheel, motor = (shape) => at(shape.alongX(), MotorAt, Worm, mid), R = MotorRadius;
      op.put(BlackSteel, motor(disc(R, -0.085, 0.1, { bevel: 0.004, segments: 48 })), motor(lathe([[0, 0.1], [R - 0.003, 0.1], [R - 0.006, 0.13], [0.04, 0.15], [0, 0.15]], 40)),
             motor(lathe([[0, -0.118], [0.046, -0.118], [R - 0.006, -0.1], [R - 0.003, -0.085], [0, -0.085]], 40)));
      op.put(Bright, motor(disc(R + 0.0012, 0.036, 0.046, { segments: 48 })));
      op.put(MachineGray, box(MotorAt - 0.05, Foot, mid - 0.045, MotorAt + 0.05, Worm - R + 0.008, mid + 0.045, 0.003));
      op.put(Brass, box(MotorAt - 0.05, Worm - 0.012, mid - R - 0.0012, MotorAt - 0.005, Worm + 0.014, mid - R + 0.004, 0.0003));
      this.coupling = new Part(op);
      this.coupling.put(Bright, disc(0.011, 0.09, MotorAt - 0.11).alongX()).put(Casting, disc(0.03, 0.106, 0.134, { bevel: 0.002 }).alongX());
      for (let k = 0; k < 4; ++k) this.coupling.put(Zinc, at(disc(0.005, 0.102, 0.138, { segments: 6 }).alongX(), 0, 0.02 * cos((k * PI) / 2), 0.02 * sin((k * PI) / 2)));
    }

    // The box behind it, on a plate back from the header, and three flexible pipes out of
    // its end and down through that.
    buildBox() {
      const { op } = this, [b0, b1] = [-0.235, 0.33], [k0, k1] = Z.box, high = 0.2;
      op.put(CarPaint, box(b0 - 0.13, Foot - 0.006, 0.2, b1 + 0.02, Foot, k1 + 0.01));
      op.put(CarBracket, ...[b0 + 0.04, b1 - 0.04].map((x) => plate([[Foot - 0.006, 0.2105], [Foot - 0.006, k1 - 0.02], [Foot - 0.05, 0.2105]], x - 0.003, x + 0.003).alongX()));
      op.put(MachineGray, box(b0, Foot, k0, b1, high, k1, 0.003), box(b0 - 0.004, high - 0.022, k0 - 0.004, b1 + 0.004, high + 0.003, k1 + 0.004, 0.002));
      op.put(Zinc, ...[b0 + 0.03, b1 - 0.03].flatMap((x) => [Foot + 0.03, high - 0.045].map((y) => discAt(x, y, 0.005, k0 - 0.003, k0))));
      [0.13, 0.035, -0.06].forEach((y, k) => {
        const z = 0.335 + 0.04 * k, x = b0 - 0.11 + 0.028 * k;
        op.put(Zinc, at(disc(0.017, b0 - 0.014, b0, { segments: 6 }).alongX(), 0, y, z), at(disc(0.017, Foot, Foot + 0.012, { segments: 6 }).alongY(), x, 0, z));
        op.put(Bright, tube([[b0 - 0.012, y, z], [b0 - 0.05, y, z], [x, y - 0.05, z], [x, Foot + 0.01, z]], 0.0115, 14));
      });
    }

    // The crank, a flat bar from the gear's shaft out to a pin, and the link from there, of
    // two pieces bolted together to set its length. The shaft goes on back into the box, to
    // the cams.
    buildCrank(car, near) {
      const [c0, c1] = Z.arm, [l0, l1] = Z.link, tip = [near.crank, 0], splice = near.link - 0.115;
      this.crank = new Part(this.op).put(Bright, disc(0.0175, c0 - 0.004, Z.box[0] + 0.01));
      this.crank.put(MachineGray, plate(hull([[0, 0, 0.027], [-0.2 * tip[0], 0, 0.024], [...tip, 0.021]]), c0, c1, { bevel: 0.0008 }), disc(0.03, c1, Z.cover));
      this.crank.put(Zinc, disc(0.0125, c0 - 0.009, c0 - 0.003, { segments: 6 }), discAt(-0.17 * tip[0], 0, 0.007, c0 - 0.0045, c0, { segments: 6 }), discAt(...tip, 0.0065, l0 - 0.002, c1 + 0.0025), discAt(...tip, 0.013, l1, c0));
      this.crank.put(Brass, discAt(...tip, 0.0095, l0 - 0.006, l0 - 0.0004, { segments: 6 }));
      this.link = new Part(car).put(MachineGray, flat(-0.024, splice + 0.035, Wide.link, l0, l0 + 0.003), flat(splice - 0.035, near.link + 0.024, Wide.link, l0 + 0.003, l1));
      this.link.put(Zinc, ...[-0.018, 0.018].map((d) => discAt(splice + d, 0, 0.006, l0 - 0.004, l0, { segments: 6 })));
    }

    // One drive arm: a flat bar on a square bracket on the header, which has ribs from its
    // corners in to the pin's boss. A side-opening door's is so high up that the bracket is
    // on a post.
    buildArm(car, arm, way) {
      const { side } = this.kind, px = this.kind.strike + way * arm.pivot[0], py = Hd + arm.pivot[1], [z0, z1] = Z.arm, [l0, l1] = Z.link, bracket = new Part(car), wide = 0.082, tall = 0.072;
      if (side) {
        const base = this.center[1] + Foot;
        bracket.put(MachineGray, box(px - wide, base, 0.1695, px + wide, py + tall, 0.175), box(px - wide, base, 0.175, px + wide, base + 0.006, 0.2), plate([[base + 0.006, 0.175], [base + 0.006, 0.2], [py, 0.175]], px - 0.004, px + 0.004).alongX());
      }
      const back = side ? 0.1695 : 0.112, face = back - 0.0045, corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => [px + a * (wide - 0.014), py + b * (tall - 0.014)]));
      bracket.put(side ? MachineGray : CarBracket, plate(rect(px - wide, py - tall, px + wide, py + tall), face, back, { bevel: 0.0008 }), ...corners.map(([x, y]) => plate(hull([[px, py, 0.009], [x, y, 0.0045]]), face - 0.004, face, { bevel: 0.0006 })), discAt(px, py, 0.023, z1, face));
      bracket.put(side ? Zinc : CarZinc, ...corners.map(([x, y]) => discAt(x, y, 0.0075, face - 0.006, face, { segments: 6 })));

      const swing = new Part(car), crossed = way < 0, pins = crossed ? [-Master.FarArm.Pins[1]] : side ? [arm.upper] : [Master.FarArm.Pins[0], arm.upper];
      swing.put(MachineGray, flat(-arm.lower - 0.022, crossed || side ? 0.058 : arm.upper + 0.026, Wide.arm, z0, z1));
      swing.put(Zinc, disc(0.016, z0 - 0.0045, z0), ...pins.flatMap((u) => [discAt(u, 0, 0.0065, l0 - 0.002, z1 + 0.0025), discAt(u, 0, 0.013, l1, z0)]));
      swing.put(Brass, discAt(-arm.lower, 0, 0.011, z0 - 0.0006, z1 + 0.0006), disc(0.0095, z0 - 0.0085, z0 - 0.0045, { segments: 6 }), ...pins.map((u) => discAt(u, 0, 0.0095, l0 - 0.006, l0 - 0.0004, { segments: 6 })));
      return { arm, way, swing, pivot: [px, py] };
    }

    // Everything as the mechanism has it.
    pose(m) {
      const S = this.kind.strike, turn = Mechanism.Reduction * m.crankAngle, c = cos(turn), s = sin(turn);
      this.crank.at(0, 0, 0, m.crankAngle);
      this.coupling.local = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, Worm, Z.wheel, 1];
      for (const { arm, way, swing, pivot } of this.swings) {
        arm.turn(m.psi);
        swing.at(...pivot, 0, way > 0 ? arm.lean : PI - arm.lean);
      }
      const [{ arm, pivot }, other] = this.swings, [cx, cy] = this.center;
      const tip = [cx + arm.crank * cos(m.crankAngle), cy + arm.crank * sin(m.crankAngle)], top = [pivot[0] + arm.upper * cos(arm.lean), pivot[1] + arm.upper * sin(arm.lean)];
      this.link.at(...tip, 0, atan2(top[1] - tip[1], top[0] - tip[0]));
      this.middles = { link: [0.4 * tip[0] + 0.6 * top[0], 0.4 * tip[1] + 0.6 * top[1]] };
      if (!other) return;
      // The far arm reckons across out to the left.
      const [a, b] = other.arm.ends(arm.lean, other.arm.lean);
      this.bar.at(S - a[0], Hd + a[1], 0, atan2(b[1] - a[1], a[0] - b[0]));
      this.middles.bar = [S - 0.5 * (a[0] + b[0]), Hd + 0.5 * (a[1] + b[1])];
    }

    // The names of its parts, from afar and close up. From the car, what is before its
    // header goes unnamed.
    labels(add, m, { close, fromCar }) {
      const [cx, cy] = this.center, { link, bar } = this.middles, [{ arm, pivot }] = this.swings, { z } = m;
      add('motor', cx + MotorAt, cy + Worm + 0.05 + z, 0.15);
      add('worm gear', cx - 0.06, cy + 0.06 + z, Z.gear[0]);
      add('its cams, resistors and relays', cx + 0.2, cy + 0.2 + z, Z.box[0] + 0.06);
      add('drive arm', pivot[0] - 0.62 * arm.lower * cos(arm.lean), pivot[1] - 0.62 * arm.lower * sin(arm.lean) + z, Z.arm[1]);
      if (fromCar) return;
      add('crank', cx + 0.5 * arm.crank * cos(m.crankAngle), cy + 0.5 * arm.crank * sin(m.crankAngle) + z, Z.arm[0]);
      add('link to the arm', link[0], link[1] + z, Z.link[0]);
      if (bar) add('bar to the other arm', bar[0], bar[1] + z, Z.link[0]);
      if (close) add('pivot', pivot[0], pivot[1] + z, Z.arm[1]);
    }
  };
})();
