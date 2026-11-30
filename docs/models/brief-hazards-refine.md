# Puttlandia Model Brief: Course Hazards, Batch 1, Refinement Pass

## What this is

A second pass on five models from Batch 1. Everything in `model-brief-hazards.md` still applies:

- course scale (the ball is 0.56 across);
- the house style and the technical contract;
- the deliverables and the acceptance checks.

This brief lists only what changes. Keep each model's file name, `rig` keys, anchors and named faces unless a card says otherwise, so the game code doesn't change.

**Checked in code on 2026-11-20.** Every model in Batch 1 builds, uses one material, is under budget, and has its rig groups, anchors and named faces where the brief asked. The ball fits through every opening listed except the drawbridge's (see 2). The loop-de-loop's track points sit 0.28 off the track the whole way round, which is exactly right. The magnet, pop-up board, turnstile, turntable, updraft fan, sprinkler and loop-de-loop need no changes.

**New for this pass:**

- The three set pieces (frog, drawbridge, pendulum) may use **up to 1,200 triangles** each.

---

## 1. Big Mouth Frog (`big-mouth-frog.mjs`): more character

**What works:** the jaw opens cleanly, the ball clears the open mouth with room to spare, and the closed mouth seals it.

**What reads poorly:**

- It's a stack of boxes. The closed head is one flat slab, so from the course camera it reads as a crate with eyes.
- The eyelids are flat bars that read as a unibrow.
- The lily pad is hidden under the body.

**Changes:**

- **Round it.** Build the head and body from chamfered, many-sided forms (8 to 12 sides) with no flat slab faces bigger than the eye. Give it a squat pear shape: wide at the hips, the head a broad dome.
- **A smile.** Give it a wide mouth line that curls up at both corners and wraps round the sides of the head, visible when closed as a dark seam with the lips' edges slightly proud.
- **Cheeks.** Two soft candy-pink blush patches below the eyes. They are separate faces, so they take a colour slot (`cheeks`).
- **Eyes.**
  - Big domed eyes on raised turrets.
  - A cream eyeball, a brass iris with a dark slot pupil, and one small cream catchlight face on each.
  - **The lids follow the eye's dome**: curved caps that slide down over the top third. They stay on the same `eyelids` slide.
- **Mouth inside.**
  - When open, a pink mouth lining, with the dark throat behind it.
  - Add a **tongue lying flat on the mouth floor, its top at y = 0.04 or lower**, running out over the lower lip like a welcome mat. The ball rolls over it into the throat.
  - The tongue is static and part of the body, not the jaw.
- **Lily pad.** A visible pad plinth, 3.4 across with a notch at the back, at y = 0 to 0.06, sticking out at least 0.3 beyond the frog all round.
- **Legs.**
  - Back legs folded at the hips, with three round toe pads each.
  - Front feet turned slightly out either side of the mouth.
  - None of them may come within 0.8 of x = 0 in front of the mouth.
- **Clearance (unchanged):** with `jaw` at -38, the mouth is at least 1.5 wide x 0.95 tall at the lip, and `anchor-mouth` stays where it is.
- **Options:** add `cheeks` to the colour slots. Every colorway keeps candy-pink cheeks except `bubblegum`, which uses cream.

---

## 2. Drawbridge Castle (`drawbridge-castle.mjs`): a real castle, and the bridge must be flush

**Must fix: the bridge's step.** With the bridge down, its deck top is 0.24 above the turf at the gateway, so a rolling ball meets a 0.24 step at the tunnel's mouth.

- The deck top must be **at most 0.10** above y = 0.
- The deck's inner end, at the hinge, must be **bevelled down to y = 0, flush with the tunnel floor**.
- The outer end stays bevelled to the turf.
- The side kerbs may stay, but **keep them outside x = ±0.65**, so a ball at x = ±0.45 doesn't scrape them (today it comes within 0.24).

**What reads poorly:**

- **From overhead, the roof is a flat black rectangle.** The course camera looks down, so that black reads as a hole in the castle, and it is the most-seen face.
- The towers barely rise above the gatehouse.
- At rest, the raised bridge hides the gateway, so the front is one brown board.

**Changes:**

- **The top.** A stone wall-walk in the trim colour, with flagstone seams (alternating two close stone tones), surrounded by **crenellations on all four sides** in a regular rhythm. Never dark.
- **The towers.**
  - Taller: their caps' tips at about 3.6, so they rise clearly above the gatehouse's crenellations at about 2.4.
  - A crenellated ring under each cap, and two arrow slits each.
  - A **pennant flag on each cap's tip**, a small triangular cloth on a short pole. Each is its own group, `flag-left` and `flag-right`, with a hinge on axis y, range [0, 360]. The game turns them to the wind.
- **The gateway.**
  - Chunky voussoir stones round the arch.
  - A rope-winch drum either side of the arch, above it: decoration showing how the bridge is raised. No chains.
  - With the bridge down, the arch, the voussoirs and the portcullis show clearly.
- **The raised bridge.** Give its outside face (the face seen at rest) iron straps and a ring at its top, so it reads as a drawbridge rather than a door.
- **Size:** about 3.8 wide x 3.6 tall x 1.8 deep. The tunnel (1.5 wide x 1.3 tall) and both anchors are unchanged.

---

## 3. Pendulum Clock Gate (`pendulum-gate.mjs`): a showpiece, not a sign gantry

**What works:** the swing, its range, the bob's clearance (0.06 at rest, rising to 0.59 at ±40, so a ball can slip under it at the ends of the swing), and the `span` knob.

**What reads poorly:** it looks like a road-sign gantry with a thin wire and a coin on the end. The pendulum is the star and it's the smallest thing there.

**New concept: a grandfather clock that has stepped over the lane.** Think of a tall-case clock split down the middle: its two halves stand either side of the lane as the posts, with its hood and dial on a bridge over the top.

- **Posts:** clock-case columns, not plain timber.
  - Each is about 0.6 x 0.6, with a stepped plinth, a raised panel on its front, and a carved capital.
  - They are hollow-looking: an inset darker panel on the face toward the lane.
  - The posts' inner faces stay `span` apart.
- **The hood over the lane:** a proper clock hood, about 1.8 wide x 1.4 tall x 0.9 deep, centred on the beam:
  - a broken-pediment top with two scrolls and a brass finial;
  - a **round dial, 1.1 across**, inside a brass bezel, with **12 raised hour blocks** (no numbers);
  - **two hands**: `hour` and `minute`, each a hinge on axis z, range [0, 360], with the pivot at the dial's centre. The game sets the time.
  - Keep `clock-face` as the named face under the hands, for the game's dial colour.
- **The beam:** an arched lintel under the hood, with a scalloped fretwork trim along its underside, not a flat plank.
- **The pendulum (`pendulum`, same hinge, same pivot (0, 3.55, 0) and range [-40, 40]):**
  - **The rod** is an ornamental brass lyre: two rods 0.06 thick joined by a fretwork ring halfway down, about 0.3 wide. It reads at a distance.
  - **The bob** is a sunburst brass disc **1.3 across x 0.22 thick**, with a raised rim, a smaller inner disc and 12 short rays. It still stands in the x-y plane.
  - **Clearance (unchanged):** the bob's lowest point is at y = 0.06 at rest.
- **The cuckoo:**
  - A little door in the hood above the dial, with a cuckoo bird behind it.
  - `cuckoo`: a slide on axis z, range [0, 0.35]. The bird pops out (toward +z) on the hour.
  - `cuckoo-door`: a hinge on axis y, range [0, -100], with the pivot on its left edge. The door opens out of the bird's way.
- **Weights:** two brass pine-cone weights hanging on short chains below the hood, either side of the pendulum's pivot. They are static, and they hang outside x = ±0.5, so the swinging rod never touches them.
- **Size:** about 7.6 wide (at `span` 6.4) x 5.2 tall x 1.0 deep.
- **Options:** keep the colorways. `town-hall` becomes walnut cases, a cream dial, brass, and a red pediment. Add `dial` to the colour slots.

---

## 4. Wave Machine (`wave-machine.mjs`): fit it to where it stands

**How the game uses it (Pink-Beak Atoll's signature hole):**

- A shallow water channel covers the full width of the lane for most of one section.
- Its current pushes the ball **across** the lane, one way and then the other, every 4 to 5 seconds.
- The wave machine is the cause: it stands **outside the lane, beside the rail**, facing in across the lane. The game turns the model so its front faces the water.
- **The ball can be anywhere in the channel, right up to the rail, so nothing may reach into the lane at ball height.**

**The problem with the current model:** the paddle swings inside a window from y = 0.14 to 0.72, but the lane's rail is 0.5 tall and 0.45 thick. Standing outside the rail, the window is mostly hidden behind it and the paddle can't be seen to touch the water.

**Changes:**

- **Raise the works.** The machine stands on a plinth or legs, so the paddle window's sill is at **y = 0.6**, above the rail.
- **A sluice over the rail.** A short open chute comes out of the front, below the window. It reaches **0.65 forward** (enough to clear the rail's 0.45 thickness), with its lip at y = 0.6, over the water. The game pours water from it.
  - Add an anchor `spout` at the lip's centre.
  - Nothing else reaches past the housing's front by more than 0.65, and nothing below y = 0.58 reaches past it at all.
- **The paddle (`paddle`, same hinge and range):** keep it inside the raised window, rocking toward and away from the lane. Make it bigger in the window: about 1.1 wide x 0.5 tall.
- **Make it read as a seaside pier machine, not a cooler:**
  - A **scalloped striped awning** in cream and red, sloping forward over the window, instead of the flat lid with one stripe.
  - A row of three crest-shaped wave cut-outs along the top edge of the housing.
  - The porthole and the crank wheel stay.
- **Size:** about 1.8 wide x 1.7 tall x 1.0 deep, plus the sluice.

---

## 5. Log Flume Run (`flume-run.mjs`): match the hole it is built for

**How the game uses it (the Tall Timbers' signature hole):**

- A walled flume runs along **one side of the lane**, against the rail, for most of a section (about 4 to 6 long).
- Get the ball into its open mouth and the flow carries it toward the green; miss the mouth and you take the long way round.
- The flume's channel is **1.6 to 1.8 wide** in the game's rules today.

**The problems with the current model:**

- Its channel is 1.2 wide, narrower than the game's 1.6 to 1.8.
- It comes only in 2.0 lengths, so a 4.6 run can't be built from it.
- It has a wall on both sides, so against the lane's rail it makes a double wall.

**Changes (all knobs):**

- `inner`: a number, default 1.6, min 1.2, max 1.8. The channel's inside width. Walls stay 0.36 thick.
- `length`: a number, default 2.0, min 1.0, max 6.0. One piece is built at any length.
  - The strap bands stay their own size, and repeat every 1.5 or so, rather than stretching.
  - The cross-braces repeat the same way.
- `walls`: a choice of:
  - `both` (default);
  - `left`: only the -x wall, for a flume against the lane's right rail;
  - `right`: only the +x wall.
  
  With one wall, the open side's floor edge is bevelled down to the turf.
- `piece`: unchanged (`straight`, `mouth`, `outflow`). The mouth's flare and the outflow's lip work with every `inner`, `length` and `walls`.
- The anchors stay at the two ends' centres, which move with `length`.
- **Optional, cute:** a separate kind for a floating log the ball can bump along beside, `piece: 'log'`: a short log 0.9 long x 0.35 thick, with a ring of bark and a pale cut face at each end. The game bobs it along the flume.

---

## 6. Small fix: Pick-a-Tunnel Front (`pick-a-tunnel.mjs`)

The roof isn't symmetrical: the right-hand slope runs much further out than the left. Make both slopes the same, at every `span`. Nothing else changes.

---

## Acceptance checks (in addition to Batch 1's)

- [ ] Drawbridge, with the bridge at 90:
  - a 0.56 ball rolls from 0.3 beyond the bridge's tip, over the deck, and through the tunnel at x = 0 and x = ±0.45 without touching anything but the floor and the deck;
  - the deck top is at most 0.10.
- [ ] Frog, with the jaw at -38: the ball clears the mouth at x = 0 and x = ±0.4 by at least 0.06; the tongue's top is at or below y = 0.04.
- [ ] Pendulum: the bob's lowest point is at y = 0.06 at rest. The swinging pendulum never touches the weights or the hood at any angle in [-40, 40].
- [ ] Wave machine: nothing below y = 0.58 reaches past the housing's front, and the sluice's lip reaches 0.65 forward at y = 0.6.
- [ ] Flume, at `inner` 1.2, 1.6 and 1.8, `length` 1.0, 2.0 and 6.0, and each `walls` setting: the channel's floor is flat at y = 0.02 and exactly `inner` wide.
