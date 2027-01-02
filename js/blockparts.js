'use strict';

// The solid drive block drawn, with its vane, the lock over the door and the
// retiring cam that works it. solidblock.js has what moves, and by how much.
//
// The block is on the hoistway door's leading panel, on an angle, just where GAL's
// pickup rollers would be, and the vane that stands in its notch on the car door's. On the hoistway header, over
// where that door shuts, a box has the hook in it. What lifts that is a rod along
// the header, from a bell crank off to the side with the roller on it; and before
// the roller, on the end of the car's own header, is the cam. All of the lock that
// is over the doors stops short of the car's sill, and only the roller, beyond the
// end of that, comes out farther.
const BlockParts = (() => {
  const { box, disc, discAt, rect, hull, plate, tube, coil, bolt } = Shapes;
  const { Paint, Lit, lamp, at, prism, arc, swung, sideDisc } = Look;
  const { Zinc, Bright, CarZinc, GrayPaint, Galvanized, Rubber, Nylon, Brass, Olive, Copper, Casting, Insulator, Stainless, HeaderPaint } = Paint;
  const { cos, sin, PI, asin, min, max } = Math;
  const B = SolidBlock, Hd = Entrance.Height;
  const Molded = { color: [0.05, 0.034, 0.024], rough: 0.55, pattern: 4 }, AngleSteel = { color: [0.19, 0.155, 0.13], metal: 0.5, rough: 0.55, pattern: 4 };

  // ---- Where things stand. ----

  // The block and its vane, how deep: short of the car's sill, and of the landing's.
  const Block = { back: 0.004, front: 0.0445, notch: 0.0245 };
  const Vane = { tip: 0.0285, r: 0.003, back: 0.058, half: B.VaneHalf, taper: 0.026, thick: 0.0032 };

  // The lock, from where the door's leading edge stands shut: the rod's height,
  // the hook's pin, its nose behind the keeper, and that.
  const RodY = Hd + 0.275, RodZ = 0.02;
  const HookPin = [-0.045, B.HookDrop], L = B.Latch;
  const Keeper = { left: 0.012, right: 0.028, top: -0.005 }, Nose = Keeper.right + L.play, Foot = Nose + 0.004, NoseLow = Keeper.top - L.depth;
  const Box = { left: -0.085, right: 0.066, bottom: -0.035, top: 0.075, back: -0.0065, front: 0.034 };
  // The contact: a bridge on the door, beside the keeper, and two fingers on the
  // hook, that reach it only with the door shut and the hook down.
  const Bridge = { at: -0.0015, top: -0.0088, half: 0.0105 }, FingerZ = [[0.0118, 0.014], [0.017, 0.0192]];
  const FingerLong = 0.0128 + (L.depth - L.contact) * ((Bridge.at - HookPin[0]) / B.HookArm);

  // The bell crank, out of the way of the car's platform, and the roller on it.
  const PinZ = 0.065, RollerZ = 0.08, RollerR = 0.025, CamFace = RollerZ + RollerR - B.Throw;
  const rollerX = (kind) => (kind.side ? -0.925 : -1.33);

  return class BlockParts {
    constructor(scene) {
      const { kind, strike } = scene;
      Object.assign(this, { scene, kind, strike });
      this.rollerX = rollerX(kind);
      this.pinX = this.rollerX + B.RollerArm;
      // The middle of the notch, in from the door's leading edge and up from the sill: as
      // the pair of rollers is, between them, and level with them.
      const { LockX, PickupX, RollerY } = scene.places;
      this.at = (LockX + PickupX) / 2;
      this.up = RollerY;
      this.vaneSides = [this.at - B.VaneWide / 2, this.at + B.VaneWide / 2];
      this.buildBlock(scene.hatch[0]);
      this.buildLock(scene.root);
      this.buildKeeper(scene.hatch[0]);
    }

    // On the door a formed strip, on that an angle, and under the angle's slotted
    // leg the block.
    buildBlock(door) {
      const mount = new Part(door).at(this.at, this.up), half = B.Long / 2, top = B.Thick / 2, end = half + 0.014;
      mount.put(GrayPaint, box(-end, top - 0.004, 0, end, top + 0.052, 0.0025), box(-end, top + 0.012, 0.0025, end, top + 0.0205, 0.0065, 0.0015), box(-end, top + 0.0345, 0.0025, end, top + 0.043, 0.0065, 0.0015));
      const slots = [-0.066, 0.066], deep = 0.0145;
      mount.put(AngleSteel, box(-end, top + 0.004, 0.0065, end, top + 0.04, 0.0105),
                prism([[-end, 0.0065], [end, 0.0065], [end, 0.0245], [-end, 0.0245]], top, top + 0.004, { holes: slots.map((x) => Shapes.roundRect(deep - 0.0036, x - 0.0135, deep + 0.0036, x + 0.0135, 0.0035)) }));
      for (const x of [-0.045, 0.045]) mount.put(Zinc, discAt(x, top + 0.0275, 0.0055, 0.0105, 0.0142, { segments: 6 }));

      const { back, front, notch } = Block, wide = B.Notch / 2, round = 0.021;
      const corner = (x, from, to) => arc(round, from, to, 10).map(([a, b]) => [x + a, front - round + b]);
      const outline = [[-half, back], [half, back], ...corner(half - round, 0, PI / 2), [wide, front], [wide, notch + 0.002], [wide - 0.002, notch], [-wide + 0.002, notch], [-wide, notch + 0.002], [-wide, front], ...corner(-half + round, PI / 2, PI)];
      this.block = new Part(mount).put(Molded, prism(outline, -top, top, { bevel: 0.0014 }));
      // Its bolts go along with it in the slots.
      for (const x of slots) {
        this.block.put(Zinc, at(disc(0.0092, top + 0.004, top + 0.0054, { segments: 24 }).alongY(), x, 0, deep), at(disc(0.0075, top + 0.0054, top + 0.0112, { segments: 6 }).alongY(), x, 0, deep));
      }
    }

    // On the door's top the keeper, a lug on a strap, with the contact's bridge; and
    // the rod the unlocking device pushes up under the hook's nose.
    buildKeeper(door) {
      const part = new Part(door).at(0, RodY), { left, right, top } = Keeper, foot = Hd - 0.045 - RodY, keyed = this.scene.keyAt[1] + 0.026 - RodY;
      part.put(Zinc, plate([[0.008, foot], [0.046, foot], [0.046, foot + 0.05], [right, -0.06], [right, top], [left, top], [left, -0.06], [0.008, foot + 0.05]], 0.0002, 0.005), box(left, -0.02, 0.005, right, top, 0.0125, 0.0008));
      for (const y of [foot + 0.012, foot + 0.034]) part.put(Zinc, bolt(0.027, y, 0.005, 0.0045));
      const { at: x, top: high, half } = Bridge;
      part.put(Insulator, box(x - half - 0.002, high - 0.0135, 0.0105, x + half + 0.002, high - 0.0016, 0.0205, 0.0005));
      part.put(Zinc, box(x + half - 0.004, high - 0.0135, 0.0045, left + 0.002, high - 0.0035, 0.0105));
      part.put(Copper, box(x - half, high - 0.0016, 0.0111, x + half, high, 0.0199, 0.0003));

      const tip = NoseLow - 0.0012, x0 = 0.06, x1 = Nose + 0.002;
      this.keyRod = new Part(part).put(Bright, at(disc(0.002, keyed, tip - 0.016, { segments: 14 }).alongY(), x0, 0, 0.0128), box(x0 - 0.005, keyed - 0.002, 0.004, x0 + 0.005, keyed + 0.001, 0.0148),
        box(x1 - 0.002, tip - 0.0185, 0.0068, x0 + 0.002, tip - 0.0155, 0.0148), box(x1 - 0.002, tip - 0.0185, 0.0068, x1 + 0.002, tip, 0.0098));
    }

    // The box on the header with the hook, the rod to it, and the bell crank.
    buildLock(root) {
      const { strike: S, pinX, kind } = this, { slow, behind } = this.scene, still = new Part(root).at(S, RodY), b = Box;
      const face = -0.068 - behind, near = slow ? -0.0347 : -0.068;
      this.box = still;
      still.put(Zinc, box(b.left, b.bottom, b.back, b.right, b.top, b.back + 0.0015), box(b.left, b.top - 0.0015, b.back, b.right, b.top, b.front), box(b.left, b.bottom, b.back, -0.024, b.bottom + 0.0015, b.front),
                box(b.left, b.bottom, b.back, b.left + 0.0015, -0.011, b.front), box(b.left, 0.011, b.back, b.left + 0.0015, b.top, b.front));
      for (const x of [-0.066, 0.03]) still.put(HeaderPaint, box(x, 0.032, near, x + 0.024, 0.07, b.back));
      for (const x of [-0.054, 0.042]) still.put(Zinc, bolt(x, 0.0635, b.back + 0.0015, 0.0045));
      still.put((this.scene.lampFor('doorLock', Lit.Red)), box(-0.079, -0.03, 0.01, -0.067, -0.018, 0.02, 0.002));
      still.put(Zinc, tube([[-0.066, b.top - 0.002, 0.014], [-0.066, b.top + 0.03, 0.014], [-0.066, b.top + 0.046, 0.007], [-0.066, b.top + 0.053, -0.01], [-0.066, b.top + 0.053, -0.079 - behind]], 0.0062, 14), at(disc(0.0095, 0, 0.008, { segments: 6 }).alongY(), -0.066, b.top, 0.014));

      // The hook: an arm from its pin out over the keeper, its nose sloped to ride
      // up over that, and a tail down to the rod.
      const [hx, hy] = HookPin, own = (o) => o.map(([x, y]) => [x - hx, y - hy]), z = [0.004, 0.01], up = NoseLow + L.depth;
      still.put(Zinc, discAt(hx, hy, 0.0095, b.back + 0.0015, z[0] - 0.0002), discAt(hx, hy, 0.0055, b.back, z[1] + 0.0042), discAt(hx, hy, 0.0088, z[1] + 0.0002, z[1] + 0.0022, { segments: 6 }));
      this.hook = new Part(still);
      this.hook.put(Olive, plate(hull([[0, 0, 0.0125], [0.031 - hx, 0.019 - hy, 0.0085]]), ...z), plate(hull([[0, 0, 0.0115], [0, -B.HookDrop, 0.0075]]), ...z),
                    plate(own([[Nose, 0.024], [Nose, NoseLow], [Foot, NoseLow], [Foot + L.ramp, up], [Foot + L.ramp, up + 0.008], [0.0405, 0.0245]]), ...z));
      this.hook.put(Insulator, box(-0.0115 - hx, 0.004 - hy, z[1], 0.0085 - hx, 0.03 - hy, 0.0205, 0.0008));
      this.hook.put(Zinc, discAt(0, -B.HookDrop, 0.0035, z[0], RodZ + 0.0055, { segments: 18 }), ...[-0.0065, 0.0035].map((x) => discAt(Bridge.at - hx + x + 0.0015, 0.022 - hy, 0.0024, 0.0205, 0.0215, { segments: 14 })));
      this.fingers = new Part(still).put(Copper, ...FingerZ.map(([z0, z1]) => box(-0.0032, 0, z0, 0.0032, 1, z1, 0.0003)));

      // The rod, a clevis at either end, and round it by the bell crank the spring
      // that has the hook down and the roller out.
      const far = pinX - S, guide = far + 0.125;
      this.rod = new Part(still);
      this.rod.put(Bright, at(disc(0.0038, 0.008, hx - 0.008 - far, { segments: 18 }).alongX(), far, 0, RodZ));
      for (const x of [far, hx]) this.rod.put(Zinc, box(x - 0.011, -0.0065, RodZ - 0.0045, x + 0.011, 0.0065, RodZ + 0.0045, 0.0012));
      this.rod.put(Brass, at(disc(0.0092, 0, 0.005, { segments: 6 }).alongX(), far + 0.06, 0, RodZ));
      this.springAt = [far + 0.065, guide - 0.002 - far - 0.065];
      this.spring = new Part(still).put(Bright, coil(0.0068, 0.0009, 1, 9).alongX());

      // What holds the bell crank, on the header and on the wall beyond its end.
      const x0 = far - 0.055, x1 = kind.side ? 0.0 - 0.06 : guide + 0.01, deep = PinZ + 0.014;
      still.put(Galvanized, box(x0, -0.045, face, x1, 0.045, face + 0.005));
      if (kind.side) still.put(Galvanized, box(x0, -0.045, -0.078 - behind, -0.105, 0.045, face));
      for (const x of [x0 + 0.014, ...(kind.side ? [-0.13] : [guide - 0.03])]) for (const y of [-0.033, 0.033]) still.put(Zinc, bolt(x, y, face + 0.005, 0.006));
      still.put(Casting, ...[-0.0235, 0.0185].map((y) => box(far - 0.017, y, face + 0.005, far + 0.017, y + 0.005, deep, 0.0012)), box(far + 0.0125, -0.0235, face + 0.005, far + 0.017, 0.0235, -0.004));
      for (const x of [guide, ...(kind.side ? [] : [-0.6])]) still.put(Galvanized, box(x - 0.002, -0.013, face, x + 0.002, 0.013, RodZ + 0.013, 0.0005), ...(x === guide ? [] : [box(x - 0.018, -0.013, face, x + 0.018, 0.013, face + 0.003)]));
      for (const x of [guide, ...(kind.side ? [] : [-0.6])]) still.put(Nylon, at(disc(0.0075, -0.0045, 0.0045, { segments: 20 }).alongX(), x, 0, RodZ));

      this.bell = new Part(still);
      const upright = (circles, y0, y1) => prism(hull(circles), y0, y1, { bevel: 0.0012 }), rz = RollerZ - PinZ, rx = -B.RollerArm;
      this.bell.put(Casting, upright([[0, 0, 0.0145], [rx + 0.026, rz, 0.0105]], -0.0055, 0.0055), upright([[0, 0, 0.0145], [0, -B.RodArm, 0.0095]], -0.0055, 0.0055), disc(0.0145, -0.0178, 0.0178).alongY(), sideDisc(0, rz, 0.0115, rx + 0.0165, rx + 0.032));
      this.bell.put(Bright, at(disc(0.0035, -0.011, 0.011, { segments: 18 }).alongY(), 0, 0, -B.RodArm), disc(0.005, -0.0275, 0.0275, { segments: 20 }).alongY(), sideDisc(0, rz, 0.0048, rx - 0.0145, rx + 0.02));
      this.roller = new Part(this.bell).put(Rubber, sideDisc(0, rz, RollerR, rx - 0.01, rx + 0.0105, { bore: 0.0105, bevel: 0.002 })).put(Brass, sideDisc(0, rz, 0.011, rx - 0.0108, rx + 0.0113));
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

      const x = this.rollerX, crank = { y: RodY + 0.37, z: 0.262 };
      // Its motor is over the doors: beyond them it would be in the way of whatever the
      // hoistway has there.
      this.cam = new CamParts(car, { x, y: RodY, face: CamFace, crank, inward: true });
      const plated = this.cam.back + 0.012, far = x + CamParts.Motor, end = Movfr.span(this.kind)[0], up = RodY + 0.06;
      const held = new Part(car);
      // An upright beside the cam, with a strap to the channel at either end, and an
      // angle from there to the header.
      held.put(Galvanized, box(x + 0.034, RodY - 0.2, plated, far, crank.y + 0.1, plated + 0.005), ...[-0.2, 0.15].map((y) => box(x - 0.022, RodY + y, plated, x + 0.05, RodY + y + 0.04, plated + 0.005)));
      held.put(Galvanized, box(x + 0.04, up, 0.172, end + 0.06, up + 0.04, 0.1765), box(x + 0.04, up, 0.172, end + 0.06, up + 0.0045, plated), box(far - 0.005, crank.y + 0.06, plated, far, crank.y + 0.1, 0.23));
      held.put(Zinc, ...[-0.18, 0.17].map((y) => discAt(x + 0.041, RodY + y, 0.0065, plated + 0.005, plated + 0.0105, { segments: 6 })));
      held.put(Zinc, ...[0.014, 0.045].map((d) => discAt(end + d, up + 0.022, 0.0065, 0.1765, 0.182, { segments: 6 })));
    }

    pose(m) {
      const { u } = m, turn = asin(min(1, max(-1, u / B.RollerArm))), lift = B.HookArm * sin(turn) * (B.RodArm / B.HookDrop), along = B.RodArm * sin(turn);
      this.block.at(m.clutch.blockSet, 0);
      swung(this.bell, this.pinX - this.strike, 0, PinZ, turn);
      this.rod.at(along, 0);
      const swing = asin(along / B.HookDrop);
      this.hook.at(...HookPin, 0, swing);
      const [from, long] = this.springAt;
      this.spring.local = [long - along, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, from + along, 0, RodZ, 1];
      // The fingers bear on the bridge while it is under them.
      const high = 0.004 + (Bridge.at - HookPin[0]) * sin(swing), free = high - FingerLong, over = Math.abs(m.hatch[0]) < Bridge.half;
      const low = over ? max(free, min(Bridge.top, high - 0.002)) : free;
      this.fingers.local = [1, 0, 0, 0, 0, high - low + 0.002, 0, 0, 0, 0, 1, 0, Bridge.at, low, 0, 1];
      this.keyRod.at(0, m.key ? lift + 0.0008 : 0);
      this.cam.pose(m.cam);
    }

    // The names, for whoever sees them.
    labels(add, m, { close, hidden }) {
      const { strike: S } = this, xh = S + m.hatch[0], xc = S + m.car[0], { z, cam } = m, deep = this.up + B.Thick / 2;
      const camX = this.rollerX, told = cam.lifted ? 'retiring cam, lifted' : cam.dropped ? 'retiring cam, dropped' : 'retiring cam';
      if (!close) {
        add('drive block', xh + this.at + B.Long / 2 - 0.02, this.up, Block.front);
        if (!hidden) add('vane', xc + this.at, this.up + z + 0.2, Vane.tip);
        add('interlock', S + Box.left + 0.02, RodY + 0.05, Box.front);
        add(told, camX, RodY + z - 0.2 + cam.rise, CamFace + cam.back, 'car');
        add('the cam’s motor', camX + 0.05, RodY + 0.5 + z, 0.42, 'car');
        return;
      }
      add('drive block', xh + this.at + B.Long / 2 - 0.016, this.up, Block.front);
      add('its notch', xh + this.at + B.Notch / 2 + m.clutch.blockSet, this.up, Block.front - 0.008);
      add('angle, slotted to set it', xh + this.at - B.Long / 2 - 0.004, deep + 0.003, 0.0245);
      if (!hidden) add('fixed vane', xc + this.vaneSides[1], this.up + z + 0.15, Vane.tip + 0.012);
      if (!m.coupledHere) add('vane clear of the block', xc + this.at, this.up + z + (z > 0 ? -1 : 1) * B.VaneHalf, 0.05, 'open');
      add(told, camX, RodY + z - 0.16 + cam.rise, CamFace + cam.back, 'car');
      add('the cam’s links', camX, RodY + z + 0.16, this.cam.back - 0.03, 'car');
      add('the cam’s rod', camX, RodY + z + 0.29, 0.2, 'car');
      add('the cam’s motor', camX + 0.05, RodY + 0.5 + z, 0.42, 'car');
      if (!m.inZone) add('car too far off for its cam to unlock the door', camX, RodY + z + (z > 0 ? -0.3 : 0.3), CamFace + 0.03, 'open');
      add('roller', camX, RodY + 0.018, RollerZ + RollerR - m.u);
      add('bell crank', this.pinX - 0.05, RodY, PinZ + 0.012);
      add('rod’s spring', this.pinX + 0.09, RodY + 0.006, RodZ);
      add('rod', (this.pinX + 0.13 + S) / 2, RodY, RodZ + 0.004);
      add('hook', S + 0.034, RodY + 0.018 + m.hookLift, 0.01);
      add('hook’s pin', S + HookPin[0], RodY + HookPin[1], 0.0142);
      add('keeper', xh + Keeper.right - 0.004, RodY + Keeper.top - 0.006, 0.0125);
      add('lock box', S + Box.left + 0.006, RodY + Box.top - 0.004, Box.front);
      add(m.doorLock ? 'door lock contact: made' : 'door lock contact: open', S + Bridge.at - 0.004, RodY + Bridge.top + 0.004, 0.0195, m.doorLock ? 'made' : 'open');
    }

    // Where to look for it, from the address bar: the lock with its rod and cam.
    get view() { return [[this.strike + (this.kind.side ? -0.22 : -0.66), RodY, 0.06], this.kind.side ? 1.1 : 1.8, 0.45, -0.12]; }
    get blockView() { return [[this.strike + this.at, this.up + 0.02, 0.03], 0.75, -0.5, 0.45]; }

    static Molded = Molded;
    static CarDoor = 0.125;
    static Places = { RodY, RodZ, RollerZ, RollerR, CamFace, PinZ, HookPin, Keeper, Nose, NoseLow, Foot, Bridge, Block, Vane, Box };
  };
})();
