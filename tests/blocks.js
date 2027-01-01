'use strict';

// The Westinghouse E5A and its fixed vane: the order in which it unlocks and
// locks, how the hoistway door keeps to the vane, that it holds when it
// should, and that GAL's clutch comes back as it was.
function BlockTests(test, check) {
  const Inches = 39.3701, B = DriveBlocks;
  const fitted = (kind = Entrance.center, change = {}) => {
    const doors = new Doors();
    doors.fit(kind.key, 'e5a');
    for (const [name, value] of Object.entries(change)) doors.set(name, value);
    return doors;
  };
  const inch = (v) => (v * Inches).toFixed(2);

  test('The E5A opening: the contact breaks, then the hook clears its keeper, then the door moves; closing, the other way about', () => {
    const said = [];
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism, at = {};
      check(m.doorLock && doors.sim.doorsProved, `${kind.name}: not locked to begin with`);
      doors.open();
      for (let k = 0; k < 2000 && !at.moved; ++k) {
        doors.advance(1e-3);
        at.met ??= m.frontForce > 0 ? m.car[0] : undefined;
        at.broke ??= m.doorLock ? undefined : m.car[0];
        at.clear ??= m.hookEngagement ? undefined : m.car[0];
        at.moved ??= m.hatch[0] > 0.001 ? m.car[0] : undefined;
      }
      check(at.met < at.broke && at.broke < at.clear && at.clear < at.moved, `${kind.name}: ${JSON.stringify(at)}`);
      check(Math.abs(at.met - B.OpenGap) < 0.0012, `${kind.name}: the vane met its block at ${inch(at.met)} in.`);
      check(at.moved * Inches < 0.62, `${kind.name}: the door moved only at ${inch(at.moved)} in.`);
      doors.advance(5);
      check(m.hatch[0] > kind.travel - 0.0127 - 0.001, `${kind.name}: the hoistway door stopped short, at ${inch(m.hatch[0])} in.`);
      doors.close();
      const back = {};
      for (let k = 0; k < 8000 && !back.made; ++k) {
        doors.advance(1e-3);
        back.shut ??= m.hatch[0] < 0.0008 ? m.car[0] : undefined;
        back.hooked ??= m.hookEngagement > 0 ? m.car[0] : undefined;
        back.made ??= m.doorLock ? m.car[0] : undefined;
      }
      check(back.shut > back.hooked && back.hooked > back.made && back.made > 0.004, `${kind.name}, closing: ${JSON.stringify(back)}`);
      doors.advance(3);
      check(doors.sim.doorsProved && doors.sim.atRest && m.clutch.turn.every((t) => Math.abs(t) < 0.001), `${kind.name}: not locked and at rest`);
      said.push(`${kind.key} ${[at.met, at.broke, at.clear, at.moved].map(inch).join('/')}`);
    }
    return `car door, in.: ${said.join(', ')}`;
  });

  test('Opening, the closer keeps the hoistway door on the vane all the way across, and it arrives softly', () => {
    const said = [];
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism, k = m.clutch;
      let parted = 0, hardest = 0, arrival = 0;
      doors.open();
      for (let i = 0; i < 3500; ++i) {
        doors.advance(2e-3);
        if (m.hatch[0] > 0.004) parted = Math.max(parted, k.gaps[0]);
        hardest = Math.max(hardest, m.frontForce, m.rearForce);
        if (m.car[0] > kind.travel - 0.004) arrival = Math.max(arrival, m.carV[0]);
      }
      check(parted < 0.0005, `${kind.name}: the block parted from the vane by ${inch(parted)} in.`);
      check(hardest < 300, `${kind.name}: ${hardest.toFixed(0)} N on a block`);
      check(arrival < 0.05, `${kind.name}: it arrived open at ${arrival.toFixed(3)} m/s`);
      const { openTime } = doors.sim.measures;
      check(openTime < 3.6, `${kind.name}: open in ${openTime.toFixed(2)} s`);
      said.push(`${kind.key} ${openTime.toFixed(1)} s`);
    }
    return said.join(', ');
  });

  test('Closing, it is as quick as with GAL’s clutch: the vane knocks on the closing block, and is back on the other, the hook up, before the keeper', () => {
    const said = [];
    for (const kind of Entrance.all) {
      const [gal, doors] = ['gal', 'e5a'].map((interlock) => {
        const d = new Doors();
        d.fit(kind.key, interlock);
        d.open();
        d.advance(6);
        d.close();
        return d;
      });
      const m = doors.mechanism;
      let knocks = 0, on = false, hardest = 0, away = false, late = 0;
      gal.advance(8);
      for (let i = 0; i < 16000; ++i) {
        doors.advance(5e-4);
        const { rearForce, frontForce, hatch: [open] } = m;
        if (rearForce > 1 && !on) ++knocks;
        on = rearForce > 1;
        hardest = Math.max(hardest, rearForce, frontForce);
        // The last 3 in., as far as the keeper.
        if (open < 0.075 && open > 0.004) {
          late = Math.max(late, rearForce);
          away ||= frontForce <= 0 || m.hookLift < B.Latch.depth - 0.0005;
        }
      }
      const { closeTime, averageEnergy } = doors.sim.measures, usual = gal.sim.measures.closeTime;
      check(Math.abs(closeTime - usual) < 0.15, `${kind.name}: closed in ${closeTime.toFixed(2)} s, and with GAL’s clutch ${usual.toFixed(2)}`);
      check(averageEnergy / 1.35582 <= 7.37, `${kind.name}: ${averageEnergy.toFixed(1)} J closing`);
      check(knocks > 0 && knocks < 12 && hardest < 800, `${kind.name}: ${knocks} knocks, ${hardest.toFixed(0)} N at most`);
      check(!away && !late, `${kind.name}: the vane was off its opening block, or the hook down, near the keeper`);
      check(doors.control.reversals === 0 && doors.sim.doorsProved, `${kind.name}: not shut and locked at the first try`);
      said.push(`${kind.key} ${closeTime.toFixed(1)} s, ${(hardest * 0.224809).toFixed(0)} lbf`);
    }
    return said.join('; ');
  });

  test('Rushed, the hoistway door runs ahead of the vane, and the closing block catches it', () => {
    const doors = fitted(Entrance.single, { highOpen: 40 }), m = doors.mechanism;
    let parted = 0, caught = 0;
    doors.open();
    for (let i = 0; i < 2000; ++i) {
      doors.advance(2e-3);
      if (m.hatch[0] > 0.01) parted = Math.max(parted, m.clutch.gaps[0]);
      caught = Math.max(caught, m.rearForce);
    }
    check(parted > 0.01 && caught > 20, `parted ${inch(parted)} in., ${caught.toFixed(0)} N on the closing block`);
    check(m.hatch[0] * Inches > 41.5, 'the doors did not open');
  });

  test('Away from the landing the vane is clear of the blocks: the car door opens alone, and all is well again back at the floor', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.moveCar(24);
    doors.advance(7);
    check(!m.inZone, 'near a foot up it is still in the zone');
    doors.open();
    doors.advance(4);
    check(m.car[0] * Inches > 20 && m.hatch[0] < 0.001 && m.doorLock, 'the hoistway door did not stay shut and locked');
    doors.close();
    doors.advance(6);
    doors.levelCar();
    doors.advance(7);
    doors.open();
    doors.advance(5);
    check(m.hatch[0] * Inches > 20, 'back at the floor it does not open the hoistway door');
  });

  test('A long way off level, above the landing or below, the vane still opens the hoistway door, and shuts and locks it', () => {
    for (const steps of [20, -20]) {
      const doors = fitted(), m = doors.mechanism;
      doors.moveCar(steps);
      doors.advance(6);
      check(m.inZone && Math.abs(m.z * Inches) > 9.9, `${inch(m.z)} in. off it is out of the zone`);
      doors.open();
      doors.advance(5);
      check(m.hatch[0] * Inches > 20, `${inch(m.z)} in. off the hoistway door is ${inch(m.hatch[0])} in. open`);
      doors.close();
      doors.advance(6);
      check(doors.sim.doorsProved && m.doorLock, `${inch(m.z)} in. off it does not shut and lock`);
    }
  });

  // Half way open, the blocks can't jump onto a vane that comes up beside them.
  test('A vane that comes up beside a block goes by it, and is taken up once the doors are shut', () => {
    const doors = fitted(), m = doors.mechanism;
    doors.moveCar(24);
    doors.advance(5);
    doors.open();
    doors.advance(4);
    doors.levelCar();
    doors.advance(8);
    check(m.inZone && !m.clutch.meshed && m.hatch[0] < 0.001, 'the blocks took up a vane that was past them');
    doors.close();
    doors.advance(6);
    check(m.clutch.meshed && doors.sim.doorsProved, 'shut, the vane is not between the blocks');
  });

  test('The E5A’s hook holds against prying; the key lifts it; and the closer brings it over its keeper and home', () => {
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
      let over = 0;
      for (let i = 0; i < 4500; ++i) {
        doors.advance(2e-3);
        if (m.hatch[0] < 0.03 && m.hatch[0] > 0.004) over = Math.max(over, m.hookLift);
      }
      check(over > B.Latch.depth - 0.001, `${kind.name}: the hook never rode over its keeper`);
      check(m.hatch[0] < 0.001 && m.doorLock, `${kind.name}: the closer did not shut and lock it`);
    }
  });

  test('With its stop bolt too far out the opening block can’t lift the hook clear, and the doors stall; put back, they open', () => {
    const doors = fitted(Entrance.center, { blockStop: 0.0055 }), m = doors.mechanism;
    doors.open();
    doors.advance(4);
    check(m.hatch[0] * Inches < 0.3 && doors.control.state === 'stalled', `opened ${inch(m.hatch[0])} in., ${doors.control.state}`);
    doors.close();
    doors.advance(5);
    check(doors.sim.doorsProved, 'it did not lock again');
    doors.set('blockStop', 0);
    doors.open();
    doors.advance(5);
    check(m.hatch[0] * Inches > 20.9, 'put back, it does not open');
  });

  test('The vane set over either way still works the doors, and takes them sooner or later', () => {
    const met = [-0.005, 0.005].map((vaneSet) => {
      const doors = fitted(Entrance.center, { vaneSet }), m = doors.mechanism;
      let at;
      doors.open();
      for (let k = 0; k < 2500; ++k) {
        doors.advance(2e-3);
        at ??= m.hatch[0] > 0.001 ? m.car[0] : undefined;
      }
      check(m.hatch[0] * Inches > 20.7, `set over ${inch(vaneSet)} in. it opens to ${inch(m.hatch[0])} in.`);
      doors.close();
      doors.advance(8);
      check(doors.sim.doorsProved, `set over ${inch(vaneSet)} in. it does not lock`);
      return at;
    });
    check(Math.abs(met[0] - met[1] - 0.01) < 0.0015, `the doors moved at ${met.map(inch).join(' and ')} in.`);
  });

  test('A gummed-up lock plate stays up, and the doors shut without proving locked; cleaned, they lock', () => {
    const doors = fitted(Entrance.center), m = doors.mechanism;
    doors.setFault('stickyLock', true);
    doors.open();
    doors.advance(5);
    doors.close();
    doors.advance(7);
    check(m.hatch[0] < 0.002 && !m.doorLock, 'it locked all the same');
    doors.setFault('stickyLock', false);
    doors.advance(1);
    check(m.doorLock, 'cleaned, it did not drop home');
  });

  test('A hand in the way opens the doors again, and there is no zone lock to reach for', () => {
    for (const kind of Entrance.all) {
      const doors = fitted(kind), m = doors.mechanism;
      doors.setLightCurtain(false);
      doors.open();
      doors.advance(4.5);
      check(!m.canReachIn && !m.restricted, `${kind.name}: a zone lock is found`);
      doors.close();
      doors.advance(1.2);
      doors.setObstruction('hand');
      for (let k = 0; k < 700 && doors.control.reversals === 0; ++k) doors.advance(0.01);
      check(doors.control.reversals === 1, `${kind.name}: the doors never reversed`);
    }
  });

  test('Changing the interlock leaves the doors shut, keeps what was adjusted, and gives each its own speeds', () => {
    const doors = new Doors(), m = doors.mechanism, before = { ...doors.control.settings };
    doors.set('nudging', 12);
    doors.open();
    doors.advance(1);
    doors.setInterlock('e5a');
    check(m.interlock === 'e5a' && m.car[0] === 0 && doors.sim.doorsProved, 'not shut and locked');
    check(doors.get('nudging') === 12 && doors.get('highOpen') === B.Speeds.center.highOpen, 'the speeds are not the E5A’s, or the nudging speed was lost');
    doors.setEntrance('two');
    check(m.interlock === 'e5a' && doors.get('highOpen') === B.Speeds.two.highOpen, 'other doors lost the interlock');
    doors.reset();
    check(m.interlock === 'e5a' && m.entrance.key === 'two' && doors.get('nudging') === 9, 'reset changed what is fitted');
    doors.setEntrance('center');
    doors.setInterlock('gal');
    check(m.clutch instanceof Clutch && JSON.stringify(doors.control.settings) === JSON.stringify(before), 'GAL’s clutch did not come back as it was');
  });
}
