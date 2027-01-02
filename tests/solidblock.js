'use strict';

// The Westinghouse B-2, its solid drive block and the retiring cam for its lock: the
// order in which it unlocks and locks, that nothing moves before the cam is down, how
// far off level it works, its settings and faults, and that as it is drawn what touches
// touches, what the cam moves moves the rest, and the car can go by.
function SolidBlockTests(test, check) {
  const Inches = 39.3701, B = SolidBlock, kinds = Entrance.all;
  const fitted = (kind = Entrance.center, change = {}) => {
    const doors = new Doors();
    doors.fit(kind.key, 'block');
    for (const [name, value] of Object.entries(change)) doors.set(name, value);
    return doors;
  };
  // The car called to run, or not, and time for the cam to be lifted or come down.
  const called = (doors, on = true) => { doors.setRun(on); doors.advance(1.2); };
  // Shut at the landing it is unlocked, the cam down; called to run it locks.
  const locks = (doors) => {
    const m = doors.mechanism, unlocked = () => m.doorsShut && !m.doorLock && m.cam.dropped, before = unlocked();
    called(doors);
    const locked = doors.sim.doorsProved && m.cam.lifted;
    called(doors, false);
    return before && locked && unlocked();
  };
  const inch = (v) => (v * Inches).toFixed(2), mm = (v) => `${(v * 1000).toFixed(2)} mm`;

  test('The solid block opening: the cam comes down, the contact breaks, the latch clears, and only then does the operator start; shut again it is unlocked till the car is to run', () => {
    const said = [];
    for (const kind of kinds) {
      const doors = fitted(kind), m = doors.mechanism, at = {}, name = kind.name;
      check(!m.doorLock && m.doorsShut && m.cam.dropped, `${name}: not shut and unlocked with the cam down to begin with`);
      called(doors);
      check(m.doorLock && doors.sim.doorsProved && m.cam.lifted, `${name}: not locked with the cam up`);
      doors.setRun(false);
      doors.open();
      for (let t = 0; t < 2.5 && !at.moved; t += 1e-3) {
        doors.advance(1e-3);
        at.pushed ??= m.u > 0.001 ? t : undefined;
        at.broke ??= m.doorLock ? undefined : t;
        at.clear ??= m.hookEngagement ? undefined : t;
        at.switched ??= m.cam.dropped ? t : undefined;
        at.started ??= m.car[0] > 0.0005 ? t : undefined;
        at.moved ??= m.hatch[0] > 0.001 ? t : undefined;
      }
      check(at.pushed < at.broke && at.broke < at.clear && at.clear < at.started && at.switched < at.started && at.started < at.moved, `${name}: ${JSON.stringify(at)}`);
      check(Math.abs(m.car[0] - m.hatch[0] - B.Gap) < 0.0015, `${name}: the vane took the door after ${inch(m.car[0] - m.hatch[0])} in.`);
      doors.advance(6);
      check(m.hatch[0] > kind.travel - 0.0127 - 0.003, `${name}: the hoistway door stopped short, at ${inch(m.hatch[0])} in.`);
      check(m.hookEngagement === 0 && m.cam.dropped, `${name}: the cam did not stay down`);
      doors.close();
      const back = {};
      for (let t = 0; t < 12 && !back.proved; t += 1e-3) {
        if (t > 8) doors.setRun(true);
        doors.advance(1e-3);
        check(t > 8 || (m.cam.dropped && !m.doorLock), `${name}: the cam was lifted, or the door locked, with the car standing there`);
        // The car door's closed limit is made a little before it is all the way there.
        back.shut ??= m.hatch[0] < 0.0008 && m.car[0] < 0.006 ? t : undefined;
        back.lifts ??= m.cam.dropped ? undefined : t;
        back.hooked ??= m.hookEngagement > 0 ? t : undefined;
        back.made ??= m.doorLock ? t : undefined;
        back.proved ??= doors.sim.doorsProved ? t : undefined;
      }
      check(back.shut <= back.lifts && back.lifts < back.hooked && back.hooked < back.made && back.made <= back.proved, `${name}: closing, ${JSON.stringify(back)}`);
      said.push(`${at.started.toFixed(2)} s`);
    }
    return `the car door starts after ${said.join(', ')}`;
  });

  test('The solid block holds the door to the vane both ways, and knocks no harder than the E5A does with the same doors', () => {
    const hardest = { block: 0, e5a: 0 };
    for (const kind of kinds)
      for (const closer of [Closers.Weakest, 1, Closers.Strongest])
        for (const lock of ['block', 'e5a']) {
          const doors = new Doors(), m = doors.mechanism;
          doors.fit(kind.key, lock);
          m.hangCloser(closer);
          for (const way of ['open', 'close']) {
            doors[way]();
            for (let t = 0; t < 8; t += 1 / 480) { doors.advance(1 / 480); hardest[lock] = Math.max(hardest[lock], m.clutch.frontForce, m.clutch.rearForce); }
          }
          called(doors);
          check(doors.sim.doorsProved && !doors.control.stalls && !doors.control.reversals, `${kind.name}, ${lock}, closer ${closer}: it did not finish locked, or stalled`);
        }
    check(hardest.block < hardest.e5a, `${hardest.block.toFixed(0)} N, and the E5A ${hardest.e5a.toFixed(0)}`);
    return `at most ${hardest.block.toFixed(0)} N, and ${hardest.e5a.toFixed(0)} with the E5A`;
  });

  test('The cam unlocks the door as far off level as its flat reaches; past that the door is locked, and the vane in the slot holds the car door too', () => {
    const opened = (at) => {
      const doors = fitted(), m = doors.mechanism;
      m.setCarTarget(at / Inches);
      doors.advance(8);
      doors.open();
      doors.advance(6);
      return [m.hatch[0] * Inches, m.car[0] * Inches, m.doorLock, doors.control.stalls, m.inZone];
    };
    for (const at of [-9, -5, 5, 9]) { const [hatch, , , stalls, zone] = opened(at); check(zone && hatch > 20.5 && !stalls, `${at} in. off it is ${hatch.toFixed(1)} in. open`); }
    for (const at of [-11, 11]) { const [hatch, car, locked, stalls, zone] = opened(at); check(!zone && hatch < 0.3 && car < 1 && locked && stalls > 0, `${at} in. off: hoistway door ${hatch.toFixed(1)}, car door ${car.toFixed(1)}, locked ${locked}`); }
    for (const at of [-14, 14]) { const [hatch, car, locked] = opened(at); check(hatch < 0.05 && car > 20 && locked, `${at} in. off: hoistway door ${hatch.toFixed(1)}, car door ${car.toFixed(1)}`); }
    return `${inch(B.Zone)} in. for the lock, ${inch(B.VaneZone)} for the vane`;
  });

  test('The solid block’s settings: along its slots it shares out the play, and a cam set too far back leaves the door locked', () => {
    for (const kind of kinds)
      for (const set of [-0.006, 0.006]) {
        const doors = fitted(kind, { blockSet: set }), m = doors.mechanism, [outer, inner] = m.clutch.gaps;
        check(Math.abs(outer - B.Gap - set) < 2e-4 && Math.abs(inner - B.Gap + set) < 2e-4, `set ${mm(set)}: ${mm(outer)} and ${mm(inner)}`);
        doors.open();
        for (let k = 0; k < 3000 && m.hatch[0] < 0.001; ++k) doors.advance(1e-3);
        check(Math.abs(m.car[0] - m.hatch[0] - B.Gap - set) < 0.0015, `set ${mm(set)} the vane took the door after ${mm(m.car[0] - m.hatch[0])}`);
        doors.advance(6);
        doors.close();
        doors.advance(8);
        check(locks(doors), `set ${mm(set)} it does not lock`);
      }
    for (const [set, works] of [[-0.004, true], [-0.012, false], [0.001, true]]) {
      const doors = fitted(Entrance.center, { camSet: set }), m = doors.mechanism;
      doors.open();
      doors.advance(6);
      check((m.hatch[0] * Inches > 20) === works && (m.hookEngagement === 0) === works, `cam set ${mm(set)}: ${inch(m.hatch[0])} in. open, the latch ${mm(m.hookEngagement)} in`);
      doors.close();
      doors.advance(8);
      called(doors);
      check(doors.sim.doorsProved, `cam set ${mm(set)}: it does not lock again`);
    }
  });

  test('With a gummed-up lock shaft the doors shut, but the latch stays up and nothing proves them locked', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.setFault('stickyLock', true);
    doors.open();
    doors.advance(6);
    doors.close();
    doors.advance(8);
    called(doors);
    check(m.hatch[0] < 0.001 && m.car[0] < 0.001 && m.cam.lifted && !m.doorLock && !doors.sim.doorsProved, `latch ${mm(m.hookEngagement)} in, cam lifted ${m.cam.lifted}`);
    doors.setFault('stickyLock', false);
    doors.advance(1);
    check(doors.sim.doorsProved, 'freed, it does not drop');
  });

  test('Something in the way turns the doors with the solid block back, and with the power off the cam comes down', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.open();
    doors.advance(6);
    doors.setObstruction('hand');
    doors.close();
    doors.advance(6);
    check(!doors.sim.doorsProved && m.cam.dropped, 'it shut on a hand');
    doors.setObstruction('none');
    doors.close();
    doors.advance(9);
    check(locks(doors), 'with the hand gone it did not shut, or doesn’t lock');
    called(doors);
    doors.setPower(false);
    doors.advance(2);
    check(m.cam.dropped && !m.doorLock, 'the cam did not come down with the power off');
    doors.setPower(true);
    doors.advance(4);
    check(m.cam.lifted && doors.sim.doorsProved, 'with the power back it did not lock');
  });

  test('With the solid block the cam is lifted only for the car to run: that locks the door before the car moves, and it comes down again when the car has stopped', () => {
    for (const kind of kinds) for (const to of [4, -24]) {
      const doors = fitted(kind), m = doors.mechanism, at = {};
      m.setCarTarget((to / 2) / Inches);
      for (let t = 0; t < 8 && !at.dropped; t += 1e-3) {
        doors.advance(1e-3);
        if (!m.cam.dropped) at.lifts ??= t;
        if (m.doorLock) at.locked ??= t;
        if (m.z) at.moved ??= t;
        if (m.z === m.zTarget) at.there ??= t;
        if (at.there && m.cam.dropped) at.dropped ??= t;
        check(!m.z || m.z === m.zTarget || m.doorLock, `${kind.key}: it ran with the door unlocked`);
      }
      check(at.lifts < at.locked && at.locked <= at.moved && at.moved < at.there && at.there < at.dropped, `${kind.key}, ${to / 2} in.: ${JSON.stringify(at)}`);
      doors.advance(0.5);
      check(m.doorLock !== m.inZone && m.doorsShut, `${kind.key}, ${to / 2} in. off: ${m.doorLock ? 'locked' : 'unlocked'}`);
    }
    const stuck = fitted(), m = stuck.mechanism;
    stuck.setFault('stickyLock', true);
    m.setCarTarget(0.1);
    stuck.advance(4);
    check(m.z === 0 && m.waits && m.cam.lifted, 'the car ran with the lock stuck');
  });

  test('The emergency key lifts the solid block’s latch with the cam away, and it drops again after', () => {
    for (const kind of kinds) {
      const doors = fitted(kind), m = doors.mechanism;
      m.setCarTarget(30 / Inches);
      doors.advance(12);
      m.key = true;
      doors.advance(1);
      check(!m.doorLock && m.hookEngagement === 0, `${kind.name}: the key left it ${mm(m.hookEngagement)} in`);
      m.key = false;
      doors.advance(2);
      check(m.doorLock && m.hookEngagement > 0, `${kind.name}: it did not lock again`);
    }
  });

  // ---- As it is drawn. ----

  const { Places } = BlockParts, { Rubber, Copper, GrayPaint, Zinc } = Look.Paint;
  const scenes = new Map();
  const drawn = (kind) => {
    if (!scenes.has(kind)) { const scene = new Scene(kind, 'block', 'movfr'); scene.nameFloor('1', true); scenes.set(kind, scene); }
    return scenes.get(kind);
  };
  // Every corner of a part's solids, in the room.
  const points = (scene, part, { materials = null, deep = false } = {}) => {
    const out = [], parts = new Map();
    const place = (p, world) => { parts.set(p, Matrix.times(world, p.local)); p.children.forEach((c) => place(c, parts.get(p))); };
    place(scene.root, Matrix.identity());
    const visit = (p) => {
      if (!p.visible) return;
      for (const [material, shape] of p.shapes) if (!material.ink && (!materials || materials.includes(material))) for (let i = 0; i < shape.points.length; i += 3) out.push(Matrix.apply(parts.get(p), shape.points.slice(i, i + 3)));
      if (deep) p.children.forEach(visit);
    };
    visit(part);
    return out;
  };
  const low = (list, axis) => list.reduce((v, p) => Math.min(v, p[axis]), Infinity), high = (list, axis) => list.reduce((v, p) => Math.max(v, p[axis]), -Infinity);

  test('As drawn, the vane stands in the slot with the play it has in the physics, and the block short of the sill', () => {
    for (const kind of kinds)
      for (const set of [0, 0.005]) {
        const scene = drawn(kind), doors = fitted(kind, { blockSet: set }), m = doors.mechanism, parts = scene.block;
        const S = scene.strike, half = B.Slot / 2;
        for (const open of [0, 1.2, 2.2, 6]) {
          if (open) { doors.open(); doors.advance(open === 1.2 ? 1.2 : open - 1.2); }
          scene.pose(doors);
          const vane = points(scene, parts.vane, { materials: [Look.Paint.Stainless] }), block = points(scene, parts.block, { materials: [BlockParts.Molded] });
          // The slot's sides: the block's corners that are out past its bottom, nearest its middle.
          const mid = S + m.hatch[0] + parts.at + m.clutch.blockSet, face = block.filter((p) => p[2] > Places.Block.slot + 0.004);
          const outer = low(face.filter((p) => p[0] > mid), 0), inner = high(face.filter((p) => p[0] < mid), 0);
          check(Math.abs(outer - inner - 2 * half) < 0.0035, `${kind.key}: the slot is ${mm(outer - inner)} wide`);
          const gaps = [outer - high(vane, 0), low(vane, 0) - inner];
          m.clutch.gaps.forEach((g, i) => check(Math.abs(gaps[i] - Math.max(0, g)) < 0.002, `${kind.key}: ${mm(gaps[i])} drawn on side ${i}, ${mm(g)} reckoned`));
          check(low(vane, 2) > Places.Block.slot + 0.003 && low(vane, 2) < Places.Block.front - 0.01, `${kind.key}: the vane is ${mm(low(vane, 2))} out`);
          check(high(block, 2) < 0.0475, `${kind.key}: the block reaches ${mm(high(block, 2))}`);
        }
        doors.close();
      }
  });

  test('The solid block is where GAL’s pickup rollers would be, and the drive arm and its link go by the vane and its brackets without touching', () => {
    const said = [];
    for (const kind of kinds) {
      const scene = drawn(kind), rollers = new Scene(kind, 'gal', 'movfr').places, parts = scene.block;
      const doors = fitted(kind), m = doors.mechanism;
      scene.pose(doors);
      const block = points(scene, parts.block, { materials: [BlockParts.Molded] }), mid = (axis) => (low(block, axis) + high(block, axis)) / 2;
      check(Math.abs(mid(1) - rollers.RollerY) < 0.001, `${kind.key}: ${inch(mid(1))} in. up, and the rollers ${inch(rollers.RollerY)}`);
      check(Math.abs(mid(0) - scene.strike - (rollers.LockX + rollers.PickupX) / 2) < 0.001, `${kind.key}: not between the rollers, across`);
      // Boxes, around each bracket's corners with the vane's, against the arm and link by
      // their middles and half widths.
      let least = Infinity;
      const near = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1]))); return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]); };
      const look = () => {
        scene.pose(doors);
        // What of the vane is as far back as the link and the arm are.
        const vane = points(scene, parts.vane).filter((p) => p[2] > 0.0765), arm = scene.arm;
        arm.turn(m.psi);
        const S = scene.strike, Hd = Entrance.Height, pivot = [S + arm.pivot[0], Hd + arm.pivot[1]], tip = [pivot[0] - arm.lower * Math.cos(arm.lean), pivot[1] - arm.lower * Math.sin(arm.lean)], hub = [S + m.car[0] + arm.hubAt, Hd - arm.hubDown];
        for (const p of vane) least = Math.min(least, near(p, tip, pivot) - 0.0265, near(p, hub, tip) - 0.0155);
      };
      look();
      doors.open();
      for (let t = 0; t < 5; t += 0.04) { doors.advance(0.04); look(); }
      check(least > 0.008, `${kind.key}: ${mm(least)} between them`);
      check(high(points(scene, parts.vane, { materials: [Look.Paint.Stainless] }), 2) < 0.07, `${kind.key}: the vane reaches back to the link`);
      said.push(mm(least));
    }
    return `${said.join(', ')} clear`;
  });

  test('As drawn, the latch’s nose is behind the box’s end wall when it is locked and clear of it when not, the lever’s lip is under it, and its contact touches only when it is made', () => {
    for (const kind of kinds) {
      const scene = drawn(kind), doors = fitted(kind), m = doors.mechanism, parts = scene.block, S = scene.strike, wall = Places.ShaftY + Places.Keeper.top;
      let seen = 0, most = 0;
      const look = () => {
        scene.pose(doors);
        // The nose by its back, where it is against the wall.
        const xh = S + m.hatch[0], nose = points(scene, parts.latch, { materials: [GrayPaint] }).filter((p) => p[0] < xh + Places.Nose + 0.0015 && p[0] > xh + Places.Nose - 0.006), over = wall - low(nose, 1);
        check(Math.abs(over - (B.Latch.depth - m.hookLift)) < 0.0012, `${kind.key}: the nose is ${mm(over)} behind the wall, and ${mm(B.Latch.depth - m.hookLift)} reckoned`);
        if (m.hookEngagement && m.hatch[0] < 0.002) check(Math.abs(xh + Places.Nose - (S + Places.Keeper.left) + B.Latch.play - m.hatch[0]) < 1e-6, `${kind.key}: the nose isn’t behind the wall`);
        // While the door is shut the lever has hold of the nose from under it, or is clear.
        if (m.hatch[0] < 0.002) {
          const lip = high(points(scene, parts.lever, { materials: [Zinc] }).filter((p) => p[0] > S + Places.LeverPin[0] + B.Lever.lip - 0.004), 1), back = low(nose, 1), under = back + (B.Latched.lip - B.Latched.nose) * (m.hookLift / B.Latched.nose);
          check(under - lip > -0.0006 && under - lip < 0.002, `${kind.key}: ${mm(under - lip)} from the lip to the nose, lifted ${mm(m.hookLift)}`);
          most = Math.max(most, under - lip);
        }
        const strip = low(points(scene, parts.latch, { materials: [Copper] }), 1), gap = strip - high(points(scene, parts.fingers, { materials: [Copper] }), 1);
        if (Math.abs(m.hatch[0]) < 0.006) check(m.doorLock ? gap < 0.0006 : gap > -0.0006, `${kind.key}: contact ${m.doorLock ? 'made' : 'open'}, ${mm(gap)} drawn`);
        ++seen;
      };
      look();
      doors.open();
      for (let t = 0; t < 1.5; t += 0.02) { doors.advance(0.02); look(); }
      doors.advance(5);
      doors.close();
      doors.advance(3);
      for (let t = 0; t < 4; t += 0.02) { doors.advance(0.02); look(); }
      doors.setRun(true);
      for (let t = 0; t < 1.5; t += 0.02) { doors.advance(0.02); look(); }
      check(doors.sim.doorsProved && seen > 200, 'not through the whole of it');
    }
  });

  test('As drawn, the pin across the shaft is in the lever’s eye however far the cam has the roller in', () => {
    const scene = drawn(Entrance.center), doors = fitted(), m = doors.mechanism, parts = scene.block;
    let most = 0;
    for (let u = 0; u <= B.Throw; u += B.Throw / 12) {
      m.u = m.shaft = u;
      scene.pose(doors);
      // The pin's far end, and where the lever has its eye.
      const pin = B.PinUp - B.turnAt(u), eye = parts.lever.local, at = Places.ShaftY + eye[13] - B.Lever.eye * eye[1];
      most = Math.max(most, Math.abs(Places.ShaftY + B.Pin * Math.sin(pin) - at));
      const roller = points(scene, parts.roller, { materials: [Rubber] });
      check(Math.abs(high(roller, 2) - (Places.RollerZ + Places.RollerR - u)) < 0.0006, `pushed in ${mm(u)} the roller is ${mm(Places.RollerZ + Places.RollerR - high(roller, 2))} in`);
    }
    check(most < 0.0002, `${mm(most)} apart`);
  });

  test('On a door shut by hand away from the car the latch rides up over the wall and drops behind it, and the shaft stays still', () => {
    for (const kind of kinds) {
      const scene = drawn(kind), doors = fitted(kind), m = doors.mechanism;
      m.setCarTarget(30 / Inches);
      doors.advance(12);
      check(m.doorLock, `${kind.name}: not locked to begin with`);
      m.hatch[0] = 0.12;
      let rode = 0, turned = 0;
      for (let t = 0; t < 6 && !m.doorLock; t += 0.005) {
        doors.advance(0.005);
        scene.pose(doors);
        rode = Math.max(rode, m.hookLift);
        turned = Math.max(turned, Math.abs(scene.block.shaft.local[6]));
      }
      check(m.doorLock && rode > B.Latch.depth - 0.0006 && turned < 0.02, `${kind.name}: locked ${m.doorLock}, rode up ${mm(rode)}, the shaft turned ${turned.toFixed(3)}`);
    }
  });

  test('As drawn, the cam’s face is against the roller when it is down, and well clear of it when it is lifted', () => {
    const room = [];
    for (const kind of kinds) {
      const scene = drawn(kind), doors = fitted(kind), m = doors.mechanism, parts = scene.block;
      const gap = () => {
        scene.pose(doors);
        const roller = points(scene, parts.roller, { materials: [Rubber] });
        const y = Places.CamY, x = parts.rollerX;
        const face = points(scene, scene.block.cam.plate).filter((p) => Math.abs(p[0] - x) < 0.06);
        check(low(face, 1) < y - 0.1 && high(face, 1) > y + 0.1, `${kind.key}: the cam is not before the roller`);
        return low(face, 2) - high(roller, 2);
      };
      called(doors);
      const away = gap();
      check(away > 0.014, `${kind.key}: lifted it is ${mm(away)} off`);
      doors.open();
      doors.advance(2);
      const met = gap();
      check(Math.abs(met) < 0.0025, `${kind.key}: down it is ${mm(met)} off the roller`);
      room.push(mm(away));
    }
    return `${room.join(', ')} off when it is lifted`;
  });

  test('With the solid block the car passes the landing: nothing on it, its doors shut and its cam lifted, is in the way of anything in the hoistway', () => {
    // Seen from above, across the doors in steps of 5 mm: how far out what stands on
    // the landing's side reaches there, and how far in what is on the car.
    const Step = 0.005, room = [];
    for (const kind of kinds) {
      const scene = drawn(kind), doors = fitted(kind);
      called(doors);
      scene.pose(doors);
      const visitors = [scene.car, scene.hand, scene.gauge, scene.reach, scene.pryArrow, scene.pushArrow];
      const edge = (list, way) => {
        const at = new Map();
        for (const p of list) {
          const parts = new Map();
          const place = (q, world) => { parts.set(q, Matrix.times(world, q.local)); q.children.forEach((c) => place(c, parts.get(q))); };
          place(p, Matrix.identity());
          for (const [q, world] of parts) {
            for (const [material, shape] of q.visible ? q.shapes : []) {
              if (material.ink) continue;
              const c = [];
              for (let i = 0; i < shape.points.length; i += 3) c.push(Matrix.apply(world, shape.points.slice(i, i + 3)));
              for (let f = 0; f < shape.faces.length; f += 3)
                for (let k = 0; k < 3; ++k) {
                  const a = c[shape.faces[f + k]], b = c[shape.faces[f + (k + 1) % 3]];
                  const from = Math.ceil(Math.min(a[0], b[0]) / Step), to = Math.floor(Math.max(a[0], b[0]) / Step);
                  const put = (n, z) => at.set(n, at.has(n) ? (way > 0 ? Math.max(at.get(n), z) : Math.min(at.get(n), z)) : z);
                  for (const e of [a, b]) put(Math.round(e[0] / Step), e[2]);
                  for (let n = from; n <= to; ++n) put(n, Math.abs(b[0] - a[0]) < 1e-9 ? a[2] : a[2] + ((b[2] - a[2]) * (n * Step - a[0])) / (b[0] - a[0]));
                }
            }
          }
        }
        return at;
      };
      const still = edge(scene.root.children.filter((p) => !visitors.includes(p)), 1), moving = edge([scene.car], -1);
      let least = Infinity, where = 0;
      for (const [n, z] of moving) if (still.has(n) && z - still.get(n) < least) { least = z - still.get(n); where = n * Step; }
      check(least > 0.003, `${kind.key}: ${mm(least)} between them at ${inch(where)} in. across`);
      room.push(`${mm(least)} at ${inch(where)} in.`);
    }
    return room.join(', ');
  });
}
