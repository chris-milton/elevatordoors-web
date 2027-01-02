'use strict';

// The Westinghouse B-2 interlock drawn, with its solid drive block, the vane in that, and
// the retiring cam that works it. solidblock.js has what moves, and by how much.
//
// The block is on the hoistway door's leading panel, just where GAL's pickup rollers
// would be, and the vane that stands in its slot on the car door's. The latch is on that
// panel's first hanger, and drops in behind the low end wall of a box on the header. In
// that a lever lifts it, rocked by a shaft along the header; and off to the side, on the
// shaft's end, is an arm with the roller, and before that, on the end of the car's own
// header, the cam. All of the lock that is over the doors stops short of the car's sill,
// and only the roller, beyond the end of that, comes out farther.
const BlockParts = (() => {
  const { box, disc, discAt, circle, rect, hull, plate, tube, coil, bolt } = Shapes;
  const { Paint, Lit, lamp, at, prism, arc, tilt, sidePlate, sideDisc, sideHull } = Look;
  const { Zinc, Bright, CarZinc, GrayPaint, Galvanized, Rubber, Nylon, Brass, Olive, Copper, Casting, Insulator, Stainless, HeaderPaint } = Paint;
  const { cos, sin, PI, asin, min, max } = Math;
  const B = SolidBlock, Hd = Entrance.Height;
  const Molded = { color: [0.036, 0.027, 0.021], rough: 0.55, pattern: 4 }, Micarta = { color: [0.3, 0.12, 0.045], rough: 0.5 }, BaseSteel = { color: [0.12, 0.088, 0.068], metal: 0.5, rough: 0.55, pattern: 4 };

  // ---- Where things stand. ----

  // The block and its vane, how deep: short of the car's sill, and of the landing's.
  const Block = { back: 0.004, front: 0.0445, slot: 0.0245 };
  const Vane = { tip: 0.0285, r: 0.003, back: 0.058, half: B.VaneHalf, taper: 0.026, thick: 0.0032 };

  // The lock, from where the door's leading edge stands shut and the shaft's middle: how
  // high that is, and how deep; and the cam's middle, level with the roller.
  const ShaftY = Hd + 0.0565, ShaftZ = 0.029, ShaftR = 0.00635, CamY = ShaftY + 0.105, L = B.Latch;
  const Box = { left: -0.096, right: 0.03, bottom: -0.0125, top: 0.058, back: -0.005, front: 0.042, wall: 0.0025 };
  // The end wall that is the keeper, and behind it the latch's nose; the latch's pin and
  // the stop its arm rests on, both on the hanger; and its arm, over the wall.
  const Keeper = { right: Box.right, left: Box.right - Box.wall, top: 0.014 };
  const Nose = Keeper.left - L.play, NoseLow = Keeper.top - L.depth, Arm = { low: 0.0165, high: 0.025 };
  const LatchPin = [Nose + B.Latched.nose, 0.0205], Stop = { x: LatchPin[0] - 0.042, y: 0.006, r: 0.0103 }, LatchZ = [0.009, 0.0225];
  const Hanger = 0.084;
  // The finger round under that stop, and the key's rod under it: how high that is there,
  // the latch swung so far.
  const ClawIn = Stop.r + 0.0056, ClawOut = ClawIn + 0.005, KeyX = Stop.x + 0.0112;
  const clawLow = (swing) => {
    const dx = Stop.x - LatchPin[0], dy = Stop.y - LatchPin[1], x = LatchPin[0] + dx * cos(swing) - dy * sin(swing), y = LatchPin[1] + dx * sin(swing) + dy * cos(swing);
    return y - Math.sqrt(ClawOut * ClawOut - (KeyX - x) * (KeyX - x));
  };
  // The lever, its lip under the nose and its eye on the shaft's pin.
  const LeverPin = [LatchPin[0] - B.Latched.lip - B.Lever.lip, 0], EyeX = LeverPin[0] - B.Lever.eye, LipUp = NoseLow - 0.0005 + (B.eyeAt(0) * B.Lever.lip) / B.Lever.eye;
  // The contact: a copper strip under a block on the nose, that comes down on two fingers.
  const Strip = { left: -0.019, right: -0.0115, low: 0.0233 }, FingerZ = [[0.0102, 0.0142], [0.0188, 0.0228]];
  const Finger = { x: -0.066, y: 0.0225, long: 0.0512 }, StripArm = LatchPin[0] - (Strip.left + Strip.right) / 2;
  const fingerFree = Strip.low + (StripArm * (L.depth - L.contact)) / B.Latched.nose;

  // The roller on its arm, out of the way of the car's platform.
  const RollerZ = ShaftZ + B.Lean, RollerR = 0.02, CamFace = RollerZ + RollerR - B.Throw, LeanBack = asin(B.Lean / B.Arm);
  const rollerX = (kind) => (kind.side ? -0.925 : -1.33);

  return class BlockParts {
    constructor(scene) {
      const { kind, strike } = scene;
      Object.assign(this, { scene, kind, strike });
      this.rollerX = rollerX(kind);
      // The middle of the slot, in from the door's leading edge and up from the sill: as
      // the pair of rollers is, between them, and level with them.
      const { LockX, PickupX, RollerY } = scene.places;
      this.at = (LockX + PickupX) / 2;
      this.up = RollerY;
      this.vaneSides = [this.at - B.VaneWide / 2, this.at + B.VaneWide / 2];
      this.buildBlock(scene.hatch[0]);
      this.buildLock(scene.root);
      this.buildLatch(scene.hatch[0]);
    }

    // On the door a formed strip, and bolted to that, upright, the block's steel base with
    // the block standing out from it.
    buildBlock(door) {
      const mount = new Part(door).at(this.at, this.up), half = B.Long / 2, top = B.Thick / 2, end = B.Base / 2, z = Block.back + 0.0065;
      const low = -top - 0.007, high = top + 0.031, row = top + 0.0165, slots = [-0.101, 0.101];
      mount.put(GrayPaint, box(-end - 0.01, low - 0.004, 0, end + 0.01, high + 0.006, 0.0025), ...[low + 0.002, high - 0.014].map((y) => box(-end - 0.01, y, 0.0025, end + 0.01, y + 0.012, z, 0.0015)));
      this.block = new Part(mount).put(BaseSteel, plate(rect(-end, low, end, high), z, z + 0.004, { holes: slots.map((x) => Shapes.roundRect(x - 0.0155, row - 0.0042, x + 0.0155, row + 0.0042, 0.0041)) }));
      const { front, slot } = Block, back = z + 0.004, wide = B.Slot / 2, round = 0.021;
      const corner = (x, from, to) => arc(round, from, to, 10).map(([a, b]) => [x + a, front - round + b]);
      const outline = [[-half, back], [half, back], ...corner(half - round, 0, PI / 2), [wide, front], [wide, slot + 0.002], [wide - 0.002, slot], [-wide + 0.002, slot], [-wide, slot + 0.002], [-wide, front], ...corner(-half + round, PI / 2, PI)];
      this.block.put(Molded, prism(outline, -top, top, { bevel: 0.0014 }));
      // Its bolts stay where they are, and it goes along by the slots.
      for (const x of slots) mount.put(Zinc, discAt(x, row, 0.0098, back, back + 0.0014, { segments: 24 }), discAt(x, row, 0.0078, back + 0.0014, back + 0.0072, { segments: 6 }));
    }

    // On the door's first hanger the latch's pin, the stop, and the latch: a hub, an arm
    // over the box's wall, its nose in an insulating shoe, and a finger that goes round
    // under the stop, so that it lifts only so far. On the nose the contact's bridge. And
    // the rod the unlocking device pushes up under that finger.
    buildLatch(door) {
      const part = new Part(door).at(0, ShaftY), [px, py] = LatchPin, [z0, z1] = LatchZ, own = (o) => o.map(([x, y]) => [x - px, y - py]);
      part.put(Zinc, discAt(px, py, 0.0048, 0.005, z1 + 0.0038, { segments: 20 }), discAt(px, py, 0.0085, 0.0052, z0 - 0.0004, { segments: 24 }), discAt(Stop.x, Stop.y, 0.0042, 0.005, 0.0212, { segments: 20 }), discAt(Stop.x, Stop.y, 0.0078, 0.0195, 0.0206, { segments: 24 }));
      part.put(Rubber, discAt(Stop.x, Stop.y, Stop.r, 0.0062, 0.0192, { bore: 0.0042, bevel: 0.001 }));
      part.put(Bright, at(disc(0.0009, -0.0072, 0.0072, { segments: 8 }).alongY(), px, py, z1 + 0.0022));

      const latch = (this.latch = new Part(part)), slope = Nose - (L.top - Box.wall), tip = slope - L.ramp, split = Nose - 0.0195;
      const inner = ClawIn, outer = ClawOut, curl = (r, from, to) => arc(r, from, to, 16).map(([a, b]) => [Stop.x + a, Stop.y + b]);
      latch.put(GrayPaint, discAt(0, 0, 0.0098, z0, z1, { bevel: 0.001 }), plate(own([[Nose - 0.001, Arm.low], [px, Arm.low], [px, Arm.high + 0.0015], [px - 0.014, Arm.high], [Nose - 0.001, Arm.high]]), z0, z1, { bevel: 0.001 }));
      latch.put(GrayPaint, plate(own([[split, NoseLow], [Nose, NoseLow], [Nose, Arm.high], [split, Arm.high]]), z0, z1, { bevel: 0.0006 }));
      latch.put(GrayPaint, plate(own([...curl(outer, -0.72 * PI, 0), [Stop.x + outer, Arm.low + 0.002], [Stop.x + inner, Arm.low + 0.002], ...curl(inner, -0.72 * PI, 0).reverse()]), z0, 0.0172, { bevel: 0.0008 }));
      // A tab under its hub, with two holes in it.
      latch.put(GrayPaint, plate(own([[px - 0.0052, 0.016], [px - 0.0044, -0.0045], [px + 0.0044, -0.0045], [px + 0.0052, 0.016]]), z0, z0 + 0.0048, { holes: [0.0015, 0.0078].map((y) => circle(0, y - py, 0.0014, 12)) }));
      latch.put(Insulator, plate(own([[split + 0.0008, NoseLow], [split + 0.0075, Arm.high + 0.0004], [tip, Arm.high + 0.0004], [tip, NoseLow + L.depth], [slope, NoseLow]]), z0 - 0.0009, z1 + 0.0009, { bevel: 0.0005 }));
      latch.put(Micarta, box(Strip.left - 0.002 - px, Strip.low + 0.0018 - py, z0 - 0.0005, 0.02 - px, Strip.low + 0.0064 - py, z1 + 0.002, 0.0006));
      latch.put(Copper, box(Strip.left - px, Strip.low - py, z0, Strip.right - px, Strip.low + 0.0018 - py, z1 + 0.0015, 0.0002));
      for (const [x, z] of [[0.0125, 0.0122], [0.0125, 0.0192], [(Strip.left + Strip.right) / 2, 0.0157]]) latch.put(Zinc, at(disc(0.0026, 0, 0.0016, { segments: 16 }).alongY(), x - px, Strip.low + 0.0064 - py, z));

      const keyed = this.scene.keyAt[1] + 0.026 - ShaftY, x = KeyX;
      this.keyRod = new Part(part).put(Bright, at(disc(0.002, keyed, clawLow(0) - 0.0006, { segments: 14 }).alongY(), x, 0, 0.0128), box(x - 0.005, keyed - 0.002, 0.004, x + 0.005, keyed + 0.001, 0.0148));
    }

    // The box on the header, its cover off: the lever, the contact's fingers on their base,
    // and the shaft, out through its other end to the roller's arm.
    buildLock(root) {
      const { strike: S, kind } = this, { behind } = this.scene, still = new Part(root).at(S, ShaftY), b = Box, w = b.wall;
      const face = -0.068 - behind, bore = circle(0, ShaftZ, 0.0078);
      this.box = still;
      still.put(GrayPaint, box(b.left, b.bottom, b.back, b.right, b.top, b.back + 0.0015), box(b.left, b.top - 0.0015, b.back, b.right, b.top, b.front), box(b.left, b.bottom, b.back, b.right, b.bottom + 0.0015, b.front),
                sidePlate(rect(b.bottom, b.back, b.top, b.front), b.left, b.left + w, { holes: [bore] }), sidePlate(rect(b.bottom, b.back, Keeper.top, b.front), Keeper.left, Keeper.right, { holes: [bore], bevel: 0.0004 }));
      still.put(Brass, ...[[b.left - 0.0016, b.left + w + 0.002], [Keeper.left - 0.002, Keeper.right + 0.0016]].map(([x0, x1]) => sideDisc(0, ShaftZ, 0.0078, x0, x1, { bore: ShaftR })), sideDisc(0, ShaftZ, 0.0094, b.left + w, b.left + w + 0.0016, { bore: ShaftR }), sideDisc(0, ShaftZ, 0.0094, Keeper.left - 0.0016, Keeper.left, { bore: ShaftR }));
      // Two brackets hold it to the header, under the tracks.
      for (const x of [-0.083, 0.002]) {
        still.put(HeaderPaint, box(x, b.top - 0.0045, face, x + 0.024, b.top - 0.001, b.back), box(x, 0.02, face, x + 0.024, b.top - 0.001, face + 0.0035), box(x, 0.03, b.back - 0.0035, x + 0.024, b.top - 0.001, b.back));
        still.put(Zinc, bolt(x + 0.012, 0.044, b.back + 0.0015, 0.004), bolt(x + 0.012, 0.036, face + 0.0035, 0.0045));
      }
      still.put((this.scene.lampFor('doorLock', Lit.Red)), box(b.left + 0.005, 0.04, 0.02, b.left + 0.017, 0.052, 0.03, 0.002));
      still.put(Zinc, tube([[-0.079, b.top - 0.002, 0.012], [-0.079, 0.315, 0.012], [-0.079, 0.336, 0.006], [-0.079, 0.3465, -0.01], [-0.079, 0.3465, -0.079 - behind]], 0.0062, 14), at(disc(0.0095, 0, 0.008, { segments: 6 }).alongY(), -0.079, b.top, 0.012));

      // The lever, on a pin from the back of the box.
      const [lx, ly] = LeverPin, lip = B.Lever.lip, eye = -B.Lever.eye, lever = (this.lever = new Part(still));
      still.put(Bright, discAt(lx, ly, 0.0036, b.back + 0.001, 0.0138, { segments: 20 }));
      lever.put(Zinc, discAt(0, 0, 0.0076, -0.0022, 0.0122, { bore: 0.0036, bevel: 0.0008 }), discAt(eye, 0, 0.0056, -0.0022, 0.0108, { bore: 0.0026, bevel: 0.0008 }));
      lever.put(Zinc, plate([[eye + 0.003, -0.0036], [-0.004, -0.0046], [-0.004, 0.0034], [eye + 0.003, 0.0028]], -0.0015, 0.0102, { bevel: 0.0008 }),
                plate([[0.004, -0.0046], [lip - 0.002, -0.0036], [lip + 0.0032, 0.0016], [lip + 0.0032, LipUp - 0.0012], [lip + 0.001, LipUp], [lip - 0.002, LipUp - 0.0006], [lip - 0.0032, 0.0042], [lip - 0.008, 0.0026], [0.004, 0.0034]], -0.0015, 0.0205, { bevel: 0.0008 }));

      // The contact's base, on a lug off the back, its two fingers between its ribs, each
      // with a screw and a spring over it and a braid to its terminal.
      still.put(GrayPaint, box(-0.076, 0.0118, b.back + 0.001, -0.05, 0.0195, 0.0062));
      still.put(Insulator, box(-0.0835, 0.0115, 0.0058, -0.0345, 0.0148, 0.0262, 0.0006), ...[[0.0058, 0.0078], [0.0155, 0.0175], [0.0242, 0.0262]].map(([z0, z1]) => box(-0.0835, 0.0115, z0, -0.0345, 0.0245, z1, 0.0005)), box(-0.0835, 0.0115, 0.0058, -0.0745, 0.0215, 0.0262, 0.0006));
      this.fingers = new Part(still).at(Finger.x, Finger.y);
      for (const [z0, z1] of FingerZ) {
        const z = (z0 + z1) / 2, up = (x, r, y0, y1, n = 18) => at(disc(r, y0, y1, { segments: n }).alongY(), x, 0, z);
        this.fingers.put(Bright, box(0, -0.0016, z0, Finger.long + 0.004, -0.0003, z1, 0.0002)).put(Copper, at(disc(0.0019, -0.0005, 0, { segments: 14 }).alongY(), Finger.long, 0, z));
        still.put(Zinc, up(-0.044, 0.0011, 0.0148, 0.0365), up(-0.044, 0.0032, 0.0365, 0.0392), up(-0.079, 0.0034, 0.0215, 0.0238, 6), up(-0.079, 0.0016, 0.0238, 0.0268));
        still.put(Bright, at(coil(0.0024, 0.0004, 0.0095, 6).alongY(), -0.044, 0.0268, z));
        still.put(Copper, tube([[-0.079, 0.0242, z], [-0.074, 0.0285, z], [-0.068, 0.0268, z], [-0.0645, 0.0232, z]], 0.0008, 7));
      }

      // The shaft, with the pin across it for the lever's eye, and on its far end the arm:
      // a strap bent back on itself round the shaft and clamped, and the roller at its top.
      const far = this.rollerX - S, shaft = (this.shaft = new Part(still));
      shaft.put(Bright, sideDisc(0, 0, ShaftR, far - 0.024, Keeper.right + 0.005, { segments: 24 }));
      const pin = new Part(shaft);
      tilt(pin, 0, 0, 0, B.PinUp);
      shaft.put(Zinc, sideDisc(0, 0, 0.0088, b.left - 0.0066, b.left - 0.0018, { segments: 24 }));
      pin.put(Zinc, discAt(EyeX, 0, 0.0024, -B.Pin - 0.0045, 0.0092, { segments: 16 }));
      const arm = (this.arm = new Part(shaft)), out = far - 0.0165;
      tilt(arm, 0, 0, 0, LeanBack);
      arm.put(Zinc, sideHull([[0, 0, 0.0115], [B.Arm, 0, 0.0098]], out, out + 0.0028), sideHull([[0, 0, 0.0115], [0.016, 0, 0.0115]], out + 0.0118, out + 0.0146), box(out, -0.0143, -0.0088, out + 0.0146, -0.0112, 0.0088, 0.0008), sideDisc(0, 0, 0.0092, out + 0.0028, out + 0.0118, { segments: 24 }));
      arm.put(Bright, sideDisc(0.0178, 0, 0.0028, out - 0.006, out + 0.0185), sideDisc(0.0178, 0, 0.0058, out - 0.0036, out, { segments: 6 }), sideDisc(0.0178, 0, 0.0056, out + 0.0146, out + 0.0168));
      this.roller = new Part(arm).put(Rubber, sideDisc(B.Arm, 0, RollerR, far - 0.0095, far + 0.0075, { bore: 0.0118, bevel: 0.0035 })).put(Zinc, sideDisc(B.Arm, 0, 0.0118, far - 0.0088, far + 0.0068));
      arm.put(Bright, sideDisc(B.Arm, 0, 0.0038, out - 0.0062, far + 0.0085), sideDisc(B.Arm, 0, 0.0072, far + 0.0072, far + 0.0122, { segments: 6 }), sideDisc(B.Arm, 0, 0.0062, out - 0.0042, out, { segments: 6 }));

      // What else the shaft turns in, by the arm, on the header's end or the wall.
      const held = far + 0.07, [back, foot] = kind.side ? [-0.078 - behind, -0.03] : [face, 0.022];
      still.put(Galvanized, box(held - 0.002, foot, back, held + 0.03, foot + 0.045, back + 0.004), box(held - 0.002, min(foot + 0.01, -0.0135), 0.012, held + 0.002, foot + 0.045, ShaftZ + 0.0135, 0.0005), box(held - 0.002, foot, back, held + 0.002, foot + 0.045, 0.014, 0.0005));
      for (const y of [foot + 0.011, foot + 0.034]) still.put(Zinc, bolt(held + 0.017, y, back + 0.004, 0.0045));
      still.put(Nylon, sideDisc(0, ShaftZ, 0.0105, held - 0.0055, held + 0.0055, { bore: ShaftR }));
    }

    // On the car door's leading panel, the vane, on two brackets; and on the end of
    // the header over it, the cam.
    buildCar(car, door) {
      const { back, half, thick } = Vane, [x0, x1] = this.vaneSides, face = BlockParts.CarDoor;
      const vane = (this.vane = new Part(door).at(0, this.up)).put(Stainless, ...Look.vane({ ...Vane, x0, x1 }));
      // The brackets reach back to the door on its leading edge's side, as the drive arm
      // and its link go by on the other, and one is over those and the other under.
      for (const y of [-0.2, 0.2]) {
        const out = x0 - 0.034;
        vane.put(CarZinc, box(out, y - 0.024, back, x1, y + 0.024, back + 0.0035), box(out, y - 0.024, back, out + 0.0035, y + 0.024, face), box(out - 0.046, y - 0.024, face - 0.0035, out + 0.0035, y + 0.024, face));
        vane.put(CarZinc, prism([[out + 0.003, back + 0.003], [out + 0.003, back + 0.034], [out + 0.032, back + 0.003]], y - 0.0015, y + 0.0015));
        vane.put(CarZinc, ...[-0.012, 0.012].map((v) => discAt(out - 0.026, y + v, 0.006, face - 0.0082, face - 0.0035, { segments: 6 })));
        vane.put(Zinc, ...[-0.013, 0.013].map((v) => discAt((x0 + x1) / 2, y + v, 0.005, back - thick - 0.0042, back - thick, { segments: 6 })));
      }

      // The cam, its motor upright over it, and the straps from its upright to the header.
      const x = this.rollerX, strap = 0.172, end = Movfr.span(this.kind)[0], up = Hd + 0.335, side = x + 0.056;
      this.cam = new PlungerCam(car, { x, y: CamY, face: CamFace, strap }, Freight.RetiringCam);
      const held = new Part(car);
      held.put(Galvanized, box(side, up, strap, end + 0.06, up + 0.04, strap + 0.0045), box(side, up, strap, end + 0.06, up + 0.0045, this.cam.back + 0.012));
      held.put(Zinc, ...[0.014, 0.045].map((d) => discAt(end + d, up + 0.022, 0.0065, strap + 0.0045, 0.182, { segments: 6 })));
    }

    pose(m) {
      this.block.at(m.clutch.blockSet, 0);
      // The lever only pushes the latch up, which may be higher than that has it.
      const swing = -asin(m.hookLift / B.Latched.nose);
      tilt(this.shaft, 0, 0, ShaftZ, -B.turnAt(m.shaft));
      this.lever.at(...LeverPin, 0, -asin(B.eyeAt(m.shaft) / B.Lever.eye));
      this.latch.at(...LatchPin, 0, swing);
      // The strip bears on the fingers while it is over them.
      const low = Strip.low + StripArm * sin(-swing), over = Math.abs(m.hatch[0]) < 0.008;
      this.fingers.at(Finger.x, Finger.y, 0, asin(((over ? min(low, fingerFree) : fingerFree) - Finger.y) / Finger.long));
      this.keyRod.at(0, m.key ? clawLow(swing) - clawLow(0) + 0.0004 : 0);
      this.cam.pose(m.cam);
    }

    // The names, for whoever sees them.
    labels(add, m, { close, hidden }) {
      const { strike: S } = this, xh = S + m.hatch[0], xc = S + m.car[0], { z, cam } = m, deep = this.up + B.Thick / 2;
      const camX = this.rollerX, told = cam.lifted ? 'retiring cam, lifted' : cam.dropped ? 'retiring cam, dropped' : 'retiring cam';
      if (!close) {
        add('drive block', xh + this.at + B.Long / 2 - 0.02, this.up, Block.front);
        if (!hidden) add('vane', xc + this.at, this.up + z + 0.2, Vane.tip);
        add('interlock', S + Box.left + 0.02, ShaftY + 0.05, Box.front);
        add(told, camX, CamY + z - 0.2 + cam.rise, CamFace + cam.back, 'car');
        add('the cam’s motor', camX, CamY + PlungerCam.Can + 0.11 + z, this.cam.z - 0.05, 'car');
        return;
      }
      const lean = LeanBack + asin(this.shaft.local[6]), up = (r) => [ShaftY + r * cos(lean), ShaftZ + r * sin(lean)];
      add('drive block', xh + this.at + B.Long / 2 - 0.016, this.up, Block.front);
      add('its slot', xh + this.at + B.Slot / 2 + m.clutch.blockSet, this.up, Block.front - 0.008);
      add('base, slotted to set it', xh + this.at - B.Base / 2 + 0.006, deep + 0.024, 0.0145);
      if (!hidden) add('fixed vane', xc + this.vaneSides[1], this.up + z + 0.15, Vane.tip + 0.012);
      if (!m.coupledHere) add('vane clear of the block', xc + this.at, this.up + z + (z > 0 ? -1 : 1) * B.VaneHalf, 0.05, 'open');
      add(told, camX, CamY + z - 0.16 + cam.rise, CamFace + cam.back, 'car');
      add('the cam’s links', camX, CamY + z + 0.16, this.cam.back - 0.03, 'car');
      add('the cam’s rod', camX, CamY + z + 0.29, 0.2, 'car');
      add('the cam’s motor', camX, CamY + PlungerCam.Can + 0.11 + z, this.cam.z - 0.05, 'car');
      if (!m.inZone) add('car too far off for its cam to unlock the door', camX, CamY + z + (z > 0 ? -0.3 : 0.3), CamFace + 0.03, 'open');
      add('roller', camX, up(B.Arm + 0.014)[0], up(B.Arm)[1] + 0.012);
      add('roller arm', camX - 0.016, ...up(0.06));
      add('shaft', (camX + S + Box.left) / 2, ShaftY, ShaftZ + ShaftR);
      add('lever', S + LeverPin[0] + B.Lever.lip, ShaftY + LipUp - 0.003, 0.0205);
      add('pin across the shaft', S + EyeX, ShaftY - 0.004, ShaftZ + 0.008);
      add('latch, on the door’s hanger', xh + LatchPin[0] - 0.016, ShaftY + Arm.high, LatchZ[1]);
      add('latch’s stop', xh + Stop.x, ShaftY + Stop.y, 0.0206);
      add('end wall, the keeper', S + Keeper.right, ShaftY - 0.003, Box.front);
      add('interlock box', S + Box.left + 0.006, ShaftY + Box.top - 0.004, Box.front);
      add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', S + Strip.left, ShaftY + Strip.low + 0.004, LatchZ[1] + 0.002, m.doorLock ? 'made' : 'open');
    }

    // Where to look for it, from the address bar: the lock with its shaft and cam.
    get view() { return [[this.strike + (this.kind.side ? -0.22 : -0.66), ShaftY + 0.05, 0.06], this.kind.side ? 1.1 : 1.8, 0.45, -0.12]; }
    get blockView() { return [[this.strike + this.at, this.up + 0.02, 0.03], 0.75, -0.5, 0.45]; }

    static Molded = Molded;
    static CarDoor = 0.125;
    static Hanger = Hanger;
    static Places = { ShaftY, ShaftZ, CamY, RollerZ, RollerR, CamFace, Keeper, Nose, NoseLow, LatchPin, LeverPin, EyeX, LipUp, Strip, Block, Vane, Box };
  };
})();
