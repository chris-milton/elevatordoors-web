'use strict';

// The freight doors: that they open and close in the order and no faster than
// the elevator code asks, that the interlock holds and lets go as the guides
// say, what becomes of something in the way, and that the drawing has it all
// where the physics does and nothing the car carries strikes what is on the
// hoistway's wall.
function FreightTests(test, check) {
  const Inches = 39.3701, { BiParting, RetiringCam, Travel, GateTravel, Height } = Freight;
  const near = (value, want, slack, what) => check(Math.abs(value - want) <= slack, `${what} is ${value.toFixed(4)}, not ${want.toFixed(4)}`);
  const fitted = (set = () => {}) => {
    const doors = new Doors();
    doors.setEntrance('freight');
    set(doors);
    return doors;
  };
  const run = (doors, limit, until = () => false, each = () => {}) => {
    let t = 0;
    for (; t < limit && !until(); t += 0.02) {
      doors.frame(0.02);
      each();
    }
    return t;
  };
  const settle = (doors, limit = 40) => run(doors, limit, () => !doors.running);
  // Shut at the landing it stands with its cam down, unlocked. Called to run the cam goes
  // up and it locks, and then down again and it is unlocked.
  const locks = (doors) => {
    const m = doors.mechanism, unlocked = () => m.doorsShut && !m.doorLock && m.cam.dropped, before = unlocked();
    doors.setRun(true);
    run(doors, 1.5);
    const locked = doors.sim.doorsProved && m.cam.lifted;
    doors.setRun(false);
    settle(doors);
    return before && locked && unlocked();
  };
  const opened = (set) => {
    const doors = fitted(set);
    doors.open();
    settle(doors);
    return doors;
  };

  test('Freight: a cycle opens all the way, warns, closes, comes to rest unlocked, and locks for the car to run', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.cycle();
    let up = 0, down = 0, gate = 0;
    run(doors, 40, () => !doors.running, () => {
      up = Math.max(up, m.landing.up);
      down = Math.max(down, m.landing.down);
      gate = Math.max(gate, m.gate.up);
    });
    check(!doors.running && locks(doors), 'it did not finish closed and at rest, its cam down, or doesn’t lock');
    near(up, Travel, 0.02, 'the upper section’s rise');
    near(down, Travel, 0.004, 'the lower section’s fall');
    check(gate > GateTravel - 0.01, `the gate rose only ${gate.toFixed(3)} m`);
    check(!doors.control.stalls && !doors.control.reversals, 'something stalled or reversed');
    const { openTime, closeTime } = doors.sim.measures;
    check(openTime > 5 && openTime < 9 && closeTime > 6 && closeTime < 10, `opened in ${openTime.toFixed(1)} s and closed in ${closeTime.toFixed(1)}`);
    return `open in ${openTime.toFixed(1)} s, closed in ${closeTime.toFixed(1)} s`;
  });

  test('Freight: the code’s order and speeds: two thirds each way, 2 ft/s and 1 ft/s, and a buzzer for 5 s', () => {
    const doors = opened(), m = doors.mechanism, c = doors.control;
    check(doors.sim.measures.gateWaited >= 2 / 3, `the gate started with the landing door ${doors.sim.measures.gateWaited.toFixed(3)} of its way open`);
    doors.close();
    let buzzed = -1, began = -1, silent = false;
    run(doors, 40, () => c.state === 'closed', () => {
      if (c.buzzer && buzzed < 0) buzzed = m.time;
      if (m.gate.up < GateTravel - 0.02 && began < 0) began = m.time;
      if (buzzed >= 0 && !c.buzzer && !m.doorClosed) silent = true;
    });
    check(began - buzzed >= 5 && !silent, `the gate started ${(began - buzzed).toFixed(2)} s after the buzzer, or that fell silent`);
    settle(doors);
    const { doorWaited, doorSpeed, gateSpeed } = doors.sim.measures;
    check(doorWaited >= 2 / 3, `the landing door started with the gate ${doorWaited.toFixed(3)} of its way shut`);
    check(gateSpeed <= 0.6096 && doorSpeed <= 0.3048, `the gate averaged ${gateSpeed.toFixed(2)} m/s, the sections ${doorSpeed.toFixed(2)}`);
    // Nor at the fastest they can be set to.
    const fast = opened((d) => { for (const name of ['doorClose', 'gateClose', 'low', 'torque']) d.set(name, 100); });
    fast.close();
    settle(fast);
    check(locks(fast) && fast.sim.measures.gateSpeed <= 0.6096 && fast.sim.measures.doorSpeed <= 0.3048, 'set as fast as they go they are too fast');
  });

  test('Freight: the sections stay level with each other, and the sill comes down to the floor', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.open();
    let apart = 0;
    run(doors, 40, () => !doors.running, () => { apart = Math.max(apart, Math.abs(m.landing.up - m.landing.down)); });
    check(apart < 0.006, `they were ${(apart * Inches).toFixed(2)} in. apart`);
    near(m.landing.down, Travel, 0.002, 'where the lower one rests');
  });

  test('Freight: locked, the ratchet holds the door at its first tooth, and the contacts stay made', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.setRun(true);
    run(doors, 1.5);
    doors.hold('pry', true);
    run(doors, 2);
    check(m.landing.caught === 0, `tooth ${m.landing.caught} has the hook`);
    near(m.landing.down * Inches, 5 / 16, 0.03, 'how far it gave, in inches');
    check(doors.sim.doorsProved, 'a contact opened');
    doors.hold('pry', false);
    settle(doors);
    check(m.landing.down < 0.001 && doors.sim.doorsProved, 'it did not shut again');
  });

  test('Freight: with the car away, the unlocking chain lets it be pulled open, and it shuts when the car is back', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.moveCar(-30);
    settle(doors);
    doors.hold('key', true);
    run(doors, 0.5);
    check(!m.doorLock && m.doorClosed, 'the chain did not swing the arm clear');
    doors.hold('pry', true);
    run(doors, 2.5);
    check(m.landing.down > 0.2 && !m.doorClosed, `it opened only ${(m.landing.down * Inches).toFixed(1)} in.`);
    doors.hold('pry', false);
    doors.hold('key', false);
    settle(doors);
    check(doors.control.state === 'stranded' && m.landing.down > 0.2 && !doors.running, `left open with no car there, it is ${doors.control.state}`);
    doors.levelCar();
    settle(doors, 60);
    check(m.landing.down < 0.001 && locks(doors), 'with the car back it did not shut and lock');
  });

  test('Freight: the cam is lifted only for the car to run: that locks the door before the car moves, and it comes down again when the car has stopped', () => {
    for (const steps of [6, -30]) {
      const doors = fitted(), m = doors.mechanism, { cam } = m, at = {};
      settle(doors);
      check(cam.dropped && !m.doorLock && m.doorsShut && !doors.running, 'it does not start with the cam down and the door unlocked');
      const from = m.time;
      doors.moveCar(steps);
      let still = null;
      run(doors, 20, () => !doors.running, () => {
        const t = m.time - from;
        if (!cam.dropped) at.lifts ??= t;
        if (m.doorLock) at.locked ??= t;
        if (m.z) at.moved ??= t;
        if (m.z === m.zTarget) { at.there ??= t; still ??= cam.lifted && m.doorLock; }
        if (at.there && cam.dropped) at.dropped ??= t;
        check(!m.z || m.z === m.zTarget || m.doorLock, 'it ran with the door unlocked');
      });
      check(at.lifts < at.locked && at.locked <= at.moved && at.moved < at.there && at.there < at.dropped && still, `${steps / 2} in.: ${JSON.stringify(at)}`);
      check(m.doorLock !== m.inZone && m.doorsShut, `${steps / 2} in. off, the door is ${m.doorLock ? 'locked' : 'unlocked'}`);
    }
    // Releveling with the doors open, it stays down; and no lock, no run.
    const open = opened(), stuck = fitted((d) => d.setFault('stickyLock', true));
    open.moveCar(4);
    let lifted = false;
    run(open, 10, () => !open.running, () => { lifted ||= !open.mechanism.cam.dropped; });
    check(!lifted && Math.abs(open.mechanism.z * Inches - 2) < 0.01, 'with the doors open it was lifted, or the car did not level');
    stuck.moveCar(6);
    run(stuck, 5);
    check(stuck.mechanism.z === 0 && stuck.mechanism.waits && stuck.mechanism.cam.lifted, 'the car ran with the lock stuck');
  });

  test('Freight: at the landing the operator holds it shut against a pull, even unlocked', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.hold('key', true);
    doors.hold('pry', true);
    run(doors, 3);
    check(m.landing.down < 0.03 && doors.control.state === 'closed', `it was pulled ${(m.landing.down * Inches).toFixed(1)} in. open`);
    doors.hold('pry', false);
    doors.hold('key', false);
    settle(doors);
    check(locks(doors), 'let go, it did not lock');
  });

  test('Freight: the closing hook rides over the teeth, and holds in a lower one if it stops there', () => {
    const l = new BiParting(), off = { on: false, speed: 0, limit: 0, opening: false };
    l.up = l.down = l.chain = 0.045;
    for (let t = 0; t < 0.4; t += 2.5e-4) l.step(2.5e-4, off, -1);
    for (let t = 0; t < 1; t += 2.5e-4) l.step(2.5e-4, off, -1, { pry: true });
    check(l.caught > 0, 'no lower tooth took it');
    for (let t = 0; t < 2; t += 2.5e-4) l.step(2.5e-4, { on: true, speed: -0.06, limit: 900, opening: false }, -1);
    check(l.down < 0.001 && l.locked, `it stands ${(l.down * Inches).toFixed(2)} in. open, its arm ${(l.arm * Inches).toFixed(2)} in. in`);
  });

  test('Freight: the door is called closed within 3/4 in., as the code has it, and locked only with the ratchet under the hook', () => {
    const l = new BiParting();
    l.up = l.down = 0.0094;
    check(l.closed, 'not closed just under 3/4 in. apart');
    l.up = l.down = 0.0112;
    check(!l.closed, 'closed with more than that');
    l.arm = BiParting.ContactAt - 1e-4;
    check(l.locked && l.engaged, 'its contact is made with the ratchet out');
    l.arm = BiParting.Depth;
    check(!l.engaged && !l.locked, 'the ratchet is clear and its contact still made');
  });

  test('Freight: the cam unlocks it within 9 in. of the landing, never beyond 10, and never lifted', () => {
    const cam = new RetiringCam();
    cam.rise = RetiringCam.Lift;
    check(Math.max(...[-0.3, 0, 0.3].map((z) => cam.push(z))) < -0.019, 'lifted, it comes within 3/4 in. of the roller');
    cam.rise = 0;
    const far = (inches) => cam.push(inches / Inches);
    check([-9, 0, 9].every((z) => far(z) > BiParting.Depth), 'it does not unlock at 9 in.');
    check([-10.5, 10.5].every((z) => far(z) < BiParting.Depth), 'it unlocks past 10 in.');
    const doors = fitted();
    doors.moveCar(-30);
    settle(doors);
    doors.open();
    settle(doors);
    check(doors.control.state === 'stalled' && doors.control.stuck === 'lock' && doors.mechanism.landing.down < 0.001, 'it opened with the car 15 in. away');
    doors.levelCar();
    settle(doors);
    doors.open();
    settle(doors);
    check(doors.control.state === 'open', 'it did not open with the car back');
  });

  test('Freight: with the buzzer turned off they close without it or its wait, and nudging sounds it still', () => {
    const doors = opened(), m = doors.mechanism, c = doors.control;
    doors.setBoard('buzzer', false);
    doors.close();
    const from = m.time;
    let sounded = false, began = -1;
    run(doors, 40, () => c.state === 'closed', () => { sounded ||= c.buzzer; if (began < 0 && m.gate.up < GateTravel - 0.02) began = m.time - from; });
    check(!sounded, 'it sounded');
    check(began > 0 && began < 2.5, `the gate started after ${began.toFixed(1)} s`);
    settle(doors);
    check(locks(doors), 'they are not shut, or don’t lock');
    const held = opened();
    held.setBoard('buzzer', false);
    held.setObstruction('hand');
    held.close();
    run(held, 30, () => held.control.nudging);
    run(held, 1);
    check(held.control.nudging && held.control.buzzer, 'they nudge without a sound');
  });

  test('Freight: something before the light curtain holds them open, and then they nudge', () => {
    const doors = opened(), c = doors.control;
    doors.setObstruction('hand');
    doors.close();
    run(doors, 15);
    check(c.state === 'open' && !c.reversals, 'they started to close');
    run(doors, 20, () => c.nudging);
    check(c.nudging && c.state === 'closing', 'they never nudged');
    doors.setObstruction('none');
    settle(doors, 60);
    check(locks(doors), 'they did not shut once it was gone');
  });

  test('Freight: the curtain broken as the gate comes down opens it again, and the landing door has not moved', () => {
    const doors = opened(), c = doors.control, m = doors.mechanism;
    doors.close();
    run(doors, 20, () => m.gate.up < 1.8);
    doors.setObstruction('hand');
    let least = 9, shut = 0;
    run(doors, 6, () => c.state === 'open', () => {
      least = Math.min(least, m.gate.up);
      shut = Math.max(shut, Travel - m.landing.down);
    });
    check(c.state === 'open' && c.reversals === 1, 'it did not open again');
    check(least > 1.45 && shut < 0.005, `the gate came down to ${least.toFixed(2)} m, and the landing door by ${shut.toFixed(3)}`);
  });

  test('Freight: with the curtain off, the gate stalls on what is under it and goes back up', () => {
    const doors = opened((d) => d.setLightCurtain(false)), c = doors.control;
    doors.setObstruction('gauge');
    doors.close();
    run(doors, 20, () => c.state === 'opening');
    check(c.stalls === 1 && c.stuck === 'gate', 'no stall');
    const pounds = doors.sim.measures.gaugeForce / 4.44822;
    check(pounds > 40 && pounds < 200, `it pressed with ${pounds.toFixed(0)} lbf`);
    return `${pounds.toFixed(0)} lbf on the gauge`;
  });

  test('Freight: closing only while the button is held, they need no warning, and open again when it is let go', () => {
    const doors = opened((d) => d.setBoard('constant', true)), c = doors.control, m = doors.mechanism;
    doors.close();
    run(doors, 1);
    check(c.state === 'closing' && m.gate.up < GateTravel - 0.05 && !c.buzzer, 'the gate waits, or the buzzer sounds');
    doors.letGo();
    settle(doors);
    check(c.state === 'open', 'let go, they did not open');
    doors.close();
    run(doors, 30, () => c.state === 'closed');
    doors.letGo();
    settle(doors);
    check(locks(doors), 'let go with them shut, they opened');
  });

  test('Freight: without power the cam falls and unlocks the door, and it stays wherever it is put', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.setRun(true);
    run(doors, 1.5);
    check(doors.sim.doorsProved, 'called to run, it is not locked');
    doors.setPower(false);
    settle(doors);
    check(!m.doorLock && m.doorClosed, 'it is still locked');
    doors.setRun(false);
    doors.hold('pry', true);
    run(doors, 1.5);
    doors.hold('pry', false);
    settle(doors);
    const at = m.landing.down;
    check(at > 0.3, 'it could not be pulled open');
    run(doors, 2);
    near(m.landing.down, at, 0.001, 'where it stays');
    doors.setPower(true);
    settle(doors, 60);
    check(locks(doors), 'with the power back it did not shut, or doesn’t lock');
  });

  test('Freight: bent rails stop it both ways, and a gummed-up arm leaves it shut but not locked', () => {
    const bent = fitted((d) => d.setFault('debris', true));
    bent.open();
    settle(bent, 20);
    check(bent.control.state === 'stalled' && bent.control.stuck === 'landing door' && !bent.running, `opening it is ${bent.control.state}`);
    const back = opened();
    back.setFault('debris', true);
    back.close();
    run(back, 30, () => back.control.stalls > 0);
    check(back.control.reopening && back.control.stuck === 'landing door', 'closing it did not go back');
    const gummed = fitted((d) => d.setFault('stickyLock', true));
    gummed.cycle();
    settle(gummed);
    gummed.setRun(true);
    settle(gummed);
    check(gummed.mechanism.doorClosed && gummed.mechanism.cam.lifted && !gummed.mechanism.doorLock && !gummed.sim.doorsProved, 'it locked all the same');
    gummed.setFault('stickyLock', false);
    settle(gummed);
    check(gummed.sim.doorsProved, 'freed, it did not lock');
  });

  for (const [name, set] of [
    ['its lightest and best greased', { weight: 0.6, gateWeight: 0.6, friction: 0.3 }], ['its heaviest and driest', { weight: 1.6, gateWeight: 1.6, friction: 4 }],
    ['the lower section 88 lb heavier', { balance: 40 }], ['the lower section 88 lb lighter', { balance: -40 }],
    ['its slowest and weakest', { doorOpen: 30, doorClose: 30, gateOpen: 30, gateClose: 30, low: 15, torque: 25 }],
  ])
    test(`Freight: opens, closes and locks with ${name}`, () => {
      const doors = fitted((d) => { for (const [key, value] of Object.entries(set)) d.set(key, value); });
      doors.cycle();
      const t = settle(doors, 90);
      check(!doors.running && !doors.control.stalls && locks(doors), 'it did not');
      return `in ${t.toFixed(0)} s`;
    });

  test('Freight: hung after other doors and taken down again, each starts shut, as it was set', () => {
    const doors = new Doors();
    doors.setEntrance('two');
    doors.setInterlock('e5a');
    doors.set('highOpen', 40);
    doors.setEntrance('freight');
    doors.set('gateClose', 60);
    doors.open();
    run(doors, 3);
    doors.setEntrance('two');
    check(doors.mechanism.interlock === 'e5a' && doors.get('highOpen') === 40 && doors.control.state === 'closed', 'the two-speed doors came back otherwise');
    doors.setEntrance('freight');
    check(doors.get('gateClose') === 60 && doors.mechanism.landing.up === 0 && doors.mechanism.doorsShut, 'the freight doors came back otherwise');
    doors.reset();
    check(doors.get('gateClose') === FreightControl.Settings.gateClose, 'reset did not set them back');
  });

  // ---- The drawing. ----

  // Everything on a part and what hangs from it, where it is now: each point.
  const points = (part, world = Matrix.identity(), skip = () => false, each = () => {}) => {
    if (!part.visible || skip(part)) return;
    const here = Matrix.times(world, part.local);
    for (const [, shape] of part.shapes) for (let i = 0; i < shape.points.length; i += 3) each(Matrix.apply(here, shape.points.slice(i, i + 3)));
    for (const child of part.children) points(child, here, skip, each);
  };
  const bounds = (part, skip, keep = () => true) => {
    const low = [9, 9, 9], high = [-9, -9, -9];
    points(part, Matrix.identity(), skip, (p) => { if (keep(p)) for (let i = 0; i < 3; ++i) [low[i], high[i]] = [Math.min(low[i], p[i]), Math.max(high[i], p[i])]; });
    return { low, high };
  };
  const scene = new FreightScene(), { Z, Platform, LockX, RollerY, RollerR, HookY } = FreightScene.Places;
  const posed = (doors) => scene.pose(doors, {});

  test('Freight drawing: shut, the sections meet; open, the sill is level with the floor and the opening is clear', () => {
    const doors = fitted();
    posed(doors);
    const between = (p) => Math.abs(p[0]) < Freight.Half + 0.03;  // and not the latches outside
    near(bounds(scene.lower, undefined, between).high[1], bounds(scene.upper, undefined, between).low[1], 0.0015, 'where the lower one ends and the upper begins');
    doors.open();
    settle(doors);
    posed(doors);
    const sill = bounds(scene.lower, undefined, between).high[1];
    near(sill, 0, 0.004, 'the sill’s level');
    check(bounds(scene.upper, undefined, between).low[1] > Height - 0.006, 'the upper section hangs into the opening');
    check(bounds(scene.gate, undefined).low[1] > Height, 'the gate hangs into the opening');
  });

  test('Freight drawing: the hook stands 5/16 in. over the ratchet, and the cam’s face is on the roller', () => {
    const doors = fitted();
    doors.setRun(true);
    settle(doors);
    posed(doors);
    const tooth = bounds(scene.arm, undefined, (p) => p[2] > 0.0645 && p[1] < HookY + 0.01).high[1];
    near((HookY - tooth) * Inches, 5 / 16, 0.02, 'the gap, in inches');
    const roller = () => bounds(scene.arm).high[2], cam = () => bounds(scene.cam.plate).low[2];
    check(cam() - roller() > 0.019, `lifted, the cam is ${((cam() - roller()) * Inches).toFixed(2)} in. from the roller`);
    doors.setRun(false);
    settle(doors);
    posed(doors);
    near(roller(), cam(), 0.0025, 'dropped, the roller’s front and the cam’s face');
    // And then the ratchet is clear of the hook.
    const teeth = bounds(scene.arm, undefined, (p) => p[1] < HookY && p[1] > HookY - 0.09).high[2];
    check(teeth < 0.056 - 0.002, 'the ratchet still stands under the hook');
  });

  test('Freight drawing: the lock contact’s bridge is on its contacts just while it is made, and the arm never strikes what is behind', () => {
    const doors = fitted(), l = doors.mechanism.landing, head = scene.bridgeAt;
    for (let k = 0; k <= 20; ++k) {
      l.arm = (BiParting.Throw * k) / 20;
      posed(doors);
      // The bridge is as far forward as anything at the arm's head.
      const bridge = bounds(scene.arm, undefined, (p) => p[1] > HookY + 0.19).high[2], fingers = bounds(scene.fingers).low[2];
      if (l.locked) near(bridge, fingers, 0.0006, `the bridge, the arm ${k * 5} % in,`);
      else if (k > 9) check(fingers - bridge > 0.0005, `open, the arm ${k * 5} % in, the contacts still touch`);
      const back = bounds(scene.arm).low[2], up = bounds(scene.arm, undefined, (p) => p[1] > RollerY + 0.06).low[2];
      check(back > 0.014 && up > 0.0203, `${k * 5} % in, the arm is at ${back.toFixed(4)}, and its head at ${up.toFixed(4)}`);
    }
    return `its bridge ${(head * Inches).toFixed(1)} in. above the pivot`;
  });

  test('Freight drawing: nothing the car carries comes near what is on the wall, but the cam and the roller', () => {
    const doors = opened();
    for (const set of [() => {}, () => doors.setPower(false), () => { doors.setPower(true); doors.close(); settle(doors); }, () => { doors.setRun(true); settle(doors); }]) {
      set();
      posed(doors);
      const car = bounds(scene.car, (part) => [scene.cam.plate, ...scene.cam.links, scene.cam.rod, scene.pushUp].includes(part)).low[2];
      check(car > Platform - 0.0001, `something on the car comes to ${car.toFixed(4)}`);
      for (const part of scene.root.children) {
        if ([scene.car, scene.arm, scene.pallet, scene.gauge, scene.pullUp, scene.pullDown].includes(part)) continue;
        const wall = bounds(part).high[2];
        check(wall <= Z.wall + 0.0001, `something on the wall comes out to ${wall.toFixed(4)}`);
      }
    }
  });

  test('Freight drawing: the sections, bar, latches and rods go by the interlock and operators without touching', () => {
    const doors = fitted(), m = doors.mechanism;
    // What stands still beside the door, as boxes, and the points of what goes by.
    const still = [...scene.operators.map(({ wheel }) => wheel), scene.encoder];
    // The hook goes down before the arm, thrown; and the upper section's latches
    // go up between it and the opening.
    m.landing.arm = BiParting.Throw;
    posed(doors);
    const teeth = bounds(scene.arm, undefined, (p) => p[1] < HookY + 0.01).high[2], hook = bounds(scene.lower, undefined, (p) => Math.abs(p[0] - LockX) < 0.01 && p[1] > HookY - 0.001 && p[1] < HookY + 0.03).low[2];
    check(hook - teeth > 0.002, `the hook passes the arm by ${((hook - teeth) * Inches).toFixed(3)} in.`);
    check(bounds(scene.upper).high[0] < bounds(scene.arm).low[0] - 0.03, 'the latch comes too near the arm');
    for (let k = 0; k <= 24; ++k) {
      m.landing.up = m.landing.down = m.landing.chain = (Travel * k) / 24;
      posed(doors);
      const boxes = still.map((part) => {
        let found = null;
        const seek = (p, world) => {
          if (p === part) found = world;
          for (const child of p.children) seek(child, Matrix.times(world, child.local));
        };
        seek(scene.root, scene.root.local);
        const low = [9, 9, 9], high = [-9, -9, -9];
        for (const [, shape] of part.shapes) for (let i = 0; i < shape.points.length; i += 3) Matrix.apply(found, shape.points.slice(i, i + 3)).slice(0, 3).forEach((v, a) => { low[a] = Math.min(low[a], v); high[a] = Math.max(high[a], v); });
        return [low, high];
      });
      for (const section of [scene.upper, scene.lower])
        points(section, Matrix.identity(), undefined, (p) => {
          for (const [n, [low, high]] of boxes.entries()) {
            check(!(p[0] > low[0] + 0.008 && p[0] < high[0] - 0.008 && p[1] > low[1] + 0.001 && p[1] < high[1] - 0.001 && p[2] > low[2] + 0.001 && p[2] < high[2] - 0.001),
                  `${section === scene.upper ? 'the upper' : 'the lower'} section is in ${['an operator’s sheave', 'an operator’s sheave', 'the encoder'][n]} ${((100 * k) / 24).toFixed(0)} % open, at ${p.slice(0, 3).map((v) => v.toFixed(3))}`);
          }
        });
    }
    return `the roller at ${(RollerY * Inches).toFixed(1)} in., ${((LockX - Freight.Half) * Inches).toFixed(1)} in. beside the opening, ${(2 * RollerR * Inches).toFixed(1)} in. across`;
  });
}
