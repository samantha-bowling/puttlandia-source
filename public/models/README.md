# The owner's own models

Made by the game's owner in the house style, to Polyfork's module contract (`createAsset(opts)`, `rig`, `params`,
named groups and faces). They are ours, so they are hosted here; **nothing from Polyfork goes in this folder**
(Polyfork's licence treats self-hosted copies of its modules as redistribution).

An asset id `own-<name>` loads `/models/<name>.mjs` (`src/game/polyfork.js`). Each module imports only `three` and
`three/addons/…`, through the page's import map.

- `canal-lock.mjs`: the Canton's canal lock, Volume Two's start line, on the map at the Duckway's start (`weathered`, then `canton` once the sluice gate is delivered; the course's name on `sign-face`): `leafLeft`, `leafRight`, `paddles`, `sign-face`.
- `case-file.mjs`: Volume Two's case file on the shelf by the door: `front-face`, `tab-face`.
- `curio-cabinet.mjs`: the cabinet of curiosities (m7 B19): `slot-0..11`, `tag-face-0..11`, `plate-face`.
- `curios.mjs`: the curio kit, `createAsset({ kind })`, the fourteen kinds of `src/lib/chapters/curios.js`.
- `framed-card.mjs`: the champion's framed card on the sill, and Volume Two's framed photograph on the cottage's front wall: `card-face`.
- `postmark-machine.mjs`: Gill's postmark machine at the Post Office counter (round 6): `lever` (x, hinge), `head` (y, slide), `nameplate-face`.
- `taxi-meter.mjs`: the meter at the taxi stand (round 6): `flag` (z, hinge), `window-face`, `drum-face`.

From `models/hazards/`, `models/props/` and the other folders under `models/` (copied here by `npm run models:sync`; the sources, renders and previews
stay there). Course units for the hazards and the golf pin (the ball is 0.56 across), real metres for the rest.

- `drawbridge-castle.mjs`, `big-mouth-frog.mjs`, `pick-a-tunnel.mjs`, `pendulum-gate.mjs`, `loop-de-loop.mjs`,
  `turntable.mjs`: the new course hazards (the hole session wires them in; `docs/models/hazards-holes-handoff.md`).
- `big-magnet.mjs`, `pop-up-board.mjs`, `turnstile.mjs`, `updraft-fan.mjs`, `lawn-sprinkler.mjs`, `wave-machine.mjs`,
  `flume-run.mjs`: models for the mechanisms the holes already play.
- `golf-pin.mjs`: the pin and cup (for `FLAG_MODEL`, the hole session's).
- `bonnet-mascot.mjs`: the Garage's mascots, by `kind`, in colours `a` and `b`.
- `car-accessories.mjs`: mud flaps, spotlamps, the roof rack and the bonnet scoop, by `kind`.
- `golf-cart.mjs`: the golf cart car (`wheel-*`, `steer-*`).
- `sweet-jar.mjs`, `teacup.mjs`, `fishing-float.mjs`: the sprinkle jar keepsake, the companion shelf's cups, the float.
- `companion-wear.mjs`: the bandana, bow, bell collar, both hats and the Freedom scarf, by `kind`; batch 2 (2026-11-23) adds the daisy chain, bow tie, luggage tag (`tag` swings), satchel (`pouch` swings), bobble hat, sports cap, goggles and party hat.
- `gnome.mjs`: the census cast, one `pose` per cast id.
- `bakes.mjs`: the sponge and the meringue, by `kind`.
- `prize-rosette.mjs`: the rival's rosette on a companion (`pinned`, made small), and Volume Two's winner's ribbon pinned on the Big Loop's duck.
- `fete-kit.mjs`: its `chili-pot` on the chili's drive card and its `entry-card` as the East Miller's recipe card on the shelf by the door (Volume Two); its other pieces are not wired in yet.
- `ministry-props.mjs`: its `plaque-post` is Hazard's plaque at the Mere (`src/game/overworld/roadside.js`); its other pieces are not wired in yet.
- `garden-oddities.mjs`: the Home & Garden counter's Tulip, Radish, Tee Tree, Sundial and Topiary (2026-11-23).
- `seed-packet.mjs`: the Home & Garden counter's packet, by `style` (plain, odd, surprise, champion): `flap` (x, hinge), `tab` (x, slide), `front-face`, `back-face`, `ribbon-face`, `seal-face` (`docs/models/brief-home-garden.md`).
- `seed-rack.mjs`: the seed rack by the Pro Shop's door: `sign` (x, hinge), `header-face`. It stands by the Pro Shop's door in Puttington.
- `covered-bridge.mjs`: the covered bridge at some of the map's river crossings (`COVERED_BRIDGE` in `src/game/overworld-ground.js`), made to the plain bridge's measures: 12 along the lane on x, 4 wide at the deck, the deck at 6.3; `colorway` barn, painted or weathered; `lanterns`.
- `freshwater-fish.mjs`: the fish kit (`models/fish/`): six bodies by `kind`, patterned by `pattern` and `seed`; every freshwater fish caught (`src/rpg/pastimes/fish-looks.js`). Rig: `tail`.
- `red-panda.mjs`, `hedgehog.mjs`, `bulldog.mjs`, `tortoise.mjs`: the Provincial companions of Blossom Prefecture, Midnight Shire, Grand Bleachers and Gate Seven (`models/companions/`), skinned, posed from their bones by `src/game/companion-rig.js`.
- `umbrella-mountain.mjs`, `rain-umbrella.mjs`, `lost-glove.mjs`, `lost-hat.mjs`, `luggage-tag.mjs`: The Lost Property's landmark and its lost things (`models/provinces-2027/`, 2026-11-24): `crown` nods on the Mountain, `swing` on the tag, the tag's `label` face.
- `great-cosy.mjs`, `knitted-tree.mjs`, `yarn-ball.mjs`, `needle-bucket.mjs`, `scarfed-lamp-post.mjs`, `sheep-in-a-sweater.mjs`: Sweater Weather's landmark and its knits (`models/provinces-2027/`, 2026-11-24): `pompom` on the Cosy, `scarfEnd` on the lamp, `head` on the sheep (it grazes; it does not walk, so the companion stays on Polyfork's sheep).
