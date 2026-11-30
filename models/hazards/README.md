# Course hazard models, batch 1

The owner's own models of the course hazards (made in Antigravity from `docs/models/brief-hazards.md` and `docs/models/brief-hazards-refine.md`, 2026-11-20). They are **not Polyfork's**, so keeping them in this repo is fine; AGENTS.md's "never copied" rule is about Polyfork's assets.

## What is here

- `<slug>.mjs`: one ES module per model.
  - It exports `createAsset(opts)` (also the default export), `rig` and `params`.
  - Its only imports are `three` and `three/addons/utils/BufferGeometryUtils.js`, as bare specifiers.
- `<slug>.png` and `<slug>-course.png`: a hero render, and the 45-degree course view.
- `preview.html`: every model on a turntable, with rig sliders and colour controls. To open it, run `node serve.mjs` in this folder, then go to http://127.0.0.1:4173. It loads three.js 0.180.0 from jsDelivr.

## Scale

Every model is in **course units**: the ball is 0.56 across, the rails 0.5 tall, a lane 5.5 to 6.5 wide. Place them 1:1, with no fit and no rescale. The front faces +z (toward the tee).

## The models

| Slug | Plays |
| --- | --- |
| `drawbridge-castle` | New: the drawbridge over a moat, and the tunnel through the castle |
| `big-mouth-frog` | New: a timed mouth into a pipe |
| `pick-a-tunnel` | New: three doors, each a pipe to a fixed exit |
| `pendulum-gate` | New: a swinging bob across the lane |
| `loop-de-loop` | New: a loop with a speed gate, the ball following `track-00` to `track-31` |
| `turntable` | New: a spinning disc that carries the ball round |
| `big-magnet` | `attractor` |
| `pop-up-board` | Timed walls, and the Mexican Wave |
| `turnstile` | `spinner` (`style`: maypole or gear) |
| `updraft-fan` | `wind` in the Upper Air |
| `lawn-sprinkler` | `wind` at the Summer Fete |
| `wave-machine` | `current` at Pink-Beak Atoll, outside the rail |
| `flume-run` | `conveyor` in the Tall Timbers (`inner`, `length`, `walls` knobs) |

For each model's rig, anchors, named faces, the checks run on it, and how it plays in a hole, see `docs/models/hazards-holes-handoff.md`.

## Wiring them in

The loader exists: a model's asset id is `own-<slug>` (`loadAssetModule` in `src/game/polyfork.js`), served from `public/models/<slug>.mjs`. After changing a file here, run `npm run models:sync`. Putting the hazards into the holes is the hole session's work (`docs/models/hazards-holes-handoff.md`). Every hazard keeps its primitive stand-in, so a hole is complete with no models at all.
