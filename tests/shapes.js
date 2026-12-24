'use strict';

// The drawing, measured: that its solids are closed, and that what touches
// or clears in the physics touches or clears as it is drawn.
function ShapeTests(test, check) {
  // Each kind of doors as it is first wanted, and the one being measured.
  const built = new Map(), kinds = Entrance.all;
  let scene;
  const use = (kind) => {
    if (!built.has(kind)) built.set(kind, new Scene(kind));
    return (scene = built.get(kind));
  };
  const { Rubber, VanePaint, Bright, Zinc, Copper, Casting, Insulator, Olive, Nylon, StopRed } = Look.Paint;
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

  function show(equipment, kind = Entrance.center) {
    const doors = new Doors();
    doors.fit(equipment, kind.key);
    use(kind).pose(doors);
    return doors;
  }
  // The doors through a whole cycle, posed as the page would.
  function through(equipment, look, kind = Entrance.center) {
    const doors = show(equipment, kind);
    doors.cycle();
    let frames = 0;
    for (; frames < 1500 && !(frames > 60 && doors.control.state === 'closed' && doors.sim.atRest); ++frames) {
      doors.advance(1 / 60);
      scene.pose(doors);
      look(doors.mechanism, doors);
    }
    check(doors.mechanism.doorLock, 'the cycle did not finish locked');
    return frames;
  }

  test('Every solid drawn is closed, and faces out', () => {
    let solids = 0, triangles = 0;
    const leaks = [];
    for (const kind of kinds) for (const part of (use(kind), everywhere()).keys())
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

  test('The car passes a landing: rollers short of its sill, vanes short of the landing’s', () => {
    const room = [];
    for (const kind of kinds) for (const equipment of ['gal', 'otis']) {
      const doors = show(equipment, kind), name = `${kind.key}, ${equipment}`;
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
      if (kind === Entrance.center) room.push(`${equipment} ${mm(rollers - vane)}`);
    }
    return `vanes overlap the rollers by ${room.join(', ')}`;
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
    const frames = through('gal', (m) => {
      const k = m.clutch, lock = tire(scene.bell), pickup = tire(scene.gal), vane = closeVane(most(pickup, 2));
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
    through('gal', (m) => {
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
      const doors = show('gal', kind);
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
    const doors = show('gal', kind), m = doors.mechanism;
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

  for (const kind of kinds) test(`The 6940A, as drawn: the vane gripped between its rollers (${kind.name})`, () => {
    let worst = 0, pressed = 0, gripped = 0, plate = -Infinity;
    show('otis', kind);
    const rim = corners(scene.otisStill, [Zinc]).filter((p) => p[2] > 0.0225 && p[2] < 0.0265);
    const frames = through('otis', (m) => {
      const vane = corners(scene.vane, [VanePaint]), front = most(vane, 0), back = least(vane, 0);
      const lock = least(corners(scene.latch, [Rubber]), 0);
      const tires = corners(scene.grip, [Rubber]), big = tires.filter((p) => p[2] > 0.034), grip = most(big, 0);
      const gap = gaps(m);
      worst = Math.max(worst, Math.abs(front - lock - gap.front), Math.abs(grip - back - gap.rear));
      pressed = Math.max(pressed, front - lock, grip - back);
      if (m.grip < 0.01 && m.frontForce > 20) {
        check(back - grip + Math.max(0, lock - front) < 0.0013 && lock - front < 0.0009, `loose by ${mm(back - grip)} and ${mm(lock - front)}`);
        ++gripped;
      }
      // The lever's follower, against the edge of the retracting plate.
      const small = tires.filter((p) => p[2] < 0.0335 && p[0] < least(big, 0));
      const c = [(least(small, 0) + most(small, 0)) / 2, (least(small, 1) + most(small, 1)) / 2], r = (most(small, 0) - least(small, 0)) / 2;
      plate = Math.max(plate, r - rim.reduce((v, p) => Math.min(v, Math.hypot(p[0] - c[0], p[1] - c[1])), Infinity));
    }, kind);
    check(worst < 0.0002, `drawn ${mm(worst)} from where the physics has it`);
    check(pressed < 0.0025, `the vane is ${mm(pressed)} into a roller`);
    check(gripped > 60, `gripped for only ${gripped} frames`);
    check(plate < 0.0006, `the follower is ${mm(plate)} into the retracting plate`);
    return `${frames} frames, gripped in ${gripped}, within ${mm(worst)}, the tires pressed in at most ${mm(pressed)}`;
  });

  for (const [equipment, title, still, latch] of [['gal', 'The beak', 'galStill', 'beak'], ['otis', 'The hook', 'otisStill', 'latch']]) for (const kind of kinds)
    test(`${title} catches its keeper, as drawn, and clears it on the way by (${kind.name})`, () => {
      show(equipment, kind);
      const keeper = around(corners(scene[still], [Bright]).map((p) => [p[0], p[1]]));
      let deepest = -Infinity;
      through(equipment, () => {
        deepest = Math.max(deepest, inside(keeper, corners(scene[latch], [Copper, Insulator, Casting])));
      }, kind);
      check(deepest < 0.0008, `it passes ${mm(deepest)} into the keeper`);
      // Locked: behind the keeper's face, and overlapping it by the hook.
      const nose = corners(scene[latch], [Copper]);
      const lap = equipment === 'gal' ? most(keeper, 1) - least(nose, 1) : most(nose, 1) - least(keeper, 1);
      check(most(nose, 0) < least(keeper, 0) + 0.0003 && lap > 0.0085, `hooked by ${mm(lap)}`);
      return `hooked by ${mm(lap)}`;
    });

  // The physics gives the link a little spring, up to 1/16 in. here.
  const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const kind of kinds) test(`The MOVFR’s crank, links and arms keep their lengths, as drawn, and are pinned where they meet (${kind.name})`, () => {
    let give = 0;
    for (const equipment of kind.side ? ['gal', 'otis'] : ['gal']) through(equipment, (m) => {
      const all = everywhere(), point = (part, x, y = 0) => Matrix.apply(all.get(part), [x, y, 0]);
      const { swings, pulley } = scene.movfr, hub = point(pulley, 0);
      swings.forEach(({ arm, swing, link }, i) => {
        const tip = point(link, 0), top = point(link, arm.link);
        check(Math.abs(span(hub, tip) - arm.crank) < 1e-9, `the crank’s throw is ${span(hub, tip)} m`);
        check(span(top, point(swing, arm.upper)) < 1e-6, 'the connecting link is off the drive arm’s pin');
        // The pins on the pulley's face, turning with it.
        const pins = [...pulley.shapes.get(Look.Paint.Brass).points].length;
        check(pins > 0, 'the crank has no pins');
        const down = i === 0 && equipment === 'gal' ? scene.clutchLink : scene.doorLinks.find((l) => l.arm === arm && l.panel === i).link;
        give = Math.max(give, span(point(swing, -arm.lower), point(down, arm.clutchLink)));
      });
      // The pulley's own crank pin, against the link's end.
      const first = swings[0].arm;
      check(span(point(pulley, first.crank), point(swings[0].link, 0)) < 1e-9, 'the crank and the connecting link part company');
    }, kind);
    check(give < 0.0016, `a door’s link is ${mm(give)} off its pin`);
    return `within ${mm(give)}`;
  });

  test('The MOVFR’s chain stays on its pulleys, a whole number of links, and its stop rollers meet the stop at either end', () => {
    const { ChainRadius, SprocketRadius, ShaftsApart, ChainPairs, Wrap, StopAt, StopRadius, StopHalf } = Movfr.Sizes;
    const lean = Math.asin((ChainRadius - SprocketRadius) / ShaftsApart);
    const length = ChainRadius * (Math.PI + 2 * lean) + SprocketRadius * (Math.PI - 2 * lean) + 2 * ShaftsApart * Math.cos(lean);
    check(Math.abs(length - ChainPairs * Wrap) < 1e-6, `the chain is ${length / Wrap} pairs of links long`);
    const said = [];
    for (const kind of kinds) {
      const doors = show('gal', kind), gaps = [];
      for (const way of ['close', 'open']) {
        doors[way]();
        doors.advance(5);
        scene.pose(doors);
        const all = everywhere(), rollers = scene.movfr.pulley.shapes.get(Rubber).points, at = [];
        for (let i = 0; i < rollers.length; i += 3) at.push(Matrix.apply(all.get(scene.movfr.pulley), rollers.slice(i, i + 3)));
        const stop = scene.movfr.op.shapes.get(StopRed).points, face = [];
        for (let i = 0; i < stop.length; i += 3) face.push(Matrix.apply(all.get(scene.movfr.op), stop.slice(i, i + 3)));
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

  test('The Windows app’s operator keeps its lengths', () => {
    through('otis', () => {
      const all = everywhere(), { connectingEnd, connectingStart, pulley } = scene.plain;
      const [pin, tip, hub] = [connectingEnd, connectingStart, pulley].map((part) => Matrix.apply(all.get(part), [0, 0, 0]));
      check(Math.abs(span(pin, tip) - Mechanism.Link) < 0.0016, `the link is ${span(pin, tip)} m`);
      check(Math.abs(span(hub, tip) - Mechanism.Crank) < 1e-6, `the crank is ${span(hub, tip)} m`);
    });
  });

  test('Two-speed doors, as drawn: the relating cable’s clips stay between its sheaves, and one panel laps the other and the jambs', () => {
    const kind = Entrance.two;
    let near = Infinity, laps = Infinity;
    through('gal', (m) => {
      const lead = kind.strike + m.hatch[0], slow = scene.slowAt + m.hatch[1];
      laps = Math.min(laps, lead + kind.width - slow, slow + kind.width - Entrance.Half);
      for (const [fast, back] of [[scene.hatch[0], scene.hatch[1]], [scene.carDoor[0], scene.carDoor[1]]]) {
        // The clip is the fast panel's outermost metal, by its own top.
        const clip = corners(fast, [Look.Paint.Zinc, Look.Paint.CarZinc]).filter((p) => p[1] > Entrance.Height + 0.08 && p[0] > lead + kind.width);
        const sheaves = corners(back, [Nylon]);
        const [a, b] = [least(sheaves, 0), most(sheaves, 0)].map((x, i) => x + (i ? -0.023 : 0.023));
        near = Math.min(near, least(clip, 0) - a, b - most(clip, 0));
      }
    }, kind);
    check(near > 0.005, `a clip comes within ${mm(near)} of a sheave’s middle`);
    check(laps > 0.012, `the panels lap by only ${mm(laps)}`);
    return `clips ${mm(near)} off, lapped by ${mm(laps)} or more`;
  });

  test('The cab stands clear of the doors, and as wide as they need', () => {
    for (const kind of kinds) for (const equipment of ['gal', 'otis']) {
      const doors = show(equipment, kind);
      const front = least(corners(scene.cab.front), 2);
      for (let k = 0; k < 5; ++k) {
        if (k === 1) doors.open();
        doors.advance(0.7);
        scene.pose(doors);
        // The panels, their hangers and the headers' lower parts, up to the
        // cab's top.
        const behind = scene.carDoor.flatMap((door) => corners(door, null, true)).filter((p) => p[1] < Entrance.Height + 0.19);
        check(most(behind, 2) < front - 0.001, `${kind.key}, ${equipment}: a door reaches ${mm(most(behind, 2) - front)} into the cab`);
      }
    }
  });

  test('See-through, every wall of the cab is there and clear; otherwise they are solid, and open toward the eye', () => {
    const all = (part) => [...part.shapes.values(), ...part.children.flatMap(all)];
    const eyes = { back: [0, 1.5, 7], left: [-7, 1.5, 0.9], right: [7, 1.5, 0.9] };
    for (const kind of kinds) {
      const doors = show('gal', kind), { cab } = scene;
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
