'use strict';

// The kinds of entrance, all 42 in. wide by 7 ft high, and what differs from
// one to the next: how the doors part, how far each panel goes, what it weighs
// and which of the operator's arms work it.
//
// The leading panel, number 0, opens toward the right seen from the car. It
// carries the clutch (on the car door) or the rollers, interlock and closer
// (on the hoistway door), and its position is meters outward from where its
// leading edge stands shut: the middle of the opening on center-opening
// doors, the strike jamb on the others. Panel 1 is
// - on center-opening doors, the left one, opening the other way;
// - on two-speed doors, the slow one, which runs behind the leading panel at
//   half its speed;
// - and on a single slide, not there.
const Entrance = (() => {
  const Opening = 1.0668, Half = Opening / 2, Height = 2.1336;
  // A panel laps its jamb, and the next panel, by this much.
  const Lap = 0.0254;

  const kinds = {
    center: {
      name: 'Center opening', side: false, panels: 2, strike: 0,
      travel: Half + 0.0127, bumper: Half + 0.008, width: Half + Lap,
      carPanel: 34.0, hatchPanel: 41.0, arms: ['clutch', 'driven'],
      // How far the leading panel goes for the other's one.
      ratio: 1,
      // How far a forearm in the doorway, and a force gauge, keep each leading
      // edge from where it stands shut.
      hand: 0.05, gauge: Half / 2,
      // The hoistway door's closer: its arm and top link, and where on the leading panel.
      closer: { arm: 1.0668, link: 0.3048, at: 0.381 },
      control: {},
    },
    single: {
      name: 'Single slide', side: true, panels: 1, strike: -Half,
      travel: Opening + 0.0127, bumper: Opening + 0.008, width: Opening + Lap,
      carPanel: 62.0, hatchPanel: 75.0, arms: ['side'], ratio: 1,
      hand: 0.1, gauge: Half,
      closer: { arm: 1.3208, link: 0.3048, at: 0.8128 },
      control: { highOpen: 32, openDecel: 48, highClose: 15, closeTorque: 0.92 },
    },
    two: {
      name: 'Two-speed', side: true, panels: 2, strike: -Half,
      travel: Opening + 0.0127, bumper: Opening + 0.008, width: Half + Lap,
      carPanel: 34.0, hatchPanel: 41.0, arms: ['side'], ratio: 2,
      hand: 0.1, gauge: Half,
      // Its arm has the slow panel too, by a link from its middle.
      closer: { arm: 1.3208, link: 0.2667, at: 0.3556, slow: { at: 1.1535 } },
      control: { highOpen: 32, openDecel: 48, highClose: 18, closeTorque: 1.06 },
    },
  };
  for (const [key, kind] of Object.entries(kinds)) {
    kind.key = key;
    // What the doors' speeds make of the panels' masses, as the leading
    // panel's.
    kind.share = 1 + (kind.panels > 1 ? 1 / (kind.ratio * kind.ratio) : 0);
  }
  return { Opening, Half, Height, Lap, ...kinds, all: Object.values(kinds) };
})();
