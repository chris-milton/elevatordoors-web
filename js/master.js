'use strict';

// The drive arms of Westinghouse's “Master Type” door operator, as it was in 1956: a motor
// and a worm gear on the car's header, and on the gear's shaft one crank, which swings one
// drive arm by a link. On center-opening doors that arm has the other one with it: a long
// bar goes across the doorway from over the first one's pivot to under the other's, and so
// that one swings the other way.
//
// It is after the picture of one in Westinghouse's buyer's guide of 1956, which gives no
// measures and shows none for side-opening doors. So the arms are hung on the door just as
// GAL's are (clutch.js), for the same clutches, blocks and vanes to fit, and the crank, the
// link and the bar's pins are set here for the door to go as far for each turn of the crank
// as the MOVFR has it. On a side-opening door the link takes the arm below its pivot, as
// the MOVFR's does. The bar isn't quite true: between the ends the other panel is up to
// 7/8 in. behind.
//
// Lengths are meters, angles radians, and across and up as in clutch.js.
const Master = (() => {
  const Inch = 0.0254, { clutch, side } = DriveArm.Kinds;

  // In inches and degrees, as the others.
  const Near = { ...clutch, crank: 5.375, upper: 12, pulley: [13, 19.5], crankShut: 11.5 };
  const Side = { ...side, crank: 5.75, upper: -12, pulley: [12, 18.2], crankShut: 179 };

  // The arm across the doorway, which has the bar and no crank. Its across is out to the
  // left.
  class FarArm extends DriveArm {
    // Where the bar is pinned: so far over the first one's pivot, and under this one's.
    static Pins = [5, 4.845].map((v) => v * Inch);

    constructor(near) { super({ ...Near, near }); }

    // The bar's two ends, with the arms leaning so.
    ends(near, far) {
      const [px, py] = this.pivot, [a, b] = FarArm.Pins;
      return [[-px - a * Math.cos(near), py + a * Math.sin(near)], [px - b * Math.cos(far), py - b * Math.sin(far)]];
    }
    // As long as the two arms ask of it, standing alike with the door shut.
    get bar() {
      if (!this.long) {
        const shut = this.made.near.turn(0).lean, [p, q] = this.ends(shut, shut);
        this.long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      return this.long;
    }
    leans(psi) {
      const [near, rate] = this.made.near.leans(psi), [a, b] = FarArm.Pins, [px, py] = this.pivot, [[qx, qy]] = this.ends(near, 0);
      const dx = px - qx, dy = py - qy, d = Math.hypot(dx, dy);
      const lean = Math.atan2(dy, dx) + Math.acos((b * b + d * d - this.bar * this.bar) / (2 * b * d));
      const ex = px - b * Math.cos(lean) - qx, ey = py - b * Math.sin(lean) - qy;
      return [lean, (rate * a * (ex * Math.sin(near) + ey * Math.cos(near))) / (b * (ex * Math.sin(lean) - ey * Math.cos(lean)))];
    }
  }

  // Its arms for a kind of entrance, the one with the crank first.
  const arms = (entrance) => {
    if (entrance.side) return [new DriveArm(Side)];
    const near = new DriveArm(Near);
    return [near, new FarArm(near)];
  };
  return { arms, FarArm };
})();
