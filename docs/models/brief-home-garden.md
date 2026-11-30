# Puttlandia Model Brief — Home & Garden Counter, Batch 1

---

## Batch overview

- **Batch / Kit name:** `Home & Garden Counter — Batch 1`
- **Target game area / biome:** The Pro Shop's Home & Garden counter (its UI stage, Puttington's town square), the player's cottage garden and vegetable beds.
- **Files in this handoff:**
  - `model-brief.md` — this brief.
  - `house-style.png` — existing models from Puttlandia's library plus the palette. Match this look.
  - `model-sketches.png` — front/side/top views with sizes, part names, hinges, and directions of movement.

Reference models are licensed to the game — use them for style only. Build all models from scratch and do not copy reference geometry or code.

**Build order is priority order:** the seed packet is a must-have (the Ministry Surprise has no model without it); the seed rack is a nice-to-have.

**Not in this batch:** the plants, Odd Seeds and furnishings the counter sells are all Polyfork models or `garden-oddities.mjs` (already built). Finishes (glitter, glazed, velvet, frosted, glow) and the championship bands (silver, gold, holographic) are drawn by the game over a model's own material at runtime: build every model in plain flat colours, with no metallic or shiny parts.

---

## House style (all models)

- **Look.** Low-poly, chunky, and friendly: soft chamfered corners, slightly exaggerated proportions, big readable shapes, and no fine noise. Every model must read cleanly at its target viewing size (down to ~200px tall on a phone for close-up props).
- **Craft hallmarks (Polyfork standard):**
  - **Contour-matched trim bands** (belts, skirts, seams, crowns) that follow the body's chamfered footprint with no boxy corner overhangs.
  - **Grounded bases/plinths** (a clean stepped lower plinth rim at `y = 0` reads cleaner than tiny corner feet).
  - **Real 3D recessed bezels** (4-bar frames around displays/nameplates rather than flat plaques).
  - **360° polish** (two-tone front/rear housing seams, subtle rear service plates/louvers where visible).
  - **1–2 tactile hardware accents** (knobs, dials, push-buttons, bolts, axle pins) using the muted palette.
- **Shading.** One flat colour per face via vertex colours. No textures, and **one single shared material** across every mesh (including named faces):
  ```js
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  })
  ```
- **Scale & origin.**
  - Real-world size in metres.
  - Lowest vertex sits exactly at `y = 0`; model is centred on `x` and `z`.
  - Front faces `+z`. Seen from the front, `+x` is right and `+y` is up.
- **Palette.** Warm and muted — use these hexes or very close neighbours:
  - Darks (never pure black): `#211f1d`, `#33312f`
  - Creams (lightest colours): `#f9f5ec`, `#e8e4de`
  - Brass: `#e1af0f`, trim `#c9a24a`
  - Red: `#b63735`
  - Cab yellow: `#e8a825`
  - Navy: `#2a3f8f`
  - Wood: `#574836`, `#7c6a4e`
  - Batch accents: kraft paper `#c9a97a`, leaf green `#5f8a4a`, sweet pink `#e98aa6` (the pink and green are `garden-oddities.mjs`'s), night navy `#1f1b4d` (the Ministry Surprise).
- **No text, numbers, logos, crowns, or real-world branding.** The game draws runtime canvas textures onto named faces. That includes the Surprise's question mark and every festival's name: leave their places plain.

---

## Use-case tiers & triangle budgets

Each asset card below specifies one tier so geometry and detail go where the player actually sees them:

| Tier | Where it appears | Default tri budget | Priority angles & detail |
| --- | --- | --- | --- |
| **Panel Hero** | Close-up on a UI stage (~200–400px tall) | `< 900` tris | 360° polish, recessed bezels, tactile knobs/buttons, clean moving parts |
| **Fairway Prop / Obstacle** | On the mini-golf course (45° / overhead camera) | `< 600` tris | Bold top-down & 45° silhouette, strict ball/swing clearances, readable from above |
| **Background / Town Dressing** | Mid/far distance around the course or town | `< 400` tris | Crisp silhouette and colour blocking; omit tiny hardware; flat/simple back if unseen |

---

## Technical contract (each `.mjs` file)

- **Imports.** Only `three` and optionally `three/addons/utils/BufferGeometryUtils.js` as bare specifiers (resolved to `three@0.180.0` via import map). No other libraries, network requests, or textures.
- **Exports.**
  - `export function createAsset(opts = {})` and `export default createAsset;` — synchronous, returns one `THREE.Group` at real size in rest pose (all moving parts at `0`).
  - `export const rig` — object naming each moving part (use `{}` if static):
    - Hinge (degrees): `{ axis: 'x' | 'y' | 'z', range: [rest, active] }`
    - Slide (metres): `{ axis: 'x' | 'y' | 'z', range: [rest, active], type: 'slide' }`
  - `export const params` — `{ colorway: { type: 'choice', default, options }, <slot>: { type: 'color', default }, ... }`. Individual colour options (`opts.<slot>`) always override the selected `opts.colorway` preset.
- **Moving parts.**
  - Each moving part is a `THREE.Group` whose `name` matches its key in `rig`.
  - **Hinges:** Group origin is placed at the exact hinge pivot; positive angles follow Three.js's right-hand rule.
  - **Slides (`type: 'slide'`):** Group origin starts at `(0, 0, 0)` with geometry placed at its world rest position, so setting `group.position[axis] = value` moves it directly across `range`.
- **Meshes & named faces.**
  - Merge static geometry inside each group into as few meshes as possible.
  - Each **named face** is its own flat single-quad mesh (2 tris) with that exact `name`, UVs running `0` to `1` (`(0,0)` bottom-left to `(1,1)` top-right, facing `+z` unless noted), plain cream or dark vertex colour, and the shared material.

---

## Deliverables & preview

- **Modules:** One `<slug>.mjs` per asset.
- **Hero renders:** One `<slug>.png` per asset at `1024×1024` in rest pose — three-quarter view from front-right and slightly above, `#EFECE6` background, soft ground shadow, lit like `house-style.png`.
- **Actuated / review check:** Verify moving parts visually at their full range (zero body/plate penetration) and confirm readability at ~200px tall.
- **Preview page:** One shared `preview.html` (using `three@0.180.0` via import map) with a model switcher, turntable toggle, rig sliders, colorway/colour controls, and live stats. *(Note: serve over a local HTTP server that maps `.mjs` to `application/javascript`, e.g. `npx --yes serve .` — do not open via `file://` or default Windows `python -m http.server`.)*

---

## Assets in this batch

### 1. Seed Packet

- **File name:** `seed-packet.mjs`
- **Use-case tier:** Panel Hero
- **Camera & visibility:** 360° turntable close-up on the counter's card (~200–400px tall), front and back both seen; also small in the player's hand when sowing, and lying on a bed's soil when a Ministry Surprise is opened.
- **World context & scale neighbor:** A paper seed packet on the Pro Shop's counter; beside it on the card, the plant it grows (its own Polyfork model). The same packet, sealed, is the Ministry Surprise; with a ribbon, it is a festival champion's seed.
- **Size & budget:** About 0.09 m wide × 0.14 m tall × 0.012 m deep (a real seed packet, standing upright on its bottom edge). Triangle budget: `< 900`.
- **Gameplay / physical clearances:** None. It must stand on its own bottom edge at `y = 0` (a slight base flare or fold is fine) and read as a packet, not a card, from the side: give it a gentle pillow bulge front and back.
- **Shape & key features:**
  - A flat rectangular paper packet with a gentle pillow bulge, chamfered side seams (a thin raised seam strip down each side) and a folded bottom with a crisp fold line.
  - A top flap folded over the front along a crimped top edge: the crimp is a chunky zigzag of 6–8 teeth, big enough to read at ~200px.
  - A recessed front window frame (a real 4-bar bezel, as the house style asks) around `front-face`, where the game draws the plant and its name.
  - A plain back panel with a simple border strip around `back-face`.
  - `style` adds one feature on top of the plain packet (one model, four looks):
    - `plain`: a coloured band across the packet below the window (the everyday packet).
    - `odd`: a diagonal striped ribbon band across the upper front, in alternating `band` and `accent` stripes (5–7 bold stripes of real geometry, not a texture), with `ribbon-face` along it for the festival's name. This is the Odd Seed packet.
    - `surprise`: the flap sealed shut with a round wax seal disc (about 0.035 m across, a raised rim and a slightly domed middle) where the flap meets the front, with `seal-face` on it; the band is the night navy, and a small pull-tab sticks out of one side seam. This is the Ministry Surprise.
    - `champion`: a broad ribbon sash wrapped diagonally across one lower corner, with two forked tails hanging below the bottom edge (they must not go below `y = 0`: lift the packet on its own fold if they would), with `ribbon-face` along it. The game draws the champion's band (silver, gold or holographic) over the whole sash at runtime: build it in plain `accent`.
- **Moving parts (`rig`):**
  - `flap`: hinge, axis `x`, range `[0, -160]`, pivot along the fold line at the top edge of the front; rest pose → end pose: the flap opens up and back over the top of the packet to lie against the back (the packet opened for sowing). It must clear the seal disc on `surprise` (the seal rides on the flap, so it opens with it) and the body at every angle.
  - `tab`: slide, axis `x`, range `[0, 0.02]`, `surprise` only (present but empty on the other styles): the pull-tab draws out of its side seam before the flap opens. Rest is fully in.
- **Named faces:**
  - `front-face`: the picture and the plant's name, inside the front window. About 0.07 m wide × 0.085 m tall (5:6 portrait), facing `+z`.
  - `back-face`: the Ministry's growing note, on the back panel. About 0.075 m × 0.11 m (2:3 portrait), facing `-z`.
  - `ribbon-face`: the festival's name, along the `odd` ribbon or the `champion` sash. About a 6:1 wide strip, facing `+z` (along the ribbon's angle). Present on `odd` and `champion` only.
  - `seal-face`: the question mark, on the `surprise` seal. About 0.025 m square, facing `+z`. Present on `surprise` only.
- **Options (`params`):**
  - `style`: a choice of `plain` (default), `odd`, `surprise` or `champion`.
  - `colorway`:
    - `kraft` (default): paper kraft `#c9a97a`, band leaf green `#5f8a4a`, accent cream `#f9f5ec`, seal red `#b63735`.
    - `ministry`: paper cream `#f9f5ec`, band navy `#2a3f8f`, accent brass trim `#c9a24a`, seal red `#b63735`.
    - `festival`: paper cream `#e8e4de`, band cab yellow `#e8a825`, accent sweet pink `#e98aa6`, seal red `#b63735` (the Odd Seed's stripes).
    - `night`: paper night navy `#1f1b4d`, band navy `#2a3f8f`, accent brass `#e1af0f`, seal red `#b63735` (the sealed Surprise).
  - Individual colour overrides: `paper`, `band`, `accent`, `seal`.

---

### 2. Seed Rack

- **File name:** `seed-rack.mjs`
- **Use-case tier:** Background / Town Dressing
- **Camera & visibility:** The town square at mid distance, from the front and three-quarter views. The back stands against the Pro Shop's wall and is never seen: keep it flat and simple.
- **World context & scale neighbor:** Beside the Pro Shop's door in Puttington, so the town shows the Home & Garden counter is open. About as tall as the town's lamp posts' lower half, next to a person (about 1.7 m).
- **Size & budget:** About 0.75 m wide × 1.5 m tall × 0.45 m deep. Triangle budget: `< 400`.
- **Gameplay / physical clearances:** None. It stands on the pavement: a stepped plinth at `y = 0`, no feet that float.
- **Shape & key features:**
  - A wooden display stand on a stepped plinth, its front raked back like a bookstand, with three tiers of shallow pockets.
  - Each tier holds 4–5 seed packets, simple tilted slabs leaning back in their pockets, in alternating `packetA`, `packetB` and `packetC` colours (merge them; no faces on them).
  - A small scalloped canopy over the top tier (5–6 chunky scallops along its front edge), in `canopy`.
  - A header board above the canopy inside a real 4-bar bezel, with `header-face` on it for the counter's sign, hung from two short chains or rods.
  - One tactile accent: two round brass bolts at the header's corners.
- **Moving parts (`rig`):**
  - `sign`: hinge, axis `x`, range `[0, 8]`, pivot at the header board's top edge where it hangs; rest pose → end pose: the board swings gently forward in the breeze, never touching the canopy.
- **Named faces:**
  - `header-face`: the counter's sign ("Home & Garden", drawn by the game). About 0.55 m × 0.14 m (4:1 wide strip), facing `+z`.
- **Options (`params`):**
  - `colorway`:
    - `garden` (default): frame wood `#7c6a4e`, canopy leaf green `#5f8a4a` with cream `#f9f5ec` scallops, packets `#e8a825`, `#e98aa6`, `#f9f5ec`.
    - `ministry`: frame navy `#2a3f8f`, canopy cream `#f9f5ec`, packets `#c9a24a`, `#b63735`, `#e8e4de`.
    - `market`: frame wood `#574836`, canopy red `#b63735` with cream scallops, packets `#e8a825`, `#5f8a4a`, `#f9f5ec`.
  - Individual colour overrides: `frame`, `canopy`, `packetA`, `packetB`, `packetC`.

---

## Acceptance checks (run on every model before handoff)

- [ ] `import { createAsset, rig, params } from './<slug>.mjs'` (and default export) works in `preview.html` with `three@0.180.0` via import map.
- [ ] `createAsset()` returns one `THREE.Group` at real size, with its lowest vertex at `y = 0`.
- [ ] Triangle count is under the asset's tier budget, and every mesh uses the one shared `MeshStandardMaterial`.
- [ ] Every key in `rig` matches a `THREE.Group` of that name, moves in the exact direction described across its full range, and never clips through the body or ground.
- [ ] Every named face is a standalone 2-triangle flat quad with UVs from `0` to `1` and matches the requested aspect ratio.
- [ ] Every `colorway` changes vertex colours, defaults match the brief, and individual colour overrides take precedence.
- [ ] Zero text, numbers, textures, or branding on the model.
- [ ] `<slug>.png` (1024×1024) placed beside `house-style.png` looks like part of the same set and reads clearly at ~200px tall.
- [ ] Seed packet only: each `style` adds only its own feature; `seal-face` exists only on `surprise` and `ribbon-face` only on `odd` and `champion`; the `flap` and `tab` groups exist on every style (`tab` empty but for `surprise`); the flap opens fully on every style.
