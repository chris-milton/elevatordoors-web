'use strict';

// What the panel shows and sets of the freight doors: as app.js has it for the
// doors that slide across, each row with what it is called, what it shows, and
// when it is a warning.
const FreightPanel = (doors, { number, measured, Inches, Feet, PoundsForce, Pounds }) => {
  const m = () => doors.mechanism, c = () => doors.control, v = () => doors.sim.measures, on = () => doors.sim.power;
  const inches = (x, decimals = 1) => `${number(Math.max(0, x) * Inches, decimals)} in.`;
  const hertz = (d) => `${number(60 * Math.abs(d.speed), 1)} Hz, ${d.zone}`;
  const pounds = (force) => `${number(Math.abs(force) * PoundsForce, 0)} lbf ${force >= 0 ? 'opening' : 'closing'}`;
  const percent = (x) => (x < 0 ? '—' : `${number(100 * x, 0)} % of its way`);
  const { BiParting } = Freight, { Most } = FreightSimulation;

  const Lamps = [
    ['CL', 'Both at their close limits', 'amber', () => on() && c().closeLimit],
    ['OL', 'Both at their open limits', 'amber', () => on() && c().openLimit],
    ['DC', 'Landing door’s contact', 'green', () => m().doorClosed],
    ['DI', 'Interlock’s contact', 'green', () => m().doorLock],
    ['GC', 'Gate contact', 'green', () => m().gateSwitch],
    ['RC', 'Retiring cam, lifted', 'amber', () => m().cam.lifted],
    ['BZ', 'Closing buzzer', 'amber', () => c().buzzer],
    ['ZN', 'In the unlocking zone', 'blue', () => m().inZone],
  ];

  const Readings = {
    operator: [
      ['Landing door’s drive', () => hertz(c().door)],
      ['Its two motors', () => pounds(m().landing.motor)],
      ['Gate’s drive', () => hertz(c().gate)],
      ['Its motor', () => pounds(m().gate.motor)],
      ['Buzzer', () => (c().buzzer ? (c().gate.way < 0 || c().settings.constant ? 'sounding' : `sounding, ${number(Math.max(0, c().settings.warning - c().warned), 1)} s to go`) : c().settings.buzzer ? 'silent' : 'turned off')],
    ],
    interlock: [
      ['Retiring cam', () => { const { rise } = m().cam, all = Freight.RetiringCam.Lift; return m().cam.lifted ? 'lifted, clear of the roller' : rise < 0.06 * all ? 'dropped' : `${number(rise * Inches, 2)} in. up`; }],
      ['Roller pushed in', () => inches(m().landing.arm, 2)],
      ['Ratchet', () => {
        const l = m().landing, { Teeth, Depth } = BiParting;
        if (l.caught >= 0) return `holding the hook, tooth ${l.caught + 1}`;
        if (l.down > Teeth[Teeth.length - 1] + 0.01) return 'clear: the hook is below it';
        return l.engaged ? `under the hook, ${number(Math.max(0, Depth - l.arm) * 0.57 * Inches, 2)} in. deep` : 'swung clear of the hook';
      }],
      ['Hook down to the next tooth', () => { const l = m().landing, next = BiParting.Teeth.find((t) => t >= l.down - 0.0005); return next === undefined ? '—' : inches(next - l.down, 2); }],
    ],
    doors: [
      ['Upper section up', () => inches(m().landing.up)],
      ['Lower section down', () => inches(m().landing.down)],
      ['Landing door’s speed, each section', () => `${number(Math.abs(m().landing.downV) * Feet, 2)} ft/s`],
      ['Gate up', () => inches(m().gate.up)],
      ['Gate’s speed', () => `${number(Math.abs(m().gate.upV) * Feet, 2)} ft/s`],
    ],
    cycle: [
      ['Opening time', () => measured(v().openTime, 1, 's')],
      ['Landing door, when the gate started to open', () => percent(v().gateWaited), () => !c().settings.constant && v().gateWaited >= 0 && v().gateWaited < 2 / 3 - 0.005],
      ['Closing time', () => measured(v().closeTime, 1, 's')],
      ['Gate, when the landing door started to close', () => percent(v().doorWaited), () => !c().settings.constant && v().doorWaited >= 0 && v().doorWaited < 2 / 3 - 0.005],
      ['Gate’s average closing speed', () => measured(v().gateSpeed, 2, 'ft/s', Feet), () => v().gateSpeed > Most.gate],
      ['Each section’s average closing speed', () => measured(v().doorSpeed, 2, 'ft/s', Feet), () => v().doorSpeed > Most.door],
    ],
    doorway: [
      ['Pressing on it', () => `${number(m().obstructionForce * PoundsForce, 0)} lbf`],
      ['Gauge reads', () => (m().obstruction === 'gauge' ? `${number(doors.sim.needle * PoundsForce, 0)} lbf` : '—')],
      ['Most on the gauge, last closing', () => (v().gaugeForce > 1 ? `${number(v().gaugeForce * PoundsForce, 0)} lbf` : '—')],
    ],
    car: [
      ['Car floor', () => (Math.abs(m().z) < 0.0005 ? 'level' : `${number(Math.abs(m().z) * Inches, 1)} in. ${m().z > 0 ? 'above' : 'below'} the landing`), () => !m().inZone],
      ['Retiring cam', () => (m().waits ? 'lifting: the car waits for the lock' : m().inZone ? 'reaches the interlock here' : 'can’t reach the interlock here'), () => !m().inZone],
    ],
  };

  const share = (x) => `${number(x, 0)} % (${number(0.6 * x, 0)} Hz)`, times = (x) => `×${number(x, 2)}`;
  const Adjustments = [
    ['doorOpen', 'Landing door, opening speed', 'Q', share],
    ['doorClose', 'Landing door, closing speed', 'W', share],
    ['gateOpen', 'Gate, opening speed', '', share],
    ['gateClose', 'Gate, closing speed', '', share],
    ['low', 'Low speed, for the last of the way', '', share],
    ['nudging', 'Gate, nudging speed', '', share],
    ['torque', 'Closing torque limit', 'F', (x) => `${number(x, 0)} % of rated`],
    ['warning', 'Buzzer before the gate closes', '', (x) => `${number(x, 1)} s`],
    ['follow', 'Landing door open before the gate starts', '', (x) => `${number(x, 0)} %`],
    ['weight', 'Landing door’s sections', 'M', () => `${number(m().landing.section * Pounds, 0)} lb each`],
    ['balance', 'Lower section out of balance', '', (x) => (Math.abs(x) < 0.25 ? 'balanced' : `${number(Math.abs(x) * Pounds, 0)} lb ${x > 0 ? 'heavier' : 'lighter'}`)],
    ['gateWeight', 'Gate', '', () => `${number(m().gate.mass * Pounds, 0)} lb`],
    ['friction', 'Guide shoes’ friction', '', times],
  ];

  const Switches = {
    doorway: [
      ['Light curtain', 'E', () => c().settings.lightCurtain, (x) => doors.setLightCurtain(x)],
      ['Door closing buzzer', '', () => c().settings.buzzer, (x) => doors.setBoard('buzzer', x)],
      ['Close only while the button is held', '', () => c().settings.constant, (x) => doors.setBoard('constant', x)],
      ['Landing door and gate move together', '', () => c().settings.together, (x) => doors.setBoard('together', x)],
    ],
    car: [
      ['Car called to run: lifts the cam', '', () => doors.sim.run, (x) => doors.setRun(x)],
      ['Operators’ power', 'P', on, (x) => doors.setPower(x)],
    ],
    faults: [
      ['Guide rails bent in, halfway', 'X', () => m().settings.debris, (x) => doors.setFault('debris', x)],
      ['A gummed-up locking arm', 'G', () => m().settings.stickyLock, (x) => doors.setFault('stickyLock', x)],
    ],
  };

  const status = () => {
    const s = c().state, { door, gate } = c();
    if (!on()) return ['Operators off', 'bad'];
    if (s === 'closed') return doors.sim.doorsProved ? ['Closed and locked', ''] : doors.sim.run || m().z !== m().zTarget ? ['Closed, not locked', 'busy'] : ['Closed, and unlocked till the car runs', ''];
    if (s === 'opening') {
      const back = c().reopening ? 'Reopening' : 'Opening';
      return [!door.way ? 'Unlocking' : gate.way ? `${back}: gate` : `${back}: landing door`, 'busy'];
    }
    if (s === 'open') return [c().reopen ? 'Held open' : 'Open', 'busy'];
    if (s === 'closing') return [!gate.way ? 'About to close' : door.way ? 'Closing: landing door' : c().nudging ? 'Nudging: gate' : 'Closing: gate', 'busy'];
    if (s === 'stranded') return ['Open, the car away', 'bad'];
    return [c().stuck === 'lock' ? 'Won’t unlock' : `Stalled: ${c().stuck}`, 'bad'];
  };

  return { Lamps, Readings, Adjustments, Switches, status };
};
