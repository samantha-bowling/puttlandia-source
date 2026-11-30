# Weather in Puttlandia

Built 2026-11-06 on branch `weather` (on top of `town-move-in`). The rules for agents are in `AGENTS.md`, Weather.

## Decisions (2026-11-06)

1. **Puttlandia's own weather**, worked out from the date, the same for everyone; never the real world's.
2. **Odd and whimsical days are in**: Rainbow Day, the Lost Windmill, Bubble Breeze, the Leaf Parade.
3. **One weather system for the whole nation.** It sits over Puttington and drifts west to east across the map through the day.
4. **The Lost Windmill may take a landmark away for a day** (never on a Windmill Friday).
5. **The environment responds**: puddles, snow on the grass, fewer walkers in the wet, walkers keeping near the fountain in a heat haze, a sign where the windmill was.
6. **Puttington first, then the world map; the main menu's key art shows the day's weather too.** Holes stay as they are: weather never touches the ball.

## As built

| Dial | Value (src/weather/weather.js) |
| --- | --- |
| Kinds | fair, overcast, showers, downpour, fog, breezy, snow (frost only), heat haze (summer only) |
| Spells | a kind lasts about two and a half days on average |
| Whimsical days | about three a season, never two within a week |
| Walkers out | showers 60%, downpour 40%, snow 75%, fog 80%, otherwise all |

The Gazette's forecast is always "Breezy." (the keeper's long-running joke), with what actually happened beneath it and a story of its own on a whimsical day. Residents open with a line about the weather. The weather's name sits in the town's and the map's top bars, in English and Spanish; everything else about it is English first.

## The walkable districts (2026-11-10)

Owner: align the weather with the provinces, so every province behaves as Puttington does. Every district (the
four founding ones and every generated one) takes the same day's weather in full: sky, light and fog; rain, snow,
bubbles and leaves; the rainbow beyond the north shore; puddles along the paths after rain, white sand under snow;
fewer roamers out in the wet (the same share as Puttington's walkers, and the same people all day; keepers keep
their posts); roamers lingering longer in a heat haze or a downpour; and the weather's name in the top bar. The
Lost Windmill still takes only Puttington's windmill.

## Not built yet (from the mockups)

- Umbrellas in walkers' hands and a snowman on the Green: both need Polyfork models checked, sized and measured for the footprint tests.
- Car wipers and puddle splashes on the map; cloud shadows on the map's ground.
- Weather lines from the fixed cast (keepers and walkers): their lines are hand-written in English, and weather lines for them are too. (Until 2026-11-08 they also needed Spanish; Spanish was removed.)
- Lamps lighting up in fog.