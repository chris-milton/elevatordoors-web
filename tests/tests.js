'use strict';

{
  const { test, check, show } = Kit;
  const inches = 39.3701;

  // The page's own logic.
  const until = (doors, limit, done) => {
    for (let t = 0; t < limit; t += 0.02) {
      if (done()) return true;
      doors.frame(0.02);
    }
    return done();
  };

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
  BlockTests(test, check);
  SolidBlockTests(test, check);
  CloserTests(test, check);
  MonxtTests(test, check);
  EntranceTests(test, check);
  ShapeTests(test, check);
  FreightTests(test, check);
  FrameTests({ test, check });

  show();
}
