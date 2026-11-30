# Puttlandia Model Brief — Volume Two, Batch 1

The models Ministry Permits' Volume Two needs that neither Polyfork nor the game's own library has
(`docs/design/m8-volume-two.md` section 12, audited 2026-11-23). Everything else in the volume reuses a model already
in the game or the Polyfork catalogue: see "Already covered" at the end.

Same house style, tiers, technical contract, deliverables and acceptance checks as the Home & Garden batch
(planning doc model-brief-home-garden in the Project): low-poly, chunky, chamfered; one flat vertex-coloured
`MeshStandardMaterial`; real size in metres, lowest vertex at `y = 0`, front `+z`; `createAsset`, `rig`, `params`;
no text or branding; a 1024x1024 hero render per asset.

**Build order is priority order:** the canal lock is a must-have (the race starts at it, and the Lock Keeper has had
nothing to keep). The case file is a nice-to-have (it has a stand-in).

---

## 1. Canal Lock

- **File name:** `canal-lock.mjs`
- **Use-case tier:** Fairway Prop (seen from the district's 45° camera and the world map from above), but large.
- **Camera & visibility:** Windmill Canton on foot, at the canal's west end near the west gate, from the towpath and
  from above at 45°; on the world map from high above at small size (only its silhouette and the white balance beams
  need to read there). Seen from both banks: polish both sides.
- **World context & scale neighbour:** A small canal lock across the Canton's straight canal (about 3 m wide between
  its stone banks), with a towpath on each bank at about 0.3 m above the water. Neighbours: the Canton's footbridges,
  the crossing keeper's cottage, a person (1.7 m). It is the Great Duck Race's start line: every rubber duck in the
  country goes through it.
- **Size & budget:** About 3.6 m across (bank to bank, its stone copings resting on each towpath) × 1.6 m tall (to the
  top of the beams' posts) × 2.4 m along the canal (the pair of gates plus a short stone chamber wall each side).
  Triangle budget: `< 900` (it is a hero of its district).
- **Gameplay / physical clearances:** A citizen walks along the towpaths past it, not over it: keep the copings at
  towpath height and the balance beams above head height when open or swung clear onto the bank (beams' underside at
  least 1.0 m above the towpath, or swinging only over the bank behind the gate). The water surface runs through it at
  `y ≈ 0.0` to `0.15`; the gates' lower edges sit just under it.
- **Shape & key features:**
  - Two mitre gates (a pair of timber leaf gates meeting in a shallow V pointing upstream, the classic English canal
    lock silhouette), each of chunky planks with two cross-braces, set between two short stone chamber walls with
    chamfered coping stones.
  - A long **white balance beam** on top of each leaf, sticking out over its bank (the most recognisable part, and
    what reads from the map), with a black-painted end.
  - A small paddle gear (a ratchet post with a square spindle) on top of each leaf: the tactile accent.
  - Two short mooring bollards on the copings (the stone kind), one per bank.
  - A narrow walkboard with a single handrail across the top of each leaf, wide enough to read, not to walk on.
- **Moving parts (`rig`):**
  - `leafLeft`: hinge, axis `y`, range `[0, 80]`, pivot at the left leaf's heel post (where it meets the left chamber
    wall); rest is closed (the V), end is open flat against the left wall. Its balance beam swings with it, over the
    left bank.
  - `leafRight`: hinge, axis `y`, range `[0, -80]`, the mirror, pivot at the right heel post.
  - `paddles`: slide, axis `y`, range `[0, 0.12]`, `type: 'slide'`: both ratchet spindles lift together (the paddles
    drawn up to let the water through before the gates open: the start of the race).
- **Named faces:**
  - `sign-face`: a small enamel plate on the left chamber wall's coping, facing the towpath (`+z` side of the left
    wall), where the game draws the course's name. About 0.4 m × 0.2 m (2:1).
- **Options (`params`):**
  - `colorway`:
    - `canton` (default): stone `#e8e4de`, coping `#8a7d6e`, timber `#574836`, beam white `#f9f5ec` with ends dark
      `#211f1d`, gear navy `#2a3f8f`, bollards dark `#33312f`.
    - `weathered`: stone `#c9c1b4`, timber `#7c6a4e`, beam cream `#e8e4de`, gear dark `#33312f`.
    - `race-day`: as `canton`, beams' ends and gear in cab yellow `#e8a825` (the live race day).
  - Individual colour overrides: `stone`, `coping`, `timber`, `beam`, `gear`.
- **Also used as:** the "new sluice gate" the player delivers in the course chapter is this lock with its gates new
  (the `canton` colourway after the delivery; `weathered` before it, and the silted start line is the game's own
  sandbar drawn in front of it).

---

## 2. Case File

- **File name:** `case-file.mjs`
- **Use-case tier:** Panel Hero (on the shelf by the cottage door, seen close in the home view; and in the keepsake's
  card in 3D, turning).
- **Camera & visibility:** 360° close-up, ~200 px tall; on the shelf it is seen from the front and three-quarters.
- **World context & scale neighbour:** A manila file folder from the Records Office, closed and tied, standing on a
  small wall shelf beside Polyfork's chest key (`chest-key-458007`) and hand bell (`hand-bell-cc0a37`) at keepsake
  size.
- **Size & budget:** About 0.24 m wide × 0.32 m tall × 0.025 m thick, standing on its bottom edge (as a file on a
  shelf), leaning back 8°. Triangle budget: `< 600`.
- **Shape & key features:**
  - A closed folder: front and back boards with a slightly bulging spine full of paper (a few page edges showing as a
    stepped block at the open edge), a short index tab on the top edge.
  - **Two ribbons tied round it**: one running across it horizontally in `ribbonA` (the Atoll's pink), one vertically
    in `ribbonB` (the Canton's navy), crossing at the front in a chunky knot with two short tails. Real geometry, not
    a texture.
  - One tactile accent: a brass eyelet at the index tab.
- **Moving parts (`rig`):** `{}` (static).
- **Named faces:**
  - `front-face`: the folder's label, on the front above the ribbon knot, where the game draws "The Great Duck Race"
    and the grey SUSPENDED stamp. About 0.16 m × 0.08 m (2:1), facing `+z`.
  - `tab-face`: the file number on the index tab. About 0.06 m × 0.02 m (3:1), facing `+z`.
- **Options (`params`):**
  - `colorway`:
    - `records` (default): boards kraft `#c9a97a`, pages cream `#f9f5ec`, ribbonA sweet pink `#e98aa6`, ribbonB navy
      `#2a3f8f`, eyelet brass `#c9a24a`.
    - `archive`: boards `#b9b2a3`, pages `#e8e4de`, ribbons as `records`.
  - Individual colour overrides: `boards`, `pages`, `ribbonA`, `ribbonB`.
- **Stand-in until it arrives:** the owner's `ministry-props` `envelope` in its `plain` colourway, on the shelf.

---

## Already covered (no model needed)

| Need | Model |
| --- | --- |
| The rubber ducks racing | Polyfork `rubber-duck-e41831` |
| The mallards (guest of honour and duckling) | Polyfork `duck-base`: `plumage` `#8a6a48`, `wing` `#6e5236`, `featherTips` `#5c4630`; the duckling smaller, `build` low |
| The trophy cake | Polyfork `layer-cake-45d142` |
| The Fondant Hills' cup | Owner's `fete-kit`, `trophy-cup` |
| The chili pots | Owner's `fete-kit`, `chili-pot` |
| The recipe card, propped on the shelf | Owner's `fete-kit`, `entry-card` |
| The framed photograph | Owner's `framed-card`, the photograph drawn on its card |
| The winner's ribbon on the Big Loop duck | Owner's `prize-rosette`, `pinned` |
| The race ribbons rack | Owner's `prize-rosette`, `board` (one rosette per year) |
| The course's name sign | Owner's `ministry-props`, `plaque-post` (or the lock's `sign-face`) |
| The marshal's sash, worn | Drawn on the citizen from primitives, as the satchel's strap is (`src/game/wear.js`: worn pieces fit every humanoid that way), from the left shoulder to the right hip so it crosses the satchel's |
| The cows' starting bell and its miniature | Polyfork `hand-bell-cc0a37` |
| The Lock Keeper's spare key | Polyfork `chest-key-458007` |
| Course buoys, and the keepsake buoy | Polyfork `dive-marker-buoy-21beb7` |
| The Sandcastle Architect's finish | Polyfork `sandcastle-ddc562` |
| The marshal's checkpoint flags | Polyfork `checkered-flag-81784a` |
| The shelf by the door | Polyfork `open-kitchen-shelf-f751de`, `fill: "empty"` |
| Bunting | Polyfork `bunting-run-2ac207` |
| The Long Table and its lanterns | Polyfork `heavy-timber-picnic-table-1ac060` end to end, `lantern-post-f47665` |
| The pink pineapple | The Home & Garden branch (in progress) |
