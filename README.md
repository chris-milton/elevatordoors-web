# Elevator Doors 3D

A physics simulation of an elevator entrance, in three dimensions, in a web page: center-opening, single-slide or two-speed doors; a GAL MOVFR operator with a choice of three interlocks (GAL's LWZ-2 with its clutch, a Westinghouse E5A with a fixed vane, or a Westinghouse B-2 with a solid drive block and a retiring cam), a GAL MONXT with its own, or the Westinghouse operator of 1956 that goes with the B-2; the closer, and the cab behind them. Or a freight entrance: vertical bi-parting doors, the car’s gate, and a freight cab. It grew from [elevatordoors](https://github.com/chris-milton/elevatordoors), the Windows app.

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

With see-through on, the car door, its brackets, the clutch's base and the whole cab but its floor and operating panel are drawn clear and in outline, since from the car they stand in front of everything worth seeing. With it off, the cab's walls are solid, and left out on whichever side it is looked at from.

On the freight entrance only the cab is see-through. The gate is wire mesh, which is seen through anyway.

`D` cycles the doors, `Y` goes to the next kind of doors, `I` changes the interlock, `Shift+I` the operator, and `F1` lists the rest of the keys.

## What it simulates

- **Three kinds of doors,** each 42 in. wide by 7 ft high:
  - Center opening: two panels parting from the middle.
  - Single slide: one wide panel, shutting against a strike jamb.
  - Two-speed: a fast panel, and a slow one behind it that a relating cable takes along at half the speed.
  - Each leading panel has a sight guard bolted down its edge, a strip that stands out toward the car door, so that the hoistway isn’t seen between the two.
  - Both jambs have a plate with the floor, raised and in braille, and the star of a main landing, sized and placed by the [2010 ADA Standards](https://www.access-board.gov/ada/chapter/ch04/#407-2-3-hoistway-signs).
- **The GAL MOVFR operator:**
  - The motor turns the intermediate shaft by V-belt, and that turns the drive pulley by roller chain, each 6 to 1.
  - A crank across the drive pulley's face swings a drive arm through a connecting link. Center-opening doors have an arm for each panel, on either end of the crank. Side-opening doors have one long arm on a stand.
  - Cams on the pulley's shaft tell the board where the doors are. Opening, it runs slow for the first 1/2 in., fast to three quarters of the way, then at medium speed, then slow for the last 4 in. Closing, it runs fast, then slow for the last 4 in. The board's lamps and the drive's display show it.
  - Stop rollers on the pulley meet a fixed stop at either end.
  - The board also limits the closing torque, reopens the doors, and nudges them shut 20 s after the light curtain first held them, however often it has been clear since.
- **The GAL LWZ-2 clutch, zone lock and interlock:**
  - The drive arm works the car door through the clutch link, so where the door is settles the link's angle.
  - The clutch cam turns with that link. Near closed it holds the close vane swung back out of the rollers' way. Past the cam's edge a cone spring swings the vane out behind the pickup roller.
  - The sensing vane hangs on two links from the open vane. The rollers hold it up against its stops, and through it the retracting arm, the coupler and the locking rod.
  - With no rollers there, away from a landing, it drops. The rod lets the zone lock's bracket down past the roller on its cam, into a catch, and the car door stops about 7/8 in. open.
  - With the hoistway door open there are no rollers there at a landing either. `J` reaches in and holds the sensing vane back by hand, which lifts the bracket and lets the car door open.
  - On the hoistway door, a release roller on a bell crank lifts a link up the door to the beak and its keeper.
- **The Westinghouse E5A interlock and its fixed vane,** in place of GAL's:
  - The vane is one long channel bolted to the car door. Nothing on it moves. It is two feet long here, so that it still opens the hoistway door with the car ten inches off the landing. Two nylon blocks on the hoistway door stand either side of it, tied by a spring.
  - Opening, the vane comes up to the opening block and turns it on its pin. The block's heel pushes the lock plate's bracket over, and the plate swings up about its far bolt, taking the beak and its hook with it. The contact breaks after about 0.34 in. of car door travel, the hook is clear at 0.44 in., and the block's tail comes down on its stop bolt. From there the vane pushes the door, which moves at a little over 1/2 in.
  - Closing, the operator starts the car door quicker than the closer can bring the hoistway door after it. The vane crosses the gap, knocks on the closing block and bounces off it a time or two. By about the middle of the way the closer has the opening block back on the vane, and it stays there, the hook held up over the keeper. Once the hoistway door is shut, the vane backs off, the block turns back, and the plate drops the hook behind its keeper and the bridge onto its contacts.
  - Opening, if the hoistway door gets ahead of the vane, the closing block catches it.
  - The key lifts the plate from the landing. A door let go of shuts by its closer, and the beak rides up over the keeper.
  - There is no zone lock with it, so away from a landing the car door opens by itself.
- **The Westinghouse B-2, with its solid drive block and a retiring cam,** in place of either:
  - The drive block is solid, with a slot in it, on the hoistway door where GAL's pickup rollers would be, and has no moving parts. A vane fixed to the car door stands in the slot. It only drives the door, and has nothing to do with the lock.
  - The lock's latch is on the door's own hanger. It rests on a stop there, and its nose drops in behind the low end wall of a box on the header. A copper strip under a block on the nose comes down on two fingers in the box, and that is the lock contact.
  - A shaft goes along the header from the box to the side, and on its end an arm is clamped, with a roller. On the car's header beside the operator is the retiring cam. It stays down wherever the car stands, and the door there is shut but not locked. Its motor lifts it only for the car to run: the latch drops, the contact is made, and then the car moves.
  - As the car stops the motor lets go and the cam comes down. It pushes the roller in 1 3/16 in., and the shaft turns. A pin across it, in the box, pushes one end of a lever down, and the lip at the other lifts the latch's nose clear of the wall. All the way down, the cam works a switch, and only that lets the operator start. The vane crosses the 5/16 in. it has in the slot and takes the door along.
  - The lever only lifts. Shut by hand with the car away, the door's latch rides up over the wall and drops behind it by itself.
  - Closing, the other side of the slot pushes the door, or the closer brings it after the vane.
  - The cam reaches the roller up to 9 1/4 in. off level. The vane is a little longer than that, so in the last two inches it is in the slot of a door that is still locked, and the car door can't open either. Farther off it opens by itself.
  - The key lifts the latch with a rod from below, with the car away. Without power the cam falls, as it does at every stop. A switch under *The car* calls it to run where it is, to watch the lock work.
- **The Westinghouse Master type operator, of 1956,** in place of the MOVFR, with any of those three interlocks. It is what the B-2 went with:
  - A motor turns a worm, and that a gear, 36 to 1. On the gear's shaft is one crank, and a link from it swings the one drive arm.
  - On center-opening doors a long bar goes across the doorway from that arm to the other, from over the one's pivot to under the other's, so that they swing opposite ways. Between the ends the other panel is a little behind, up to 7/8 in.
  - Cams on the same shaft, in the box behind the gear, cut resistors in and out for the motor's speeds.
- **The GAL MONXT operator, its NXT clutch and its two interlocks,** in place of the MOVFR and whichever interlock that had:
  - The motor turns a toothed belt along the header, with no gears, chain or crank. An encoder on it tells the board where the doors are, so there are no cams or limit switches either.
  - The belt isn't fastened to the car door. It is hitched to a lever on the clutch, and has to turn that over before the door will follow. As the lever turns, two bars draw apart and spread the clutch's vanes between the two rollers on the hoistway door.
  - The opening side's vane is the sensing vane. It meets the release roller and pushes it over to its stop screw, which lifts the hoistway door's keeper out of its interlock. Then the vane itself has to give, and pushes a strip down the clutch's middle, which lifts the car door's keeper out of an interlock on the header.
  - Away from a landing there is no roller to push the vane back, so the car door's keeper stays down. The car door is locked, and there is no zone lock.
  - Spread, the lever is on dead center and a locking arm holds it there. Closing, an angle on the header pushes that arm over in the last 3/8 in., and the belt goes on to fold the clutch and drop both keepers.
  - On center-opening doors each interlock has a rocker too. The clutch's keeper pushes it up behind a fixed keeper on the other panel, so both panels are locked. On the car door each panel hangs from the belt by a lever of its own.
- **The spring arm closer** on the hoistway door. An arm stands on a base at the end of the sill, and a link from its top pulls the door shut. A spring beside it, squeezed between the base and a guide clamped to the arm, does the work. On two-speed doors another link from the middle of the arm has the slow door. Opening squeezes the spring more, so it pulls about twice as hard with the door open as with it shut. Each is set up to its own strength, drawn by chance each time the page is opened, from 0.7 to 1.5 times its usual 9.4 lb at a shut door, as no two in a real building are alike. The weakest still shuts and locks the door by itself from anywhere. The slider moves the guide along the arm, and **Reset** goes back to what was drawn.
- **The freight entrance,** 8 ft wide by 8 ft high, with a car 10 ft deep:
  - The landing door is two steel sections, one above the other, each the other's counterweight. Two chains over sheaves join them, so one goes up as the other comes down. A motor on each sheave drives them, and an encoder tells the board how far they are.
  - Open, the lower section's top is the sill that trucks roll over. A rubber astragal on the upper section's edge meets it when they shut, and a spring latch at each corner holds the two together.
  - The car's gate is one section of wire mesh, 6 ft high, lifted by chains, with its counterweight beside the opening and its own motor.
  - The interlock stands beside the opening. A hook on the lower section's hanger bar hangs over a ratchet on the locking arm. Locked, the door gives 5/16 in. and the ratchet has it. The bridge on the arm's head makes the lock contact, and the door has a contact of its own.
  - A retiring cam on the car unlocks it. Its motor holds it up and back only while the car runs. Let go of, at every stop, it drops by its own weight, swings out on its links and pushes the roller over. It reaches the roller within about 9 in. of the landing, and not past 10.
  - Shut with the car there, the door stays unlocked. For the car to run the cam lifts, the arm swings home, and only then does it move.
  - Opening: the landing door starts, and the gate follows once the door is two thirds open. Closing: a buzzer sounds for 5 s, the gate comes down, and the landing door starts once the gate is two thirds shut.
  - The light curtain holds them open, and after 20 s they nudge. With it off, the gate stalls on what is under it and goes back up. `B` puts a loaded pallet on the sills, or a force gauge under the gate.
  - They can be made to close only while the button is held. Let go of it, and they open again.
  - The closing buzzer can be turned off, and the 5 s go with it. It still sounds when they nudge.
  - The landing door has power only with the car there, and nothing else closes it. The unlocking chain in the landing's key box swings the arm clear by hand, and with the car away the door can then be pulled open. It stays open till the car is back.
  - Without power the cam falls, which unlocks the door, and it stays wherever it is put.
- **The rest:** the relating cables, the car's level and the unlocking zone, a hand or a force gauge in the doorway, and two faults.

Two adjustments are the GAL clutch's own: its cam, a few degrees up or down from GAL's setting, and the zone lock's cam along the track. The E5A has two others: where the vane is bolted along the car door, and the opening block's stop bolt. With the bolt too far out the hook can't lift clear, and the doors stall. The solid block slides along by the slots in its base, which shares out the play on either side of the vane, and its retiring cam can be set nearer the landing or back. Too far back and it doesn't lift the latch clear. The MONXT has its release roller's stop screw. Farther out, more of the clutch's movement goes to the hoistway door's keeper and less to the car door's. Too far either way and one of them stays locked.

It takes 10,000 steps a second, in SI units, and shows Imperial ones.

### Where the numbers come from

- **GAL's manuals** ([LWZ-2](https://www.gal.com/wp-content/uploads/2019/05/LWZ-2-INSTRUCTIONS-MANUAL_1.pdf), [MOVFR](https://www.gal.com/wp-content/uploads/2019/05/MOVFR-Installation-Manual.pdf), and the MONXT's, DOC-0137N): what each part of the clutch has done by each quarter inch of travel, its cam's setting, its clearances, the operator's arm lengths for 42 in. openings, where its cams are set, and its speeds from the factory. For the MONXT: the motor's rating, how far the belt goes to work the clutch, its high and nudging speeds and closing torque, the energy it closes the doors with, and what each part of its clutch and interlocks does.
- **Scaled from the figures in those manuals:** the sizes and places of the clutch's base, the vanes and their arms, and of the operator's plate, pulleys, box, motor and board; and all of the MONXT, its clutch and its interlocks.
- **The closer:** how it goes together, and the spring's length, which gives the drawing its scale, are from G.A.L.'s [parts list for its arm closers](https://www.gal.com/wp-content/uploads/2019/05/ARM-CLOSERS.pdf) (CL-5). The spring's stiffness and the weights are this simulation's own.
- **The E5A:** how it works is from Westinghouse's patent for this kind of lock ([US 3,447,637](https://patents.google.com/patent/US3447637A/en)). Where it stands on the door, the space between its blocks and the vane's clearances are from TK Elevator's [LD-16 door operator manual](https://shop-us.tkelevator.com/media/download_files/component_manuals/ld_16_udo_mod.pdf), and its looks from photographs. The inside of the lock box, the key's rod, the weights, the springs and the exact strokes are this simulation's own.
- **The B-2 and its solid block:** the lock's parts, and how they go together, are from the exploded view in Adams Elevator Equipment's Schindler and Westinghouse parts catalog (pages 332 and 333), and so are the four drive blocks there were. This is the longest, 10 in. over its base with a 1 5/8 in. slot. How it is mounted is from a photograph of one. The catalog gives no measures of the lock, so those are reckoned from the picture, by a 3 1/4 in. hanger roller. That a retiring cam works it, lifted only for the car to run, and that the block is about where GAL's rollers are, is from someone who knows these doors. The cam is the freight entrance's. Where the lock stands over the door, how deep the latch's hold is, and the key's rod are this simulation's own.
- **The Master type operator:** how it goes together and looks is from the picture of one in Westinghouse's passenger elevator buyer's guide of 1956. That gives no measures, and shows it only on center-opening doors. Here its arms hang on the door as the MOVFR's do, and the crank, link and bar are set for the door to go about as it does with that. It changes speed where the MOVFR does, and by as much. That it senses a stall, the gear's ratio, the arm for side-opening doors, and that its cams are in the box are this simulation's own.
- **The freight entrance:** how its parts go together, its clearances, the interlock's settings and the order things happen in are from [The Peelle Company](https://www.peelledoor.com/)'s guides to installing and maintaining its doors, gates and interlocks, and from a patent of 1942 ([US 2,300,630](https://patents.google.com/patent/US2300630A/en)). The speeds, the warning, how far along the one must be before the other starts, and when the door counts as closed are from the elevator code ([ASME A17.1-2004](https://archive.org/details/gov.law.asme.a17.1.2004), 2.12 and 2.13). The weights, the motors, the cam's shape, the sizes the guides leave out, the looks and the cab are this simulation's own.
- **This simulation's own:** the springs' loads, the weights, the zone lock's small levers, the cab, and all the rest, chosen to behave like the real thing.

Where it departs from GAL's:

- The close vane is fully out by about 1 1/8 in. of travel, where the manual has it out at 1 in.
- The manual gives the ramps in seconds. They are taken here to be for 120 Hz.
- That manual sets the E5A's clearances for its own clutch: 0.688 in. on the opening side and 0.295 in. on the closing side. They are the other way about here. A vane that can't move would leave the hoistway door 0.7 in. short of open.
- With the E5A or the solid block the operator opens more gently than its factory settings, since only the closer holds the hoistway door to the vane. Any faster, and the door runs on ahead and knocks. It closes as it does with GAL's clutch, knock and all.
- Side-opening doors start slower than the factory's settings, with less closing torque and a quicker slowdown. At the factory's they would close harder than the code allows, and arrive open with a bang.
- The MONXT's slow and final speeds are higher than the ones it is shipped with, and its ramps shorter. Those are for setting it up, to be raised on the job. On side-opening doors its closing torque is lower, to stay within the code's 30 lbf.
- The MONXT's keepers are 12 mm deep in their interlocks. The manual gives only the least the code allows, 7 mm.

It is no guide to adjusting a real door.

## The code

| | |
|---|---|
| `js/entrance.js` | The kinds of doors, and what differs from one to the next |
| `js/clutch.js` | The LWZ-2, its zone lock, and the drive arms |
| `js/blocks.js` | The E5A's blocks and the fixed vane |
| `js/solidblock.js` | The solid block and its vane, and the measures of the B-2 lock |
| `js/nxt.js`, `beltcontrol.js` | The MONXT's belt, clutch and car door interlock, and its board |
| `js/mechanism.js`, `control.js`, `simulation.js`, `doors.js` | The rest of the physics, the control board, a cycle's measurements, and what the page asks of them |
| `js/freight.js`, `freightcontrol.js` | The freight entrance's physics, its board and measurements. Each landing's door, the gate and the cam are separate, so that a car can have one gate for many landings |
| `js/look.js` | What the drawing is made of: metals, paints, lamps, and small parts used over and over |
| `js/master.js`, `masterparts.js` | The Master type operator: its arms, and the drawing |
| `js/operator.js` | The MOVFR |
| `js/monxt.js` | The MONXT, its clutch and its interlocks |
| `js/blockparts.js` | The solid block, its vane, and the B-2 lock with its shaft and roller |
| `js/camparts.js` | The retiring cam, for that and for the freight entrance |
| `js/cab.js` | The cab |
| `js/scene.js` | The entrance, part by part, and its pose |
| `js/freightscene.js`, `freightcab.js` | The freight entrance and its cab |
| `js/freightpanel.js` | What the page's panel shows for it |
| `js/app.js` | The page |
| `core/js` | What draws it, turns the view and puts up the labels, and the spring closer: [elevator-core](https://github.com/chris-milton/elevator-core), a submodule |

It uses no libraries. Nothing before `app.js` in that list knows about the page, so another app can use the doors as they are: `new Doors()` runs them, and `new Scene(Entrance.two)` draws them, or `new FreightScene()` the freight entrance. Clone it with `git clone --recurse-submodules https://github.com/chris-milton/elevatordoors-web.git`.

## Tests

`python core/bin/serve.py`, then open <http://localhost:8138/tests/index.html>.

They hold the clutch to its manual: the timing of its parts opening and closing, its cam's setting, and its zone lock at a landing, away from one, and lifted by hand. They hold the E5A to its order, its hook to its keeper, and the hoistway door to its vane. They hold the solid block to its order, its operator to waiting for the cam, and its cam to how far off level it may unlock the door. They hold the MONXT to the order in which it unlocks and locks both doors, to staying shut away from a landing, and to going on again after the power, a hand or the car leaving has caught it at any moment. They run every kind of doors, and hold each to the code's closing energy and force, and the operator to its manual's arm lengths and cam settings. Then they measure the drawing itself through whole cycles: that the vanes meet the rollers where the physics has them, that the cam rolls on its roller, that the beak and zone lock catch and clear, that the operator's crank, links, arms and chain stay joined, and that the car can pass a landing. They hold the freight entrance to the code's order and speeds, its interlock to its guide, and its drawing to both: that the sections meet, that the hook and ratchet catch and clear, that the cam is on the roller and the bridge on its contacts just when they should be, and that nothing on the car comes near what is on the wall. `?part=2/4` runs the second quarter of them, so several pages can share the work.

## Links

The address can set where it starts: `?doors=two&look=interlock`, or `?cycle=2&from=landing`. It takes `doors` (center, single, two, freight), `interlock` (gal, e5a, block), `operator` (movfr, monxt, master), `car` (inches above the landing), `open`, `cycle` (seconds in, paused), `obstruction` (hand, gauge), `closers` (0 to 0.99, for the same closer each time, or `alike` for the usual one), `from` (car, front, landing, edge, above), `look=interlock` (or `look=block`, for the solid block), `at` (inches across, up, out) with `distance`, and `labels`, `phantom`, `cab` and `walls` (0 or 1).

## License

MIT. See [LICENSE](LICENSE).
