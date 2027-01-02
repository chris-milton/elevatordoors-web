'use strict';

// A retiring cam drawn: its face on two links, and the motor that lifts it back
// by a belt, a crank and a rod. Freight.RetiringCam has how it moves. Freight
// doors have one, and so do sliding doors that are driven by a solid block.
class CamParts {
  // On the car, before a roller that stands so far across and up; its face so far
  // from the landing when it is down, and the crank at its own height and depth. Its
  // motor is to the left of it, or to the right, over the doors, if that is where there
  // is room. What holds it all is the car's own.
  constructor(car, { x, y, face, crank, inward = false }) {
    const { box, disc, circle, hull } = Shapes, { at, sidePlate, sideDisc, sideHull } = Look;
    const { GrayPaint, Rubber, SillSteel, Zinc, Bright, MotorPaint, Casting } = Look.Paint, { cos, sin, PI, max } = Math;
    const C = Freight.RetiringCam, half = 0.02, still = new Part(car), pin = face + 0.018, back = pin + C.Link * cos(C.Dropped);
    Object.assign(this, { x, y, face, crankAt: crank, back });

    // The channel its links are in, and the rubber it comes back against.
    still.put(GrayPaint, box(x - half, y - 0.21, back - 0.012, x - half + 0.004, y + 0.2, back + 0.012), box(x + half - 0.004, y - 0.21, back - 0.012, x + half, y + 0.2, back + 0.012));
    const rest = back - 0.0125 - (pin + C.Out + 0.004);
    still.put(Rubber, at(disc(0.012, 0, max(0.006, rest)), x, y - 0.04, pin + C.Out + 0.004));

    const plate = (this.plate = new Part(car)), flat = C.Flat, end = flat + C.End;
    const line = (d) => [[-end, face + C.Slant + d], [-flat, face + d], [flat, face + d], [end, face + C.Slant + d]];
    plate.put(SillSteel, sidePlate([...line(0).map(([u, z]) => [y + u, z]), ...line(0.008).reverse().map(([u, z]) => [y + u, z])], x - 0.025, x + 0.025, { bevel: 0.001 }));
    plate.put(GrayPaint, box(x - half + 0.005, y - 0.2, face + 0.008, x - half + 0.009, y + 0.23, pin + 0.01), box(x + half - 0.009, y - 0.2, face + 0.008, x + half - 0.005, y + 0.23, pin + 0.01));
    this.pins = [-0.16, 0.14];
    this.links = this.pins.map(() => new Part(car).put(Zinc, sideHull([[0, 0, 0.0095], [0, -C.Link, 0.0095]], x - 0.008, x + 0.008)).put(Bright, sideDisc(0, 0, 0.005, x - half - 0.003, x + half + 0.003), sideDisc(0, -C.Link, 0.005, x - half + 0.002, x + half - 0.002)));

    // The motor, its belt to the big wheel, and the crank on that.
    const { y: u, z } = crank, out = CamParts.Motor;
    // From the motor's bracket, a and b toward the cam.
    const from = (a, b) => (inward ? [x + out - b, x + out - a] : [x - out + a, x - out + b]);
    const block = ([a, b], y0, z0, y1, z1, bevel) => box(a, y0, z0, b, y1, z1, bevel);
    // The motor sits on a shelf above the big wheel, or lower and behind it, its terminal
    // box on top or at its front.
    const [my, mz] = inward ? [u + 0.145, z + 0.12] : [u + 0.19, z];
    if (inward) still.put(GrayPaint, block(from(0, 0.005), u - 0.1, 0.216, u + 0.215, z + 0.2), block(from(0, 0.19), my - 0.088, z + 0.078, my - 0.08, z + 0.2), block(from(0, 0.065), u + 0.094, z - 0.05, u + 0.1, z - 0.012), block(from(0.06, 0.065), u - 0.06, z - 0.05, u + 0.1, z + 0.03));
    else still.put(GrayPaint, block(from(0, 0.005), u - 0.1, 0.216, u + 0.25, z + 0.07), block(from(0, 0.19), u + 0.1, z - 0.06, u + 0.106, z + 0.07), block(from(0.06, 0.065), u - 0.06, z - 0.05, u + 0.1, z + 0.05));
    still.put(MotorPaint, sideDisc(my, mz, 0.08, ...from(0.045, 0.19), { bevel: 0.008, segments: 40 }), inward ? block(from(0.07, 0.17), my - 0.045, mz - 0.11, my + 0.045, mz - 0.065, 0.002) : block(from(0.07, 0.17), my + 0.065, mz - 0.045, my + 0.125, mz + 0.045, 0.002));
    still.put(Zinc, sideDisc(my, mz, 0.02, ...from(0.015, 0.035)), sideDisc(u, z, 0.008, ...from(0.005, out + 0.002)));
    still.put(Rubber, sidePlate(hull([[my, mz, 0.0235], [u, z, 0.0885]], 56), ...from(0.02, 0.03), { holes: [hull([[my, mz, 0.0195], [u, z, 0.0845]], 56)] }));
    const spokes = Array.from({ length: 4 }, (_, k) => circle(0.05 * cos((PI * k) / 2), 0.05 * sin((PI * k) / 2), 0.019));
    this.crank = new Part(car).put(Casting, sidePlate(circle(0, 0, 0.084, 48), ...from(0.018, 0.032), { holes: spokes })).put(Zinc, sideHull([[0, 0, 0.016], [-C.Lift, 0, 0.012]], ...from(out - 0.012, out - 0.004)), sideDisc(-C.Lift, 0, 0.0055, ...from(out - 0.014, out + 0.01)));
    this.rod = new Part(car).put(Bright, box(-0.004, 0, -0.004, 0.004, 1, 0.004, 0.0005));
    this.rodFoot = [y + 0.215, pin];
    plate.put(Bright, sideDisc(...this.rodFoot, 0.006, x - 0.014, x + 0.014));
  }

  // How far its motor's bracket stands to the side of it.
  static Motor = 0.162;

  // Where the mechanism has it, and the crank and rod that lift it.
  pose(cam) {
    const C = Freight.RetiringCam, { tilt, span } = Look, { sin, cos, acos, min, max } = Math, { x, y, back, crankAt: { y: u, z } } = this;
    this.plate.at(0, cam.rise, cam.back);
    this.links.forEach((part, k) => tilt(part, 0, y + this.pins[k] - C.Link * sin(C.Dropped), back, cam.angle));
    const turn = acos(min(1, max(-1, 1 - cam.rise / C.Lift)));
    tilt(this.crank, 0, u, z, turn);
    span(this.rod, x, [this.rodFoot[0] + cam.rise, this.rodFoot[1] + cam.back], [u - C.Lift * cos(turn), z - C.Lift * sin(turn)]);
  }
}
