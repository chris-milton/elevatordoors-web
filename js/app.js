'use strict';

// The page: the entrance in three dimensions, the readings and settings
// beside it, and the keys. The simulation works in SI; the page shows
// Imperial units, as the trade does in North America.
{
  const $ = (id) => document.getElementById(id);
  const make = (tag, props = {}, ...children) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  };

  const Inches = 39.3701, Feet = 3.28084, Pounds = 2.20462, PoundsForce = 0.224809, FootPounds = 0.737562;
  const number = (value, decimals) => {
    const v = Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value;  // no minus sign on nothing
    return v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  };

  // Kept in this browser from one visit to the next, where it can be.
  const kept = (() => {
    const key = 'elevatordoors';
    let all = {};
    try { all = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* kept nowhere, then */ }
    return {
      get: (name, fallback) => (name in all ? all[name] : fallback),
      set(name, value) {
        all[name] = value;
        try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* as above */ }
      },
    };
  })();
  const asked = new URLSearchParams(location.search);

  const doors = new Doors();
  // Its closer is as strong as it happens to be, and what it is adjusted to goes by that.
  if (asked.get('closers') !== 'alike') doors.mechanism.hangCloser(Closers.share(Closers.draw(asked.get('closers'))));
  const show = { labels: kept.get('labels', true), phantom: kept.get('phantom', true), cab: kept.get('cab', true), walls: true, shadows: kept.get('shadows', true) };
  const frames = new Frames(tick);
  // Drawn as sharply as the screen shows, until that proves too much.
  let sharpen = () => {};
  const toggleShow = (name) => {
    show[name] = !show[name];
    if (name !== 'walls') kept.set(name, show[name]);
    if (name === 'shadows') sharpen();
    refresh();
  };
  // Other doors, or another interlock, kept for the next visit.
  const hang = (key) => {
    doors.setEntrance(key);
    kept.set('doors', key);
  };
  const lockWith = (key) => {
    doors.setInterlock(key);
    kept.set('interlock', key);
  };

  const operateWith = (key) => {
    doors.setOperator(key);
    kept.set('operator', key);
  };

  const freight = () => doors.sim === doors.freight, across = () => !freight();

  const canvas = $('scene'), overlay = $('labels');
  let renderer, scene, camera;
  // Each kind of doors, with any operator and interlock, has a scene of its
  // own, built when it is first wanted.
  const scenes = new Map();
  const setScene = () => {
    const { entrance, interlock, operator } = doors.mechanism, name = `${entrance.key} ${interlock} ${operator}`, was = scene;
    if (!scenes.has(name)) {
      scenes.set(name, freight() ? new FreightScene() : new Scene(entrance, interlock, operator));
      scenes.get(name).nameFloor('1', true);
    }
    scene = scenes.get(name);
    renderer.room = scene.constructor.Room;
    return scene !== was;
  };
  try {
    renderer = new Renderer(canvas);
    setScene();
    camera = new Camera();
  } catch (error) {
    console.error(error);
    $('broken').hidden = false;
  }

  // ---- The panel beside it. ----

  const m = () => doors.mechanism, kind = () => m().entrance, c = () => doors.control, clutch = () => m().clutch;
  const gal = () => m().interlock === 'gal', e5a = () => m().interlock === 'e5a', solid = () => m().interlock === 'block';
  const belted = () => !!m().belt, cranked = () => !belted(), geared = () => m().operator === 'master';
  const CamZones = { DCL: 'shut limit', SSO: 'starting', HSO: 'full speed', MSO: 'slower', FSO: 'slowest', DOL: 'open limit', HSC: 'full speed', FSC: 'slowest' };
  const measured = (value, decimals, unit, scale = 1) => (value < 0 ? '—' : `${number(value * scale, decimals)} ${unit}`);
  const measures = () => doors.sim.measures;

  // How far one of the E5A's blocks is from the vane, or how hard on it.
  const blockAt = (k) => {
    const gap = clutch().gaps[k], force = k ? m().rearForce : m().frontForce;
    return force * PoundsForce >= 0.5 || gap < 0.0002 ? `on it, ${number(force * PoundsForce, 0)} lbf` : `${number(gap * Inches, 2)} in. off`;
  };
  const turned = (k) => {
    const t = clutch().turn[k];
    return `${number(Math.max(0, t) * (180 / Math.PI), 0)}°${t > clutch().turnMost[k] - 0.02 ? ', on its stop' : ''}`;
  };

  // Where one of the MONXT's keepers is: how deep in its interlock, how far
  // lifted, or gone from it with the door.
  const keeperAt = (seated, lift, open) =>
    seated > 0 && open < 0.004 ? `${number(seated * Inches, 3)} in. into its interlock` : open < 0.004 ? `lifted ${number(lift * Inches, 3)} in.` : 'clear of its interlock';
  const spread = () => {
    const share = 1 - clutch().lever[0] / Nxt.Turn;
    return clutch().held[0] ? 'spread, held by its locking arm' : share < 0.005 ? 'folded' : `${number(100 * share, 0)} % spread`;
  };

  // What each reading is called, what it shows, when it is a warning, and
  // which interlock it is for if not both.
  const Commands = [['open', 'Open'], ['close', 'Close'], ['cycle', 'Cycle'], ['nudge', 'Nudge']];
  const Lamps = [
    ['DCL', 'Close limit', 'amber', () => doors.sim.power && c().closeLimit],
    ['DOL', 'Open limit', 'amber', () => doors.sim.power && c().openLimit],
    ['DL', 'Door lock contact', 'green', () => m().doorLock],
    ['GS', () => (belted() ? 'Car door interlock’s contact' : 'Gate switch'), 'green', () => m().gateSwitch],
    ['HC', () => (kind().side ? 'Slow hoistway panel’s contact' : 'Left hoistway panel’s contact'), 'green', () => m().hatchContact, () => kind().panels > 1],
    ['Zone', 'In the unlocking zone', 'blue', () => m().inZone],
  ];
  const Readings = {
    operator: [
      [() => (belted() ? 'Zone' : 'Cam zone'), () => (geared() ? CamZones[c().zone] : c().zone)],
      ['Drive', () => `${number(c().frequency, 1)} Hz`, null, () => !geared()],
      // What its resistors would have the motor turn at, with nothing to push.
      ['Resistors set for', () => `${number(Math.abs(c().frequency) * 120 / Mechanism.MotorPoles, 0)} rpm`, null, geared],
      ['Motor', () => `${number((m().motorSpeed * 60) / (2 * Math.PI), 0)} rpm`],
      ['Motor torque', () => `${number(m().motorTorque * FootPounds, 2)} lbf·ft`],
      ['Motor current', () => `${number(m().motorCurrent, 2)} A`],
      ['Crank arm', () => { const a = Math.asin(Math.sin(m().crankAngle)) * (180 / Math.PI); return `${number(Math.abs(a), 0)}° ${a < -0.5 ? 'below' : 'above'} level`; }, null, cranked],
      [() => (belted() ? 'Belt on the car door' : 'Link on the car door'), () => `${number(Math.abs(m().linkForce) * PoundsForce, 0)} lbf ${m().linkForce >= 0 ? 'opening' : 'closing'}`],
    ],
    doors: [
      ['Car door open', () => `${number(Math.max(0, m().car[0]) * Inches, 2)} in.`],
      ['Hoistway door open', () => `${number(Math.max(0, m().hatch[0]) * Inches, 2)} in.`],
      ['Car door ahead by', () => `${number((m().car[0] - m().hatch[0]) * Inches, 2)} in.`],
      ['Car door speed', () => `${number(Math.abs(m().carV[0]) * Feet, 2)} ft/s`],
      ['Energy in motion', () => `${number(m().kineticEnergy * FootPounds, 1)} ft·lbf`],
    ],
    interlock: [
      ['Lock release roller moved', () => `${number(Math.max(0, m().u) * Inches, 3)} in.`, null, gal],
      ['Vane, from the opening block', () => blockAt(0), null, e5a],
      ['Vane, from the closing block', () => blockAt(1), null, e5a],
      ['Vane to slot, outer', () => blockAt(0), null, solid],
      ['Vane to slot, inner', () => blockAt(1), null, solid],
      ['Retiring cam', () => { const k = m().cam, up = k.rise / Freight.RetiringCam.Lift; return k.lifted ? 'lifted away' : k.dropped ? 'dropped, its switch made' : `${number(100 * up, 0)} % lifted`; }, null, solid],
      ['Lock’s roller pushed in', () => `${number(Math.max(0, m().u) * Inches, 2)} in.`, null, solid],
      ['Opening block turned', () => turned(0), null, e5a],
      ['Closing block turned', () => turned(1), null, e5a],
      ['Belt ahead of the car door', () => `${number(Math.max(0, clutch().belt - m().car[0]) * Inches, 2)} in.`, null, belted],
      ['Clutch', spread, null, belted],
      ['Closing vane on its roller', () => `${number(m().rearForce * PoundsForce, 0)} lbf`, null, belted],
      ['Sensing vane on its roller', () => `${number(m().frontForce * PoundsForce, 0)} lbf`, null, belted],
      ['Release roller moved', () => `${number(Math.max(0, m().u) * Inches, 3)} in.`, null, belted],
      ['Hoistway door’s keeper', () => keeperAt(m().hookEngagement, m().hookLift, m().hatch[0]), null, belted],
      ['Strip pushed down', () => `${number(Math.max(0, clutch().down) * Inches, 3)} in.`, null, belted],
      ['Car door’s keeper', () => keeperAt(clutch().seated, clutch().lift, m().car[0]), null, belted],
      [() => (gal() ? 'Beak' : solid() ? 'Latch' : 'Hook'), () =>
        m().hookEngagement > 0 ? `${number(m().hookEngagement * Inches, 3)} in. into the keeper`
        : m().hatch[0] < 0.004 ? `lifted ${number(m().hookLift * Inches, 3)} in.`
        : 'clear of the keeper', null, cranked],
      ['Close vane drawn back', () => `${number(Math.max(0, clutch().drawnBack) * Inches, 3)} in.`, null, gal],
      ['Sensing vane on its roller', () => `${number(m().frontForce * PoundsForce, 0)} lbf`, null, gal],
      ['Close vane on its roller', () => `${number(m().rearForce * PoundsForce, 0)} lbf`, () => clutch().edgeForce > 1, gal],
      ['Sensing vane', () => `${number(Math.max(0, clutch().sensingOut) * Inches, 3)} in. out from its stops`, null, gal],
      ['Clutch link', () => { const a = (clutch().arm.angle * 180) / Math.PI; return `${number(Math.abs(a), 0)}° ${a < -0.5 ? 'below' : 'above'} level`; }, null, gal],
      ['Locking bracket', () => {
        const k = clutch(), drop = number(Math.max(0, k.tab) * Inches, 2);
        return k.locked ? `dropped ${drop} in., caught` : k.tab > 0.004 ? `dropped ${drop} in.` : m().car[0] < Clutch.TabLead ? 'up, on its roller' : m().handOnVane ? 'up, by hand' : 'up, by sensing vane';
      }, () => clutch().locked, gal],
    ],
    cycle: [
      ['Opening time', () => measured(measures().openTime, 2, 's')],
      ['Closing time, to locked', () => measured(measures().closeTime, 2, 's')],
      [() => (measures().nudged ? 'Average closing energy (nudging)' : 'Average closing energy'), () => measured(measures().averageEnergy, 1, 'ft·lbf', FootPounds),
        () => measures().averageEnergy > (measures().nudged ? 3.5 : 10)],
      ['Most closing energy', () => measured(measures().peakEnergy, 1, 'ft·lbf', FootPounds), () => measures().peakEnergy > (measures().nudged ? 8 : 23)],
      ['Gauge’s needle, closing', () => (measures().gaugeForce > 0 ? `${number(measures().gaugeForce * PoundsForce, 0)} lbf` : '—'), () => measures().gaugeForce > 135],
    ],
    doorway: [
      ['Squeeze on it', () => `${number(m().obstructionForce * PoundsForce, 0)} lbf`],
      ['Gauge reads', () => (m().obstruction === 'gauge' ? `${number(doors.sim.needle * PoundsForce, 0)} lbf` : '—')],
    ],
    car: [
      ['Car floor', () => (Math.abs(m().z) < 0.0005 ? 'level' : `${number(Math.abs(m().z) * Inches, 1)} in. ${m().z > 0 ? 'above' : 'below'} the landing`), () => !m().inZone],
      ['Zone lock', () => (m().restricted ? 'caught' : m().inZone ? 'free (in the zone)' : 'set'), () => m().restricted, gal],
      ['Hoistway door', () => (m().waits ? 'the car waits for it to lock' : m().inZone ? 'the cam unlocks it here' : 'out of the cam’s reach'), () => !m().inZone, solid],
      ['Car door', () => (m().inZone ? 'unlocks here (in the zone)' : 'stays locked here'), () => !m().inZone, belted],
    ],
  };
  const Adjustments = [
    ['highOpen', 'Opening speed (HSO)', 'Q', (v) => `${number(v, 0)} Hz`],
    ['highClose', 'Closing speed (HSC)', 'W', (v) => `${number(v, 0)} Hz`],
    ['nudging', 'Nudging speed', '', (v) => `${number(v, 0)} Hz`],
    ['closeTorque', 'Closing torque limit', 'F', (v) => `${number((100 * v) / (belted() ? Nxt : Mechanism).RatedTorque, 0)} % of rated`],
    ['closer', 'Closer spring, set up', 'M', () => `pulls ${number(m().closerShut * PoundsForce, 1)} lb, shut`],
    ['carWeight', () => (kind().panels > 1 ? 'Car door panels' : 'Car door panel'), '', () => `${number(m().carMass * Pounds, 0)} lb${kind().panels > 1 ? ' each' : ''}`],
    ['hatchWeight', () => (kind().panels > 1 ? 'Hoistway door panels' : 'Hoistway door panel'), '', () => `${number(m().hatchMass * Pounds, 0)} lb${kind().panels > 1 ? ' each' : ''}`],
    ['friction', 'Hanger and gib friction', '', (v) => `×${number(v, 2)}`],
    ['clutchCam', 'Clutch cam', '', (v) => (Math.abs(v) < 0.05 ? 'as GAL sets it' : `${number(Math.abs(v), 1)}° ${v > 0 ? 'down: retracts sooner' : 'up: retracts later'}`), gal],
    ['lockingCam', 'Zone lock’s cam on the track', '', (v) => (Math.abs(v) < 0.0002 ? 'as set' : `${number(Math.abs(v) * Inches, 2)} in. ${v > 0 ? 'outward' : 'inward'}`), gal],
    ['vaneSet', 'Vane along the car door', '', (v) => (Math.abs(v) < 0.0002 ? 'as set' : `${number(Math.abs(v) * Inches, 2)} in. ${v > 0 ? 'outward: takes the door sooner' : 'inward: takes the door later'}`), e5a],
    ['blockStop', 'Opening block’s stop bolt', '', (v) => (Math.abs(v) < 0.0001 ? 'as set' : `${number(Math.abs(v) * Inches, 2)} in. ${v > 0 ? 'out: lifts the hook less' : 'in: lifts the hook more'}`), e5a],
    ['blockSet', 'Drive block in its slots', '', (v) => (Math.abs(v) < 0.0002 ? 'the vane in its middle' : `${number(Math.abs(v) * Inches, 2)} in. ${v > 0 ? 'outward: the vane takes the door later' : 'inward: the vane takes the door sooner'}`), solid],
    ['camSet', 'Retiring cam, toward the landing', '', (v) => (Math.abs(v) < 0.0002 ? 'as set' : `${number(Math.abs(v) * Inches, 2)} in. ${v > 0 ? 'nearer: pushes the roller farther' : 'back: lifts the latch less'}`), solid],
    ['rollerStop', 'Release roller’s stop screw', '', (v) => (Math.abs(v) < 0.0001 ? 'as set' : `${number(Math.abs(v) * Inches, 2)} in. ${v > 0 ? 'out: hoistway keeper lifts more, car door’s less' : 'in: hoistway keeper lifts less, car door’s more'}`), belted],
  ];
  const Switches = {
    doorway: [['Light curtain', 'E', () => c().settings.lightCurtain, (on) => doors.setLightCurtain(on)]],
    car: [
      ['Car called to run: lifts the cam', '', () => doors.sim.run, (on) => doors.setRun(on), solid],
      ['Operator power', 'P', () => doors.sim.power, (on) => doors.setPower(on)],
    ],
    faults: [
      ['Grit in the hoistway door’s sill', 'X', () => m().settings.debris, (on) => doors.setFault('debris', on)],
      [() => (gal() ? 'A gummed-up beak pivot' : e5a() ? 'A gummed-up lock plate' : solid() ? 'A gummed-up lock shaft' : 'A gummed-up keeper pivot'), 'G', () => m().settings.stickyLock, (on) => doors.setFault('stickyLock', on)],
    ],
  };
  const Shortcuts = [
    ['O', 'Open the doors, and keep them open'], ['C', 'Close the doors (held, where the freight doors are set to close only while it is)'], ['D', 'Cycle the doors: open, dwell, close'],
    ['N', 'Nudge the doors closed, slowly, past the light curtain'], ['B', 'Put a hand (or, for the freight doors, a pallet), a force gauge or nothing in the doorway'],
    ['E', 'Light curtain on or off'], ['L', 'Hold to pry the hoistway door at the landing, or pull the freight door’s sections apart'], ['K', 'Hold to turn the hoistway door unlocking device'],
    ['H', 'Hold to push the car door open from inside, or the gate up'], ['J', 'With GAL’s clutch, lift the zone lock by hand, the hoistway door open; again to let go'], ['↑ ↓', 'Move the car ½ in. (Shift: 3 in.)'], ['Home', 'Level the car'],
    ['P', 'Operator power on or off'], ['Q, W', 'Faster opening, closing (Shift: slower)'], ['F', 'More closing torque (Shift: less)'],
    ['M', 'A stronger closer spring, or a heavier freight door (Shift: weaker, or lighter)'], ['X, G', 'Grit in the sill, or bent guide rails; a gummed-up lock'],
    ['Y', 'Next kind of doors: center opening, single slide, two-speed, freight'], ['I', 'The next interlock, but for the MONXT, which has its own: GAL’s, the Westinghouse E5A, or the Westinghouse B-2 with its solid block and retiring cam (Shift: the next operator, the MOVFR, the MONXT or the Master type)'], ['R', 'Reset everything'], ['Space', 'Pause or resume'], ['T', 'Slow motion'],
    ['A', 'Part labels on or off'], ['V', 'See through the car door and the cab, or not'], ['U', 'Cab shown or hidden'], ['Z', 'Hoistway wall shown or hidden'],
    ['S', 'Shadows on or off: off is easier on the graphics card'],
    ['1 to 5', 'Look from the car, straight on, the landing, edge-on, above'],
    ['+ −', 'Zoom in, out (or scroll, toward the pointer)'], ['0', 'The whole entrance again (or double-click)'], ['F1, ?', 'Show or hide these keys'],
  ];

  // Each row with which doors it is for; the freight doors have a panel's worth
  // of their own.
  const Freights = FreightPanel(doors, { number, measured, Inches, Feet, PoundsForce, Pounds });
  const rowsFor = (rows, others) => [...rows.map((row) => [across, row]), ...others.map((row) => [freight, row])];
  const groupsFor = (groups, others) => Object.entries(groups).map(([where, rows]) => [where, rowsFor(rows, others[where])]);

  // Whatever the page shows of the doors, each written only when it changes.
  const live = [];
  const bind = (read, write) => {
    let last;
    live.push(() => {
      const v = read();
      if (v !== last) write((last = v));
    });
  };
  const text = (source, element) => {
    if (typeof source === 'function') bind(source, (v) => { element.textContent = v; });
    else element.textContent = source;
    return element;
  };
  const key = (k) => make('kbd', { textContent: k });

  for (const [name, label] of Commands) {
    const b = make('button', { type: 'button', textContent: label, onclick: () => doors[name]() });
    if (name === 'close') {
      // The freight doors can be set to close only while it is held.
      const held = () => freight() && c().settings.constant;
      b.onclick = () => { if (!held()) doors.close(); };
      b.addEventListener('pointerdown', (e) => { if (held()) { b.setPointerCapture(e.pointerId); doors.close(); } });
      for (const type of ['pointerup', 'pointercancel']) b.addEventListener(type, () => doors.letGo());
    }
    bind(() => doors.command === name, (on) => b.setAttribute('aria-pressed', on));
    $('commands').append(b);
  }
  for (const [mine, [name, called, tone, made, fitted = () => true]] of rowsFor(Lamps, Freights.Lamps)) {
    const lamp = make('span', { className: `lamp ${tone}`, textContent: name }), title = () => (!mine() ? '' : typeof called === 'function' ? called() : called), on = () => mine() && made();
    bind(title, (v) => { lamp.title = v; });
    bind(on, (v) => lamp.classList.toggle('on', v));
    bind(() => `${title()}: ${on() ? 'made' : 'open'}`, (v) => lamp.setAttribute('aria-label', v));
    bind(() => mine() && fitted(), (v) => { lamp.hidden = !v; });
    $('lamps').append(lamp);
  }
  for (const [where, rows] of groupsFor(Readings, Freights.Readings))
    for (const [mine, [label, value, warn, suits = () => true]] of rows) {
      const fitted = () => mine() && suits();
      const dd = text(() => (fitted() ? value() : ''), make('dd')), row = make('div', {}, text(label, make('dt')), dd);
      if (warn) bind(() => fitted() && warn(), (on) => dd.classList.toggle('warn', on));
      bind(fitted, (on) => { row.hidden = !on; });
      $(`${where}-readings`).append(row);
    }
  for (const [where, rows] of groupsFor(Switches, Freights.Switches))
    for (const [mine, [label, hint, read, write, suits = () => true]] of rows) {
      const box = make('input', { type: 'checkbox', role: 'switch', onchange: () => write(box.checked) });
      bind(() => mine() && read(), (on) => { box.checked = on; });
      const row = make('label', { className: 'switch' }, box, text(label, make('span')), ...(hint ? [key(hint)] : []));
      bind(() => mine() && suits(), (on) => { row.hidden = !on; });
      $(`${where}-switches`).append(row);
    }
  for (const [mine, [name, label, hint, shown, suits = () => true]] of rowsFor(Adjustments, Freights.Adjustments)) {
    const fitted = () => mine() && suits();
    const slider = make('input', { type: 'range', step: 'any', id: `set-${name}`, oninput: () => doors.set(name, Number(slider.value)) });
    // Arrow keys move it a fortieth of its travel, whatever the browser's own
    // step would be.
    slider.addEventListener('keydown', (e) => {
      const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!way) return;
      e.preventDefault();
      const [, lo, hi] = doors.limits(name);
      doors.set(name, doors.get(name) + (way * (hi - lo)) / 40);
    });
    // Each operator has its own.
    bind(() => mine() && doors.limits(name), (limits) => { if (limits) Object.assign(slider, { min: limits[1], max: limits[2], value: doors.get(name) }); });
    bind(() => mine() && doors.get(name), (v) => { if (v !== false) slider.value = v; });
    const value = text(() => (mine() ? shown(doors.get(name)) : ''), make('output', { htmlFor: slider.id }));
    bind(() => value.textContent, (v) => slider.setAttribute('aria-valuetext', v));
    const row = make('div', { className: 'slider' }, text(label, make('label', { htmlFor: slider.id })), value, slider, ...(hint ? [make('span', { className: 'hint' }, key(hint), ' more, ', key(`Shift+${hint}`), ' less')] : []));
    bind(fitted, (on) => { row.hidden = !on; });
    $('adjustments').append(row);
  }

  $('entrance').onchange = (e) => hang(e.target.value);
  bind(() => kind().key, (v) => { $('entrance').value = v; });
  $('interlock').onchange = (e) => lockWith(e.target.value);
  bind(() => across() && m().interlock, (v) => { if (v) $('interlock').value = v; });
  bind(belted, (on) => { $('interlock').disabled = on; });
  $('operator').onchange = (e) => operateWith(e.target.value);
  bind(() => across() && m().operator, (v) => { if (v) $('operator').value = v; });
  // What the freight doors have instead of a choice of operators and interlocks,
  // and what else is called otherwise there.
  bind(freight, (on) => {
    $('operator').hidden = $('interlock').hidden = on;
    $('operator-heading').textContent = on ? 'The operators' : 'The operator';
    $('interlock-heading').textContent = on ? 'The interlock and retiring cam' : 'The clutch and interlock';
    for (const e of document.querySelectorAll('[data-doors]')) e.hidden = (e.dataset.doors === 'freight') !== on;
    const [, hand, gauge] = $('obstruction').options;
    hand.textContent = on ? 'A loaded pallet, on the sills' : 'A passenger’s hand';
    gauge.textContent = on ? 'A force gauge, under the gate' : 'A door force gauge, at half travel';
    const titles = on ? { pry: 'Hold to pull the landing door’s sections apart', key: 'Hold to pull the unlocking chain, in the key box at the landing. With the car away or the power off, the door can then be pulled open', push: 'Hold to push the gate up by hand' }
                      : { pry: 'Hold to pry the hoistway door at the landing', key: 'Hold to turn the hoistway door unlocking device', push: 'Hold to push the car door open from inside' };
    for (const b of document.querySelectorAll('[data-hold]')) b.title = titles[b.dataset.hold];
  });
  $('obstruction').onchange = (e) => doors.setObstruction(e.target.value);
  bind(() => m().obstruction, (v) => { $('obstruction').value = v; });
  bind(() => (doors.paused ? 'Paused' : doors.slow ? 'Slow motion' : ''), (v) => { $('pace').textContent = v; });
  bind(() => doors.paused, (on) => $('pause').setAttribute('aria-pressed', on));
  bind(() => doors.slow, (on) => $('slow').setAttribute('aria-pressed', on));
  $('pause').onclick = () => doors.setPaused(!doors.paused);
  $('slow').onclick = () => doors.setSlow(!doors.slow);
  $('reset').onclick = () => doors.reset();
  $('up').onclick = () => doors.moveCar(1);
  $('down').onclick = () => doors.moveCar(-1);
  $('level').onclick = () => doors.levelCar();

  // The zone lock worked by hand, and what stands in the way of it.
  const reachIn = () => doors.reachIn(!m().reaching);
  $('reach-in').onclick = reachIn;
  bind(gal, (on) => { $('reach').hidden = !on; });
  bind(() => m().reaching, (on) => $('reach-in').setAttribute('aria-pressed', on));
  bind(() => !m().reaching && !m().canReachIn, (on) => { $('reach-in').disabled = on; });
  text(() => {
    if (freight()) return '';
    if (m().reaching) return m().vaneInReach ? 'A hand from the landing holds the sensing vane back, as the rollers would. The arm keeps the hoistway door from closing.' : 'The car door is past the zone lock. The arm still keeps the hoistway door from closing.';
    if (m().canReachIn) return 'The hoistway door is open far enough to reach in.';
    if (m().hatch[0] < Mechanism.ArmAt - 0.004) return 'Open the hoistway door first: hold K to unlock it and L to slide it 12 in.';
    return 'The clutch is behind the hoistway door. Close the car door to reach it.';
  }, $('reach-note'));

  // Shut, where a cam locks the door only for the car to run, and where none does.
  const shut = (cam) => (doors.sim.doorsProved ? ['Closed and locked', ''] : !cam || doors.sim.run || m().z !== m().zTarget ? ['Closed, not locked', 'busy'] : ['Closed, and unlocked till the car runs', '']);
  const status = () => {
    if (freight()) return Freights.status();
    const s = c().state;
    if (!doors.sim.power) return ['Operator off', 'bad'];
    if (s === 'closed') return shut(solid());
    if (s === 'opening') return [c().reopening ? 'Reopening' : 'Opening', 'busy'];
    if (s === 'open') return [c().reopen ? 'Held open' : 'Open', 'busy'];
    if (s === 'closing') return [c().nudging ? 'Nudging closed' : 'Closing', 'busy'];
    return ['Stalled opening', 'bad'];
  };
  text(() => status()[0], $('status'));
  bind(() => status()[1], (v) => { $('status').className = v; });
  bind(() => Math.round(1000 * Math.min(1, Math.max(0, freight() ? m().openShare : m().car[0] / (kind().travel - 0.0127)))), (v) => { $('travel').style.transform = `scaleX(${v / 1000})`; });

  for (const b of document.querySelectorAll('[data-hold]')) {
    const what = b.dataset.hold, hold = (on) => doors.hold(what, on);
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); hold(true); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(type, () => hold(false));
    b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
    b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') hold(false); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    bind(() => m()[what], (on) => b.setAttribute('aria-pressed', on));
  }
  for (const b of document.querySelectorAll('[data-show]')) {
    b.onclick = () => toggleShow(b.dataset.show);
    bind(() => show[b.dataset.show], (on) => b.setAttribute('aria-pressed', on));
  }
  const side = (name) => { camera?.side(name); refresh(); };
  for (const b of document.querySelectorAll('[data-side]')) b.onclick = () => side(b.dataset.side);
  $('whole').onclick = () => { camera?.whole(); refresh(); };

  // A button clicked gives the keyboard back to the doors.
  document.addEventListener('click', (e) => { if (e.detail > 0) e.target.closest('button, .switch')?.querySelector('input')?.blur(); if (e.detail > 0) e.target.closest('button')?.blur(); });
  document.addEventListener('change', (e) => { if (e.target.matches('select, input[type=checkbox]')) e.target.blur(); });

  const help = $('help');
  $('keys').append(...Shortcuts.map(([k, action]) => make('div', {}, make('dt', {}, ...k.split(' ').map((w) => (w.length > 1 && !/^(Home|Space|F1,|Q,|X,)$/.test(w) ? ` ${w} ` : key(w.replace(',', ''))))), make('dd', { textContent: action }))));
  const toggleHelp = () => (help.open ? help.close() : help.showModal());
  $('help-open').onclick = toggleHelp;
  help.addEventListener('click', (e) => { if (e.target === help) help.close(); });

  // ---- The keys. ----

  // The MONXT's motor has half the MOVFR's range of speeds.
  const nudgeSetting = (name, step, its, by) => (e) => {
    const way = e.shiftKey ? -1 : 1;
    if (freight()) doors.set(its, doors.get(its) + way * by);
    else doors.set(name, doors.get(name) + way * (belted() && name.startsWith('high') ? 0.5 : 1) * step);
  };
  const Kinds = [...Entrance.all.map(({ key }) => key), 'freight'];
  const Keys = {
    o: () => doors.open(), c: () => doors.close(), d: () => doors.cycle(), n: () => doors.nudge(), b: () => doors.stepObstruction(),
    e: () => doors.setLightCurtain(!c().settings.lightCurtain), p: () => doors.setPower(!doors.sim.power),
    x: () => doors.setFault('debris', !m().settings.debris), g: () => doors.setFault('stickyLock', !m().settings.stickyLock),
    j: reachIn, i: (e) => across() && (e.shiftKey ? operateWith(Mechanism.Operators[(Mechanism.Operators.indexOf(m().operator) + 1) % Mechanism.Operators.length]) : cranked() && lockWith(Mechanism.Interlocks[(Mechanism.Interlocks.indexOf(m().interlock) + 1) % Mechanism.Interlocks.length])), y: () => hang(Kinds[(Kinds.indexOf(kind().key) + 1) % Kinds.length]), r: () => doors.reset(), ' ': () => doors.setPaused(!doors.paused), t: () => doors.setSlow(!doors.slow),
    q: nudgeSetting('highOpen', 5, 'doorOpen', 5), w: nudgeSetting('highClose', 2, 'doorClose', 5), f: nudgeSetting('closeTorque', 0.1, 'torque', 5), m: nudgeSetting('closer', 0.25, 'weight', 0.1),
    arrowup: (e) => doors.moveCar(e.shiftKey ? 6 : 1), arrowdown: (e) => doors.moveCar(e.shiftKey ? -6 : -1), home: () => doors.levelCar(),
    a: () => toggleShow('labels'), v: () => toggleShow('phantom'), u: () => toggleShow('cab'), z: () => toggleShow('walls'), s: () => toggleShow('shadows'),
    1: () => side('car'), 2: () => side('front'), 3: () => side('landing'), 4: () => side('edge'), 5: () => side('above'),
    0: () => $('whole').onclick(), '+': () => zoomBy(1 / 1.5), '=': () => zoomBy(1 / 1.5), '-': () => zoomBy(1.5), '?': toggleHelp, f1: toggleHelp,
  };
  const Held = { l: 'pry', k: 'key', h: 'push' };
  // These may be held down to go on.
  const Repeats = new Set(['q', 'w', 'f', 'm', 'arrowup', 'arrowdown', '+', '=', '-']);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (help.open && k !== '?' && k !== 'f1') return;
    // A control with the keyboard keeps the keys it works by.
    if (e.target.matches?.('select') || (e.target.matches?.('button, input') && [' ', 'enter', 'arrowup', 'arrowdown', 'home'].includes(k))) return;
    if (Held[k]) {
      if (!e.repeat) doors.hold(Held[k], true);
    } else if (Keys[k]) {
      if (!e.repeat || Repeats.has(k)) Keys[k](e);
    } else {
      return;
    }
    e.preventDefault();
  });
  document.addEventListener('keyup', (e) => {
    const what = Held[e.key.toLowerCase()];
    if (what) doors.hold(what, false);
    if (e.key.toLowerCase() === 'c') doors.letGo();
  });
  addEventListener('blur', () => {
    doors.release();
    doors.letGo();
  });

  // ---- The view: drag to turn it, scroll to zoom toward the pointer. ----

  let ratio = 1, width = 0, height = 0, sharpness = 1;
  const zoomBy = (factor) => { camera?.zoom(factor, camera.goal.target); refresh(); };
  if (camera) {
    const fitView = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ratio = Math.min(2, devicePixelRatio || 1);
      ({ width, height } = r);
      for (const [e, scale] of [[canvas, ratio * sharpness], [overlay, ratio]]) {
        e.width = Math.round(width * scale);
        e.height = Math.round(height * scale);
      }
      camera.resize(width / height, ($('bar').offsetTop + $('bar').offsetHeight) / height, scene.frame);
      refresh();
    };
    new ResizeObserver(fitView).observe(canvas);
    // Where drawing can't keep up with the doors, it is drawn less sharply.
    frames.behind = () => {
      if (ratio * sharpness <= 0.75) return;
      sharpness *= 0.8;
      fitView();
    };
    // With no shadows to draw it may keep up after all.
    sharpen = () => {
      frames.settle();
      if (show.shadows || sharpness === 1) return;
      sharpness = 1;
      fitView();
    };

    const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    // What is under the pointer; where there is nothing, as deep as what is
    // being looked at.
    const under = ([x, y]) => {
      const k = canvas.width / width;
      const p = renderer.pick(scene.root, camera, x * k, y * k, show.phantom);
      if (p) return p;
      const ray = renderer.ray(camera, x * k, y * k), eye = camera.eye;
      const forward = camera.target.map((t, i) => (t - eye[i]) / camera.distance);
      const along = camera.distance / ray.reduce((sum, v, i) => sum + v * forward[i], 0);
      return ray.map((v, i) => eye[i] + v * along);
    };
    const perPixel = () => (2 * camera.distance * Math.tan(Renderer.FieldOfView / 2)) / height;

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const steps = (e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY) / 100;
      camera.zoom(1.25 ** Math.min(4, Math.max(-4, steps)), steps < 0 ? under(at(e)) : null);
      refresh();
    }, { passive: false });

    const fingers = new Map();
    let pinch = null;
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return { middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], wide: Math.hypot(a[0] - b[0], a[1] - b[1]) };
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, at(e));
      pinch = fingers.size === 2 ? spread() : null;
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (e) => {
      const from = fingers.get(e.pointerId);
      if (!from) return;
      const to = at(e);
      fingers.set(e.pointerId, to);
      if (fingers.size === 1) {
        const dx = to[0] - from[0], dy = to[1] - from[1];
        if (e.buttons & 6 || e.shiftKey) camera.pan(dx * perPixel(), -dy * perPixel());
        else camera.orbit(dx * 0.006, dy * 0.006);
      } else if (fingers.size === 2 && pinch) {
        const now = spread();
        camera.pan((now.middle[0] - pinch.middle[0]) * perPixel(), -(now.middle[1] - pinch.middle[1]) * perPixel());
        if (now.wide > 10) camera.zoom(pinch.wide / now.wide, under(now.middle));
        pinch = now;
      }
      refresh();
    });
    for (const type of ['pointerup', 'pointercancel'])
      canvas.addEventListener(type, (e) => {
        fingers.delete(e.pointerId);
        pinch = null;
        if (!fingers.size) canvas.classList.remove('dragging');
      });
    canvas.addEventListener('dblclick', () => $('whole').onclick());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { renderer.start(); refresh(); });
  }

  // ---- Drawing. ----

  // The page's colors, light or dark, as the view needs them.
  let theme;
  const readTheme = () => {
    // Asked of an element, since a variable's own value is not yet a color.
    const swatch = make('i');
    document.body.append(swatch);
    const get = (name) => {
      swatch.style.color = `var(${name})`;
      return getComputedStyle(swatch).color;
    };
    const rgb = (name) => get(name).match(/[\d.]+/g).slice(0, 3).map((v) => v / 255);
    theme = {
      top: rgb('--sky'), bottom: rgb('--ground'), edge: [...rgb('--phantom'), 0.75],
      labels: { text: get('--ink'), halo: get('--halo'), car: get('--blue'), made: get('--green'), open: get('--red') },
    };
    swatch.remove();
  };

  function refresh() { frames.refresh(); }
  function tick(seconds) {
    doors.frame(seconds);
    const easing = camera ? camera.ease(Math.min(seconds, 0.05)) : false;
    paint();
    return doors.running || easing;
  }

  function paint() {
    for (const update of live) update();
    if (!camera || !width) return;
    if (setScene()) camera.resize(camera.aspect, camera.covered, scene.frame);
    scene.pose(doors, { ...show, eye: camera.eye });
    renderer.draw(scene.root, camera, { phantom: show.phantom, shadows: show.shadows, ...theme });
    const view = renderer.view(camera, canvas.width, canvas.height);
    const project = (p) => {
      const q = Matrix.apply(view, p);
      return q[3] > 0 ? [((q[0] / q[3] + 1) / 2) * width, ((1 - q[1] / q[3]) / 2) * height] : null;
    };
    const landing = camera.eye[2] < -0.3;
    const labels = show.labels ? scene.labels(doors, { close: camera.distance < scene.constructor.Near, landing, above: camera.now.rise > 0.7, aside: camera.eye[0], walls: show.walls, cab: show.cab, hidden: !show.phantom && camera.eye[2] > scene.constructor.CarDoorFace, phantom: show.phantom }) : [];
    drawLabels(overlay.getContext('2d'), labels, project, { width, height, ratio, colors: theme.labels });
    $('hint').textContent = camera.zoomed ? 'Drag to turn · right-drag to slide · scroll to zoom · double-click for the whole entrance'
                                          : 'Drag to turn it · scroll to zoom in on a part · D cycles the doors · F1 for the keys';
  }

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readTheme(); refresh(); });
  new MutationObserver(() => { readTheme(); refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  readTheme();
  doors.onchange = refresh;

  // As the Windows app's command line:
  // ?doors=two&interlock=e5a&cycle=1&look=interlock starts there, or with
  // operator=monxt or master, for a link or a screenshot.
  const hung = Kinds.find((key) => key === (asked.get('doors') || kept.get('doors')));
  if (hung && hung !== 'freight') doors.setEntrance(hung);
  const fitted = asked.get('interlock') || kept.get('interlock'), driven = asked.get('operator') || (asked.has('interlock') ? 'movfr' : kept.get('operator'));
  if (Mechanism.Interlocks.includes(fitted)) doors.setInterlock(fitted);
  if (Mechanism.Operators.includes(driven)) doors.setOperator(driven);
  if (hung === 'freight') doors.setEntrance(hung);
  if (camera) setScene();
  for (const name of ['labels', 'phantom', 'walls', 'cab', 'shadows']) if (asked.has(name)) show[name] = asked.get(name) !== '0';
  if (Doors.Obstructions.includes(asked.get('obstruction'))) doors.setObstruction(asked.get('obstruction'));
  if (asked.has('car')) { doors.mechanism.setCarTarget(Number(asked.get('car')) / Inches || 0); doors.advance(8); }
  if (asked.has('open')) { doors.open(); doors.advance(freight() ? 9 : 4); }
  if (asked.has('cycle')) { doors.cycle(); doors.advance(Math.min(30, Number(asked.get('cycle')) || 0)); doors.setPaused(true); }
  if (camera) {
    if (Camera.Sides[asked.get('from')]) camera.side(asked.get('from'));
    if (asked.get('look') === 'interlock') camera.look(...scene.interlockView);
    if (asked.get('look') === 'block' && scene.block) camera.look(...scene.block.blockView);
    if (asked.has('at')) camera.look(asked.get('at').split(',').map((v) => Number(v) / Inches), (Number(asked.get('distance')) || 24) / Inches);
    camera.ease(1e3);
  }
  refresh();

  // For the tests, and for looking into it from the console.
  window.elevator = { doors, camera, renderer, show, paint, get scene() { return scene; } };
}
