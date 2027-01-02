'use strict';

// Each kind of doors: that they run, lock and close as
// gently as the elevator code asks, that the second panel goes with the first,
// and that the operator's board and arms are as GAL's MOVFR manual has them.
function EntranceTests(test, check) {
  const Inches = 39.3701, FootPounds = 1 / 1.35582, Pounds = 1 / 4.44822;
  const near = (value, want, slack, what) => check(Math.abs(value - want) <= slack, `${what} is ${value.toFixed(3)}, not ${want}`);
  const fitted = (kind) => {
    const doors = new Doors();
    doors.setEntrance(kind.key);
    return doors;
  };
  const settle = (doors, limit) => {
    let t = 0;
    for (; t < limit && doors.running; t += 0.02) doors.frame(0.02);
    return t;
  };

  for (const kind of Entrance.all) {
    test(`${kind.name}: a cycle opens all the way, closes, locks and comes to rest`, () => {
      const doors = fitted(kind), m = doors.mechanism;
      doors.cycle();
      check(doors.command === 'cycle', 'the command is not a cycle');
      let widest = 0, edge = 0;
      for (let t = 0; t < 14 && doors.running; t += 0.02) {
        doors.frame(0.02);
        widest = Math.max(widest, m.car[0]);
        edge = Math.max(edge, m.clutch.edgeForce);
      }
      check(!doors.running && doors.sim.doorsProved && doors.command === 'close', 'it did not finish closed, locked and at rest');
      check(widest > kind.travel - 0.0127 && widest < kind.travel + 0.01, `it opened to ${(widest * Inches).toFixed(2)} in.`);
      check(edge === 0 && doors.control.stalls === 0 && doors.control.reversals === 0, 'the clutch struck a roller, or the doors stalled');
      const { openTime, closeTime } = doors.sim.measures;
      check(openTime > 1.5 && openTime < 3.2 && closeTime > 2 && closeTime < 5, `opened in ${openTime.toFixed(2)} s and closed in ${closeTime.toFixed(2)}`);
      return `open in ${openTime.toFixed(2)} s, closed in ${closeTime.toFixed(2)} s`;
    });

    test(`${kind.name}: closes within the code’s 7.4 ft·lbf and 30 lbf as it is set to start`, () => {
      const doors = fitted(kind);
      doors.cycle();
      settle(doors, 14);
      const energy = doors.sim.measures.averageEnergy * FootPounds;
      check(energy > 1 && energy <= 7.37, `${energy.toFixed(1)} ft·lbf at the average closing speed`);
      doors.open();
      doors.advance(4);
      doors.setLightCurtain(false);
      doors.setObstruction('gauge');
      doors.close();
      doors.advance(4);
      const force = doors.sim.measures.gaugeForce * Pounds;
      check(force > 10 && force <= 30, `${force.toFixed(1)} lbf on the gauge`);
      return `${energy.toFixed(1)} ft·lbf, ${force.toFixed(1)} lbf`;
    });
  }

  test('The slow panels go half as far as the fast ones, all the way, and all of them shut', () => {
    const doors = fitted(Entrance.two), m = doors.mechanism;
    let worst = 0;
    doors.cycle();
    for (let k = 0; k < 900; ++k) {
      doors.advance(0.01);
      worst = Math.max(worst, Math.abs(m.car[0] - 2 * m.car[1]), Math.abs(m.hatch[0] - 2 * m.hatch[1]));
    }
    check(worst < 0.004, `a slow panel is ${(worst * 1000).toFixed(1)} mm out of its place`);
    check(Math.abs(m.hatch[1]) < 0.001 && Math.abs(m.car[1]) < 0.001 && m.hatchContact, 'a slow panel is not shut');
    // Covering the opening, shut, and all behind the slow panel open.
    const slowAt = Entrance.two.width - 0.028;
    check(slowAt + Entrance.two.width > Entrance.Opening + 0.0127, 'the two panels do not cover the opening');
    return `within ${(worst * 1000).toFixed(2)} mm`;
  });

  // Something this heavy, brought in too fast, would show here first.
  test('No kind of door arrives hard: the rollers and links are not overworked', () => {
    const said = [];
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism;
      let roller = 0, link = 0;
      doors.cycle();
      for (let k = 0; k < 5000; ++k) {
        doors.advance(0.002);
        roller = Math.max(roller, m.frontForce, m.rearForce);
        link = Math.max(link, Math.abs(m.linkForce));
      }
      check(roller < 520 && link < 420, `${kind.name}: ${(roller * Pounds).toFixed(0)} lbf on a roller, ${(link * Pounds).toFixed(0)} on the link`);
      said.push(`${kind.key} ${(roller * Pounds).toFixed(0)}`);
    }
    return `at most, in lbf: ${said.join(', ')}`;
  });

  test('A hand in the way opens every kind of door again, by the light curtain and without it', () => {
    for (const kind of Entrance.all) for (const curtain of [true, false]) {
      const doors = fitted(kind), m = doors.mechanism;
      doors.setLightCurtain(curtain);
      doors.open();
      doors.advance(3.5);
      doors.close();
      doors.advance(1);
      doors.setObstruction('hand');
      let least = 9;
      for (let k = 0; k < 500 && doors.control.reversals === 0; ++k) doors.advance(0.01);
      check(doors.control.reversals === 1, `${kind.name}: the doors never reversed`);
      for (let k = 0; k < 100; ++k) { doors.advance(0.01); least = Math.min(least, m.car[0]); }
      check(least > kind.hand - 0.02, `${kind.name}: the doors closed to ${(least * Inches).toFixed(2)} in. with a hand there`);
    }
  });

  test('Held by the light curtain, for good or off and on, the doors nudge shut 20 s after it first held them', () => {
    const Hands = { 'left there': () => true, 'in and out': (t) => t % 4 < 2, 'in only as they close': (t, c) => c.state === 'closing' && c.fraction < 0.8 };
    for (const operator of Mechanism.Operators) for (const [how, there] of Object.entries(Hands)) {
      const doors = new Doors(), { control } = (doors.fit('center', 'gal', operator), doors);
      doors.open();
      doors.advance(6);
      doors.close();
      let t = 0, first = null, nudged = null;
      for (; t < 60 && control.state !== 'closed'; t += 0.05) {
        // Once they nudge, the hand is kept clear of them.
        doors.setObstruction(nudged === null && there(t, control) ? 'hand' : 'none');
        doors.advance(0.05);
        if (control.reopen) first ??= t;
        if (control.nudging) nudged ??= t;
      }
      check(nudged - first > 19.5 && nudged - first < 27, `${operator}, a hand ${how}: they nudged ${nudged === null ? 'never' : `after ${(nudged - first).toFixed(1)} s`}`);
      const shut = control.state === 'closed';
      doors.advance(0.5);
      check(shut && doors.sim.doorsProved, `${operator}, a hand ${how}: they did not shut`);
    }
    // Held but a moment, they shut as usual.
    const doors = new Doors();
    doors.open(); doors.advance(6); doors.close();
    doors.setObstruction('hand'); doors.advance(3); doors.setObstruction('none');
    for (let k = 0; k < 100; ++k) { doors.advance(0.1); check(!doors.control.nudging, 'they nudged with the doorway clear'); }
    check(doors.sim.doorsProved, 'they did not shut');
  });

  test('Told to nudge with the doors already closing, they slow down for it, and nothing in the doorway turns them back', () => {
    for (const operator of Mechanism.Operators) {
      const doors = new Doors(), { control } = (doors.fit('center', 'gal', operator), doors), m = doors.mechanism;
      doors.open(); doors.advance(6); doors.close();
      for (let k = 0; k < 400 && !(control.state === 'closing' && m.car[0] < 0.85 * m.entrance.travel); ++k) doors.advance(0.01);
      const before = Math.abs(m.carV[0]), { reversals } = control;
      control.request = 'nudge';
      doors.advance(1);
      const after = Math.abs(m.carV[0]);
      check(control.nudging && after > 0 && after < 0.75 * before, `${operator}: from ${before.toFixed(2)} m/s it went on at ${after.toFixed(2)}`);
      // The light curtain only: nothing for the doors to push against.
      control.configure({ ...control.settings, lightCurtain: true });
      Object.defineProperty(m, 'obstructionIn', { get: () => true, set() {}, configurable: true });
      doors.advance(1);
      check(control.reversals === reversals && control.state === 'closing', `${operator}: the light curtain turned them back`);
      delete m.obstructionIn;
      m.obstructionIn = false;
      doors.advance(12);
      check(doors.sim.doorsProved, `${operator}: they did not shut`);
    }
  });

  test('A locked hoistway door of any kind can’t be pulled open; with the key it can, and the closer shuts it', () => {
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism, { name } = kind;
      doors.moveCar(24);
      doors.advance(8);
      doors.hold('pry', true);
      doors.advance(1.5);
      check(m.hatch[0] * Inches < 0.4, `${name}: pulled ${(m.hatch[0] * Inches).toFixed(2)} in. open`);
      doors.hold('key', true);
      doors.advance(3);
      check(m.hatch[0] * Inches > 18, `${name}: with the key it opened only ${(m.hatch[0] * Inches).toFixed(2)} in.`);
      doors.release();
      doors.advance(9);
      check(m.hatch[0] < 0.001 && m.doorLock, `${name}: the closer did not shut and lock it`);
    }
  });

  // With a retiring cam the door locks as the car is to run.
  const leave = (doors) => {
    if (!doors.mechanism.cam) return;
    doors.setRun(true);
    for (let t = 0; t < 4 && doors.running; t += 0.02) doors.frame(0.02);
  };

  // A hoistway door with the car away, let go of so far open and standing still, and how long its
  // closer takes to shut and lock it.
  const Still = { on: false, frequency: 0, torqueLimit: 0 };
  const alone = (m, open, rates) => {
    const pin = () => rates.forEach((rate, i) => { m.hatch[i] = open * rate; m.hatchV[i] = 0; });
    m.reset();
    m.z = m.zTarget = 0.3;
    for (const [key, steps] of [[true, 3000], [false, 3000]]) { m.key = key; for (let k = 0; k < steps; ++k) { pin(); m.step(1e-4, Still); } }
    let t = 0;
    for (; t < 9 && !(m.doorLock && m.hatchContact && m.hatch[0] < 0.001); t += 1e-4) m.step(1e-4, Still);
    return t;
  };
  const Ajar = [0.002, 0.005, 0.01, 0.03];
  for (const kind of Entrance.all)
    test(`${kind.name}: with the weakest closer and with the strongest it runs as it should, and the closer alone shuts and locks it from anywhere`, () => {
      const times = [];
      for (const share of [Closers.Weakest, Closers.Strongest])
        for (const [interlock, operator] of [['gal', 'movfr'], ['e5a', 'movfr'], ['gal', 'monxt'], ['block', 'master']]) {
          const doors = new Doors(), m = doors.mechanism, what = `${operator}, ${interlock}, ${share}`;
          doors.fit(kind.key, interlock, operator);
          m.hangCloser(share);
          doors.cycle();
          let widest = 0;
          for (let t = 0; t < 16 && doors.running; t += 0.02) { doors.frame(0.02); widest = Math.max(widest, m.hatch[0]); }
          leave(doors);
          check(doors.sim.doorsProved && !doors.running && widest > 0.97 * m.entrance.bumper, `${what}: it opened to ${(widest * Inches).toFixed(1)} in., and did not finish locked`);
          check(doors.control.stalls === 0 && doors.control.reversals === 0, `${what}: it stalled or turned back`);
          for (const open of [...Ajar, kind.bumper - 0.005]) {
            const t = alone(m, open, [1, kind.panels > 1 ? 1 / kind.ratio : 0]);
            check(t < 9, `${what}: let go ${(open * Inches).toFixed(2)} in. open it stayed at ${(m.hatch[0] * Inches).toFixed(2)}`);
            if (open > 0.1) times.push(t);
          }
        }
      const strong = times.length / 2;
      check(times[0] > 1.4 * times[strong], `no slower with the weakest: ${times}`);
      return `from wide open in ${times[0].toFixed(1)} s or ${times[strong].toFixed(1)}`;
    });

  test('Its own closer stays when it is adjusted, hung otherwise or reset', () => {
    const doors = new Doors(), m = doors.mechanism, { closerShut } = m, share = () => m.closerShut / closerShut;
    m.hangCloser(1.3);
    doors.set('closer', 1.5);
    check(Math.abs(share() - 1.95) < 1e-3, `${share()}`);
    doors.fit('two', 'e5a');
    doors.reset();
    const two = m.closer.pull(0, m.closer.guideFor(1));
    check(Math.abs(m.closerShut / two - 1.3) < 1e-3, `${m.closerShut / two} after a reset`);
  });

  test('Hanging other doors keeps what was adjusted, and brings the rest of its own', () => {
    const doors = new Doors();
    doors.set('nudging', 12);
    doors.open();
    doors.advance(1);
    doors.setEntrance('two');
    check(doors.mechanism.car[0] === 0 && doors.sim.doorsProved, 'the doors are not shut');
    check(doors.get('nudging') === 12, 'the nudging speed was lost');
    check(doors.get('highOpen') === 32 && doors.get('highClose') === 18, 'the two-speed doors run at the center-opening ones’ speeds');
    doors.setEntrance('center');
    check(doors.get('nudging') === 12 && doors.get('highOpen') === 45, 'back again, the settings are not as they were');
    doors.reset();
    check(doors.mechanism.entrance.key === 'center' && doors.get('nudging') === 9, 'reset kept a setting');
  });

  test('The MOVFR’s cams change the speed where its manual sets them', () => {
    const said = [];
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism, seen = {};
      for (const way of ['open', 'close']) {
        doors[way]();
        let zone = '';
        for (let k = 0; k < 6000 && (k < 1100 || doors.control.state === (way === 'open' ? 'opening' : 'closing')); ++k) {
          doors.advance(1e-3);
          if (doors.control.zone !== zone) seen[`${way} ${(zone = doors.control.zone)}`] = m.car[0] * Inches;
        }
      }
      // How far open the car door is at each change.
      const full = kind.travel * Inches;
      near(seen['open HSO'], 0.5, 0.12, `${kind.name}: out of slow start opening`);
      near(seen['open MSO'], 0.75 * full, 0.15, `${kind.name}: to medium speed opening`);
      near(full - seen['open FSO'], 4, 0.15, `${kind.name}: final speed opening, from open,`);
      near(seen['close FSC'], 4, 0.3, `${kind.name}: final speed closing`);
      said.push(`${kind.key} ${['open HSO', 'open MSO', 'open FSO', 'close FSC'].map((k) => seen[k].toFixed(1)).join('/')}`);
    }
    return said.join(', ');
  });

  test('The Master type’s arms have the door go as the MOVFR’s do, and whatever couples the doors works with it', () => {
    const degrees = 180 / Math.PI, said = [];
    for (const kind of Entrance.all) {
      const m = new Mechanism(), gal = new Mechanism();
      m.fit(kind.key, 'gal', 'master');
      gal.fit(kind.key, 'gal', 'movfr');
      for (const arm of m.arms) {
        for (const name of ['hubDown', 'hubAt', 'lower', 'clutchLink']) check(arm[name] === gal.arms[0][name], `${kind.key}: its ${name} is another`);
        near(arm.turn(0).door, 0, 1e-6, `${kind.key}: the door shut`);
        near(arm.turn(m.psiOpen).door * Inches, kind.travel * Inches, 0.02, `${kind.key}: the door open`);
        for (let psi = 0.02; psi < m.psiOpen; psi += 0.1) {
          const d = 1e-6, a = { ...arm.turn(psi - d) }, b = { ...arm.turn(psi + d) }, here = arm.turn(psi);
          check(Math.abs((b.door - a.door) / (2 * d) - here.doorRate) < 1e-6 && Math.abs((b.angle - a.angle) / (2 * d) - here.angleRate) < 1e-5, `${kind.key}: the rates are wrong at ${psi.toFixed(2)}`);
        }
      }
      for (let share = 0.1; share < 1; share += 0.1) near(m.arms[0].turn(share * m.psiOpen).door * Inches, gal.arms[0].turn(share * gal.psiOpen).door * Inches, 0.8, `${kind.key}: ${share.toFixed(1)} of the way round`);
      check(m.psiOpen < m.arms[0].most - 0.1, `${kind.key}: the crank is near its dead point, open`);
      for (const interlock of Mechanism.Interlocks) {
        const doors = new Doors();
        doors.fit(kind.key, interlock, 'master');
        doors.cycle();
        let widest = 0;
        for (let t = 0; t < 16 && doors.running; t += 0.02) { doors.frame(0.02); widest = Math.max(widest, doors.mechanism.hatch[0]); }
        leave(doors);
        check(doors.sim.doorsProved && widest > 0.97 * kind.bumper && doors.control.stalls === 0, `${kind.key}, ${interlock}: it opened to ${(widest * Inches).toFixed(1)} in., with ${doors.control.stalls} stalls`);
      }
      said.push(`${kind.key} ${(m.psiOpen * degrees).toFixed(0)}° round`);
    }
    return said.join(', ');
  });

  test('The operator’s arms come to the lengths in GAL’s tables for 42 in. openings', () => {
    const degrees = 180 / Math.PI, said = [];
    for (const [kind, hub, link, entrance] of [['clutch', 15, 29.375, 'center'], ['driven', 15, 29.375, 'center'], ['side', 19, 34.375, 'single']]) {
      const m = new Mechanism(), arm = new DriveArm(kind);
      m.fit(entrance);
      near(arm.hubDown * Inches, hub, 0.3, `${kind}: the hub below the top of the opening`);
      near(arm.link * Inches, link, 0.1, `${kind}: the connecting link`);
      near(arm.turn(0).angle * degrees, 20, 0.01, `${kind}: the clutch link, shut,`);
      const open = arm.turn(m.psiOpen);
      check(Math.abs(open.angle * degrees) < 10, `${kind}: the clutch link, open, is ${(open.angle * degrees).toFixed(1)}° from level`);
      near(open.door * Inches, m.entrance.travel * Inches, kind === 'driven' ? 0.25 : 0.01, `${kind}: the door open`);
      check(open.door >= m.entrance.travel - 0.0127, `${kind}: its door does not clear the opening`);
      near(arm.turn(arm.turned(0.3)).door, 0.3, 1e-9, `${kind}: the door put at 0.3 m`);
      // The rates against the places themselves.
      for (let psi = 0.02; psi < m.psiOpen; psi += 0.1) {
        const d = 1e-6, a = { ...arm.turn(psi - d) }, b = { ...arm.turn(psi + d) }, here = arm.turn(psi);
        check(Math.abs((b.door - a.door) / (2 * d) - here.doorRate) < 1e-6 && Math.abs((b.angle - a.angle) / (2 * d) - here.angleRate) < 1e-5, `${kind}: the rates are wrong at ${psi.toFixed(2)}`);
      }
      said.push(`${kind} hub ${(arm.hubDown * Inches).toFixed(1)}, link ${(arm.link * Inches).toFixed(2)} in.`);
    }
    return said.join('; ');
  });
}
