# The year across the nation (seasonal foliage)

Built 2026-11-28 on top of the garden's seasons (PR #406, `docs/home.md` 9.1). This is the contract for anything that
draws a Polyfork model in a season.

## 1. What it does

The game's season (`seasonFor` in `src/lib/clock.js`, read as `weatherOn(day).season`: harvest Sep to Nov, frost Dec
to Feb, blossom Mar to May, summer Jun to Aug) reaches the models in Puttington, the walkable districts, the world
map and the scenery round a hole. Each model gets the season in its own words. Summer is every model exactly as it
always was. The weather still lays snow on snow days; the season sits alongside it.

- **Trees and bushes** turn in the harvest, go bare or carry snow in the frost (the maple, cherry, plum and
  front-yard tree go bare; the pines take snow; the oaks keep their brown leaves), and flower or flush in the blossom.
- **Built things** that have a season knob (barns, cabins, signposts, tents and the like) answer only in winter, with
  a cap of snow, as the garden's built pieces already did.
- **The grass** in a frost season with no snow is a shade paler, rimed exactly as the garden's lawn is
  (`rimeColour`). This holds on foot, in the town and on the map, never in high contrast, and only on a ground that
  reads as grass (`grassy`), so sand, paving and moon dust never change.
- **Falling leaves** (owner, 2026-11-28): in the harvest, in a place that follows the year, on a day with nothing
  else falling or floating, a few leaves drift down. They are one points cloud (one draw call), sparser than the Leaf
  Parade's, in town and in the districts. Never under Calm motion. They don't fall on the map, where the weather
  front owns the sky.

## 2. Where it lives

| Need | Use |
| --- | --- |
| The table, by asset id: per season, the knobs to set (`null` removes one) | `SEASON_LOOKS` in `src/game/seasons.js` |
| A model's params in a season | `seasonalParams(assetId, params, season, { inGarden })` |
| Whether a place follows the year, and the season it wears | `SEASONAL_PLACES`, `followsYear`, `placeSeason(placeId, season)` |
| The frost's rime on grass | `rimeColour(THREE, colour, { season, snowy, highContrast })`, `grassy(colour)` |
| Whether the harvest's leaves fall | `fallingLeaves(placeId, season, look)` (drawn by `createWeatherFx({ seasonLeaves })`) |

The garden reads the table through `src/game/home-layout.js`, which re-exports `SEASON_LOOKS`, `seasonalParams` and
`GARDEN_SEASONS` limited to `GARDEN_LOOKS`, the models the garden's own table named. A plum or a tool shed in the
player's garden is unchanged by the wider table.

Where each engine asks:

- **Town**: `src/game/town/models.js` `upgradeSlot` (the season from `today.weather.season`), ground in
  `src/game/town/ground.js`.
- **District**: `src/game/district/models.js` `upgrade`, ground in `src/game/district/ground.js`.
- **Map**: a district's place in `src/game/overworld/district-place.js` (the same models and knobs as on foot);
  Puttington's square in `src/game/overworld/puttington.js`; the country's colour through `createGround(world, {
  groundColour })`. Puttington lends a bare province its trees: in a season those are a second build in summer's
  look, kept off screen, so a themed province never takes the town's season.
- **Holes**: the scenery only (`spawnScenery` in `src/game/hole/models.js`), for the hole's province (a world hole's
  own, otherwise `provinceForTheme`). Obstacles, the course and everything the ball meets are never touched. The
  generator, the physics and the golden fixtures are unchanged (rule 4). The season comes from `GameViewport.jsx`.
- **Key art**: never (owner, 2026-11-28: the menu stays the signature image).

## 3. The rules

1. **Summer is unchanged** for every asset. No season leaves the params object as it was given.
2. **Every value is one of the model's real options**, checked on polyfork.dev
   (`GET https://polyfork.dev/cdn/<id>-params.json`). `tests/fixtures/season-options.json` keeps what was checked
   (2026-11-28), and `tests/seasons.test.js` fails on any value outside it, any knob the model lacks, or a season that
   only sets the default.
3. **Never the oak's `dead-oak`**: it is a blighted tree.
4. **A model that sets its own leaf colours drops them** so the colorway shows (the oak's `leaf` and `leafHi`).
5. **What the player grows never takes the season**: crops, flower beds and the sunflower are not in the table
   anywhere, in town too. Neither are people, terrains or kits.
6. **In the player's own garden a tree keeps its leaves through the frost** (`inGarden`).
7. **Every model keeps its stand-in**: the season is a param, so a model that never arrives shows its stand-in as
   before.

## 4. Which places follow the year

Owner's decision, 2026-11-28. The temperate list was approved as proposed, and the borderline three keep their own
look. Everything not listed keeps its own look all year, on foot, on the map and on its holes.

| Follows the year | Keeps its own look |
| --- | --- |
| Puttington, Windmill Canton, Soggy Bottom, Grand Bleachers, Gate Seven, Last Tuesday, The Lost Property, Tall Timbers (pines take snow and stay evergreen), Chrome Commons | Pink-Beak Atoll, Lunar Dairy, Cinder Parish, Tumbleweed Territory, Far Shore, Blossom Prefecture, Midnight Shire, Mistletoe Flats, Sweater Weather, Marshmallow Lakes, Fondant Hills, Upper Air, the four fairs, any generated district, and any new province until it is added |

A new province is added to `SEASONAL_PLACES` by its province id (the `DISTRICTS` key). Ids are stored names, so never
rename one.

## 5. Phones

The spawn cache and the town's merger build each model once per params, so a season adds no builds beyond one per
seasonal model. Measured on a phone-sized run (390x844, headless Chrome with software GL, real Polyfork models). The
averages per frame over the last 60 frames (2026-11-28):

| 390x844 | Harvest | Frost | Blossom | Summer |
| --- | --- | --- | --- | --- |
| Puttington | 262 draws, 193k tris | 264, 193k | 262, 193k | 260, 192k |
| Windmill Canton | 64, 110k | 63, 111k | 63, 110k | 63, 110k |
| Pink-Beak Atoll (themed) | 89, 161k | 89, 161k | 89, 161k | 89, 161k |
| World map | 97, 179k | 82, 177k | 84, 181k | 115, 190k |

The town's extra draw in the harvest is the falling leaves (one points cloud). The map's numbers move with what has
loaded near the car when the frames are counted, not with the season. The azalea's 145 spring florets stand only in
Blossom Prefecture, which keeps its own look, so spring adds no geometry anywhere that follows the year today. Check against `docs/mobile-performance.md`'s budget (the owner's iPhone:
280 draw calls at 59 fps) on a real phone with `?perf=1` before merging.

## 6. Owner's decisions (2026-11-28)

- The themed-province list as proposed; Marshmallow Lakes, Fondant Hills and the Upper Air keep their own look.
- The main menu's key art stays the signature image and never takes the season.
- Falling leaves in autumn: yes, in this pass.
- Build and hold it off `main`. The owner decides on merging after seeing the frost look, since frost starts on
  1 December, the day after the contest submission.
