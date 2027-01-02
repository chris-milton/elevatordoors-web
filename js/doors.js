'use strict';

// The simulation as the page works it: the commands and settings with their
// limits, the cycle command, pause and slow motion, and running only while
// something moves. Carried over from the Windows app's src/backend.cpp.
const Doors = (() => {
  const SlowRate = 0.2;     // slow motion's share of real time
  const CarStep = 0.0127;   // the car moves in steps of half an inch
  const Slice = 0.01;       // the longest piece run at once
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  // What each adjustment may be set to, and which part it belongs to.
  const Limits = {
    carWeight: ['mechanism', 0.5, 2], hatchWeight: ['mechanism', 0.5, 2], closer: ['mechanism', 0, 2.5],
    friction: ['mechanism', 0.3, 4],
    clutchCam: ['mechanism', -4, 4], lockingCam: ['mechanism', -0.0064, 0.0064],
    vaneSet: ['mechanism', -0.005, 0.005], blockStop: ['mechanism', -0.0006, 0.0055],
    blockSet: ['mechanism', -0.006, 0.006], camSet: ['mechanism', -0.012, 0.001],
    highOpen: ['control', 15, 70], highClose: ['control', 8, 50], nudging: ['control', 3, 20],
    closeTorque: ['control', 0.3, Mechanism.RatedTorque],
    rollerStop: ['mechanism', -0.0025, 0.0065],
  };
  // The MONXT's motor turns more slowly, and pulls harder.
  const BeltLimits = { highOpen: ['control', 10, 45], highClose: ['control', 6, 30], nudging: ['control', 3, 12], closeTorque: ['control', 1, Nxt.RatedTorque] };
  const FreightLimits = Object.fromEntries([['mechanism', FreightMechanism], ['control', FreightControl]].flatMap(([part, { Adjust }]) => Object.entries(Adjust).map(([name, range]) => [name, [part, ...range]])));

  return class Doors {
    static Limits = Limits;
    static Obstructions = ['none', 'hand', 'gauge'];

    constructor() {
      // The doors that slide across; the freight doors are made when they are
      // first wanted.
      this.across = this.sim = new Simulation();
      this.freight = null;
      this.cycling = false;
      this.paused = false;
      this.slow = false;
      this.running = false;
      this.quiet = 0;
      this.onchange = () => {};
    }

    get mechanism() { return this.sim.mechanism; }
    get control() { return this.sim.control; }

    // Something was changed: the page shows it, and the doors run on until
    // all is still again.
    wake() {
      if (!this.paused && !this.running) {
        this.quiet = 0;
        this.running = true;
      }
      this.onchange();
    }

    // An adjustment's limits, with the doors and the operator that are on, and
    // none if it is not one of theirs.
    limits(name) {
      return this.sim === this.freight ? FreightLimits[name] : (this.mechanism.belt && BeltLimits[name]) || Limits[name];
    }
    get(name) { return this[this.limits(name)[0]].settings[name]; }
    set(name, value) {
      const [part, lo, hi] = this.limits(name);
      this[part].configure({ ...this[part].settings, [name]: clamp(value, lo, hi) });
      this.wake();
    }

    setFault(name, on) {
      this.mechanism.configure({ ...this.mechanism.settings, [name]: on });
      this.wake();
    }
    setLightCurtain(on) { this.setBoard('lightCurtain', on); }
    // One of the controller's own switches.
    setBoard(name, on) {
      this.control.configure({ ...this.control.settings, [name]: on });
      this.wake();
    }

    request(request, cycling = false) {
      this.cycling = cycling;
      this.control.request = request;
      // Asked again, a stalled operator tries again.
      if (request === 'open' && this.control.state === 'stalled') this.control.enter('opening');
      this.wake();
    }
    open() { this.request('open'); }
    close() { this.request('close'); }
    nudge() { this.request('nudge'); }
    // The Close button let go. The freight doors, set to close only while it is
    // held, open again unless they are shut.
    letGo() { if (this.sim === this.freight && this.control.settings.constant && this.control.state !== 'closed') this.open(); }
    // A stop's cycle: open, dwell, close.
    cycle() { this.request('open', true); }
    get command() { return this.cycling && this.control.request === 'open' ? 'cycle' : this.control.request; }

    setPower(on) {
      this.sim.power = on;
      this.wake();
    }

    // Hanging other doors, or fitting another interlock or operator, leaves them
    // shut and locked, at rest, and what was adjusted as it was. The MONXT
    // locks them its own way, and the interlock is then the MOVFR's, for when
    // that is back.
    setEntrance(key) { this.fit(key); }
    setInterlock(key) { this.fit(undefined, key); }
    setOperator(key) { this.fit(undefined, undefined, key); }
    fit(entrance = this.mechanism.entrance.key, interlock = this.across.mechanism.coupled, operator = this.across.mechanism.operator) {
      const m = this.across.mechanism, freight = entrance === 'freight', power = this.sim.power;
      if (freight) {
        if (this.sim === this.freight) return;
        this.sim = this.freight ||= new FreightSimulation();
        this.sim.reset();
      } else {
        if (this.sim === this.across && entrance === m.entrance.key && interlock === m.coupled && operator === m.operator) return;
        this.sim = this.across;
        this.sim.fit(entrance, interlock, operator);
      }
      this.sim.power = power;
      this.cycling = false;
      this.wake();
    }

    setObstruction(key) {
      this.mechanism.setObstruction(key);
      this.wake();
    }
    stepObstruction() {
      const keys = Doors.Obstructions;
      this.setObstruction(keys[(keys.indexOf(this.mechanism.obstruction) + 1) % keys.length]);
    }

    // A hand on the doors: pry, key or push.
    hold(what, on) {
      if (this.mechanism[what] === on) return;
      this.mechanism[what] = on;
      this.wake();
    }
    // Reaching in to the zone lock, which takes an open hoistway door;
    // or letting go of it. Says whether it could.
    reachIn(on) {
      const m = this.mechanism;
      if (on && !m.reaching && !m.canReachIn) return false;
      m.reaching = on;
      this.wake();
      return true;
    }
    release() { for (const what of ['pry', 'key', 'push']) this.hold(what, false); }

    // Whole steps from level, so a run of steps always comes back to it.
    moveCar(steps) {
      this.mechanism.setCarTarget(Math.round(this.mechanism.zTarget / CarStep + steps) * CarStep);
      this.wake();
    }
    levelCar() {
      this.mechanism.setCarTarget(0);
      this.wake();
    }
    // The car called to run, where it is: that lifts a retiring cam, and the door locks.
    setRun(on) {
      this.sim.run = on;
      this.wake();
    }

    setPaused(paused) {
      this.paused = paused;
      if (paused) this.running = false;
      this.wake();
    }
    setSlow(slow) {
      this.slow = slow;
      this.onchange();
    }

    // Everything back as it was at the start. The doors, interlock and operator
    // fitted stay.
    reset() {
      this.mechanism.configure(this.mechanism.constructor.defaults());
      this.control.configure(this.control.constructor.defaults(this.mechanism));
      this.sim.reset();
      this.cycling = false;
      this.wake();
    }

    // Runs on for one frame of the screen. A stalled page resumes where it
    // was rather than jumping the doors on by the whole gap. Once all has
    // been still a moment there is nothing to run until the next command.
    frame(seconds) {
      if (!this.running) return;
      const elapsed = clamp(seconds, 0, 0.05);
      this.advance(elapsed * (this.slow ? SlowRate : 1));
      if (this.sim.atRest) {
        this.quiet += elapsed;
        if (this.quiet > 0.5) this.running = false;
      } else {
        this.quiet = 0;
      }
    }

    advance(seconds) {
      if (seconds <= 0) return;
      const end = this.sim.time + seconds;
      while (this.sim.time < end - 1e-9) {
        this.sim.advance(Math.min(end - this.sim.time, Slice));
        // Once the doors stand open, the car controller lets a cycle close
        // after the dwell.
        if (this.cycling && this.control.state === 'open') {
          this.cycling = false;
          this.control.request = 'close';
        }
      }
    }
  };
})();
