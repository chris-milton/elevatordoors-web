'use strict';

// The GAL MONXT, its NXT clutch and the interlocks of both doors: the order in
// which they unlock and lock, that neither door opens where it shouldn't, that
// nothing holds them up for good, and that the MOVFR comes back as it was.
function MonxtTests(test, check) {
  const Inches = 39.3701;
  const fitted = (kind = Entrance.center, change = {}) => {
    const doors = new Doors();
    doors.fit(kind.key, 'gal', 'monxt');
    for (const [name, value] of Object.entries(change)) doors.set(name, value);
    return doors;
  };
  const inch = (v) => (v * Inches).toFixed(2);
  // Whether they still open all the way, and close, lock and come to rest.
  const works = (doors, name) => {
    const m = doors.mechanism;
    doors.open();
    doors.advance(5);
    check(m.hatch[0] > m.entrance.travel - 0.0137, `${name}: opened only ${inch(m.hatch[0])} in.`);
    doors.close();
    doors.advance(7);
    check(doors.sim.doorsProved && m.gateSwitch && m.car[0] < 0.002, `${name}: did not close and lock, ${inch(m.car[0])} in. open`);
  };

  for (const kind of Entrance.all) test(`The MONXT opening: the hoistway door unlocks, then the car door, then both move; closing, the other way about (${kind.name})`, () => {
    const doors = fitted(kind), m = doors.mechanism, b = m.belt, at = {};
    check(doors.sim.doorsProved && m.gateSwitch, 'not locked to begin with');
    doors.open();
    for (let k = 1; k < 1500 && !at.moved; ++k) {
      doors.advance(1e-3);
      const t = k / 1000;
      at.broke ??= m.doorLock ? undefined : t;
      at.clear ??= m.hookEngagement ? undefined : t;
      at.parted ??= m.gateSwitch ? undefined : t;
      at.lifted ??= b.seated ? undefined : t;
      at.moved ??= m.hatch[0] > 0.002 ? t : undefined;
    }
    check(at.broke < at.clear && at.clear < at.parted && at.parted < at.lifted && at.lifted < at.moved, JSON.stringify(at));
    check(Math.abs((b.belt - m.car[0]) - Nxt.Slack) < 0.0015 && b.held[0], `the belt is ${inch(b.belt - m.car[0])} in. ahead, and the locking arm ${b.held[0] ? 'has' : 'hasn’t'} the lever`);
    let apart = 0;
    for (let k = 0; k < 500; ++k) { doors.advance(0.01); apart = Math.max(apart, Math.abs(m.car[0] - m.hatch[0])); }
    check(apart < 0.004, `the doors were ${inch(apart)} in. apart`);
    check(doors.control.state === 'open' && m.hatch[0] > kind.travel - 0.0137, `open only ${inch(m.hatch[0])} in.`);
    doors.close();
    const back = {};
    for (let k = 1; k < 7000 && !back.locked; ++k) {
      doors.advance(1e-3);
      const t = k / 1000;
      back.shut ??= m.car[0] < 0.0016 && m.hatch[0] < 0.0016 ? t : undefined;
      back.made ??= m.gateSwitch ? t : undefined;
      back.locked ??= m.doorLock ? t : undefined;
    }
    check(back.shut <= back.made && back.made < back.locked, `closing: ${JSON.stringify(back)}`);
    doors.advance(2.5);
    check(doors.sim.doorsProved && m.gateSwitch && doors.sim.atRest && b.lever[0] > Nxt.Turn - 0.01, 'not locked, folded and at rest');
    const { openTime, closeTime, averageEnergy, peakEnergy } = doors.sim.measures;
    check(openTime < 3.6 && closeTime < 5, `open in ${openTime.toFixed(2)} s, closed in ${closeTime.toFixed(2)} s`);
    check(averageEnergy < 10 && peakEnergy < 23, `${averageEnergy.toFixed(1)} J closing, ${peakEnergy.toFixed(1)} at most`);
    // And what it takes to hold them from closing.
    doors.open();
    doors.advance(4);
    doors.setLightCurtain(false);
    doors.setObstruction('gauge');
    doors.close();
    doors.advance(6);
    check(doors.sim.measures.gaugeForce > 20 && doors.sim.measures.gaugeForce * 0.224809 <= 30, `${(doors.sim.measures.gaugeForce * 0.224809).toFixed(1)} lbf on the gauge`);
    return `open in ${openTime.toFixed(2)} s, closed in ${closeTime.toFixed(2)} s, ${(averageEnergy * 0.737562).toFixed(1)} ft·lbf, ${(doors.sim.measures.gaugeForce * 0.224809).toFixed(1)} lbf`;
  });

  test('Away from a landing the MONXT leaves the car door locked, with no zone lock, and opens both again back at the floor', () => {
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism;
      doors.moveCar(16);
      doors.advance(4);
      check(!m.inZone, `${kind.name}: eight inches up it is still in the zone`);
      doors.open();
      let most = 0;
      for (let k = 0; k < 400; ++k) { doors.advance(0.01); most = Math.max(most, m.car[0]); }
      check(most * Inches < 0.15 && m.gateSwitch && m.doorLock, `${kind.name}: the car door came ${inch(most)} in. open`);
      check(doors.control.state === 'stalled', `${kind.name}: ${doors.control.state}`);
      doors.close();
      doors.advance(4);
      // Pushed from inside with the power off, it holds too.
      doors.setPower(false);
      doors.hold('push', true);
      for (let k = 0; k < 200; ++k) { doors.advance(0.01); most = Math.max(most, m.car[0]); }
      check(most * Inches < 0.25, `${kind.name}: pushed ${inch(most)} in. open`);
      doors.hold('push', false);
      doors.setPower(true);
      doors.levelCar();
      doors.advance(5);
      works(doors, kind.name);
    }
  });

  test('The car leaving with the MONXT’s doors open: both shut and lock, and open again at the floor', () => {
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism;
      doors.open();
      doors.advance(5);
      doors.moveCar(24);
      doors.advance(9);
      check(m.hatch[0] < 0.002 && m.doorLock, `${kind.name}: the hoistway door did not shut and lock behind it`);
      doors.close();
      doors.advance(7);
      check(m.car[0] < 0.002 && m.gateSwitch, `${kind.name}: the car door did not shut and lock, ${inch(m.car[0])} in.`);
      doors.levelCar();
      doors.advance(6);
      works(doors, kind.name);
    }
  });

  test('Behind the MONXT the hoistway door can’t be pried open; with the key it can, and the closer shuts and locks it', () => {
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism;
      doors.moveCar(24);
      doors.advance(8);
      doors.hold('pry', true);
      doors.advance(1.5);
      check(m.hatch[0] * Inches < 0.25, `${kind.name}: pried ${inch(m.hatch[0])} in. open`);
      doors.hold('key', true);
      doors.advance(3);
      check(m.hatch[0] * Inches > 18, `${kind.name}: with the key, only ${inch(m.hatch[0])} in.`);
      doors.release();
      doors.advance(9);
      check(m.hatch[0] < 0.002 && m.doorLock, `${kind.name}: the closer did not shut and lock it`);
    }
  });

  test('Power lost at any moment of a cycle, and back, the MONXT goes on', () => {
    const doors = fitted(Entrance.center), m = doors.mechanism;
    for (const way of ['open', 'close']) for (const when of [0.1, 0.25, 0.4, 0.6, 1.4, 2.2, 2.6]) {
      if (way === 'close') { doors.open(); doors.advance(4); }
      doors[way]();
      doors.advance(when);
      doors.setPower(false);
      doors.advance(1.5);
      doors.setPower(true);
      doors.close();
      doors.advance(6);
      check(doors.sim.doorsProved && m.gateSwitch, `lost ${when} s into ${way === 'open' ? 'opening' : 'closing'}, they did not close and lock`);
    }
    works(doors, 'after all that');
  });

  test('Turned back at any moment, or with a hand in the way, the MONXT goes on', () => {
    const doors = fitted(Entrance.center), m = doors.mechanism;
    for (let when = 0.1; when < 0.8; when += 0.1) {
      doors.open();
      doors.advance(when);
      doors.close();
      doors.advance(4);
      check(doors.sim.doorsProved && m.gateSwitch, `turned back ${when.toFixed(1)} s into opening, they did not lock`);
      doors.open();
      doors.advance(4);
      doors.close();
      doors.advance(when + 1.9);
      doors.open();
      doors.advance(4);
      check(m.hatch[0] > m.entrance.travel - 0.0137, `turned back ${(when + 1.9).toFixed(1)} s into closing, they opened only ${inch(m.hatch[0])} in.`);
      doors.close();
      doors.advance(5);
    }
    for (const curtain of [true, false]) {
      doors.setLightCurtain(curtain);
      doors.setObstruction('hand');
      doors.cycle();
      doors.advance(3.6);
      let opened = 0;
      for (let k = 0; k < 500; ++k) { doors.advance(0.01); opened = Math.max(opened, m.hatch[0]); }
      check(opened > m.entrance.travel - 0.02, `${curtain ? 'with' : 'without'} the light curtain a hand did not open them`);
      doors.setObstruction('none');
      doors.close();
      doors.advance(7);
    }
    works(doors, 'after the hand');
  });

  test('A gummed-up keeper, or grit in the sill, keeps the MONXT’s hoistway door from proving locked; cleaned, it locks', () => {
    for (const fault of ['stickyLock', 'debris']) {
      const doors = fitted(Entrance.single), m = doors.mechanism;
      doors.setFault(fault, true);
      doors.cycle();
      doors.advance(12);
      check(!m.doorLock, `${fault}: it locked all the same`);
      doors.setFault(fault, false);
      doors.advance(3);
      works(doors, fault);
    }
  });

  test('The release roller’s stop screw shares the MONXT’s movement between the two keepers; too far either way one stays locked, and back again all is well', () => {
    const lifts = (rollerStop) => {
      const doors = fitted(Entrance.center, { rollerStop }), m = doors.mechanism;
      doors.open();
      doors.advance(4);
      const out = { doors, open: m.hatch[0], hatch: m.hookLift, car: m.belt.lift, state: doors.control.state, unlocked: [!m.hookEngagement, !m.belt.seated] };
      return out;
    };
    const set = lifts(0), farther = lifts(0.002), nearer = lifts(-0.001);
    check(farther.hatch > set.hatch + 0.004 && farther.car <= set.car + 1e-4, 'out: the hoistway keeper does not lift more, or the car door’s does');
    check(lifts(0.005).car < set.car - 0.001, 'farther out: the car door’s keeper does not lift less');
    check(nearer.hatch < set.hatch - 0.002 && nearer.car >= set.car, 'in: the hoistway keeper does not lift less');
    for (const [stop, locked] of [[-0.0025, 0], [0.0065, 1]]) {
      const { doors, open, state, unlocked } = lifts(stop);
      check(open * Inches < 0.3 && state === 'stalled' && !unlocked[locked], `at ${inch(stop)} in. they opened ${inch(open)} in., ${state}`);
      doors.set('rollerStop', 0);
      doors.close();
      doors.advance(4);
      works(doors, 'set right');
    }
  });

  test('Changing the operator leaves the doors shut, and gives each its own settings back', () => {
    const doors = new Doors(), m = doors.mechanism;
    doors.setInterlock('e5a');
    doors.set('highClose', 12);
    const before = JSON.stringify(doors.control.settings);
    doors.open();
    doors.advance(1);
    doors.setOperator('monxt');
    check(m.belt && m.interlock === 'nxt' && m.car[0] === 0 && doors.sim.doorsProved, 'not shut and locked');
    check(doors.get('highOpen') === BeltControl.defaults(m).highOpen, 'the speeds are not the MONXT’s');
    doors.set('highOpen', 1000);
    check(doors.get('highOpen') === doors.limits('highOpen')[2], 'the limits are not the MONXT’s');
    doors.setEntrance('two');
    check(m.belt && m.entrance.key === 'two' && m.coupled === 'e5a', 'other doors lost the operator, or forgot the interlock');
    doors.reset();
    check(m.belt && doors.get('highOpen') === BeltControl.defaults(m).highOpen, 'reset changed the operator, or left the speeds');
    doors.setEntrance('center');
    doors.setOperator('movfr');
    check(!m.belt && m.interlock === 'e5a' && JSON.stringify(doors.control.settings) === before, 'the MOVFR did not come back as it was');
    doors.setOperator('monxt');
    works(doors, 'fitted again');
  });
}
