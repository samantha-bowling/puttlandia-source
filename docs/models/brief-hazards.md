# Puttlandia Model Brief: Course Hazards, Batch 1

## Batch overview

- **Batch name:** Course Hazards, Batch 1
- **Target game area:** the mini golf holes. These models are the hazards the ball meets on every province's holes.
- **Files in this handoff:**
  - `model-brief.md`: this brief.
  - `house-style.png`: existing models from Puttlandia's library, plus the palette. Match this look.
  - `model-sketches.png`: optional this round. Every hinge, opening and anchor is given in numbers below, so this brief works on its own.

The reference models are licensed to the game, so use them for style only. Build every model from scratch and do not copy reference geometry or code.

**Build order is priority order.** Models 1 to 6 are mini golf classics the game doesn't have yet. Models 7 to 13 replace hazards the game already plays but draws from plain boxes and cylinders. If time runs short, finish 1 to 6 first.

---

## Read this first: course scale, not real-world scale

These models are **not** built at real-world size. They are built in Puttlandia's **course units**, where 1 unit = 1 in the file. The game places them as they are, without rescaling, so the openings line up with the physics. In course units:

| Thing | Size |
| --- | --- |
| Golf ball | **0.56 across** (radius 0.28); its centre rolls at y = 0.28 |
| Cup | 1.16 across |
| Rails (lane walls) | 0.5 tall, 0.45 thick |
| A lane | 5.5 to 6.5 wide; the turf top is y = 0 |
| The windmill, for scale | 3.2 tall on a 0.95 plinth |

**Every opening a ball passes through must be at least 1.2 wide and 0.75 tall,** unless the card says otherwise. Every floor a ball rolls on is flat and flush with y = 0, with at most a 0.04 bevelled lip at its edge.

Direction of play: the tee is toward +z and the cup toward -z. **The front of every model (+z) faces the tee**, so the player sees the front first. A ball moving along a hole travels toward -z.

---

## House style (all models)

- **Look.** Low-poly, chunky and friendly: soft chamfered corners, slightly exaggerated proportions, big readable shapes and no fine noise. Every model must read cleanly from the course camera: overhead at 45 degrees, at about 300 to 500px across on a phone.
- **Craft hallmarks (Polyfork standard):**
  - **Contour-matched trim bands** (belts, skirts, seams) that follow the body's chamfered footprint, with no boxy corner overhangs.
  - **Grounded bases and plinths**: a clean stepped plinth rim at y = 0 rather than tiny corner feet.
  - **Real 3D recessed bezels** around named faces, rather than flat plaques.
  - **360-degree polish**: the course camera orbits, so backs are seen. Use two-tone front and rear seams, plus a simple rear panel where a back shows.
  - **One or two tactile hardware accents** per model: bolts, rivets, axle pins, a knob.
- **Shading.** One flat colour per face, set as vertex colours. Use no textures, and **one shared material** for every mesh, named faces included:
  ```js
  new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 })
  ```
- **Origin.**
  - The lowest vertex sits exactly at y = 0, and the model is centred on x and z unless the card says otherwise.
  - The front faces +z. Seen from the front, +x is on the right and +y is up.
- **Palette.** Warm and muted. Use these colours, or ones very close to them:
  - Darks, never pure black: `#211f1d`, `#33312f`. Use the darkest one for the inside of every opening, so a mouth reads as a hole from above.
  - Creams, the lightest colours on any model: `#f9f5ec`, `#e8e4de`.
  - Brass: `#e1af0f`, with `#c9a24a` for trim.
  - Red: `#b63735`.
  - Cab yellow: `#e8a825`.
  - Navy: `#2a3f8f`.
  - Wood: `#574836`, `#7c6a4e`.
  - Accents for this batch:
    - Pond green: `#5f8a4a`, with `#3f6634` for its shade.
    - Candy pink: `#e98aa6`.
    - Seaside blue: `#7fb0cf`.
    - Lavender: `#9a8cc4`.
    - Stone: `#bdb4a6`.
- **No text, numbers, logos, crowns or real-world branding.** The game draws runtime canvas textures onto named faces.

---

## Use-case tiers and triangle budgets

| Tier | Where it appears | Triangle budget |
| --- | --- | --- |
| **Course Set Piece** (this batch only) | A big hazard the hole is built around | under 900 |
| **Fairway Prop / Obstacle** | On the lane | under 600 |
| **Background / Town Dressing** | Beside the lane, small | under 400 |

---

## Technical contract (each `.mjs` file)

- **Imports.** Only `three` and, if wanted, `three/addons/utils/BufferGeometryUtils.js`, as bare specifiers. The game resolves them to three.js 0.180.0 through an import map. Nothing else: no other libraries, no network requests, no textures.
- **Exports.**
  - `export function createAsset(opts = {})` and `export default createAsset;`. It is synchronous, and returns one `THREE.Group` in its rest pose, with every moving part at 0.
  - `export const rig`: an object naming each moving part, or `{}` for a static model.
    - A hinge, in degrees: `{ axis, range: [rest, active] }`.
    - A slide, in units: `{ axis, range: [rest, active], type: 'slide' }`.
    - A full spin, in degrees: `{ axis, range: [0, 360], type: 'spin' }`. The game turns it continuously.
  - `export const params`:
    - `colorway: { type: 'choice', default, options }`.
    - Colour slots: `{ type: 'color', default }`. A colour passed as `opts.<slot>` always overrides the colorway.
    - A size knob, where a card asks for one: `{ type: 'number', default, min, max }`.
- **Moving parts.**
  - Each moving part is a `THREE.Group` whose `name` matches its key in `rig`.
  - A hinge or spin group's origin sits exactly on its pivot. Positive angles follow three.js's right-hand rule.
  - A slide group's origin starts at (0, 0, 0), with its geometry at its rest position, so `group.position[axis] = value` moves it.
- **Meshes and named faces.**
  - Merge the static geometry inside each group into as few meshes as possible.
  - Each **named face** is its own flat quad of 2 triangles, with that exact `name`. Its UVs run from (0, 0) bottom-left to (1, 1) top-right, it faces +z unless noted, it has a plain cream or dark vertex colour, and it uses the shared material.
- **Anchors (new this batch).**
  - Some cards ask for anchors: empty `THREE.Object3D` children with exact names, placed where the game needs a point. Examples are where a ball is swallowed, or the path a ball follows.
  - An anchor carries no geometry.
  - An anchor inside a moving group moves with that group.

---

## Deliverables and preview

- **Modules.** One `<slug>.mjs` per asset.
- **Hero renders.** One `<slug>.png` per asset at 1024x1024, in the rest pose:
  - a three-quarter view from front-right and slightly above;
  - a background of `#EFECE6`, with a soft shadow on the ground;
  - lit like `house-style.png`.
  - **Also render one 45-degree overhead view** per asset (`<slug>-course.png`), because that is the view players actually get.
- **Moving parts check.** Move every part through its full range and check that nothing passes through the body or the ground. Check that each opening clears a 0.56 ball, by dropping a 0.56 sphere into the preview at each anchor.
- **Preview page.** One shared `preview.html`, using three.js 0.180.0 through an import map, with:
  - a model switcher and a turntable toggle;
  - a slider for each part in `rig`, and controls for colorways, colours and size knobs;
  - live triangle counts;
  - **a 0.56 test ball and a flat 6-wide strip of turf with 0.5 rails, toggleable**, so scale can be checked against the lane.
- **Serving.** Serve the preview over a local HTTP server that maps `.mjs` to `application/javascript` (e.g. `npx --yes serve .`). Do not open it from `file://`.

---

## Assets in this batch

### 1. Drawbridge Castle

- **File name:** `drawbridge-castle.mjs`
- **Use-case tier:** Course Set Piece, under 900 triangles.
- **Camera and visibility:**
  - Seen from 45 degrees overhead and orbiting; the back shows.
  - The ball goes in at the front and comes out at the back.
- **World context:**
  - Straddles the lane like the windmill does.
  - In front of it, the game draws a moat that fills and drains on a beat. The bridge comes down over the moat while the water is up, so the ball can cross.
  - Themes: storybook castles, sandcastles, candy keeps.
- **Size and budget:** About 3.8 wide x 3.0 tall x 1.8 deep (the towers' tops are the highest point).
- **Gameplay clearances:**
  - A **through-tunnel along z**, centred on x = 0: an arched opening **1.5 wide x 1.3 tall**, open front and back, with a flat floor at y = 0 all the way through.
  - The tunnel walls inside are dark (`#33312f`).
  - Nothing may stand in the tunnel except the portcullis.
- **Shape and key features:**
  - A gatehouse block about 2.4 wide with a crenellated parapet.
  - Two round towers at the sides, slightly taller, with conical caps.
  - A stepped stone plinth rim at y = 0.
  - Chunky voussoir stones round the arch.
  - Iron-coloured bolts on the bridge planks.
- **Moving parts (`rig`):**
  - `bridge`:
    - A hinge on axis x, range [0, 90].
    - The pivot is at the front threshold of the tunnel: x = 0, y = 0.06, z = front face.
    - The bridge is a plank deck 1.5 wide x 2.2 long x 0.12 thick, with low side kerbs 0.08 tall and two chain-ring knobs on its outer end.
    - At 0 it stands upright, closing the gateway.
    - At 90 it lies flat, reaching forward to +z, with its deck top at about y = 0.12 and its far end bevelled to the turf.
    - No chains, which would have to stretch.
  - `portcullis`:
    - A slide on axis y, range [0, 1.3].
    - A dark iron grid set 0.25 inside the front of the tunnel.
    - At 0 it is down, touching the floor. At 1.3 it is fully hidden in the gatehouse above the arch.
    - It must not touch the bridge at any setting.
- **Named faces:** `banner-face`, a hanging pennant on the gatehouse front above the arch, 0.6 wide x 0.9 tall. The game draws the province's crest-free emblem on it.
- **Anchors:** `anchor-in` at the tunnel's front centre (0, 0.28, front face), and `anchor-out` at its back centre.
- **Options (`params`):**
  - `colorway`:
    - `storybook` (default): stone walls, cream trim, red caps, wood bridge.
    - `sandcastle`: cab-yellow sand walls, cream trim, sand caps, wood bridge.
    - `candy`: candy-pink walls, cream trim, lavender caps, cream bridge.
  - Colours that can each be set: `walls`, `trim`, `caps`, `bridge`.

### 2. Big Mouth Frog

- **File name:** `big-mouth-frog.mjs`
- **Use-case tier:** Course Set Piece, under 900 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead and orbiting. The ball goes into the mouth, and the game sends it on through a pipe.
- **World context:**
  - The classic "putt into the mouth" target, at the end of a lane or in the middle of one.
  - It is a cheerful, slightly smug frog, never scary.
- **Size and budget:** About 3.0 wide x 2.2 tall x 2.6 deep.
- **Gameplay clearances:**
  - The mouth opens at ground level on the front: **1.5 wide x 0.95 tall** when open.
  - A flat lower lip runs from y = 0 to 0.04, bevelled, so a ball rolls straight in.
  - Inside is a dark throat (`#211f1d`), at least 0.9 deep, that reads as a hole from above.
- **Shape and key features:**
  - A big squat frog sitting low: the head and body are one rounded mass, with front feet splayed either side of the mouth on the turf.
  - Big domed eyes on top, with brass-rimmed pupils.
  - A pale belly band that follows the contour.
  - A lily-pad plinth rim at y = 0.
- **Moving parts (`rig`):**
  - `jaw`:
    - A hinge on axis x, range [0, -38].
    - The upper head (everything above the mouth: the eyes and the top lip) is one group.
    - The pivot is at the back of the mouth: x = 0, y = 0.5, about 1.0 behind the front lip.
    - At 0 the mouth is **closed**: the upper lip rests on the lower lip and the opening is blocked.
    - At -38 the front of the head lifts up and back, opening the full 1.5 x 0.95 mouth.
    - The lips must never pass through each other.
  - `eyelids`:
    - A slide on axis y, range [0, -0.12].
    - The lids sit over both eyes. At -0.12 they drop to half-closed, for a blink and a smug look.
- **Named faces:** None.
- **Anchors:** `anchor-mouth`, at the throat's centre: x = 0, y = 0.28, 0.5 behind the lower lip.
- **Options (`params`):**
  - `colorway`:
    - `pond` (default): pond green body, cream belly, brass eyes.
    - `bubblegum`: candy-pink body, cream belly, navy eyes.
    - `golden`: cab-yellow body, cream belly, red eyes.
  - Colours that can each be set: `body`, `belly`, `eyes`, `mouth`.

### 3. Pick-a-Tunnel Front

- **File name:** `pick-a-tunnel.mjs`
- **Use-case tier:** Course Set Piece, under 900 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead, from the front, and from the back when orbiting.
- **World context:**
  - A façade across the lane with three doors. Each door leads somewhere different, so players pick one.
  - It works as a barn front, a funhouse front or a boathouse, depending on colorway.
- **Size and budget:** About 6.0 wide (at `span` 6.0) x 2.6 tall at the roof peak x 1.0 deep.
- **Gameplay clearances:**
  - Three arched openings, each **1.2 wide x 0.9 tall**, with their floors flush at y = 0.
  - Their centres are at x = -1.95, 0 and +1.95, spaced by `span`.
  - Each is a blind recess 0.7 deep, dark inside, where the game swallows the ball.
  - Between the doors, the façade is solid down to the ground.
- **Shape and key features:**
  - A pitched roof with a deep eave, and a timber frame in the trim colour.
  - Plank cladding, cut in big readable bands.
  - A bezelled sign plate over each door.
  - A stepped base rim.
  - Two lantern brackets.
- **Moving parts (`rig`):** None.
- **Named faces:** `door-1-face`, `door-2-face` and `door-3-face`, the sign plates over the doors, left to right, each 0.9 wide x 0.4 tall. The game draws an arrow or a hint on each.
- **Anchors:** `anchor-door-1`, `anchor-door-2` and `anchor-door-3`, each at its door's centre: y = 0.28, 0.35 inside the opening.
- **Options (`params`):**
  - `span`: a number, default 6.0, min 5.0, max 7.0. It sets the total width, moving the outer doors so all three stay evenly spaced. Door sizes never change.
  - `colorway`:
    - `barn` (default): red cladding, cream trim, dark roof.
    - `funhouse`: candy-pink cladding, cab-yellow trim, navy roof.
    - `boathouse`: seaside-blue cladding, cream trim, wood roof.
  - Colours that can each be set: `cladding`, `trim`, `roof`, `signs`.

### 4. Pendulum Clock Gate

- **File name:** `pendulum-gate.mjs`
- **Use-case tier:** Course Set Piece, under 900 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead and orbiting.
- **World context:**
  - A clock-tower frame that straddles the lane, with a big pendulum swinging across it.
  - The ball times its run under or past the bob.
- **Size and budget:** About 7.0 wide (at `span` 6.4) x 4.2 tall x 0.8 deep.
- **Gameplay clearances:**
  - Two square posts, 0.45 x 0.45, stand **outside** the lane. Their inner faces are `span` apart, and they sit on top of the rails.
  - The space between the posts is completely open, from y = 0 up to the beam's underside at y = 3.6.
- **Shape and key features:**
  - Two posts with stepped bases, and a top beam with a small clock housing at its centre.
  - The clock housing has a bezelled round face on its front, and a little pitched cap.
  - Brass trim bands round each post.
- **Moving parts (`rig`):**
  - `pendulum`:
    - A hinge on axis z, range [-40, 40], with the rest at 0.
    - The pivot is at the beam's underside centre: (0, 3.55, 0).
    - A rod runs straight down to a brass disc bob, 0.9 across and 0.2 thick, standing in the x-y plane (it swings across the lane).
    - At 0 the bob's **lowest point is at y = 0.06**. It must never touch the ground.
    - At ±40 the bob swings to either side and rises, so a ball can slip under it at the ends of its swing.
- **Named faces:** `clock-face`, the round dial on the housing's front, as a square quad 0.8 x 0.8. The game draws the dial and hands.
- **Anchors:** None.
- **Options (`params`):**
  - `span`: a number, default 6.4, min 5.4, max 7.2. It is the distance between the posts' inner faces. The beam stretches to match; the pendulum, the clock and the post size stay the same.
  - `colorway`:
    - `town-hall` (default): wood posts, cream housing, brass bob, red cap.
    - `clockwork`: navy posts, brass housing, brass bob, cream cap.
    - `haunted`: lavender posts, dark housing, cream bob, dark cap.
  - Colours that can each be set: `posts`, `housing`, `bob`, `cap`.

### 5. Loop-de-Loop

- **File name:** `loop-de-loop.mjs`
- **Use-case tier:** Course Set Piece, under 900 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead and orbiting. The player must see the ball inside the loop, so the track is an **open trough**, never a closed tube.
- **World context:** The most iconic mini golf hazard. A firm putt runs up and round the loop and out the other side; a soft one rolls back.
- **Size and budget:** About 3.0 wide x 3.2 tall x 4.4 deep.
- **Gameplay clearances:**
  - The track's floor is **1.2 wide** between low side rails 0.25 tall.
  - The loop is a vertical circle, about **2.6 across measured at the floor**, in the y-z plane.
  - To make the loop pass itself, it **steps sideways by 1.4 over one turn** (a slight helix):
    - the entry run is at x = -0.7, coming in from +z;
    - the exit run is at x = +0.7, leaving toward -z.
  - The flat run-in and run-out pieces are each 0.9 long. Their floors are flush with y = 0, and their ends are bevelled to the turf.
  - Nothing crosses the track inside the loop.
- **Shape and key features:**
  - Two sturdy A-frame legs either side of the loop, bolted to small ground plates.
  - The rails have a contrasting cap band.
  - Optional candy stripes on the rail outsides, made as alternating face colours, not texture.
- **Moving parts (`rig`):** None.
- **Named faces:** None.
- **Anchors:**
  - **`track-00` to `track-31`**: 32 empties along the ball's centre path, from the start of the run-in to the end of the run-out.
    - Each sits 0.28 above the floor's surface, along that surface's normal, so inside the loop they sit 0.28 in from the floor toward the loop's centre.
    - Spaced evenly by distance along the path.
    - The game rolls the ball along these.
  - `anchor-in` = `track-00`, and `anchor-out` = `track-31`.
- **Options (`params`):**
  - `colorway`:
    - `candy-stripe` (default): red track, cream stripes and caps, wood legs.
    - `chrome`: navy track, brass caps, cream legs.
    - `flume`: wood track, cream caps, wood legs.
  - Colours that can each be set: `track`, `stripe`, `caps`, `legs`.

### 6. Turntable Green

- **File name:** `turntable.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 600 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead. It is a flush disc, so its top is what matters.
- **World context:** A spinning disc set into the turf. A ball rolling across it is carried round, so a straight putt curls.
- **Size and budget:** About 4.2 across x 0.08 tall.
- **Gameplay clearances:**
  - The disc's top is at y = 0.04, with a bevelled edge down to a fixed rim ring at y = 0.
  - The ball rolls onto it and off it smoothly from any side.
  - Nothing stands above y = 0.08 except a low hub cap 0.5 across x 0.12 tall at the centre.
- **Shape and key features:**
  - Bold radial wedges in two colours (8 wedges) and a contrasting outer band, so the turning reads from far away.
  - A brass hub cap with four bolt heads.
- **Moving parts (`rig`):** `disc`: a spin on axis y, range [0, 360]. The pivot is at (0, 0, 0). The fixed rim ring is not in the group.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `colorway`:
    - `fairground` (default): red and cream wedges, brass hub, dark rim.
    - `seaside`: seaside-blue and cream wedges.
    - `garden`: pond green and cream wedges.
  - Colours that can each be set: `wedgeA`, `wedgeB`, `hub`, `rim`.

### 7. Maglev Magnet

- **File name:** `big-magnet.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 600 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead and orbiting.
- **World context:**
  - A giant cartoon horseshoe magnet on a pedestal, beside or in the lane. It bends the ball's line toward it.
  - The game adds the pulling rings on the turf.
- **Size and budget:** About 1.4 wide x 2.0 tall x 0.9 deep. It is solid, and the ball bounces off its pedestal.
- **Gameplay clearances:** A round pedestal 1.0 across x 0.5 tall, so a ball strikes it cleanly. Nothing overhangs past the pedestal below y = 0.6.
- **Shape and key features:**
  - A classic U-shaped horseshoe magnet standing points-up on a chunky round pedestal.
  - The pole tips are a contrasting colour and chamfered.
  - Rivets on a band round the pedestal.
- **Moving parts (`rig`):** `magnet`: a spin on axis y, range [0, 360]. The magnet turns slowly on its pedestal; the game decides when.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `colorway`:
    - `classic` (default): red horseshoe, cream tips, dark pedestal.
    - `chrome`: navy horseshoe, cream tips, brass pedestal.
    - `candy`: candy pink, cream tips, lavender pedestal.
  - Colours that can each be set: `horseshoe`, `tips`, `pedestal`.

### 8. Pop-Up Board

- **File name:** `pop-up-board.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 400 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead. Several of them are often used in a row.
- **World context:**
  - A wall that rises out of a slot in the turf and sinks back on a beat.
  - Used for timed walls everywhere, and in a row for the Grand Bleachers' stadium wave.
- **Size and budget:** About 2.0 wide x 0.6 tall x 0.22 deep above ground.
- **Gameplay clearances:**
  - The board stands 0.6 tall when up, which is taller than the rails, so it reads as a wall.
  - The fixed slot frame round its foot is flush, at most 0.03 tall, so a ball rolls over it when the board is down.
- **Shape and key features:**
  - A chunky board with a chamfered top edge and a cap band.
  - A slim metal slot frame at ground level.
  - Two bolt heads on the board's front.
- **Moving parts (`rig`):**
  - `board`: a slide on axis y, range [0, -0.62].
  - At 0 it is up. At -0.62 it is below the turf: the game hides whatever is below y = 0.
- **Named faces:** `board-face`, the board's front, 1.9 wide x 0.5 tall. The game paints stripes or a pattern on it.
- **Anchors:** None.
- **Options (`params`):**
  - `colorway`:
    - `stadium` (default): navy board, cream cap, dark frame.
    - `haunted`: lavender board, cream cap, dark frame.
    - `plain`: wood board, cream cap, dark frame.
  - Colours that can each be set: `board`, `cap`, `frame`.

### 9. Turnstile (maypole and gear styles)

- **File name:** `turnstile.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 600 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead.
- **World context:**
  - A centre post with a bar that sweeps the lane in a full circle. The ball goes between its arms.
  - It is the Spring Faire's maypole and Windmill Canton's Gear Turnstile.
- **Size and budget:** About 5.0 across (at `arm` 2.5) x 3.4 tall for the maypole style, or 1.2 tall for the gear style.
- **Gameplay clearances:**
  - The sweeping bar is the part a ball hits. It is **0.22 tall, from y = 0.08 to 0.30**, and it runs `arm` out each side of the post (two arms, 2 × `arm` in total).
  - The post is 0.4 across.
  - Nothing else may come below y = 0.8 within the swept circle.
- **Shape and key features:**
  - `maypole` style:
    - A striped pole with a flower wreath at its top.
    - Ribbons run in straight, slightly sagging strips from under the wreath down to the two bar ends.
    - The bar is ribbon-wrapped.
  - `gear` style:
    - A big cog hub at the post, 1.2 across, with chunky teeth.
    - The bar is a timber beam with brass end caps.
- **Moving parts (`rig`):**
  - `arms`: a spin on axis y, range [0, 360], with the pivot at the post's centre.
  - The bar, the ribbons (maypole) and the cog (gear) all turn together.
  - The pole's base does not turn.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `style`: a choice of `maypole` (default) or `gear`.
  - `arm`: a number, default 2.5, min 1.6, max 3.0. It is the length of each arm from the post's centre.
  - `colorway`:
    - `spring` (default): cream pole with red stripes, and ribbons in red, cab yellow, seaside blue and candy pink.
    - `canton`: wood post and beam, brass cog.
    - `festival`: navy and cream.
  - Colours that can each be set: `post`, `bar`, `accentA`, `accentB`.

### 10. Updraft Fan

- **File name:** `updraft-fan.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 600 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead; the top grille is what's seen.
- **World context:** A big floor fan in the Upper Air. A ball thrown off a ramp flies over it, and its updraft carries the ball further.
- **Size and budget:** About 1.8 across x 0.35 tall.
- **Gameplay clearances:**
  - A rolling ball may meet it, so its top is a flat grille at y = 0.35, bevelled to the ground all round.
  - Nothing sticks up above it.
- **Shape and key features:**
  - A round housing with a stepped rim.
  - Under the grille, a ring of chunky bars over the blades, with clear gaps so the blades show.
  - A hub nose cap.
  - Two vents on the housing's side.
- **Moving parts (`rig`):** `blades`: a spin on axis y, range [0, 360], under the grille. The pivot is at the centre.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `colorway`:
    - `aero` (default): cream housing, navy grille, red blades.
    - `brass`: brass housing, dark grille, cream blades.
    - `sky`: seaside-blue housing, cream grille, cab-yellow blades.
  - Colours that can each be set: `housing`, `grille`, `blades`.

### 11. Lawn Sprinkler

- **File name:** `lawn-sprinkler.mjs`
- **Use-case tier:** Background / Town Dressing, under 400 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead, beside the lane, just outside a rail.
- **World context:** The Summer Fete's Sprinkler Run. Jets push the ball sideways on a beat; the game draws the water.
- **Size and budget:** About 0.6 across x 0.8 tall.
- **Gameplay clearances:** It stands outside the lane; there is no ball contact.
- **Shape and key features:**
  - An old-fashioned rotating garden sprinkler: a weighted round base, a short stem, and a head with two angled arms ending in nozzles.
  - A brass collar on the stem.
- **Moving parts (`rig`):** `head`: a spin on axis y, range [0, 360], with the pivot at the top of the stem.
- **Named faces:** None.
- **Anchors:** `nozzle-1` and `nozzle-2`, at each nozzle's tip, inside the `head` group. The game sprays water from them.
- **Options (`params`):**
  - `colorway`:
    - `brass` (default): brass head, dark base.
    - `garden`: pond-green base, cream head.
    - `fete`: red base, cream head.
  - Colours that can each be set: `base`, `head`.

### 12. Wave Machine

- **File name:** `wave-machine.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 600 triangles.
- **Camera and visibility:** Seen from 45 degrees overhead, at one end of a shallow water channel across the lane.
- **World context:** Pink-Beak Atoll's Wave Machine. A paddle rocks back and forth, and the game's current pushes the ball one way, then the other.
- **Size and budget:** About 1.8 wide x 1.2 tall x 1.0 deep. It stands just outside the channel's end, beside the rail.
- **Gameplay clearances:** No ball contact. The paddle reaches no further than 0.3 past the housing's front.
- **Shape and key features:**
  - A seaside machine housing with a striped canopy and a porthole.
  - A big paddle board hanging from a crank arm at the front, dipping toward the water.
  - Rivets and a crank wheel on its side.
- **Moving parts (`rig`):**
  - `paddle`: a hinge on axis x, range [-22, 22], with the rest at 0 and the pivot at the top of the crank arm.
  - `crank`: a spin on axis x, range [0, 360]: the side wheel. The game keeps it in step with the paddle.
- **Named faces:** None.
- **Anchors:** None.
- **Options (`params`):**
  - `colorway`:
    - `seaside` (default): seaside-blue housing, cream and red canopy stripes, brass wheel.
    - `candy`: candy-pink housing, cream canopy.
    - `plain`: cream housing, navy canopy.
  - Colours that can each be set: `housing`, `canopyA`, `canopyB`, `paddle`.

### 13. Log Flume Run

- **File name:** `flume-run.mjs`
- **Use-case tier:** Fairway Prop / Obstacle, under 600 triangles per piece.
- **Camera and visibility:** Seen from 45 degrees overhead. The ball rides inside it, so the inside floor must read.
- **World context:**
  - The Tall Timbers' Log Flume: a walled timber trough that carries the ball downhill.
  - Its pieces tile end to end. The game lays them along the conveyor and draws the water.
- **Size and budget:** One piece is 1.8 wide outside, 1.2 inside, 2.0 long, with walls 0.4 tall.
- **Gameplay clearances:**
  - The inside floor is flat at y = 0.02 and **exactly 1.2 wide**.
  - The ends are open and flush, so pieces butt together with no step: both ends have identical profiles, and the piece is centred on z.
- **Shape and key features:**
  - Plank walls with a cap rail.
  - Two cross-braces under the outside of the walls.
  - Iron strap bands at both ends.
- **Moving parts (`rig`):** None.
- **Named faces:** None.
- **Anchors:** `anchor-in`, at the +z end's centre, and `anchor-out`, at the -z end's centre, both at y = 0.30.
- **Options (`params`):**
  - `piece`: a choice of:
    - `straight` (default);
    - `mouth`: the +z end flares out to 2.0 inside, so a ball is caught;
    - `outflow`: the -z end has a spill lip bevelled to the turf.
  - `colorway`:
    - `timber` (default): wood walls, dark straps, cream caps.
    - `painted`: red walls, cream caps.
    - `mossy`: wood walls, pond-green caps.
  - Colours that can each be set: `walls`, `caps`, `straps`.

---

## Acceptance checks (run on every model before handoff)

- [ ] `import { createAsset, rig, params } from './<slug>.mjs'` works in `preview.html` with three.js 0.180.0 from an import map, and so does the default export.
- [ ] `createAsset()` returns one `THREE.Group` **at course scale**, with its lowest vertex at y = 0.
- [ ] It is under its tier's triangle budget, and every mesh uses the one shared material.
- [ ] Every key in `rig` matches a `THREE.Group` of that name, moves in the direction described across its whole range, and never passes through the body or the ground.
- [ ] **A 0.56 test ball fits every opening and track listed**, sitting with its centre on each anchor without touching any geometry.
- [ ] Every size knob (`span`, `arm`, `piece`, `style`) rebuilds the model correctly at its minimum, its default and its maximum.
- [ ] Every named face is its own flat quad of 2 triangles, with UVs from 0 to 1, at the requested size.
- [ ] Every anchor is an empty `Object3D` with the exact name, in the right group.
- [ ] Every `colorway` changes the colours, the defaults match the brief, and colours passed one by one override the colorway.
- [ ] There is no text, numbers, textures or branding on the model.
- [ ] `<slug>.png` placed beside `house-style.png` looks like part of the same set, and `<slug>-course.png` reads clearly from overhead.

**What to hand back:** for each model, `<slug>.mjs`, `<slug>.png` and `<slug>-course.png`, plus one shared `preview.html`.
