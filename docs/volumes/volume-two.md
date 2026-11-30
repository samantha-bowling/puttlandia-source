# Volume Two: the Great Duck Race

Preproduction for Ministry Permits' second volume, following `docs/compendium.md` (section 4). Started 2026-11-07, worked backwards from its landmark. A draft; nothing is written into the game.

## 1. Settled (owner, 2026-11-07)

- **The feeling** (owner, 2026-11-08): **laughing at ourselves, and making something together.** The first half carries the race and the ruling; the second, the course and the Long Table.
- **The landmark**: the rubber duck in its pond on the Big Loop (`duck` in `TOWN.landmarks`).
- **The kind of story**: building toward an event, a celebration the whole nation pulls together. Volume One was a search for a person; this is a different kind of story, not a sequel.
- **The event**: the Great Duck Race, revived after decades: **the volume's tentpole, at its middle** (owner, 2026-11-08), live on the second Saturday of summer and playable any time as a chapter. Volume Two is a Blossom volume (opening early March); after race day comes the Long Table (section 1a2).
- **The car is part of it**: the race is a way to bring driving into the story (and the country rally pastime, parked in `docs/rpg-design.md`, section 13, may arrive with it).

- **Why it stopped, and how it comes back** (owner, 2026-11-07): forty years ago two provinces' ducks crossed the line together. Both claimed the win; the Ministry declared the result "under appeal" and suspended the race pending a ruling, and the appeal has sat at the Flamingo Tribunal on Pink-Beak Atoll ever since. Meanwhile the old course was lost, diverted, dammed and built over province by province. The heart of the volume is **reconciliation**: the rival provinces come back together and **build a new course together**, through the provinces, and on race day the player **marshals it**, driving alongside the ducks from province to province. Inspector Fold holds the appeal paperwork (a small part, not the villain).

- **The rivalry is world truth** (owner, 2026-11-08): `rel:pink-beak-atoll|windmill-canton` in `PROVINCE_RELATIONS` (`docs/social-web-2.md`), the first province rivalry, written by hand; this volume declares it in `STORY_RELATIONS`. The Gazette and both provinces' people mention it for everyone; finishing the volume resolves it only in the player's copy (twinned, through the lens).
- **The rivals** (owner, 2026-11-07): **Pink-Beak Atoll and Windmill Canton**, lagoon people against millstream people ("Real ducks race on salt water"; "Real ducks race on a proper millrace"). Their quarrel is about the race itself, so the reconciliation means something: **the new course runs from Windmill Canton's millstreams down to the Atoll's lagoon**, both waters in it, with the other provinces contributing stretches along the way. The appeal has sat at the Tribunal, on one rival's own doorstep, for forty years. Both are founding provinces with districts, so the volume returns the player to places they know, changed.

- **The ruling** (owner, 2026-11-07): when the appeal is finally heard, the photo shows that **neither duck won: a real duck**, a passing mallard, paddled over the line first. Forty years of feuding were over a race neither province won; the nation laughs, the rivals laugh with it, and that shared laugh is the reconciliation. The mallard's descendant is guest of honour on race day. Race day is a celebration, not a rematch.

## 1a. The beat sheet (first pass, owner, 2026-11-07)

| Part | Where | What happens | The car |
| --- | --- | --- | --- |
| Opening | Puttington, the duck pond | The Clerk finds the file ("The Great Duck Race: SUSPENDED, under appeal"); an elderly resident remembers race day. Inspector Fold: "No race may be held while an appeal is pending" | |
| Windmill Canton | The millstreams | Their side ("We won, obviously"); the old start line, silted up; persuading them to come to the Tribunal | A passenger ride: their delegation to the Atoll |
| Pink-Beak Atoll | The Flamingo Tribunal | The appeal heard at last, both rivals present; the photo examined: the mallard. The nation laughs; the rivals agree to build a new course together | |
| Fondant Hills | | No water to offer ("it would be syrup"): the prizes and the bunting | A delicate delivery: the trophy cake across the hills |
| Lunar Dairy | | The starting signal: the cows' moo, timed to the second (never a starting pistol) | A delivery: the cows' official bell to the start |
| Building the course | Province by province | Sluices, buoys and a channel joining the millstreams to the lagoon, each stretch built with that province's people | Deliveries of course parts |
| Race day | The whole course | The ducks float the course; the Enumerator drives alongside as marshal; townsfolk cheer at the roadside, Peregrine waves from his rocket, the mallard's descendant is guest of honour | The marshal's drive: where the country rally pastime first appears |

## 1a2. The second half: the Long Table (owner, 2026-11-08)

After race day the summer winds down, and the two provinces end the season together with a feast at the close of the **Summer Fair** (the game's own festival; not "Midsommar", which carries a film's and a real tradition's baggage):

- **The table runs the length of the new course**, millstream to lagoon, along its banks: what they built to race on becomes what they eat at together.
- **Every province brings a dish in its spirit**: Fondant Hills the puddings, Windmill Canton bread from the mills, Lunar Dairy cheese (Peregrine politely declines), the Clubhouse coffee and pie. Nothing that turns an animal on the Atoll into dinner; no alcohol.
- **The chili cook-off is the climax**: the rivals enter, and the old competitiveness returns as friendly rivalry. **Windmill Canton wins outright** (owner, 2026-11-08), with a chili made with the Atoll's **pink pineapple**: the Canton's cook had the idea at the Tribunal and has been trading for pineapples all summer. The Atoll is first on its feet, since it is their pineapple in the pot ("We'd like it noted that the pineapple did most of the work."). Not a tie and not another outside winner; the winning dish exists only because of the rival. A player who has grown the pink pineapple (the Atoll's oddity seed) gets a small moment of recognition.
- **Inspector Fold** insists on a food-hygiene certificate for every dish and spends the evening stamping casseroles.
- **The car**: delicate deliveries become pots of chili across the hills (do not spill); passenger rides bring guests to the table.
- **The ending**: the summer's last evening at the Long Table, the nation seated together, and the mallard's descendant hatching by the lagoon as the lanterns go up. The player adopts it as the volume closes.

## 1b. Afterwards (owner, 2026-11-07)

- **The race returns every year**, part of the town's life rather than the story, with the Enumerator as marshal. Once a year, on a day apart from the monthly calendar (the 1st, the ballot from the 8th to the 15th, the shop on the 16th, the car show on the last weekend): **the second Saturday of summer** (owner, 2026-11-08; `seasonFor` in `src/lib/clock.js`).
- **The rivalry's anniversary, 28 June** (owner, 2026-11-08): the day in 1990 the Atoll and the Canton first quarrelled over a duck race (`since` on `rel:pink-beak-atoll|windmill-canton`, `src/lib/relations.js`). Not race day: it is marked, not raced. The Gazette runs an "on this day" note, and Atoll and Canton people rib each other about it in what they say. Race day stays the second Saturday of summer, since 28 June often falls on the car show's last weekend.
- **The duck's mark on the Big Loop**: a winner's rosette on the giant rubber duck, and **a real mallard nesting beside it in the pond**, from Polyfork's low-poly duck (`duck-base`, Animals v2: rigged, with authored animations and editable colours; mallard colouring and its clips to check at build time; free for commercial use). Shown through the lens for players who finished the volume.
- **The mallard becomes a companion** (owner, 2026-11-08): the descendant of the duck that won, adoptable once the volume is finished. Under the Companion Contract (`docs/companions.md`) it is a home animal (a duck), its own entry in `COMPANION_POOL`, never the nesting mallard itself (that one is the Big Loop's scenery); opened by finishing Volume Two, never sold.

- **The Duckway and the course** (2026-11-08): the Duckway is a real river on the world map for everyone (Hazard's Waters, `docs/rpg-design.md` 13.2); the course along it (sluices, buoys, bunting) is built only in the player's copy, through the lens, as they play.

## 1c. The cast (owner, 2026-11-08)

From the founding casts (`docs/founding-casts.md`) and the fixed cast; nobody new. When built, the volume's data declares each as a `STORY_CASTING` anchor (`src/lib/story-roles.js`).

| Part | Who | Why |
| --- | --- | --- |
| Remembers the old race day | The Angler (Puttington walker) | Water, ducks, patience; the fixed cast never leaves |
| The Canton's voice | `west-miller` (prickly) | "We won, obviously." |
| **The cook-off's winner** | `east-miller` (shy) | The quiet one wins; has traded for pineapples all summer |
| The start line | `lock-keeper` (sunny) | Wanted someone, someday, to need the lock: every duck goes through it |
| The Atoll's voice | `sandcastle-architect` (prickly) | "Real ducks race on salt water." Builds the finish in the lagoon, and for once the tide respects it |
| The pineapples | `kiosk-keeper` (sunny) | The East Miller's trading partner: the friendship across the rivalry |
| Reads the ruling | `tribunal-clerk` | Speaks for the silent flamingos |
| Chairs the cook-off | `head-judge` (Fondant Hills) | A neutral province, and a professional |
| Friction | Inspector Fold | The appeal block; the hygiene certificates |
| Cameo | Peregrine | Waves from his rocket on race day; declines the cheese |

The rival pair is the West Miller and the Sandcastle Architect (prickly against prickly); the friendship that quietly answers it is the East Miller and the Kiosk Keeper.

## 1d. Rewards (owner, 2026-11-08)

Rows in the economy (`docs/economy.md`); merit as the grade table, as Volume One (section 4b there).

| When | Coins | Also |
| --- | --- | --- |
| The opening | 300 | The case file, "SUSPENDED, under appeal" (a keepsake for the shelf by the door) |
| Windmill Canton | 300 to 500 | The Lock Keeper's spare lock key |
| Pink-Beak Atoll | 300 to 500 | The ruling's photo, framed: the mallard crossing the line, signed by the Clerk on behalf of the flamingos |
| Fondant Hills | 300 to 500 | A string of race bunting for the garden fence |
| Lunar Dairy | 300 to 500 | A miniature of the cows' starting bell |
| Building the course | 300 to 500 | A course buoy for the garden's pond-edge spot |
| Race day | 500 | **The marshal's sash, worn by the player's citizen**: earned only, never sold (as Peregrine's satchel); a car decal |
| The Long Table (finale) | 500 | The mallard's descendant as a companion; **the East Miller's pineapple chili recipe** (a dish the player can bring to any later Long Table or potluck); the RACE RESUMED stamp; the winner's rosette on the Big Loop duck, through the lens |

From the second year, each yearly race gives a small dated rosette for the shelf.

## 2. Still to settle

Preproduction is complete (2026-11-08). **The writing** is done (2026-11-23): every chapter's lines are in `docs/volumes/volume-two-lines.md`, checked against the voice rules by `node scripts/check-volume-lines.mjs docs/volumes/volume-two-lines.md`, with seven questions for the owner in its section 12. The owner ruled on all seven (2026-11-23). **The milestone 8 design** is `docs/design/m8-volume-two.md`, with its canvas; next, the build.
