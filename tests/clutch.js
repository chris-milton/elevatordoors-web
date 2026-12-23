'use strict';

// The LWZ-2, held to what GAL's manual says of it: what each part has done by
// every quarter inch of the car door's travel, how its cam is set, and what its
// zone lock does away from a landing.
function ClutchTests(test, check) {
  const Inches = 39.3701;
  const near = (value, want, slack, what) => check(Math.abs(value - want) <= slack, `${what} is ${value.toFixed(3)}, not ${want}`);
  // What the clutch is doing, in inches: how far the close vane reaches past
  // the rollers' faces, and how far its locking bracket has dropped.
  const look = (m) => ({
    car: m.car[0] * Inches, hatch: m.hatch[0] * Inches, roller: m.u * Inches, locked: m.doorLock, hooked: m.hookEngagement > 0,
    lap: (Clutch.edgeOut(m.clutch.swing) - Clutch.RollerFaceOut) * Inches, tab: m.clutch.tab * Inches, out: m.clutch.sensingOut * Inches,
    onRoller: m.car[0] - m.clutch.camOut < Clutch.TabLead + Clutch.LockRoller, caught: m.restricted,
  });
  // One way across, read as the car door passes each place.
  function pass(way, places, change = {}) {
    const doors = new Doors(), out = {}, m = doors.mechanism;
    m.configure({ ...m.settings, ...change });
    doors.sim.reset();
    doors.open();
    if (way === 'closing') {
      doors.advance(4);
      doors.close();
    }
    const left = [...places].sort((a, b) => (way === 'closing' ? b - a : a - b));
    let edge = 0;
    for (let k = 0; k < 6000 && left.length; ++k) {
      doors.advance(1e-3);
      edge = Math.max(edge, m.clutch.edgeForce);
      while (left.length && (way === 'closing' ? m.car[0] * Inches <= left[0] : m.car[0] * Inches >= left[0])) out[left.shift()] = look(m);
    }
    check(!left.length, `the car door never reached ${left[0]} in.`);
    if (way === 'closing') doors.advance(2);
    return Object.assign(out, { edge, doors });
  }

  test('The LWZ-2 opening: rollers, interlock, close vane and zone lock, by the manual’s quarter inches', () => {
    const s = pass('opening', [0.02, 0.25, 0.51, 0.75, 1, 1.15]);
    check(s[0.02].locked && s[0.02].lap < -0.3 && s[0.02].out < 0.01, 'it does not start locked, the close vane back');
    check(s[0.25].hooked && s[0.25].roller < 0.03 && s[0.25].hatch < 0.02, 'at 1/4 in. the sensing vane is past touching its roller');
    check(!s[0.51].hooked && !s[0.51].locked, 'at 1/2 in. the interlock is not released');
    check(s[0.51].hatch < 0.03 && s[0.51].lap < -0.1, 'at 1/2 in. the hoistway door has moved, or the close vane is at the rollers');
    near(s[0.75].hatch, 0.25, 0.09, 'at 3/4 in. the hoistway door');
    check(s[0.75].lap > -0.05 && s[0.75].onRoller, `at 3/4 in. the close vane is ${s[0.75].lap.toFixed(3)} in. past the rollers’ faces`);
    near(s[1].hatch, 0.5, 0.09, 'at 1 in. the hoistway door');
    check(s[1].lap > 0.3 && !s[1].onRoller && s[1].tab < 0.05, 'at 1 in. the clutch is not engaged, or the bracket has dropped');
    check(s[1.15].lap > 0.6, 'the close vane is not all the way out by 1 1/8 in.');
    return `the hoistway door ${s[0.75].hatch.toFixed(2)} in. at 3/4, ${s[1].hatch.toFixed(2)} in. at 1`;
  });

  test('The LWZ-2 closing: the bracket is back on its roller, then the close vane draws back, then the doors lock', () => {
    const s = pass('closing', [1.2, 0.75, 0.625, 0.4, 0.1]);
    check(s[1.2].lap > 0.6 && !s[1.2].caught, 'the clutch is not engaged on the way in');
    check(s[0.75].onRoller && s[0.75].lap < 0.2 && s[0.75].tab < 0.05, 'at 3/4 in. the bracket is not up on its roller');
    check(s[0.625].lap < 0, 'at 5/8 in. the close vane is still between the rollers');
    check(s[0.4].hatch < 0.05, 'the hoistway door is not shut before the car door');
    check(!s[0.4].locked && s[0.1].hooked, 'the interlock did not lock as the sensing vane let go');
    check(s.doors.sim.doorsProved && s.doors.sim.atRest, 'it did not finish locked and at rest');
    check(s.edge === 0, 'the close vane struck the end of a roller');
  });

  test('Its clutch cam is set as the manual has it: 1/8 in. short of the rollers, the car door 5/8 in. from closed', () => {
    const at = (kind, inches) => {
      const arm = new DriveArm(kind);
      arm.turn(arm.turned(inches / Inches));
      return (Clutch.edgeOut(Math.max(0, Clutch.camSwing(DriveArm.LinkShut - arm.angle - arm.camSet))) - Clutch.RollerFaceOut) * Inches;
    };
    const set = ['clutch', 'side'].map((kind) => at(kind, 0.625));
    for (const v of set) near(v, -0.125, 0.012, 'the close vane past the rollers’ faces');
    return `${set.map((v) => (-v).toFixed(3)).join(' and ')} in., on center- and side-opening doors`;
  });

  test('Turning the clutch cam down draws the close vane back sooner, and too far up it strikes a roller', () => {
    const [up, set, down] = [-3, 0, 3].map((clutchCam) => pass('closing', [0.75], { clutchCam }));
    check(down[0.75].lap < set[0.75].lap - 0.05 && set[0.75].lap < up[0.75].lap - 0.05, 'the cam makes no odds');
    const early = pass('opening', [2], { clutchCam: -4 });
    check(early.edge > 5, 'set far up, the close vane never touched the end of a roller');
    return `past the rollers’ faces at 3/4 in.: ${[up, set, down].map((s) => s[0.75].lap.toFixed(2)).join(', ')} in.`;
  });

  test('Away from a landing the zone lock catches the car door about 7/8 in. open, and lets it close', () => {
    const doors = new Doors(), m = doors.mechanism;
    const caught = [];
    for (const steps of [-12, 12, 24]) {
      doors.moveCar(steps);
      doors.advance(8);
      doors.open();
      doors.advance(2.5);
      check(m.restricted && m.doorLock, `${m.zTarget * Inches} in. off level it was not caught, or the hoistway door unlocked`);
      caught.push(m.car[0] * Inches);
      near(m.car[0] * Inches, 0.9, 0.08, 'the car door');
      doors.close();
      doors.advance(3);
      check(!m.restricted && doors.sim.doorsProved, 'it did not close again');
      doors.levelCar();
      doors.advance(8);
    }
    doors.cycle();
    let ever = false;
    for (let k = 0; k < 800; ++k) {
      doors.advance(0.01);
      ever = ever || m.restricted;
    }
    check(!ever && doors.sim.measures.openTime > 0 && doors.sim.doorsProved, 'at the landing the zone lock caught the door');
    return `held at ${caught.map((v) => v.toFixed(2)).join(', ')} in.`;
  });

  test('Pushed by hand with the power off, the zone lock holds away from a landing and not at one', () => {
    for (const [steps, most] of [[12, 1], [0, 99]]) {
      const doors = new Doors(), m = doors.mechanism;
      doors.moveCar(steps);
      doors.advance(8);
      doors.setPower(false);
      doors.hold('push', true);
      doors.advance(3);
      check(steps ? m.restricted && m.car[0] * Inches < most : !m.restricted && m.car[0] * Inches > 12, `pushed ${(m.car[0] * Inches).toFixed(2)} in. open`);
    }
  });

  // The hoistway door unlocked and slid open from the landing, the car door
  // shut; then a hand on the sensing vane, and the hoistway door let go.
  const reachIn = (steps, power = true) => {
    const doors = new Doors(), m = doors.mechanism;
    doors.moveCar(steps);
    doors.advance(8);
    if (!power) doors.setPower(false);
    check(!doors.reachIn(true) && !m.reaching, 'a hand reached in through a shut hoistway door');
    doors.hold('key', true);
    doors.hold('pry', true);
    doors.advance(2);
    check(m.car[0] < 0.001 && m.hatch[0] * Inches > 20, 'the hoistway door did not open by itself');
    const letGo = () => { doors.release(); doors.advance(3); };
    return { doors, m, letGo };
  };

  test('A hand through the open hoistway door lifts the zone lock, at a landing and away from one', () => {
    for (const steps of [0, 12, -12, 24]) {
      const { doors, m, letGo } = reachIn(steps);
      check(doors.reachIn(true), 'the hand could not reach in');
      doors.advance(0.3);
      letGo();
      near(m.hatch[0] * Inches, 12, 0.15, 'the hoistway door, on the arm,');
      check(m.handOnVane && m.clutch.sensingOut < 0.0005 && doors.sim.atRest, 'the hand is not holding the vane back');
      doors.open();
      let ever = false;
      for (let k = 0; k < 400; ++k) {
        doors.advance(0.01);
        ever = ever || m.restricted;
      }
      check(!ever && m.car[0] * Inches > 21, `${steps / 2} in. off level the car door opened only ${(m.car[0] * Inches).toFixed(2)} in.`);
      // At the landing the clutch has taken the hoistway door along, and the
      // hand is out of the way.
      check(steps ? m.reaching && m.hatch[0] * Inches < 12.1 : !m.reaching && m.hatch[0] * Inches > 20, 'the hoistway door is not where it should be');
      doors.reachIn(false);
      doors.advance(4);
      if (steps) check(m.doorLock && m.hatch[0] < 0.001, 'the hoistway door did not shut and lock once the arm was out');
      doors.close();
      doors.advance(6);
      check(doors.sim.doorsProved && doors.sim.atRest && !m.restricted, 'the doors did not close and lock again');
    }
  });

  test('Caught first, the car door is freed by hand, and opens when asked again', () => {
    for (const steps of [0, 12]) {
      const { doors, m } = reachIn(steps);
      doors.open();
      doors.advance(2.5);
      check(m.restricted && doors.control.state === 'stalled', 'with the rollers gone the zone lock did not catch');
      check(doors.reachIn(true), 'the hand could not reach in');
      doors.advance(0.4);
      check(!m.restricted && m.handOnVane, 'the hand did not lift it');
      doors.open();
      doors.advance(3);
      check(m.car[0] * Inches > 21 && doors.control.state === 'open', `it opened to ${(m.car[0] * Inches).toFixed(2)} in.`);
    }
  });

  test('With the power off, the same by hand alone; letting go too soon, it catches', () => {
    const free = reachIn(12, false);
    free.doors.reachIn(true);
    free.letGo();
    free.doors.hold('push', true);
    free.doors.advance(3);
    check(free.m.car[0] * Inches > 21 && !free.m.restricted, 'the car door was held');
    const early = reachIn(12, false);
    early.doors.reachIn(true);
    early.doors.advance(0.5);
    early.doors.reachIn(false);
    early.doors.advance(0.3);
    early.doors.hold('push', true);
    early.doors.advance(3);
    check(early.m.restricted && early.m.car[0] * Inches < 1, 'the zone lock did not catch');
  });

  test('Doors standing open when the car leaves: the hoistway door shuts and locks behind it', () => {
    const doors = new Doors(), m = doors.mechanism;
    doors.open();
    doors.advance(3);
    doors.moveCar(12);
    doors.advance(8);
    check(m.car[0] * Inches > 21 && m.hatch[0] < 0.001 && m.doorLock, 'the hoistway door is still open');
    doors.close();
    doors.advance(5);
    check(m.car[0] < 0.001 && doors.sim.atRest, 'the car door did not close');
  });

  test('Hands, faults and worn settings leave the clutch sound', () => {
    const runs = {
      'no closer': (d) => d.set('closer', 0), 'fast and heavy': (d) => { d.set('highOpen', 70); d.set('highClose', 50); d.set('hatchWeight', 2); d.set('carWeight', 0.5); },
      'cam up': (d) => d.set('clutchCam', -4), 'cam down': (d) => d.set('clutchCam', 4), 'stiff': (d) => d.set('friction', 2),
    };
    for (const [what, set] of Object.entries(runs)) for (const kind of ['center', 'single', 'two']) {
      const doors = new Doors(), name = `${what}, ${kind}`;
      doors.setEntrance(kind);
      set(doors);
      doors.cycle();
      let most = 0;
      for (let k = 0; k < 1400; ++k) {
        doors.advance(0.01);
        most = Math.max(most, doors.mechanism.frontForce, doors.mechanism.rearForce, doors.mechanism.clutch.edgeForce);
      }
      // Without its closer a heavy side-opening door may stop just short, once
      // the clutch has let it go: what the closer is for.
      // And with its cam far up the close vane is not drawn back in time, and
      // jams on its roller with the car door 1/4 in. from shut.
      const m = doors.mechanism;
      const ajar = kind !== 'center' && ((what === 'no closer' && m.hatch[0] * Inches < 0.5) || (what === 'cam up' && m.car[0] * Inches < 0.4 && m.rearForce > 100));
      check(doors.control.state === 'closed' && (doors.sim.doorsProved || ajar), `${name}: it finished ${doors.control.state}, ${doors.sim.doorsProved ? '' : 'not '}locked`);
      check(most < 3000, `${name}: ${most.toFixed(0)} N on a roller`);
    }
  });
}
