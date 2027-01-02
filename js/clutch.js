'use strict';

// GAL's LWZ-2 clutch with its zone lock, and the door operator's drive arms,
// which work the doors and turn the clutch's cam.
//
// From GAL's LWZ-2 instruction manual and MOVFR installation manual:
// how the parts work on each other, what each has done by every quarter inch
// of the car door's travel, the clearances, and the arms' lengths for 42 in.
// openings. The plate's and vanes' proportions are scaled from the
// manual's figures. Weights, springs' loads and the zone lock's small levers
// are this simulation's own.
//
// Lengths are meters, angles radians. Across is outward from the center line,
// up is from the top of the opening, and deep is from the front of the
// clutch's base toward the landing.
const { DriveArm, Clutch } = (() => {
const Inch = 0.0254, Degree = Math.PI / 180;

// A stop's push for a penetration and the speed it grows at, never pulling.
const stop = (depth, rate, stiffness, damping) => (depth > 0 ? Math.max(0, stiffness * depth + damping * rate) : 0);

// A drive arm: an aluminum arm on a pivot on the car's header, swung by the
// drive pulley's crank through the connecting link, its lower end working the
// door through the clutch link. So the clutch link's angle is settled by where
// the door is.
//
// Across is from where the door's leading edge stands shut: for a
// center-opening door's left panel, whose arm is the right one's mirrored, out
// to the left.
class DriveArm {
  static Kinds = {
    // Center opening: the panel with the clutch, and the other, whose link is
    // on the crank's far end (its hole 1/4 in. to the side) and works a plain
    // bracket on its door.
    clutch: { crank: 5.375, lower: 25.5, upper: 12, clutchLink: 6, pivot: [28.25, 8.625], pulley: [0, 19.2], hubAt: 9.375, crankShut: 15, way: 1 },
    driven: { crank: 5.0625, lower: 25.5, upper: 11.5, clutchLink: 6, pivot: [28.25, 8.625], pulley: [0, 19.2], hubAt: 9.375, crankShut: -17.83, way: -1 },
    // Side opening, one speed or two: the connecting link takes the arm below
    // its pivot, 20 in. down its 46.
    side: { crank: 9.4375, lower: 46, upper: -20, clutchLink: 10, pivot: [43.5, 23], pulley: [9.75, 17.4], hubAt: 8.875, crankShut: 173, way: 1, camSet: -1.4 },
  };
  static LinkShut = 20 * Degree;

  // One of those, or one made otherwise (master.js).
  constructor(kind = 'clutch') {
    const k = (this.made = DriveArm.Kinds[kind] || kind);
    this.kind = kind;
    for (const name of ['crank', 'lower', 'upper', 'clutchLink', 'hubAt']) this[name] = k[name] * Inch;
    this.pivot = k.pivot.map((v) => v * Inch);
    this.pulley = k.pulley.map((v) => v * Inch);
    this.crankShut = k.crankShut * Degree;
    this.way = k.way;
    // The clutch's hub hangs where the clutch link, the door shut, stands at
    // 20°. GAL's tables have it 15 in. down, or 19 for a side-opening door;
    // this comes to 15.2 and 18.9.
    const across = this.pivot[0] - this.hubAt - this.clutchLink * Math.cos(DriveArm.LinkShut);
    const fall = Math.sqrt(this.lower ** 2 - across ** 2);
    this.hubDown = fall + this.clutchLink * Math.sin(DriveArm.LinkShut) - this.pivot[1];
    // And the connecting link is as long as that asks of it: within 1/16 in.
    // of GAL's 29 3/8 in., or 34 3/8.
    const lean = Math.atan2(fall, across);
    this.link = Math.hypot(this.pivot[0] + this.upper * Math.cos(lean) - this.pulley[0] - this.crank * Math.cos(this.crankShut),
                           this.pivot[1] + this.upper * Math.sin(lean) - this.pulley[1] - this.crank * Math.sin(this.crankShut));
    // The clutch cam is set, on any arm, for the close vane to stand 1/8 in.
    // short of the rollers with the car door 5/8 in. from closed.
    this.camSet = (k.camSet || 0) * Degree;
    // How far round the crank would have the door all the way out.
    let lo = 1, hi = Math.PI;
    for (let k = 0; k < 60; ++k) {
      const mid = 0.5 * (lo + hi);
      if (this.turn(mid).doorRate > 0) lo = mid;
      else hi = mid;
    }
    this.most = lo;
    this.turn(0);
  }

  // How the arm leans with the crank so far round from shut, and how fast that
  // changes with it.
  leans(psi) {
    const { crank, upper, pivot, pulley, link } = this;
    const phi = this.crankShut + this.way * psi, cosPhi = Math.cos(phi), sinPhi = Math.sin(phi);
    const kx = pulley[0] + crank * cosPhi, ky = pulley[1] + crank * sinPhi;
    const dx = kx - pivot[0], dy = ky - pivot[1], d = Math.hypot(dx, dy);
    const lean = Math.atan2(dy, dx) - Math.acos((upper * upper + d * d - link * link) / (2 * upper * d));
    const c = Math.cos(lean), s = Math.sin(lean);
    const ex = pivot[0] + upper * c - kx, ey = pivot[1] + upper * s - ky;
    return [lean, (this.way * crank * (ey * cosPhi - ex * sinPhi)) / (upper * (ey * c - ex * s))];
  }

  // Where that puts the door and the clutch link, and how fast each moves with
  // the crank.
  turn(psi) {
    const { lower, clutchLink, pivot } = this, [lean, leanRate] = this.leans(psi), c = Math.cos(lean), s = Math.sin(lean);
    const rise = (pivot[1] - lower * s + this.hubDown) / clutchLink;
    this.angle = Math.asin(rise);
    const across = Math.cos(this.angle);
    this.angleRate = (-lower * c * leanRate) / (clutchLink * across);
    this.lean = lean < -Math.PI ? lean + 2 * Math.PI : lean;
    this.door = pivot[0] - lower * c - clutchLink * across - this.hubAt;
    this.doorRate = lower * s * leanRate + clutchLink * rise * this.angleRate;
    return this;
  }

  // How far round the crank has the door so far open.
  turned(open) {
    let lo = 0, hi = this.most;
    for (let k = 0; k < 80; ++k) {
      const mid = 0.5 * (lo + hi);
      if (this.turn(mid).door < open) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }
}

class Clutch {
  // ---- Its shape. ----

  // The base, 4.85 by 12 in., with the hub the clutch link and cam turn in,
  // and at its edge toward the center the pin both vanes hang on.
  static BaseIn = -3.9 * Inch;
  static BaseOut = 0.95 * Inch;
  static BaseHalf = 6 * Inch;
  static PinAt = -3.5 * Inch;
  static PinOut = 0.97 * Inch;
  // The sensing vane's face, on its rubber stops, and the close vane's, all
  // the way out; both reach 2 1/8 in. from the base.
  static SensingFace = -0.42 * Inch;
  static CloseFace = 2.23 * Inch;
  static Reach = 2.125 * Inch;
  static VaneHalf = 4.83 * Inch;
  static SensingHalf = 5.65 * Inch;

  // The rollers: 1/4 in. from the sensing vane, the doors shut, reaching 5/8
  // in. in past the vanes' edges, and 1/16 in. short of the close vane once
  // the movable one is over.
  static RollerRadius = 0.0159;
  static FrontGap = Inch / 4;
  static LockStroke = Inch / 4;
  static Engagement = 0.625 * Inch;
  static Play = Inch / 16;
  static RearSet = Clutch.FrontGap + Clutch.LockStroke - Clutch.Play;
  static RollerSpacing = Clutch.CloseFace - Clutch.SensingFace + Clutch.RearSet - Clutch.FrontGap - 2 * Clutch.RollerRadius;
  // How far off level the car may stand with both rollers still between the
  // vanes.
  static Zone = 4.75 * Inch;

  // The close vane swings on the pin. Its edge, all the way out, stands so
  // far across from the pin and out from it, and the rollers' faces so far
  // out from the pin.
  static EdgeAcross = Clutch.CloseFace - Clutch.PinAt;
  static EdgeOut = Clutch.Reach - Clutch.PinOut;
  static RollerFaceOut = Clutch.EdgeOut - Clutch.Engagement;
  // Behind the edge its outer side slopes back, so many across for one out.
  static VaneSlope = 1.15;

  // The clutch cam on the clutch roller, a 1 1/4 in. wheel on the close
  // vane's frame, behind the pin: the cam's outermost surface holds the vane
  // all the way back, and past its edge the vane swings out.
  static FollowerRadius = 0.625 * Inch;
  static FollowerBehind = 0.5 * Inch;
  static SwingBack = 0.1725;
  static CamRadius = -Clutch.PinAt - Clutch.FollowerRadius + Clutch.FollowerBehind * Math.sin(Clutch.SwingBack);
  static CamEdge = 1.65 * Degree;

  // The sensing vane hangs from the open vane on two links, so that it drops
  // and swings out together. Its upper pin works the retracting arm, which
  // works the locking rod through the sprung coupler.
  static HangLink = 1.5 * Inch;
  static HangUp = 15 * Degree;
  static HangDown = 26 * Degree;
  static ArmPin = 0.9 * Inch;
  static ArmLength = 1.9 * Inch;
  // The rod works the locking bracket, on its pivot at the hanger, whose tab
  // rides the roller on the locking cam. Shut, the tab's trailing edge is just
  // over the roller; past the roller there is a notch, 7/8 in. along, for the
  // tab to drop into.
  static RodArm = 1.4 * Inch;
  static TabArm = 2.9 * Inch;
  static BracketDown = 0.2;
  static LockRoller = 0.1875 * Inch;
  static TabTrail = 0.003;
  static TabLead = 0.0145;
  static TabLip = 65 * Degree;
  static TabLipRise = 0.0135;
  static CamRaise = 0.0015;
  static CatchTop = 0.004;
  static CatchAt = 0.875 * Inch;
  static CatchLength = 0.5 * Inch;

  // ---- What moves with what. ----

  // How far out from the pin the close vane's edge stands, so far swung back.
  static edgeOut(swing) { return Clutch.EdgeOut * Math.cos(swing) - Clutch.EdgeAcross * Math.sin(swing); }

  // How far back the cam holds the close vane, turned so far from where it
  // stands with the door shut; negative once it is clear of the roller.
  static camSwing(turned) {
    const { CamRadius, FollowerRadius, FollowerBehind, PinAt, CamEdge, SwingBack } = Clutch;
    const past = turned - CamEdge;
    if (past <= 0) return SwingBack;
    const aside = CamRadius * Math.sin(past);
    if (aside >= FollowerRadius) return -0.05;
    const held = CamRadius * Math.cos(past) + Math.sqrt(FollowerRadius ** 2 - aside ** 2) + PinAt;
    return Math.max(-0.05, held / FollowerBehind);
  }

  static hangOut(hang) { return Clutch.HangLink * (Math.sin(hang) - Math.sin(Clutch.HangUp)); }
  static hangDrop(hang) { return Clutch.HangLink * (Math.cos(Clutch.HangUp) - Math.cos(hang)); }
  static armTurn(hang) { return Math.atan(Clutch.hangDrop(hang) / (Clutch.ArmPin - Clutch.hangOut(hang))); }

  // How far the locking bracket's tab may drop, the car door so far open:
  // onto the locking cam's roller, then down by its own turned-up lip, then
  // onto the far side of the notch.
  static tabDrop(open) {
    const { LockRoller: R, TabLead, TabLip, TabLipRise, CamRaise, CatchTop, CatchAt, CatchLength, TabTrail } = Clutch;
    const slope = Math.tan(TabLip);
    if (open < CatchAt) {
      const past = open - TabLead;
      if (past <= 0) return -CamRaise;
      const drop = past < R * Math.sin(TabLip) ? R - Math.sqrt(R * R - past * past)
                                               : (past - R * Math.sin(TabLip)) * slope + R * (1 - Math.cos(TabLip));
      return drop < TabLipRise ? drop - CamRaise : 1;
    }
    const past = open - CatchAt - CatchLength - TabTrail - TabLead;
    return past <= 0 ? CatchTop : past * slope < TabLipRise ? CatchTop + past * slope : 1;
  }

  constructor(arm = new DriveArm()) { this.arm = arm; }

  // Shut, all settled.
  reset(settings) {
    this.swing = Clutch.SwingBack;
    this.hang = Clutch.HangUp;
    this.bracket = -Clutch.CamRaise / Clutch.TabArm;
    this.swingV = this.hangV = this.bracketV = 0;
    this.meshed = true;
    this.arm.turn(0);
    this.setTiming(settings);
    for (let k = 0; k < 4000; ++k) this.step(1e-4, 0, 0, 0, 0, 0, 0, true);
    this.swingV = this.hangV = this.bracketV = 0;
  }

  // The two adjustments: the clutch cam turned down from its mark, and the
  // locking cam moved along the track, outward.
  setTiming({ clutchCam = 0, lockingCam = 0 }) {
    this.camDown = clutchCam * Degree;
    this.camOut = lockingCam;
  }

  // How far the cam has turned from shut, less how far it was set down.
  get camTurned() { return DriveArm.LinkShut - this.arm.angle - this.arm.camSet - this.camDown; }
  // How far the close vane's edge stands back from all the way out.
  get drawnBack() { return Clutch.EdgeOut - Clutch.edgeOut(this.swing); }
  get sensingOut() { return Clutch.hangOut(this.hang); }
  get tab() { return Clutch.TabArm * Math.sin(this.bracket); }
  // The tab dropped into the notch, the zone lock holds the car door.
  get locked() { return this.lockSide && this.tab > Clutch.CatchTop + 0.001; }
  get atRest() { return Math.abs(this.swingV) < 1e-3 && Math.abs(this.hangV) < 1e-3 && Math.abs(this.bracketV) < 1e-3; }

  // Runs the clutch on, the doors where they are, and leaves its pushes on
  // them: on the car door, the hoistway door, the movable roller and, by the
  // cam, the crank. A hand may push the sensing vane back, as the rollers do.
  step(dt, car, carV, hatch, hatchV, lock, lockV, inZone, hand = false) {
    const C = Clutch;
    let onVane = 0, onHang = 0, onBracket = 0, grip = 0;
    this.onCar = this.onHatch = this.onLock = 0;

    // The sensing vane on its links.
    const sinHang = Math.sin(this.hang), cosHang = Math.cos(this.hang);
    const out = C.HangLink * (sinHang - Math.sin(C.HangUp)), outRate = C.HangLink * cosHang;
    const drop = C.HangLink * (Math.cos(C.HangUp) - cosHang), dropRate = C.HangLink * sinHang;
    onHang += SensingWeight * dropRate + (SensingSpring - SensingDamping * outRate * this.hangV) * outRate;
    onHang += stop(-out, -outRate * this.hangV, RubberStiffness, RubberDamping) * outRate;
    this.handForce = hand ? Math.max(0, HandPush + HandDamping * outRate * this.hangV) : 0;
    onHang -= this.handForce * outRate;
    this.onCar -= this.handForce;

    // The vanes on the rollers. A car brought level with its door open and
    // the hoistway door shut would bring the vanes down on the rollers, not
    // round them, so they mesh only once both have room.
    const swing = this.swing, sinSwing = Math.sin(swing), cosSwing = Math.cos(swing), tanSwing = sinSwing / cosSwing;
    const front = car + out - hatch - lock - C.FrontGap;
    const face = C.EdgeAcross / cosSwing + C.RollerFaceOut * tanSwing - C.EdgeAcross;
    const rear = hatch - car + C.RearSet - face;
    const edge = C.EdgeOut * cosSwing - C.EdgeAcross * sinSwing;
    if (!inZone) this.meshed = false;
    else if (!this.meshed) this.meshed = front < 0.001 && (rear < 0.001 || edge < C.RollerFaceOut);
    this.frontForce = this.rearForce = this.edgeForce = 0;
    if (this.meshed) {
      this.frontForce = stop(front, carV + outRate * this.hangV - hatchV - lockV, VaneStiffness, VaneDamping);
      onHang -= this.frontForce * outRate;
      this.onCar -= this.frontForce;
      this.onHatch += this.frontForce;
      this.onLock += this.frontForce;
      // The close vane reaches the far side of the stationary roller; or,
      // swinging out too soon, lands on the end of it, or of the movable one.
      const lap = edge - C.RollerFaceOut;
      if (lap > 0) {
        const faceRate = (C.RollerFaceOut + C.EdgeAcross * sinSwing) / (cosSwing * cosSwing);
        const edgeRate = C.EdgeOut * sinSwing + C.EdgeAcross * cosSwing;
        for (let k = 0; k < 2; ++k) {
          const over = k === 0 ? rear : rear + lock - C.RollerSpacing, overRate = hatchV - carV + (k === 0 ? 0 : lockV);
          if (over <= 0) continue;
          let along = 0;
          if (over < lap) {
            along = stop(over, overRate - faceRate * this.swingV, VaneStiffness, VaneDamping);
            onVane += along * faceRate;
            this.rearForce += along;
            grip += TireGrip * along * edgeRate;
          } else {
            const short = Math.max(0, over - 2 * C.RollerRadius) / C.VaneSlope;
            const slope = short > 0 ? 1 / C.VaneSlope : 0;
            const push = stop(lap - short, -edgeRate * this.swingV - slope * overRate, VaneStiffness, VaneDamping);
            onVane += push * edgeRate;
            along = -push * slope;
            this.edgeForce += push;
          }
          this.onHatch -= along;
          this.onCar += along;
          if (k === 1) this.onLock -= along;
        }
      }
    }

    // The close vane's spring swings it out to its stop, and the cam holds it
    // back; what that takes comes from the crank.
    onVane -= SwingPreload + SwingRate * swing + SwingDamping * this.swingV;
    onVane += stop(-swing, -this.swingV, SwingStiffness, SwingStopDamping);
    const turned = this.camTurned, step = 1e-5;
    const held = C.camSwing(turned), slope = held > -0.05 ? (C.camSwing(turned + step) - C.camSwing(turned - step)) / (2 * step) : 0;
    this.camTorque = stop(held - swing, -this.swingV, SwingStiffness, SwingStopDamping);
    onVane += this.camTorque;
    this.onCrank = this.camTorque * slope * this.arm.angleRate;

    // The retracting arm, the coupler and the locking rod. The arm pushes the
    // rod up solidly; the rod draws the arm up through the coupler's spring.
    const reach = C.ArmPin - out, tan = drop / reach;
    const armDrop = (C.ArmLength * tan) / Math.sqrt(1 + tan * tan);
    const armRate = (C.ArmLength * ((dropRate * reach + drop * outRate) / (reach * reach))) / (1 + tan * tan) ** 1.5;
    const sinBracket = Math.sin(this.bracket), cosBracket = Math.cos(this.bracket);
    const rodRate = C.RodArm * cosBracket;
    const slack = armDrop - C.RodArm * sinBracket, slackRate = armRate * this.hangV - rodRate * this.bracketV;
    this.coupler = slack > 0 ? Math.min(CouplerPreload, CouplerSolid * slack) + CouplerRate * slack + CouplerDamping * slackRate
                             : -stop(-slack, -slackRate, CouplerSolid, CouplerDamping);
    onHang -= this.coupler * armRate;
    onBracket += (this.coupler + RodWeight) * rodRate;

    // The locking bracket's tab on the locking cam, or against its notch.
    const open = car - this.camOut, tab = C.TabArm * sinBracket, tabRate = C.TabArm * cosBracket;
    const into = open - C.CatchAt, below = tab - C.CatchTop;
    this.lockSide = open > C.TabLead && into < C.CatchLength / 2;
    this.lockForce = this.tabForce = 0;
    if (into > 0 && into < below) {
      this.lockForce = stop(into, carV, LockStiffness, LockDamping);
      this.onCar -= this.lockForce;
    } else {
      const room = C.tabDrop(open), fall = room < 1 ? (C.tabDrop(open + step) - C.tabDrop(open - step)) / (2 * step) : 0;
      const along = Math.abs(fall) < 10 ? fall : 0;
      this.tabForce = stop(tab - room, tabRate * this.bracketV - along * carV, TabStiffness, TabDamping);
      onBracket -= this.tabForce * tabRate;
      this.onCar += this.tabForce * along;
    }
    onBracket -= BracketDamping * this.bracketV;
    onBracket -= stop(this.bracket - C.BracketDown, this.bracketV, BracketStiffness, BracketStopDamping);

    // The tire grips the vane's face, so a hoistway door leaning on the close
    // vane cannot push it back out of the way.
    this.swingV += (onVane / SwingInertia) * dt;
    const loss = (grip / SwingInertia) * dt;
    this.swingV = Math.abs(this.swingV) <= loss ? 0 : this.swingV - Math.sign(this.swingV) * loss;
    this.hangV += (onHang / HangInertia) * dt;
    this.bracketV += (onBracket / BracketInertia) * dt;
    this.swing += this.swingV * dt;
    this.hang += this.hangV * dt;
    this.bracket += this.bracketV * dt;
  }
}

// ---- Its weights and springs. ----

const VaneStiffness = 2e5, VaneDamping = 100;  // the vanes on the rollers' tires
const TireGrip = 0.5;
// The close vane's frame about the pin, and its cone spring (1 1/4 in. long,
// of 0.063 in. wire, some 21 lb/in.) at 3 in. from it.
const SwingInertia = 0.004, SwingPreload = 3.0, SwingRate = 21, SwingDamping = 0.06;
const SwingStiffness = 4400, SwingStopDamping = 2.5;
// The sensing vane, a flat steel bar, and the little spring that throws it.
const SensingWeight = 2.4, SensingSpring = 4, SensingDamping = 3;
const RubberStiffness = 4e5, RubberDamping = 120;
const HandPush = 50, HandDamping = 60;
const HangInertia = 0.28 * Clutch.HangLink ** 2;
const CouplerPreload = 12, CouplerRate = 2500, CouplerSolid = 2e5, CouplerDamping = 20;
const RodWeight = 3.6, BracketDamping = 0.004;
const BracketInertia = 7e-4;
const BracketStiffness = 300, BracketStopDamping = 0.2;
const TabStiffness = 5e4, TabDamping = 40;
const LockStiffness = 1.2e6, LockDamping = 4000;

return { DriveArm, Clutch };
})();
