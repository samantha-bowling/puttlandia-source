# World map on phones: optimisation plan and what is built

Written 2026-11-06, after the map moved to `MAP_SCALE` 2. Covers `/world` (`src/game/overworld*.js`), the hole engine's renderer settings and the world-hole terrain slice.

## Built (2026-11-06, branch `world-blend`)

| Plan item | Where | Notes |
| --- | --- | --- |
| Quality tiers chosen by measuring | `src/lib/graphics-tier.js` (pure, tested in `tests/graphics.test.js`) | Touch screens start "light", mice start "full". On Auto, 90 timed frames under 14 ms step light up; over 28 ms step full down, and never back up that visit. Only timed while the car or camera is moving. The tier is kept in `sessionStorage` (`puttlandia_graphics_tier`), so the next scene starts on it |
| Graphics setting | `SettingsSheet.jsx`, `settings.graphics` | Auto, Smooth, Detailed. Changing it rebuilds the 3D view |
| Tier applied live | `applyTier` in `overworld.js` | Pixel ratio and shadows change while playing; antialias, ground facets, scatter counts and kit people follow the tier the visit started on |
| Hole engine uses the tier | `engine.js` | Antialias, pixel ratio and shadows. It does not measure for itself; it starts on the tier the map settled on |
| Scatter culled | `instances()` | Each instanced mesh gets a bounding sphere round all of its copies; frustum culling is back on |
| Hidden past the fog | `cullable()`, `cullByDistance()` | Places, scatter, dressing, roadside, landmarks. Small roadside pieces also have a detail distance (signs 520 m, billboards 840 m, stops 960 m) |
| Ground in tiles | `buildGround()` | One mesh per province-sized tile, culled by the renderer |
| Clouds | `buildClouds()` | One instanced mesh for every locked province's cloud |
| Greens merged | `compactGreens()` | Every static part of every green is one mesh per material; only the pennants stay separate |
| Staged arrival | `installPlace()`, `later` | A place's ground, scatter and dressing come in a frame apart |
| Load by distance | `nextPlace()`, `LOAD_REACH` | Only places within 1.6 blocks of the car or the camera's target are fetched; the rest come as the car nears. A place counts toward the loading curtain only once it is requested |
| Half rate when parked | `frame()` | After 1.5 s with nothing moving, every other frame is skipped |
| Haptics | `buzz()` | A short buzz on picking up a ball and on pulling up at a green or the town. Android only; iPhone Safari has no vibration |
| Signs | `project()` | Hidden when lost in the fog; province names hidden when zoomed right in. Signs were already 44 px |
| Checking | `getState()` | Now reports `tier` and `frameMs`; `window.worldMap.three` (development builds) gives the scene |

**Measured headless** (SwiftShader with stand-in models, so the counts are real but the frame rates are not). The phone is 390x844 at 3x.

| View | Before: draw calls / triangles / pixel ratio | After |
| --- | --- | --- |
| Phone, beside the car | 93 / 79k / 2 with shadows | 48 / 59k / 1.25, no shadows |
| Phone, whole map | 260 / 85k | 181 / 77k |
| Desktop, beside the car | 84 / 134k | 38 / 78k |
| Desktop, whole map | 287 / 139k | 235 / 136k |

The biggest phone saving is pixels: 1.25x instead of 2x is about 2.5 times fewer pixels shaded each frame, before shadows are counted.

**Added on branch `mobile-pass` (cut from main after the merge):**

- **The main menu's key art and Puttington use the same tiers.** A phone gets pixel ratio 1.25 and no antialias there too. The key art and the town also halve their walking crowds on the light tier, as they did before only on 4-core phones.
- **On-screen readout.** Open the map with `?perf=1` (for example `https://puttlandia.base44.app/world?perf=1`), and a small box under the counters shows frames per second, the tier, pixel ratio, draw calls, triangles and how many places have arrived. It stays on for the visit; `?perf=0` turns it off. Nothing in the game links to it.

**Real-phone check, using the readout:**

1. Open the published map with `?perf=1`.
2. Note the numbers in three places:
   - just after arriving;
   - zoomed all the way out;
   - driving from Puttington to Windmill Canton.
3. Settings, Graphics, Detailed, and repeat. This shows what the light tier is buying.
4. On "Auto", drive for ten seconds and see whether the tier steps up to "full". A recent iPhone should; a budget Android should stay light.

**Still to do:**

- **Check on real phones** over the published app (see "How to check" below).
- **Move `placeGrid` into a worker** if it shows in a profile.
- **Merge each kit's static props** with Polyfork's `mergeAssets` once real draw-call counts are known.
- (History: Spanish was removed on 2026-11-08, so this no longer applies.) **Spanish labels** for the Graphics setting: "Gráficos", "Automático", "Fluido", "Detallado", and its hint, are mine, so they want a native speaker's look.

## Where it stands

Measured headless (SwiftShader, so counts are real but frame rates are not), with stand-in models in place of Polyfork's:

| View | Draw calls | Triangles |
| --- | --- | --- |
| Whole map, before the scale change | 97 | 102k |
| Whole map, after | 85 | 134k |
| Beside a green, after | 89 | 135k |

Most of those triangles are the ground: one mesh for the whole map, every facet drawn whatever the camera sees. The real kits will add a lot on top; each `buildKit` place is merged to a few draw calls but can carry tens of thousands of triangles, and every open place is drawn all the time.

What already scales down, and the catch:

- `lowEnd` (touch screen and 4 cores or fewer) turns off shadows and antialiasing, caps pixel ratio at 1.5, uses coarser ground, fewer scattered trees and props, and no kit people.
- **The catch: almost no current phone is `lowEnd`.** Recent iPhones and mid-range Androids report 6 to 8 cores, so they get the desktop settings: 2x pixel ratio, antialiasing, a 1024 shadow map, the full scatter. On a 1170-pixel-wide phone screen that is about 3.5 million shaded pixels a frame. This is the biggest single cost, and the cheapest to fix.

Other costs, roughly in order:

1. **Pixels:** pixel ratio, antialiasing and shadows, as above.
2. **Everything is always drawn.** Scatter is instanced (cheap in draw calls) but `frustumCulled = false` on every instanced mesh, so a province behind the camera still goes through the vertex shader. Places, the roadside and landmarks are drawn wherever they are.
3. **One ground mesh for the whole map.** It grows with every frontier ring: the map at five open provinces is about 1,200 m across; at the full built-in frontier it is about 1,800 m.
4. **Hitches when a place arrives.** `installPlace` samples the kit's terrain into a grid, lifts and repaints part of the ground, and dresses the province, all in one frame on the main thread. On a phone that is a visible stall while driving.
5. **Kit people and animated parts tick** for every place within 480 m of the camera.

## The plan as written

Kept for the reasoning. What was built is above.

### Phase 1: quality tiers and an honest frame budget (half a day)

- **Pick the tier by measurement, not core count.** Start every touch device on a "phone" tier. Keep a rolling average of frame time for the first few seconds of driving. Under 14 ms, step up a tier; over 28 ms, step down. Never step up again after stepping down. Remember the tier for the session (`sessionStorage`).
- **Tiers:**

| | Phone (default on touch) | Full |
| --- | --- | --- |
| Pixel ratio | 1.25 | up to 2 |
| Antialias | off | on |
| Shadows | blob under the car only | 1024 or 2048 map |
| Ground facets | 7 m | 5 m |
| Scatter per province | 34 trees, 56 low | 96, 180 |
| Kit people | none | idle |

- **Add a "Graphics: Smooth / Detailed" switch** in Settings that overrides the measurement.
- **Antialias needs a new renderer.** The renderer is created with it, so switching antialias means rebuilding the engine. Do that only between visits; within a visit, change pixel ratio and shadows on the fly.
- **Target:** a steady 30 fps on a mid-range phone (iPhone 12 or Pixel 6a class) while driving between provinces, at the full built-in frontier.

### Phase 2: draw only what can be seen (a day)

- **Instanced scatter:** give each province's instanced meshes a real bounding sphere (its block) and turn frustum culling back on. One line per mesh, and a third to a half of the map drops out in most views.
- **Places, landmarks and roadside:** group them per province and set `visible = false` beyond about 600 m of the camera's target. They come back long before they are on screen; the fog already hides that range.
- **Ground:** split the one ground mesh into one mesh per block (blocks are already the unit of everything else), so the GPU culls whole blocks. Same geometry, same colours, no visible change.

### Phase 3: no stalls when things arrive (a day)

- **Spread a place's arrival over several frames:** sample its ground on one, lift and repaint on the next, scatter and dress on the next.
- **Load places by distance:** load the nearest few first (already the order), and only those within about 900 m of the car until the car comes near the rest.
- **Move the kit-ground sampling** (`placeGrid`) into a worker if it still shows up in a profile; it is plain arithmetic over vertex arrays.

### Phase 4: touch and screen (half a day, can run alongside)

- **Thumb stick:** the drag-anywhere stick is good. Add a short haptic tick (`navigator.vibrate(8)` where supported) when the car reaches a green or a lost ball.
- **Signs:** hole and province signs are DOM buttons; check they stay at least 44 px tall and do not overlap at the default zoom on a 360 px-wide screen. Hide province names when zoomed in close.
- **Battery:** stop rendering when the tab is hidden (already effectively the case, as the browser throttles it), and drop to 30 fps when the car and camera are still.
- **The world-hole terrain slice:** it already falls back to flat ground. On the phone tier, skip the far hills and keep the terrain chunk at half resolution (`res`).

## How to check

- Run each phase on a real phone over the published app, not the preview pane.
- Use the existing `window.worldMap.getState()` (development builds) for draw calls and triangles; add the chosen tier and a rolling fps to it in Phase 1.
- Record the same three views each time: the whole map, beside a green in Fondant Hills, and driving from Puttington to Windmill Canton.
- Acceptance:
  - 30 fps or better on the mid-range phone in all three views.
  - No single frame over 100 ms while a place arrives.
  - Signs tappable at 360 px wide.

## Not worth doing yet

- **LOD models for kits:** Polyfork does not ship them; a home-made decimation pass is a lot of work for a contest build.
- **Baking the map to an image for far zoom:** the 3D overview is part of the charm, and Phase 2 makes it cheap enough.
- **WebGPU:** three.js r180 supports it, but Polyfork modules and the Base44 preview are tested on WebGL.