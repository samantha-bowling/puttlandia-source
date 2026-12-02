# Drawn items vs 3D models: an audit (2026-11-20)

The owner finds hand-drawn props beside Polyfork's models disconnected. This audit lists every place that still draws an object by hand, whether in a 3D scene (primitives) or on a screen (SVG or a PNG), and what to do about each. It was done on the `props-wiring` branch, after the swaps listed in section 1.

## 1. Swapped for a model on this branch

Each keeps its primitive understudy until the model arrives, and if it cannot load.

| What | Where | Now |
| --- | --- | --- |
| Bonnet mascots (7) | `src/game/car-finish.js` | `own-bonnet-mascot`, in the shop item's two colours, at the primitive's height |
| Mud flaps, spotlamps | `src/game/car-finish.js` | `own-car-accessories` (`mud-flap`, `spotlamp`) |
| Roof rack, bonnet scoop (the RPG car parts on the map) | `src/game/overworld/car.js` | `own-car-accessories` (`roof-rack`, `bonnet-scoop`) |
| Sweet jar keepsake (`asset: null`) | `src/game/home-layout.js` | `own-sweet-jar` |
| Teacups on the companion shelf | `src/game/home-companions.js` | `own-teacup` (the companion's seat moved down to its floor) |
| Companion wear: bandana, bow, bell, straw hat, feathered hat | `src/game/home-companions.js` | `own-companion-wear` (the straw hat is the `straw-boater` kind, added 2026-11-21) |
| Companion's travelling crate | `src/game/home-companions.js` | Polyfork's `wooden-crate-b9c96a` (its lid a slide) |
| Fishing float | `src/rpg/ui/Fishing.jsx` | `own-fishing-float` |
| Sponge and meringue (standing in on the layer cake and cupcake) | `src/rpg/customs/judging.js` | `own-bakes` |
| Census gnomes (one Polyfork gnome in four coats) | `src/rpg/pastimes/gnomes.js` | `own-gnome`, each in its own pose |
| Pink-Beak Atoll's giant flamingo float | `src/game/folly-models.js` (district and map) | Polyfork's `flamingo-pool-float-be0902` |
| Companion wear: the Freedom scarf, the rival's rosette (2026-11-22, `open-items`) | `src/game/home-companions.js` | `own-companion-wear` (`scarf`, in the province's colours); `own-prize-rosette` (`pinned`, made small, on the band) |
| The Rosette Board's rosettes (2026-11-22) | `src/game/keepsake-dress.js` | `own-prize-rosette` in British show colours (`src/lib/rosette.js`); the code-built rosette is its understudy |
| The map car's suitcases (the full rack's, a passenger's; 2026-11-22) | `src/game/overworld/car.js` | Polyfork's `suitcase-6c392f`, laid flat (`steel-navy`, `tan-walnut`) |
| The covered bridge at some river crossings on the map (2026-11-23, the owner's own model) | `src/game/overworld/roadside.js` (dealt by `src/game/overworld-ground.js`) | `own-covered-bridge` in the plain bridge's slot, colourway dealt by the crossing; the plain bridge (`road-overbridge-414614`) everywhere else |

**New:** the golf cart, "The Back Nine". It is earned by finishing every hole in the four founding provinces, or by Grade 10 in the Ministry layer.

**Checked by the owner on 2026-11-21** from before-and-after renders:
- The smaller mascots are fine.
- Polyfork's crate is fine for now (the old one had air holes).
- **Companion wear: done in its own pass (2026-11-21, `pet-accessories`).** The bandana, bow and bell collar used to hang from each rig's `Neck` joint, so they sat at the back or side of the neck with their fronts facing away. Now `neckFitFor` in `src/game/companion-rig.js` slices each model's neck from its skin and puts the collar round the neck itself: centred on it, sized to it, tipped halfway back to level, front to the animal's front. `OWN_NECKS` tunes the kinds with hardly a neck (village hen, rat, owl, pteranodon, lamb); the sea turtle, elephant and both snails keep the joint placement. The owner's second look (2026-11-21): the cat's collar sank into its ruff and the pig's hung under its snout like a chin strap, so both `wrap` (a second slice in the collar's own plane, taking the chest's and nape's skin too, never the ears, horns, wings, legs or tail); the pig's also stands upright behind its ears (`pitch`), since its head meets its body with no neck between. A third look (2026-11-22): the goat's collars went round its jaw and beard, so its collar sits lower (`at` 0.2), wrapped, leaving out the skin its `Jaw` joint moves (`without`, the beard). Hats sit on the crown, sized to the head (`headFitFor`); the horned and antlered kinds and the pteranodon keep the old placement (`OWN_HEADS`).
- **Two hats.** The owner kept both: the straw hat (`hat`, now the `straw-boater` model) and the feathered hat (`feathered`, the `little-hat` model). Both are head-slot, never on a duck or a hen.

## 2. Still drawn in 3D, and why

| What | Where | Recommendation |
| --- | --- | --- |
| Course hazards (spinner, rover, wind, geyser, magnet, conveyor, current, timed walls) and the hole's flag | `src/game/hole/devices.js`, `hole/course.js` | **The hole session** (`docs/models/hazards-holes-handoff.md`): `models/hazards/` and `own-golf-pin` |
| The map car's parcels | `src/game/overworld/car.js` | Keep: parcels are boxes (the suitcases are Polyfork's since 2026-11-22) |
| Whitewall rings and the chrome strip | `src/game/car-finish.js` | Keep: they are paint on the car, not objects |
| The province builder's pieces (cottage, lamp, planter, mailbox, bench) | `src/game/primitive-kinds.js`, `src/lib/province-builder/` | Keep for now: the builder is a design-time tool (`src/components/game/builder/`) and no province made with it ships, so the game never draws these (checked 2026-11-22). When one ships, map them to Polyfork's lamp posts, planters, mailboxes and benches, as the founding districts' props do (`src/game/district/models.js`, `asset` per prop) |
| Map miniatures of districts not drawn on the map | `src/game/overworld/preview.js`, `seaside-follies.js` | Keep: a deliberate toy-like miniature |
| Understudies everywhere (`stand-ins.js`, `district/stand-ins.js`, ...) | | Keep: the fallback when a model cannot load (AGENTS.md) |
| The satchel's strap, the companion shelf's board and brackets | `src/game/wear.js`, `home-companions.js` | Keep: simple supports, not props |
| Party confetti, weather, glints, tells | `party.js`, `weather-fx.js`, `hole/devices.js` | Keep: effects, not objects |

## 3. Screens that drew an object flat: now pictures of the models (2026-11-22, `open-items`)

`npm run model:pictures` (`scripts/model-pictures.mjs`, the same shape as `fish:pictures`) renders each from the model the world draws, so the screen and the garden show the same thing. Run it again after changing a model or a look.

| Screen | Was | Now |
| --- | --- | --- |
| The gnome census card (`src/rpg/ui/Gnomes.jsx`, `GnomeSketch`) | One pencil sketch for all 24 gnomes, only the hat's lean changing | `public/gnomes/<id>.webp`: each gnome in its own pose and coat (`src/rpg/pastimes/gnome-cast.js`), pasted on the card like a snapshot |
| The rosettes: Judging, the register, the census strip (`Rosette.jsx`) and the car show (`ShowRosette.jsx`) | SVG rosettes; the show's PNGs of the code-built rosette, with the words painted on | `public/rosettes/<place>.png`: the owner's rosette in British show colours (`src/lib/rosette.js`), its middle plain, the words written on it by the screen (`judgPlace_*`, `showMark_*`), so they translate |
| The keepsake tray and a tour's card (`src/rpg/ui/keepsake-art.jsx`, removed) | Flat SVGs of the sweet jar, the sail scrap, the moon milk and the curio cabinet | `public/keepsakes/<piece>.png` (`thumb` in `src/game/home-layout.js`, `pieceThumb`): the sweet jar, the survey flag and the bottle as the garden has them; the cabinet's own picture |

**British show colours, from the game's palette (the owner, 2026-11-22, option b).** The owner's rosette comes in British colourways; the game had coloured a first gold, a second sky, a third mint, a commended lilac and Best in Show pink. Now, everywhere a rosette shows (`rosetteLook`, `src/lib/rosette.js`), each in a colour of `src/design/tokens.js` rather than the model's own hex: First airmail blue (`pen`) on ink pleats; Second red (`popDeep`) on `bookCloth`; Third `gold` on `goldLip`, its middle paper; Highly Commended `turf` on `turfDark`; Best in Show `gold` on ink with a `gilt` middle, so it is never taken for a Third. The model's own Best in Show was nearly the same yellow as its Third, which is why it is ringed in ink here. The place is always written on the middle as well. Every screen that shows one is light (paper, the judging tray, the show bill); on ink, First's and Best's ink pleats would melt into the background.

**Keep flat (by design, the paper look in `docs/paper-look.md`):**

- the Ministry's stationery: permits and their icons, crests, seals, the patent, papers' ribbon picture, the certificate;
- the honours board's frames and laurels;
- the parcel's twine and bow on the car parts card, the clipboard clip, the drawing pins on favours;
- the Workshop's blueprint;
- the Views' pencil-sketch landscape (a placeholder until each view has its own picture).

These are drawings on paper in the game's fiction, not objects standing in the world.

## 2026-11-22: the motor pool's cars

The Garage's cars (the motor pool, and the Garage's card in town on a phone) were flat drawings from each car's stand-in. They are now pictures rendered from the real models in their factory colours, `public/cars/<id>.webp`, made by `npm run model:pictures -- cars` (Polyfork's modules are only read for the render, never kept). A car with a paint on it is drawn live (`LiveCar`), since no picture has its coat; the flat drawing stays as the stand-in if a picture cannot be had. A new car needs its picture: `tests/car-pictures.test.js` checks.

## 2026-12-01: drawn 2D art made real (the drawn-art review)

The owner's review of everything the code still drew in 2D (planning doc drawn-art-review-2026-12-01.md) kept the
Ministry's ink stamps, the passport and championship stamps, the crests and the championship balls as they are, and
asked for three changes:

| What | Was | Now |
| --- | --- | --- |
| The Garage's decals: the flamingo, the duck pond, windmill sails and the seven, and the heart, crown, stars and polka-dot motifs | Canvas drawings in `src/lib/decal-art.js` | Vector art, approved from the "Garage decals: draft redesigns" board (`src/lib/decal-designs.js`, `paintArt`), painted onto the same canvas, so the transfer sheet and the car still match. The daisies, bandstand, marshal, flames, stripes, checkers and the other motifs are drawn as before |
| The rubber stamp that comes down in the visa page's stamping moment (`StampTool`, `src/rpg/ui/Moments.jsx`) | Three CSS blocks | The owner's own rubber stamp (`ministry-props`, `rubber-stamp`), pictured side on: `public/ministry/rubber-stamp.png`, made by `npm run model:pictures -- stamp`. The blocks stand in if the picture cannot load |
| The Provincial Almanack's plate (`src/rpg/ui/Almanac.jsx`) | An SVG woodcut: four founding landmarks that no longer matched the world's, and bare hills for every other province | The province's own district, filmed in fair summer weather and drawn over as an engraving, with its landmark's Census sketch in front: `public/almanac/<place>.webp` (`plateOf` in `src/rpg/census.js`), made by `npm run almanac:plates` (`scripts/almanac-plates.mjs`, which films with the trailer's rig). The woodcut stands in if a picture cannot load |

**A new province** needs its plate as it needs its sketch: `npm run model:pictures -- sketches`, then
`npm run almanac:plates -- <place>`. `tests/almanac-plates.test.js` and `tests/census-sketches.test.js` fail until both
are there. A province that arrives later is filmed from its own month (its line's `releases`), and each season's fair in its
season (`startOf` in the script); everything else on a fair day in July 2027, so trees are green and nothing is seasonal.

## 2026-12-01: the owner's unused models given places

The model check (Sam's local Models folder against the repo) found four of the owner's model kinds with no place in the
game. The owner chose these places from a mock-up board:

| What | Where | How |
| --- | --- | --- |
| `ministry-props` `sash` (on its stand) | Volume Two's sash keepsake, now a garden piece as well as worn | `HOME_PIECES.sashstand`; tray picture `public/keepsakes/sashstand.png` |
| `ministry-props` `ink-pad` | The visa page's last empty place while a stamp lands, its lid opening as the stamp comes in (never on a stamp; not shown without motion or with the page full) | `InkPad` in `src/rpg/ui/Moments.jsx`; `public/ministry/ink-pad.png`, a strip of eight frames from the model's `pad-lid` hinge |
| `ministry-props` `old-boot` | The fishing card when a boot is reeled in | `JUNK_PICTURE` in `src/rpg/ui/Fishing.jsx`; `public/fishing/boot.png` |
| `fete-kit` `judging-table` | The car show's table on Puttington Green, and the Produce Show's two tables in the schoolhouse yard, in place of the picnic tables | `src/rpg/ui/Show.jsx`, `src/rpg/ui/Produce.jsx` |

The pictures are made by `npm run model:pictures -- props`. The sash stand was added under SAVE_FORMAT 17 by the owner's ruling (no new number): an older build drops a placed stand, which waits in the tray. The fete kit's `marquee` was left off the car show: from the
game's camera above it hid the judges. It stands instead on the Summer Fete's Fete Lawn (`src/game/districts/summer-fete.js`),
between the striped tents, open-sided, with only its centre pole solid; mocked at Fondant Hills too, but that was too
crowded. The fair's Almanack plate was filmed again with it. The golf pin was not chosen; holes keep the corner flag.
