# Phones: what costs what, and what was done

The world map's own pass (tiers, pixel ratio, culling, staged arrival) is in `docs/world-map-mobile.md`. This page is the
whole game's, from an audit on 23 November 2026 (planning doc mobile-perf-audit-2026-11-23).

## What a phone pays for

- **Once loaded, little.** The owner's iPhone showed 59 fps in Puttington at 280 draw calls and 195k triangles
  (`/town?perf=1`). The light tier's pixel ratio (1.25) and the merging of the square's models do their job.
- **Loading is the cost.** Polyfork's models are built in JavaScript, on the main thread, as they arrive. At phone
  speed (a desktop CPU slowed 4x), building the models took about 8.4 s of Puttington's load, 6.8 s of the menu's and
  3 to 4 s of a hole's, a district's and the map's. Of the rest, three.js and the GPU take most; the game's own code
  under a second.
- **Townsfolk are most of the town's download**: each body is 270 to 420 KB compressed, about 15 of them. Rigged, so
  they cannot be shared as below. They now load after the square (below); a smaller set of bodies on phones, which
  would cut the download itself, is the owner's to decide.

## Done (23 November 2026)

| What | Where | Measured (4x slower CPU, production build) |
| --- | --- | --- |
| **Repeated models built once and copied.** A scene's cache builds each asset with each set of params once and hands out three.js clones sharing that build's geometry and materials. Polyfork's models are deterministic (no randomness in any of the 186 the town, menu and holes place), so a copy is what a fresh build would be. Built fresh, as before: anything rigged, with animations, with its own shadow material or render hook (a see-through tent net), with a pinned property, or with userData a copy cannot carry (a function, a part by reference). A model that only sways by itself (`userData.tick`) is shared only where the scene holds it still anyway: Puttington and the menu on a phone. On a phone that is the town's builds from about 175 to 89, the menu's from about 115 to 52 | `createSpawnCache`, `shareable` in `src/game/spawn-cache.js`; used by `town/models.js`, `keyart.js`, `district/models.js`, `hole/models.js`, `overworld/models.js` | Model building: town 8.4 to 6.5 s, menu 6.8 to 5.0 s, district 3.9 to 2.9 s, hole 3.4 to 3.0 s, map 3.1 to 2.8 s |
| **The menu's still scenery merged** once every model has arrived and eased in, with Polyfork's merge helper, as Puttington does. What moves stays separate (spins, rocks, bobs, drifts, sails, and what a putt sets off: the cheering gnomes, the crown, the flag); what sways by itself is merged on a phone only | `mergeStatic` in `src/game/keyart.js` | 368 to 190 draw calls a frame |
| **No shader checks in a live build.** three.js otherwise reads every shader's compile log, which makes the browser wait for each compile: a hitch whenever a new material first draws. Development builds still check | `quietShaderChecks` in `src/game/scene-kit.js`, every renderer | `getProgramInfoLog` (163 ms in the town's steady state) gone |
| **The menu's warm-up waits for the island.** The menu fetches the next screens' code in idle time (`src/lib/warm.js`); it now starts once the island's models have all arrived, or 9 s in, so it no longer competes with them | `onSettled` on `KeyArtViewport`, `src/routes/index.jsx` | |

| **Townsfolk after the square.** Their models (a few hundred KB each, and a build on the main thread) wait until the square's own models have arrived, or 6 s, then come nearest to the citizen first, two at a time, a moment apart (so a second visit's cached models do not all build in one frame); one that hangs gives its place up after 20 s. Until then each walks their rounds as a simple stand-in, as they did before while loading. The Chronicle's residents join the same queue (they had a fixed delay) | `crowdQueue`, `openCrowd` in `src/game/town.js`; `queue` in `makeFigure` (`src/game/figures.js`) | Square ready a little sooner (dev build, CPU 4x slower: median about 22 s against 27 s; on throttled 4G about 51 s against 53 to 55 s, where the dev build's own code dominates). Townsfolk arrive about 8 s after the square |

Draw calls elsewhere were unchanged; the screens look the same (compared side by side against `main`).

## The car show weekend (24 November 2026)

Measured headless at 390x844 (touch, phone tier, `?perf=1`), the Green framed, against `00f148d` (before #331):

| Scene | Before | After |
| --- | --- | --- |
| Ordinary day, looking at the Green | 162 calls | 168 (the village pieces set `aside` so a show can clear them stay out of the merge) |
| Show Saturday, looking at the Green | 169 | 199 (bunting and five lamps, the judges' table, entered cars and their rosettes) |
| Show Saturday, a full row (`?showFill=1`) | | 205 |
| The plaza | 267 to 270 | 267 to 270 |

Well under the 280 calls the owner's iPhone ran at 59 fps. One fix came of it: a placed figure that will stand in
person (a walker judging) is no longer built as a stand-in while it is hidden; it is built when it is shown, which
saves a figure's model (a few hundred KB and a main-thread build) per walker judge (`setHidden` in
`src/game/placed-scene.js`; `setPlaced` in `src/game/town.js` now hides before it builds).

Known and accepted: a merge frees the geometry of what it merged, and a copy still standing elsewhere then uploads it
again on its next frame; three.js does that by itself. Warming other screens from the menu now starts later (when the
island has arrived, or 9 s in), so a player who taps Play very early may wait a moment longer for the hole's code.

## Measuring

- On a phone: `?perf=1` on `/town` or `/world` of the published app shows fps, draw calls, triangles and models.
- Headless (counts and JavaScript time are real; frame rates are not, the GPU is software): count WebGL draw calls by
  wrapping `drawElements` and friends, and take a CPU profile of the load with Chrome DevTools Protocol
  (`Emulation.setCPUThrottlingRate` 4, `Profiler`), summing self time by file: model files end in `.mjs`.
