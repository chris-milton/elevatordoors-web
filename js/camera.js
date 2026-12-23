'use strict';

// Where the entrance is seen from: turned round a point, nearer or farther.
// It eases to where it was sent, unless the reader's system asks for no
// motion.
class Camera {
  static Nearest = 0.12;
  // The ways to look at it, as turns about the upright and up from level.
  static Sides = { car: [0.5, 0.13], front: [0, 0], landing: [Math.PI + 0.42, 0.1], edge: [Math.PI / 2, 0.02], above: [0.35, 1.05] };

  constructor() {
    this.aspect = 1;
    this.covered = 0;  // of its height
    // The middle of the entrance, and how far it goes from there.
    this.frame = { middle: [0, 1.42], wide: 1.62, high: 1.88 };
    this.now = { target: [0, 1.52, 0.05], turn: 0.5, rise: 0.13, distance: 7 };
    this.goal = this.copy(this.now);
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.whole(true);
  }

  copy(v) { return { ...v, target: [...v.target] }; }
  get distance() { return this.now.distance; }
  get target() { return this.now.target; }
  get eye() {
    const { target, turn, rise, distance } = this.now;
    const c = Math.cos(rise);
    return [target[0] + distance * c * Math.sin(turn), target[1] + distance * Math.sin(rise), target[2] + distance * c * Math.cos(turn)];
  }

  // Far enough back to see all of it, in a view this shape, below what
  // covers the top of it.
  get home() {
    const t = Math.tan(Renderer.FieldOfView / 2);
    const { middle, wide, high } = this.frame, distance = Math.max(high / (t * (1 - this.covered)), wide / (t * this.aspect));
    return { target: [middle[0], middle[1] + this.covered * distance * t, 0.05], distance };
  }
  get zoomed() { return this.goal.distance < 0.97 * this.home.distance; }

  // The view's shape, or what is to be seen in it, is not what it was.
  resize(aspect, covered = 0, frame = this.frame) {
    const zoomed = this.zoomed;
    this.aspect = aspect;
    this.covered = covered;
    this.frame = frame;
    if (!zoomed) {
      Object.assign(this.goal, this.home);
      this.now = this.copy({ ...this.now, ...this.home });
    }
  }

  // The whole entrance again.
  whole(at_once = false) {
    Object.assign(this.goal, this.home);
    if (at_once) this.now = this.copy(this.goal);
  }
  side(name) {
    const [turn, rise] = Camera.Sides[name];
    // Round the shorter way.
    this.goal.turn = turn + 2 * Math.PI * Math.round((this.goal.turn - turn) / (2 * Math.PI));
    this.goal.rise = rise;
  }
  look(target, distance, turn = this.goal.turn, rise = this.goal.rise) {
    this.goal = { target: [...target], distance, turn, rise };
    this.now = this.copy(this.goal);
  }

  orbit(dx, dy) {
    for (const v of [this.goal, this.now]) {
      v.turn -= dx;
      v.rise = Math.min(1.5, Math.max(-0.6, v.rise + dy));
    }
  }

  // Slid across the view by so many meters there.
  pan(dx, dy) {
    const { turn, rise } = this.now;
    const right = [Math.cos(turn), 0, -Math.sin(turn)];
    const up = [-Math.sin(rise) * Math.sin(turn), Math.cos(rise), -Math.sin(rise) * Math.cos(turn)];
    const { middle, wide } = this.frame, limits = [[middle[0] - wide, middle[0] + wide], [-0.3, 3.1], [-1.2, 1.5]];
    for (const v of [this.goal, this.now])
      v.target = v.target.map((t, i) => Math.min(limits[i][1], Math.max(limits[i][0], t - right[i] * dx - up[i] * dy)));
  }

  // Nearer to a point, which stays where it is in the view, or farther,
  // drawing back toward the whole entrance.
  zoom(factor, point) {
    const g = this.goal, home = this.home;
    const distance = Math.min(home.distance * 1.35, Math.max(Camera.Nearest, g.distance * factor));
    const k = distance / g.distance;
    if (k < 1 && point) {
      g.target = g.target.map((t, i) => point[i] + (t - point[i]) * k);
    } else if (k > 1) {
      const back = g.distance < home.distance ? Math.min(1, (distance - g.distance) / (home.distance - g.distance)) : 1;
      g.target = g.target.map((t, i) => t + (home.target[i] - t) * back);
    }
    g.distance = distance;
  }

  // On toward where it was sent; whether it is still on its way.
  ease(seconds) {
    const n = this.now, g = this.goal;
    const s = this.still.matches ? 1 : 1 - Math.exp(-seconds * 13);
    const on = (a, b) => a + (b - a) * s;
    n.target = n.target.map((t, i) => on(t, g.target[i]));
    for (const k of ['turn', 'rise', 'distance']) n[k] = on(n[k], g[k]);
    const left = Math.abs(n.turn - g.turn) + Math.abs(n.rise - g.rise)
                 + (Math.abs(n.distance - g.distance) + Math.hypot(...n.target.map((t, i) => t - g.target[i]))) / g.distance;
    if (left < 1e-3) {
      this.now = this.copy(g);
      return false;
    }
    return true;
  }
}
