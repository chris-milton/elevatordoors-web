'use strict';

{
  const results = [];
  // All of them, or every so many, so that several pages can share the work.
  const [, part = 1, parts = 1] = (new URLSearchParams(location.search).get('part') || '').match(/^(\d+)\/(\d+)$/) || [];
  let count = 0;
  const test = (name, body) => {
    if (count++ % parts !== part - 1) return;
    try {
      const note = body();
      results.push({ name, ok: true, note: note || '' });
    } catch (error) {
      results.push({ name, ok: false, note: error.message });
    }
  };
  const check = (ok, message) => { if (!ok) throw new Error(message); };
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
  MonxtTests(test, check);
  EntranceTests(test, check);
  ShapeTests(test, check);
  FrameTests(test, check);

  const failed = results.filter((r) => !r.ok).length;
  document.getElementById('summary').textContent = failed ? `${failed} of ${results.length} failed` : `All ${results.length} passed`;
  document.getElementById('results').append(...results.map((r) => {
    const li = document.createElement('li');
    li.className = r.ok ? 'pass' : 'fail';
    li.textContent = `${r.ok ? '✓' : '✗'} ${r.name}${r.note ? ': ' + r.note : ''}`;
    return li;
  }));
}
