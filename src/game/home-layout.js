import { MOST_TONICS, TONIC_ID } from "./tonic-list.js";
// The player's cottage and garden, as data and plain arithmetic (docs/home.md). Pure: no three.js, no DOM. The home
// engine (src/game/home.js) draws what this says; its tests walk and light the garden without a renderer.
//
// Ministry Permits gives a player the cottage behind Puttington's giant golf ball (TOWN.plot); this is the garden
// in front of it, on a scene of its own. Units are metres; a Polyfork model keeps its real size.
//
//   x  runs across the garden, west (-) to east (+)
//   z  runs from the cottage (-) to the lane (+); the camera starts on the lane side, looking at the cottage
//
// The garden is 15 by 8 metres on a half-metre grid (30 by 16 tiles), from x = -6 (its west fence) to x = 9. Tile (i, j)
// covers x in [-6 + i/2, -6 + (i+1)/2] and z in [-4 + j/2, -4 + (j+1)/2]. The cottage's porch is on its north edge
// (z = -4) and the gate in the picket fence on its south edge (z = +4), with the path between them always clear. It was
// 12 metres (to x = 6) until the owner widened it 3 metres east (2026-11-28), so the cottage, set 1.55 m east of the path
// for its door, stands in the middle of its garden with the same room either side; the west edge did not move, so every
// tile kept its place and nothing a player had put down moved.

export const HOME = {
  // `west`: x of the west fence, where tile column 0 starts; the garden runs `width` metres east from there.
  west: -6,
  width: 15,
  depth: 8,
  tile: 0.5,
  cols: 30,
  rows: 16,
  // The cottage: the same Polyfork model as the plot in Puttington (TOWN.village, "the-plot"), its front on the
  // garden's north edge. 8 by 8 metres; `params` are its look until the player paints it (milestone 2, step 2.6b).
  // Set 1.55 m east of the garden's middle (the owner, 2026-11-24) so its door, which the model builds 1.55 m left of
  // its own middle, stands at the head of the path (x 0) and the path no longer leads to the wall beside it. Everything
  // hung on its front below is placed by the same measure.
  cottage: { asset: "porch-front-cottage-620c29", x: 1.55, z: -8.2, width: 8, depth: 8, params: { colorway: "sand-cottage", dormer: false } },
  // The windowsill, where Peregrine's pencil is kept once the finale is filed (Volume One's keepsake): Polyfork's
  // pencil, painted the colour of a census-taker's, its stamp left off. The cottage has one window on its front, right of
  // the door (x 2.8 to 4.1 once the cottage was set over the path); the pencil had been placed on a sill "left of the
  // door" that the model never had, and floated on the bare wall (moved 2026-11-24). It lies at the sill's right end,
  // past the shelf and the champion's card.
  sill: { x: 3.95, y: 1.2, z: -4.1 },
  // The same windowsill, where the newest champion's framed card stands (milestone 7's keepsake, B19), right of the
  // shelf. The owner's framed-card model (HOME.framedCard) stands there, a primitive stand-in while it comes.
  sillRight: { x: 3.75, y: 1.2, z: -4.1 },
  // The framed card that stands there (m7 B19): the owner's own model (public/models/framed-card.mjs), its card drawn on.
  framedCard: { asset: "own-framed-card", fit: { height: 0.2 }, params: { colorway: "gilt" }, dress: "framedcard" },
  pencil: { asset: "graphite-pencil-041893", fit: { maxWidth: 0.18 }, params: { lacquer: "#F2C230", ferrule: "#C9CDD3", eraser: "#E0457B", stamp: false, length: 0.15, point: "sharp" } },
  // Volume Two's keepsakes (docs/design/m8-volume-two.md 6.2), drawn a little larger than life so each reads from the
  // garden's camera, as the curio cabinet's curios are. The shelf by the door, right of it: Polyfork's open
  // kitchen shelf, bare, holding up to four small keepsakes in a row in the order earned (`shelfItems`, by the
  // keepsake's `shelf`). The case file is the owner's (public/models/case-file.mjs) in the Atoll's pink and the Canton's
  // navy; the recipe card the owner's fete kit's entry card, which a tap reads.
  // Centred under the window's frame (x 2.74 to 4.0 as drawn, measured against the ribbons board beside it; the owner,
  // 2026-11-25: at x 3.0 and 3.45 it sat left of it, at 3.56 right of it), and low enough that the sill and its pencil show over
  // the keepsakes on it.
  shelf: { x: 3.37, y: 0.82, z: -4.13, asset: "open-kitchen-shelf-f751de", fit: { width: 1.3 }, row: 1.05, params: { colorway: "walnut-brass", fill: "empty", depth: 0.26 } },
  shelfItems: {
    "case-file": { asset: "own-case-file", fit: { maxWidth: 0.3 }, params: { ribbonA: "#e98aa6", ribbonB: "#2a3f8f" }, dress: "casefile", turn: 0.15 },
    "lock-key": { asset: "chest-key-458007", fit: { maxWidth: 0.3 }, params: { colorway: "common", gems: 0 }, turn: -0.4 },
    bell: { asset: "hand-bell-cc0a37", fit: { height: 0.32 }, params: { colorway: "polished-brass", pose: "upright" }, turn: 0.3 },
    recipe: { asset: "own-fete-kit", fit: { height: 0.26 }, params: { kind: "entry-card" }, turn: -0.2, tap: "keepsake-v2-recipe" },
  },
  // The ruling's photograph, framed, on the front wall: the owner's framed card, the photograph drawn on its card face
  // (src/game/keepsake-dress.js "photo1990"). On the bare wall left of the door (x -0.59 to 0.59 with the cottage set
  // over the path; measured 2026-11-24, when the first placing hung the photograph on the door itself).
  wallPhoto: { x: -1.5, y: 1.2, z: -4.14, asset: "own-framed-card", fit: { height: 0.85 }, params: { colorway: "gilt" }, dress: "photo1990" },
  // The bunting along the fence's front run, either side of the gate, hung by its cord's ends along the top of the
  // pickets (`top`, metres; `sag` its flags' drop), a step in front of them; its flags in the colours chosen at the
  // Tea Room.
  fenceBunting: { asset: "bunting-run-2ac207", runs: [-4, 4], width: 3.8, top: 1.2, sag: 0.55, ahead: 0.06, params: { piece: "straight", length: 4, weather: 0.2 } },
  // The course buoy, slightly sandy, on the pond's east bank: on the stones, never on the water.
  pondBuoy: { x: 5.2, z: 1.4, asset: "dive-marker-buoy-21beb7", fit: { height: 1.4 }, params: { colorway: "hazard-sand", lineLength: 0.95, floatShape: "drum", health: 0.6 } },
  // The race ribbons rack (m8 6.2): the owner's prize rosette in its `board` form, one rosette a year the player was
  // there for race day (or, from 2028, marshalled the yearly race), five to a board, a second board under the first
  // after five years; the latest ten are kept. Its rosettes in the Canton's navy and the Atoll's pink by turns.
  // Hung flat on the front wall between the door (to x 0.6) and the window (from x 2.9), without its feet (the owner,
  // 2026-11-25: on the wall with its feet showing it read as stuck on; on the ground it was "a bit small/weak"; right
  // of the window it was "way too tight"): centred between the door's jamb and the window's frame, its bottom level with
  // the window's.
  ribbons: { x: 1.875, y: 1.16, z: -4.14, stepY: -0.87, feet: false, asset: "own-prize-rosette", fit: { width: 1.3 }, perBoard: 5, boards: 2, colours: ["#2a3f8f", "#e98aa6"] },
  // The front door, where the citizen stands on arrival, and the gate in the fence.
  door: { x: 0, z: -3.55 },
  gate: { x: 0, z: 4.6 },
  // The path from the gate to the door: the two middle columns of tiles. Nothing may be put on it.
  path: { from: 11, to: 12 },
  // The pond: an ellipse of water edged with stones. Fixed; nothing may be put on it.
  pond: { x: 3.4, z: 1.4, rx: 1.55, rz: 1.05 },
  // The fence round the garden: Polyfork's picket runs (4 m) and the gate bay (4 m), from the neighborhood kit, as
  // in the village. A `back` run closes the west corner between the cottage and the side fence (home.js).
  fence: {
    run: { asset: "picket-fence-run-9310c1", params: { colorway: "classic-white", piece: "straight" }, length: 4 },
    gate: { asset: "yard-fence-gate-bay-eb6a30", params: {}, length: 4 },
  },
  // The lane outside the gate, and what stands beyond the fence: the village's edge, so no way the camera turns
  // looks onto bare lawn. Positions are metres from the middle of the garden.
  lane: { z: 6.4, width: 2.2 },
  outside: [
    { kind: "tree", asset: "oak-tree-50ee7c", x: -9.5, z: -7.5, height: 7, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "birch-tree-181b33", x: 9.2, z: -9.5, height: 6, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 12.2, z: 2.5, height: 5, params: { colorway: "sakura" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -10.4, z: 3.4, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "young-pine-0d7695", x: -13.5, z: -2, height: 3.5, params: { colorway: "fresh-green" } },
    { kind: "tree", asset: "maple-tree-65fa12", x: 14, z: -4, height: 8 },
    { kind: "tree", asset: "oak-tree-50ee7c", x: -5, z: -17, height: 7, params: { leaf: "#6FB55E", leafHi: "#9BD37A" } },
    { kind: "tree", asset: "birch-tree-181b33", x: 6, z: -17.5, height: 6, params: { colorway: "spring-birch" } },
    { kind: "tree", asset: "apple-tree-ef0ba0", x: -7, z: 12.5, height: 4, params: { colorway: "orchard-red", season: "summer" } },
    { kind: "tree", asset: "cherry-blossom-tree-3f7ab7", x: 8, z: 13, height: 5, params: { colorway: "sakura" } },
    { kind: "bush", asset: "round-bush-cd2ac0", x: -8, z: -1, height: 1.1 },
    { kind: "bush", asset: "columnar-evergreen-shrub-35a00b", x: 10.6, z: -3.2, height: 1.6 },
    { kind: "bush", asset: "trimmed-foundation-shrub-616ce0", x: 10.5, z: 6.4, height: 0.9 },
    { kind: "bush", asset: "round-bush-cd2ac0", x: -7.4, z: 8.6, height: 1.1 },
    { kind: "prop", asset: "mailbox-8e36e8", x: -1.6, z: 5.15, height: 1.2, ry: 180 },
  ],
};

// Everything that can stand in the garden, by its piece id (docs/home.md 5 and 12). Ids are stored in players' saves:
// append only, never renamed. `tab` is the tray's tab; `size` the footprint in tiles across and deep before turning;
// `asset` the Polyfork model (or `parts`, several models on one footprint, each `{ asset, x, z, ry, fit }` in metres
// from its middle), `fit` how it is sized, `tiles` how many copies stand in a row (a bed is three soil tiles);
// `light` a lamp in it, lit after dark; `kind` its economy kind (src/economy/kinds.js); `seat` where a citizen sits on
// it ({ x, z } metres from its middle, `ry` the way they face in degrees, before the piece's turn).
export const HOME_PIECES = {
  bench: { tab: "seating", kind: "furnishing", asset: "park-bench-dc8b62", size: [4, 2], fit: { maxWidth: 1.8 }, seat: { x: 0, z: 0, ry: 0 } },
  bed: { tab: "garden", kind: "furnishing", asset: "tilled-soil-tile-d9152e", size: [6, 2], fit: { width: 1 }, tiles: 3 },
  flowers: { tab: "garden", kind: "furnishing", asset: "flower-bed-708e73", size: [2, 2], fit: { width: 1 } },
  apple: { tab: "garden", kind: "furnishing", asset: "apple-tree-ef0ba0", size: [2, 2], fit: { height: 4 }, params: { colorway: "orchard-red", season: "summer" } },
  lamp: { tab: "lights", kind: "furnishing", asset: "lamp-post-c9e409", size: [1, 1], fit: { height: 2.2 }, light: { y: 2.05, colour: "#FFD98A" } },
  can: { tab: "garden", kind: "furnishing", asset: "watering-can-b22758", size: [1, 1], fit: { height: 0.36 } },
  birdbath: { tab: "garden", kind: "furnishing", asset: "garden-birdbath-9671de", size: [2, 2], fit: { maxWidth: 0.9 } },
  gnome: { tab: "garden", kind: "furnishing", asset: "frontyard-gnome-997876", size: [1, 1], fit: { height: 0.5 } },
  planter: { tab: "garden", kind: "furnishing", asset: "flower-planter-550bfb", size: [2, 1], fit: { maxWidth: 1 } },
  bistro: {
    tab: "seating",
    kind: "furnishing",
    size: [4, 2],
    parts: [
      { asset: "bistro-table-877a6d", x: 0, z: 0, ry: 0, fit: { height: 0.75 } },
      { asset: "bistro-chair-7c354d", x: -0.62, z: 0, ry: 90, fit: { height: 0.9 } },
      { asset: "bistro-chair-7c354d", x: 0.62, z: 0, ry: -90, fit: { height: 0.9 } },
    ],
    seat: { x: -0.62, z: 0, ry: 90 },
  },
  deckchair: { tab: "seating", kind: "furnishing", asset: "striped-deck-chair-70b506", size: [2, 2], fit: { maxWidth: 0.7 }, seat: { x: 0, z: 0, ry: 0 } },
  picnic: { tab: "seating", kind: "furnishing", asset: "heavy-timber-picnic-table-1ac060", size: [4, 3], fit: { maxWidth: 1.8 }, seat: { x: 0, z: 0.55, ry: 180 } },
  stone: { tab: "paths", kind: "furnishing", asset: "round-path-stone-4130f3", size: [1, 1], fit: { maxWidth: 0.48 }, flat: true },
  wheelbarrow: { tab: "garden", kind: "furnishing", asset: "wheelbarrow-0f8406", size: [2, 3], fit: { height: 0.65 } },
  potting: { tab: "garden", kind: "furnishing", asset: "potting-bench-3a85ec", size: [3, 2], fit: { maxWidth: 1.5 } },
  lantern: { tab: "lights", kind: "furnishing", asset: "stone-lantern-d56d0a", size: [2, 2], fit: { maxWidth: 0.6 }, light: { y: 0.75, colour: "#FFC97A" } },
  compost: { tab: "garden", kind: "furnishing", asset: "compost-heap-dfec38", size: [2, 2], fit: { maxWidth: 0.95 } },
  hammock: { tab: "seating", kind: "furnishing", asset: "hammock-on-posts-7d5c47", size: [8, 2], fit: { maxWidth: 3.75 }, seat: { x: 0, z: 0, ry: 0 } },
  lounger: { tab: "seating", kind: "furnishing", asset: "sun-lounger-2b2603", size: [2, 4], fit: { maxWidth: 0.95 }, seat: { x: 0, z: 0, ry: 0 } },
  rocker: { tab: "seating", kind: "furnishing", asset: "porch-rocking-chair-89b2d7", size: [2, 2], fit: { maxWidth: 0.65 }, seat: { x: 0, z: 0, ry: 0 } },
  firepit: { tab: "lights", kind: "furnishing", asset: "stone-fire-pit-4136b0", size: [3, 3], fit: { maxWidth: 1.25 }, light: { y: 0.5, colour: "#FF9A4A" } },
  birdhouse: { tab: "garden", kind: "furnishing", asset: "birdhouse-post-66d6c1", size: [1, 1], fit: { height: 1.6 } },
  // The Pro Shop's Home & Garden counter's own pieces (owner, 2026-11-22; docs/design/home-garden-counter.md): bought,
  // never in the Ministry's gift. Footprints from Polyfork's measured sizes (size_m) on the half-metre grid; a parasol's
  // or a tree's footprint is its foot or trunk, so a table can stand under the canopy. Their colours come from the shop
  // piece's colourway (phase 3); `params` here are the edition every copy is built as.
  pergola: {
    tab: "lights",
    kind: "furnishing",
    size: [4, 4],
    parts: [
      { asset: "pergola-bay-module-1ad452", x: 0, z: 0, ry: 0, fit: { maxWidth: 2.05 }, params: { height: 2.4, bays: 1 } },
      // Festoon lights strung under the front and back beams (2.4 m), hung from their cord ends.
      { asset: "festoon-light-run-45629f", x: 0, y: 1.78, z: -0.92, ry: 0, fit: { maxWidth: 1.9 }, params: { colorway: "bronze-cream", bulbs: 5, sag: 0.34 } },
      { asset: "festoon-light-run-45629f", x: 0, y: 1.78, z: 0.92, ry: 180, fit: { maxWidth: 1.9 }, params: { colorway: "bronze-cream", bulbs: 5, sag: 0.34 } },
    ],
    light: { y: 2.1, colour: "#FFD98A" },
  },
  greenhouse: { tab: "garden", kind: "furnishing", asset: "greenhouse-53ab6d", size: [8, 8], fit: { maxWidth: 4.05 }, params: { depth: 4, season: "summer" } },
  pool: { tab: "garden", kind: "furnishing", asset: "above-ground-pool-95b23e", size: [7, 7], fit: { maxWidth: 3.4 }, params: { diameter: 3, contents: "filled" } },
  swingtree: { tab: "garden", kind: "furnishing", asset: "lakeside-swing-tree-02c084", size: [6, 4], fit: { height: 6 }, params: { season: "summer", lean: 0, limb: true } },
  cafeparasol: { tab: "seating", kind: "furnishing", asset: "cafe-parasol-61a313", size: [2, 2], fit: { maxWidth: 2.4 }, params: { state: "open", shape: "octagon", stripes: "alternate" } },
  beachparasol: { tab: "seating", kind: "furnishing", asset: "beach-parasol-fd4530", size: [1, 1], fit: { maxWidth: 2 } },
  lawnchair: { tab: "seating", kind: "furnishing", asset: "folding-lawn-chair-b7ddbe", size: [2, 2], fit: { maxWidth: 0.6 }, params: { pose: "open" }, seat: { x: 0, z: 0, ry: 0 } },
  swingset: { tab: "seating", kind: "furnishing", asset: "backyard-swing-set-38637e", size: [7, 4], fit: { maxWidth: 3.5 }, params: { seats: "two-belts", height: 2.05 } },
  trampoline: { tab: "garden", kind: "furnishing", asset: "backyard-trampoline-2779ec", size: [6, 6], fit: { maxWidth: 3 }, params: { enclosure: "none" } },
  barbecue: { tab: "garden", kind: "furnishing", asset: "backyard-barbecue-grill-84d4ef", size: [3, 2], fit: { maxWidth: 1.2 }, params: { type: "kettle" } },
  heater: { tab: "lights", kind: "furnishing", asset: "patio-heater-1559f3", size: [2, 2], fit: { height: 2.2 }, params: { burner: "lit" }, light: { y: 2, colour: "#FF9A4A" } },
  stringlights: { tab: "lights", kind: "furnishing", asset: "string-light-run-01ba14", size: [5, 1], fit: { maxWidth: 2.3 }, params: { length: 2, piece: "end" }, light: { y: 2.4, colour: "#FFD98A" } },
  garlandlamp: { tab: "lights", kind: "furnishing", asset: "garland-lamp-post-af02f0", size: [2, 2], fit: { height: 2.6 }, light: { y: 2.4, colour: "#FFD98A" } },
  reindeer: { tab: "lights", kind: "furnishing", asset: "light-up-wireframe-reindeer-8627df", size: [1, 2], fit: { height: 1.29 }, params: { pose: "grazing", lit: true }, light: { y: 0.8, colour: "#FFF3D6" } },
  jackolantern: { tab: "lights", kind: "furnishing", asset: "jack-o-lantern-0b1ddb", size: [1, 1], fit: { height: 0.43 }, params: { face: "goofy", size: "medium", lit: true }, light: { y: 0.2, colour: "#FF9A4A" } },
  weathervane: { tab: "garden", kind: "furnishing", asset: "weathervane-4b2013", size: [2, 2], fit: { height: 1.8 }, params: { wear: "kept", vaneShape: "bird" } },
  doghouse: { tab: "garden", kind: "furnishing", asset: "backyard-doghouse-50a492", size: [3, 3], fit: { maxWidth: 1.15 }, params: { material: "painted", windows: false } },
  scarecrow: { tab: "garden", kind: "furnishing", asset: "halloween-yard-scarecrow-cb0ffb", size: [3, 1], fit: { height: 1.88 }, params: { hat: "floppy", patches: true } },
  flamingo: { tab: "garden", kind: "furnishing", asset: "flamingo-pool-float-be0902", size: [4, 3], fit: { maxWidth: 1.6 } },
  // A tabletop pot, drawn a little larger than life so it reads on the lawn.
  herbpot: { tab: "garden", kind: "furnishing", asset: "table-herb-pot-3c0cf4", size: [1, 1], fit: { height: 0.35 }, params: { herb: "rosemary", fullness: 1 } },
  // The owner's garden oddities (2026-11-23): the sundial and the topiary in its four shapes.
  sundial: { tab: "garden", kind: "furnishing", asset: "own-garden-oddities", size: [2, 2], fit: { height: 0.9 }, params: { kind: "sundial", colorway: "classic" } },
  topiaryball: { tab: "garden", kind: "furnishing", asset: "own-garden-oddities", size: [2, 2], fit: { height: 1 }, params: { kind: "topiary", shape: "ball", colorway: "classic" } },
  topiarycone: { tab: "garden", kind: "furnishing", asset: "own-garden-oddities", size: [2, 2], fit: { height: 1 }, params: { kind: "topiary", shape: "cone", colorway: "classic" } },
  topiaryduck: { tab: "garden", kind: "furnishing", asset: "own-garden-oddities", size: [2, 2], fit: { height: 1 }, params: { kind: "topiary", shape: "duck", colorway: "classic" } },
  topiarygolf: { tab: "garden", kind: "furnishing", asset: "own-garden-oddities", size: [2, 2], fit: { height: 1 }, params: { kind: "topiary", shape: "golf-ball", colorway: "classic" } },
  rock: { tab: "paths", kind: "furnishing", asset: "garden-rock-7f5d60", size: [2, 2], fit: { maxWidth: 0.72 }, params: { season: "summer", facets: "standard" } },
  // Volume One's keepsakes (docs/design/m4-volume-one.md 3.4): earned by a chapter, one each, never sold. Polyfork's
  // models where it has one: the sail scrap is a survey flag in the Canton's sailcloth on a wooden post, the moon-milk
  // bottle a blue-glass bottle with its label soaked off. The sweet jar is the owner's own model (models/props/sweet-jar.mjs,
  // 2026-11-20); its understudy (src/game/home.js) stands in until it arrives.
  sprinklejar: { tab: "garden", kind: "keepsake", thumb: "/keepsakes/sprinklejar.png", asset: "own-sweet-jar", size: [1, 1], fit: { height: 0.4 }, params: { colorway: "shop", fill: 0.8 } },
  sailscrap: {
    tab: "garden",
    kind: "keepsake",
    thumb: "/keepsakes/sailscrap.png",
    asset: "survey-flag-fa500f",
    size: [1, 1],
    fit: { height: 1.5 },
    params: { mast: "#8A5A3C", collar: "#6E4630", ferrule: "#6E4630", spike: "#4A3927", pennant: "#F2E6CC", flagShape: "swallowtail", flagSize: 1.1 },
  },
  moonmilk: { tab: "garden", kind: "keepsake", thumb: "/keepsakes/moonmilk.png", asset: "bottle-ca0f79", size: [1, 1], fit: { height: 0.3 }, params: { colorway: "soda", label: 0, neck: 0.05 } },
  // Milestone 5's keepsakes (docs/design/m5-pastimes.md 5.11): Polyfork's models, dressed (src/game/keepsake-dress.js).
  // The hammer string's: the easel holding the painting of a hammer, the hammer itself left at its foot.
  hammerpic: {
    tab: "garden",
    kind: "keepsake",
    thumb: "/keepsakes/hammerpic.png",
    size: [1, 1],
    parts: [
      { asset: "art-easel-078422", x: 0, z: 0, ry: 0, fit: { height: 1.3 }, params: { colorway: "varnished-beech", board: "blank", boardSize: "small" }, dress: "hammerpic" },
      { asset: "hammer-fa3e51", x: 0.18, z: 0.32, ry: 70, fit: { maxWidth: 0.34 }, params: { colorway: "hickory" } },
    ],
  },
  // The recipe string's: the Clubhouse sponge under a cloche, the copied recipe propped at the stand's foot.
  recipe: { tab: "garden", kind: "keepsake", thumb: "/keepsakes/recipe.png", asset: "cake-stand-ee7396", size: [1, 1], fit: { height: 0.6 }, params: { colorway: "warm-ceramic", cloche: true, plateSize: 0.3, stemForm: "baluster", glass: "#E6F0F4" }, dress: "recipe" },
  // The motor show's: a notice board with the month's best rosettes pinned along it.
  rosetteboard: { tab: "garden", kind: "keepsake", thumb: "/keepsakes/rosetteboard.png", asset: "camp-notice-board-c0be42", size: [2, 1], fit: { height: 1.7 }, params: { colorway: "trail-brown", notices: 0, leafletBox: false, season: "summer", wear: 0.15 }, dress: "rosetteboard", needs: ["own-prize-rosette"] },
  // Milestone 7's (docs/design/m7-compendium.md B19): the cabinet of curiosities, one curio for every dealt province
  // counted, the newest dozen on its shelves (docs/model-brief-cabinet-frame-curios.md). Its understudy (src/game/home.js)
  // stands while the model comes, or if it cannot. The owner's own model (public/models/curio-cabinet.mjs), dressed with the curio kit (own-curios) and the tags.
  curiocabinet: { tab: "garden", kind: "keepsake", thumb: "/keepsakes/curiocabinet.png", asset: "own-curio-cabinet", size: [2, 1], fit: { height: 1.6 }, params: { colorway: "walnut" }, dress: "curiocabinet", needs: ["own-curios"] },
  // Volume Two's (owner, 2026-12-01): the marshal's regulation sash on its turned stand, the owner's ministry props
  // (public/models/ministry-props.mjs, `sash`), as well as worn. Its picture by `npm run model:pictures -- props`.
  sashstand: { tab: "garden", kind: "keepsake", thumb: "/keepsakes/sashstand.png", asset: "own-ministry-props", size: [1, 1], fit: { height: 1.1 }, params: { kind: "sash", colorway: "ministry" } },
};
// A piece's picture for the flat screens (the Arrange tray, a tour's card): a keepsake's own, rendered from its model as
// the garden has it and dressed (public/keepsakes; Volume One's by `npm run model:pictures`), or Polyfork's render of
// the model.
export function pieceThumb(piece) {
  const def = HOME_PIECES[piece];
  if (!def) return "";
  if (def.thumb) return def.thumb;
  const id = def.asset || def.parts?.[0]?.asset;
  return `https://polyfork.dev/files/${id}/renders/hero.png`;
}

// The year in the garden (docs/home.md 9, "Seasons"; built 2026-11-28): the table and its helper now live in
// src/game/seasons.js, shared with the town, the districts, the map and the holes, and are re-exported here so the
// garden reads them as it always did. What the player grows never takes the season (docs/home.md 1, the pillars).
// The garden takes the season only on the models its own table named (`GARDEN_LOOKS`), so the wider table changes
// nothing at the cottage: a plum or a tool shed the player puts in the garden stays as it was.
import { GARDEN_LOOKS, SEASON_LOOKS as NATION_LOOKS, seasonalParams as nationParams } from "./seasons.js";
export { SEASONS as GARDEN_SEASONS } from "./seasons.js";
export const SEASON_LOOKS = Object.fromEntries(GARDEN_LOOKS.map((id) => [id, NATION_LOOKS[id]]));
export const seasonalParams = (assetId, params, season, options) => (Object.hasOwn(SEASON_LOOKS, assetId) ? nationParams(assetId, params, season, options) : params);

export const HOME_TABS = ["garden", "seating", "lights", "paths"];

// What the Ministry hands over with the key: the pieces a player holds before they buy or earn anything. Whatever of
// it is not placed waits in Arrange's tray. Later, the Pro Shop's Home & Garden counter and the story add to it (the
// economy's own records, never stored twice).
export const HOME_GIFT = { bench: 2, bed: 2, flowers: 2, apple: 1, lamp: 1, can: 1, birdbath: 1, gnome: 1, planter: 2, bistro: 1, deckchair: 2, picnic: 1, stone: 10, wheelbarrow: 1, potting: 1, lantern: 2, compost: 1 };

// What the Ministry leaves in the garden when the cottage is handed over ("Back to the Ministry's layout"): one entry
// per placed piece. `id` is the placement's own (stable while it stays in the garden), `piece` what it is
// (HOME_PIECES), `at` the tile its footprint starts at (its lowest i and j), `turn` quarter turns clockwise from facing
// the lane.
export const HOME_START = [
  { id: "bench-1", piece: "bench", at: [16, 5], turn: 0 },
  { id: "bed-1", piece: "bed", at: [2, 4], turn: 0 },
  { id: "bed-2", piece: "bed", at: [2, 8], turn: 0 },
  { id: "flowers-1", piece: "flowers", at: [5, 0], turn: 0 },
  { id: "flowers-2", piece: "flowers", at: [17, 0], turn: 0 },
  { id: "apple-1", piece: "apple", at: [1, 12], turn: 0 },
  { id: "lamp-1", piece: "lamp", at: [9, 14], turn: 0 },
  { id: "can-1", piece: "can", at: [8, 6], turn: 1 },
];

// A placement with what it is filled in from HOME_PIECES (null for a piece the game does not know).
export function resolvePiece(placement) {
  const def = HOME_PIECES[placement?.piece];
  return def ? { ...def, ...placement, params: def.params || {} } : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Tiles
// ---------------------------------------------------------------------------------------------------------------
export const tileKey = (i, j) => `${i},${j}`;
export function tileCentre(i, j) {
  return { x: HOME.west + (i + 0.5) * HOME.tile, z: -HOME.depth / 2 + (j + 0.5) * HOME.tile };
}
export function tileAt(x, z) {
  return { i: Math.floor((x - HOME.west) / HOME.tile), j: Math.floor((z + HOME.depth / 2) / HOME.tile) };
}
// The garden's east fence, and its middle across (the cottage stands over it).
export const homeEast = () => HOME.west + HOME.width;
export const homeMiddleX = () => HOME.west + HOME.width / 2;
export const onPlot = (i, j) => i >= 0 && j >= 0 && i < HOME.cols && j < HOME.rows;
export const onPath = (i) => i >= HOME.path.from && i <= HOME.path.to;
export function inPond(x, z, margin = 0) {
  const { pond } = HOME;
  const dx = (x - pond.x) / (pond.rx + margin);
  const dz = (z - pond.z) / (pond.rz + margin);
  return dx * dx + dz * dz <= 1;
}

// A piece's footprint in tiles across and deep, after its turns.
export function pieceSize(piece) {
  const [w, d] = piece.size || HOME_PIECES[piece.piece]?.size || [1, 1];
  return piece.turn % 2 ? [d, w] : [w, d];
}
// Every tile a piece stands on.
export function pieceTiles(piece) {
  const [w, d] = pieceSize(piece);
  const out = [];
  for (let di = 0; di < w; di += 1) for (let dj = 0; dj < d; dj += 1) out.push([piece.at[0] + di, piece.at[1] + dj]);
  return out;
}
// Where a piece stands: the middle of its footprint, in metres, and its yaw (radians; a Polyfork model faces +z,
// which is the lane, at turn 0).
export function piecePlace(piece) {
  const [w, d] = pieceSize(piece);
  const a = tileCentre(piece.at[0], piece.at[1]);
  return { x: a.x + ((w - 1) * HOME.tile) / 2, z: a.z + ((d - 1) * HOME.tile) / 2, yaw: -(piece.turn % 4) * (Math.PI / 2) };
}

// Tiles nothing may stand on: the path from gate to door, and any tile the pond reaches into.
export function fixedTiles() {
  const out = new Set();
  for (let i = 0; i < HOME.cols; i += 1) {
    for (let j = 0; j < HOME.rows; j += 1) {
      const c = tileCentre(i, j);
      if (onPath(i) || inPond(c.x, c.z, HOME.tile * 0.5)) out.add(tileKey(i, j));
    }
  }
  return out;
}

// Whether a layout keeps its promises: every piece on the plot, none on the path or the pond, none overlapping.
// Returns the problems ("<id>: off the plot" ...), [] for a good layout.
export function layoutProblems(pieces) {
  const fixed = fixedTiles();
  const taken = new Map();
  const out = [];
  for (const piece of pieces) {
    for (const [i, j] of pieceTiles(piece)) {
      const key = tileKey(i, j);
      if (!onPlot(i, j)) out.push(`${piece.id}: off the plot at ${key}`);
      else if (fixed.has(key)) out.push(`${piece.id}: on the ${onPath(i) ? "path" : "pond"} at ${key}`);
      else if (taken.has(key)) out.push(`${piece.id}: over ${taken.get(key)} at ${key}`);
      else taken.set(key, piece.id);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Walking: the citizen walks the garden tile to tile, round the pond and whatever stands in it.
// ---------------------------------------------------------------------------------------------------------------
// Tiles a citizen cannot walk on: the pond (to its edge stones) and every piece's footprint. A lamp or a watering
// can is stepped round like anything else.
export function blockedTiles(pieces) {
  const out = new Set();
  for (let i = 0; i < HOME.cols; i += 1) {
    for (let j = 0; j < HOME.rows; j += 1) {
      const c = tileCentre(i, j);
      if (inPond(c.x, c.z, 0.15)) out.add(tileKey(i, j));
    }
  }
  for (const piece of pieces) for (const [i, j] of pieceTiles(piece)) out.add(tileKey(i, j));
  return out;
}

// Where a tap in the garden takes the citizen: the free tile nearest the point, on the plot.
export function resolveHomeTap(point, blocked) {
  const t = tileAt(point.x, point.z);
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < HOME.cols; i += 1) {
    for (let j = 0; j < HOME.rows; j += 1) {
      if (blocked.has(tileKey(i, j))) continue;
      const d = (i - t.i) * (i - t.i) + (j - t.j) * (j - t.j);
      if (d < bestD) {
        bestD = d;
        best = { i, j };
      }
    }
  }
  return best ? tileCentre(best.i, best.j) : { ...HOME.door };
}

const STEPS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142],
  [1, -1, 1.4142],
  [-1, 1, 1.4142],
  [-1, -1, 1.4142],
];

// The way from one point in the garden to another, as points in metres (the first is the start), round the pond and
// the pieces: the shortest way over the tiles, then straightened wherever a straight line is clear. A diagonal
// step never cuts the corner of a blocked tile. Null when the goal cannot be reached.
export function homeRoute(from, to, blocked) {
  const start = tileAt(from.x, from.z);
  const goal = tileAt(to.x, to.z);
  if (!onPlot(goal.i, goal.j) || blocked.has(tileKey(goal.i, goal.j))) return null;
  const s = { i: Math.max(0, Math.min(HOME.cols - 1, start.i)), j: Math.max(0, Math.min(HOME.rows - 1, start.j)) };
  const free = (i, j) => onPlot(i, j) && !blocked.has(tileKey(i, j));
  const cost = new Map([[tileKey(s.i, s.j), 0]]);
  const came = new Map();
  const open = [{ i: s.i, j: s.j, f: 0 }];
  const h = (i, j) => Math.hypot(i - goal.i, j - goal.j);
  while (open.length) {
    let k = 0;
    for (let n = 1; n < open.length; n += 1) if (open[n].f < open[k].f) k = n;
    const cur = open.splice(k, 1)[0];
    const ck = tileKey(cur.i, cur.j);
    if (cur.i === goal.i && cur.j === goal.j) break;
    for (const [di, dj, w] of STEPS) {
      const ni = cur.i + di;
      const nj = cur.j + dj;
      if (!free(ni, nj)) continue;
      if (di && dj && (!free(cur.i + di, cur.j) || !free(cur.i, cur.j + dj))) continue;
      const nk = tileKey(ni, nj);
      const g = cost.get(ck) + w;
      if (g < (cost.get(nk) ?? Infinity)) {
        cost.set(nk, g);
        came.set(nk, ck);
        open.push({ i: ni, j: nj, f: g + h(ni, nj) });
      }
    }
  }
  const gk = tileKey(goal.i, goal.j);
  if (!cost.has(gk)) return null;
  const tiles = [];
  for (let k = gk; k; k = came.get(k)) tiles.unshift(k.split(",").map(Number));
  const points = [{ x: from.x, z: from.z }, ...tiles.slice(1).map(([i, j]) => tileCentre(i, j))];
  if (tiles.length === 1) points.push(tileCentre(goal.i, goal.j));
  points[points.length - 1] = { x: to.x, z: to.z };
  return straighten(points, blocked);
}

// Whether a straight walk between two points crosses only free tiles (checked every tenth of a tile, with a little
// shoulder room either side).
export function clearLine(a, b, blocked) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / (HOME.tile * 0.1)));
  const nx = length ? -(b.z - a.z) / length : 0;
  const nz = length ? (b.x - a.x) / length : 0;
  for (let n = 0; n <= steps; n += 1) {
    const t = n / steps;
    for (const side of [-0.18, 0, 0.18]) {
      const x = a.x + (b.x - a.x) * t + nx * side;
      const z = a.z + (b.z - a.z) * t + nz * side;
      const tile = tileAt(x, z);
      if (!onPlot(tile.i, tile.j) || blocked.has(tileKey(tile.i, tile.j))) return false;
    }
  }
  return true;
}
function straighten(points, blocked) {
  const out = [points[0]];
  let k = 0;
  while (k < points.length - 1) {
    let far = k + 1;
    for (let n = points.length - 1; n > k + 1; n -= 1) {
      if (clearLine(points[k], points[n], blocked)) {
        far = n;
        break;
      }
    }
    out.push(points[far]);
    k = far;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Light: the hour on the player's own clock sets the light, and the day's weather (src/weather/weather.js) clouds
// it. The only thing in the game lit by the hour (the town keeps one fair afternoon): the home is the player's own
// place, so it keeps their time.
// ---------------------------------------------------------------------------------------------------------------
export const PHASES = [
  // `from` the hour it starts. Sky top and horizon, the sun's colour, strength and height (0 down, 1 overhead) and
  // where it is (an angle round the garden: 0 behind the camera, positive to the east), the sky light, and whether
  // the lamps are lit.
  { id: "night", from: 0, top: "#1B2246", horizon: "#3A3F6E", sun: "#9FB4FF", sunStrength: 0.35, height: 0.75, bearing: -0.6, fill: 0.42, ground: "#24344A", lamps: true },
  { id: "dawn", from: 5, top: "#8FA8D8", horizon: "#FFC9A8", sun: "#FFC38A", sunStrength: 1.1, height: 0.22, bearing: 1.3, fill: 0.85, ground: "#B9C9A0", lamps: false },
  { id: "day", from: 8, top: null, horizon: null, sun: "#FFF4D6", sunStrength: 1.9, height: 0.82, bearing: 0.5, fill: 1.55, ground: null, lamps: false },
  { id: "golden", from: 17, top: "#86B7E3", horizon: "#FFD38A", sun: "#FFB45C", sunStrength: 1.7, height: 0.28, bearing: -1.2, fill: 1.2, ground: "#C9D98C", lamps: false },
  { id: "dusk", from: 19, top: "#3E3F78", horizon: "#F08A7A", sun: "#FF8F6B", sunStrength: 0.8, height: 0.1, bearing: -1.45, fill: 0.7, ground: "#5E6E7A", lamps: true },
  { id: "night", from: 21, top: "#1B2246", horizon: "#3A3F6E", sun: "#9FB4FF", sunStrength: 0.35, height: 0.75, bearing: -0.6, fill: 0.42, ground: "#24344A", lamps: true },
];

export function phaseOf(hour) {
  const h = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
  let out = PHASES[0];
  for (const phase of PHASES) if (h >= phase.from) out = phase;
  return out;
}

// The light for an hour and a day's weather look (or null for a fair day): sky colours, sun and fill, the fog, and
// whether the lamps and the cottage's windows are lit. By day the weather's own sky is used; at dawn, golden hour,
// dusk and night the hour's sky, dimmed by the weather's cloud.
export function lightFor(hour, look = null, { highContrast = false } = {}) {
  const phase = phaseOf(hour);
  const cloud = look ? Math.max(0.25, Math.min(1, look.sun)) : 1;
  const fill = look ? look.fill : 1;
  const day = phase.id === "day";
  if (highContrast) {
    return { phase: phase.id, top: "#f8fafc", horizon: "#ffffff", fog: "#ffffff", sun: "#ffffff", sunStrength: 1.9, sunHeight: 0.82, sunBearing: 0.5, fill: 1.9, lamps: phase.lamps, windows: phase.lamps };
  }
  return {
    phase: phase.id,
    top: day ? (look ? look.top : "#9ED3F5") : phase.top,
    horizon: day ? (look ? look.horizon : "#FFF4D6") : phase.horizon,
    fog: day ? (look ? look.fog : "#CFE6C8") : phase.horizon,
    sun: phase.sun,
    sunStrength: phase.sunStrength * (day ? cloud : 0.6 + 0.4 * cloud),
    sunHeight: phase.height,
    sunBearing: phase.bearing,
    fill: phase.fill * fill,
    ground: phase.ground,
    lamps: phase.lamps || (look ? look.sun < 0.4 && phase.id !== "day" : false),
    windows: phase.lamps,
  };
}

// Every Polyfork model the home asks for, for loading ahead and for the tests.
export function homeAssetIds(pieces = HOME_START) {
  const ids = new Set([HOME.cottage.asset, HOME.fence.run.asset, HOME.fence.gate.asset]);
  for (const item of HOME.outside) ids.add(item.asset);
  for (const placement of pieces) {
    const piece = resolvePiece(placement);
    if (!piece) continue;
    if (piece.asset) ids.add(piece.asset);
    for (const part of piece.parts || []) if (part.asset) ids.add(part.asset);
  }
  return [...ids];
}

// ---------------------------------------------------------------------------------------------------------------
// The player's arrangement (docs/home.md 4.2): where every piece stands, the ground's paint, the cottage's colours and
// trim, the fence. Kept in the save (`save.ministry.home`, src/lib/ministry-record.js), the latest arrangement winning.
//   { at, pieces: [{ id, piece, at: [i, j], turn }], ground: { "i,j": surface }, cottage: { colorway, gableTrim,
//     siding?, trim?, roof?, door? }, fence }
// ---------------------------------------------------------------------------------------------------------------
export const MAX_PIECES = 80;

// The ground's paint: drawn surfaces, no models (section 12). Grass is the lawn itself, so it is never stored.
export const GROUND = {
  grass: { name: "homeGround_grass", colour: "#A9DC8E" },
  clover: { name: "homeGround_clover", colour: "#86C979" },
  gravel: { name: "homeGround_gravel", colour: "#E3D6B8" },
  flagstone: { name: "homeGround_flagstone", colour: "#CFC8B8" },
  brick: { name: "homeGround_brick", colour: "#C98A6B" },
  dirt: { name: "homeGround_dirt", colour: "#B08A62" },
};

// The cottage: one of Polyfork's four schemes for it (its `colorway`), its trim's carpentry (`gableTrim`), then any of
// four parts repainted from the game's palette (its colour knobs). An unpainted part keeps its scheme's colour.
export const COTTAGE = {
  colorways: ["sand-cottage", "sage-cottage", "slate-white", "brick-red"],
  trims: ["plain", "scallop", "fretwork"],
  parts: ["siding", "trim", "roof", "door"],
  swatches: {
    siding: ["#F2E6CC", "#FFF8E7", "#CFE3D4", "#F6D3D9", "#D6E4F2", "#E9D7A8"],
    trim: ["#8A5A3C", "#FFFFFF", "#1E1B4B", "#087A56", "#CC2A5C", "#C68E5E"],
    roof: ["#4A4F63", "#CC2A5C", "#2A3F8F", "#087A56", "#8A5A3C", "#5A5680"],
    door: ["#1E1B4B", "#FFC533", "#F0527A", "#7CC4F0", "#087A56", "#FFF8E7"],
  },
};

// The fence round the garden. The gate bay is the same in every style.
export const FENCES = {
  picket: { asset: "picket-fence-run-9310c1", params: { colorway: "classic-white", piece: "straight" } },
  board: { asset: "board-privacy-fence-run-319bef", params: {} },
  hedge: { asset: "clipped-boundary-hedge-run-c9027b", params: {} },
};

export function defaultLayout() {
  return { at: 0, pieces: HOME_START.map((p) => ({ ...p, at: [...p.at] })), ground: {}, cottage: { colorway: "sand-cottage", gableTrim: "plain" }, fence: "picket" };
}

// The Polyfork knobs for the cottage as painted.
export function cottageParams(cottage = {}) {
  const out = { ...HOME.cottage.params, colorway: COTTAGE.colorways.includes(cottage.colorway) ? cottage.colorway : "sand-cottage", gableTrim: COTTAGE.trims.includes(cottage.gableTrim) ? cottage.gableTrim : "plain" };
  for (const part of COTTAGE.parts) if (cottage[part]) out[part] = cottage[part];
  return out;
}

// A furnishing bought at the Pro Shop's Home & Garden counter (phase 3, 2026-11-23) stands as its HOME_PIECES piece in
// the colourway, tint or finish it was sold in: its placement carries `look`, the shop piece's id. The tray keeps it
// apart from a plain one of the same piece, under its tray key "<piece>@<look>" (a plain piece's key is its name).
export const LOOK_ID = /^shop-home-[a-z0-9-]{1,60}$/;
export const trayKey = (placement) => (placement?.look ? `${placement.piece}@${placement.look}` : placement?.piece);
export function parseTrayKey(key) {
  const [piece, look, extra] = String(key ?? "").split("@");
  return extra === undefined && look !== undefined && LOOK_ID.test(look) ? { piece, look } : { piece: look === undefined ? piece : "" };
}

// How many of each piece stand in the garden, by tray key.
export function placedCounts(pieces) {
  const out = {};
  for (const placement of pieces) out[trayKey(placement)] = (out[trayKey(placement)] || 0) + 1;
  return out;
}

// The tray: every piece the player holds (`held` by tray key), with how many are spare (not in the garden), in
// HOME_PIECES order, each bought look after its plain piece.
export function trayOf(pieces, held = HOME_GIFT) {
  const placed = placedCounts(pieces);
  const order = Object.keys(HOME_PIECES);
  return Object.keys(held)
    .map((key) => ({ key, ...parseTrayKey(key) }))
    .filter((row) => HOME_PIECES[row.piece] && (held[row.key] || 0) > 0)
    .sort((a, b) => order.indexOf(a.piece) - order.indexOf(b.piece) || Boolean(a.look) - Boolean(b.look) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map((row) => ({ key: row.key, piece: row.piece, ...(row.look ? { look: row.look } : {}), tab: HOME_PIECES[row.piece].tab, held: held[row.key], spare: Math.max(0, held[row.key] - (placed[row.key] || 0)) }));
}

// Why a placement cannot stand where it is asked to, or null if it can: "off" the plot, on the "path" or the "pond",
// "over" another piece (`over` says which), or "full" (the garden has MAX_PIECES). `others` are the rest of the
// garden's placements (the one being moved left out).
export function placeProblem(placement, others) {
  const fixed = fixedTiles();
  const taken = new Map();
  for (const other of others) for (const [i, j] of pieceTiles(other)) taken.set(tileKey(i, j), other);
  for (const [i, j] of pieceTiles(placement)) {
    const key = tileKey(i, j);
    if (!onPlot(i, j)) return { reason: "off" };
    if (fixed.has(key)) return { reason: onPath(i) ? "path" : "pond" };
    if (taken.has(key)) return { reason: "over", over: taken.get(key).piece };
  }
  if (others.length >= MAX_PIECES) return { reason: "full" };
  return null;
}

// A new placement's id: the piece and the first number not in use.
export function nextPieceId(pieces, piece) {
  const used = new Set(pieces.map((p) => p.id));
  let n = 1;
  while (used.has(`${piece}-${n}`)) n += 1;
  return `${piece}-${n}`;
}

// A ground tile that can be painted: on the plot and off the path (the stone path is the garden's spine).
export const paintable = (i, j) => onPlot(i, j) && !onPath(i);

const HEX = /^#[0-9A-Fa-f]{6}$/;
const PIECE_ID = /^[a-z]{1,16}-\d{1,3}$/;

// An arrangement made safe to use, whatever was stored: known pieces only, each on the plot, off the path and the
// pond, none overlapping (the first kept), no more of a piece than the player holds and no more than MAX_PIECES; ground
// paint on paintable tiles in known surfaces; the cottage's knobs from its lists; a known fence. Null when there is no
// arrangement at all (the Ministry's layout stands). `held` null: no more than MAX_OF_A_PIECE of any one piece (the
// save cannot know what was bought; the tray does).
export const MAX_OF_A_PIECE = 40;
export function sanitizeLayout(raw, held = null) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const at = Number.isFinite(raw.at) && raw.at >= 0 ? Math.floor(raw.at) : 0;
  const pieces = [];
  const counts = {};
  const ids = new Set();
  for (const entry of Array.isArray(raw.pieces) ? raw.pieces.slice(0, MAX_PIECES * 2) : []) {
    if (!entry || typeof entry !== "object" || !HOME_PIECES[entry.piece]) continue;
    if (typeof entry.id !== "string" || !PIECE_ID.test(entry.id) || ids.has(entry.id)) continue;
    const [i, j] = Array.isArray(entry.at) ? entry.at : [];
    if (!Number.isInteger(i) || !Number.isInteger(j)) continue;
    const placement = { id: entry.id, piece: entry.piece, at: [i, j], turn: Number.isInteger(entry.turn) ? ((entry.turn % 4) + 4) % 4 : 0, ...(typeof entry.look === "string" && LOOK_ID.test(entry.look) ? { look: entry.look } : {}) };
    const key = trayKey(placement);
    if ((counts[key] || 0) >= (held ? held[key] || 0 : MAX_OF_A_PIECE)) continue;
    if (placeProblem(placement, pieces)) continue;
    pieces.push(placement);
    ids.add(placement.id);
    counts[key] = (counts[key] || 0) + 1;
  }
  const ground = {};
  if (raw.ground && typeof raw.ground === "object" && !Array.isArray(raw.ground)) {
    for (const [key, surface] of Object.entries(raw.ground)) {
      const [i, j] = key.split(",").map(Number);
      if (!Number.isInteger(i) || !Number.isInteger(j) || tileKey(i, j) !== key || !paintable(i, j)) continue;
      if (surface === "grass" || !GROUND[surface]) continue;
      ground[key] = surface;
    }
  }
  const was = raw.cottage && typeof raw.cottage === "object" ? raw.cottage : {};
  const cottage = { colorway: COTTAGE.colorways.includes(was.colorway) ? was.colorway : "sand-cottage", gableTrim: COTTAGE.trims.includes(was.gableTrim) ? was.gableTrim : "plain" };
  for (const part of COTTAGE.parts) if (typeof was[part] === "string" && HEX.test(was[part]) && COTTAGE.swatches[part].includes(was[part].toUpperCase())) cottage[part] = was[part].toUpperCase();
  const fence = FENCES[raw.fence] ? raw.fence : "picket";
  return { at, pieces, ground, cottage, fence };
}

// ---------------------------------------------------------------------------------------------------------------
// The patch (docs/home.md 7, rpg-design 12.3): every bed has three spots, one to a soil tile. A plant grows over a
// few real days and never wilts or dies: nothing is lost while the player is away. Once ripe it can stand for as long
// as the player likes (a pumpkin keeps getting bigger, which visitors notice), or be picked into the basket.
// Kept in the save as `save.ministry.garden` (src/lib/ministry-record.js).
//   { spots: { "<bed id>:<0..2>": { plant, day, picked? } }, sown: { plant: n }, basket: { plant: n } }
// Seeds are saved (owner, 2026-11-18): every plant picked gives its seed back, so a garden never runs out. The seeds a
// player holds are the Ministry's gift, the month's seed rounds and the provinces' oddities (src/rpg/seeds.js), plus
// one for each plant picked, less those sown. Nothing new is stored: the basket already counts every plant picked.
// ---------------------------------------------------------------------------------------------------------------
export const BED_SPOTS = 3;
// Ids are stored in saves and the Ledger's gift log: append only. `asset` the Polyfork model that grows in the bed;
// `crop`: the plant carries its vegetables (its `produce` model, placed on it by src/game/crop-dress.js), and grows
// as the plant's leafy stage once ripe, so the generic plant's gold flower head never shows (docs/design/produce-show.md).
// `stages` its growth knob's values (or null: the knob is a number from 0 to 1); `knob` that knob's name, when it is
// not `growth`; `params` the model's other knobs, fixed; `produce` the model shown in the seed picker and on the gift
// plinth, when what grows is a stand-in (a carrot grows as leaves); `days` to ripe; `grows` how big a ripe one gets by
// the time it is a month old (its `scale` knob), for the plants that keep growing. `fit.fixedScale`, a fixed size, keeps
// a plant's own growth (fit by height, a seedling would be stretched to full size). A new plant also needs its
// `plant_<id>` words in strings.js and a gift in src/rpg/gifts.js; one dealt in a seed round goes in src/rpg/seeds.js.
export const PLANTS = {
  tomato: { asset: "staked-tomato-crop-588b3d", stages: null, days: 3, fit: { fixedScale: 0.64 } },
  strawberry: { asset: "strawberry-crop-6bec33", stages: ["sown", "sprout", "leafy", "flowering", "ripe"], days: 3, fit: { maxWidth: 0.55 } },
  sunflower: { asset: "sunflower-80ce15", stages: null, days: 4, fit: { fixedScale: 0.95 } },
  turnip: { asset: "turnip-crop-a5b3b7", stages: ["sown", "sprout", "leafy", "bulbing", "ripe"], days: 2, fit: { maxWidth: 0.5 } },
  pumpkin: { asset: "pumpkin-crop-7de137", stages: ["sown", "sprout", "vine", "flowering", "ripe"], days: 5, fit: { fixedScale: 1 }, grows: 2.4 },
  corn: { asset: "corn-crop-b71f2f", stages: null, days: 4, fit: { fixedScale: 0.88 } },
  // Everyday plants for the seed rounds (2026-11-18). Root and leaf crops grow as Polyfork's bed crop.
  daisy: { asset: "common-daisy-6b2004", knob: "bloom", stages: ["bud", "open"], params: { colorway: "lawn" }, days: 2, fit: { fixedScale: 0.06 } },
  dandelion: { asset: "dandelion-ff19ee", knob: "stage", stages: ["bud", "bloom", "seed"], params: { colorway: "meadow" }, days: 3, fit: { fixedScale: 0.022 } },
  clover: { asset: "white-clover-plant-6ed185", knob: "flower", stages: ["none", "bud", "bloom"], params: { colorway: "meadow" }, days: 2, fit: { fixedScale: 0.04 } },
  carrot: { asset: "bed-crop-plant-1d5ab7", stages: ["sprout", "young", "leafy", "ripe"], crop: true, params: { species: "grain", colorway: "summer-green", tallness: 0.8, wear: "kept" }, produce: "carrot-1f7e61", days: 3, fit: { fixedScale: 0.65 } },
  broccoli: { asset: "bed-crop-plant-1d5ab7", stages: ["sprout", "young", "leafy", "ripe"], crop: true, params: { species: "leafy", colorway: "deep-leaf", tallness: 0.8, wear: "kept" }, produce: "broccoli-69c8b6", days: 4, fit: { fixedScale: 0.7 } },
  chilli: { asset: "bed-crop-plant-1d5ab7", stages: ["sprout", "young", "leafy", "ripe"], crop: true, params: { species: "vine", colorway: "summer-green", tallness: 0.8, wear: "kept" }, produce: "chili-pepper-3d7469", days: 4, fit: { fixedScale: 0.65 } },
  marrow: { asset: "bed-crop-plant-1d5ab7", stages: ["sprout", "young", "leafy", "ripe"], crop: true, params: { species: "vine", colorway: "spring-fresh", tallness: 0.8, wear: "kept" }, produce: "zucchini-6b2fbf", days: 4, fit: { fixedScale: 0.7 } },
  // The founding provinces' oddities, given at Freedom (docs/home.md 7; src/rpg/seeds.js). Never dealt.
  pinkcoral: { asset: "soft-coral-tree-450af0", knob: "scale", stages: null, params: { colorway: "flame-pink", health: 1 }, days: 3, fit: { fixedScale: 0.75 } },
  sugarcurrant: { asset: "berry-bush-ee4812", stages: ["stub", "young", "full"], params: { colorway: "redcurrant" }, days: 5, fit: { fixedScale: 0.95 } },
  millwheat: { asset: "wheat-crop-7e08e6", stages: ["sown", "sprout", "leafy", "ripe"], params: { colorway: "golden-harvest" }, days: 4, fit: { fixedScale: 1.1 } },
  moonbonnet: { asset: "glowing-bonnet-mushroom-13f518", knob: "stage", stages: ["young", "bell", "open"], params: { colorway: "moonlit", glow: "on" }, days: 3, fit: { fixedScale: 0.09 } },
  // The Home & Garden counter's plants (owner, 2026-11-23): bought as seeds, never in the Ministry's gift. Each grows
  // through its own model's stages; the colour comes from the packet (a spot's `colorway`), these `params` the default.
  wildflower: { asset: "wildflower-plant-cf4279", knob: "stage", stages: ["bud", "bloom", "seed"], params: { colorway: "daisy-white", wear: "kept" }, days: 2, fit: { fixedScale: 1.1 } },
  meadowflower: { asset: "wildflower-68d3a1", knob: "stage", stages: ["bud", "bloom", "seed"], params: { colorway: "meadow-gold" }, days: 2, fit: { fixedScale: 1.1 } },
  fescue: { asset: "meadow-grass-plant-7085e0", knob: "growth", stages: ["mown", "meadow", "seeding"], params: { colorway: "blue-fescue", season: "summer" }, days: 3, fit: { fixedScale: 0.035 } },
  gooseberry: { asset: "berry-bush-ee4812", knob: "growth", stages: ["stub", "young", "full"], params: { colorway: "golden-gooseberry", season: "summer" }, days: 5, fit: { fixedScale: 0.95 } },
  pricklypear: { asset: "prickly-pear-cactus-57e065", knob: "fruitCount", stages: [1, 2, 3, 4, 5], params: { colorway: "summer-fruit" }, days: 5, fit: { fixedScale: 0.4 } },
  eggplant: { asset: "bed-crop-plant-1d5ab7", stages: ["sprout", "young", "leafy", "ripe"], crop: true, params: { species: "vine", colorway: "deep-leaf", wear: "kept" }, produce: "eggplant-0a3892", days: 4, fit: { fixedScale: 0.7 } },
  // The second batch (owner, 2026-11-23), so the seed rack lasts through 2028. A knob with no stages grows from 0.12 to 1.
  azalea: { asset: "azalea-bush-7bb14d", knob: "size", stages: [0.7, 0.85, 1], params: { colorway: "satsuki-magenta", season: "spring" }, days: 5, fit: { fixedScale: 0.8 } },
  bougainvillea: { asset: "bougainvillea-cb4728", knob: "bloom", stages: null, params: { colorway: "magenta", spread: "young" }, days: 5, fit: { fixedScale: 0.32 } },
  butterflybush: { asset: "lineside-buddleia-36cd9a", knob: "bloom", stages: null, params: { colorway: "lineside-purple", height: 1.6, wear: 0 }, days: 4, fit: { fixedScale: 0.4 } },
  fern: { asset: "fern-plant-1559b8", knob: "fronds", stages: [5, 7, 9, 12], params: { colorway: "forest-green" }, days: 3, fit: { fixedScale: 0.9 } },
  wheat: { asset: "wheat-plant-7f29a1", knob: "growth", stages: ["shoots", "heading", "ripening", "ripe"], params: { colorway: "golden-bread" }, days: 4, fit: { fixedScale: 0.9 } },
  cattail: { asset: "cattail-reed-6abbb3", knob: "stage", stages: ["young", "mature", "seeding"], params: { colorway: "summer-green" }, days: 3, fit: { fixedScale: 0.75 } },
  sagebrush: { asset: "sagebrush-700b03", knob: "size", stages: null, params: { colorway: "silver-sage", weather: 0 }, days: 4, fit: { fixedScale: 0.85 } },
  // Odd Seeds (owner, 2026-11-23): things that should not grow, growing anyway. Sold only while their season's festival
  // is in town (`odd`), never as an everyday packet, picked and given like any crop. `rise`: no knob of its own to
  // grow by, so it comes up out of the soil, small to full size (plantRise).
  snowman: { asset: "snowman-18c02d", knob: "build", stages: ["one", "two", "three"], params: { colorway: "classic-red", arms: "raised" }, days: 4, odd: "frost", fit: { fixedScale: 0.55 } },
  present: { asset: "big-wrapped-present-57b639", knob: "height", stages: [0.6, 0.75, 0.9], params: { colorway: "fir-green-and-red", pattern: "plaid", snow: 0.3 }, days: 4, odd: "frost", fit: { fixedScale: 0.55 } },
  candycane: { asset: "candy-cane-eb113b", knob: "length", stages: [0.09, 0.13, 0.17, 0.2], params: { colorway: "peppermint" }, days: 4, odd: "frost", fit: { fixedScale: 4 } },
  gazingball: { asset: "giant-lawn-ornament-ball-a92ef6", rise: true, stages: null, params: { colorway: "christmas-red", snow: 0.3 }, days: 4, odd: "frost", fit: { fixedScale: 0.5 } },
  lollipop: { asset: "lollipop-6b90e0", knob: "head", stages: [0.8, 0.95, 1.05, 1.15], params: { colorway: "cherry-cream" }, days: 4, odd: "blossom", fit: { fixedScale: 4 } },
  toadstool: { asset: "mushroom-679e55", knob: "capHeight", stages: [0.032, 0.04, 0.05], params: { colorway: "amanita", stemHeight: 0.055 }, days: 4, odd: "blossom", fit: { fixedScale: 5 } },
  cupcakeplant: { asset: "cupcake-827a79", knob: "swirl", stages: [0.8, 1, 1.15, 1.3], params: { colorway: "classic" }, days: 4, odd: "blossom", fit: { fixedScale: 5 } },
  icecream: { asset: "ice-cream-cone-9d3d4b", knob: "scoopSize", stages: [0.04, 0.046, 0.052, 0.058], params: { colorway: "strawberry-cream" }, days: 4, odd: "summer", fit: { fixedScale: 3.5 } },
  rubberduck: { asset: "rubber-duck-e41831", rise: true, stages: null, params: { colorway: "classic-yellow" }, days: 4, odd: "summer", fit: { fixedScale: 5 } },
  beachball: { asset: "beach-ball-4b2a9b", knob: "firmness", stages: [0.45, 0.65, 0.85, 1], params: { colorway: "seaside-pastel", tide: 0, weather: 0.2 }, days: 4, odd: "summer", fit: { fixedScale: 1.6 } },
  crystal: { asset: "crystal-cluster-78f2d7", knob: "growth", stages: [0.55, 0.85, 1.15, 1.45], params: { colorway: "amethyst" }, days: 4, odd: "harvest", fit: { fixedScale: 1.5 } },
  geode: { asset: "mineral-geode-cluster-299927", knob: "opening", stages: [0, 0.35, 0.7, 1], params: { colorway: "rose-quartz", climate: "lush", lit: false }, days: 4, odd: "harvest", fit: { fixedScale: 0.7 } },
  puffball: { asset: "puffball-mushroom-3b1324", knob: "state", stages: ["young", "ripe"], params: { colorway: "gemmed" }, days: 4, odd: "harvest", fit: { fixedScale: 0.12 } },
  // The owner's own garden oddities (public/models/garden-oddities.mjs, 2026-11-23): two plants and the Tee Tree, an Odd
  // Seed at every festival (`odd: "all"`).
  tulip: { asset: "own-garden-oddities", knob: "stage", stages: ["sprout", "young", "leafy", "ripe"], params: { kind: "tulip", colorway: "classic" }, days: 3, fit: { fixedScale: 1.6 } },
  radish: { asset: "own-garden-oddities", knob: "stage", stages: ["sprout", "young", "leafy", "ripe"], params: { kind: "radish", colorway: "classic" }, days: 2, fit: { fixedScale: 2 } },
  teetree: { asset: "own-garden-oddities", knob: "stage", stages: ["sprout", "young", "leafy", "ripe"], params: { kind: "tee-tree", colorway: "classic" }, days: 4, odd: "all", fit: { fixedScale: 0.85 } },
  taro: { asset: "taro-plant-8c0493", knob: "size", stages: [0.5, 0.7, 0.9, 1], params: { colorway: "manavai", wear: 0 }, days: 4, fit: { fixedScale: 0.6 } },
  // Volume Two's cook-off (2026-11-23): Pink-Beak Atoll's pink pineapple, the Big Loop's landmark at garden size in its
  // own pink colourway, growing through its own body height. Sold on the Summer seed rack (HOME_FIXED.racks.summer).
  pinkpineapple: { asset: "pineapple-bb287a", knob: "bodyHeight", stages: [0.24, 0.29, 0.34, 0.4], params: { colorway: "cotton-candy" }, days: 4, fit: { fixedScale: 1.2 } },
};

// The plants that were in the patch before the Home & Garden counter's (2026-11-23), for anything dealt from the list
// that must keep dealing what it dealt (the favours' crop asks).
export const FIRST_PLANTS = Object.freeze(["tomato", "strawberry", "sunflower", "turnip", "pumpkin", "corn", "daisy", "dandelion", "clover", "carrot", "broccoli", "chilli", "marrow", "pinkcoral", "sugarcurrant", "millwheat", "moonbonnet"]);

// The tables above are looked up by names from saves and from tour links other players made: with no prototype, a
// name every object has ("constructor", "toString") is not a piece, a ground, a fence or a plant (review, 2026-11-13).
for (const table of [HOME_PIECES, GROUND, FENCES, PLANTS]) Object.setPrototypeOf(table, null);

// The seeds the Ministry hands over with the key.
export const SEED_GIFT = { tomato: 3, strawberry: 3, sunflower: 2, turnip: 3, pumpkin: 1, corn: 2 };
// Picked of a plant, all told. High enough never to be reached in play (milestone 4's review, M4-01: at 999 a basket
// stopped counting while the gifts given went on, and the player held none of it for good). Older copies cap at 999;
// a join takes the larger.
export const BASKET_MOST = 99999;

// Days a ripe plant keeps growing (a pumpkin's size, a crop's vegetables: src/game/crop-dress.js), then it stays.
export const GROW_DAYS = 7;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const daysApart = (from, to) => Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000));

// How far along a plant is on a day: { age (days), growth (0 to 1), ripe, stage (the knob's value), scale }.
export function growthOf(spot, today) {
  const plant = PLANTS[spot.plant];
  const age = daysApart(spot.day, today);
  const growth = Math.min(1, age / plant.days);
  const ripe = growth >= 1;
  const stage = plant.stages ? plant.stages[Math.min(plant.stages.length - 1, Math.floor(growth * (plant.stages.length - 1)))] : Math.max(0.12, growth);
  // Past ripe, a plant that keeps growing does, for a week (owner, 2026-11-24: a month was too long to see it).
  const scale = plant.grows && ripe ? 1 + (plant.grows - 1) * Math.min(1, (age - plant.days) / GROW_DAYS) : 1;
  return { age, growth, ripe, stage, scale };
}

// The Polyfork knobs for a plant on a day.
export function plantParams(spot, today) {
  const plant = PLANTS[spot.plant];
  const { stage, scale } = growthOf(spot, today);
  // The first six are Polyfork's crops, which also take `harvested`; the rest have knobs of their own.
  // A plant that carries its own vegetables keeps its leafy look once ripe: the vegetables are what ripen.
  const grown = plant.crop && stage === "ripe" ? "leafy" : stage;
  const knobs = plant.rise ? { ...plant.params } : plant.knob || plant.params ? { ...plant.params, [plant.knob || "growth"]: grown } : { growth: grown, harvested: false };
  // A bought packet grows in its own colourway (format 10's `colorway` on the spot).
  return { ...knobs, ...(spot.colorway ? { colorway: spot.colorway } : {}), ...(scale > 1 ? { scale: Math.round(scale * 100) / 100 } : {}) };
}

// How far a plant that rises (`rise`) has come up out of the soil, 0.3 to 1, or undefined for any other.
export function plantRise(spot, today) {
  if (!PLANTS[spot.plant]?.rise) return undefined;
  return Math.round((0.3 + 0.7 * growthOf(spot, today).growth) * 100) / 100;
}

// The model to show for a plant in a list or on a plinth: what it grows into.
export function produceOf(plant) {
  return PLANTS[plant]?.produce || PLANTS[plant]?.asset || null;
}

export function emptyGarden() {
  return { spots: {}, sown: {}, basket: {} };
}

// Seeds the player has left: what they hold, and one saved from every plant picked, less what they have sown.
// An Odd Seed picked gives no seed back (review of #316, 2026-11-23): it stays rare, sold only to the festival's
// champions while the festival is on (owner, decisions 17 and 20); the picked one still goes to the basket, to give.
export function seedsLeft(garden, held = SEED_GIFT) {
  const out = {};
  for (const plant of Object.keys(PLANTS)) {
    const saved = PLANTS[plant].odd ? 0 : garden?.basket?.[plant] || 0;
    out[plant] = Math.max(0, (held[plant] || 0) + saved - (garden?.sown?.[plant] || 0));
  }
  return out;
}

// What stands in a bed's three spots: [{ spot, plant, day } | null].
export function bedSpots(garden, bedId) {
  return Array.from({ length: BED_SPOTS }, (_, n) => {
    const entry = garden?.spots?.[`${bedId}:${n}`];
    return entry && !entry.picked ? { spot: n, ...entry } : null;
  });
}

// Sow a seed in an empty spot. Returns the next garden, or the same one when it cannot be done.
export function sow(garden, bedId, n, plant, today, held = SEED_GIFT) {
  if (!PLANTS[plant] || !DAY_KEY.test(today) || n < 0 || n >= BED_SPOTS) return garden;
  if (bedSpots(garden, bedId)[n] || seedsLeft(garden, held)[plant] <= 0) return garden;
  return { ...garden, spots: { ...garden.spots, [`${bedId}:${n}`]: { plant, day: today } }, sown: { ...garden.sown, [plant]: (garden.sown[plant] || 0) + 1 } };
}

// Sow a seed packet bought at the Home & Garden counter (phase 3): one of `copies[id]` (bought on every device, by shop
// piece id) less those sown (`garden.packets`). `sowing` is what comes up, worked out from the packet (src/rpg/home-shop.js):
// { plant, colorway?, surface?, surprise? }. Picked, it gives a plain seed back to the basket like any plant.
// How many of a bought packet have been sown: the garden's count, or the spots that grew one (a spot keeps its packet's
// id), whichever is more, so two devices sowing the same packet offline both count once joined (review of #316).
export function packetSown(garden, id) {
  let spots = 0;
  for (const entry of Object.values(garden?.spots || {})) if (entry?.packet === id) spots += 1;
  return Math.max(garden?.packets?.[id] || 0, spots);
}

export function sowPacket(garden, bedId, n, id, sowing, today, copies = {}) {
  if (!PACKET.test(String(id)) || !PLANTS[sowing?.plant] || !DAY_KEY.test(today) || n < 0 || n >= BED_SPOTS) return garden;
  const sown = packetSown(garden, id);
  if (bedSpots(garden, bedId)[n] || (copies[id] || 0) - sown <= 0) return garden;
  const spot = {
    plant: sowing.plant,
    day: today,
    ...(COLORWAY.test(sowing.colorway) ? { colorway: sowing.colorway } : {}),
    ...(SOLD_SURFACES.includes(sowing.surface) ? { surface: sowing.surface } : {}),
    ...(sowing.surprise === true ? { surprise: true } : {}),
    packet: id,
  };
  return { ...garden, spots: { ...garden.spots, [`${bedId}:${n}`]: spot }, packets: { ...(garden.packets || {}), [id]: sown + 1 } };
}

// Sow the champion's seed (src/economy/odd-seeds.js, championSeed): collected straight into an empty spot, once a
// festival (`key`, "<season>-<year>"), one of that season's Odd Seeds. It grows in the band its festival was won with,
// read from world progress when drawn (spotSurface), never stored.
export function sowChampion(garden, bedId, n, key, plant, today) {
  const odd = PLANTS[plant]?.odd;
  if (!CHAMPION.test(String(key)) || !odd || (odd !== "all" && odd !== key.split("-")[0]) || !DAY_KEY.test(today) || n < 0 || n >= BED_SPOTS) return garden;
  if (garden?.champions?.[key] || bedSpots(garden, bedId)[n]) return garden;
  return { ...garden, spots: { ...garden.spots, [`${bedId}:${n}`]: { plant, day: today, champion: key } }, champions: { ...(garden.champions || {}), [key]: { plant, day: today } } };
}

// Pick a ripe plant into the basket; the spot is free again.
export function pick(garden, bedId, n, today) {
  const key = `${bedId}:${n}`;
  const entry = garden?.spots?.[key];
  if (!entry || entry.picked || !growthOf(entry, today).ripe) return garden;
  return { ...garden, spots: { ...garden.spots, [key]: { ...entry, picked: today } }, basket: { ...garden.basket, [entry.plant]: Math.min(BASKET_MOST, (garden.basket[entry.plant] || 0) + 1) } };
}

const SPOT_KEY = /^[a-z]{1,16}-\d{1,3}:[0-2]$/;
const COLORWAY = /^[a-z][a-z0-9-]{1,39}$/;
const PACKET = /^shop-[a-z0-9-]{1,60}$/;
// Format 10 (2026-11-23): a sold finish on a sown packet (never a band: a champion's band is read from the festival won,
// `champion`), and the festival a champion's seed came from, "<season>-<year>".
const SOLD_SURFACES = ["glitter", "glazed", "velvet", "frosted", "glow"];
const CHAMPION = /^(frost|blossom|summer|harvest)-\d{4}$/;
function championsKept(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, entry] of Object.entries(raw).slice(0, 200)) {
    const odd = PLANTS[entry?.plant]?.odd;
    if (!CHAMPION.test(key) || !odd || (odd !== "all" && odd !== key.split("-")[0]) || !DAY_KEY.test(entry.day)) continue;
    out[key] = { plant: entry.plant, day: entry.day };
  }
  return out;
}
// Format 10: packets bought at the Home & Garden counter and sown, by shop piece id (the gift's and the basket's seeds
// stay counted by plant in `sown`), so what a player holds is bought less sown, packet by packet. Left out when there
// are none, so a garden that never sowed one reads as it did before.
const packetCounts = (raw) => {
  const out = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw))
    for (const key of Object.keys(raw).filter((k) => PACKET.test(k)).sort().slice(0, 1000)) if (Number.isInteger(raw[key]) && raw[key] > 0) out[key] = Math.min(BASKET_MOST, raw[key]);
  return out;
};
const counts = (raw) => {
  const out = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) for (const plant of Object.keys(PLANTS)) if (Number.isInteger(raw[plant]) && raw[plant] > 0) out[plant] = Math.min(BASKET_MOST, raw[plant]);
  return out;
};

// The patch made safe: known plants on well-formed spots with real days; counts whole and capped.
export function sanitizeGarden(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const spots = {};
  if (raw.spots && typeof raw.spots === "object" && !Array.isArray(raw.spots)) {
    for (const [key, entry] of Object.entries(raw.spots).slice(0, 400)) {
      if (!SPOT_KEY.test(key) || !entry || !PLANTS[entry.plant] || !DAY_KEY.test(entry.day)) continue;
      spots[key] = {
        plant: entry.plant,
        day: entry.day,
        ...(DAY_KEY.test(entry.picked) && entry.picked >= entry.day ? { picked: entry.picked } : {}),
        // Format 10: a bought variety's colour, and a Ministry Surprise's mark (shown as a question until it sprouts).
        // Kept by shape, so a build that does not know a newer colourway still keeps it.
        ...(COLORWAY.test(entry.colorway) ? { colorway: entry.colorway } : {}),
        ...(entry.surprise === true ? { surprise: true } : {}),
        ...(SOLD_SURFACES.includes(entry.surface) ? { surface: entry.surface } : {}),
        ...(CHAMPION.test(entry.champion) ? { champion: entry.champion } : {}),
        ...(PACKET.test(entry.packet) ? { packet: entry.packet } : {}),
        // Format 13 (the Produce Show, phase 2): the tonics a vegetable plant was tended with (at most two, kept by
        // shape), and whether its ripening is in the Almanac yet.
        ...treatOf(entry.treat),
        ...(entry.logged === true ? { logged: true } : {}),
        // Format 15 (phase 4b): a companion's accessory lent to it, by its held id ("" once taken off), and when.
        ...dressOf(entry.dress),
      };
    }
  }
  const packets = packetCounts(raw.packets);
  const champions = championsKept(raw.champions);
  const treated = tonicCounts(raw.treated);
  const almanac = almanacKept(raw.almanac);
  return {
    spots,
    sown: counts(raw.sown),
    basket: counts(raw.basket),
    ...(Object.keys(packets).length ? { packets } : {}),
    ...(Object.keys(champions).length ? { champions } : {}),
    ...(Object.keys(treated).length ? { treated } : {}),
    ...(Object.keys(almanac).length ? { almanac } : {}),
  };
}

const DRESS_ID = /^([a-z]{2,12}(:[a-z0-9-]{1,60})?)?$/;
function dressOf(raw) {
  if (!raw || typeof raw !== "object" || !DRESS_ID.test(raw.id) || !Number.isFinite(raw.at) || raw.at < 0) return {};
  return { dress: { id: raw.id, at: Math.round(raw.at) } };
}
// A spot with an accessory lent to it (or taken off, `id` null), at `now`.
export function dressSpot(garden, key, id, now = Date.now()) {
  const entry = garden?.spots?.[key];
  if (!entry || !DRESS_ID.test(id || "") || (entry.dress?.id || "") === (id || "")) return garden;
  return { ...garden, spots: { ...garden.spots, [key]: { ...entry, dress: { id: id || "", at: now } } } };
}

// Format 13: a spot's tonics, the garden's tonics used (by id), and the Almanac: each vegetable grown, plain or by its
// tonics ("<plant>|<tonic>+<tonic>", the tonics sorted), with the day it was first grown and how many times.
function treatOf(raw) {
  if (!Array.isArray(raw)) return {};
  const treat = [...new Set(raw.filter((id) => TONIC_ID.test(id)))].slice(0, MOST_TONICS);
  return treat.length ? { treat } : {};
}
const tonicCounts = (raw) => {
  const out = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw))
    for (const key of Object.keys(raw).filter((k) => TONIC_ID.test(k)).sort().slice(0, 200)) if (Number.isInteger(raw[key]) && raw[key] > 0) out[key] = Math.min(BASKET_MOST, raw[key]);
  return out;
};
export const ALMANAC_KEY = /^[a-z]{2,16}\|([a-z]{2,16}(\+[a-z]{2,16})?)?$/;
function almanacKept(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const key of Object.keys(raw).sort().slice(0, 1000)) {
    const entry = raw[key];
    if (!ALMANAC_KEY.test(key) || !DAY_KEY.test(entry?.first) || !Number.isInteger(entry?.n) || entry.n < 1) continue;
    out[key] = { first: entry.first, n: Math.min(BASKET_MOST, entry.n) };
  }
  return out;
}

// Two copies of the patch: each spot the later of the two (a picking after the sowing it ends, a later sowing after
// that), and each count the larger (never added: the same sowing seen on two devices is one).
export function mergeGarden(a, b) {
  if (!a || !b) return a || b;
  const last = (entry) => entry.picked || entry.day;
  // The same sowing seen on two devices: the one tended with more tonics, then the one already in the Almanac (a tonic
  // and a logging only ever add), then either, the same way round on both.
  const more = (x, y) => (x.treat?.length || 0) - (y.treat?.length || 0) || (x.logged ? 1 : 0) - (y.logged ? 1 : 0);
  const keep = (x, y) => {
    if (last(x) !== last(y)) return last(y) > last(x) ? y : x;
    const m = x.day === y.day ? more(y, x) || (y.dress?.at || 0) - (x.dress?.at || 0) : 0;
    if (m) return m > 0 ? y : x;
    return JSON.stringify(y) > JSON.stringify(x) ? y : x;
  };
  const spots = { ...a.spots };
  for (const [key, entry] of Object.entries(b.spots)) spots[key] = spots[key] ? keep(spots[key], entry) : entry;
  const most = (x, y) => {
    const out = { ...x };
    for (const [plant, n] of Object.entries(y)) out[plant] = Math.max(out[plant] || 0, n);
    return out;
  };
  const packets = most(a.packets || {}, b.packets || {});
  // A champion's seed collected on either device is collected: the earlier collecting kept, the same on both.
  const champions = { ...(b.champions || {}) };
  for (const [key, entry] of Object.entries(a.champions || {})) {
    const other = champions[key];
    if (!other || entry.day < other.day || (entry.day === other.day && entry.plant < other.plant)) champions[key] = entry;
  }
  const treated = most(a.treated || {}, b.treated || {});
  // The Almanac: each entry the earlier first day and the larger count (never added: one ripening seen twice is one).
  const almanac = { ...(a.almanac || {}) };
  for (const [key, entry] of Object.entries(b.almanac || {})) {
    const was = almanac[key];
    almanac[key] = was ? { first: entry.first < was.first ? entry.first : was.first, n: Math.max(entry.n, was.n) } : entry;
  }
  return {
    spots,
    sown: most(a.sown, b.sown),
    basket: most(a.basket, b.basket),
    ...(Object.keys(packets).length ? { packets } : {}),
    ...(Object.keys(champions).length ? { champions } : {}),
    ...(Object.keys(treated).length ? { treated } : {}),
    ...(Object.keys(almanac).length ? { almanac } : {}),
  };
}

// Where a citizen sits on a placed seat, and the way they face (radians), or null for a piece that is not a seat.
export function seatOf(placement) {
  const piece = resolvePiece(placement);
  if (!piece?.seat) return null;
  const at = piecePlace(placement);
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  const { x, z, ry } = piece.seat;
  return { x: at.x + x * c + z * s, z: at.z - x * s + z * c, facing: at.yaw + (ry * Math.PI) / 180 };
}
