'use strict';

// A freight elevator's entrance: a vertical bi-parting door at the landing and
// a mesh gate on the car, each run by power.
//
// The landing door is two sections as heavy as each other. The upper goes up
// and the lower goes down, hung from one another by a roller chain on either
// side, up from the upper one's corner, over the sheave of the operator on the
// rail, and down to the bar across the lower one. So they balance, and the
// sheaves, turned by their motors, open and shut them. The lower one's top edge
// is the trucking sill, which comes down level with the floor and bridges the
// gap to the car.
//
// The gate slides up, hung over its own operator's sheave from a counterweight.
// The interlock is on the landing door's rail: a long arm with a ratchet, which
// stands under a hook on the lower section. The retiring cam on the car pushes
// its roller in, and so unlocks the door where the car is. The cam falls out by
// its own weight, and its motor lifts it away for the car to run.
//
// In meters, kilograms, newtons and seconds. Everything that moves is measured
// from where it stands with the doors shut and locked.
const Freight = (() => {
  const In = 0.0254, G = 9.81;
  const { min, max, abs, sign } = Math;
  const clamp = (v, lo, hi) => min(max(v, lo), hi);

  // The opening, 8 ft by 8 ft, and the sections, which go 2 in. past it above
  // and below.
  const Opening = 96 * In, Height = 96 * In, Lap = 2 * In, Travel = Height / 2;
  // The gate, 6 ft high, which goes up till the whole opening is clear.
  const GateHeight = 72 * In, GateTravel = Height + 1.5 * In;

  // Rubbing, the same at any speed but none at rest.
  const rub = (force, v) => force * clamp(v / 0.004, -1, 1);
  // What a motor pulls at its chain: as hard as it falls short of the speed it
  // is fed for, up to a limit.
  const pull = ({ on, speed, limit }, slope, v) => (on ? clamp(slope * (speed - v), -limit, limit) : 0);
  // What a chain pulls with. It never pushes.
  const taut = (weight, k, c, stretch, rate) => max(0, weight + k * stretch + (stretch > -weight / k ? c * rate : 0));
  // A pull or a push by hand, which gives out as what it moves gets going.
  const byHand = (on, force, v, most) => (on ? force * clamp(1 - v / most, 0, 1) : 0);
  // Something struck: nothing until it is touched, and then no pull back.
  const struck = (k, c, depth, rate) => (depth > 0 ? max(0, k * depth + c * rate) : 0);

  // One landing's door with its interlock.
  class BiParting {
    static Section = 150;     // what each section weighs
    static Turning = 140;     // the motors and sheaves, as weight on the chain
    static Rated = 2200;      // both motors' pull on the chain
    static Chain = [2.4e6, 9e3];
    static Slope = 9000;
    static Friction = 45;     // of each section's shoes on the rails
    // The rubber along the upper one's edge, and how deep it is pressed with the
    // door just shut.
    static Astragal = [9e4, 2600, 0.003];
    // The spring latches at the corners, which hold the sections together and
    // keep them from bouncing.
    static Latch = { force: 150, reach: 0.25 * In };

    // The interlock, in travel of its arm's roller: 7/8 in. in all. Its contact
    // parts at 3/8 in., and the ratchet is clear of the hook, whose teeth are
    // nearer the arm's pivot, a little later.
    static Throw = 0.875 * In;
    static ContactAt = 0.375 * In;
    static Depth = 0.66 * In;
    // How far below the hook the ratchet's teeth are, with the door shut.
    static Teeth = [0, 1, 2, 3].map((k) => (0.3125 + 0.6875 * k) * In);
    static Arm = { mass: 1.6, spring: [26, 420], damping: 34 };
    // The door counts as closed with its sections 3/4 in. apart or less.
    static ClosedAt = 0.375 * In;

    constructor() {
      this.settings = { weight: 1, balance: 0, friction: 1, sticky: false, bent: false };
      this.reset();
    }
    reset() {
      // How far the upper one is up, the lower one down, and the chain round the
      // sheaves, and how fast.
      this.up = this.down = this.chain = 0;
      this.upV = this.downV = this.chainV = 0;
      // The interlock's arm, at its roller, and the tooth that has the hook.
      this.arm = this.armV = 0;
      this.caught = -1;
      this.motor = this.strain = this.striking = 0;
    }

    get section() { return BiParting.Section * this.settings.weight; }
    // The encoder's share of the way open.
    get share() { return this.chain / Travel; }
    get apart() { return this.up + this.down; }
    // The two contacts: the sections together, and the arm home.
    get closed() { return this.down <= BiParting.ClosedAt && this.up <= BiParting.ClosedAt + 0.003; }
    get locked() { return this.arm < BiParting.ContactAt; }
    // Whether the ratchet stands under the hook.
    get engaged() { return BiParting.Depth - this.arm > 0.0006; }

    // How far the hook, going by, holds the ratchet's teeth back.
    get ridden() {
      const { Teeth, Depth } = BiParting, y = this.down, pitch = Teeth[1] - Teeth[0];
      const k = Teeth.findLastIndex((t) => y > t);
      if (k < 0 || this.caught === k) return 0;
      return Depth * max(0, 1 - (y - Teeth[k]) / pitch);
    }

    // On by a moment: what the drive feeds the motors, where the retiring cam
    // has the roller (nothing if it is out of reach), and hands on it: pulling
    // the sections apart, or together by their straps, and on the unlocking
    // chain. Under is how far up
    // something standing in the doorway holds the upper section, and over how
    // far down it holds the lower one.
    step(dt, drive, cam, { pry = false, shut = false, key = false, under = -1, over = Infinity } = {}) {
      const B = BiParting, { settings: s } = this, [k, c] = B.Chain;
      const M = this.section, lower = M + s.balance, W = M * G;
      const friction = B.Friction * s.friction;

      const inner = taut(W, k, c, this.chain - this.up, this.chainV - this.upV);
      const outer = taut(W, k, c, this.down - this.chain, this.downV - this.chainV);
      const motor = pull(drive, B.Slope, this.chainV);

      // Where they meet, and the latches there.
      const [ak, ac, deep] = B.Astragal, { force, reach } = B.Latch;
      const gap = this.up + this.down, pressed = struck(ak, ac, deep - gap, -(this.upV + this.downV));
      const held = gap > 0 && gap < reach && !drive.opening ? force : 0;
      // The lower one on the sill stops; the upper one's bumpers.
      const stop = struck(1.1e6, 2.2e4, this.down - Travel, this.downV);
      const bumper = struck(3e5, 9e3, this.up - Travel - 0.02, this.upV);
      // Rails bent in, where both sections come halfway.
      const bind = (x) => (s.bent && abs(x - 0.55 * Travel) < 0.05 ? 2600 : 0);
      // The hook on the ratchet.
      const { Teeth } = B;
      if (this.caught >= 0 && (this.down < Teeth[this.caught] - 0.0004 || !this.engaged)) this.caught = -1;
      const catching = this.caught >= 0 ? struck(3e6, 2.5e4, this.down - Teeth[this.caught], this.downV) : 0;
      const hand = byHand(pry, 560, (this.upV + this.downV) / 2, 0.45) - byHand(shut, 560, -(this.upV + this.downV) / 2, 0.45);
      const lifted = struck(6e4, 900, under - this.up, -this.upV), loaded = min(4000, struck(6e4, 900, over < Infinity ? over - this.down : -1, -this.downV));

      const upA = (inner - M * G + pressed - held + hand - bumper + lifted - rub(friction + bind(this.up), this.upV)) / M;
      const downA = (lower * G - outer + pressed - held + hand - stop - catching + loaded - rub(friction + bind(this.down), this.downV)) / lower;
      const chainA = (motor + outer - inner - rub(50, this.chainV) - 40 * this.chainV) / B.Turning;
      const before = this.down;
      this.upV += upA * dt;
      this.downV += downA * dt;
      this.chainV += chainA * dt;
      this.up += this.upV * dt;
      this.down += this.downV * dt;
      this.chain += this.chainV * dt;
      if (this.engaged && this.caught < 0) this.caught = Teeth.findIndex((t) => before <= t && this.down > t);

      // The arm: home by its spring, in by the cam or the unlocking chain, and
      // back while a tooth rides over the hook.
      const arm = B.Arm, home = arm.spring[0] + arm.spring[1] * this.arm;
      const out = struck(2.5e4, 60, max(cam, key ? B.Throw : 0) - this.arm, -this.armV) + struck(2.5e4, 60, this.ridden - this.arm, -this.armV);
      const stuck = s.sticky ? 55 : 1.5;
      const ends = struck(8e4, 90, -this.arm, -this.armV) - struck(8e4, 90, this.arm - B.Throw - 0.001, this.armV);
      const push = out - home + ends - arm.damping * this.armV;
      // Gummed up, it stays where it is until something pushes harder than that.
      if (abs(this.armV) < 0.002 && abs(push) < stuck) this.armV = 0;
      else {
        this.armV += ((push - stuck * clamp(this.armV / 0.002, -1, 1)) / arm.mass) * dt;
        this.arm += this.armV * dt;
      }

      this.motor = motor;
      this.strain = inner;
      this.striking = lifted + loaded;
    }

    get still() { return max(abs(this.upV), abs(this.downV), abs(this.chainV), abs(this.armV)) < 0.0012; }
  }

  // The car's gate, its counterweight and its operator.
  class CarGate {
    static Weight = 76;
    static Turning = 48;
    static Rated = 640;
    static Chain = [6e5, 1800];
    static Slope = 2600;
    static Friction = 22;
    // The chains' own weight a meter, over the two sides; they balance halfway up.
    static ChainWeight = 3.6;
    // Its contact parts 2 in. up.
    static ClosedAt = 2 * In;

    constructor() {
      this.settings = { weight: 1, friction: 1 };
      this.reset();
    }
    reset() {
      this.up = this.weight = this.chain = 0;  // the gate's rise, the counterweight's fall, the chain
      this.upV = this.weightV = this.chainV = 0;
      this.motor = this.striking = 0;
    }
    get share() { return this.chain / GateTravel; }
    get closed() { return this.up <= CarGate.ClosedAt; }
    get mass() { return CarGate.Weight * this.settings.weight; }

    // Under is how high something stands under it.
    step(dt, drive, { push = false, under = -1 } = {}) {
      const C = CarGate, [k, c] = C.Chain, M = this.mass, W = M * G;
      const inner = taut(W, k, c, this.chain - this.up, this.chainV - this.upV);
      const outer = taut(W, k, c, this.weight - this.chain, this.weightV - this.chainV);
      const motor = pull(drive, C.Slope, this.chainV);
      const floor = struck(1.2e5, 2400, -this.up, -this.upV), top = struck(1.2e5, 2400, this.up - GateTravel - 0.01, this.upV);
      const striking = struck(3e4, 420, under - this.up, -this.upV);
      const chains = C.ChainWeight * G * (GateTravel / 2 - this.up);
      const rubbing = C.Friction * this.settings.friction;
      const upA = (inner - W - chains + floor - top + striking + byHand(push, 340, this.upV, 0.6) - rub(rubbing, this.upV)) / M;
      const weightA = (W - outer - rub(rubbing / 2, this.weightV)) / M;
      const chainA = (motor + outer - inner - rub(14, this.chainV) - 20 * this.chainV) / C.Turning;
      this.upV += upA * dt;
      this.weightV += weightA * dt;
      this.chainV += chainA * dt;
      this.up += this.upV * dt;
      this.weight += this.weightV * dt;
      this.chain += this.chainV * dt;
      this.motor = motor;
      this.striking = striking;
    }

    get still() { return max(abs(this.upV), abs(this.weightV), abs(this.chainV)) < 0.0012; }
  }

  // The retiring cam, on two links like a parallel ruler's: as it is lifted it
  // swings up and back from the landing.
  class RetiringCam {
    static Link = 0.075;
    static Dropped = (15 * Math.PI) / 180;
    static Lifted = (70 * Math.PI) / 180;
    static Lift = RetiringCam.Link * (Math.sin(RetiringCam.Lifted) - Math.sin(RetiringCam.Dropped));
    static Out = RetiringCam.Link * (Math.cos(RetiringCam.Dropped) - Math.cos(RetiringCam.Lifted));
    static Weight = 9;
    static Turning = 17;  // the motor and its big pulley, as weight on the rod
    static Pull = 260;
    // Its face: how far above and below the roller it still pushes it all the
    // way, and how far its bent ends go on beyond, falling back.
    static Flat = 8.9 * In;
    static End = 0.1;
    static Slant = 0.045;

    // All the way down it has an interlock's roller in so far.
    constructor(push = BiParting.Throw) { this.throw = push; this.reset(); }
    // Down, as it is wherever the car stands. Its motor lifts it only for the car to run.
    reset() {
      this.rise = 0;
      this.riseV = 0;
    }
    get angle() { return Math.asin(Math.sin(RetiringCam.Dropped) + this.rise / RetiringCam.Link); }
    // How far back from the landing it is drawn.
    get back() { return RetiringCam.Link * (Math.cos(RetiringCam.Dropped) - Math.cos(this.angle)); }
    get lifted() { return this.rise > 0.94 * RetiringCam.Lift; }
    // All the way down, where it works its switch.
    get dropped() { return this.rise < 0.04 * RetiringCam.Lift; }
    // How far it has an interlock's roller in, its middle so far above the
    // roller: as far as its throw, less what the cam is drawn back and what its
    // bent ends fall back.
    push(above) {
      const C = RetiringCam, off = abs(above) - C.Flat;
      if (off > C.End) return -1;
      return this.throw - this.back - max(0, off) * (C.Slant / C.End);
    }

    step(dt, on, load = 0) {
      const C = RetiringCam, motor = on ? clamp(1400 * (0.13 - this.riseV), 0, C.Pull) : 0;
      const ends = struck(6e4, 700, -this.rise, -this.riseV) - struck(6e4, 700, this.rise - C.Lift, this.riseV);
      // The roller it leans on holds some of it up.
      const a = (motor - C.Weight * G + load * Math.tan(this.angle) + ends - 120 * this.riseV) / (C.Weight + C.Turning);
      this.riseV += a * dt;
      this.rise += this.riseV * dt;
    }
    get still() { return abs(this.riseV) < 0.0012; }
  }

  return { Opening, Half: Opening / 2, Height, Lap, Travel, GateHeight, GateTravel, BiParting, CarGate, RetiringCam, struck };
})();

// The landing's door and the car's gate together, with the car at the landing
// or near it, and what may stand in the doorway.
class FreightMechanism {
  // How high what stands in the doorway is: a loaded pallet on the sills, or a
  // force gauge under the gate at half its travel. An elevator has people too.
  static Heights = { hand: 1.19, gauge: Freight.GateTravel / 2, person: 1.75 };
  static Entrance = { key: 'freight', name: 'Freight, bi-parting', travel: Freight.Travel };
  static Adjust = {
    weight: [0.6, 1.6], balance: [-40, 40], gateWeight: [0.6, 1.6], friction: [0.3, 4],
  };
  static defaults() { return { weight: 1, balance: 0, gateWeight: 1, friction: 1, debris: false, stickyLock: false }; }

  constructor() {
    this.entrance = FreightMechanism.Entrance;
    this.interlock = this.coupled = 'ratchet';
    this.operator = 'sheaves';
    this.belt = null;
    this.landing = new Freight.BiParting();
    this.gate = new Freight.CarGate();
    this.cam = new Freight.RetiringCam();
    this.configure(FreightMechanism.defaults());
    this.obstruction = 'none';
    this.reset();
  }

  configure(settings) {
    const s = (this.settings = { ...settings });
    Object.assign(this.landing.settings, { weight: s.weight, balance: s.balance, friction: s.friction, bent: s.debris, sticky: s.stickyLock });
    Object.assign(this.gate.settings, { weight: s.gateWeight, friction: s.friction });
  }

  // Shut, at rest, the car so far above the landing, and the cam down there.
  reset(z = 0) {
    this.time = 0;
    this.landing.reset();
    this.gate.reset();
    this.cam.reset();
    this.z = this.zTarget = z;
    this.landing.arm = Math.max(0, this.cam.push(z));
    this.pry = this.shut = this.key = this.push = this.reaching = false;
    this.setObstruction('none');
  }

  setObstruction(key) {
    this.obstruction = key;
    this.obstructionIn = false;
  }
  // The car goes no farther than where its cam has long let go of the roller.
  setCarTarget(z) { this.zTarget = Math.min(0.4572, Math.max(-0.4572, z)); }

  get canReachIn() { return false; }
  get openShare() { return (this.landing.up + this.landing.down + this.gate.up) / (2 * Freight.Travel + Freight.GateTravel); }
  // Where the cam, dropped, unlocks the landing's door.
  get inZone() { return Math.abs(this.z) <= Freight.RetiringCam.Flat + 0.012; }
  get obstructionForce() { return this.gate.striking + this.landing.striking; }
  // The contacts.
  get doorClosed() { return this.landing.closed; }
  get doorLock() { return this.landing.locked; }
  get gateSwitch() { return this.gate.closed; }
  get doorsShut() { return this.doorClosed && this.gateSwitch; }
  get doorsProved() { return this.doorsShut && this.doorLock; }
  // The car sent off, and waiting for the cam to let the lock go home.
  get waits() { return this.z !== this.zTarget && this.doorsShut && !this.doorLock; }

  // The pallet, or a person, goes in once there is room under the gate and the
  // door and the sills are down; the gauge as soon as the gate is over it.
  place() {
    const { obstruction, landing, gate } = this;
    if (obstruction === 'none') return (this.obstructionIn = false);
    if (this.obstructionIn) return true;
    const h = FreightMechanism.Heights[obstruction];
    const room = gate.up > h - this.z + 0.04;
    this.obstructionIn = room && (obstruction === 'gauge' || (landing.down > Freight.Travel - 0.01 && landing.up > Freight.Travel - 0.05));
    return this.obstructionIn;
  }

  step(dt, drive) {
    const { landing, gate, cam } = this, h = FreightMechanism.Heights[this.obstruction];
    const there = this.place(), onSills = there && this.obstruction !== 'gauge';
    // The car creeps to where it was sent, its doors locked if they are shut.
    const off = this.waits ? 0 : this.zTarget - this.z, most = 0.1 * dt;
    this.z += Math.abs(off) < most ? off : Math.sign(off) * most;

    const reach = cam.push(this.z);
    cam.step(dt, drive.cam, reach > landing.arm ? Freight.BiParting.Arm.spring[0] + Freight.BiParting.Arm.spring[1] * landing.arm : 0);
    landing.step(dt, drive.door, reach, {
      pry: this.pry, shut: this.shut, key: this.key,
      under: onSills ? h - Freight.Height / 2 : -1, over: onSills ? Freight.Travel : Infinity,
    });
    gate.step(dt, drive.gate, { push: this.push, under: there ? h - this.z : -1 });
    this.time += dt;
  }

  get atRest() { return this.landing.still && this.gate.still && this.cam.still && this.z === this.zTarget; }
}
