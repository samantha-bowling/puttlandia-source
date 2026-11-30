# Model brief: a cabinet of curiosities, a framed card and a kit of curios

Three sets of props for Puttlandia, a cozy 3D mini-golf game that runs in the browser on three.js. Players see them in their own cottage garden, which they arrange themselves, at roughly the size of the other garden pieces.

- **The cabinet** fills up over months. Each province the player counts gives one keepsake, and the game stands that keepsake on a shelf with a little paper tag.
- **The framed card** stands on the cottage's windowsill. It holds the scorecard of the newest champion the player has met.
- **The curios** are the small keepsakes themselves: about a dozen simple objects that the game places in the cabinet.

The rest of the game is built from low-poly models with one shared look. These must match it closely enough to sit beside those models without anyone noticing a difference. The design mockups are on the M7 canvas, in the row "Keepsakes from the compendium".

**Files in this handoff**

- `model-brief.md`: this brief.
- `house-style.png`: six existing models from the game's library, plus the palette. Match this look.
- `postmark-machine.mjs` and `postmark-machine.png`: a finished model in the same format, to show the shape of the module and the picture.

The reference models are licensed to the game, so use them for style only. Build these from scratch and do not copy their geometry or code.

## House style, every model

The same as the postmark machine's brief:

- **Look.** Low-poly, chunky and friendly: soft chamfered corners, slightly exaggerated proportions, big readable shapes and no fine detail.
- **Shading.** One flat colour per face, set as vertex colours. No textures. One material shared by every mesh: `new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 })`. The cabinet's glass is the one exception (see below).
- **Scale and origin.**
  - Real-world size in metres.
  - The bottom sits on y = 0, and the model is centred on x and z.
  - The front faces +z.
- **Palette.** Warm and muted, from the same list:
  - Darks, never pure black: `#211f1d`, `#33312f`.
  - Creams: `#f9f5ec`, `#e8e4de`.
  - Brass: `#e1af0f`, with `#c9a24a` for trim.
  - Red: `#b63735`.
  - Cab yellow: `#e8a825`.
  - Navy: `#2a3f8f`.
  - Wood: `#574836`, `#7c6a4e`.
- **No text, numbers or logos** on any model. The game draws its own words onto the named faces described below.

## The file each model comes as

The same format as the postmark machine:

- One ES module that builds its geometry in code. Imports: only `three` and, if wanted, `three/addons/utils/BufferGeometryUtils.js`.
- Exports: `createAsset(opts = {})` (also the default export), synchronous, returning a `THREE.Group` at real size. Plus `rig` (empty `{}` where nothing moves) and `params`.
- Each **named face** is its own flat mesh, a single quad, with that name and UVs running 0 to 1 across it. The game puts a canvas texture on it at run time. Give each face a plain cream colour, so it looks right before any words are added.
- Each **named anchor** is an empty `THREE.Group` with exactly that name, placed where the game should stand something.
- Include a `hero.png` for each at 1024x1024: a three-quarter view from front-right and slightly above, on `#EFECE6` with a soft shadow, lit like `house-style.png`. For the curio kit, one picture with all the kinds in a row.
- Include a `preview.html` that shows each model on a turntable. For the curio kit, a dropdown for `kind`.

## 1. Cabinet of curiosities (`curio-cabinet.mjs`)

A glass-fronted wooden display cabinet, the kind a museum or an old shop keeps its oddities in, standing outdoors in a garden.

- **Size.** About 0.90 m wide, 1.60 m tall and 0.42 m deep.
- **Shape.**
  - A sturdy wooden case on four short feet, with a slightly overhanging cornice on top.
  - Two glass doors on the front, split down the middle by a wooden stile, with small brass knobs where the doors meet.
  - Three shelves inside, evenly spaced, the lowest a little above the floor of the case. Each shelf is a plank with a visible front edge.
  - A small blank brass plate on the cornice, centred.
- **Glass.** Each door pane is its own mesh named `glass`, using a second material: `new THREE.MeshStandardMaterial({ color: '#dfeef5', transparent: true, opacity: 0.25, roughness: 0.1, metalness: 0 })`. It must not hide the shelves: the curios have to read clearly through it.
- **Named anchors.** `slot-0` to `slot-11`, four on each shelf, top shelf first and left to right:
  - each sitting on the shelf's surface, at mid-depth;
  - evenly spaced across the shelf, with room for an object up to about 0.12 m wide and 0.16 m tall.
- **Named faces.**
  - `tag-face-0` to `tag-face-11`: a small paper tag for each slot, about 0.06 x 0.03 m, hanging from the front edge of the shelf below that slot, tilted a few degrees (alternate the tilt left and right). The game writes the part number on it ("No. 5").
  - `plate-face`: the brass plate on the cornice.
- **Moving parts.** `doors` is optional. If you add it, use a hinge on each door's outer edge, axis y, range [0, 100] degrees, named `door-left` and `door-right`. At rest both are closed. Otherwise leave `rig` as `{}`.
- **Triangles.** Under 1,400.
- **Options.**
  - `colorway`:
    - `walnut` (default): dark wood case `#574836`, lighter shelves `#7c6a4e`, brass knobs and plate.
    - `painted-cream`: cream case, wood shelves, brass.
    - `navy`: navy case, wood shelves, brass.
  - Colours that can each be set: `case`, `shelves`, `trim`.

## 2. Framed card (`framed-card.mjs`)

A small picture frame standing on a windowsill, holding a champion's signed scorecard.

- **Size.** About 0.16 m wide, 0.20 m tall and 0.06 m deep with its stand.
- **Shape.**
  - A chunky moulded frame, slightly bevelled, with a cream mount inside it.
  - A fold-out easel stand behind it, so it leans back about 12 degrees.
- **Named face.** `card-face`: the card inside the mount, about 0.10 x 0.13 m, flush behind a slight lip. The game draws the scorecard on it.
- **Triangles.** Under 300.
- **Options.**
  - `colorway`:
    - `gilt` (default): brass frame `#c9a24a`, cream mount.
    - `oak`: wood frame `#7c6a4e`, cream mount.
    - `black`: dark frame `#33312f`, cream mount.
  - Colours that can each be set: `frame`, `mount`.

## 3. Curio kit (`curios.mjs`)

Small keepsakes to stand in the cabinet. One module that builds any of them by name:

- **The call.** `createAsset({ kind, color })`.
  - `kind` is one of the names below.
  - `color` is the main colour; the default for each kind is given.
- **Size.** Each sits on y = 0, centred, and fits in a box about 0.10 m wide, 0.14 m tall and 0.08 m deep. Make them a touch large for what they are, so they read through the glass from a few metres away.
- **Triangles.** Under 150 each.
- **`params`.** `kind` as a `choice`, and `color` as a `color`.

The kinds, each with the keepsakes it stands in for:

| `kind` | What it is | Default colour | Stands in for |
| --- | --- | --- | --- |
| `glove` | a lumpy knitted glove or mitten lying flat | red | an odd mitten, a spare glove, an oven glove |
| `shell` | a scallop shell, ribbed | cream | a shell |
| `stone` | a smooth flattened pebble | grey-brown `#8a7d6e` | a stone, a pebble, a small rock |
| `acorn` | an acorn with its cap | wood | an acorn |
| `jar` | a small corked jar with a paper label band | pale blue glass, cream band | a flavour's name in a jar |
| `card` | a folded paper card standing as a tent | cream | a tide table, a farewell card, a ticket, a star's name, a cloud's name, a rose's name |
| `packet` | a seed packet, slightly bent | cab yellow | a seed packet |
| `token` | a round flat disc on a tiny stand, like a big button or badge | navy | a snowman's button, a mission patch, a sprinkle |
| `ribbon` | a rosette or ribbon with two tails | red | a rosette for second place, a ribbon for taking part, a flag's ribbon |
| `stick` | a long thin stick leaning on a small block | wood | a toasting stick, a pencil stub |
| `spoon` | a spoon lying on a little rest | cream | a spoon from the egg race |
| `spool` | a cotton reel with a few turns of thread | red | kite string, a tapestry thread |
| `lantern` | a small lantern, its glass a warm yellow | brass | a small lantern |
| `cone` | a small traffic cone | cab yellow, with a cream band | a small traffic cone |

## Acceptance checks

- [ ] Each module imports in `preview.html` with three.js 0.180.0 from an import map.
- [ ] `createAsset()` returns one `THREE.Group` at real size, with its lowest point at y = 0.
- [ ] Each is under its triangle limit. Every mesh uses the one shared material, except the cabinet's `glass` meshes.
- [ ] The cabinet has `slot-0` to `slot-11` as empty Groups on the shelf surfaces, and `tag-face-0` to `tag-face-11` plus `plate-face` as single-quad meshes with UVs from 0 to 1.
- [ ] A curio of every kind, placed at each slot, fits between the shelves and inside the glass.
- [ ] The framed card's `card-face` is a single quad with UVs from 0 to 1, visible inside the mount.
- [ ] Every `colorway` changes the colours, and the defaults match the description.
- [ ] There is no text, numbers or branding on any model.
- [ ] Each `hero.png`, placed beside `house-style.png`, looks like part of the same set.

**What to hand back:** `curio-cabinet.mjs`, `framed-card.mjs`, `curios.mjs`, a hero picture for each (`curio-cabinet.png`, `framed-card.png`, `curios.png`), and `preview.html`.
