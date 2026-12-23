# Elevator Doors 3D

A physics simulation of a center-opening elevator entrance, in three dimensions, in a web page: a harmonic door operator, the clutch or vane on the car door, and the hoistway door's rollers, interlock and closer. It is the web version of [elevatordoors](https://github.com/chris-milton/elevatordoors), the Windows app. The physics is the same except for the GAL clutch, which here is a full LWZ-2.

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
| See through the car door | `V` |
| Hoistway wall | `Z` |

With see-through on, the car door, its brackets and the backs of its vanes are drawn as outlines, since from the car they stand in front of everything worth seeing.

`D` cycles the doors, `I` switches between the GAL LWZ-2 and the Otis 6940A, and `F1` lists the rest of the keys. They are the Windows app's, and `J`.

## What it simulates

- **The operator:** motor, two belt stages, crank arm and link, run by a control board through its speed zones, with a closing torque limit, reversal and nudging.
- **The GAL LWZ-2 clutch, zone lock and interlock:**
  - The MOVFR's crank swings a drive arm on the header. The arm works the car door through the clutch link, so where the door is settles the link's angle.
  - The clutch cam turns with that link. Near closed it holds the close vane swung back out of the rollers' way. Past the cam's edge a cone spring swings the vane out behind the pickup roller.
  - The sensing vane hangs on two links from the open vane. The rollers hold it up against its stops, and through it the retracting arm, the coupler and the locking rod.
  - With no rollers there, away from a landing, it drops. The rod lets the zone lock's bracket down past the roller on its cam, into a catch, and the car door stops about 7/8 in. open.
  - With the hoistway door open there are no rollers there at a landing either. `J` reaches in and holds the sensing vane back by hand, which lifts the bracket and lets the car door open.
  - On the hoistway door, a release roller on a bell crank lifts a link up the door to the beak and its keeper.
- **The Otis 6940A:** one vane between two rollers. One is on the latch. The other is on a sprung lever that swings past center to grip the vane, and is drawn back by a plate on the interlock box as the doors shut.
- **The rest:** the closer weight, the relating cables, the car's level and the unlocking zone, the Otis's restrictor, a hand or a force gauge in the doorway, and two faults.

Two adjustments are the GAL's own: the clutch cam, a few degrees up or down from GAL's setting, and the zone lock's cam along the track.

It takes 10,000 steps a second, in SI units, and shows Imperial ones.

### Where the numbers come from

- **GAL's manuals** ([LWZ-2](https://www.gal.com/wp-content/uploads/2019/05/LWZ-2-INSTRUCTIONS-MANUAL_1.pdf), [MOVFR](https://www.gal.com/wp-content/uploads/2019/05/MOVFR-Installation-Manual.pdf)): what each part of the clutch has done by each quarter inch of travel, its cam's setting, its clearances, and the operator's arm lengths for a 42 in. center opening.
- **Scaled from the figures in those manuals:** the sizes and places of the base, the vanes and their arms.
- **This simulation's own:** the springs' loads, the weights, the zone lock's small levers, the Otis, and all the rest, chosen to behave like the real thing.

Two things differ from GAL's. The left car door panel is driven by the relating cable, where a MOVFR has a second arm for it. And the close vane is fully out by about 1 1/8 in. of travel, where the manual has it out at 1 in. It is no guide to adjusting a real door.

## The code

| | |
|---|---|
| `js/clutch.js` | The LWZ-2, its zone lock, and the drive arm |
| `js/mechanism.js`, `control.js`, `simulation.js`, `doors.js` | The rest of the physics, the control board, a cycle's measurements, and what the page asks of them |
| `js/shapes.js` | Plates, turned parts, springs and bolts, as triangles |
| `js/renderer.js` | Drawing them with WebGL 2: metals and paint, one lamp's shadows, see-through parts |
| `js/scene.js` | The entrance, part by part, and its pose |
| `js/camera.js`, `labels.js`, `app.js` | The view, the labels, and the page |

It uses no libraries.

## Tests

`python bin/serve.py`, then open <http://localhost:8137/tests/index.html>.

They replay 10 scenarios with the Otis fitted, recorded from the Windows app's own C++, and hold this version to the same motion. They hold the GAL clutch to its manual: the timing of its parts opening and closing, its cam's setting, and its zone lock at a landing, away from one, and lifted by hand. Then they measure the drawing itself through whole cycles: that the vanes meet the rollers where the physics has them, that the cam rolls on its roller, that the beak, hook and zone lock catch and clear, and that the car can pass a landing.

`bin/record.ps1` records the scenarios again. It needs the Windows app's source beside this folder, and g++.

## Links

The address can set where it starts: `?equipment=otis&look=interlock`, or `?cycle=2&from=landing`. It takes `equipment` (gal, otis), `car` (inches above the landing), `open`, `cycle` (seconds in, paused), `obstruction` (hand, gauge), `from` (car, front, landing, edge, above), `look=interlock`, `at` (inches across, up, out) with `distance`, and `labels`, `phantom` and `walls` (0 or 1).

## License

MIT. See [LICENSE](LICENSE).
