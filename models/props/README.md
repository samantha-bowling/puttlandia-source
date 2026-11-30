# Props and pieces, batch 1

The owner's own models (made in Antigravity from `docs/models/brief-props.md`, 2026-11-20). They are **not Polyfork's**, so keeping them in this repo is fine; AGENTS.md's "never copied" rule is about Polyfork's assets.

## What is here

- `<slug>.mjs`: one ES module per card.
  - It exports `createAsset(opts)` (also the default export), `rig` and `params`.
  - Its only imports are `three` and `three/addons/utils/BufferGeometryUtils.js`.
  - Where a card has kinds, forms or poses, one module builds them all.
- `<slug>.png`: a hero render, with every kind in a row.
- `preview.html`: every model on a turntable. To open it, run `node serve.mjs` in this folder, then go to http://127.0.0.1:4173.

## Scale

Real-world metres, with **one exception: `golf-pin` is in course units** (the ball 0.56 across, the cup 1.16), like the hazards in `models/hazards/`.

## The models

| Slug | For | Variants |
| --- | --- | --- |
| `bonnet-mascot` | Garage trims on every car | `kind`: duck, flamingo, star, rocket, windmill (`sails` spin), cow, cupcake; colours `a`, `b`, `base` |
| `sweet-jar` | The garden keepsake with no model (`sprinklejar`, `asset: null` in `home-layout.js`) | `lid` hinge, `fill` knob, a `glass` material, `label-face` |
| `teacup` | The companion shelf by the cottage door | `seat` anchor inside the cup |
| `fishing-float` | Fishing | `waterline` anchor |
| `prize-rosette` | The car show and vegetable show | `form`: stake, pinned, board (`count`, `slot-*`, `centre-face-*`) |
| `golf-pin` | The pin on every hole (course units) | `pole` lean, `flag` turn; `flag-face`, `flag-face-back`; `cup` anchor |
| `golf-cart` | A car to unlock | `wheel-fl/fr/rl/rr` spin, `steer-fl/fr`, as the motor pool expects |
| `car-accessories` | Car trims | `kind`: roof-rack (`width`), spotlamp, mud-flap (hangs from its origin), bonnet-scoop |
| `companion-wear` | Worn by companions | `kind`: bandana, bow, bell-collar (`bell`), little-hat, straw-boater, scarf; batch 2 (2026-11-23, `companion-wear-batch2.png`): daisy-chain, bow-tie, luggage-tag (`tag`), satchel (`pouch`), bobble-hat, sports-cap, goggles, party-hat; `radius`. Origin at the joint |
| `gnome` | The gnome census | `pose`: all 24 cast ids in `src/rpg/pastimes/gnomes.js` |
| `fete-kit` | Show days | `kind`: marquee, judging-table (`entry-0` to `entry-2`), chili-pot (`lid`), entry-card, trophy-cup |
| `bakes` | Fondant Hills' judging (`BAKES` in `src/rpg/customs/judging.js`) | `kind`: sponge, meringue (`tower` lean) |
| `ministry-props` | Desks and keepsakes | `kind`: rubber-stamp (`stamp` press), ink-pad (`pad-lid`, `ink-spot` anchor), stamp-set (both side by side, each moving on its own), envelope, postcard, sash, plaque-post, old-boot |
| `garden-oddities` | The garden | `kind`: tulip (`head`), tee-tree, radish, sundial, topiary (`shape`); `stage`: sprout, young, leafy, ripe |
| `seed-packet` | The Home & Garden counter, the sowing hand | `style`: plain, odd, surprise, champion; `colorway`: kraft, ministry, festival, night; `flap` (x, hinge), `tab` (x, slide); `front-face`, `back-face`, `ribbon-face`, `seal-face` |
| `seed-rack` | Beside the Pro Shop's door | `colorway`: garden, ministry, market; `sign` (x, hinge); `header-face` |
| `covered-bridge` | River crossings on the map (the owner, 2026-11-23) | `colorway`: barn, painted, weathered; `walls`, `trim`, `roof`, `arch`; `lanterns`. Lane along x, 12 long, 4 wide at the deck, deck top at 6.3, 4.4 clear under the arch's crown |

## Checked (2026-11-20, in Node with three.js 0.180.0)

Every kind, form and pose:

- builds;
- sits on y = 0, except the mud flap and companion wear, which sit at their stated origins;
- is under its triangle budget;
- uses the one shared material (plus `glass` on the sweet jar);
- has the rig groups, named faces and anchors its card asks for.

**The stamp and the ink pad** are separate kinds (split 2026-11-20). The stamp stands on its own die at y = 0, and its `stamp` press of 0.03 is relative: the game lifts it over the pad's `ink-spot` or a card, then presses. In `stamp-set` they stand 0.02 apart, and neither touches the other at any setting.

## Wiring them in

The game loads a model by the asset id `own-<slug>` (`loadAssetModule` in `src/game/polyfork.js`), from `public/models/`. After changing a file here, run `npm run models:sync`. What uses each model, and what is still drawn by hand, is in `docs/models/drawn-vs-models.md`. The golf pin is the hole session's to swap in.
