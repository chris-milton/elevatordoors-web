'use strict';

// The drawing, measured: that its solids are closed, and that what touches
// or clears in the physics touches or clears as it is drawn.
function ShapeTests(test, check) {
  // Each kind of doors as it is first wanted, and the one being measured.
  const built = new Map(), kinds = Entrance.all;
  let scene;
  // Fitted with an interlock and the MOVFR, or with the MONXT, or the Master type and the
  // block that goes with it.
  const fit = (what) => (what === 'monxt' ? ['gal', 'monxt'] : what === 'master' ? ['block', 'master'] : [what, 'movfr']), fittings = [...Mechanism.Interlocks, 'monxt', 'master'];
  const use = (kind, interlock = 'gal') => {
    const name = `${kind.key} ${interlock}`;
    if (!built.has(name)) { built.set(name, new Scene(kind, ...fit(interlock))); built.get(name).nameFloor('1', true); }
    return (scene = built.get(name));
  };
  const { Rubber, VanePaint, Bright, Zinc, Copper, Insulator, Olive, Nylon, StopRed } = Look.Paint;
  const N = Nxt;
  const mm = (v) => `${(v * 1000).toFixed(2)} mm`;

  // Every part, with where it stands.
  function everywhere(root = scene.root) {
    const all = new Map();
    const visit = (part, world) => {
      all.set(part, Matrix.times(world, part.local));
      for (const child of part.children) visit(child, all.get(part));
    };
    visit(root, Matrix.identity());
    return all;
  }
  // The corners of a part's solids of one material (or of all, and of what
  // moves with it), in the room.
  function corners(part, materials = null, deep = false) {
    const all = everywhere(), out = [];
    const visit = (p) => {
      if (!p.visible) return;
      for (const [material, shape] of p.shapes) {
        if (material.ink || (materials && !materials.includes(material))) continue;
        for (let i = 0; i < shape.points.length; i += 3) out.push(Matrix.apply(all.get(p), shape.points.slice(i, i + 3)));
      }
      if (deep) p.children.forEach(visit);
    };
    visit(part);
    return out;
  }
  const least = (points, axis) => points.reduce((v, p) => Math.min(v, p[axis]), Infinity);
  const most = (points, axis) => points.reduce((v, p) => Math.max(v, p[axis]), -Infinity);

  function around(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const h = [];
      for (const p of list) {
        while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-12) h.pop();
        h.push(p);
      }
      return h.slice(0, -1);
    };
    return [...half(sorted), ...half(sorted.reverse())];
  }
  // How far inside a convex outline the deepest of some points is.
  const inside = (outline, points) => points.reduce((deepest, p) => {
    let depth = Infinity;
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > 1e-6) depth = Math.min(depth, ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l);
    });
    return Math.max(deepest, depth);
  }, -Infinity);

  function show(kind = Entrance.center, interlock = 'gal') {
    const doors = new Doors();
    doors.fit(kind.key, ...fit(interlock));
    use(kind, interlock).pose(doors);
    return doors;
  }
  // The doors through a whole cycle, posed as the page would.
  function through(look, kind = Entrance.center, interlock = 'gal') {
    const doors = show(kind, interlock);
    doors.cycle();
    let frames = 0;
    for (; frames < 1500 && !(frames > 60 && doors.control.state === 'closed' && doors.sim.atRest); ++frames) {
      doors.advance(1 / 60);
      scene.pose(doors);
      look(doors.mechanism, doors);
    }
    // With a retiring cam it is locked only for the car to run.
    if (doors.mechanism.cam) {
      doors.setRun(true);
      for (let k = 0; k < 80; ++k) { doors.advance(1 / 60); scene.pose(doors); look(doors.mechanism, doors); }
    }
    check(doors.mechanism.doorLock, 'the cycle did not finish locked');
    return frames;
  }

  test('Every solid drawn is closed, and faces out', () => {
    let solids = 0, triangles = 0;
    const leaks = [];
    for (const interlock of fittings) for (const kind of kinds) for (const part of (use(kind, interlock), everywhere()).keys())
      for (const [material, shape] of part.shapes) {
        if (material.ink) continue;
        const p = shape.points, f = shape.faces, edges = new Map();
        const name = (i) => [0, 1, 2].map((k) => Math.round(p[3 * i + k] * 2e6)).join();
        let volume = 0;
        for (let i = 0; i < f.length; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => p.slice(3 * f[i + k], 3 * f[i + k] + 3));
          volume += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
          const n = [name(f[i]), name(f[i + 1]), name(f[i + 2])];
          for (let k = 0; k < 3; ++k) {
            const [from, to] = [n[k], n[(k + 1) % 3]];
            if (from === to) continue;
            edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) || 0) + 1);
            edges.set(`${to}|${from}`, (edges.get(`${to}|${from}`) || 0) - 1);
          }
          ++triangles;
        }
        const open = [...edges.values()].filter((v) => v !== 0).length / 2;
        const where = Object.keys(scene).find((k) => scene[k] === part) || 'a part';
        if (open) leaks.push(`${kind.key}: ${where}, ${JSON.stringify(material.color)}: ${open} open edges`);
        if (volume <= 0) leaks.push(`${kind.key}: ${where}, ${JSON.stringify(material.color)} is inside out`);
        ++solids;
      }
    check(!leaks.length, leaks.join('; '));
    return `${solids} solids, ${triangles.toLocaleString('en-US')} triangles`;
  });

  test('Each jamb has its braille plate flat on it, within its edges and clear of every kind of door', () => {
    const { Half: H } = Entrance;
    for (const kind of kinds) {
      show(kind);
      const plates = corners(scene.walls, [JambPlate.Face, JambPlate.Raised]), doors = scene.hatch.flatMap((panel) => corners(panel, null, true));
      for (const way of [-1, 1]) {
        const mine = plates.filter(([x]) => x * way > 0), across = mine.map(([x, ...rest]) => [x * way, ...rest]);
        check(mine.length && Math.abs(most(across, 0) - H) < 1e-6 && least(across, 0) > H - 0.004, `${kind.key}: from ${mm(least(across, 0))} to ${mm(most(across, 0))} of ${mm(H)}`);
      }
      // The frame's own edges, and the panel that runs nearest the landing.
      check(least(plates, 2) > -0.27 - scene.behind + 0.02 && most(plates, 2) < -0.05 - scene.behind - 0.02, `${kind.key}: over the jamb's edge`);
      check(most(plates, 2) < least(doors, 2) - 0.02, `${kind.key}: ${mm(least(doors, 2) - most(plates, 2))} from the doors`);
    }
  });

  test('The car passes a landing: rollers short of its sill, vanes short of the landing’s', () => {
    const room = [];
    for (const kind of kinds) {
      const doors = show(kind), name = kind.key;
      const visitors = [scene.car, scene.hand, scene.gauge, scene.reach, scene.pryArrow, scene.pushArrow];
      // All of the car, doors shut and open, against all that stands on the
      // hoistway's side.
      const reach = (list) => list.reduce((v, part) => Math.max(v, most(corners(part, null, true), 2)), -Infinity);
      for (const open of [false, true]) {
        if (open) { doors.open(); doors.advance(4); scene.pose(doors); }
        const still = reach(scene.root.children.filter((part) => !visitors.includes(part))), vane = least(corners(scene.car, null, true), 2);
        check(still < 0.0475, `${name}: the hoistway side reaches ${mm(still)}`);
        check(vane > 0.021, `${name}: the car reaches ${mm(vane)}`);
      }
      const rollers = most(corners(scene.hatch[0], null, true), 2), vane = least(corners(scene.carDoor[0], null, true), 2);
      check(rollers - vane > 0.012, `${name}: vane and rollers overlap only ${mm(rollers - vane)}`);
      room.push(mm(rollers - vane));
    }
    return `vanes overlap the rollers by ${room.join(', ')}`;
  });

  test('The sight guard goes with each leading panel, short of the car’s sill, and nothing comes near it whatever locks the door', () => {
    const { Out, Edge, Wide } = SightGuard, Least = 0.002, room = [];
    const boxes = new Map(), ends = (shape) => {
      if (!boxes.has(shape)) boxes.set(shape, [0, 1, 2].map((axis) => shape.points.reduce(([lo, hi], v, i) => (i % 3 === axis ? [Math.min(lo, v), Math.max(hi, v)] : [lo, hi]), [Infinity, -Infinity])));
      return boxes.get(shape);
    };
    for (const kind of kinds) for (const what of fittings) {
      const doors = show(kind, what), name = `${kind.key} ${what}`, leads = kind.side ? [0] : [0, 1];
      const guard = (i) => corners(scene.guards[i], [Look.Paint.Stainless]);
      const [from, to] = [least(guard(0), 1), most(guard(0), 1)];
      check(Math.abs(most(guard(0), 2) - Out) < 1e-6 && 0.05 - Out > 0.008, `${name}: it ends at ${mm(most(guard(0), 2))}, the car’s sill being at 50`);
      check(from > 0.005 && from < 0.02 && to > 0.96 * Entrance.Height, `${name}: from ${mm(from)} up to ${mm(to)}`);
      check(scene.guards.length === leads.length, `${name}: ${scene.guards.length} guards`);
      // What of the scene gets into the room it takes, with a little to spare; of the car
      // at whatever height it is.
      const look = () => {
        const all = everywhere(), mine = new Set(), car = new Set(), add = (set) => (p) => { set.add(p); p.children.forEach(add(set)); };
        add(car)(scene.car);
        for (const part of all.keys()) if (!part.visible) add(mine)(part);
        for (const i of leads) {
          const way = i ? -1 : 1, edge = (kind.side ? scene.strike : 0) + way * doors.mechanism.hatch[i], of = guard(i).map((p) => way * (p[0] - edge));
          check(Math.abs(Math.min(...of) - Edge) < 1e-6 && Math.abs(Math.max(...of) - Wide) < 1e-6, `${name}: the guard is not with its panel`);
          mine.add(scene.hatch[i].children[0]).add(scene.guards[i]);
          const lo = [Edge - Least, from - Least, 0.004], hi = [Wide + Least, to + Least, Out + Least];
          const clear = (list, any) => [0, 1, 2].some((a) => !(any && a === 1) && (Math.max(...list.map((p) => p[a])) < lo[a] || Math.min(...list.map((p) => p[a])) > hi[a]));
          for (const [part, world] of all) {
            if (mine.has(part) || part === scene.hand || part === scene.gauge) continue;
            const placed = (p) => { const q = Matrix.apply(world, p); return [way * (q[0] - edge), q[1], q[2]]; };
            for (const [material, shape] of part.shapes) {
              if (material.ink || !shape.points.length) continue;
              const [x, y, z] = ends(shape), any = car.has(part);
              if (clear(Array.from({ length: 8 }, (_, k) => placed([x[k & 1], y[(k >> 1) & 1], z[k >> 2]])), any)) continue;
              const at = (k) => placed(shape.points.slice(3 * shape.faces[k], 3 * shape.faces[k] + 3));
              for (let f = 0; f < shape.faces.length; f += 3) check(clear([at(f), at(f + 1), at(f + 2)], any), `${name}: ${any ? 'the car' : 'something'} is in its way at ${at(f).map(mm)}, the door ${mm(doors.mechanism.hatch[i])} open`);
            }
          }
        }
      };
      look();
      doors.cycle();
      for (let n = 0; n < 24; ++n) { doors.advance(n < 12 ? 0.3 : 0.5); scene.pose(doors); look(); }
      room.push(name);
    }
    return `${room.length} doors, from the sill to ${mm(Entrance.Height - 0.064)}`;
  });

  test('With the E5A too the car passes a landing: blocks short of its sill, the vane between them and short of the landing’s', () => {
    const room = [];
    for (const kind of kinds) {
      show(kind, 'e5a');
      const blocks = scene.blocks.flatMap((part) => corners(part)), vane = corners(scene.vane);
      const car = least(corners(scene.car, null, true), 2), door = most(corners(scene.hatch[0], null, true), 2);
      check(door < 0.0475 && car > 0.021, `${kind.key}: the hoistway door reaches ${mm(door)}, the car ${mm(car)}`);
      check(most(blocks, 2) - least(vane, 2) > 0.012, `${kind.key}: vane and blocks overlap only ${mm(most(blocks, 2) - least(vane, 2))}`);
      // Whatever is before the blocks as the car goes by is between them.
      const [open, shut] = scene.blocks.map((part) => corners(part)), deep = vane.filter((p) => p[2] < most(blocks, 2) + 0.002);
      const left = least(deep, 0) - most(shut, 0), right = least(open, 0) - most(deep, 0);
      check(Math.abs(left - DriveBlocks.CloseGap) < 0.0004 && Math.abs(right - DriveBlocks.OpenGap) < 0.0004, `${kind.key}: ${mm(left)} and ${mm(right)} to the blocks`);
      room.push(mm(right));
    }
    return `${room[0]} from the nearer block`;
  });

  test('With the MONXT too the car passes a landing: rollers short of its sill, vanes between them and short of the landing’s', () => {
    const room = [];
    for (const kind of kinds) {
      show(kind, 'monxt');
      const { clutch, release, swing, bars, sensing } = scene.monxt, tires = [release, swing].map((part) => corners(part, [Look.Paint.RollerRed]));
      const car = least(corners(scene.car, null, true), 2), hall = most([...corners(scene.hatch[0], null, true), ...corners(scene.monxt.hatchBox.still, null, true)], 2);
      check(hall < 0.0475 && car > 0.021, `${kind.key}: the hoistway door reaches ${mm(hall)}, the car ${mm(car)}`);
      const vanes = corners(clutch, null, true).filter((p) => p[2] < most(tires[0], 2) + 0.002);
      check(most(tires[0], 2) - least(vanes, 2) > 0.012, `${kind.key}: vanes and rollers overlap only ${mm(most(tires[0], 2) - least(vanes, 2))}`);
      const left = least(vanes, 0) - most(tires[0], 0), right = least(tires[1], 0) - most(vanes, 0);
      check(Math.abs(left - Nxt.Clearance) < 0.0004 && Math.abs(right - Nxt.Clearance) < 0.0004, `${kind.key}: ${mm(left)} and ${mm(right)} to the rollers`);
      room.push(mm(Math.min(left, right)));
    }
    return `${room[0]} from the nearer roller`;
  });

  for (const kind of kinds) test(`The MONXT’s clutch, as drawn: vanes, rollers, strip, keepers and belt meet just as the physics has them (${kind.name})`, () => {
    const mx = show(kind, 'monxt') && scene.monxt, { RollerRed } = Look.Paint, In = 0.0254;
    let vanes = 0, slot = -Infinity, links = 0, hitch = 0, held = Infinity, pushed = 0;
    // The keeper's head by its bridge, over the springs that make the contact.
    const over = (lock, keeper) => least(corners(keeper, [Copper]), 1) - most(lock.leaves.flatMap(({ part }) => corners(part)), 1);
    const frames = through((m) => {
      const b = m.belt, all = everywhere(), at = (part, p = [0, 0, 0]) => Matrix.apply(all.get(part), p);
      // Vanes' faces against the tires, a little over three inches of each.
      const gone = m.car[0] - m.hatch[0], gaps = [N.closingOut(b.lever[0]) - gone - N.Clearance, N.sensingOut(b.lever[0], b.down) + gone - N.Clearance - m.u];
      const faces = [least(corners(mx.bars[0], [Look.Paint.Aluminum]), 0), most(corners(mx.sensing), 0)];
      const tires = [most(corners(mx.release, [RollerRed]), 0), least(corners(mx.swing, [RollerRed]), 0)];
      vanes = Math.max(vanes, Math.abs(tires[0] - faces[0] - gaps[0]), Math.abs(faces[1] - tires[1] - gaps[1]));
      // The strip's pin in the slot of the keeper's tail.
      const [px, py] = at(mx.strip, [0, 4.78 * In - N.StripTravel, 0]), [kx, ky] = at(mx.carKeeper), turn = Math.atan2(all.get(mx.carKeeper)[1], all.get(mx.carKeeper)[0]);
      const along = (px - kx) * Math.cos(turn) + (py - ky) * Math.sin(turn), across = -(px - kx) * Math.sin(turn) + (py - ky) * Math.cos(turn);
      slot = Math.max(slot, Math.abs(across) + 0.0032 - 0.15 * In, 1.1 * In + 0.0032 - along, along + 0.0032 - 1.76 * In);
      // The link's far pin, on the release roller's arm.
      const pin = at(mx.swing, [-1.23 * In, -0.91 * In, 0]), end = at(mx.link, [mx.linkLength * In, 0, 0]);
      links = Math.max(links, Math.hypot(pin[0] - end[0], pin[1] - end[1]));
      // The lever's bolt, and the hitch it is in.
      mx.units.forEach((unit, i) => {
        const h = N.Spread, bolt = at(unit.lever, [unit.way * N.HitchArm * Math.sin(h), N.HitchArm * Math.cos(h), 0]);
        hitch = Math.max(hitch, Math.abs(bolt[0] - at(mx.hitches[i])[0]));
        // The locking arm's ear under the lever's while that is held.
        const roller = at(unit.arm, [0, -2.76 * In, 0])[0], plate = scene.strike + unit.way * (Monxt.HubX + (-1.1 + N.ArmOver / In - 0.25) * In);
        const off = unit.way * (roller - plate) - 0.25 * In;
        if (Math.abs(m.car[i]) < N.ArmFrom) pushed = Math.max(pushed, Math.abs(off));
        else held = Math.min(held, off);
      });
      // Contacts: made, the bridge is on the springs, and broken, off them.
      for (const [lock, keeper, made, open] of [[mx.hatchBox, mx.hatchKeeper, m.doorLock, m.hatch[0]], [mx.carBox, mx.carKeeper, b.seated >= N.CarLatch.contact && m.car[0] < 0.002, m.car[0]]]) {
        if (open > 0.004) continue;
        const gap = over(lock, keeper);
        check(made ? gap < 0.0012 : gap > -0.0012, `${made ? 'made' : 'broken'}, a bridge is ${mm(gap)} from its springs`);
      }
    }, kind, 'monxt');
    check(vanes < 0.0004, `a vane is ${mm(vanes)} from where the physics has it`);
    check(slot < 0.0003, `the strip’s pin goes ${mm(slot)} into its slot’s edge`);
    check(links < 0.001, `the link misses its pin by ${mm(links)}`);
    check(hitch < 0.0004, `a hitch misses its bolt by ${mm(hitch)}`);
    check(pushed < 0.0006 && held > -0.0002, `a locking arm’s roller is ${mm(pushed)} off its plate`);
    return `${frames} frames, within ${mm(Math.max(vanes, links, hitch, pushed))}`;
  });

  for (const kind of kinds) test(`The MONXT’s keepers, as drawn, are down behind their blocks when locked, and clear of them on the way by (${kind.name})`, () => {
    show(kind, 'monxt');
    const mx = scene.monxt, said = [], locks = () => [[mx.hatchBox, mx.hatchKeeper], [mx.carBox, mx.carKeeper]];
    // The keeper's catching face, and the horn of the block before that.
    const horn = (lock) => corners(lock.still, [Insulator]).filter((p) => p[0] > scene.strike - 1 && p[0] > most(lock.leaves.flatMap(({ part }) => corners(part)), 0));
    for (const [lock, keeper] of locks()) {
      const head = corners(keeper, [Insulator]).filter((p) => p[0] < Matrix.apply(everywhere().get(keeper), [-0.06, 0, 0])[0]), block = horn(lock);
      const lap = most(block, 1) - least(head, 1), room = least(block, 0) - most(head.filter((p) => p[1] < most(block, 1) - 0.002), 0);
      check(Math.abs(lap - Nxt.CarLatch.depth) < 0.0006, `a keeper is ${mm(lap)} deep`);
      check(Math.abs(room - Nxt.CarLatch.play) < 0.0006, `a keeper has ${mm(room)} of play`);
      said.push(mm(lap));
    }
    let near = Infinity;
    through((m) => {
      for (const [[lock, keeper], open] of locks().map((pair, i) => [pair, i ? m.car[0] : m.hatch[0]])) {
        if (open < 0.0035 || open > 0.03) continue;
        const top = most(horn(lock), 1), head = corners(keeper, [Insulator]).filter((p) => p[0] < Matrix.apply(everywhere().get(keeper), [-0.06, 0, 0])[0]);
        near = Math.min(near, least(head.filter((p) => p[0] > least(horn(lock), 0)), 1) - top);
      }
      // On center-opening doors the rocker is up in the other panel's keeper
      // while they are locked, and out of its way as it goes.
      if (kind.side) return;
      for (const [lock, fixed, open, locked] of [[mx.hatchBox, mx.fixedHatch, m.hatch[1], m.hookEngagement], [mx.carBox, mx.fixedCar, m.car[1], m.car[0] < 0.002 ? m.belt.seated : 0]]) {
        const all = everywhere(), hook = corners(lock.rocker, [Zinc]).filter((p) => p[0] < Matrix.apply(all.get(lock.rocker), [-0.069, 0, 0])[0]), tongue = corners(fixed, [Insulator]).filter((p) => p[0] < Matrix.apply(all.get(fixed), [-8 * 0.0254, 0, 0])[0]);
        const lap = most(hook, 1) - least(tongue, 1);
        if (locked >= Nxt.CarLatch.depth - 0.0005) check(lap > 0.0105 && open < 0.004, `locked, the rocker is up only ${mm(lap)}`);
        else if (open > 0.004 && open < 0.06) check(lap < 0.0005, `the rocker is ${mm(lap)} up in a keeper that is going by`);
      }
    }, kind, 'monxt');
    check(near > -0.0005, `a keeper passes ${mm(-near)} into its block`);
    return `${said.join(' and ')} deep, ${mm(near)} over going by`;
  });

  for (const kind of kinds) test(`The E5A, as drawn: vane, block, heel and stop meet just as the physics has them (${kind.name})`, () => {
    const B = DriveBlocks;
    let worst = 0, heel = 0, into = -Infinity, low = Infinity, engaged = 0;
    const frames = through((m) => {
      const [open] = scene.blocks, all = everywhere().get(open), t = m.clutch.turn[0];
      // The vane's rounded edge, against the block's face.
      const face = [Matrix.apply(all, [-B.FaceAt, 0, 0.0075]), Matrix.apply(all, [-B.FaceAt, 0, 0.0245])], edge = corners(scene.vane).filter((p) => Math.abs(p[1] - face[0][1]) < B.VaneHalf + 0.001 && p[2] < 0.05);
      const [a, b] = face, l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const gap = edge.reduce((v, p) => Math.min(v, ((p[0] - a[0]) * (a[2] - b[2]) + (p[2] - a[2]) * (b[0] - a[0])) / l), Infinity);
      const want = m.clutch.gaps[0] * Math.cos(t);
      if (Math.abs(want) < 0.004) worst = Math.max(worst, Math.abs(gap - want));
      if (m.clutch.gaps[0] < 0.0003 && m.hatch[0] > 0.01) ++engaged;
      // The heel on the lock plate's bracket, and the tail over its stop.
      const bracket = corners(scene.lockPlate, [Zinc]).filter((p) => p[2] < B.PinDeep - B.Heel + 0.0004 && p[1] < all[13] + 0.012);
      const at = Matrix.apply(all, [0, 0, -B.Heel])[0] - most(bracket, 0);
      if (m.clutch.onLock > 0.5) heel = Math.max(heel, Math.abs(at));
      const tail = Matrix.apply(all, [B.StopAt, 0, B.TailUnder]);
      low = Math.min(low, tail[2] - most(corners(scene.stops[0]), 2));
      into = Math.max(into, m.clutch.rearForce);
    }, kind, 'e5a');
    check(worst < 0.0006, `vane and block are drawn ${mm(worst)} from where the physics has them`);
    check(heel < 0.0006, `the heel is ${mm(heel)} from its bracket`);
    check(low > -0.0015 && low < 0.001, `the tail comes to ${mm(low)} over its stop bolt`);
    check(engaged > 150, 'it hardly pushed');
    return `${frames} frames, within ${mm(Math.max(worst, heel))}`;
  });

  for (const kind of kinds) test(`The E5A’s hook, as drawn, is behind its keeper, goes over it on the way by, and takes its beak and bridge out of the box (${kind.name})`, () => {
    const B = DriveBlocks;
    show(kind, 'e5a');
    const pin = corners(scene.keeper), middle = [(least(pin, 0) + most(pin, 0)) / 2, (least(pin, 1) + most(pin, 1)) / 2], radius = (most(pin, 0) - least(pin, 0)) / 2;
    // The lock plate's outline by the hook: how near the pin comes to it.
    const plates = () => corners(scene.lockPlate, [Olive, Look.Paint.BeakFiber]).filter((p) => p[0] < middle[0] + 0.05);
    const nearest = () => plates().reduce((v, p) => Math.min(v, Math.hypot(p[0] - middle[0], p[1] - middle[1])), Infinity) - radius;
    const hook = corners(scene.lockPlate, [Olive]).filter((p) => p[0] < middle[0]), lap = most(pin, 1) - least(hook, 1);
    check(Math.abs(lap - B.Latch.depth) < 0.0004, `hooked by ${mm(lap)}`);
    check(most(hook.filter((p) => p[1] < middle[1]), 0) < least(pin, 0), 'the hook is not behind its pin');
    const box = corners(scene.lockBox, [Zinc]).filter((p) => p[1] < middle[1] + 0.05), roof = most(box.filter((p) => p[0] < middle[0]), 1);
    let near = Infinity, high = -Infinity, touched = 0;
    through((m) => {
      near = Math.min(near, nearest());
      const bridge = corners(scene.lockPlate, [Copper]), fingers = corners(scene.fingers);
      if (Math.abs(m.hatch[0]) < 0.006) high = Math.max(high, most(bridge, 1));
      const gap = least(bridge, 1) - most(fingers, 1);
      check((m.hatch[0] > 0.001 || m.hookLift > 0.0023) || m.hookEngagement < B.Latch.contact || gap < 0.0003, `made, the bridge is ${mm(gap)} off its fingers`);
      if (m.doorLock) ++touched;
      else if (m.hatch[0] < 0.004) check(gap > -0.0004, `broken, the bridge is ${mm(-gap)} into its fingers`);
    }, kind, 'e5a');
    check(near > -0.0005, `it passes ${mm(-near)} into the keeper`);
    check(high < roof - 0.002, `the bridge comes within ${mm(roof - high)} of the box’s top`);
    check(touched > 20, 'the contact never made');
    return `hooked by ${mm(lap)}`;
  });

  // Rubber gives under a push, in the physics, so what is drawn is held to
  // the physics' own gaps: the vanes pressed as far into the tires, and no
  // farther.
  const gaps = (m) => ({ front: m.car[0] - m.hatch[0] - m.u - Mechanism.FrontGap, rear: m.hatch[0] - m.car[0] + Mechanism.GripSet - m.r });

  // How far a circle's middle is from an outline.
  const apart = ([x, y], outline) => outline.reduce((v, a, i) => {
    const b = outline[(i + 1) % outline.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.min(v, Math.hypot(a[0] + k * dx - x, a[1] + k * dy - y));
  }, Infinity);
  // Where the drawn close vane's inner face crosses the rollers' faces, and
  // how far its edge reaches in past them.
  function closeVane(faces) {
    const all = everywhere().get(scene.closeVane), shape = scene.closeVane.shapes.get(VanePaint), face = [];
    for (let i = 0; i < shape.points.length; i += 3) if (shape.points[i] < Clutch.EdgeAcross + 1e-6) face.push(Matrix.apply(all, shape.points.slice(i, i + 3)));
    const a = face.reduce((v, p) => (p[2] < v[2] ? p : v)), b = face.reduce((v, p) => (p[2] > v[2] ? p : v));
    return { at: a[0] + ((b[0] - a[0]) * (faces - a[2])) / (b[2] - a[2]), reach: faces - least(corners(scene.closeVane, [VanePaint]), 2) };
  }

  for (const kind of kinds) test(`The GAL clutch, as drawn: the vanes on the rollers just as the physics has them (${kind.name})`, () => {
    let worst = 0, pressed = 0, held = 0, engaged = 0;
    const tire = (part) => corners(part, [Rubber]);
    const frames = through((m) => {
      const k = m.clutch, lock = tire(scene.bell), pickup = tire(scene.interlock), vane = closeVane(most(pickup, 2));
      const front = most(corners(scene.sensing, [VanePaint]), 0) - least(lock, 0), rear = most(pickup, 0) - vane.at;
      const want = m.car[0] + k.sensingOut - m.hatch[0] - m.u - Clutch.FrontGap;
      const face = Clutch.EdgeAcross / Math.cos(k.swing) + Clutch.RollerFaceOut * Math.tan(k.swing) - Clutch.EdgeAcross;
      worst = Math.max(worst, Math.abs(front - want), Math.abs(rear - (m.hatch[0] - m.car[0] + Clutch.RearSet - face)), Math.abs(vane.reach - Clutch.edgeOut(k.swing) + Clutch.RollerFaceOut));
      pressed = Math.max(pressed, front, vane.reach > 0.0005 ? rear : 0);
      if (m.frontForce > 5) ++held;
      if (vane.reach > 0.0155) ++engaged;
    }, kind);
    check(worst < 0.0002, `drawn ${mm(worst)} from where the physics has it`);
    check(pressed < 0.0025, `a vane is ${mm(pressed)} into a roller`);
    check(held > 60 && engaged > 120, 'it hardly pushed');
    return `${frames} frames, within ${mm(worst)}, the tires pressed in at most ${mm(pressed)}`;
  });

  for (const kind of [Entrance.center, Entrance.single]) test(`The clutch cam, as drawn, rolls on its roller as it holds the close vane, and clears it after (${kind.name})`, () => {
    let deepest = -Infinity, loosest = 0, clear = 0;
    through((m) => {
      const all = everywhere(), roller = Matrix.apply(all.get(scene.closeVane), [0, 0, Clutch.FollowerBehind]);
      const shape = scene.cam.shapes.get(StopRed), rim = [], z = most(corners(scene.cam, [StopRed]), 2);
      // Its outline, in the order it was cut, less the slot.
      for (let i = 0; i < shape.points.length; i += 3) {
        const r = Math.hypot(shape.points[i], shape.points[i + 1]);
        if (shape.normals[i + 2] === 0 && r > 0.05) rim.push(Matrix.apply(all.get(scene.cam), shape.points.slice(i, i + 3)));
      }
      const gap = apart(roller, around(rim.map((p) => [p[0], p[1]]))) - Clutch.FollowerRadius;
      deepest = Math.max(deepest, -gap);
      if (m.clutch.camTorque > 0.5) loosest = Math.max(loosest, gap);
      if (m.clutch.camTorque === 0 && gap > 0.0005) ++clear;
      check(z > 0, 'the cam is not drawn');
    }, kind);
    check(deepest < 0.0006, `the cam is ${mm(deepest)} into the roller`);
    check(loosest < 0.0006, `it holds the vane from ${mm(loosest)} away`);
    check(clear > 100, 'the cam never let the roller go');
    return `within ${mm(Math.max(deepest, loosest))}`;
  });

  for (const kind of [Entrance.center, Entrance.two]) test(`The zone lock, as drawn: its tab on the cam’s roller, over the catch at a landing, against it away from one (${kind.name})`, () => {
    const run = (steps) => {
      const doors = show(kind);
      doors.moveCar(steps);
      doors.advance(8);
      doors.open();
      let deepest = -Infinity, caught = -Infinity, closest = Infinity;
      for (let k = 0; k < 220; ++k) {
        doors.advance(1 / 60);
        scene.pose(doors);
        const tire = corners(scene.lockingCam, [Nylon]), middle = [(least(tire, 0) + most(tire, 0)) / 2, (least(tire, 1) + most(tire, 1)) / 2];
        // The tab: the bracket's own foremost metal, by its depth.
        const tab = corners(scene.bracket, [Olive]).filter((p) => p[2] > 0.1136), cam = corners(scene.lockingCam, [StopRed]);
        const near = most(cam, 0) - Clutch.CatchLength, catchBlock = around(cam.filter((p) => p[0] > near - 1e-4).map((p) => [p[0], p[1]]));
        // The operator, stalling, drives it into the catch a little.
        caught = Math.max(caught, inside(catchBlock, tab));
        deepest = Math.max(deepest, ...tab.map((p) => Clutch.LockRoller - Math.hypot(p[0] - middle[0], p[1] - middle[1])));
        closest = Math.min(closest, near - most(tab, 0));
      }
      return { deepest, caught, closest, doors };
    };
    const landing = run(0), away = run(12);
    check(landing.deepest < 0.0009 && away.deepest < 0.0009, `the tab is ${mm(Math.max(landing.deepest, away.deepest))} into the roller`);
    check(landing.caught < 0.0009 && away.caught < 0.002, `the tab is ${mm(Math.max(landing.caught, away.caught))} into the catch`);
    check(landing.doors.mechanism.car[0] > 0.5, 'the door was held at the landing');
    check(away.doors.mechanism.restricted && Math.abs(away.closest) < 0.003, `caught, the tab stands ${mm(away.closest)} from the catch`);
  });

  for (const kind of [Entrance.center, Entrance.single]) test(`The hand at the zone lock, as drawn: on the sensing vane, clear of the rest and of the hoistway door (${kind.name})`, () => {
    const doors = show(kind), m = doors.mechanism;
    doors.moveCar(12);
    doors.advance(8);
    doors.hold('key', true);
    doors.hold('pry', true);
    doors.advance(2);
    doors.reachIn(true);
    doors.advance(0.3);
    doors.release();
    doors.advance(3);
    doors.open();
    let worst = 0, held = 0, tightest = Infinity, clear = Infinity, beyond = Infinity;
    for (let k = 0; k < 120; ++k) {
      doors.advance(1 / 60);
      scene.pose(doors);
      const arm = corners(scene.reach, null, true), vane = corners(scene.sensing, [VanePaint]), tip = least(vane, 2);
      const door = kind.strike + m.hatch[0] - most(arm.filter((p) => p[2] > -0.04 && p[2] < 0.005), 0);
      clear = Math.min(clear, door);
      if (m.handOnVane) {
        ++held;
        const fingers = arm.filter((p) => p[2] > tip);
        worst = Math.max(worst, Math.abs(least(fingers, 0) - most(vane, 0)));
        beyond = Math.min(beyond, Clutch.Reach + tip - most(arm, 2));
        tightest = Math.min(tightest, least(corners(scene.closeVane, [VanePaint]), 0) - most(fingers, 0));
      } else if (m.arm === 0) {
        check(most(arm, 2) < tip, 'drawn back, the hand is still between the vanes');
      }
    }
    check(held > 30 && m.arm === 0, 'the hand was hardly on the vane');
    check(worst < 0.0004, `the fingers are ${mm(worst)} from the vane’s face`);
    check(tightest > 0.002, `the close vane is ${mm(tightest)} from the fingers`);
    check(beyond > 0.005, `the fingertips are ${mm(beyond)} from the base`);
    check(clear > -0.001, `the arm is ${mm(-clear)} into the hoistway door`);
    return `on it within ${mm(worst)}, the close vane ${mm(tightest)} off, the hoistway door ${mm(clear)}`;
  });

  for (const kind of kinds) test(`The beak catches its keeper, as drawn, and clears it on the way by (${kind.name})`, () => {
    show(kind);
    const keeper = around(corners(scene.lockBox, [Bright]).map((p) => [p[0], p[1]]));
    let deepest = -Infinity;
    through(() => {
      deepest = Math.max(deepest, inside(keeper, corners(scene.beak, [Copper, Insulator])));
    }, kind);
    check(deepest < 0.0008, `it passes ${mm(deepest)} into the keeper`);
    // Locked: behind the keeper's face, and overlapping it by the hook.
    const nose = corners(scene.beak, [Copper]), lap = most(keeper, 1) - least(nose, 1);
    check(most(nose, 0) < least(keeper, 0) + 0.0003 && lap > 0.0085, `hooked by ${mm(lap)}`);
    return `hooked by ${mm(lap)}`;
  });

  // The physics gives the link a little spring, up to 1/16 in. here.
  const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const kind of kinds) for (const interlock of Mechanism.Interlocks) test(`The MOVFR’s crank, links and arms keep their lengths, as drawn, and are pinned where they meet (${kind.name}, ${interlock === 'gal' ? 'GAL’s clutch' : 'the E5A’s vane'})`, () => {
    let give = 0;
    through((m) => {
      const all = everywhere(), point = (part, x, y = 0) => Matrix.apply(all.get(part), [x, y, 0]);
      const { swings, pulley } = scene.operator, hub = point(pulley, 0);
      swings.forEach(({ arm, swing, link }, i) => {
        const tip = point(link, 0), top = point(link, arm.link);
        check(Math.abs(span(hub, tip) - arm.crank) < 1e-9, `the crank’s throw is ${span(hub, tip)} m`);
        check(span(top, point(swing, arm.upper)) < 1e-6, 'the connecting link is off the drive arm’s pin');
        // The pins on the pulley's face, turning with it.
        const pins = [...pulley.shapes.get(Look.Paint.Brass).points].length;
        check(pins > 0, 'the crank has no pins');
        const down = scene.doorLinks.find((door) => door.i === i)?.link ?? scene.clutchLink;
        give = Math.max(give, span(point(swing, -arm.lower), point(down, arm.clutchLink)));
      });
      // The pulley's own crank pin, against the link's end.
      const first = swings[0].arm;
      check(span(point(pulley, first.crank), point(swings[0].link, 0)) < 1e-9, 'the crank and the connecting link part company');
    }, kind, interlock);
    check(give < 0.0016, `a door’s link is ${mm(give)} off its pin`);
    return `within ${mm(give)}`;
  });

  for (const kind of kinds) test(`The Master type’s crank, link, bar and arms keep their lengths, as drawn, and are pinned where they meet (${kind.name})`, () => {
    let give = 0, behind = 0;
    through((m) => {
      const all = everywhere(), point = (part, x, y = 0) => Matrix.apply(all.get(part), [x, y, 0]);
      const { swings: [first, other], crank, link, bar } = scene.operator, [over, under] = Master.FarArm.Pins;
      check(span(point(crank, first.arm.crank), point(link, 0)) < 1e-9, 'the crank and the link part company');
      check(span(point(link, first.arm.link), point(first.swing, first.arm.upper)) < 1e-6, 'the link is off the drive arm’s pin');
      if (other) {
        check(span(point(first.swing, over), point(bar, 0)) < 1e-6, 'the bar is off the first arm’s pin');
        check(span(point(other.swing, -under), point(bar, other.arm.bar)) < 1e-6, 'the bar is off the other arm’s pin');
        behind = Math.max(behind, m.car[0] - m.car[1]);
      }
      for (const { arm, i, link: door } of scene.doorLinks) give = Math.max(give, span(point(scene.operator.swings[i].swing, -arm.lower), point(door, arm.clutchLink)));
    }, kind, 'master');
    check(give < 0.0016, `a door’s link is ${mm(give)} off its pin`);
    check(behind < 0.025, `the other panel is ${mm(behind)} behind`);
    return `within ${mm(give)}${kind.side ? '' : `, the other panel up to ${mm(behind)} behind`}`;
  });

  test('The MOVFR’s chain stays on its pulleys, a whole number of links, and its stop rollers meet the stop at either end', () => {
    const { ChainRadius, SprocketRadius, ShaftsApart, ChainPairs, Wrap, StopAt, StopRadius, StopHalf } = Movfr.Sizes;
    const lean = Math.asin((ChainRadius - SprocketRadius) / ShaftsApart);
    const length = ChainRadius * (Math.PI + 2 * lean) + SprocketRadius * (Math.PI - 2 * lean) + 2 * ShaftsApart * Math.cos(lean);
    check(Math.abs(length - ChainPairs * Wrap) < 1e-6, `the chain is ${length / Wrap} pairs of links long`);
    const said = [];
    for (const kind of kinds) {
      const doors = show(kind), gaps = [];
      for (const way of ['close', 'open']) {
        doors[way]();
        doors.advance(5);
        scene.pose(doors);
        const all = everywhere(), rollers = scene.operator.pulley.shapes.get(Rubber).points, at = [];
        for (let i = 0; i < rollers.length; i += 3) at.push(Matrix.apply(all.get(scene.operator.pulley), rollers.slice(i, i + 3)));
        const stop = scene.operator.op.shapes.get(StopRed).points, face = [];
        for (let i = 0; i < stop.length; i += 3) face.push(Matrix.apply(all.get(scene.operator.op), stop.slice(i, i + 3)));
        const outline = around(face.map((p) => [p[0], p[1]]));
        gaps.push(-inside(outline, at));
      }
      const [shut, open] = gaps;
      check(shut > -0.0015 && shut < 0.004 && open > -0.0015 && open < 0.004, `${kind.name}: the stop rollers stand ${gaps.map(mm).join(' and ')} from the stop`);
      said.push(`${kind.key} ${gaps.map(mm).join(' and ')}`);
      check(StopAt > StopRadius + StopHalf, 'the stop is too near the shaft');
    }
    return said.join(', ');
  });

  test('Two-speed doors, as drawn: the relating cable’s clips stay between its sheaves, and one panel laps the other and the jambs', () => {
    const kind = Entrance.two;
    let near = Infinity, laps = Infinity;
    for (const interlock of ['gal', 'monxt']) through((m) => {
      const lead = kind.strike + m.hatch[0], slow = scene.slowAt + m.hatch[1];
      laps = Math.min(laps, lead + kind.width - slow, slow + kind.width - Entrance.Half);
      for (const [fast, back] of [[scene.hatch[0], scene.hatch[1]], [scene.carDoor[0], scene.carDoor[1]]]) {
        // The clip is the fast panel's outermost metal, by its own top.
        const clip = corners(fast, [Look.Paint.Zinc, Look.Paint.CarZinc]).filter((p) => p[1] > Entrance.Height + 0.08 && p[0] > lead + kind.width);
        const sheaves = corners(back, [Nylon]);
        const [a, b] = [least(sheaves, 0), most(sheaves, 0)].map((x, i) => x + (i ? -0.023 : 0.023));
        near = Math.min(near, least(clip, 0) - a, b - most(clip, 0));
      }
    }, kind, interlock);
    check(near > 0.005, `a clip comes within ${mm(near)} of a sheave’s middle`);
    check(laps > 0.012, `the panels lap by only ${mm(laps)}`);
    return `clips ${mm(near)} off, lapped by ${mm(laps)} or more`;
  });

  // The box round each solid of some parts, and of what moves with them: the
  // cab's front, the frame and the panels are nothing but boxes.
  const { Stainless, CarStainless, DoorPaint, CarPaint } = Look.Paint;
  function boxes(parts, materials = null) {
    const all = everywhere(), out = [];
    const visit = (part) => {
      if (!part.visible) return;
      for (const [material, shape] of part.shapes) {
        if (material.ink || (materials && !materials.includes(material))) continue;
        const { points, faces } = shape, to = Array.from({ length: points.length / 3 }, (_, i) => i), found = new Map();
        const first = (i) => { while (to[i] !== i) i = to[i] = to[to[i]]; return i; };
        for (let k = 0; k < faces.length; ++k) to[first(faces[k])] = first(faces[k - (k % 3)]);
        for (let i = 0; i < to.length; ++i) {
          const p = Matrix.apply(all.get(part), points.slice(3 * i, 3 * i + 3)), b = found.get(first(i));
          if (b) p.forEach((v, a) => { b.lo[a] = Math.min(b.lo[a], v); b.hi[a] = Math.max(b.hi[a], v); });
          else found.set(first(i), { lo: p.slice(0, 3), hi: p.slice(0, 3) });
        }
        out.push(...found.values());
      }
      part.children.forEach(visit);
    };
    parts.forEach(visit);
    return out;
  }
  // How far apart two boxes are; less than nothing if one is in the other.
  const spaceOf = (a, b) => Math.max(...[0, 1, 2].map((k) => Math.max(a.lo[k] - b.hi[k], b.lo[k] - a.hi[k])));

  for (const kind of kinds) test(`The cab’s front, the frame and the panels run clear of all that moves by them (${kind.name})`, () => {
    let nearest = Infinity;
    for (const fitting of fittings) {
      let frame = 0;
      through(() => {
        if (frame++ % 12) return;
        const near = (what, some, others) => {
          for (const a of some) for (const b of others) {
            const d = spaceOf(a, b);
            check(d > 0.0015, `${fitting}: ${what} ${mm(d)} apart, at ${b.lo.map((v) => v.toFixed(3))}`);
            nearest = Math.min(nearest, d);
          }
        };
        const long = (list) => list.filter((b) => b.hi[1] - b.lo[1] > 1.9), { carDoor, hatch } = scene;
        near('the cab’s front and the car door', boxes([scene.cab.front], [CarStainless]), boxes(carDoor));
        // But not the strike, which a door shuts against.
        near('the frame and the hoistway door', boxes([scene.walls], [Stainless]).filter((b) => b.hi[0] > -Entrance.Half + 0.001 || !kind.side), boxes(hatch, [Stainless, DoorPaint, Look.Paint.HeaderPaint, Zinc]));
        if (scene.slow) for (const [a, b] of [carDoor, [...carDoor].reverse(), hatch, [...hatch].reverse()]) near('the two panels', long(boxes([a], [Stainless, CarStainless, DoorPaint])), boxes([b]).filter((q) => q.hi[2] - q.lo[2] < 0.1));
      }, kind, fitting);
    }
    return `${mm(nearest)} at the nearest`;
  });

  for (const kind of kinds) test(`Shut, the doors leave nothing to see past them, from the car or from the landing (${kind.name})`, () => {
    const H = Entrance.Half, Hd = Entrance.Height;
    let looks = 0;
    const gaps = [];
    for (const fitting of fittings) {
      show(kind, fitting);
      const { x0, x1, z2 } = scene.cab.box, far = 0.21 + scene.behind;
      const sides = [
        { steel: boxes([scene.car], [CarStainless, Rubber]), at: far, eyes: [x0 + 0.12, 0, x1 - 0.12].flatMap((x) => [0.4, 1.1, 1.8].flatMap((y) => [far + 0.3, z2 - 0.2].map((z) => [x, y, z]))), past: 0.1 },
        { steel: boxes([scene.walls, ...scene.hatch], [Stainless, DoorPaint, Rubber]), at: -0.04 - scene.behind, eyes: [-1, 0, 1].flatMap((x) => [0.4, 1.1, 1.8].flatMap((y) => [-1, -1.8].map((z) => [x, y, z]))), past: 0 },
      ];
      for (const { steel, at, eyes, past } of sides) for (const eye of eyes) for (let i = 0; i < 61; ++i) for (let j = 0; j < 41; ++j) {
        // Through the opening, closest together at its sides and its top.
        const v = (j + 0.41) / 41, x = H * Math.cos((Math.PI * (i + 0.37)) / 61), y = Hd - (Hd - 0.3) * v * v;
        const to = [x, y, at], end = (past - eye[2]) / (at - eye[2]);
        // Not those that only go down to the sill.
        if (eye[1] + (y - eye[1]) * end < 0.02) continue;
        ++looks;
        const met = steel.some(({ lo, hi }) => {
          let from = 0, until = end;
          for (let k = 0; k < 3; ++k) {
            const d = to[k] - eye[k], [a, b] = [(lo[k] - eye[k]) / d, (hi[k] - eye[k]) / d];
            from = Math.max(from, Math.min(a, b));
            until = Math.min(until, Math.max(a, b));
          }
          return from < until;
        });
        if (!met) gaps.push(`${fitting}: from ${eye.map((q) => q.toFixed(2))} there is a gap at ${to.map((q) => q.toFixed(3))}`);
      }
    }
    check(!gaps.length, `${gaps.length} of ${looks}; ${gaps[0]}`);
    return `${looks.toLocaleString('en-US')} looks`;
  });

  test('See-through, every wall of the cab is there and clear; otherwise they are solid, and open toward the eye', () => {
    const all = (part) => [...part.shapes.values(), ...part.children.flatMap(all)];
    const eyes = { back: [0, 1.5, 7], left: [-7, 1.5, 0.9], right: [7, 1.5, 0.9] };
    for (const kind of kinds) {
      const doors = show(kind), { cab } = scene;
      for (const [side, eye] of Object.entries(eyes)) for (const phantom of [true, false]) {
        scene.pose(doors, { eye, phantom });
        const { solid, ghost } = Renderer.prototype.gather(scene.root, phantom);
        for (const name of Object.keys(eyes)) {
          const own = new Set(all(cab[name])), count = (items) => items.filter(({ shape }) => own.has(shape)).length;
          const where = `${kind.key}, the ${name} wall from the ${side}${phantom ? ', see-through' : ''}`;
          if (phantom) check(count(ghost) > 0 && count(solid) === 0, `${where}: ${count(solid)} solid, ${count(ghost)} clear`);
          else check(count(ghost) === 0 && (count(solid) > 0) === (name !== side), `${where}: ${count(solid)} solid, ${count(ghost)} clear`);
        }
      }
      scene.pose(doors);
    }
  });

  test('Zooming keeps what is under the pointer there', () => {
    const camera = new Camera(), view = () => Renderer.prototype.view.call({ room: Renderer.Entrance }, camera, 1000, 800);
    const where = (p) => { const q = Matrix.apply(view(), p); return [(q[0] / q[3]) * 500, (q[1] / q[3]) * 400]; };
    camera.resize(1.25);
    const roller = [0.12, use(Entrance.center).places.RollerY, 0.04], from = where(roller);
    for (let k = 0; k < 9; ++k) camera.zoom(0.8, roller);
    camera.ease(60);
    camera.ease(60);
    const to = where(roller);
    check(camera.zoomed && Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.5, `moved ${Math.hypot(to[0] - from[0], to[1] - from[1])} px`);
    for (let k = 0; k < 12; ++k) camera.zoom(1.25, null);
    camera.ease(60);
    check(Math.hypot(...camera.target.map((t, i) => t - camera.home.target[i])) < 1e-6, 'zooming out did not come home');
  });

  test('With shadows off nothing is drawn for them', () => {
    // A graphics card that only counts what it is given to do.
    const calls = {}, sources = [];
    const gl = new Proxy({}, { get: (_, name) => (/^[A-Z0-9_]+$/.test(name) ? name : (...a) => {
      calls[name] = (calls[name] || 0) + 1;
      if (name === 'shaderSource') sources.push(a[1]);
      return name === 'isContextLost' ? false : name === 'getProgramParameter' && a[1] === 'ACTIVE_UNIFORMS' ? 0 : {};
    }) });
    const renderer = new Renderer({ width: 1000, height: 800, getContext: () => gl });
    const root = new Part(), box = () => Shapes.box(0, 0, 0, 1, 1, 1);
    root.put({ color: [1, 1, 1] }, box()).put({ color: [1, 0, 0] }, box());
    const look = { phantom: false, top: [0, 0, 0], bottom: [0, 0, 0], edge: [0, 0, 0, 1] };
    const drawn = (more) => { calls.drawElements = calls.createTexture = 0; sources.length = 0; renderer.draw(root, new Camera(), { ...look, ...more }); return [calls.drawElements, calls.createTexture, sources.some((s) => s.includes('#define SHADOWS'))].join(); };
    check(drawn({ shadows: false }) === '2,0,false', `without: ${drawn({ shadows: false })}`);
    check(drawn({}) === '4,1,true', 'not drawn unless told not to');
    check(drawn({ shadows: false }) === '2,0,false' && drawn({ shadows: true }) === '4,0,false', 'turning them off and on makes something again');
  });
}
