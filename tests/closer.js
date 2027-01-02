'use strict';

// The spring closer: that it pulls as its spring and its arm's weight say it must,
// that it shuts every door from anywhere, and that as it is drawn it holds together and
// nothing runs into it.
function CloserTests(test, check) {
  const Inches = 39.3701, kinds = Entrance.all, { Seat, Yoke, Pivot, GuideOut } = SpringCloser.Places;
  const mm = (v) => `${(v * 1000).toFixed(2)} mm`, lbf = (n) => (n * 0.224809).toFixed(1);

  test('The closer pulls with just what its spring and its arm’s weight give up as the door goes, harder open than shut, and with its guide where the spring is never slack or solid', () => {
    const said = [];
    for (const kind of kinds) {
      const c = Mechanism.closerOf(kind), { travel } = c;
      let last = 0;
      for (const share of [Closers.Weakest, 1, Closers.Strongest]) {
        const guide = c.guideFor(share);
        check(Math.abs(c.pull(0, guide) / SpringCloser.Pull - share) < 1e-6, `${kind.key}: set to ${share} it pulls ${c.pull(0, guide) / SpringCloser.Pull}`);
        // The work it does over each little way is the energy it loses.
        const energy = (x) => { const lean = c.lean(x), squeeze = SpringCloser.Free - c.spring(lean, guide); return 2625 * squeeze * squeeze + c.armMass * 9.81 * (c.arm / 2) * lean[1]; };
        let least = Infinity, before = 0;
        for (let k = 0; k <= 40; ++k) {
          const x = (travel * k) / 40, h = 1e-5, pull = c.pull(x, guide), long = c.spring(c.lean(x), guide);
          check(Math.abs(pull - (energy(x + h) - energy(x - h)) / (2 * h)) < 1e-3, `${kind.key}: open ${mm(x)} it pulls ${pull} N, and loses ${(energy(x + h) - energy(x - h)) / (2 * h)} J a meter`);
          check(k < 10 ? pull > 0.95 * c.pull(0, guide) : pull > before - 0.5, `${kind.key}: open ${mm(x)} it pulls ${pull} N, and a little less far ${before}`);
          check(long < SpringCloser.Free && long > 8.5 / Inches, `${kind.key}: the spring is ${(long * Inches).toFixed(1)} in. long`);
          before = pull;
          least = Math.min(least, pull);
        }
        check(before > 1.5 * c.pull(0, guide), `${kind.key}: open it pulls ${before} N, and shut ${c.pull(0, guide)}`);
        check(least > last, `${kind.key}: set up harder it pulls no harder`);
        last = least;
        if (share === 1) said.push(`${kind.key} ${lbf(c.pull(0, guide))} to ${lbf(before)} lbf`);
      }
    }
    return said.join(', ');
  });

  // ---- As it is drawn. ----

  const scenes = new Map(), fits = { gal: ['gal', 'movfr'], e5a: ['e5a', 'movfr'], block: ['block', 'movfr'], monxt: ['gal', 'monxt'], master: ['block', 'master'] };
  const drawn = (kind, fit) => {
    const name = `${kind.key} ${fit}`;
    if (!scenes.has(name)) { const scene = new Scene(kind, ...fits[fit]); scene.nameFloor('1', true); scenes.set(name, scene); }
    return scenes.get(name);
  };
  // Where a part stands in the room, and a point of it.
  const places = (scene) => { const all = new Map(), go = (p, world) => { all.set(p, Matrix.times(world, p.local)); p.children.forEach((c) => go(c, all.get(p))); }; go(scene.root, Matrix.identity()); return all; };
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  test('As drawn, the closer’s arm, links, rod and spring hold at every pin however far the door is open, and its guide goes down the arm for a stronger one', () => {
    for (const kind of kinds) {
      const scene = drawn(kind, 'gal'), doors = new Doors(), m = doors.mechanism, parts = scene.closer, c = m.closer;
      doors.fit(kind.key, 'gal');
      const { closer } = m, { arm, link } = closer;
      let stretch = 0, guideWas = Infinity;
      for (const share of [Closers.Weakest, 1, Closers.Strongest]) {
        m.hangCloser(share);
        check(m.closerGuide < guideWas - 0.01, `${kind.key}: the guide is no lower for ${share}`);
        guideWas = m.closerGuide;
        for (let k = 0; k <= 12; ++k) {
          m.hatch[0] = (kind.bumper * k) / 12;
          m.hatch[1] = m.hatch[0] / kind.ratio;
          scene.pose(doors);
          const all = places(scene), point = (part, x, y) => Matrix.apply(all.get(part), [x, y, 0]);
          const near = (what, a, b, slack = 1e-4) => check(apart(a, b) < slack, `${kind.key}, ${(m.hatch[0] * Inches).toFixed(1)} in. open: ${what} ${mm(apart(a, b))} apart`);
          near('the arm and its ear', point(parts.arm, 0, 0), point(parts.foot, 0, Pivot));
          near('the arm and the top link', point(parts.arm, 0, arm), point(parts.link, link, 0));
          near('the top link and the door', point(parts.link, 0, 0), point(parts.bracket, 0, 0));
          near('the rod and its yoke', point(parts.rod, 0, 0), point(parts.foot, Yoke[0], Pivot + Yoke[1]));
          // The spring goes from its seat to the underside of the guide's ledge, and the rod
          // through the hole there.
          near('the spring and the guide', point(parts.spring, 0, 1), point(parts.guide, GuideOut, 0), 0.0005);
          near('the spring and its seat', point(parts.spring, 0, 0), point(parts.rod, 0, Seat));
          if (!closer.slow) continue;
          const [near0, far0] = parts.slowLinks, a = point(near0, 0, 0), b = point(far0, 0, 0);
          near('the slow door’s link and the arm', a, point(parts.arm, 0, arm / 2));
          near('the slow door’s link and its bracket', b, [Matrix.apply(all.get(scene.hatch[1]), [closer.slow.at - (scene.slowAt - scene.strike), 0, 0])[0], parts.slowUp]);
          stretch = Math.max(stretch, Math.abs(apart(a, b) - parts.slowLong));
        }
      }
      check(stretch < 0.005, `${kind.key}: the slow door’s link would have to be ${mm(stretch)} longer or shorter`);
    }
  });

  test('Nothing on the doors or the car runs into the closer, open or shut, with the car level or off it, whatever they are fitted with', () => {
    let least = Infinity, where = '';
    for (const kind of kinds) for (const fit of Object.keys(fits)) for (const z of [0, 0.25, -0.25]) {
      const scene = drawn(kind, fit), doors = new Doors(), parts = scene.closer;
      doors.fit(kind.key, ...fits[fit]);
      const m = doors.mechanism, c = m.closer, S = scene.strike;
      m.setCarTarget(z);
      doors.advance(8);
      const own = new Set([parts.works, parts.bracket]), others = [];
      const look = () => {
        scene.pose(doors);
        const all = places(scene), { closerGuide: guide } = m, [s, k] = c.lean(m.hatch[0]), at = (d, side = 0) => [S + c.base + d * s + side * k, Pivot + d * k - side * s];
        const yoke = [S + c.base + Yoke[0], Pivot + Yoke[1]], hole = at(guide, GuideOut), rodTop = [0, 1].map((i) => yoke[i] + ((hole[i] - yoke[i]) / Math.hypot(hole[0] - yoke[0], hole[1] - yoke[1])) * 0.61);
        // What of it goes across in front of the doors, as lines with a width.
        const bars = [[at(0), at(c.arm), 0.021], [[S + c.at + m.hatch[0], c.pinUp], at(c.arm), 0.018], [yoke, rodTop, 0.0124]];
        const visit = (p) => {
          if (own.has(p) || !p.visible || p === scene.walls) return;
          for (const [material, shape] of p.shapes) {
            if (material.ink) continue;
            for (let i = 0; i < shape.points.length; i += 3) {
              const q = Matrix.apply(all.get(p), shape.points.slice(i, i + 3));
              if (q[2] < 0.0035 || q[2] > 0.0345 || q[1] < 0.03 || q[1] > 1.6) continue;
              for (const [a, b, half] of bars) {
                const d = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, Math.max(0, ((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1])));
                const gap = Math.hypot(q[0] - a[0] - t * d[0], q[1] - a[1] - t * d[1]) - half;
                if (gap < least) { least = gap; where = `${kind.key}, ${fit}, car ${(z * Inches).toFixed(0)} in. off, door ${(m.hatch[0] * Inches).toFixed(0)} in. open, at ${q.map((v) => v.toFixed(3))}`; }
              }
            }
          }
          p.children.forEach(visit);
        };
        // The slow door's own bracket is the closer's too.
        for (const p of scene.hatch[1]?.children || []) if (c.slow && Math.abs(p.local[13] - parts.slowUp) < 1e-6) own.add(p);
        visit(scene.root);
      };
      look();
      doors.open();
      for (let t = 0; t < 4; t += 0.5) { doors.advance(0.5); look(); }
    }
    check(least > 0.01, `${mm(least)}: ${where}`);
    return least === Infinity ? 'nothing else is as far out as it, so low' : `nearest, ${mm(least)}: ${where}`;
  });
}
