'use strict';

// A retiring cam drawn: its face on two links, in a channel on the car. Freight.RetiringCam has
// how it moves, and is handed to it.
class CamFace {
  // On the car, before a roller that stands so far across and up; its face so far
  // from the landing when it is down. What holds it all is the car's own.
  constructor(car, { x, y, face }, moves) {
    const { box, disc } = Shapes, { at, sidePlate, sideDisc, sideHull } = Look, { GrayPaint, Rubber, SillSteel, Zinc, Bright } = Look.Paint;
    const C = moves, out = C.Link * (Math.cos(C.Dropped) - Math.cos(C.Lifted)), half = CamFace.Half, still = (this.still = new Part(car)), pin = face + 0.018, back = pin + C.Link * Math.cos(C.Dropped);
    Object.assign(this, { moves, x, y, face, pin, back });

    // The channel its links are in, and the rubber it comes back against.
    still.put(GrayPaint, box(x - half, y - 0.21, back - 0.012, x - half + 0.004, y + 0.2, back + 0.012), box(x + half - 0.004, y - 0.21, back - 0.012, x + half, y + 0.2, back + 0.012));
    const rest = back - 0.0125 - (pin + out + 0.004);
    still.put(Rubber, at(disc(0.012, 0, Math.max(0.006, rest)), x, y - 0.04, pin + out + 0.004));

    const plate = (this.plate = new Part(car)), flat = C.Flat, end = flat + C.End;
    const line = (d) => [[-end, face + C.Slant + d], [-flat, face + d], [flat, face + d], [end, face + C.Slant + d]];
    plate.put(SillSteel, sidePlate([...line(0).map(([u, z]) => [y + u, z]), ...line(0.008).reverse().map(([u, z]) => [y + u, z])], x - 0.025, x + 0.025, { bevel: 0.001 }));
    plate.put(GrayPaint, box(x - half + 0.005, y - 0.2, face + 0.008, x - half + 0.009, y + 0.23, pin + 0.01), box(x + half - 0.009, y - 0.2, face + 0.008, x + half - 0.005, y + 0.23, pin + 0.01));
    this.pins = [-0.16, 0.14];
    this.links = this.pins.map(() => new Part(car).put(Zinc, sideHull([[0, 0, 0.0095], [0, -C.Link, 0.0095]], x - 0.008, x + 0.008)).put(Bright, sideDisc(0, 0, 0.005, x - half - 0.003, x + half + 0.003), sideDisc(0, -C.Link, 0.005, x - half + 0.002, x + half - 0.002)));

  }

  // As wide as its channel is to either side of its middle.
  static Half = 0.02;

  // Where the mechanism has it.
  pose(cam) {
    const { y, back, moves: C } = this;
    this.plate.at(0, cam.rise, cam.back);
    this.links.forEach((part, k) => Look.tilt(part, 0, y + this.pins[k] - C.Link * Math.sin(C.Dropped), back, cam.angle));
  }
}

// One that a motor lifts back by a belt, a crank and a rod, as freight doors have.
class CamParts extends CamFace {
  // Its crank is at a height and depth of its own, and its motor to the left of it.
  constructor(car, { x, y, face, crank }) {
    super(car, { x, y, face }, Freight.RetiringCam);
    const { box, circle, hull } = Shapes, { sidePlate, sideDisc, sideHull } = Look;
    const { GrayPaint, Rubber, Zinc, Bright, MotorPaint, Casting } = Look.Paint, { cos, sin, PI } = Math, { still, plate, moves: C } = this;
    this.crankAt = crank;

    // The motor, its belt to the big wheel, and the crank on that.
    const x0 = x - CamParts.Motor, { y: u, z } = crank;
    still.put(GrayPaint, box(x0, u - 0.1, 0.216, x0 + 0.005, u + 0.25, z + 0.07), box(x0, u + 0.1, z - 0.06, x0 + 0.19, u + 0.106, z + 0.07), box(x0 + 0.06, u - 0.06, z - 0.05, x0 + 0.065, u + 0.1, z + 0.05));
    still.put(MotorPaint, sideDisc(u + 0.19, z, 0.08, x0 + 0.045, x0 + 0.19, { bevel: 0.008, segments: 40 }), box(x0 + 0.07, u + 0.255, z - 0.045, x0 + 0.17, u + 0.315, z + 0.045, 0.002));
    still.put(Zinc, sideDisc(u + 0.19, z, 0.02, x0 + 0.015, x0 + 0.035), sideDisc(u, z, 0.008, x0 + 0.005, x + 0.002));
    still.put(Rubber, sidePlate(hull([[u + 0.19, z, 0.0235], [u, z, 0.0885]], 56), x0 + 0.02, x0 + 0.03, { holes: [hull([[u + 0.19, z, 0.0195], [u, z, 0.0845]], 56)] }));
    const spokes = Array.from({ length: 4 }, (_, k) => circle(0.05 * cos((PI * k) / 2), 0.05 * sin((PI * k) / 2), 0.019));
    this.crank = new Part(car).put(Casting, sidePlate(circle(0, 0, 0.084, 48), x0 + 0.018, x0 + 0.032, { holes: spokes })).put(Zinc, sideHull([[0, 0, 0.016], [-C.Lift, 0, 0.012]], x - 0.012, x - 0.004), sideDisc(-C.Lift, 0, 0.0055, x - 0.014, x + 0.01));
    this.rod = new Part(car).put(Bright, box(-0.004, 0, -0.004, 0.004, 1, 0.004, 0.0005));
    this.rodFoot = [y + 0.215, this.pin];
    plate.put(Bright, sideDisc(...this.rodFoot, 0.006, x - 0.014, x + 0.014));
  }

  // How far its motor's bracket stands to the side of it.
  static Motor = 0.162;

  // And the crank and rod that lift it.
  pose(cam) {
    super.pose(cam);
    const { tilt, span } = Look, { sin, cos, acos, min, max } = Math, { x, moves: C, crankAt: { y: u, z } } = this;
    const turn = acos(min(1, max(-1, 1 - cam.rise / C.Lift)));
    tilt(this.crank, 0, u, z, turn);
    span(this.rod, x, [this.rodFoot[0] + cam.rise, this.rodFoot[1] + cam.back], [u - C.Lift * cos(turn), z - C.Lift * sin(turn)]);
  }
}

// One with its motor upright over it, which draws a plunger up into itself, as the B-2
// interlock's is in the maker's picture of a car's door operator: a can on an upright at the
// end of the header, its terminal box on top, and a boot round the plunger under it.
class PlungerCam extends CamFace {
  // The upright is to the right of it, from that deep, where the header's straps are.
  constructor(car, { x, y, face, strap }, moves) {
    super(car, { x, y, face }, moves);
    const { box, disc, lathe, tube } = Shapes, { at, sideDisc } = Look;
    const { GrayPaint, Galvanized, Rubber, Zinc, Bright, MotorPaint } = Look.Paint, { still, plate, back } = this;
    const z = (this.z = face + 0.118), foot = y + PlungerCam.Can, round = (shape, up) => at(shape.alongY(), x, up, z), side = x + 0.056;

    // The upright, with a strap to the channel at either end, and two bands round the can.
    const plated = back + 0.012;
    still.put(Galvanized, box(side, y - 0.2, Math.min(strap, plated - 0.03), side + 0.006, foot + 0.13, plated + 0.03), ...[-0.2, 0.15].map((v) => box(x - 0.022, y + v, plated, side, y + v + 0.04, plated + 0.005)));
    still.put(Zinc, ...[-0.18, 0.17].flatMap((v) => [sideDisc(y + v, plated + 0.018, 0.0065, side - 0.0055, side, { segments: 6 }), at(disc(0.005, plated - 0.0045, plated, { segments: 6 }), x + 0.036, y + v, 0)]));
    for (const v of [0.062, 0.118]) {
      still.put(Galvanized, round(disc(0.0525, 0, 0.016, { bore: 0.0495 }), foot + v), box(x + 0.0505, foot + v, z - 0.014, side + 0.0005, foot + v + 0.016, z + 0.014));
      still.put(Zinc, sideDisc(foot + v + 0.008, z, 0.006, side + 0.006, side + 0.011, { segments: 6 }));
    }
    // The can, drawn in toward the plunger, and its terminal box.
    still.put(MotorPaint, round(lathe([[0, 0], [0.027, 0], [0.027, 0.012], [0.05, 0.055], [0.05, 0.142], [0.054, 0.143], [0.054, 0.153], [0.05, 0.154], [0, 0.154]], 40), foot));
    still.put(GrayPaint, box(x - 0.032, foot + 0.154, z - 0.032, x + 0.032, foot + 0.222, z + 0.032, 0.002));
    // Its wires, in a flexible pipe down to the header.
    still.put(Zinc, at(disc(0.013, 0.03, 0.046, { segments: 6 }), x, foot + 0.19, z));
    still.put(Bright, tube([[x, foot + 0.19, z + 0.04], [x, foot + 0.19, z + 0.075], [x + 0.008, foot + 0.15, z + 0.096], [x + 0.03, foot + 0.02, z + 0.09], [x + 0.05, foot - 0.13, z + 0.06], [x + 0.1, foot - 0.2, z + 0.03], [x + 0.2, foot - 0.215, z + 0.024]], 0.0085, 14));

    // A lug behind the cam's face, the link from it, and the plunger with its boot.
    const [up, deep] = (this.lug = [y + 0.25, face + 0.07]);
    plate.put(GrayPaint, box(x - 0.004, up - 0.045, face + 0.0078, x + 0.004, up + 0.012, deep + 0.01, 0.001)).put(Bright, sideDisc(up, deep, 0.0055, x - 0.0125, x + 0.0125));
    this.headAt = this.head({ rise: 0, back: 0 });
    this.plunger = new Part(car).put(Zinc, box(x - 0.0125, this.headAt - 0.011, z - 0.0085, x - 0.0085, this.headAt + 0.016, z + 0.0085), box(x + 0.0085, this.headAt - 0.011, z - 0.0085, x + 0.0125, this.headAt + 0.016, z + 0.0085), box(x - 0.0125, this.headAt + 0.011, z - 0.0085, x + 0.0125, this.headAt + 0.017, z + 0.0085))
      .put(Bright, sideDisc(this.headAt, z, 0.005, x - 0.0145, x + 0.0145), round(disc(0.0075, 0, 0.1), this.headAt + 0.017));
    const folds = 8, pleats = Array.from({ length: 2 * folds + 1 }, (_, k) => [k % 2 ? 0.0165 : 0.0115, k / (2 * folds)]);
    this.boot = new Part(car).put(Rubber, lathe([[0, 0], ...pleats, [0, 1]], 24).alongY());
    this.rod = new Part(car).put(Zinc, ...[-1, 1].map((s) => box(Math.min(s * 0.0045, s * 0.008), -0.08, -0.007, Math.max(s * 0.0045, s * 0.008), 1.08, 0.007, 0.0005)));
  }

  // How far over the roller the can begins; and how long the link to its plunger is.
  static Can = 0.43;
  static Link = 0.09;

  // How high the plunger's head is, the cam so far up and back.
  head({ rise, back }) { return this.lug[0] + rise + Math.sqrt(PlungerCam.Link ** 2 - (this.z - this.lug[1] - back) ** 2); }

  // And the plunger and link that lift it.
  pose(cam) {
    super.pose(cam);
    const { x, y, z, lug } = this, up = this.head(cam), low = up + 0.017;
    this.plunger.at(0, up - this.headAt);
    this.boot.local = [1, 0, 0, 0, 0, y + PlungerCam.Can - low + 0.002, 0, 0, 0, 0, 1, 0, x, low, z, 1];
    Look.span(this.rod, x, [lug[0] + cam.rise, lug[1] + cam.back], [up, z]);
  }
}
