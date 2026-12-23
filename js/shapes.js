'use strict';

// The solids the drawing is made of, built from their dimensions: beveled
// boxes, turned parts, plates cut to an outline with holes, tubes and coils.
// All in meters: x outward to the right seen from the car, y up, z from the
// landing toward the car.
const Shapes = (() => {
  const { cos, sin, PI, hypot, atan2, max, min, abs } = Math;

  // Triangles with a normal at each corner, and the edges worth drawing when
  // the shape is shown in phantom.
  class Shape {
    constructor() {
      this.points = [];
      this.normals = [];
      this.faces = [];
      this.lines = [];
    }

    get count() { return this.points.length / 3; }

    vertex(x, y, z, nx, ny, nz) {
      const n = hypot(nx, ny, nz) || 1;
      this.points.push(x, y, z);
      this.normals.push(nx / n, ny / n, nz / n);
      return this.count - 1;
    }

    // Wound to face the way its corners' normals do.
    tri(a, b, c) {
      const p = this.points, n = this.normals;
      const ux = p[3 * b] - p[3 * a], uy = p[3 * b + 1] - p[3 * a + 1], uz = p[3 * b + 2] - p[3 * a + 2];
      const vx = p[3 * c] - p[3 * a], vy = p[3 * c + 1] - p[3 * a + 1], vz = p[3 * c + 2] - p[3 * a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const facing = x * (n[3 * a] + n[3 * b] + n[3 * c]) + y * (n[3 * a + 1] + n[3 * b + 1] + n[3 * c + 1])
                     + z * (n[3 * a + 2] + n[3 * b + 2] + n[3 * c + 2]);
      if (facing >= 0) this.faces.push(a, b, c);
      else this.faces.push(a, c, b);
    }
    quad(a, b, c, d) {
      this.tri(a, b, c);
      this.tri(a, c, d);
    }

    add(...others) {
      for (const other of others) {
        const base = this.count;
        for (const v of other.points) this.points.push(v);
        for (const v of other.normals) this.normals.push(v);
        for (const i of other.faces) this.faces.push(base + i);
        for (const v of other.lines) this.lines.push(v);
      }
      return this;
    }

    // Every point (and, turned alone, every normal) through a function.
    map(place, turn = (v) => v) {
      const through = (list, f) => {
        for (let i = 0; i < list.length; i += 3) [list[i], list[i + 1], list[i + 2]] = f([list[i], list[i + 1], list[i + 2]]);
      };
      through(this.points, place);
      through(this.lines, place);
      through(this.normals, turn);
      return this;
    }
    move(x, y, z = 0) { return this.map(([a, b, c]) => [a + x, b + y, c + z]); }
    turnZ(t) { const f = ([x, y, z]) => [x * cos(t) - y * sin(t), x * sin(t) + y * cos(t), z]; return this.map(f, f); }
    // From along z to along x, and to along y.
    alongX() { const f = ([x, y, z]) => [z, x, y]; return this.map(f, f); }
    alongY() { const f = ([x, y, z]) => [y, z, x]; return this.map(f, f); }
  }

  // A box, its edges eased so they catch the light.
  function box(x0, y0, z0, x1, y1, z1, bevel = 0.0008) {
    const s = new Shape();
    const lo = [min(x0, x1), min(y0, y1), min(z0, z1)], hi = [max(x0, x1), max(y0, y1), max(z0, z1)];
    const b = min(bevel, 0.3 * min(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
    // Each corner has three vertices, one for each face it is on.
    const at = (c, axis) => 3 * c + axis;
    for (let c = 0; c < 8; ++c) {
      const up = [c & 1, (c >> 1) & 1, (c >> 2) & 1];
      for (let axis = 0; axis < 3; ++axis) {
        const p = up.map((u, k) => (u ? hi[k] - (k === axis ? 0 : b) : lo[k] + (k === axis ? 0 : b)));
        const n = [0, 0, 0];
        n[axis] = up[axis] ? 1 : -1;
        s.vertex(...p, ...n);
      }
      s.tri(at(c, 0), at(c, 1), at(c, 2));
    }
    for (let axis = 0; axis < 3; ++axis) {
      const a = 1 << axis, u = 1 << ((axis + 1) % 3), v = 1 << ((axis + 2) % 3);
      for (const c of [0, a]) s.quad(at(c, axis), at(c | u, axis), at(c | u | v, axis), at(c | v, axis));
      // The four edges along this axis, each between its other two faces.
      for (const c of [0, u, v, u | v]) {
        const f = (axis + 1) % 3, g = (axis + 2) % 3;
        s.quad(at(c, f), at(c | a, f), at(c | a, g), at(c, g));
        const p = [c, c | a].map((k) => [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]);
        s.lines.push(...p[0], ...p[1]);
      }
    }
    return s;
  }

  // Turned about the z axis from a profile of [radius, z], running the way
  // that keeps the metal on its left hand (up z along the outside).
  function lathe(profile, segments = 32, crease = 0.7) {
    const s = new Shape();
    const runs = [];
    for (let j = 0; j + 1 < profile.length; ++j) {
      const dr = profile[j + 1][0] - profile[j][0], dz = profile[j + 1][1] - profile[j][1];
      const length = hypot(dr, dz);
      if (length > 0) runs.push({ from: profile[j], to: profile[j + 1], n: [dz / length, -dr / length] });
    }
    const blend = (a, b) => (b && a.n[0] * b.n[0] + a.n[1] * b.n[1] > cos(crease) ? [a.n[0] + b.n[0], a.n[1] + b.n[1]] : a.n);
    runs.forEach((run, j) => {
      const rings = [[run.from, blend(run, runs[j - 1])], [run.to, blend(run, runs[j + 1])]].map(([[r, z], n]) => {
        const ring = [];
        for (let k = 0; k <= segments; ++k) {
          const c = cos((2 * PI * k) / segments), d = sin((2 * PI * k) / segments);
          ring.push(s.vertex(r * c, r * d, z, n[0] * c, n[0] * d, n[1]));
        }
        return ring;
      });
      for (let k = 0; k < segments; ++k) s.quad(rings[0][k], rings[0][k + 1], rings[1][k + 1], rings[1][k]);
    });
    return s;
  }

  // A disc or pin along z, its rims eased; with a bore, a ring.
  function disc(r, z0, z1, { bore = 0, bevel = 0.0006, segments = 36 } = {}) {
    const b = min(bevel, 0.3 * (z1 - z0), 0.3 * (r - bore));
    const profile = [[bore, z0], [r - b, z0], [r, z0 + b], [r, z1 - b], [r - b, z1], [bore, z1]];
    if (bore > 0) profile.push([bore, z0]);
    return lathe(profile, segments);
  }
  const discAt = (x, y, r, z0, z1, options) => disc(r, z0, z1, options).move(x, y);

  // Outlines, counterclockwise.
  const circle = (x, y, r, n = 28, from = 0) =>
    Array.from({ length: n }, (_, k) => [x + r * cos(from + (2 * PI * k) / n), y + r * sin(from + (2 * PI * k) / n)]);
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  function roundRect(x0, y0, x1, y1, r, n = 5) {
    const out = [];
    [[x1 - r, y0 + r, -PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, PI / 2], [x0 + r, y0 + r, PI]].forEach(([x, y, a]) => {
      for (let k = 0; k <= n; ++k) out.push([x + r * cos(a + (PI / 2) * (k / n)), y + r * sin(a + (PI / 2) * (k / n))]);
    });
    return out;
  }
  const curve = (a, c, b, n = 12) =>
    Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n;
      return [0, 1].map((i) => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
    });

  // The tight outline round a set of circles [x, y, r]: a lever, a strap, a
  // belt.
  function hull(circles, n = 32) {
    const points = circles.flatMap(([x, y, r]) => circle(x, y, r, n)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const [a, b] = out.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-12) break;
          out.pop();
        }
        out.push(p);
      }
      out.pop();
      return out;
    };
    return [...half(points), ...half(points.reverse())];
  }

  const area = (o) => o.reduce((sum, p, i) => { const q = o[(i + 1) % o.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  // Cuts an outline with holes into triangles: each hole is joined to the
  // outline by a cut, then ears are clipped off until nothing is left.
  // Returns indices into the outline followed by the holes.
  function triangulate(outline, holes = []) {
    const points = [outline, ...holes].flat();
    let loop = outline.map((_, i) => i);
    let start = outline.length;
    const edges = [];
    let base = 0;
    for (const o of [outline, ...holes]) {
      o.forEach((_, i) => edges.push([base + i, base + ((i + 1) % o.length)]));
      base += o.length;
    }
    const crosses = (a, b, c, d) => {
      const p = points;
      return cross(p[a], p[b], p[c]) * cross(p[a], p[b], p[d]) < 0 && cross(p[c], p[d], p[a]) * cross(p[c], p[d], p[b]) < 0;
    };
    const order = holes.map((h) => { const from = start; start += h.length; return h.map((_, i) => from + i); });
    order.sort((a, b) => max(...b.map((i) => points[i][0])) - max(...a.map((i) => points[i][0])));
    for (const hole of order) {
      const pairs = [];
      loop.forEach((i, at) => hole.forEach((j, to) =>
        pairs.push([hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]), at, to])));
      pairs.sort((a, b) => a[0] - b[0]);
      const pair = pairs.find(([, at, to]) => !edges.some(([c, d]) => crosses(loop[at], hole[to], c, d)));
      if (!pair) throw new Error('a hole could not be joined to its outline');
      const [, at, to] = pair;
      edges.push([loop[at], hole[to]]);
      loop = [...loop.slice(0, at + 1), ...hole.slice(to), ...hole.slice(0, to + 1), ...loop.slice(at)];
    }
    const out = [];
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    while (loop.length > 3) {
      let clipped = false;
      for (let i = 0; i < loop.length; ++i) {
        const ia = loop[(i + loop.length - 1) % loop.length], ib = loop[i], ic = loop[(i + 1) % loop.length];
        const a = points[ia], b = points[ib], c = points[ic];
        if (cross(a, b, c) <= 1e-16) continue;
        const holds = loop.some((k) => {
          const p = points[k];
          if (same(p, a) || same(p, b) || same(p, c)) return false;
          return cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
        });
        if (holds) continue;
        out.push(ia, ib, ic);
        loop.splice(i, 1);
        clipped = true;
        break;
      }
      if (!clipped) {
        // Only slivers with no area are left: drop one.
        const i = loop.findIndex((_, k) => abs(cross(points[loop[(k + loop.length - 1) % loop.length]], points[loop[k]],
                                                    points[loop[(k + 1) % loop.length]])) <= 1e-13);
        if (i < 0) throw new Error('an outline crosses itself');
        loop.splice(i, 1);
      }
    }
    out.push(...loop);
    return out;
  }

  // A plate cut to an outline, with holes, from z0 to z1, its edges eased.
  function plate(outline, z0, z1, { holes = [], bevel = 0.0005, crease = 0.6 } = {}) {
    const s = new Shape();
    const tidy = (o, way) => {
      const kept = o.filter((p, i) => { const q = o[(i + 1) % o.length]; return hypot(p[0] - q[0], p[1] - q[1]) > 1e-7; });
      return area(kept) * way > 0 ? kept : kept.reverse();
    };
    const loops = [tidy(outline, 1), ...holes.map((h) => tidy(h, -1))];
    const b = min(bevel, 0.3 * (z1 - z0));
    const inset = loops.map((o) => {
      const n = o.length;
      const out = o.map((p, i) => {
        const q = o[(i + 1) % n], length = hypot(q[0] - p[0], q[1] - p[1]);
        return [(q[1] - p[1]) / length, -(q[0] - p[0]) / length];
      });
      o.forEach((p, i) => {
        const j = (i + 1) % n, before = out[(i + n - 1) % n], here = out[i], after = out[j];
        const smooth = (a, c) => (a[0] * c[0] + a[1] * c[1] > cos(crease) ? [a[0] + c[0], a[1] + c[1]] : here);
        const na = smooth(before, here), nb = smooth(here, after);
        const q = o[j];
        const a0 = s.vertex(p[0], p[1], z0 + b, na[0], na[1], 0), b0 = s.vertex(q[0], q[1], z0 + b, nb[0], nb[1], 0);
        const a1 = s.vertex(p[0], p[1], z1 - b, na[0], na[1], 0), b1 = s.vertex(q[0], q[1], z1 - b, nb[0], nb[1], 0);
        s.quad(a0, b0, b1, a1);
        o[i].edge = [a0, a1];
        o[i].next = [b0, b1];
      });
      return o.map((p, i) => {
        const u = out[(i + n - 1) % n], v = out[i], k = b / max(0.35, 1 + u[0] * v[0] + u[1] * v[1]);
        return [p[0] - k * (u[0] + v[0]), p[1] - k * (u[1] + v[1])];
      });
    });
    const cut = triangulate(inset[0], inset.slice(1));
    const flat = inset.flat();
    [[z0, -1, 0], [z1, 1, 1]].forEach(([z, n, side]) => {
      const base = s.count;
      for (const p of flat) s.vertex(p[0], p[1], z, 0, 0, n);
      for (let i = 0; i < cut.length; i += 3) s.tri(base + cut[i], base + cut[i + 1], base + cut[i + 2]);
      // The eased edge, from the plate's side to its face.
      let from = base;
      for (const o of loops) {
        o.forEach((p, i) => s.quad(p.edge[side], p.next[side], from + ((i + 1) % o.length), from + i));
        from += o.length;
      }
    });
    return s;
  }

  // A tube along a path of points.
  function tube(path, r, segments = 10) {
    const s = new Shape();
    const minus = (a, b) => a.map((v, i) => v - b[i]);
    const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
    const times = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let side = null;
    let last = null;
    path.forEach((p, i) => {
      const along = unit(minus(path[min(i + 1, path.length - 1)], path[max(i - 1, 0)]));
      if (!side) side = unit(times(along, abs(along[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
      const up = unit(times(side, along));
      side = unit(times(along, up));
      const ring = [];
      for (let k = 0; k <= segments; ++k) {
        const c = cos((2 * PI * k) / segments), d = sin((2 * PI * k) / segments);
        const n = side.map((v, j) => v * c + up[j] * d);
        ring.push(s.vertex(p[0] + r * n[0], p[1] + r * n[1], p[2] + r * n[2], ...n));
      }
      if (last) for (let k = 0; k < segments; ++k) s.quad(last[k], last[k + 1], ring[k + 1], ring[k]);
      last = ring;
      if (i > 0 && i < path.length - 1) return;
      // Its ends are closed.
      const out = along.map((v) => (i ? v : -v)), middle = s.vertex(...p, ...out);
      const cap = ring.map((j) => s.vertex(...s.points.slice(3 * j, 3 * j + 3), ...out));
      for (let k = 0; k < segments; ++k) s.tri(middle, cap[k], cap[k + 1]);
    });
    return s;
  }

  // A coil of so many turns along z, from 0 to its length.
  function coil(radius, wire, length, turns, steps = 18) {
    const path = [];
    for (let k = 0; k <= turns * steps; ++k) {
      const a = (2 * PI * k) / steps;
      path.push([radius * cos(a), radius * sin(a), (length * k) / (turns * steps)]);
    }
    return tube(path, wire, 7);
  }

  // A hex bolt's head on its washer, facing the car.
  function bolt(x, y, z, r = 0.005) {
    return new Shape().add(discAt(x, y, 1.45 * r, z, z + 0.25 * r, { segments: 20 }),
                           plate(circle(x, y, r, 6, 0.3), z + 0.25 * r, z + 1.05 * r, { crease: 0.1, bevel: 0.1 * r }));
  }

  return { Shape, box, lathe, disc, discAt, circle, rect, roundRect, curve, hull, area, triangulate, plate, tube, coil, bolt };
})();
