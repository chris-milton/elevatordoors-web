'use strict';

{
  const results = [];
  const test = (name, body) => {
    try {
      const note = body();
      results.push({ name, ok: true, note: note || '' });
    } catch (error) {
      results.push({ name, ok: false, note: error.message });
    }
  };
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const inches = 39.3701;

  // How far each reading may stray from the recording. Both run the same
  // arithmetic in doubles, so only the last digits of a sine should differ;
  // the recording itself is kept to eight figures.
  const Slack = {
    psi: 1e-6, car0: 1e-6, car1: 1e-6, hatch0: 1e-6, hatch1: 1e-6, r: 1e-6, grip: 1e-5, u: 1e-6, z: 1e-9, frequency: 1e-5,
    motorTorque: 1e-3, linkForce: 0.5, frontForce: 0.5, rearForce: 0.5, energy: 1e-3, needle: 1e-2,
  };

  const act = (sim, what, value) => {
    const m = sim.mechanism, c = sim.control, on = value !== 0;
    if (['open', 'close', 'nudge'].includes(what)) c.request = what;
    else if (what === 'hand' || what === 'gauge') m.setObstruction(what);
    else if (what === 'clear') m.setObstruction('none');
    else if (['pry', 'key', 'push'].includes(what)) m[what] = on;
    else if (what === 'car') m.setCarTarget(value);
    else if (what === 'power') sim.power = on;
    else if (what === 'debris' || what === 'stickyLock') m.configure({ ...m.settings, [what]: on });
    else if (what === 'lightCurtain') c.configure({ ...c.settings, lightCurtain: on });
    else if (what in m.settings) m.configure({ ...m.settings, [what]: value });
    else if (what in c.settings) c.configure({ ...c.settings, [what]: value });
    else throw new Error('unknown act ' + what);
  };

  for (const s of Recorded.scenarios) {
    test(`Matches the Windows app (${s.equipment}): ${s.name}`, () => {
      const sim = new Simulation();
      sim.mechanism.setEquipment(s.equipment);
      sim.reset();
      let next = 0, worst = 0, worstAt = '';
      for (let k = 0; k < s.samples.length; ++k) {
        for (let tick = 10 * k; tick < 10 * k + 10; ++tick) {
          for (; next < s.acts.length && s.acts[next][0] === tick; ++next) act(sim, s.acts[next][1], s.acts[next][2]);
          sim.advance(0.01);
        }
        const m = sim.mechanism, c = sim.control;
        const at = `at ${((k + 1) / 10).toFixed(1)} s`;
        const [state, zone, flags, ...want] = s.samples[k];
        check(c.state === state && c.zone === zone, `${at}: ${c.state} in ${c.zone}, not ${state} in ${zone}`);
        const seen = 1000 + 100 * m.doorLock + 10 * m.gateSwitch + 1 * m.restricted;
        check(seen === flags, `${at}: contacts ${seen}, not ${flags}`);
        const got = [m.psi, m.car[0], m.car[1], m.hatch[0], m.hatch[1], m.r, m.grip, m.u, m.z, c.frequency, m.motorTorque, m.linkForce,
                     m.frontForce, m.rearForce, m.kineticEnergy, sim.needle];
        Recorded.columns.forEach((column, i) => {
          const off = Math.abs(got[i] - want[i]) / (Slack[column] + 1e-7 * Math.abs(want[i]));
          if (off > worst) { worst = off; worstAt = `${column} ${at}: ${got[i]}, recorded ${want[i]}`; }
        });
      }
      check(worst <= 1, worstAt);
      for (const [name, want] of Object.entries(s.measures))
        check(Math.abs(sim.measures[name] - want) < 1e-3 * Math.max(1, Math.abs(want)), `${name} ${sim.measures[name]}, recorded ${want}`);
      check(sim.control.reversals === s.reversals, `${sim.control.reversals} reversals, recorded ${s.reversals}`);
      return `worst ${(100 * worst).toFixed(1)} % of the slack allowed`;
    });
  }

  // The page's own logic.
  const until = (doors, limit, done) => {
    for (let t = 0; t < limit; t += 0.02) {
      if (done()) return true;
      doors.frame(0.02);
    }
    return done();
  };

  for (const equipment of ['gal', 'otis']) {
    test(`A cycle opens, dwells, closes, locks and comes to rest (${equipment})`, () => {
      const doors = new Doors();
      doors.setEquipment(equipment);
      doors.cycle();
      check(doors.command === 'cycle', 'the command is not a cycle');
      check(until(doors, 6, () => doors.control.state === 'open'), 'never opened');
      check(until(doors, 12, () => !doors.running), 'never came to rest');
      check(doors.sim.doorsProved && doors.command === 'close', 'not closed and locked');
      check(doors.sim.measures.closeTime > 0, 'the close was not timed');
    });
  }

  test('Fitting the other interlock shuts the doors and keeps the settings', () => {
    const doors = new Doors();
    doors.set('highOpen', 60);
    doors.open();
    until(doors, 3, () => false);
    doors.setEquipment('otis');
    check(doors.mechanism.car[0] === 0 && doors.sim.doorsProved, 'the doors are not shut');
    check(doors.get('highOpen') === 60, 'the opening speed was lost');
    doors.reset();
    check(doors.mechanism.equipment === 'otis' && doors.get('highOpen') === 45, 'reset lost the interlock or kept the setting');
  });

  test('The Otis gripping roller holds the hoistway door to the car door without play', () => {
    const doors = new Doors();
    doors.setEquipment('otis');
    doors.open();
    let least = 1, most = -1;
    until(doors, 5, () => {
      const m = doors.mechanism;
      // Once the lever is over center on its stop, all the way open.
      if (m.hatch[0] > 0.06) {
        least = Math.min(least, m.car[0] - m.hatch[0]);
        most = Math.max(most, m.car[0] - m.hatch[0]);
      }
      return false;
    });
    check(doors.mechanism.grip < 0.01, 'the lever is not on its stop');
    check((most - least) * inches < 1 / 16, `the door has ${((most - least) * inches).toFixed(3)} in. of play`);
    const before = doors.mechanism.hatch[0];
    doors.hold('pry', true);
    until(doors, 1, () => false);
    check((doors.mechanism.hatch[0] - before) * inches < 1 / 32, 'prying moved it');
    return `${((most - least) * inches).toFixed(3)} in. of play`;
  });

  test('Pause holds the doors, and slow motion runs them at a fifth', () => {
    const doors = new Doors();
    doors.open();
    until(doors, 0.5, () => false);
    doors.setPaused(true);
    const at = doors.sim.time;
    doors.frame(0.02);
    check(doors.sim.time === at, 'ran on while paused');
    doors.setPaused(false);
    doors.setSlow(true);
    doors.frame(0.05);
    check(Math.abs(doors.sim.time - at - 0.01) < 1e-6, 'slow motion ran at the wrong speed');
  });

  test('The car moves in half inches and comes back level', () => {
    const doors = new Doors();
    doors.moveCar(7);
    doors.moveCar(-6);
    check(Math.abs(doors.mechanism.zTarget * inches - 0.5) < 1e-6, 'not half an inch up');
    doors.moveCar(-1);
    check(doors.mechanism.zTarget === 0, 'not level');
  });

  ClutchTests(test, check);
  ShapeTests(test, check);

  const failed = results.filter((r) => !r.ok).length;
  document.getElementById('summary').textContent = failed ? `${failed} of ${results.length} failed` : `All ${results.length} passed`;
  document.getElementById('results').append(...results.map((r) => {
    const li = document.createElement('li');
    li.className = r.ok ? 'pass' : 'fail';
    li.textContent = `${r.ok ? '✓' : '✗'} ${r.name}${r.note ? ': ' + r.note : ''}`;
    return li;
  }));
}
