# Elevator Doors 3D

A physics simulation of an elevator entrance, in three dimensions, in a web page: center-opening, single-slide or two-speed doors, a GAL MOVFR operator, the clutch or vane on the car door, the hoistway door's rollers, interlock and closer, and the cab behind them. It grew from [elevatordoors](https://github.com/chris-milton/elevatordoors), the Windows app. With center-opening doors and the Otis interlock, its physics is still the same as that app's.

Open `elevator-doors-3d.html` in a browser. It is the whole thing in one file: nothing to install, no web server and no network, and it can be copied anywhere by itself. It needs WebGL 2, which current browsers have.

`index.html` is the same page in separate files, for working on. It opens from disk too. `python bin/build.py` puts them together again after a change.

## Looking around

| | |
|---|---|
| Turn it | Drag |
| Zoom toward the pointer | Scroll, or pinch |
| Slide it | Right-drag, or Shift and drag |
| The whole entrance again | Double-click, or `0` |
| From the car, straight on, the landing, edge-on, above | `1` to `5` |
| Part labels | `A` |
| See through the car door and the cab | `V` |
| Cab | `U` |
| Hoistway wall | `Z` |
| Shadows, off for a slower graphics card | `S` |

With see-through on, the car door, its brackets, the backs of its vanes and the whole cab but its floor and operating panel are drawn clear and in outline, since from the car they stand in front of everything worth seeing. With it off, the cab's walls are solid, and left out on whichever side it is looked at from.

`D` cycles the doors, `Y` goes to the next kind of doors, `I` switches between the GAL LWZ-2 and the Otis 6940A, and `F1` lists the rest of the keys.

## What it simulates

- **Three kinds of doors,** each 42 in. wide by 7 ft high:
  - Center opening: two panels parting from the middle.
  - Single slide: one wide panel, shutting against a strike jamb.
  - Two-speed: a fast panel, and a slow one behind it that a relating cable takes along at half the speed.
- **The GAL MOVFR operator:**
  - The motor turns the intermediate shaft by V-belt, and that turns the drive pulley by roller chain, each 6 to 1.
  - A crank across the drive pulley's face swings a drive arm through a connecting link. Center-opening doors have an arm for each panel, on either end of the crank. Side-opening doors have one long arm on a stand.
  - Cams on the pulley's shaft tell the board where the doors are. Opening, it runs slow for the first 1/2 in., fast to three quarters of the way, then at medium speed, then slow for the last 4 in. Closing, it runs fast, then slow for the last 4 in. The board's lamps and the drive's display show it.
  - Stop rollers on the pulley meet a fixed stop at either end.
  - The board also limits the closing torque, reopens the doors and nudges them shut.
- **The GAL LWZ-2 clutch, zone lock and interlock:**
  - The drive arm works the car door through the clutch link, so where the door is settles the link's angle.
  - The clutch cam turns with that link. Near closed it holds the close vane swung back out of the rollers' way. Past the cam's edge a cone spring swings the vane out behind the pickup roller.
  - The sensing vane hangs on two links from the open vane. The rollers hold it up against its stops, and through it the retracting arm, the coupler and the locking rod.
  - With no rollers there, away from a landing, it drops. The rod lets the zone lock's bracket down past the roller on its cam, into a catch, and the car door stops about 7/8 in. open.
  - With the hoistway door open there are no rollers there at a landing either. `J` reaches in and holds the sensing vane back by hand, which lifts the bracket and lets the car door open.
  - On the hoistway door, a release roller on a bell crank lifts a link up the door to the beak and its keeper.
- **The Otis 6940A:** one vane between two rollers. One is on the latch. The other is on a sprung lever that swings past center to grip the vane, and is drawn back by a plate on the interlock box as the doors shut. On center-opening doors it comes with the Windows app's operator, and on the others with the MOVFR.
- **The rest:** the closer weight, the relating cables, the car's level and the unlocking zone, the Otis's restrictor, a hand or a force gauge in the doorway, and two faults.

Two adjustments are the GAL's own: the clutch cam, a few degrees up or down from GAL's setting, and the zone lock's cam along the track.

It takes 10,000 steps a second, in SI units, and shows Imperial ones.

### Where the numbers come from

- **GAL's manuals** ([LWZ-2](https://www.gal.com/wp-content/uploads/2019/05/LWZ-2-INSTRUCTIONS-MANUAL_1.pdf), [MOVFR](https://www.gal.com/wp-content/uploads/2019/05/MOVFR-Installation-Manual.pdf)): what each part of the clutch has done by each quarter inch of travel, its cam's setting, its clearances, the operator's arm lengths for 42 in. openings, where its cams are set, and its speeds from the factory.
- **Scaled from the figures in those manuals:** the sizes and places of the clutch's base, the vanes and their arms, and of the operator's plate, pulleys, box, motor and board.
- **This simulation's own:** the springs' loads, the weights, the zone lock's small levers, the Otis, the cab, and all the rest, chosen to behave like the real thing.

Where it departs from GAL's:

- The close vane is fully out by about 1 1/8 in. of travel, where the manual has it out at 1 in.
- The manual gives the ramps in seconds. They are taken here to be for 120 Hz.
- Side-opening doors start slower than the factory's settings, with less closing torque and a quicker slowdown. At the factory's they would close harder than the code allows, and arrive open with a bang.

It is no guide to adjusting a real door.

## The code

| | |
|---|---|
| `js/entrance.js` | The kinds of doors, and what differs from one to the next |
| `js/clutch.js` | The LWZ-2, its zone lock, and the drive arms |
| `js/mechanism.js`, `control.js`, `simulation.js`, `doors.js` | The rest of the physics, the control board, a cycle's measurements, and what the page asks of them |
| `js/shapes.js` | Plates, turned parts, springs and bolts, as triangles |
| `js/renderer.js` | Drawing them with WebGL 2: metals and paint, one lamp's shadows, see-through parts |
| `js/look.js` | What the drawing is made of: metals, paints, lamps, and small parts used over and over |
| `js/operator.js` | The MOVFR, and the Windows app's operator |
| `js/cab.js` | The cab |
| `js/scene.js` | The entrance, part by part, and its pose |
| `js/camera.js`, `labels.js`, `app.js` | The view, the labels, and the page |

It uses no libraries. Nothing before `camera.js` in that list knows about the page, so another app can use the doors as they are: `new Doors()` runs them, and `new Scene(Entrance.two)` draws them.

## Tests

`python bin/serve.py`, then open <http://localhost:8137/tests/index.html>.

They replay 10 scenarios with the Otis fitted, recorded from the Windows app's own C++, and hold this version to the same motion. They hold the GAL clutch to its manual: the timing of its parts opening and closing, its cam's setting, and its zone lock at a landing, away from one, and lifted by hand. They run every kind of doors with either interlock, and hold each to the code's closing energy and force, and the operator to its manual's arm lengths and cam settings. Then they measure the drawing itself through whole cycles: that the vanes meet the rollers where the physics has them, that the cam rolls on its roller, that the beak, hook and zone lock catch and clear, that the operator's crank, links, arms and chain stay joined, and that the car can pass a landing. `?part=2/4` runs the second quarter of them, so several pages can share the work.

`bin/record.ps1` records the scenarios again. It needs the Windows app's source beside this folder, and g++.

## Links

The address can set where it starts: `?equipment=otis&look=interlock`, or `?cycle=2&from=landing`. It takes `equipment` (gal, otis), `doors` (center, single, two), `car` (inches above the landing), `open`, `cycle` (seconds in, paused), `obstruction` (hand, gauge), `from` (car, front, landing, edge, above), `look=interlock`, `at` (inches across, up, out) with `distance`, and `labels`, `phantom`, `cab` and `walls` (0 or 1).

## License

MIT. See [LICENSE](LICENSE).
