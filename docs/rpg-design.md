# Ministry Permits: the RPG layer

Branch `rpg-design`, cut from `main` at `f065768` on 2026-11-06, rebased on `main` at `8afd21a` (2026-11-07), and again on `main` at `01cd1bc` (2026-11-07) after the refactor landed, after the ace celebration, championships, monthly provinces, the people registry and dialogue engine, the Chronicle, weather, quick play and ads had merged. Revised against that code in sections 2, 4, 16, 17 and 18. Design only; no game code has changed. Mockups: the artifact "Puttlandia Ministry Permits" (nine phone boards from the first round, and a conversation row of five; the storybook, companion, garden and Garage boards are next).

A casual, "forever" mini golf game with an RPG layer that is optional, cozy and deep, light enough for one thumb on a phone, and that survives the Base44 Free plan.

## 1. Decisions (Sam, 2026-11-06)

**Ground rules**

1. **The ball is sacred.** Nothing the player owns or earns changes the physics, the generator or the robot. Holes, pars and the golden-holes test are untouched; `GENERATOR_VERSION` does not change.
2. **The layer is optional.** It is a mini golf game first. Nobody is put into a scenario they did not ask for (section 3.1).
3. **Quests and pastimes alone can raise a player.** Playing Puttlandia purely as the RPG is a first-class way to play.
4. **Comprehensive, and last.** The whole layer is built as one project, after the other branches (ace celebration, copy pass, world map, boss holes and the rest) have merged; this branch is then rebased on the latest `main` and revised against them.
5. **It is called Ministry Permits.**

**Golf side**

6. **A dispensation may help earn a world star.** One rule everywhere (section 7.5).
7. **A Mulligan before a one-stroke finish is an Ace on Appeal, not an ace**, like a spare in bowling (section 7.5).
8. **Caddie's Whisper is out.** Nothing shows the robot's line.

**RPG side**

9. **A separate quest engine** drives the RPG side so it can stand on its own, with non-golf pastimes as well as golf (section 9).
10. **The storyline is the Newcomer and the Census**: cozy belonging and curiosity, open-ended, a chapter per province, a storybook with a soul (section 10).
11. **The invitation** comes from either the Records Office clerk or a letter at the Post Office; accepting either starts the prologue. **RPG-first players also start with the one-putt entry hole.**
12. **Travel papers are a second key to the frontier**, issued by the chapter of the province before; the first frontier gate needs the prologue plus one founding chapter (section 11.3).
13. **Errand and quest rewards are collected at the Post Office.**
14. **The first pastimes**: deliveries (mail and fragile items, merged 2026-11-07), the car show, passenger rides, gnome census, postcards, townsfolk favours, fishing.
15. **The citizen's life**: car stats and traits, knacks, friendship with townsfolk, companions the player chooses, collects, cares for and raises, and a home for them (sections 8 and 12).
16. **Companion tiers** are Common, Eccentric, Provincial and Royal, opened by progress and never by chance. **Care only ever gives.** Companions may sit by the tee (a switch) and are **always in the ace celebration**.
17. **Consolidation** (2026-11-06): five systems instead of separately designed features (section 4), with the five fixes it found:
    - the boss ball stays a golf reward, never an RPG one;
    - each province has one questline, its chapter; the champion is met in a short epilogue after it, and matching their card is optional golf;
    - one invitation, which starts the prologue and issues the first permit;
    - no Putting knack; all knacks are outside golf;
    - one daily rhythm and no daily chores (section 3.2).
18. **Refactors and shared services land first, separately** (2026-11-07): a peer session works through `docs/refactor-plan.md` (branch `refactor-plan`), one phase merged to `main` at a time; this layer builds on the seams it leaves (section 4.2, 4.3).
19. **Every car has a non-golf way to be earned** when the layer is on (section 8).
20. **Friends who move away or die are remembered**: letters, keepsakes that stay in the garden, and remembrance (section 12.1).
21. **Conversations are opt in** (2026-11-07): a tap is always today's speech bubble; a full conversation opens only when the player asks for one (section 19.2).
22. **The social web goes in**: gossip, introductions, small feuds (section 19.3).
23. **The player's replies may be cheeky now and then**, when the moment suits it, under the voice rules (section 19.3).
24. **Grounded in the NPC work**: the registry, `speak`, the voice rules, the Chronicle and its lens are the base; conversations build on them, never beside them (section 19.5).
25. **Behind feature flags**: the RPG layer and conversations ship dark until the owner turns them on, on top of the player's own opt in (section 3.3).

## 2. What the game already gives this layer

Read against `main` at `01cd1bc` (2026-11-07), after the refactor; checked again at `fc6b6b3` (2026-11-08 UTC).

| Built | Where | Role in the RPG |
| --- | --- | --- |
| The papers step, citizen, dealt name | `Papers.jsx`, `citizens.js`, `names.js` | The character; the story starts where the papers end |
| Coins on every result, settled once | `coinsForResult`, `ECONOMY_CONFIG` in `src/lib/game-data/economy.js`; `settleRound` in `src/lib/round.js` | The one currency. Still nothing spends it |
| Stamps and cosmetics, unlocked by milestones; championship balls from each province's kit | `withStamps`, `unlockedCosmetics` in `save.js`; `ALL_COSMETICS` in `cosmetics.js` | The base of the Catalogue (section 6) |
| Cars, unlocked by golf milestones and lost balls | `CARS`, `carStatus` in `garage.js`, on the shared unlock rules | Gain stats and traits (section 8) |
| World, tiers, stars, frontier, `welcomed` provinces, championships | `world.js`, `world-progress.js` | The overworld; `welcomed` is presence, already stored |
| One reachability function, coach included | `reachOf` in `world.js` | Every RPG destination picker uses it |
| Province kits dealt once and stored with each approved terrain, with its release month | `province-kit.js`, `approved-terrain.js`, `world-register.js` | Where province packs are stored (section 11.1) |
| Welcome Gate news, visitor, admitted | `border-news.js`, `GazetteBorder.jsx` | Arrival and settling beats for chapters |
| Everyone who is not the player, under stable keys | `src/people/registry.js`, `cast.js` | Friendship is keyed by these (`keeper:`, `walker:`, `home:`, `resident:`) |
| `speak()`, with **offers** reserved for Ministry Permits | `src/dialogue/engine.js` | How storylets, quest lines and letters are said |
| The voice rules as data and tests | `src/dialogue/voice.js` | Every RPG line passes the same checks |
| The Chronicle: residents arriving, leaving, dying, by the day | `src/chronicle/` | Part of the cast the player befriends |
| The lens: the town told through the Ledger | `src/chronicle/lens.js`: `makeLens`, `personalPaper`, `lettersOn`, `ledgerFacts` | Built for this layer; the RPG gives it friends and gets letters and facts back |
| Puttington on a day | `townDay(day)` in `src/lib/town-day.js` | The one read of the town for storylets |
| Weather, by day, the same for everyone | `weatherOn(day)` in `src/weather/weather.js` | Context for storylets, quiet moments, the companion |
| The ace parade, postcard, Hall of Aces, statue | `ace.js`, `ace-parade.js`, `pose.js`, `TOWN.statue` | Where the companion joins; Ace on Appeal hooks in |
| Building doors with badges | `townDoors` in `front-door.js` | The Post Office badge for errands and letters |
| Quick play | `quick-play.js` | Endless golf facts for RPG players who also putt |
| Lost balls, the town's daily golden ball | `lost-balls.js`, `townBallSpot` | Facts, and the model for the gnome census |
| Haptics, the putt's cancel ring | `haptics.js`, `putt-input.js` | Pastimes buzz through `buzz()` |
| Seeded holes and golden tests; dated, append-only content (`era`) | `generator.js`, `tests/golden-holes.test.js`, `tests/fixtures/chronicle-golden.json`, `chronicle/content.js` | The pattern every RPG generator copies |
| `mergeSaves`, per-device counters | `save.js` | Where RPG fields live, with merge rules |
| The shared services the refactor left (one place each) | `clock.js`, `playerStats`, `ruleStatus`, `playerDay`, `contextOn`, `settleRound` and `scoreCard`, `scene-kit.js`, `hole/overlay.js`, `Business`, `src/lib/game-data/`, `device-stores.js` | Section 4.2: the RPG builds on these and adds none of its own |
| Outstanding things at a place, shared by every layer | `setActivities(source, list)` in `src/lib/activities.js`, drawn by `ActivityCue.jsx` (a gold glow and a bobbing arrow on a building's sign); the main game uses source `"main"` | Built for this layer (`source: "rpg"`): errands, letters and rewards waiting at the Post Office, the invitation at the Records Office, a parts delivery at the Garage. Replaces the RPG's own building markers; the envelope over a *person* stays the dialogue engine's |
| Unfinished papers | `Papers.jsx` ("Decide later" now keeps nothing: the player walks about as a stand-in villager and the Records Office sign is flagged until they choose) | The story starts only after the papers are stamped (section 10.1) |
| Walkable province districts (being built) | `docs/province-continuity.md`; Pink-Beak Atoll's layout is data in `src/game/districts/pink-beak-atoll.js` (`main` at `775e46d`), with the Flamingo Tribunal, Penny Arcade, Lagoon Kiosk, Lifeguard Tower and keeper slots; the other founding provinces follow | **Where province people live** and chapters take place. The district owns the place, the people registry owns who they are (`local:<province>:<id>`), the RPG owns what happens (`docs/volumes/volume-one.md`, section 4a). Province packs (11.1) supply the people, not the places |
| The Legation at the Welcome Gate | `src/components/game/world/Legation.jsx` | Today a list of provinces visiting and on their way; the delegates (section 18) move in here |

## 3. Pillars

- **One thumb, one to three minutes.** Choices are made before or after a hole. On the hole: at most two quiet labels and one button.
- **Choices compound.** What you carry, who you befriend and where you spend your time shape what comes next.
- **The ball obeys the Crown.** Stats live on the car and in the citizen; permits change what you see and what is written on the card; nothing changes how the ball moves.
- **Forever by seed.** Errands, storylets, packs for new provinces and each day's pastimes come from seeds, like holes.
- **Content is data.** New people, places, quests and things are data the Base44 agent can add, checked by tests.
- **Free plan.** All of it on the device, merged safely, a few kilobytes.
- **One currency.** Coins. Nothing bought with money, nothing left to chance.

### 3.1 Optional: invited, never imposed

- **Golf is complete without it.** Holes, stars, the world, the daily, challenges, cosmetics, cars, stamps, the ace parade and the boss holes all work as they do today for a player who never accepts. No golf content is ever gated behind the RPG layer.
- **Off until the player says yes.** One invitation, from the clerk or a letter, and it is the start of the prologue. Declining or ignoring it is the end of it, until the player changes their mind: **declining is never final** (owner's decision, 2026-11-10), and a player who said no finds "Take it up" in Settings at any time. Until a player accepts, no RPG surface appears: no wallet strip, no grade, no quest ticks or markers, no promotion letters, no companion, no car stats, no champion on the map card. The Records Office, Post Office and Garage behave as today.
- **A switch in Settings** ("Ministry Permits: On / Off") turns it off and on again at any time. Off hides; it deletes nothing. A frontier gate opened by papers stays open (section 11.3).
- **Nothing is lost by waiting.** Progress is worked out from what the save already counts, so a player who opts in after 200 holes starts where those holes put them.
- **Pastimes are never in the way.** They start only when the player goes to them and can be left any time without penalty.
- **Fairness.** With the layer off a player simply has no dispensations. Stars are personal; challenges show when dispensations set a score.

### 3.2 One daily rhythm, no daily chores

- **The day turns once, for everything**, at UTC midnight with the daily hole: new errands, recharged dispensations, a fresh delivery run, the day's gnomes and fish.
- **The Post Office is the one daily stop**: errands, mail, letters from friends and rewards waiting, in one visit.
- **Nothing decays.** Talking, care and gifts count once a day each, but nothing goes down for skipping a day; errands not done are simply replaced; rewards never expire. Every day or once a month, the game is equally pleased to see you.

### 3.3 Feature flags: three gates

**As built (2026-11-10, milestone 1):** `src/lib/flags.js` holds the build flag, the preview and the conversations flag (`resolveMinistryConfig`, `isMinistryOn`, `useMinistryConfig`), with the ads flag moved in beside them; `tests/flags.test.js`. The player's opt-in comes in milestone 2.

**As built (2026-11-10, milestone 2, step 2.3):** the invitation (`src/rpg/invitation.js`, `src/rpg/ui/Invitation.jsx`), in the town's paper. The letter arrives at the Post Office after the third hole on a second day of play (holes counted in memory on the page, days from the save; only the day it arrived is kept), with the pink dot on the Post Office's sign; the clerk at the Records Office raises it whenever a player with stamped papers calls in. Either opens the same letter: "I'll call in" or "Not for me". Settings shows nothing until the player has answered, then "Take it up" after a no and the switch after a yes. The shared screens show all of it through slots (`app.overlay`, `post.letters`, `records.clerk`, `settings.ministry`); `tests/rpg-invitation.test.js`.

A casual golfer should never meet any of this unless both the owner and they want it.

| Gate | Who | What it does |
| --- | --- | --- |
| **The build flag** | The owner | **`src/lib/flags.js`**, one flag service for the whole game (revised 2026-11-08; `docs/technical-design.md` 7.2), with the ads flag (`src/lib/ads/flag.js`) moved into it and the Ministry flag beside it: `VITE_MINISTRY=off \| on` at build time, unset means off; `?ministry=preview` turns it on for one browser, for testing, **in a development server only** (Base44's preview, local work); a published build ignores it, and testers on a published build use `?ministry=<key>` with the build's own `VITE_MINISTRY_PREVIEW_KEY` (owner, 2026-11-10, after planning doc engines-adversarial-review, E1: an address anyone can type would be a release). A second flag, `VITE_CONVERSATIONS` (and `?conversations=preview`, wherever a preview is allowed), turns on full conversations, and only works with the first. Off means **no RPG surface anywhere and none of its code loaded**: `src/rpg/` and the conversation engine are dynamic imports, fetched only when the flag is on and the player has accepted, so the golf game stays as light on a phone as it is today |
| **The player's opt in** | The player | The invitation (from the clerk or a letter), then the Settings switch (section 3.1) |
| **Each conversation** | The player, each time | A tap is the bubble; a chat opens only when they ask (section 19.2) |

Tests (as `tests/ads.test.js` does for ads): with either flag off, no RPG string is rendered, no RPG module is imported by a route, the menu, town, map and hole screens are exactly today's, and the save carries no RPG field it would not otherwise carry. The server render and the first client render both see the flags off, so hydration matches.

## 4. The shape: five systems and two purchases

| System | Holds | Section |
| --- | --- | --- |
| **Ledger, Tracks and Unlocks** | All progress: grade, standing, friendship, companion bond, knacks | 5 |
| **Catalogue** | All things: permits, parts, gifts, keepsakes, furnishings, accessories, companions, papers | 6 |
| **Quest engine and storylets** | All narrative: chapters, errands, favours, letters, interludes, standing orders | 9 |
| **Province packs** | Everything about a place: its almanac, residents, chapter, champion, permit, companion, fish, photo subjects | 11 |
| **Pastime modules** | Every non-golf pastime | 13 |
| **Purchases**: permits and the car | Choices bought with coins and parts | 7, 8 |

Every system is pure data and arithmetic in `src/rpg/` (no three.js, no React, no network), tested the way the hole generator is (section 14).

### 4.1 Built on what exists (revised 2026-11-07)

Much of what this design planned to build now exists, built for other reasons or as hooks for this layer. The RPG uses it rather than building its own.

| The RPG needed | Now uses | Saves building |
| --- | --- | --- |
| A way for storylets, quest lines and letters to be said | `speak()` **offers** (`{ id, to, key or text, source }`), the slot reserved for Ministry Permits | Its own dialogue path |
| Voice checks on every RPG line | `src/dialogue/voice.js` and `tests/voice.test.js`, applied to offers by the system offering them | Its own lint for registers and cheek |
| Person keys for friendship | The registry's keys: `keeper:<building>`, `walker:<who>`, `home:<id>`, `resident:<id>`; new kinds for province people (`local:<province>:<n>`, `delegate:<province>`) | A second cast |
| Letters, a friend's news, departures | The lens: `makeLens({ friends, cares })` from the Ledger, `lettersOn`, `personalPaper`, `ledgerFacts` | Letters and personal news |
| Town facts in the Ledger | `ledgerFacts(day, lens)`: `chronicle.arrived`, `.left`, `.died`, `.birthday`, `.news` | Its own town events |
| Presence ("welcomed in person") | `welcomed` in world progress | A presence field |
| Where a player can get to | `reachOf(state)` (road or coach) | Its own reachability |
| Stored, never-regenerated province data | The `deal` stored with each line of `approved-terrain.js`; the pack is stored beside it (section 11.1) | A second store and approval flow |
| Resident generation | `makeResident`, `looks.js`, the dated `content.js` lists (bodies, names, origins, hobbies, tastes, voices) | Its own resident generator and look rules |
| Liked tags | The Chronicle's `TASTES` and `HOBBIES` as the tag vocabulary | A second vocabulary |
| Context for variants | `contextOn` in `src/dialogue/context.js` (event, season, time, player, weather) | Its own context |
| The town on a day | `townDay(day)` | Reading three modules separately |
| The ace moment | `ace-parade.js` beats and crowd spots | A celebration of its own |
| The championship epilogue | The championships already built (`province.boss`, `bossFinish`, `championFinishes`, `TrophyCabinet`) | Champion holes |

This takes about five to seven days off the estimate (section 17).

### 4.2 Shared services: landed (2026-11-07)

The refactor (`docs/refactor-plan.md`, done) built the services this section used to ask for, for the whole game. `AGENTS.md`'s "Use what exists" table is the rule: the RPG uses each and writes no second copy.

| The RPG needs | Use | What the RPG adds there |
| --- | --- | --- |
| The day, the month, the season | `src/lib/clock.js` (`dayKey`, `dayIndex`, `daysBetween`, `monthKey`, `seasonFor`, `localHour`) | Nothing. The RPG's day turns when the clock's does |
| Numbers a player is judged on | `playerStats` in `src/lib/player-stats.js` | The Ledger's derived numbers (grade, standing, friendship counts) as further stats, so unlock rules can read them |
| Unlocks, and "15 of 23" | `ruleStatus` in `src/lib/unlocks.js` (a rule is data) | New rule kinds, added there as its header says: `{ papers: "<province>" }`, `{ grade: n }`, `{ friend: "<person key>" }`. "Two keys" is `any` of two rules. The RPG's Unlocks table (5.3) becomes rows of rules |
| What is open and waiting today | `playerDay` in `src/lib/player-day.js` | With the layer on: today's errands, letters waiting, rewards to collect |
| Showing what is waiting at a building | `setActivities("rpg", list)` in `src/lib/activities.js` (added on `main` at `fc6b6b3`) | One list, worked out from the Ledger and `playerDay`, handed over whenever it changes. No markers of the RPG's own on buildings |
| Context for a line | `contextOn` in `src/dialogue/context.js` (event, season, time, how the player is doing, weather) | Ledger tags (a friend's birthday, a chapter open) |
| How a round settles | `settleRound` and `scoreCard` in `src/lib/round.js` | Dispensations change the card here, never the round; Ace on Appeal is decided here |
| Marks over a hole | `src/game/hole/overlay.js` (`createOverlay`, `makeBadge`) | Survey drawings; the companion's spot by the tee |
| A business dialog in town | `Business` in `src/components/game/town/parts.jsx` | The Records Office and Post Office screens are `Business` dialogs |
| Game data | `src/lib/game-data/` | The Catalogue's data beside `cosmetics.js` and `stamps.js` |
| Keys on the device | `src/lib/device-stores.js` | Nothing new: every RPG field lives in the save (section 15). Any key the flags need (section 3.3) is registered there first |
| Seeded picks of places on the map | `pickPlaces`, **not built**: designed in the refactor plan (4.9 step 6) for the first feature that needs it | The RPG is that feature: it builds `pickPlaces` in `src/lib/places.js` as designed, in step 12 (section 17) |

### 4.4 How the RPG connects: one-way, through shared systems (rebased at `f09c376`, 2026-11-08)

Since the refactor, the game has grown a set of shared systems the RPG reads rather than rebuilds. The rule that keeps it modular: **dependencies point one way.** Shared systems never import `src/rpg/`; the RPG reads them, and writes only to the player's own save (the Ledger) and its own data. A test holds it: no file outside `src/rpg/` imports from it, except the flag-gated loader (section 3.3).

| Shared system | Owns | The RPG reads | The RPG never |
| --- | --- | --- | --- |
| The Chronicle (`src/chronicle/`) | Who lives in Puttington, day by day; the Gazette; the lens | `townOn`, `eventsOn`, `lettersOn`; tells the player's own changes through the lens | Writes to the shared town |
| The people registry (`src/people/registry.js`, `cast.js`) | Every person's key, body (always adult) and words: the fixed cast, residents, province locals (`local:<province>:<id>`) | Person keys; titles; the founding casts (`docs/founding-casts.md`) | Keeps a second list of people |
| The social web (`src/people/web.js`, `docs/social-web.md`, live from 9 November) | Ties (`tie:<a>\|<b>`), feuds, temperament | `tiesOf`, `feudsOn`, `temperamentOf`; files the player's side of a tie under its id | Changes a tie, a feud or a temperament |
| Dialogue (`src/dialogue/`) | `speak`, offers, voice rules, `contextOn` (now with the speaker's temperament as a tag and a line variant) | Adds offers (storylets, the conversation sheet) and Ledger tags | Bypasses the voice rules |
| Provinces (`src/lib/provinces.js`, `src/game/districts/`, `district-generate.js`, `district-cast.js`) | Places, districts, casts, landmarks, all frozen once released | `provinceProfile(id)` | Edits a district |
| Story places and roles (`src/lib/story-places.js`, `story-roles.js`) | The contracts between districts and story | `spotsFor`, `spotsMeeting`, the casting roles; adds rows to `STORY_NEEDS` (and casting needs) | Weakens a need to make a test pass |
| What waits where (`src/lib/activities.js`) | The gold cue on buildings | `setActivities("rpg", ...)` | Draws markers of its own |
| The owner's desk (`docs/owners-desk.md`) | The monthly sitting and its one outbox message | Adds its stage-3 steps: the story section, the Ballot box, the volume card, companion candidates | Ships a decision any other way |
| The economy (`docs/economy.md`, branch `economy`, not built) | Coins, prices, the Catalogue, the shop, the wallet | Adds its rows: sources, prices, Catalogue kinds | Keeps a currency of its own |
| Golf (`src/lib/round.js`, `unlocks.js`, `player-stats.js`) | Rounds, unlocks, stats | Dispensations on the card; rule kinds; Ledger stats | Changes the ball |

**The social web's second pass** (`docs/social-web-2.md`, branch `social-web-2`, owner, 2026-11-08) makes it a world web with **one relationship model** in `src/lib/relations.js`: townsfolk relate to each other on the same steps the player has (warm: stranger, acquaintance, friend, close friend; rival: rival, old rival, grudging respect), so Regard (section 19.6) reads and writes the same vocabulary. Province rivalries live in a contract the province system owns (`PROVINCE_RELATIONS`); the Compendium declares what its stories need (`STORY_RELATIONS`), checked both ways like story places.

**What the social web settles for the RPG** (read against `f09c376`):
- **Rivals among townsfolk** are the web's (`rival` ties between residents). **The player's rivals** are the RPG's own relationship (section 19.6), opened only with people whose `temperamentOf` is prickly or mischief, and never with anyone `clean`.
- **Feuds are Puttington's**: only Chronicle residents feud. Taking sides in a feud is a Puttington thing; a province chapter's dispute is written by the chapter, cast from its locals by temperament (the web guarantees every district a working mix among its locals).
- **Regard's knock-on effects** (a friend's rival cools on you) read `tiesOf`; nothing about them is stored except the player's own facts under the tie's id.
- **Temperament already shapes lines** through `contextOn`: the RPG's replies and the car show's judges read the same `temperamentOf`, never a copy.

### 4.5 The 2026-11-08 designs, on shared services

The garden, the pastimes, favours, Hazard's Waters and Volume Two's rewards were designed after 4.1 to 4.4. Each uses what exists:

| Need | Use | Never |
| --- | --- | --- |
| **Conditions** (a fish that bites in the rain, a postcard moment at dusk, a plant's season) | `contextOn` tags (`weather:showers`, `time:night`, `season:summer`, `event:...`), the same vocabulary topical lines use | A second weather or time check |
| **The day's dealt content** (fish, gnomes, favours, the chain) | `dayKey` from `clock.js`, a seed namespace of its own (`rpg|gnomes|<day>`), and `pickPlaces` for where things stand on the map | `Math.random`, or a placement routine of its own |
| **Gnomes and finds laid out in town** | The lost-balls pattern (`lost-balls.js`, `townBallSpot`) | A second spot finder |
| **Seeds, keepsakes, the recipe, the sash, rosettes, decals** | Catalogue kinds (`docs/economy.md`), held through `gained`/`used` | An inventory of its own |
| **Postcards and fish photos** | The ace postcard's snapshot (`postcard.js`, `ace-photo.js`) | A second camera or photo store |
| **Garden spots** | The spot shape of `src/lib/story-places.js` (`{ id, kind, tags }`), read by the same kind of reader | A new vocabulary |
| **Fishing places** | `water` spots from `spotsFor`; Hazard's Waters from the world map | A list of ponds |
| **Favour chains** | `tiesOf` in the social web | Its own idea of who knows whom |
| **The rivalry's anniversary and the yearly race in the Gazette** | The Chronicle and the world web, for everyone; `PROVINCE_RELATIONS` for the date | RPG lines in the shared paper: never in the shared paper; layer lines go through the Gazette slot, in the player's own copy only (`gazette.notices`, `src/lib/gazette-notices.js`; owner, 2026-11-15) |
| **The car in pastimes** | `garage.js` (`CARS`, `useChosenCar`) and the car stats of section 8 | A second car model |
| **Screens reading the save** | `useSave` and `onSaveChange` in `src/lib/player-store.js` | Their own storage or a second store |
| **What waits where** | `setActivities("rpg", ...)` | Markers of its own |

### 4.3 Refactors: landed (2026-11-07)

The splits this section asked for are on `main`, and the RPG's code goes into the new parts rather than the old large files:

| Was | Now | The RPG's changes go in |
| --- | --- | --- |
| `src/game/overworld.js` (2,980 lines) | `src/game/overworld/`: `land`, `places`, `roadside`, `scatter`, `greens`, `puttington`, `car`, `camera`, `input`, `labels`, `balls`, `models`, `constants` | `car.js` (stats and traits, the companion seat), `places.js` and `labels.js` (quest pins, mail rounds, gnomes, postcard subjects) |
| `src/game/engine.js` (2,383 lines, now 718) | `src/game/hole/`: `overlay`, `terrain-slice`, `course`, `camera`, `input`, `models`, `celebration` | `hole/overlay.js` (survey drawings, the companion by the tee); `hole/celebration.js` (the companion in the ace) |
| `src/routes/play.jsx` (1,206 lines, now 664) | `src/components/game/play/`: `ResultSheet`, `Hud`, `PauseMenu` and more; scoring in `src/lib/round.js` | `Hud.jsx` (the wallet strip, the dispensation button), `ResultSheet.jsx` (permits filed, quest ticks, the promotion letter) |
| `src/routes/town.jsx` (728 lines, now 554) | `src/components/game/town/`: one component per building on `Business` | `RecordsOffice.jsx`, `PostOffice.jsx`, `Garage.jsx`, `ProShop.jsx` |

**A name to keep apart:** `Workshop.jsx` is now the town's hole-building workshop. The RPG's car work is **the Garage's parts bench**, never "the workshop".

## 5. Progress: Ledger, Tracks, Unlocks

### 5.1 The Ledger

Everything that counts on the RPG side is a fact (section 9.1). A fact that counts is filed once as a short key in a set (`2026-11-06|talk|angler`, `2026-11-06|fish|pond|carp`, `chapter|windmill-canton|3`), merged by union, bounded by age where it can be. The golf counters already in the save, `welcomed` in world progress, the lost balls found and the Chronicle's `ledgerFacts` are read as facts too, through `playerDay` (section 4.2), never copied. It is the only new progress storage, and since every key is filed once, two devices can never count anything twice.

### 5.2 Tracks

**As built (2026-11-10, milestone 1):** `src/rpg/tracks.js`: Grade's Ledger-fed merit (holes and lost balls) on the design's curve, Friendship (the town's warm steps), Bond and the four Knacks; thresholds marked TUNING. Standing, and Grade's merit from stars, quests and chapters, join in milestone 3.

**As built (2026-11-13, milestone 3, step 3.1):** Grade's merit for quests comes from a new fact, `quest.finished` by the quest's kind (errand 20, quest 50, chapter 100), filed by the quest engine on the device it was finished on, so letting old errands go from the record never lowers a grade; and each friendship step reached adds 15 (TUNING). Stars feed Standing, as the table says, not Grade. **Standing** is `src/rpg/standing.js`, since it reads the province's stars as well as the Ledger: 2 a star, 40 for the province's chapter, 4 for each friendship step of a person who belongs there (thresholds 0, 12, 35, 70, 120, TUNING); errands and favours there join with favours (milestone 5).

A Track is data: what it belongs to, which facts feed it and how much each weighs, its steps, and the narrator's line at each step. One function works out any Track's step from the Ledger. Nothing derived is stored.

| Track | Belongs to | Fed by | Steps |
| --- | --- | --- | --- |
| **Grade** (merit) | The player | Holes (10, par +10, under par +15, ace +25; a hole finished again the same day earns none, owner 2026-11-11), quests (20 to 50), chapters (100), champions (150), pastimes, lost balls (2), friendship and bond steps | Grade g needs 80 x g merit to reach g+1; no ceiling |
| **Standing** | Each province | Stars there, its chapter, errands and favours there, friendship with its residents | Visitor, Regular, Local, Freeholder, Freedom of the Province |
| **Friendship** | Each person in the register (by key) | Talking (once a day), favours, passenger rides, gifts (loved gifts count more) | Stranger, Acquaintance, Friend, Confidant |
| **Bond** | Each companion | Care (once a day), time along (riding, walking, pastimes), play | Five steps |
| **Knacks** | The player | Each its own pastime (below) | Three steps each |

Grade titles (Ministry voice, never cheeky): 1 Probationary Putter, 3 Junior Clerk of the Green, 5 Licensed Scorekeeper, 8 Assistant Registrar of Fairways, 10 Undersecretary for Windmills, 15 Deputy Commissioner of Par, 20 Keeper of the Royal Scorecard, 25 Minister Without Portfolio, 30 Minister of Putting, then "second term", "third term" every ten grades. Grade 30 is about 35,000 merit.

**Knacks, the invisible skill tree.** No tree screen and no points; the narrator notices ("The newcomer had developed a knack for ponds") and the Census Book records it in a line.

| Knack | Grows from | Each step gives |
| --- | --- | --- |
| Driving | Every kind of driving: deliveries, passengers, the rally later | Smoothness: cargo wobbles less, passengers ride gentler. (Grip on rough ground is the car's Tyres) |
| Angling | Fishing | A wider timing window, rarer catches |
| Keen Eye | Lost balls, gnomes, postcards | Finds them from further off |
| Charm | Talking, favours, gifts | Now and then a more personal extra reply; friendship grows faster; coolness fades faster. Never shown; felt through the hearts (section 19) |

### 5.3 Unlocks

One table says what every step opens. It feeds the passport's "coming up", the promotion letter and every "opens at" label; nothing opens anywhere else.

| Track and step | Opens |
| --- | --- |
| Grade 1 | Wallet slot 1; Mulligan Voucher, Spirit Level, Pocket Watch; Common companions |
| Grade 2 | Ordnance Survey |
| Grade 3 | Wallet slot 2 |
| Grade 4 | Water Wings |
| Grade 5 | Eccentric companions |
| Grade 6 | Wallet slot 3 |
| Grade 7 | Gimme Ribbon |
| Grade 8 | Rangefinder |
| Grade 9 | Preferred Lie |
| Grade 10 | A second daily charge on every dispensation; level 3 of any car stat |
| Grade 20 | A third daily charge on every dispensation |
| Grade 15 | Royal companions (also opened by beating any champion) |
| Each promotion | A coin bonus: 100, plus 100 for each ten grades reached |
| Standing: Regular | That province's residents offer favours |
| Standing: Local | The province's shop collection stays on the shelf for this player, whatever the rotation (`docs/economy.md`) |
| Standing: Freeholder | The province's flavour permit (section 7.4); the province's Provincial companion |
| Standing: Freedom of the Province | A town change in Puttington (a stall, a statue, a resident moves in) and a keepsake for the garden |
| Friendship: Acquaintance | Their own lines |
| Friendship: Friend | Their personal story (two or three quests) and a keepsake |
| Friendship: Confidant | They visit the garden; a gift they made |
| Bond: 2 | A trick |
| Bond: 3 | An accessory slot |
| Bond: 4 | A second accessory slot |
| Bond: 5 | A second trick and their own pose in the ace celebration |
| Knacks | The effects in 5.2 |

A promotion is a letter from the Crown after the result sheet or the end of a quest, never on top of a hole.

**As built (2026-11-13, milestone 3, step 3.1):** the table is `src/rpg/unlocks.js` (`UNLOCKS`, `opensAt`, `isOpen`, `nextGradeOpens`, `promotionBonus`), read with `progressOf` (`src/rpg/progress.js`). Rows per province, person or companion are written with `*` for the key ("flavour-permit:*"). Companions already read it: the tiers offered come from the table, not from a hard-coded "common". The garden's third bed is its row `garden:bed-3` at Grade 5.

### 5.4 Making progress felt (proposed 2026-11-08, for the owner's review)

The design hides numbers on purpose (knacks, the cool side of regard, merit). The answer is not to show them, but to make every gain **land as a moment, change something you can see, and leave a mark you can find again.** Nothing needs explaining if the world visibly changes.

| Principle | What it looks like |
| --- | --- |
| **Show the change, never the meter** | A gain is a moment: the heart rising, the stamp coming down with a thunk, the sparkle when a knack grows, a page in the Census Book drawing itself in. No bars, no "+10 merit" |
| **The world is the progress bar** | The garden fills; people you counted move into Puttington; a bench gets a name; the Big Loop duck wears a rosette; your citizen wears the satchel, then the sash. A returning player sees what they did by walking about |
| **One thing next, never a list** | The passport and the Docket each say one next step in a sentence ("Two more papers and the Canton's gate opens"). The full Unlocks table is there for anyone who taps through, never pushed |
| **"Since you were last here"** | Coming back after a day or more, the clerk hands over a small slip: three or four lines of what changed (two people warmed to you, a fish entered the log, the zucchini is ready). Read in five seconds, dismissable, never a chore |
| **Titles over numbers** | Grade shows as the Ministry title ("Licensed Scorekeeper") with its seal; friendship as the step's name and a ribbon colour on the person's portrait in the book; standing as the province's crest filling in |
| **Knacks noticed in the narrator's voice** | The Census Book keeps a line per knack ("The newcomer has developed a knack for ponds"), and the next time it grows the line changes ("...a real knack..."). The only sign, and enough |
| **Promotion is an occasion** | A new grade is a letter at the Post Office, opened on screen: the seal, the new title, one line on what it opens. Never a pop-up mid-hole |
| **The passport is the game's** (owner, 2026-11-10) | Game content up front: with the layer on, the booklet is the passport's front. Account settings live on their own Account screen, reached from the passport and Settings, never mixed in with the game (`docs/rpg-milestones.md` R1) |
| **The book fills, the passport wears** | The Census Book is the long record (pages fill with drawings, people, fish, postcards). The passport is the identity (photo, title, seals, the year's stamps), and gets visibly worn: a coffee ring, a bent corner, more stamps, by time played |

**Worthwhile, not just visible.** Every step opens something you can use or show (section 5.3): a garden spot, a companion kind, a permit, a recipe, a route, a decal. A step that opens nothing is a sign the table needs a row.

## 6. The Catalogue

**Moved to the economy (2026-11-07):** the Catalogue is shared by the whole game, so it lives in `src/economy/catalogue.js` (`docs/economy.md`, branch `economy`); Ministry Permits adds its kinds and entries there. Every thing in the RPG layer is one entry in it, which **extends `ALL_COSMETICS`** (`src/lib/cosmetics.js`) rather than sitting beside it: balls, trails and celebrations, including each province's championship ball, are Catalogue entries of kind `cosmetic`, and anything that looks a thing up by id uses one lookup. Each entry has an id (append-only, since ids are stored on devices), a kind, tags, a price if it is sold, and where it comes from.

| Kind | Examples | Comes from |
| --- | --- | --- |
| Permit | Spirit Level, Mulligan Voucher | Issued at the Records Office |
| Part | Engine part, tyre, boot rack | Pastimes, errands, favours |
| Gift | A photo of a fish (every fish goes back), a postcard, a find from the map | Pastimes |
| Keepsake | Something a friend gave | Friendship and standing steps |
| Furnishing | A bench, a birdbath, a windmill weathervane | Pro Shop, standing |
| Accessory | A bandana, a tiny hat, a bow, a satchel | Bond steps, Pro Shop |
| Companion kind | A beagle, a tortoise, a flamingo | Tiers (section 12.2) |
| Cosmetic | Ball skins, trails, celebrations, championship balls | Stamps, milestones, championships (as today) |
| Paper | Travel papers for a province | Chapters (section 11.3) |

**Tags do the connecting work**: a person's likes and puzzlements are tags (`sweet`, `pond`, `shiny`, `province:windmill-canton`), a fish table is tags, a shop's stock is tags, a storylet asks for things by tag. Holding is the same for every kind: per-device gained and used counters, held = gained − used, clamped at zero. Coins stay the one currency.

## 7. Permits (a purchase)

**The role of permits** (owner's decision, 2026-11-07): **comfort tools, with a dash of Ministry flavour, never a power fantasy.** They let a player choose how gentle golf is; they do not grow stronger with grade. More kinds open as the player goes, not bigger versions. Stars mean the same for everyone. Sections 7.1 to 7.5 are reworked to this (2026-11-07).

### 7.1 The wallet

- Up to three permits, chosen at the Records Office or from "Change" on the tee. Slots open at Grades 1, 3 and 6.
- On the tee the wallet shows its permits; once the first putt is taken only the survey labels and the dispensation button remain.
- **One version of each permit** (reworked 2026-11-07). No levels of power: a permit is issued once and is the same at Grade 1 and Grade 30.

### 7.2 Survey permits: see a little more

Always on while carried; allowed everywhere. **Capped at what a careful golfer could work out by looking**: nothing shows the path to the cup, the robot's line or the right power. A hole should never feel solved.

| Permit | Grade | Shows |
| --- | --- | --- |
| Spirit Level | 1 | The aim line's first bank |
| Pocket Watch | 1 | A countdown to the next windmill or bumper opening |
| Ordnance Survey | 2 | A bird's-eye look before the first putt, hazards marked |
| Rangefinder | 8 | The distance to the cup |

**Survey permits leave no mark** on the card or a challenge: like reading glasses, they help the player see, and the player still makes the putt.

**As built (2026-11-14, milestone 3, step 3.3):** permits are Catalogue items of the `permit` kind (`src/economy/ministry-items.js`: 300 coins, the Rangefinder 500, the floor is the price), bought at the Records Office's permits window once the shop is open; the first is chosen free with the appointment (owner). The layer's rules are `src/rpg/permits/` (`index.js`: holding, the ceremony's serial, the wallet's sleeves from the Unlocks table, carrying and swapping, the dealt fine print; `survey.js`: what each survey permit reads), the screens `src/rpg/ui/Permits.jsx` and `src/rpg/ui/Tee.jsx`. On the hole the layer only ever reads a copy of the world: the Spirit Level's line comes through main's aim guide (`src/lib/hole-aids.js`; the engine asks it only when the aim changes and draws its points as small white dots), rolled on a copy to the first bank and stopping sooner at anything that is not a rail (since 2026-11-20, owner, decision 2 of the mobile review's close-out: a straight line along the aim to the first wall, the same at every power so it is never a power gauge, and nothing within 3.5 m of the cup); the Pocket Watch counts to the next windmill mouth or gate (a wall that comes and goes); the Rangefinder reads the distance to a tenth of a metre; the Ordnance Survey is a sepia survey sheet drawn from the hole's own data (lane, walls, blocks, water, obstacles, the cup, the ball; never a line), a key on the tee until the first putt that opens by itself once (owner). The golden holes test passes unchanged. Not yet: the stamps a permit gathers (ace, championship, Inspector Fold), seasonal editions, the scorecard's marks, the renewal notice, the holder's photo on the document.

### 7.3 Dispensations: change the card, never the ball

| Permit | Grade | What it does |
| --- | --- | --- |
| Mulligan Voucher | 1 | Take back the last stroke: the ball returns to where it was struck (`world.lastRest`), the stroke and any penalty are struck off; moving obstacles carry on |
| Water Wings | 4 | The first water penalty of the hole is waived, by itself |
| Gimme Ribbon | 7 | A ball at rest within 0.9 m of the cup is holed for one stroke; offered as a button |
| Preferred Lie | 9 | Move a resting ball up to 1 m, on the lane, clear of obstacles, water and the cup |

- **Charges, not power.** Each dispensation has one charge a day at first, two from Grade 10, three from Grade 20, refilled when the day turns. More chances to be kind to yourself, never a bigger effect.
- **The card marks only what changes the card**: dispensations used are recorded (section 7.5).
- The Treasury Voucher is cut (2026-11-07): coins belong to the economy (`docs/economy.md`), and it was not a golf choice.

### 7.4 Ministry flavour permits

**Province permits are comic, free and change nothing about play** (reworked 2026-11-07). Each comes with Freeholder standing, is framed in the passport, and takes no wallet slot; the player switches it on or off. Fondant Hills: the cup is iced for the day. Windmill Canton: windmills bow as the player passes. Pink Beak Atoll: flamingos applaud a good putt. Lunar Dairy: a slow-motion, low-gravity replay of the putt. A province pack (section 11) names its own, in its spirit, never touching the ball, the card or what the player can see of the hole.

### 7.5 The one rule, and Ace on Appeal

- **Permits work on every hole**: daily, weekly, remix, world, quick play, duels, built holes. The card records the dispensations used; stars, bests and challenge targets are the strokes on the card. Two exceptions, both because there is nothing to use them on: the entry hole and the tester pack.
- A challenge link carries the dispensations used to set it (`&d=2`); the receiver sees "set with 2 dispensations" and may use their own. Today's board and the Post Office show the same mark.
- **An ace is the first swing from the tee going in.** A Mulligan on the first swing then a holed second is an **Ace on Appeal**: the card says 1 and stars count it, but it gets a smaller stamp and a short cheer (with the companion), no parade, no Hall of Aces plaque, no statue, and no credit toward cars or stamps that ask for aces. Appeals are counted separately.
- **Access is never a permit.** Anything a player needs in order to play at all (a slower power meter, a bigger aim arrow, more contrast) belongs in Settings for everyone, with Ministry Permits on or off. Permits are a preference; access is a right.

### 7.6 Prices

**The economy is its own system, for the whole game** (owner's decision, 2026-11-07): `src/economy/` (currencies, sources, prices, the wallet, a balance check), shared by golf, the RPG and anything later, like the clock and the unlock rules. With the layer off, golfers spend coins at the Pro Shop; the RPG adds its own rows (permits, car stats, gifts, furnishings). Designed in `docs/economy.md` (branch `economy`). The prices below become rows in it.

A permit is bought once, at issue: 300 coins, 500 for the grand ones (the Rangefinder and Preferred Lie; owner, 2026-11-14). There are no levels to buy (charges come with grade). A hole pays 25 coins, 60 at par or better, 100 for an ace, times the day's event multiplier (`ECONOMY_CONFIG`), so ten holes is roughly 400 to 700 coins: a new permit is about a session. RPG-only players earn coins from quests and pastimes at a similar rate.

### 7.7 Charm: the paperwork is the fun (proposed 2026-11-08, for the owner's review)

Permits stay comfort tools (7, owner's decision). Their charm comes from the Ministry treating each one as a very important document.

- **A permit is a document, not a button.** Each is a small card with its own design: a crest, a serial number ("Permit No. 000412"), the holder's name and photo, the issuing clerk's signature, a wax seal. The wallet is a laminated folder; flipping through it is a small pleasure.
- **Fine print with a joke in it.** Every permit carries one dealt clause in tiny type, the same for everyone who holds that permit that season: "Valid in light drizzle and on alternate Tuesdays." "Not to be used within sight of a goose." Tap to read; it does nothing, which is the joke.
- **Issued with ceremony.** Getting a permit is the clerk filling a form in front of you: three tick-boxes (every answer accepted: "Purpose of putting: [ ] Leisure [ ] Sport [ ] Personal growth"), the stamp coming down, the seal pressed. About four seconds, skippable, never repeated for the same permit.
- **Permits wear their history.** A permit used on an ace gets a tiny gold star stamped in its corner; one used in a championship gets that province's crest; one audited by Inspector Fold gets "INSPECTED" in red, with his initials. A well-used permit looks loved.
- **The paper trail stays harmless.** Once a year a renewal notice arrives: "No action required. We simply wished to write." A permit is never revoked, never expires, never costs again.
- **Seasonal editions.** The shop's rotation (`docs/economy.md`) may carry a seasonal design of a permit already held (a Frost Edition, a Blossom Edition): the same permit, new art, collected for the look. Never a stronger version.
- **The scorecard remembers.** A permit used on a hole leaves a tiny stamp beside that hole on the card, so a scorecard reads like a passport page.
- **Applying for a new kind** is a short comic form at the Records Office, and the answer is always "approved, eventually" (it arrives by post the next day, or at once if the player would rather: never a real wait).

## 8. The car (a purchase)

Today every car drives the same (`TOP_SPEED`, `ACCELERATION`, `TURN_RATE` in `src/game/overworld/car.js` are shared). Map driving has no par and nobody to be unfair to, so it is the right home for visible numbers that go up.

Three stats, levels 1 to 3: Engine (top speed and acceleration), Tyres (grip; less slowdown off the road), Boot (what the car carries).

**The car's role** (owner's decision, 2026-11-07): **reach and cargo, and a way to express yourself, with a touch of home.** The car is the only thing that grows where you can go and what you can carry; its look is yours; and any car can pull over anywhere for a quiet moment with your companion.

**How the stats show** (refined 2026-11-07; the Horn is gone):

| Stat | You see it | You feel it | It lets you |
| --- | --- | --- | --- |
| Engine | A louder purr, a puff from the exhaust; a bonnet scoop at level 3 | Quicker off the line, faster on long roads | Reach far places sooner on a delivery |
| Tyres | Chunkier tyres; less dust and wobble off the road | Grips in turns, barely slows on grass or sand | Cut across country; carry fragile things over rough ground |
| Boot | A roof rack that fills: parcels, a zucchini, a passenger's suitcase | Nothing: it is what you carry | More parcels, bigger deliveries, passengers with luggage |

The Garage shows the car with these parts on it and three gauges of three notches. To check at build time: whether parts (roof rack, tyres, scoop) can sit on Polyfork's car models, or are drawn from primitives.

**Finish is a wardrobe, not a stat**: paints, decals and trims, earned and chosen like cosmetics, never better or worse. It matters at the car show (section 13).

- Bought at the Garage with coins and parts. The Garage gains a parts bench, not just a list (the town's Workshop is the hole builder's; keep the names apart).
- **Cars themselves can be earned without golf** (decided). Today every car but the kei van (lost balls) is earned by golf (`unlock` in `CARS`: plays, aces, stars, perfect holes, a province). With the layer on, each gains a second key in the unlock rules (section 4.2): the rover from Freeholder of Lunar Dairy, the bus from a grade, the camper from errands, the convertible and wedge from grades. Golf keys stay as they are.
- **Upgrades belong to the player, not the car**, so switching cars loses nothing.
- **Every car has one trait** (refined 2026-11-07): kei van, one more parcel; hatchback, the friendly car (passengers warm to you a little more); camper, the best place to pull over (a quiet moment there counts as companion care); rover, crosses Lunar Dairy's rough ground; school bus, carries passengers in groups; convertible, the show's darling (its finish counts double at the car show); wedge, a little quicker on long lanes.
- **Pulling over**: any car can stop anywhere on the map for a quiet moment with the companion. A coach ride is not driving.
- **The companion rides in any car from the day it is adopted**, when it is along (section 12.2). No seat to unlock.
- **The car in the story**: census routes are road trips; **passenger rides** give a townsperson a lift to another province. They chat on the way in small bubbles, and now and then the player picks a reply; a smooth ride (the Driving knack) and a comfortable car (the hatchback) warm them more.
- With the layer off, every car drives as today.

## 9. The quest engine

Pure and deterministic, the way the generator is. Every kind of narrative is a quest in it.

### 9.1 Facts: one vocabulary for the whole game

**As built (2026-11-10, milestone 1):** `src/lib/facts.js`: `FACT_KINDS` (append only; a kind's position is its Ledger code), `reportFact`, `reportFacts`, `onFact`. `settleRound` hands back `facts` (a pure function stays pure) and the play screen reports them. The other reporters arrive with the screens that know each fact.

Every engine and screen reports what happened to one place, **a shared service, `src/lib/facts.js` (`reportFact`)** (revised 2026-11-08): golf, the town and the economy report facts with the layer off too, and shared code may never import `src/rpg/`, so the vocabulary cannot live there. The RPG reads facts; it does not own them. Nothing in an engine knows about quests.

| Fact | From |
| --- | --- |
| `round.finished` { mode, province, layout, tier, strokes, swung, par, dispensations, lastTouch, banks, ace, appeal, repeat } (`repeat`: the hole was finished already today on this device, `docs/economy.md` decision 42; in the fact since 2026-11-11, for Grade to weigh) | `settleRound` in `src/lib/round.js` |
| `obstacle.hit` { type } | hole engine |
| `ball.returned` { province, golden } | map |
| `car.arrived` { place }, `car.drove` { metres } | map |
| `town.visited` { building }, `town.talked` { person }, `town.reached` { landmark } | town |
| `dialogue.chose` { quest, choice } | dialogue sheet |
| `item.found` { item }, `item.given` { item, to } | quests, pastimes |
| `photo.taken` { subject } | postcard camera |
| `companion.cared` { companion, how }, `companion.along` { companion, minutes } | garden, everywhere |
| `pastime.finished` { pastime, outcome } | pastime modules |
| `day.started` { day, weekday, season } | `src/lib/clock.js` |

**As built (2026-11-10, milestone 2, step 2.4):** the engine is `src/rpg/quests/` (`engine.js` pure: `matches`, `advance`, `choose`, `setAside`, `offersFor`, `docketOf`; `storylets.js`: `castStorylet`, `errandsOn`; `validate.js`, run over every quest by `tests/rpg-quests.test.js`, with the voice rules over every line; `data.js`, append only). A quest is begun by talking to its giver while they offer it, by a letter, or by the layer itself (`start`: talk, letter, given). The town reports `town.talked` (with the offer said) and `town.visited`, and asks the layer for its lines through `src/dialogue/offers.js`, a shared service like `activities.js`. The Docket holds at most three open things; an errand can be set aside, a chapter never. Errands not begun are replaced at the day's turn; one begun stays until it is done (nothing timed). A finished quest can post a letter and mark the story; a choice is remembered by whoever asked. Four sample errands were written with it, for the owner's read-through in step 2.5. Not yet built: the envelope over a person with something to say (9.4), and replies chosen in conversation (19), which come with the conversation sheet; until then a choice is made on the Docket.

### 9.2 Quests are data

A quest is a plain object with no functions in it, so it can be validated, tested and added safely by the Base44 agent:

- `id`, `kind` (chapter step, errand, favour, personal story, letter, interlude, champion, standing order), `giver`, `place`.
- `requires`: a Track step, another quest done, the season, the weekday, the time of day; from milestone 7 a story
  mark or a province open, and from milestone 8 a volume open for the player (`volume`) or a tentpole's live day
  (`live`, `src/rpg/compendium/live.js`). Being there on a live day is never something a quest waits for.
- `steps`: each a `when` (a fact and a few matching fields: `{ fact: "round.finished", province: "windmill-canton", strokesAtMost: "par" }`), a `count`, and the lines said on starting and finishing. **Any step that asks for golf names a non-golf alternative.** A step may instead be a goal (an ask), several conditions in any order (`all`), a scene at a place, a province's custom, or (milestone 8) a story drive (`drive`, done by that chapter's own drive and keeping how it went). The full list is the contract at the head of `src/rpg/quests/engine.js`.
- `choices`: two or three short replies in a dialogue, each leading to a step or an outcome; remembered. From milestone 8 a choice may also warm someone (`warms`: spoken up for, a Friendship feed) or give them something (`gives`), and never cool anyone (`docs/design/m8-volume-two.md` 8).
- `rewards`: coins, things from the Catalogue, dispensation charges and **town changes** (a stall appears, someone moves in, a bench gets a plaque). Merit and Track steps come from the Ledger, not from rewards.
- `expires`: errands at the day's turn; anything earned still waits at the Post Office.

The evaluator (`advance(progress, fact, context)`) is pure: the same facts always give the same progress.

### 9.3 Storylets: narrative from systems

A storylet is a small reusable scene: a giver, a want, one to three steps, a few lines with slots. "*{person}* has lost *{thing}* somewhere near *{landmark}*." It declares what it needs (a person who likes `sweet` things, a landmark with water, the evening, a Friend-step relationship) and the engine fills the slots from the world: the province packs, the Catalogue, the Ledger.

- **Errands** (three a day, the same for everyone), **favours**, **letters**, **interludes**, **Gazette notices** and **standing orders** (endless, for a player who has done everything) are storylets drawn by seed.
- **Chapters** are hand-written sequences of storylets with their slots fixed.
- **Memory**: a storylet can ask the Ledger for a person you helped or a gift they loved, and say so.
- **Said through `speak()` offers**: a storylet's line for a townsperson is an offer (`{ id, to: <person key>, text, source: "rpg" }`), so it comes first when they are tapped and the dialogue engine stays the one way anyone talks.

### 9.4 How the player meets quests

- **The Docket**, the quest log, in the passport and at the Post Office. Up to three tracked; a tracked quest is one quiet line on the map and in town, never on a hole.
- **Markers**: an envelope over someone with something for you; a pin on the map.
- **Dialogue sheet**: their portrait, their line, two or three replies. Without a quest, a tap is the one-line quip it is today.
- **Rewards wait at the Post Office.**

## 10. The story: the Newcomer and the Census

**Cozy belonging and curiosity, open-ended, with a chapter added as each province arrives. A storybook: a game with a soul.**

**As built (2026-11-10, milestone 2, step 2.5):** the prologue and Pink-Beak Atoll's chapter are data in `src/rpg/quests/data.js` (written to `docs/volumes/volume-one.md`, read through by the owner before release). A scene plays on a card at a counter, one tap a line, the narrator's lines on paper; a chapter's opening page is on the Docket and its closing page opens when it ends. The Clerk is the Records Office keeper; Inspector Fold speaks only on scene cards until a body is chosen.

### 10.1 The premise

It starts where the papers step leaves off and contradicts none of it. Every player has sunk the entry hole, chosen a face and a name and been stamped ADMITTED: "Welcome, citizen". **Since `90c4cc4`, "Decide later" keeps nothing**: the player walks Puttington as a stand-in villager until they finish their papers at the Records Office. So the invitation is only ever offered to a player whose papers are stamped: the clerk finishes the papers first, and the appointment follows. That stays as it is; a golf-only player never sees more.

When the player accepts the invitation, whenever that is, the clerk who stamped their passport has been meaning to mention something: they were admitted, but there is nowhere to file them. The Census Book has not been opened since the founding. The Ministry, never short of a form, appoints the newest citizen **Enumerator to the Crown**, to take the census province by province, and issues their first permit with the appointment. To be counted, a province must first get to know you. Admitted is not the same as belonging; by counting the nation, the newcomer comes to belong to it.

- **It never assumes the player just arrived**: the narration reads the save ("some time, eighty-six holes by the Ministry's reckoning", or "only that morning").
- **The papers carry over**: the story uses the passport's name and citizen everywhere; changing them changes them in the story.

No chosen one and no true villain (the bureaucrat is a nuisance, never a threat), but not everyone gets along (section 19.6): nothing at stake beyond friendship, friction, curiosity and a place to call home.

### 10.1a The spine (owner's decision, 2026-11-07)

**A gentle mystery, with the bureaucrat for comic relief.** Why was the Census Book never opened since the founding? The first enumerator, appointed at the founding, left the job unfinished and went off into the provinces. Each chapter can turn up a trace (a note in a margin, a name they counted, a bench they carved, someone who remembers them), so curiosity has somewhere to go and the founding chapters connect without a fixed order. Monthly provinces need only a small clue, not a plot. The Ministry's **bureaucrat** (the Office of Tidiness, annoying and harmless) turns up in interludes and the occasional chapter, trying to tidy away something a province loves; the town always wins. Chapters still stand alone.

**Volumes, chapters and the town's life** (owner's direction, 2026-11-07): an ending closes a part of the player's life in Puttlandia, never the game. Volume One (the prologue and the four founding chapters) ends when the player finds the first enumerator; chapters arrive with provinces and stand alone; the town's life never ends. After Volume One the player is promoted and becomes the one who welcomes newcomers. How the story stays consistent across volumes (the canon, the volume form, preproduction and the checks) is **`docs/compendium.md`**.

### 10.2 Shape

- **Prologue: Puttington.** The clerk and the appointment, the census satchel, the cottage in the village and its garden, choosing a companion, the first names in the book, the first delivery run. It teaches the Docket, the dialogue sheet and one pastime, gently.
- **One chapter per province**, which is also that province's only questline. It opens when the province does (by stars or papers). Three to five quests: arrive, meet a few residents, learn the local custom (curiosity), help with one small trouble (belonging), be counted: the province's stamp in the book and the papers for the next gate.
- **Each province's champion is met after its chapter** in a short epilogue that ends for everyone; matching their card on the championship is golf, optional, never a step. Matching it (with the epilogue done, in either order) counts as a champion beaten: 150 merit, Royal companions, the player's line on the Clubhouse's honours board. The boss ball stays golf's, for everyone (`docs/design/m7-compendium.md` 6).
- **Interludes** between chapters, in Puttington: someone you counted turns up in town, a letter, a plaque.
- **Endings by volume, never a finale for the game.** Volume One ends with the first enumerator found and the old Census filed; later volumes each end their own arc; new chapters keep arriving with provinces, fairs and approved terrain (`docs/compendium.md`).

### 10.3 The storybook

- **The Census Book** in the passport: a page per province with the people met, the custom in a line, postcards taken there, the stamp, and the knacks the narrator noticed. Unfilled pages are blank, not locked.
- **Chapter openings** as a title page ("Chapter Three: In Which the Newcomer Is Mistaken for a Windmill Inspector"): a page turn, a drawn plate, one paragraph. Never on a hole.
- **A narrator**: the Ministry's archivist, third person, deadpan and fond ("The newcomer arrived on a Tuesday, which the Ministry considered presumptuous"). Never cheeky. People keep their own voices.

### 10.4 A soul

- **People who change** between chapters and remember your choices.
- **The town remembers**: the cottage and garden fill up, people you counted move in, benches get names.
- **Quiet moments** with nothing to do: a bench at dusk, the camper by the road, a letter.
- **Small stakes, not always kind ones**: a lost hat, a feud about a hedge the player may end up on one side of, a neighbour who simply does not like them, a lighthouse keeper who has never had a visitor.
- **Curiosity rewarded**: every province hides one odd thing, recorded in the book.

### 10.5 Writing rules

- Fit and tone as everywhere. The narrator is the Ministry, never cheeky. Townsfolk may be cheeky once in their set; the student and anyone who could read as a child, never.
- Every chapter works for a player who never putts.
- About 20 to 40 minutes per chapter, readable in one sitting or over several days; no step is locked to a real-world day.
- Lines in `src/lib/strings.js`, in English (the Spanish translation is being removed: `docs/remove-spanish.md`).

## 11. Provinces: packs, standing, papers

### 11.1 Province packs

Revised 2026-11-08 against `main` at `2aba16c`: a province's **place and people now belong to the province system**, so the RPG's pack holds only what the story and the RPG add.

| What | Owned by | Where |
| --- | --- | --- |
| The place: district, buildings, features, landmark, creatures | The province system | `src/game/districts/<id>.js`, or `src/game/district-generate.js` for every other province |
| The people: residents and keepers, frozen once released | The province system, resolved by the people registry | the district's `residents`, `src/people/registry.js` (`local:<province>:<id>`), words in `src/people/cast.js` |
| The places by kind | The story-places contract | `src/lib/story-places.js` (`docs/story-places.md`) |
| One view of all of it | The province registry | `provinceProfile(id)` in `src/lib/provinces.js` |
| **The RPG's pack** | Ministry Permits | `src/rpg/provinces/`: the **almanac** (custom, odd thing, pride, weather saying), the **chapter** (hand-written for the founding four, dealt otherwise: `docs/compendium.md`, section 3a), the **delegate**, the **champion**, the **flavour permit**, the **Provincial companion** (`docs/companions.md`), **photo subjects** and the **fish table** |
| Its shop collection | The economy | stored with the kit's release entry (`docs/economy.md`, section 4) |

For terrain approved after launch, the RPG's pack is dealt at approval and stored as `pack` beside the kit's `deal` (positions into append-only lists, never text, except the owner's hero lines), reviewed in the surveyor's office with the kit and the district. The founding provinces' packs are written by hand.

As built in milestone 7 (`docs/design/m7-compendium.md` 4.1, R1): packs for provinces after the founding four live in `PACKS` (`src/lib/chapters/packs.js`, main's side), one line each in approval order beside the terrain line, pinned by `tests/fixtures/packs-golden.json`; the eleven built-in frontier provinces are dealt first, in frontier order; the season's fairs have no chapter.

### 11.2 Standing

The Standing Track (section 5.2): stars there, the chapter, errands and favours there, and friendship with its residents. Shown on the map card and in the passport.

### 11.3 Travel papers

- Today, the frontier's three launch provinces open at 60, 120 and 180 stars, and each after them at 24 more (`unlockStars` in `src/lib/world.js`; `9 + 7k` when this was written, doubled with the six places), **and** only in the frontier's order (`worldState` in `src/lib/world.js`).
- **A second key**: the gate opens on enough stars **or** that province's papers, still in order. The order, the blocks and the append-only frontier list are untouched.
- **Papers are count-based** (owner, 2026-11-08): every chapter finished, anywhere, earns one set of papers, and each set opens the next locked gate in the fixed order; the first frontier gate needs the prologue plus one founding chapter. Told as the census moving outward (the Records Office issues the next papers when the Enumerator reports back), but no story-first player can be stranded by a province whose chapter or district is not ready yet.
- **Not bought**, with coins or merit.
- **An open gate stays open**, whichever key opened it, whether the layer is on or off and whatever is merged. Papers are worked out from chapters finished, so they cannot be lost or counted twice.
- **Holes inside a province are untouched**: they still open by playing. To check at build time: the car can reach a locked green; if not, no chapter step sends the player to one.

| Gate | Stars | Papers |
| --- | --- | --- |
| First frontier | 60 stars, about par on every founding and fair hole | Prologue and one founding chapter, about 40 to 60 minutes |
| Second frontier | 120 stars | Any one more chapter, about 20 to 40 minutes |
| Third frontier | 180 stars | Any one more chapter, about 20 to 40 minutes |
| Each after | 24 more stars | Any one more chapter, about 20 to 40 minutes |

The census is the slower, fuller road: a story, not a shortcut. Errands, pastimes and standing orders keep an RPG-only player busy at a gate.

On the map, with the layer on, the gate's dialog offers both keys ("The keeper wants 23 stars (you have 15), or an enumerator's papers, which the Ministry insists on honouring"); with it off, it is today's dialog. Code: `frontierOpen = frontierOpen && (stars >= unlockStars || papers.has(id))`; with no papers every gate opens exactly as today.

## 12. Friends, companions, home

### 12.1 Friendship

The heart of cozy belonging. The Friendship Track (section 5.2) for everyone in the register: the fixed cast, the Chronicle's residents, and every province's people and delegate.

**Friends in the Chronicle can leave, and the elderly can die** (decided for the town and for friendship, 2026-11-07; `docs/npc-engine.md`: the same town for everyone, endings included). The RPG keeps that true and kind: a departing friend writes (`lettersOn`: a farewell, then a postcard a week later), their keepsake stays in the garden, their friendship steps stay in the Census Book, and a friend who dies is remembered through the Chronicle's own remembering lines and the bench plaque. The player's own progress (merit, grade, standing, knacks) never goes down; relationships can (section 19.6); the town's lives go on. The fixed cast, province residents and delegates never leave. Gifts matter: each person loves two tags and is puzzled by one, and finding out which is part of the curiosity. What each step opens is in section 5.3.

### 12.2 Companions

**Choosing.** In the prologue the player is offered three animals and may ask for three more as often as they like, the same deal as the passport photo, and names it from three dealt names (no typed names). *(Superseded 2026-11-19, owner: the player picks the kind on the Register of Kinds, then its coat and a name; nothing is dealt. `docs/companions.md`, section 6.)* More kinds open with progress, and within an open tier the player chooses freely: no random draws, no boxes, nothing to buy.

**What may be a companion is a contract**: `docs/companions.md` (owner, 2026-11-07). Province and environmental creatures are never companions; companions are their own kind, in three classes.

| Tier | Opens at | Class and kinds |
| --- | --- | --- |
| Common | Grade 1 | Home animals: dogs, cats, rabbits, ducks, hens |
| Eccentric | Grade 5 | Home animals: a tortoise, a goat, an alpaca, a hedgehog |
| Provincial | Freeholder of that province | One per province, a whimsical exception in its spirit: a flamingo from Pink-Beak Atoll, a miniature moon cow from Lunar Dairy |
| Royal | Grade 15, or any champion beaten; fantasy creatures only by deep engagement (a volume finished, Freedom of a Province, a champion beaten) | A peacock, a swan; and the rare fantasy creatures (a teacup dragon), earned and never sold |

- Locked kinds show as silhouettes with what opens them.
- **An approved pool** (`COMPANION_POOL`), like citizens: the contract's rules, approved by the owner, append-only. Every companion is drawn at companion size, whatever its species.
- **Many at home, one along, or none.** Every companion lives in the garden. The player chooses one to come along, or leaves them all at home (owner's decision, 2026-11-07): staying home is always fine and never costs bond. The one along rides in the car's seat from the day it is adopted.

**The companion's role** (owner's decision, 2026-11-07): an **emotional anchor and a way to express yourself**. It does not need to *do* anything. No helper knacks, no finding, no carrying, no bonuses: nothing in the game is better or worse for which animal you chose, so a player picks the one they love. What it does is be there and react: it notices your ace, naps in the car, trots after you in town, is delighted when you come back after a week. The car is the RPG's reach and cargo; the player's knacks are its skill; the companion is who shares it with you.

**Raising.** The Bond Track (section 5.2): care, time along and play. Steps open expression only: tricks, accessory slots and their own pose in the ace celebration. Each companion's bond is its own.

**Mindful care counts** (owner's decision, 2026-11-07). Caring for a companion counts toward grade: each bond step earns merit, as a friendship step does. *How* you care is what moves the bond, three ways, all discovered and never labelled:

- **Their likes.** Each animal has a few, seeded and its own: a favourite treat, a game, a spot to be scratched, a time of day for a walk, a weather it loves (the duck and puddles after rain). Care it loves grows the bond much faster than care it only tolerates. Players learn likes from reactions (a wiggle, a purr, the heart when the bond truly moves), never from a list.
- **A gentle routine.** Doing something it loves at its favourite time on days in a row settles it, and the bond grows a little faster for the rhythm. A missed day loses nothing; the rhythm simply starts again.
- **Variety.** Feeding, brushing, play, a walk, a ride along, time in the garden: a companion whose days are varied over the week bonds faster than one who gets the same thing every day.

Autopilot care still gives a little; attentive care gives a lot. **Against grinding:** merit per bond step is generous for the first few companions and tapers after, so the third animal still matters and the fifteenth is for love.

**Care, without guilt.** Feed, brush and play: about thirty seconds, once a day per companion. **Care only ever gives**: bond, and the first time each day a small bonus. A companion is never hungry, sick, sad, lost or gone because the player was busy; away a month, they are delighted to see you. No reminders, no notifications, no countdowns.

**As built (2026-11-11, milestone 2, step 2.7):** Form C at home (three waiting, three others as often as asked, three names on file, the stamp), care (Feed, Brush, Play, three choices each, once a day each, one loved choice of each way per companion), Bond from mindful care, its steps paying Grade merit, and the garden's companions with their reactions and tricks. `docs/rpg-milestones.md` (step 2.7) has the details and what is not yet built.

**As built (2026-11-12, milestone 2, step 2.8):** Deliveries, the first pastime: the Post Office's round of three parcels and a fragile item, driven on the map in any order, paid 150, 200 or 250 by good time and care. `docs/rpg-milestones.md` (step 2.8) has the details.

**Back places (owner's decision, 2026-11-26, option b):** a stop at a back place (`<province>:3` to `:5`) is delivered at the green that holds it, the front place's (`greenIdOf` in `src/lib/green-ids.js`); the manifest still names the back hole. The map's ground resolves a back place to that green for its pin, its route and "Drive me to" (`src/game/overworld-ground.js`), and arriving there counts (`arrivesAt` in `src/rpg/pastimes/deliveries.js`). Dealt rounds are unchanged. A round dealt on or before 2026-11-27 (`BACK_LEGS_FIXED`) with a back place on it had a good time worked out without that leg: when it finishes it is judged against the longer of its own target and the good time worked out then from Puttington's gate with every leg (`needsFloor`, `finish`'s `floor`). Nothing is stored, so joining two copies of the record cannot undo it, and later rounds are judged against their own target.

**As built (2026-11-13, milestone 2, step 2.9):** progress made felt: the heart, the knack's sparkle, the stamp coming down, While You Were Out, the passport's booklet front and the Census Book, as section 5.4 describes. `docs/rpg-milestones.md` (step 2.9) has the details.

**Along for the ride.**

- In the car's companion seat on the map and at the player's heels in Puttington.
- **By the tee** on a hole, watching, if the player turns that on (a switch; off by default, since holes belong to the ball).
- **Always in the ace celebration**, beside the player's citizen and the cheering crowd; in the short cheer of an Ace on Appeal too.
- On phones one companion is in view at a time; the garden draws the rest only when the player is in it.

**Models.** Polyfork's animals are rigged (Sam has seen them). To confirm at build time, in a browser that can reach `polyfork.dev`: where their walk and idle clips come from (`clips.mjs` drives the humanoids; animals may carry their own) and their real sizes. Every companion has an understudy drawn from primitives until its model arrives, as every citizen does.

### 12.3 Home

> **Superseded in part (owner, 2026-11-10)**: the home is now its own screen with grid placement, three modes (Home, Arrange, Photo), visiting friends and house tours. The full design is `docs/home.md`; where it differs from this section, `docs/home.md` wins. The patch, the tags, the seeds and "nothing wilts" below still hold.

- **A cottage with a garden in Puttington's village**, given in the prologue: one of the single-storey village homes (`TOWN.village`), its front garden enlarged into a yard. Companions wander it like walkers; keepsakes, finds and furnishings stand in it. The town engine and models the town already loads; the single-storey rule holds.
- Confidants drop by; the bench by the gate is a quiet moment.
- ~~**Spots, not free placement** (owner, 2026-11-08)~~ Replaced by grid placement (owner, 2026-11-10; `docs/home.md`): the garden has fixed spots (by the gate, along the path, the bench, the pond edge, the shelf by the door, the fence), and the player chooses which keepsake or furnishing stands in each, from what they own. One thumb, tidy whatever is chosen, the same pattern as story places (`src/lib/story-places.js`). Visiting friends and wandering companions use the same spots ("Maple sat by the pond"). More spots open as the garden grows.
- **A vegetable patch** (owner, 2026-11-08): two or three beds, which are spots that take seeds. A plant grows over a few real days and **never wilts or dies**: no watering, nothing lost while away. Each plant carries a tag with its age ("Zucchini. Planted 23 days ago."), which visitors may remark on.
- **Every plant is a keepsake.** Once grown, the player may leave it standing as part of the garden for as long as they like, or pick it (a gift, a potluck dish, a giant-zucchini entry at the show). Picking is never required; a bed is used up only if the player wants it to be.
- **Seeds**: everyday vegetables and flowers (favours, gifts, the shop's rotation); one **oddity seed per province**, earned from its chapter or standing and never sold (a pink pineapple from the Atoll, a tulip that turns with the wind from the Canton, a sugar-glass shrub from Fondant Hills, a moon-pale pumpkin from Lunar Dairy); and one pun, the **tee tree**, which grows golf tees and is decoration only. A full patch tells where the player has been.
- **Age changes only the show plants**: zucchini and pumpkins keep growing, to a cap, while they stand; everything else only logs its age. The show still judges by temperament (section 13.1's rule): size is one taste among them, for the judges who like big things.
- **The garden grows** (owner, 2026-11-08): it starts with six spots and two beds. Each province's Freedom (its top standing) adds one spot in that province's style (a pink shell border from the Atoll, a windmill post from the Canton) with its oddity seed, so the garden becomes a map of the player's travels; the third bed opens at Grade 5. Spots are never bought.
- **Polyfork assets** (checked against the catalogue, 2026-11-08). Already there: a vegetable bed tile, a sprouting seedling (every plant's first stage), a seedling tray; carrot, broccoli, eggplant, corn, pumpkin crop and vine, strawberry crop, staked tomato, turnip, wheat, lettuce; daisy, dandelion, wildflower, sunflower, a pastel flowering plant, white clover, potted mums; for spots, the birdbath, a front-yard gnome, wheelbarrow, watering can, potting bench, compost heap, clay flowerpot, hanging basket, split-log bench, picket fence and gate, scarecrow. The pink pineapple, the moon-pale pumpkin and the sugar-glass shrub are recolours of the pineapple, the pumpkin crop and the faceted shrub, if their parameters allow (to check at build time). **To request from Polyfork**: a **zucchini** (the show plant, and the deliveries' prize zucchini; a zucchini left to grow is a marrow, so one model scales from palm-sized to enormous), a **tulip** whose head can turn, and a **tee tree**.
- **Later: an inside**, a small room scene, once the garden has proved the idea.

## 13. Pastimes (modules)

**Named pastimes** (owner's decision, 2026-11-07): `src/lib/activities.js` on `main` means *things outstanding at a place* (the gold cue on a building), so the RPG's deliveries, fishing and the rest are **pastimes**, in code (`src/rpg/pastimes/`) and in these docs.

Every pastime has the same shape (`src/rpg/pastimes/`): where it starts, what it seeds from the day (destinations, gnome spots, the fish table), the facts it reports, **outcome tiers rather than scores**, the knack it trains, and the companion helpers that apply. A new activity is one module plus its scene. Rules: started only by the player, one thumb, 30 to 90 seconds, leave any time without penalty, three.js for anything drawn in a viewport, no server, fit and tone as everywhere (nothing that harms an animal).

| Pastime | Where | Engine | What the player does | Days |
| --- | --- | --- | --- | --- |
| **Deliveries** (mail rounds and delicate deliveries, merged 2026-11-07) | Post Office, then the map | Map (car) | The day's run: ordinary parcels (how many: Boot; how far in good time: Engine) and a fragile item or two (the prize zucchini, a wedding cake, a grandfather clock) that reward a smooth drive (Driving; Tyres on rough ground) | 2 to 3 |
| **The car show** | The fair, the last weekend of each month | Town (the fair) | Three townsfolk judge the player's finish (section 13.1). Everyone leaves with at least Highly Commended; better rosettes give a decal and a garden keepsake; judges who like the car warm to the player. A rival may enter | 2 |
| **Gnome census** | Town and map | Town, map | The day's hidden gnomes, the same for everyone, laid out like the lost balls | 1 |
| **Postcards** | Anywhere | Town, map (the ace postcard's snapshot) | Photograph each province's subjects for its page of the book | 1 to 2 |
| **Townsfolk favours** | Town and provinces | Dialogue sheet | Storylets: choices and fetching | Mostly writing |
| **Fishing** | Puttington's pond, later a pond per province | A small scene in the town engine | Cast, wait, a timing tap; catch, admire, photograph and release, or a lost ball, a boot, a rubber duck | 3 to 4 |

### 13.1 The car show (settled 2026-11-07)

- **When**: the last weekend of each month at the fair, apart from the new province on the 1st and the ballot from the 8th to the 15th.
- **The judges**: three townsfolk, chosen from the town that month (seeded, the same for everyone). Each judges the player's **finish** by their **temperament**, their fixed tastes: proper judges like polish and a tidy trim, mischief judges like loud paint and decals, sunny judges like the companion in the seat, shy judges like something quiet and well kept, prickly judges are hard to please and mean it when they are.
- **No losing.** Everyone leaves with at least Highly Commended. Better rosettes give a decal and a keepsake for the garden. The convertible's finish counts double.
- **Judges who like the car warm to the player** (a heart). A rival may enter, as one of their non-golf challenges.
- **Taste decides, Regard colours** (owner's decision, 2026-11-07): the rosette comes only from how the finish meets the judges' temperaments, never from how they feel about the player, so it is not a popularity contest and a cool relationship never costs a rosette. Regard shows in their words: a friend is warm ("Lovely as ever. And the duck looks very well."), a cool judge curt ("Adequate. Next."), with the same rosette. Players can read the judges and dress the car for them.

### 13.2 Fishing (settled 2026-11-08)

- **A fish log, tied to where and when.** Each pond has its own small table, about six fish. Which bite depends on what the game already knows: the season and the weather (`src/lib/clock.js`, the weather system). A Drizzle Perch bites only in the rain; a Moonlit Minnow only in the fog. No fish waits for a time of day (owner, 2026-11-27: the town keeps one fair afternoon). Seeded by the day, so everyone shares the same fish, as they share the daily hole. Every fish photographed goes on its province's page of the Census Book.
- **Bite rhythms.** Each fish nibbles in its own pattern before it bites (twice then a pull; three teases then a wait). The player taps on the real bite: one thumb, knowledge over reflexes. A fish caught once has its rhythm written in the log, so it can be recognised next time. The Angling knack widens the tap window.
- **A miss is never a loss.** The fish swims off ("It'll be back tomorrow, looking pleased with itself.") and the player may cast again at once. Every fish goes back.
- **Puttlandia's own species, on real bodies.** Every fish is an invented species with a comic name and a naturalist's note ("Shy. Disapproves of loud hats."), built from a Polyfork body recoloured and resized: koi for Puttington's pond, the reef fish (chromis, angelfish, tangs, cardinalfish, grouper) for Pink-Beak Atoll's lagoon. Three or four bodies make a pond's six. **One real exception**: the coelacanth, the legendary catch at one pond ("Thought extinct. The Ministry has a form for it.").
- **Where**: wherever a district has a `water` spot (`src/lib/story-places.js`), read from the contract, never special-cased: Puttington's pond, Pink-Beak Atoll's lagoon, Windmill Canton's millstream. A generated pond's six are dealt from the province's look and name.
- **Hazard's Waters** (owner, 2026-11-08): the nation's shared waters on the world map, belonging to no province: a big lake, **the Duckway** (the river the Great Duck Race follows from the Canton's millstream to the Atoll's lagoon), perhaps a stretch of coast later. Reached by car; fished from a jetty or the bank; home to the rarest fish, the coelacanth among them, so no province hoards the best catch. Named for Barnaby Hazard, the Far Rower (`docs/compendium.md` 2.2). **World truth, owned by the world map**, not the RPG: the RPG only reads them.
- **About 1 in 3 generated provinces get water** (owner, 2026-11-08): the province engine deals a pond or stream, as a `water` spot, so fishing appears there without RPG changes. Province work, handed to the province session.
- **Junk**: a lost ball, the rubber duck, and a boot if Polyfork has one.
- **A fishing competition** may come in Volume Three (owner, 2026-11-08), if it fits that volume; otherwise at most a rival's challenge.

### 13.2a Postcards (settled 2026-11-08)

- **Subjects plus moments, with framing tiers.** Each province has a few subjects; some exist only at a time or in a weather (the windmills at dusk, the flamingos in the rain, the rocket under a full moon), from the same season, time and weather checks as the fish table. A photo is graded on framing: Postcard, Fine Postcard, Picture-Perfect. Never a fail, only a nicer card.
- **Where subjects come from**: the story-places contract, so nothing is special-cased: every province's landmark, its lookout or gathering place, and a resident at work; hand-written moments for the four founding provinces; one dealt moment (from its weather and time) for a generated province.
- **Use**: the best postcards fill the province's page of the Census Book and may be given as gifts; a friend may pin one up at home.

### 13.2b The gnome census (settled 2026-11-08)

- **Gnomes are characters, never people.** A cast of about 20 to 30 named gnomes, each with a pose ("Gnome reading a newspaper", "Gnome pretending to be a mushroom"), moving between spots from day to day, the same for everyone, laid out like the lost balls. A gnome not met before goes on the gnome page with a deadpan Ministry note ("Registered. Purely decorative. Under review.").
- **Objects, like statues**: gnomes never speak and are never companions (the Companion Contract; creatures and objects have no dialogue).
- **A running mystery** (owner, 2026-11-08): who keeps moving them is never answered. It may turn up in the Gazette and in a monthly chapter, never resolved (`docs/compendium.md` 2.1).

### 13.2c Townsfolk favours (settled 2026-11-08)

- **Favours are how people ask for what the player already does**; no new mechanics. A favour is a template (who, what they want, a line of thanks) filled from the person's tags: a photo of the windmills at dusk (postcards), a sunflower (the garden), a pie run to the Lock Keeper, don't tilt it (deliveries), news of a Drizzle Perch (fishing), or a small choice ("is the hedge over the line?": the side that loses cools a little). Hand-written people have a few written favours; everyone else has templated ones.
- **A finished favour warms the person** (the heart). Everything the pastimes already give still applies.
- **Gentle rules**: no timers (a favour waits until done or declined; declining costs nothing); **at most three open at once**; new favours dealt by the day, the same for everyone, and picked up only by talking to someone.
- **Now and then, a chain** (owner, 2026-11-08): a person has a problem, needs a thing, and the thing leads on: X needs a hammer, Y has one but needs something from Z, and so on.
  - **Three or four links at most**, each a different person, **following the social web**: Y is someone X knows, Z someone Y knows (`tiesOf`), so a chain walks the town's real friendships and may cross into provinces the player has opened.
  - **Rare**: about one a week, dealt the same for everyone; it counts as one of the three open favours.
  - **The Docket shows it as a short line of faces**, so the player always knows who is next. Nothing is lost or timed; it can be left and picked up again.
  - **The payoff escalates for comedy** ("The hammer was to hang a picture. Of a hammer."). The first person gets their thing; everyone along the chain warms a little; the last link gives a small keepsake.

### 13.3 Assets to request (compiled 2026-11-08)

Checked against Polyfork's catalogue and kit list on 2026-11-08. **Already there, no request needed**: the Cozy Farm kit (duck, chicken, farm dog, goat, pig, sheep, cow), cat, rabbit, owl, fox; koi and the reef fish, the coelacanth; vegetable bed tile, sprouting seedling, the vegetables and flowers in section 12.3; birdbath, garden gnome, wheelbarrow, watering can, potting bench, compost heap, flowerpot, hanging basket, benches, fences; the Campground & Lake kit, lake dock, harbour jetty, rowboat, propped fishing rod, tackle box; the Office kit, filing cabinet, paper stack; pie, bottle, hand bell, picnic table, flamingo pool float.

**Kits to request**

| Kit | Pieces | For |
| --- | --- | --- |
| **Garden & Allotment** | Zucchini (long, dark green, scales from palm-sized to enormous: the most needed), a tulip with a separate head, a tee tree, pumpkin and zucchini at growth stages, trellis, seed packets, a potting shed, cloche, string-line row markers, plant labels | The garden and patch (12.3), the zucchini show, the prize zucchini delivery |
| **Village Fair** | Rosettes (several colours), a trophy, bunting, a judging table with a tablecloth, a marquee, a long trestle table with benches, lanterns and string lights, a cake stand, a big chili pot, show-entry cards | The car show (13.1), the zucchini show, the cook-off and the Long Table, race day, the shelf's rosettes |
| **Garden Gnome** | One gnome body with many poses or props (newspaper, fishing rod, mushroom hat, wheelbarrow, binoculars, a tiny suitcase) | The gnome census's cast of 20 to 30 (13.2b) |

**Single assets to request**

| Asset | For | Fallback |
| --- | --- | --- |
| A fishing float (bobber) | Reading bite rhythms (13.2) | Built from primitives |
| A boot | Fishing junk | Drop it |
| A tortoise, a hedgehog, an alpaca | Eccentric companions (12.2) | Wait for the catalogue |
| A peacock, a swan | Royal companions | Wait |
| A teacup dragon (tiny, gentle, rounded) | The first Royal fantasy creature | Wait; Dragons Lair (in production) may help |
| A flamingo (the bird, not the float) | The Atoll's Provincial companion | Wait |
| Keepsake props: a big old key, a picture frame, a buoy, a sash, a satchel, a pencil, a jar, a rubber stamp and ink pad, an envelope, a postcard | The garden shelf, Volume One and Two rewards, the Ministry's forms | Simple stand-ins from primitives |

The miniature moon cow is the Cozy Farm cow, recoloured and at companion size; the pink pineapple, moon-pale pumpkin and sugar-glass shrub are recolours if their parameters allow. Possibly a lake kit for Hazard's Waters, if Campground & Lake falls short.

Later candidates: the country rally (a route across provinces against your own ghost; Engine, Tyres, the wedge's trait), green-keeping (a mower on the map), the Gazette's daily form (a small logic puzzle), windmill repairs (turn cogs until it runs).

## 14. Fresh and consistent, by design

- **Seeded by date**: everyone shares the day's errands, gnomes, mail and fish, as they share the daily hole.
- **No repeats** until a pool is used up for that player: the rotation the townsfolk's lines already use (`src/lib/chatter.js`).
- **Context**: the day's event, the season, the time of day and how the player is doing choose between a storylet's variants, so the same scene reads differently on Windmill Friday at dusk.
- **Golden outputs**, like `tests/golden-holes.test.js`: fixed seeds whose storylets, generated packs and fish tables are pinned, so a change that alters content is deliberate.
- **Lints in `npm test`**: the voice rules, fit and tone word lists, line lengths, no emoji, every slot fillable, every step reachable from facts the game reports, every golf step with a non-golf alternative, no RPG gate on golf content, every Catalogue id and Track step real.
- **Append-only ids** for the Catalogue, companions, people and provinces, like the frontier and the name lists.

## 15. The save

Every field gets its sanitize and merge rules and a test in the same change, as `AGENTS.md` requires.

| Field | Merge |
| --- | --- |
| `ministry: { on, at }`, unset until the invitation is answered | Latest wins |

**As built (2026-11-10, milestone 2):** one field, `ministry` (save format 3), holds the layer's whole record: the answer (latest wins), the invitation's day, the Ledger, the quests begun (the copy further along), letters (union). `src/lib/ministry-record.js` cleans and joins it, shared code so the save keeps it with the layer off. The table below stays the plan for the fields to come.

| Field | Merge |
| --- | --- |
| The Ledger: a set of fact keys | Union; daily keys kept 400 days, the rest kept. Facts already stored elsewhere (golf counters, `welcomed`, lost balls, Chronicle facts) are read, never copied |
| Grade, standing, friendship, bond, knacks, papers | Derived from the Ledger and golf counters; nothing stored |
| Coins balance | Golf `coins` counters + rewards from collected keys − per-device `spent`, summed; clamped at zero |
| Things held (Catalogue) | Per-device gained and used counters, summed |
| Permit and car stat levels | Per-device purchase counts, summed, capped at 3 |
| Charges used | Per-device `used` by day, last two days kept, summed |
| Quest step counts | Per-device counters, summed |
| Quests collected | Set, union: rewards come from the key, so collecting on two devices pays once |
| Dialogue choices, wallet, tracked quests, companion along, accessories worn, garden layout, tee seat switch | Latest wins |
| Companions adopted | Set of `{ kind, name parts, day }`, union |
| Telemetry | Existing rows gain survey flags, dispensations and strokes as swung |

Strokes as swung are kept beside strokes on the card, so the robot is calibrated against what people did.

### 15.1 The Ledger, revisited (proposed 2026-11-08, for the owner's review)

**As built (2026-11-10, milestone 1):** `src/rpg/ledger.js`, pure and not yet in the save (the save waits for the format guard, `docs/rpg-milestones.md` R4). One change from the proposal: a subject is a place in **each device bucket's own name table**, not in shared registry lists, since people, places and items come from many registries; the table is rebuilt at each fold, so it never grows past what is still counted. Kept day by day for 30 days, then per month for 3 months, then as lifetime totals. After the independent review (2026-11-10): two copies of one device's bucket (two tabs, a restored passport file, the account's copy) are joined row by row keeping the larger count, after folding both to the same day, so neither is lost and nothing is counted twice; stored data is cleaned so nothing in it can make a read throw, with counts capped; a ledger from a newer format reads as empty; memories keep the order they were made. Measured: a keen player's two years is about 21 KB (30 KB across two devices), against about 2.2 MB as one record per event; `tests/ledger.test.js` holds it under 64 KB and 100 KB.

**The problem.** As first designed, every fact is a short text key kept in a set (`2026-11-06|talk|angler`), daily keys for 400 days. A keen player files perhaps 30 to 60 facts a day: after a year that is 10,000 to 20,000 keys, about 0.4 to 0.8 MB as text. The save is synced whole to the account and copied into every passport file, and a phone's storage for the site is about 5 MB in all. It would work for a year and then quietly become the heaviest thing in the game.

**The answer is three ideas, in plain terms.**

1. **Keep what it means, not every time it happened.** Most facts only matter as a count or a "first" ("talked to the Angler: 41 times, first on 6 November"). So facts are kept in full only for the last 30 days, then folded into a monthly summary per kind and per subject: counts, the first day, the last day. Tracks and unlocks are worked out from the summaries plus the recent days, exactly as before. Merging stays safe: a month's summary is made per device, like the golf counters, and summed.
2. **Keep the memorable moments by name, but only a few per person.** Callbacks ("You said you'd never seen a cow on the moon") need the actual choice. Each person keeps their last eight remembered choices; story facts (chapters, volumes, keepsakes earned, firsts) are never folded or dropped. These are the facts that make the game feel like it remembers, and they are small.
3. **Write it compactly.** Instead of words, a fact is a few small numbers: the kind (a number from an append-only list, like the name lists), the subject (a number from the registry or the Catalogue's lists), and the day (days since launch, so 3 digits rather than 10 characters). Written as short tuples, a fact takes about 8 to 12 characters instead of 30 to 40.

**What that buys.** A heavy player after two years: about 30 to 60 KB for the whole Ledger, against about 1.5 MB as first designed. Sync, the passport file and the transfer link stay quick; the 9,000-character link keeps working much longer.

**The full history, if a player wants it.** The passport file (`src/lib/passport-file.js`, "Save a copy") already exists. It gains an optional **archive**: before facts are folded, the day-by-day record is kept on the device in a separate store, and "Save a copy" can include it ("with my full history"). Restoring an archive puts it back on the device for the record's sake; nothing in play needs it. It is a keepsake, not a backup the game depends on.

**Rules that keep this safe.**
- Kinds and subjects are numbers into **append-only lists** (as `name_parts` already is), so an old save always decodes.
- A budget test: a simulated two-year heavy player's save stays under 100 KB, the Ledger under 64 KB.
- Folding is deterministic and repeatable: folding the same days twice, or on two devices, gives the same summary.
- The format has a version number from the first day, so it can change later with a migration rather than a guess.

## 16. What changes in the code

Against `main` at `f09c376` (2026-11-08), after the refactor, the districts, the founding casts and the social web.

| Area | Change |
| --- | --- |
| `src/game/physics.js`, `generator.js`, `caddie.js`, `version.js` | None |
| New `src/rpg/` | Ledger, Tracks, Catalogue, facts, quest engine, storylets, generators, province packs, pastime modules, `regard.js`. Pure, tested, a dynamic import behind the flags |
| New `src/lib/flags.js` (shared) | One flag service: the ads flag moved in, the Ministry build flag and preview beside it |
| New `src/lib/facts.js` (shared) | `reportFact` and the facts vocabulary (section 9.1), reported by golf, the town and the economy |
| New `src/lib/places.js` | `pickPlaces`, as designed in the refactor plan (4.9 step 6) |
| `src/lib/unlocks.js`, `player-stats.js` | New rule kinds (papers, grade, friend); the Ledger's derived numbers as stats |
| `src/lib/player-day.js`, `src/dialogue/context.js` | Today's RPG errands and letters; Ledger tags. Both only with the layer on |
| `src/lib/round.js` | Dispensations on the card, Ace on Appeal, strokes as swung beside strokes on the card |
| `src/dialogue/engine.js`, `src/chronicle/lens.js` | Unchanged: the RPG uses `speak` offers and the lens as built |
| `src/people/web.js` | Built (`docs/social-web.md`); the RPG reads `tiesOf`, `feudsOn` and `temperamentOf` |
| `src/rpg/compendium/` | The volume engine, the volumes as data, the dealt monthly chapters (`docs/compendium.md`) |
| `src/rpg/companions/pool.js` | `COMPANION_POOL` under the Companion Contract (`docs/companions.md`) |
| `src/lib/story-places.js`, `story-roles.js` | Built; the RPG appends story needs and casting needs |
| `src/lib/provinces.js`, `src/game/districts/` | Built; read through `provinceProfile` |
| `src/economy/` | Built with the economy (`docs/economy.md`), before the RPG's Catalogue and prices |
| The owner's desk (`src/routes/surveyor.jsx` and its parts) | Stage 3: the story section, the Ballot box, the volume card, companion candidates |
| A test | No file outside `src/rpg/` imports from it, except the flag-gated loader |
| `src/lib/approved-terrain.js`, `province-kit.js`, `surveyor.js`, `src/routes/surveyor.jsx` | `pack` stored beside `deal`, reviewed together |
| `src/lib/garage.js`, `cosmetics.js`, `src/lib/game-data/` | Car stats and parts; the Catalogue extends the cosmetics list |
| `src/game/hole/overlay.js`, `hole/celebration.js`, `src/game/ace-parade.js` | Survey drawings; the companion by the tee and in the ace. No physics |
| `src/game/overworld/` (`car`, `places`, `labels`) | Car stats and traits (layer on only), the companion seat, quest pins, deliveries, gnomes, postcards |
| `src/game/town.js`, `town-layout.js`, `src/game/town/` | The cottage and garden, companions, the fishing scene, markers, the `"talk"` camera mode (`town/camera.js`) |
| `src/components/game/play/` (`Hud`, `ResultSheet`) | Wallet strip, dispensation button, permits filed, quest ticks, the promotion letter |
| `src/components/game/town/` | `RecordsOffice` (permits, the invitation), `PostOffice` (the daily stop, the Docket, collections), `Garage` (the parts bench), `ProShop` (stock), the dialogue sheet, the garden |
| `src/components/game/world/` (`cards`, `Legation`) | The province card (standing, chapter, champion), the gate's two keys; delegates at the Legation |
| `src/components/game/passport/` | Grade, coming up, standing, the Census Book, the Docket, companions |
| `src/lib/world.js` | `worldState` takes papers, through the unlock rules |
| `src/lib/save.js` | The fields in section 15, each with sanitize, merge and a test |
| `src/components/game/SettingsSheet.jsx`, `src/lib/settings.js` | "Ministry Permits: On / Off", "Companion by the tee" |
| `src/lib/holes.js` | `&d=` on challenge links |
| `src/lib/strings.js` | Every new line, in English |
| `AGENTS.md`, `docs/player-data.md` | A Ministry Permits section; the needling rule (section 20, question 3); new save fields in the player-data tables |

Entities, server code and the Free-plan rules are untouched.

## 17. Build order and cost

Revised 2026-11-08 against `main` at `f09c376`. Built last, behind its flags.

**Already on `main`, which the RPG no longer has to build**: the refactors and shared services, the walkable
districts and their casts, the province registry, story places and roles, the social web, the activity cue.
**Before the RPG starts**: the economy (`docs/economy.md`: the Catalogue, prices and the shop live there) and the
owner's desk stage 1 (`docs/owners-desk.md`, in progress).

| # | Work | Days |
| --- | --- | --- |
| 1 | The flags (section 3.3), save fields, on/off switch, invitation; the one-way import test | 2 |
| 2 | Ledger (reading `playerStats`), Tracks, new rule kinds in `ruleStatus`, the RPG's Catalogue kinds in the economy | 2 |
| 3 | Quest engine, facts, storylets as `speak` offers, generators, lints and golden outputs | 4 |
| 4 | Docket, dialogue sheet, Post Office as the daily stop with `lettersOn` | 2 |
| 5 | Permits: survey permits on the overlay layer, the wallet, the Records Office | 3 |
| 6 | Dispensations through `scoreCard`, Ace on Appeal, `&d=`, telemetry | 2 |
| 7 | The car: stats, traits, parts, the Garage's parts bench, passengers | 3 |
| 8 | Province packs (almanac, delegate, champion, flavour permit, Provincial companion), standing, count-based travel papers, delegates at the Legation and their postcards | 3 |
| 9 | Regard, rivals and gifts on the social web; the hearts and sparkles | 3 |
| 10 | Companions: the pool under the contract, choosing, naming, mindful care, along or at home, the tee seat, the parade spot | 6 to 8 |
| 11 | The cottage and garden | 3 to 4 |
| 12 | `pickPlaces`, then pastimes: deliveries, passenger rides, the car show, gnomes, postcards, fishing | 7 to 10 |
| 13 | The Compendium: the volume engine, dealt monthly chapters (decks, almanacs, beat cards), the compendium checks | 5 |
| 14 | Volume One: the prologue, four founding chapters, the finale, written and checked | 5 |
| 15 | The owner's desk, stage 3: the story section, the Ballot box and the Gazette ballot, the volume card, companion candidates | 3 |
| 16 | Champions as epilogues, on the championships already built | 1 |
| 17 | Promotion letter, passport, the Census Book, strings, checks at 390x844 and 320x568 | 3 |

**About 56 to 63 days.** Districts, casts, places, roles and the web are done, so packs and Regard shrank; the
Compendium, Volume One's writing, the desk's story stage and the car show are new. Conversations (section 19.4) are
a further 6 to 8 days (settled 2026-11-08). Volume Two is written for its spring, outside this count.

## 18. Monthly provinces (the peer plan on `generator-next`)

`docs/monthly-provinces.md` (draft, commit `acd8347`): one new province a month, arriving at the Welcome Gate open to everyone, settling onto the frontier at month's end, framed as a citizenship application (visa stamp, the boss hole as its hearing, a naturalisation ceremony). Its five questions for the RPG layer, answered:

1. **Who is the player?** The Newcomer, appointed Enumerator to the Crown: a citizen working for the Ministry. The citizenship framing fits as written, and it rhymes: the player was once the newcomer nobody could file; now they welcome newcomers. With the layer on, the arriving province's chapter **is** its census: the enumerator counts the new province while the hearing is under way.
2. **Does the RPG track time?** It has one daily rhythm (the day turns at UTC midnight) and no step locked to a calendar. The release queue is the RPG's calendar for arrivals: an arrival's chapter, delegate and storylets open the day it docks. **The month should turn at UTC midnight on the 1st**, like the daily hole, not on the device's local date, so everyone sees the same arrival at the same moment. A chapter is never closed by the month ending: someone who arrives later plays it later.
3. **What does presence earn?** Agreed: cosmetic only. Presence is a fact in the Ledger (`presence|<province>`), shown as the visa stamp on that province's page of the Census Book, a "welcomed in person" line in the passport, and a small keepsake for the garden. It never feeds a Track, never opens a companion, friendship, permit or chapter, so missing a month costs nothing but the souvenir.
4. **Who writes each province?** Split by owner, one release-queue entry each: the kit engine owns the name, terrain, holes, boss name, ball and Gazette copy; the RPG owns the province pack (section 11.1): almanac, residents, delegate, chapter. Packs are generated from the kit's tags and the province id, so every arrival has one on day one; the owner reviews kit and pack together in the surveyor's office before release, and a hand-written chapter can replace the generated one at any time.
5. **Does a settled province keep a role?** Yes, permanently. Its delegate joins the Legation and visits Puttington (see the three answers below); its residents stay befriendable; its standing Track keeps going; storylets draw from every province ever settled. Nothing becomes scenery.

**Three things to settle between the two plans**

- **Out-of-order openings.** "Anyone who played it during its month keeps it open" means an open province can sit beyond locked ones on the frontier. `worldState` must allow a province open by presence regardless of the chain, and travel papers (section 11.3) are then issued for **the next locked province in frontier order, skipping any already open**. Both plans' tests should cover it.
- **Words.** The visa stamp (visiting an arrival) and travel papers (a second key to a settled gate) are different things and must stay visibly different in the passport and the Census Book. The Welcome Gate is not a toll gate: it is never locked.
- **The hearing is golf.** The boss hole as the hearing stays golf content for everyone, consistent with "the champion is an optional golf epilogue" (section 10.2). With the layer on, the census chapter runs beside it; neither waits for the other.

**Settled with the peer plan (commit `9a28e57` on `generator-next`)**: all four points are in it. A province is open if stars reach it in order or the player welcomed it in person; the map shows every open province plus the next two locked; papers go to the next locked province in order, skipping open ones; the month turns at 00:00 UTC on the 1st; the visa stamp and papers look different; the Welcome Gate has a gatehouse whose barrier is always up.

**Reaching a welcomed province with no open road** (raised by the peer session). The RPG layer's preference: **the coach, carrying the car.**

- **Coach, not transit lanes.** Driving through a locked province would undercut what locked means and what travel papers are for, and would put its lost balls, gnomes and postcard subjects in reach before it opens.
- **The car goes on the coach.** The car is half of the RPG layer (its stats and traits, the companion seat, deliveries, passenger rides, gnomes and postcards on the map). The delegation's coach is a car transporter: it sets the player down **with their own car** at the welcomed province's road, where they drive freely; its borders with locked neighbours stay toll gates, dead ends as now; the booth brings them back.
- **Only while there is no road.** Once stars or papers open the provinces between, the road joins up and the coach stops serving that province ("The delegation's coach has been retired. The road is open."). The map stays a place you drive, not a menu of fast travel.
- **Reachability is one function.** Every RPG generator that picks a destination (deliveries, storylets, passenger rides, gnomes, postcards) uses the same reachability as the map, coach links included, so nothing ever sends a player somewhere they cannot get to. Daily errands, which are the same for everyone, take their destinations from places open to everyone (Puttington, the founding provinces, the fair, the Welcome Gate); storylets for one player may use any place that player can reach.
- A coach ride is not driving: it does not feed the Driving knack or a delivery's time.

**Status on `main` (`8afd21a`, updated below)**: arrival, settling, the Welcome Gate, `welcomed`, `reachOf` with the coach carrying the car, and the championships are built. **Updated at `01cd1bc`**: the Legation exists as a building beside the Welcome Gate (`Legation.jsx`), listing the provinces visiting and on their way. Not yet built, and owned with this layer: the delegates living there and talking, the province pack in the release entry and the surveyor's office, and the visa stamp on the Census Book page.

**Three questions from the monthly-provinces and NPC work (answered 2026-11-06)**

1. **Is a resident pack generated once and stored, so a released province never changes?** Yes. A pack is generated when the owner approves the release in the surveyor's office, reviewed together with the kit, and **committed as data in the repo** (like `src/lib/approved-terrain.js`), never regenerated. It stores ids and indices, not text, the way names do: each resident's pool body, look knobs, name indices, tags, quirk and template ids. Seeding alone is not enough: as the NPC engine doc points out, a pick of `hash % list.length` silently changes when a list grows, so a regenerated pack would rename people a player has befriended. A golden test pins every released pack. Generator changes only ever affect packs approved after them. Hand-written replacements are a deliberate edit of the stored pack.
2. **Where do monthly delegates live in Puttington?** Not in the Big Loop: its last two free plots are now the Lodging House and No. 1 Loop Lane, and the Lodging House's rooms belong to the Chronicle's rotating residents, while delegates are permanent fixed cast and arrive at twelve a year forever. So they live in **the Legation**, a building beside the Welcome Gate's gatehouse, where every province arrived. Tapping it lists every delegate in residence and lets the player talk to any of them. Puttington sees them as **visitors**: a seeded two or three a day walk the loop, chosen first from those the player's Ledger cares about (a friend, an open quest) and the province arriving this month. The town grows in story without growing in models on screen, and the phone budget holds. This replaces "its delegate moves to Puttington" above: the delegate joins the Legation and visits Puttington.
3. **Can a latecomer's chapter start through the delegate before they can reach the province?** Partly. Once a province has settled, its delegate offers **a prelude** to anyone with the layer on, reachable or not: meeting them at the Legation, hearing about home, and one favour done in Puttington. It feeds friendship with the delegate and the Ledger, and teases the province. The **chapter itself** (arriving, meeting its residents, its custom, being counted) waits until the province is open by stars, papers or presence, because its steps happen there. The prelude never issues travel papers, so papers stay in frontier order.

## 19. Conversations (settled 2026-11-08)

**Settled** (owner, 2026-11-08, after a last review against the second social-web pass): the camera, the hub of topics, manners, memory, the web and tension, as below. Mocked up in boards 10 to 13. Section 19.6 adds tension, at the owner's request.

Two parts: how a conversation **looks** (the camera), and how deep it **goes** (the conversation engine).

### 19.1 Two camera languages

| | Golf (a hole) | The RPG (with the layer on) |
| --- | --- | --- |
| Purpose | Read the course | Be with someone |
| Height | High three-quarter, over the lane | Eye level, about 1.5 m |
| Lens | Wide, everything in view | Long and close (a narrower field of view from further back), so faces fill the frame and the background softens |
| Movement | Follows the ball, quick | Slow ease in and out, about 0.6 s, no sway |
| Who is seen | The ball; the citizen only at an ace | The citizen and the person they are talking to |

The hole's camera never changes: holes belong to the ball, and no conversation ever happens on one. With the layer off, a tap on a townsperson is today's speech bubble and nothing else.

### 19.2 The conversation shot

The town camera already frames a scene for one purpose: the citizen chooser (`"choose"` in `src/game/town/camera.js`, with insets for the chooser's title and panel). A conversation is a third mode, `"talk"`, built the same way:

- **Walk up, turn, frame.** The citizen walks to a speaking distance (about 1.6 m), both turn to face each other (`turnTowards` already turns a townsperson to the player), and the camera eases into a **two-shot over the citizen's shoulder**: the other person's face in the upper part of the screen, the dialogue sheet over the lower 40 percent (insets, as for the chooser).
- **One steady shot.** The camera holds on them for the whole conversation, replies included. (A reverse shot onto the player's own citizen after each reply was built and dropped: the owner, 2026-11-30, found the cut back and forth too quick, and the player needn't look at their own face. The engines still accept `shot: "reverse"`; nothing asks for it.)
- **Picking a side.** The camera chooses the shoulder (left or right) with a clear line of sight, tested against the same footprints the town's tests use; failing both, a slightly higher angle.
- **The world keeps going.** Walkers keep walking (and step round the pair), the weather keeps falling, the light keeps its hour. During the shot the fog draws in a little: a cheap stand-in for a blurred background, with no post-processing.
- **Faces.** Bodies with an `expression` knob (surveyed in `src/chronicle/looks.js`: neutral, warm, stern, weary, alert, squint) take one for the conversation's mood when it opens and when the mood turns, not on every line (each rebuild is 10 to 30 ms). Gestures come from `src/game/pose.js`, which already poses arms for the ace parade: a wave hello, a shrug, a point towards a place, hands on hips. Heads turn to whoever is speaking.
- **Leaving.** Goodbye, a tap outside the sheet or Back eases the camera back to exactly where the walk camera was, with the player's own turn and zoom kept.
- **Calm camera and reduced motion**: cuts, no easing, no reverse shot.
- **Phones.** A close shot shows less, so it is cheaper; walkers outside the frame can be held still. If the person's model has not loaded yet, the shot stays at a medium distance, so a primitive understudy is never seen close up.
- **In 3D wherever people stand**: Puttington and every province district (the founding casts stand in 3D, `docs/founding-casts.md`), through the same town engine. The homes round the Big Loop speak from indoors (the shot frames the front door, its window lit). Only people on the world map, at the Legation and in letters use the dialogue sheet with their portrait (`CitizenPortrait.jsx`), since the map has no people up close.

**Conversations are opt in** (decided). A tap on anyone is always today's speech bubble, said by `speak`. With conversations on, the bubble carries a small **Chat** button (44 px, also reachable by keyboard and named for screen readers), and only that opens the conversation shot. An envelope over someone says they have something for the player, but nothing opens by itself and walking past never stops the player. Friendship counts a chat the player chose to have, never a bubble.

To check at build time, in a browser that can reach `polyfork.dev`: how Polyfork's faces read close up (bodies are under 4,000 triangles), and the shot's lens and distance at 390x844, 320x568 and on a desktop.

### 19.3 The conversation engine

Deep conversations that stay cheap to write come from **state, not from tree size**. A hand-written tree that branches at every reply grows past what anyone can write or test; instead every conversation is a short scene, and depth comes from what the game remembers and who else hears about it.

**Where it lives.** `src/dialogue/conversation.js`, beside `speak` in the dialogue engine, pure and tested, behind the conversations flag (section 3.3); the NPC work and the RPG share it. Its data comes from the RPG (quests, storylets, the Ledger) and the Chronicle (news, tastes, hobbies). With the layer off nothing calls it. Its lines pass the same voice checks as every other line (`src/dialogue/voice.js`).

**A conversation is a hub with topics.** It opens with a greeting that fits the moment (time of day, weather, what the player last did, how well they know each other), then offers three or four topics as replies. Topics come from data, so every conversation is different:

| Topic | Comes from |
| --- | --- |
| A quest or storylet they have for you | The quest engine |
| Their news | The Chronicle (`ledgerFacts`, `personalPaper`): a new hobby, a birthday, a neighbour moving in |
| Someone they know | The town's social web (below) |
| A place | Their province, a place they love or are puzzled by, somewhere the player has just been |
| Something the player did | An ace, a championship, a chapter finished, a companion adopted |
| A gift | Something the player holds that they would like (tags) |
| The weather, the season, the day's event | `contextOn` |
| Goodbye | Always |

**Replies have a manner, unlabelled** (decided 2026-11-07). Each reply is warm, curious or wry, or now and then cheeky, in the data only: the sheet never labels it, so players choose what feels right rather than what scores. People remember the manner as well as the choice; a person who likes wry answers warms faster to them. **Charm and live feedback** (settled 2026-11-07): Charm sometimes adds a fourth, more personal reply (a callback to something they told you), makes friendship grow faster and coolness fade faster, and never hints at what a person wants. Knacks are never shown: not in the passport, not as names or numbers. Instead, live feedback: a small heart rises over a person in the scene (with a blush or a happy bounce) whenever their regard for the player actually warms, and a small sparkle on the player's side in the rarer moment a knack grows. Only positive feedback ever shows (no broken hearts; coolness stays in how people talk), and only when warmth truly moves, not on every kind reply, so it stays a reward and never becomes a meter. The same rule holds everywhere, not just in conversation: a gift, a finished favour, a rival's grudging nod. The heart replaces the "will remember that" line. **No failure, but consequences**: no reply ends a conversation badly or locks anything away, but a reply can land well or badly with a particular person, and with tension in (section 19.6) regard can go down as well as up.

**A cheeky reply, when the moment suits it** (decided). The player's replies follow the townsfolk's voice rules (`AGENTS.md`, `src/dialogue/voice.js`), and the engine only offers a cheeky one when all of these hold:

- the talk is about golf, the course, the Crown or the town's oddities, never someone's news about their own life, a departure, a remembrance or a letter;
- the person is not `clean` (never the student, never anyone who could read as a child), and likes wry answers;
- it is at most one reply in a conversation, never the only reply, and never twice running with the same person;
- it passes the voice checks: golf's own words, nothing from the blocklist, a clean literal reading, never about anyone's body or name.

Their answer to it is always clean: the cheek is the player's, and a townsperson's one cheeky line stays their one.

**Memory is the depth.** Every choice that matters is a Ledger fact (`dialogue.chose`). Later conversations ask for it: "You said you'd never seen a cow on the moon. Well." Callbacks, not branches, are what make a two-line exchange feel like part of a long acquaintance.

**The town's social web** (decided). Each person knows a few others: neighbours, a rivalry over zucchini, an old friendship from the same province. The web itself is **town truth, the same for everyone**, so it belongs to the NPC work (`src/people/web.js`): the fixed cast's ties written in `src/people/cast.js`, each Chronicle resident's seeded on arrival from where they live and what they like (`content.js` `HOBBIES`, `TASTES`, the slot), each province's in its pack. The Chronicle's gossip lines (`gossip` and the `{neighbour}` slots in `src/chronicle/sayings.js`) start reading from it. What the player does to the web is personal, filed in their Ledger and told through the lens (`src/chronicle/lens.js`): a lens changes how the town reads, never what happens in it. That gives:

- **Gossip that travels**: tell one person something, and a friend of theirs mentions it days later.
- **Introductions**: the player can introduce two people who would get on (shared tags); a week later they are friends in that player's town, it makes that player's Gazette, and sometimes it is a town change for them (they open a stall together).
- **Small feuds to settle** (the hedge, the bench, the zucchini show), never cruel, always kindly ended.

**Each person has a shape.** The fixed cast, delegates and province residents are hand-written: a voice, likes and puzzlements, a secret learned at Confidant, and a personal story of two or three quests at Friend. Chronicle residents and generated province people get the same structure from templates (the NPC engine's rule: authored templates, never generated prose), dealt by seed and stored with their pack, so they stay consistent.

**Writing budget.** About 20 to 30 lines per hand-written person, plus shared topic templates. No model writes dialogue in the game (the Free plan forbids AI calls, and tone can only be held by writing); lines can be drafted with help in a working session and are always reviewed and committed as data.

### 19.6 Tension: not everyone gets along (settled 2026-11-07, revised 2026-11-08)

Cozy is the default, not the only feeling. Friction makes the warm relationships mean something: you won't get along with everyone, and some people will not get along with you. The line that stays: tension is personal and petty, never cruel, never dangerous, never about anyone's body, background or name.

**Regard goes both ways, on one scale** (settled 2026-11-07; section 20, question 2). One scale per person, cool through neutral to warm, called Regard in code and never shown on screen.

- **The warm side is the friendship steps**, the same steps the town uses (`RELATION_TRACKS.warm` in `src/lib/relations.js`, `docs/social-web-2.md`): stranger, acquaintance, friend, close friend. **The player sees their own top step as Confidant** (owner, 2026-11-08): the step where a secret is shared and they visit the garden. The town's own ties read "close friends" (in the Gazette and in gossip). One step in code (`close-friend`), two words for it, by whose view it is. Friendship steps, once earned, never go down: a friend can be strained for a while (short with the player) but keeps the title.
- **The cool side is never labelled** and shows only in how people talk. What cools someone is what the player does (a manner they dislike, siding against them, a gift they are puzzled by, a broken promise, a told secret); never absence. **Coolness fades back to neutral over a week or two** unless renewed; warmth never decays; gifts, favours and kindness warm a cool person faster.
- **Some people start wary.** Temperament (sunny, prickly, shy, proper, mischief; dealt by the social web) clashes with some manners, and with the people the player is close to: befriend the baker and the baker's rival cools on you.
- **The rival track** is separate (Rival, Old Rival, Grudging Respect; `RELATION_TRACKS.rival`), steps never go down, opened only with prickly or mischief people (section 20, question 2).
- **The player's own progress never goes down.** Merit, grade, standing, knacks and the census stay as they are.
- **Merging two devices**: regard is worked out from Ledger facts with signed weights, so it merges like everything else and never counts a falling-out twice.

**Where tension comes from**

| Source | What it looks like |
| --- | --- |
| **Temperament** | A pedant who dislikes cheek; a gloomy angler who finds warmth suspicious. Manners land differently on different people |
| **Taking sides** | The world's feuds at every scale (residents, province people, town and province spats, golf rivalries; `docs/social-web-2.md`) can ask the player to side with someone. The other side remembers, under the feud's id in the Ledger |
| **The social web** | Your friends' rivals think less of you; gossip about you travels, kind or not |
| **Rivals** | A few people become rivals instead of friends: a relationship with its own steps (Rival, Old Rival, Grudging Respect). They challenge the player (a putting duel on the boss hole's card, the zucchini show, a race on a delivery run) and needle them along the way. Beating a rival, or losing gracefully, moves it on. Some of the best relationships in the game should be rivalries |
| **Officialdom** | The Ministry itself provides friction in its own deadpan voice: an Inspector who audits your permits, a clerk who loses your form twice. Never cheeky, never cruel, always a little absurd |
| **Prickly people** | A few hand-written characters are simply hard work, with a softer story underneath that only patience reaches |

**What it never is**: bullying, threats, anything violent or frightening, cruelty about anyone's body, background, family or name, or a fight the player cannot step away from. No one can make the player's life worse in the game beyond liking them less. Every conversation can still be left with Goodbye.

**Voice rules this touches** (`AGENTS.md`, Voice). Today no line is at the player's expense ("ribbing the ball, the course, the Crown or each other is fine"). Rivals and prickly people need a narrow exception: they may rib **the player's golf and choices** (a missed putt, a slow round, siding with the baker), never the player themselves. That would be a reviewed rule in `src/dialogue/voice.js` (lines marked `needle`, only for people with a rival or prickly temperament, never cheeky and needling in the same line), and it changes `AGENTS.md`, so it needs the owner's say (section 20, question 3).

### 19.7 Whose town is it? (discussed 2026-11-07)

- **The town is the same for everyone; what a player does touches only their copy.** The Free plan allows nothing else: no player reads another's records and there is no server to count choices. Siding, introductions and regard live in the player's Ledger and are told through the lens.
- **Now and then, the town decides together** (wanted, if telemetry allows): a monthly ballot in the Gazette on a town matter (the zucchini feud, a statue, the fair's theme). Each player's choice is sent with the telemetry already collected for holes; the owner (or a working session) tallies it and a data update writes the result into everyone's town ("Puttington backs the baker, 61 to 39").
- **Offset from the monthly arrivals** (decided): arrivals are on the 1st and settle at month's end, so the ballot sits in the middle: it opens on the 8th, closes on the 15th (00:00 UTC), and the result lands around the 20th, once tallied. Until the result is in, the Gazette says the count continues; a month with no result simply carries on, and nothing breaks.
- **How the ballot runs** (owner, 2026-11-08: the owner decides, guided by the votes):
  1. The month's question and two or three options are written ahead as part of the monthly hero touch, committed to the code like approved terrain, so every player sees the same ballot.
  2. Players vote in the Gazette from the 8th to the 15th: one vote a month in their own save (`ballots: { "<YYYY-MM>": "<option>" }`, latest change wins, sanitized and merged like the rest), changeable until it closes. A guest's vote shapes only their own town.
  3. **A Ballot box section in the owner's desk** (the surveyor's office, admin only by the data rules) tallies signed-in players' saves: counts per option and how many voted, never who voted what.
  4. Around the 20th the owner chooses the result; the office writes the ready message for the Base44 agent, as it does for approved terrain; once it lands the Gazette says "The Ministry has considered the town's views" and the town changes for everyone. If nobody signed in votes, the owner still decides.
  The owner's desk is designed in `docs/owners-desk.md` (branch `owners-desk`): Ministry Permits adds its story section, the Ballot box, the volume card and companion candidates to it in stage 3.
- **A Gazette question of the week** may also run, with no tally: the player's answer shapes only their own town.
- **To check**: that telemetry is still collected, and readable by the owner, after the downgrade, and whether the Base44 agent can do the monthly tally once the GitHub sync is gone.

### 19.5 Built on the NPC work

| Already built (`docs/npc-engine.md`) | What conversations do with it |
| --- | --- |
| The register of everyone (`src/people/registry.js`), stable keys | A conversation is opened with a person key; friendship, memory and the web are filed under it |
| `speak` (`src/dialogue/engine.js`) | Stays the one way a bubble is said. A conversation's first line is offered through `speak` (an offer), so a bubble and a chat never disagree |
| The voice rules (`src/dialogue/voice.js`, `tests/voice.test.js`) | Every conversation line and reply passes them, including the player's cheeky ones |
| `cast.js`: each person's quips, topical lines, `cheeky`, `clean` | The hand-written cast's conversations are written there too, beside their quips |
| The Chronicle's residents: voices, hobbies, tastes, origins (`content.js`) | A resident's topics and manner come from these; nothing new is invented for them |
| The Chronicle's sayings (`sayings.js`): voice templates, gossip, newcomers, remembering | Templates for residents' conversation lines, extended in the same dated, append-only way |
| The lens (`makeLens`, `personalPaper`, `lettersOn`, `ledgerFacts`) | Friends, introductions and gossip the player started reach the paper and the post through it |
| The device's memory of what was heard (`puttlandia_chatter_v1`) | Conversations remember in the Ledger instead, since it must follow the player across devices |

### 19.4 Cost

| Work | Days |
| --- | --- |
| The `"talk"` camera mode: walk up, two-shot, reverse shot, side picking, fog, expressions and gestures, leaving, calm camera, phones | 3 to 4 |
| The conversation engine: hub, topics, manners, memory, the social web, introductions, gossip | 4 to 5 |
| The dialogue sheet (replaces 9.4's simpler sheet) | 1 |

About 8 to 10 days, of which about 2 replace work already counted for the dialogue sheet (section 17, step 4).

## 20. Open questions

1. ~~**The dialogue system as a whole**~~ **Settled 2026-11-08** (section 19), after a last review: stale lines fixed against the second social-web pass, and the top warm step named Confidant for the player, close friend for the town. Settled within it (2026-11-07): manners are never labelled; the replies scroll inside the sheet, with about two and a half showing on a phone so the cut-off one says there is more, and Goodbye pinned below the list. Chat button settled (2026-11-07): in the thumb zone at the bottom, with the town's other buttons, labelled with the person's name and showing their small portrait; while it is up, that person's bubble gets a matching outline, so the button is easy to reach one-handed and still tied to who you would talk to. 
2. **Tension** (section 19.6): the amount of sting is settled (2026-11-07: people like you less, never make your life harder; never too punishing). Regard settled (2026-11-07): one scale per person, cool through neutral to warm, called Regard in code and never on screen. The warm side shows as the friendship steps; the cool side is never labelled and shows only in how people talk. Coolness fades back to neutral over a week or two unless renewed; warmth never decays; gifts, favours and kindness warm a cool person faster. Friendship steps, once earned, never go down: a friend can be strained for a while (short with the player) but keeps the title. Rivals settled (2026-11-07): their own track (Rival, Old Rival, Grudging Respect), steps never go down. A rival respects the player, and seeks them out. Opt-in: only prickly or mischief people, who offer a rematch after a match either way; declining changes nothing. Challenges include non-golf ones (zucchini show, mail-round race, fishing), and losing gracefully moves it on as well as winning. One or two rivals at a time. Grudging Respect gives both: rival keepsakes of its own (trophy shelf at home, a grudging postcard, a car decal) and it counts as Friend for anything friendship unlocks. Officialdom settled (2026-11-07): friction is comedy, never cost (a lost form still arrives on time, with an apology stamp; no delays, fees or lost progress). The Inspector's audits (Inspector Fold, of the Office of Tidiness, the story's bureaucrat too) are optional, silly, and cannot be failed (worst outcome: a deadpan "Noted."); passing earns a commendation stamp. Going along warms proper people; waving the Inspector off warms mischief people; neither is wrong. At most one Ministry moment a week. The Ministry may be a story antagonist inside a chapter the player chose to start, always resolved in the town's favour. The owner's picture of it: an annoying bureaucrat everyone finds disagreeable but who is ultimately harmless, like the tax collector in an old Popeye cartoon. Tension is now fully settled.
3. **The voice rule for needling** (settled 2026-11-07): yes. Rivals and prickly people may rib the player's golf and choices, never the player themselves (not their looks, name, character or worth). It goes in as a reviewed rule in `voice.js` plus a line in `AGENTS.md`, when the conversation layer is built.
4. ~~Who builds the social web~~ **Settled 2026-11-07**: the NPC work builds the town's web, the same for everyone (brief: `docs/social-web.md` on branch `social-web`); the RPG adds only the player's side (`src/rpg/regard.js`) later.
5. ~~Temperament~~ **Settled 2026-11-07**: the NPC work deals it now as town truth, in the social web (`docs/social-web.md` section 3.3): sunny, prickly, shy, proper, mischief, never shown as a label. The base town uses it for gossip and who feuds; the RPG reads the same field for how replies land (held with the dialogue review).

Mockups: refreshed 2026-11-08 at the owner's request (the artifact "Puttlandia Ministry Permits: second round"), covering the passport, the Docket, the Census Book, the permits wallet, the garden, the companion, the Garage, the pastimes' logs and favours. Sections 5.4, 7.7, 15.1 and 21 are proposals for the owner's review.

## 21. Pacing: the first month, and how we will know (proposed 2026-11-08, for the owner's review)

### 21.1 The plan

A target, not a script: what a player should have met by each point, so no week is empty and no day is crowded. Every line opens by playing, never by a timer.

| When | Golf | Ministry Permits (if accepted) | The feeling |
| --- | --- | --- | --- |
| **First session** | The entry hole, the papers, Puttington, the daily hole | Nothing yet. The game is golf first | "This is charming" |
| **Day 1 to 2** | A few world holes, first stars | **The invitation**, after the third hole on a second day of play, or from the clerk if they ask. The prologue: the appointment, the cottage, a companion, the first delivery run | "Oh, there's a story" |
| **Day 3** | A province's holes | The first founding chapter opens; the garden's first seeds; the first favour | "People remember me" |
| **Day 7** | First boss attempt, likely | A province page half full; a friend (first heart at Friend); the first permit used; fishing or postcards met | "My place is filling up" |
| **Day 14** | A second province | Grade 3 (the second wallet slot); first travel papers; a companion's bond step; a favour chain | "I'm getting somewhere" |
| **Day 30** | The frontier | Two or three chapters done; the first Confidant or rival; the car show; the Census Book visibly full in places | "This is my town" |
| **Day 90** | Several provinces | Volume One under way or done; Freedom of a province; a Royal companion in sight | "I'd miss this" |

**The rhythm of one session**, the design's real loop: the daily hole, then one or two things the Docket suggests (a favour, a chapter step), then something chosen freely (a pastime, the garden, a walk). Ten minutes is a good session; an hour never runs out.

### 21.2 What signed-in players can tell us

**Possible today, within the Free plan.** `PlayerProfile` rows are readable by the owner as admin (the same rule the Ballot box uses), and each holds the player's whole save. The owner's desk can read them in the owner's own browser and work out, for every signed-in player, when they first met each system, how often they come back and where they stop. Guests are never seen: their saves never leave the device. `HoleTelemetry` already covers the holes themselves.

What the save needs so this works: a small **firsts** list, kept anyway by the Ledger (15.1): the first day each system was met (the invitation, the prologue, each pastime, each chapter, each track step). Days played are already kept (400 days).

**The rules**, so it stays respectful:
- **Totals only**: the desk shows numbers for groups (players who started in the same week), never one player's record, and hides any group smaller than five.
- **Nothing leaves the owner's browser** except what the owner chooses to copy.
- **Said plainly to players**: one line where sign-in is offered and in the privacy text: signed-in saves help the Ministry tune the game, as totals, never one person's. The owner's decision before it is built.

**What the desk shows (the Pacing section)**: for each starting week, how many came back on days 1, 3, 7, 14, 30; the median day each system was first met, against the plan in 21.1; where players most often stop (the last system met before they stopped coming); and the share who accepted the invitation, and who later switched it off.

### 21.3 The desk's prompt packs: AI help, outside the game

The game makes no AI calls (the Free plan; `AGENTS.md` rule 1). The help happens in the owner's own Claude session, with the repo linked in Claude Code, and the answer comes back the way every decision already does: through the desk's one outbox message.

Each section of the owner's desk gains a **"Ask for help"** button that copies a ready prompt: the section's numbers or worklist (totals only, never one player's data), the rules that apply (the voice rules, the fit and tone check, the relevant doc's decisions), and a clear question. The owner pastes it into Claude, talks it through, and either copies the answer back into the desk or lets the Claude Code session make the change on a branch.

| Section | The prompt asks for |
| --- | --- |
| **Pacing** | Where the numbers miss the plan in 21.1, likely causes, and one or two small changes to try (a step moved, an invitation earlier) |
| **Letters** | The month's letters grouped by theme, which need a fix, and a kind reply line for each kind |
| **The next province** | A fit and tone check of the candidate, its championship name, and the hero touch's lines for its dealt cast |
| **The Ballot box** | A month's question and two or three options in the Gazette's voice, after the result is read |
| **The story** | Draft lines for a chapter or a volume's beat, in the voices of the named cast, for the owner to edit (never shipped unread) |
| **Telemetry** | Holes whose par looks wrong against what people did |

Everything a prompt drafts is reviewed and committed as data by the owner, as the writing rules already require (section 10.5): help with drafting, never writing that ships unread.
