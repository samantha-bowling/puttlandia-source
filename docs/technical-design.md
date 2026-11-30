> **Historical record, frozen as of 2026-11-10.** Kept on `main` on 2026-11-22 (from the `technical-design` branch, never
> merged) because `docs/economy.md`, `docs/economy-build.md` and `docs/rpg-design.md` cite its sections 7.1 and 7.2. Much
> of it has since landed or changed: for how the game works today, read `AGENTS.md` and the area docs.

# Puttlandia: technical design

A proposal for the owner's review (2026-11-08), written against `main` at `740a43c` after a full design review and a
repo review; brought up to date against `main` at `07445f4` on 2026-11-10 (the design system, the UX passes, the
economy's build plan, terms and privacy). It describes the game as one system: the constraints, the layers and the rule that joins them, how
time and content stay the same for everyone, the data, the contracts between systems, and the order the remaining
work lands in. It does not replace the area docs; it says how they fit together and points to each.

`docs/economy.md` and `docs/economy-build.md` are on `main` (design and plan only); `docs/rpg-design.md`, `docs/compendium.md`,
`docs/companions.md`, `docs/volumes/` and `docs/rpg-milestones.md` are on the `rpg-build` branch. Nothing here changes code. Section 9 lists what the review found; section 11, what needs the owner's say.

## 1. Constraints

These hold for every line of code, and most of the design follows from them.

| Constraint | What it means in practice | Checked by |
| --- | --- | --- |
| **The Base44 Free plan** (maybe Starter later) | No server functions, server routes, workflows or AI calls. Every player feature runs in the browser against entity rules. No player reads another player's record | `tests/free-plan.test.js` |
| **No GitHub sync after the downgrade** | The Base44 agent becomes the main editor, so the repo must be navigable from `AGENTS.md` alone | This doc, `AGENTS.md` |
| **TanStack Start on a Worker, JavaScript only** | React 19, file routes, SSR shell; no `.ts`, no type annotations; Base44's managed files are not ours | Lint, `AGENTS.md` rules 2 and 10 |
| **three.js injected, Polyfork linked** | three.js is never imported or installed; models load from Polyfork's CDN and are never copied in | `AGENTS.md` rule 3 |
| **Phones first** | The light graphics tier on touch screens; a district never draws more people than Puttington (about 25) | `src/lib/graphics-tier.js`, engine tests |
| **The same world for everyone, forever** | Holes, the town, the paper and the web come from seeds and dated lists, so they work offline and never disagree | Golden fixtures (section 3) |
| **Launch around 16 November 2026**, a contest entry | Anything players will hold must be frozen by then; everything after grows by appending | Freeze dates (section 3.3) |

## 2. The shape: layers and one rule

```
  Platform shell      routes, managed files, auth plumbing (Base44's)
        |
  Screens (React)     HUD and dialogs over the canvas, built from the design system (src/design/); read everything
                      below, own nothing
        |
  Optional layers     Ministry Permits (src/rpg/, behind flags)          <- reads everything, read by nothing
        |
  Shared services     clock, unlocks, player stats, player day, town day, speak, round, scene kit,
                      activities, device stores, provinces registry, contracts, economy (planned), facts (planned)
        |
  World truth         holes (generator, physics, caddie), the world and its provinces, districts,
                      the Chronicle, people and the social web, weather
        |
  Player state        the save (src/lib/save.js), progress (world-store), device keys, the passport file
```

**The rule: dependencies point down, and nothing imports an optional layer.** World truth never knows a player
exists; shared services never import `src/rpg/`; screens own no rules. A layer above talks to one below through a
function or a data contract, never by reaching into its files. Two consequences:

- **Turning an optional layer off leaves the game exactly as it is today**: with the RPG off nothing calls it.
- **A new system is a new module plus a row in a contract**, not edits across the codebase. This is how monthly
  provinces, the social web's second pass and the story contracts have landed without refactors.

### 2.1 What lives where

| Layer | Modules | Area doc |
| --- | --- | --- |
| Holes | `src/game/generator.js`, `physics.js`, `caddie.js`, `hole-worker.js`, `src/lib/hole-service.js`, `hole-jobs.js` | `AGENTS.md` Hole Generator, `docs/generator-review.md` |
| The world | `src/lib/world.js`, `provinces.js`, `world-register.js`, `src/game/overworld/`, `overworld-ground.js` | `AGENTS.md` World Map, `docs/world-map-mobile.md`, `docs/monthly-provinces.md` |
| Districts | `src/game/district*.js`, `src/game/districts/`, `district-cast.js` | `docs/province-continuity.md`, `docs/province-residents.md`, `docs/founding-casts.md` |
| Puttington | `src/game/town.js`, `town/`, `town-layout.js`, `town-nav.js`, `town-path.js` | `AGENTS.md` Hub Town |
| People and talk | `src/people/` (registry, cast, web, world-web, temperament, warmth), `src/dialogue/` (engine, context, voice) | `docs/npc-engine.md`, `docs/social-web.md`, `docs/social-web-2.md` |
| The Chronicle | `src/chronicle/` | `AGENTS.md` The Chronicle |
| Weather | `src/weather/`, `src/game/weather-fx.js` | `docs/weather.md` |
| Contracts | `src/lib/story-places.js`, `story-roles.js`, `relations.js` | `docs/story-places.md`, `docs/province-residents.md`, `docs/social-web-2.md` |
| Shared services | `src/lib/clock.js`, `unlocks.js`, `player-stats.js`, `player-day.js`, `town-day.js`, `round.js`, `activities.js`, `device-stores.js`, `src/game/scene-kit.js` | `docs/refactor-plan.md`, `AGENTS.md` Use what exists |
| Player state | `src/lib/save.js`, `world-store.js`, `world-progress.js`, `player-session.js`, `passport-file.js` | `docs/player-data.md` |
| The design system | `src/design/` (`tokens.js`, `primitives.jsx`, `scene.jsx`, `hooks.js`, start at its `README.md`), `src/components/game/ui.jsx`, `src/index.css` | `docs/design-system.md`, `tests/design-system.test.js` |
| Owner tools | `src/lib/desk.js`, `desk-data.js`, `src/components/game/desk/`, `src/lib/surveyor.js`, `src/lib/province-builder/`, `src/routes/surveyor*.jsx` | `docs/owners-desk.md` (the builder has no doc yet: finding F2) |
| Planned | `src/economy/` (`docs/economy-build.md`, after launch), `src/rpg/` (branch `rpg-build`, milestone by milestone) | `docs/economy.md`, `docs/economy-build.md`, `docs/rpg-design.md`, `docs/rpg-milestones.md` |

## 3. Time, seeds and freezing

### 3.1 One clock

Everything shared runs on the UTC day from `src/lib/clock.js`: the daily hole, the town, the paper, the weather,
the web, the shop's rotation, the monthly sitting. Only the hour of day is the device's. The day turns once, at UTC
midnight, for everything.

### 3.2 Content is worked out, not stored

- **Seeds**: a hole is its seed (`DAILY-2026-11-06`); a resident, a tie or a dealt name is a hash of a stable key.
  Each system seeds from its own namespace (`locals|...`, `web|temperament|...`), so one system's change never
  moves another's results.
- **Dated, append-only lists** (`era`, `itemsOn` in `src/chronicle/content.js`): content grows by adding an era
  dated after today. What a day picks from is what existed on that day, so yesterday never changes.
- **Ids are forever**: a car, stamp, cosmetic, province, person key, stand or name-list entry is never renamed or
  reused (`AGENTS.md` rule 5).

### 3.3 Freezes

| What | Frozen | Guard |
| --- | --- | --- |
| Holes | `GENERATOR_VERSION = 3`, the launch version | `tests/golden-holes.test.js` |
| The town and the paper | Since the Chronicle shipped | `chronicle-golden.json`, `townsfolk-golden.json` |
| The social web | `WEB_SINCE` and `FEUD_NOTICES_SINCE` are **2026-11-13** (owner, 2026-11-08: the town already talking at launch on the 16th) | `web-golden.json` |
| Generated casts | `CAST_EPOCH` 2026-11-01, or a province's release month | `generated-casts.json` |
| Story and world contracts | Append only from the start | `tests/story-places.test.js`, `story-roles.test.js`, `relations.test.js` |

A golden fixture is re-recorded only on purpose, with the owner's say, and never to make a change pass. Before
launch, while nobody holds the content, that is cheap; after, a content change is a new dated era instead.

## 4. Contracts between systems

Where two systems meet, they meet in a small data file with a test that holds both sides. A contract is append
only, so a story or a save that names an id can rely on it.

| Contract | Joins | File | Test |
| --- | --- | --- | --- |
| Province registry | Everything that asks "what is this province?" | `provinceProfile(id)` in `src/lib/provinces.js`: identity, look, palette, place, district, course, words, `story` (places, spots, roles), `relations` | `tests/provinces.test.js` |
| Story places | Districts and the story | `src/lib/story-places.js` | `tests/story-places.test.js` |
| Story roles | District casts and the story | `src/lib/story-roles.js` | `tests/story-roles.test.js` |
| Relations | The web, provinces and the story | `src/lib/relations.js` | `tests/relations.test.js` |
| People | Everyone who can be spoken to | Keys from `src/people/registry.js` (`local:`, `keeper:`, `walker:`, `home:`, `resident:`) | `tests/people.test.js` |
| Words | Every line on screen | `src/lib/strings.js`; voice rules in `src/dialogue/voice.js` | `tests/voice.test.js` |
| Facts (planned) | Everything that happens, for quests and the Ledger | A vocabulary of facts (`round.finished`, `photo.taken`, `companion.cared`) reported by the shared systems | Planned: section 7 |
| The Catalogue (planned) | Anything a player can hold | `src/economy/catalogue.js` (branch `economy`) | Planned |

## 5. Data

### 5.1 Three layers of player data

`docs/player-data.md` has the whole design. In short:

1. **The device first**: progress is written to the device (`puttlandia_*` keys, each registered in
   `src/lib/device-stores.js` with what sign-out and delete do).
2. **The account, optional**: signing in backs the save up to the player's own `PlayerProfile`, readable only by
   them. Guest-first; sign-in never required.
3. **Links for sharing**: challenges and built holes travel in links, so no player reads another's record.

### 5.2 The save

- **The format guard** (economy phase 1, on its way): the save carries a `format` number checked on load and before every
  write, and a newer save than the copy understands shows a notice instead of being overwritten. New fields are
  published dark at least four weeks before they are written.

- One object, `SAVE_VERSION = 1`, cleaned by `sanitizeSave` and joined by `mergeSaves` (two devices, or a device and
  the account). **Merges never lose progress**: per-device counters are summed, sets are unions, stars only go up,
  latest change wins only where that is the meaning (an equipped ball, a vote).
- **A field changes shape only with its sanitize and merge rules and a test, in the same change** (`AGENTS.md`
  rule 6).
- Planned fields, each designed with its merge rule: `purchases`, `spent`, `gained`/`used`, `claimed` (the economy);
  the Ledger of facts (Ministry Permits); `ballots` (the town decides).

### 5.3 Entities

Fourteen entities in `base44/entities/`. Every operation is owner-only or admin-only, or listed in
`OPEN_ON_PURPOSE` with a reason (none are today). Admin-only entities serve the owner's tools: `TerrainCandidate`,
`DeskMark`, `ProvinceDraft`.

## 6. Content pipeline

The game is meant to run for years with one owner and agents, so content arrives through a fixed monthly rhythm
rather than ad hoc changes.

| When | What | Where |
| --- | --- | --- |
| Daily, 00:00 UTC | The daily hole, the town, the paper, weather, the web's news | Seeds, no work |
| The 1st | A new province arrives (from the backlog; the hero touch adds a line each) | `docs/monthly-provinces.md` |
| The 1st and the 16th | The shop's rotation (planned) | `docs/economy.md` |
| 8th to 15th | The town decides: the ballot (planned) | `docs/rpg-design.md` 19.7 |
| Around the 20th | **The owner's desk sitting**: approve terrain, the next province, its cast, the ballot result, letters; one combined message to the Base44 agent | `docs/owners-desk.md` |
| Last weekend | The car show (planned) | `docs/rpg-design.md` 13.1 |
| Twice a year | A volume of the Compendium (planned) | `docs/compendium.md` |

New Polyfork content passes the fit and tone check and the owner's approval before it enters the world (terrain
through the surveyor's office; citizens and companions through the catalogue check). Asset requests to Polyfork are
in the Project (planning doc polyfork-requests, planning doc polyfork-pet-parlour).

## 7. The systems still to build

Two systems the rest depends on are designed but not built. They belong in the shared layer, because golf and
every later layer use them, and they come before the RPG.

### 7.1 The economy (`src/economy/`)

Designed in full (`docs/economy.md`, decisions 1 to 10) and planned in eight phases (`docs/economy-build.md`), starting
after launch, built dark behind `SHOP_OPENS`. Its first phase is **the save's format guard**: an older copy of the game
deletes fields it does not know, so every new save field (the economy's, then the RPG's) is published at least four
weeks before anything writes it. Designed earlier:: one economy for the whole game, the shop as its own service
with storefronts, rotation on the 1st and 16th, coins plus parts, pacing bands, the daily first-hole bonus, and the
Catalogue as the one list of everything a player can hold. Still to do before building: the catalogue's contents
and prices worked from the pacing bands. Today's coin rules in `src/lib/game-data/economy.js` move into it without
changing what a player earns.

### 7.2 Flags and facts

- **Flags**: Ministry Permits has three gates (the layer, conversations, and each pastime; `docs/rpg-design.md` 3.3)
  and ads have one (`src/lib/ads/flag.js`). One small flag service (`src/lib/flags.js`), with the ads flag moved
  into it, keeps "off means not loaded" true for all of them.
- **Facts**: one vocabulary of what happened (`docs/rpg-design.md` 9.1), reported by the shared systems that already
  know it (`settleRound` reports `round.finished`). Quests, the Ledger, unlock rules and the economy's sources all
  read facts, so none of them reaches into another's code.

## 8. Testing and quality

- **The suite**: on `main` all passing, lint clean, and the production build succeeds. `npm run test:fast` skips the
  files that make and rate hundreds of holes; the full `npm test` is the bar before a merge.
- **The design system's test** (`tests/design-system.test.js`) holds every screen to the tokens, the 12px floor and
  44px targets; its exceptions file may only shrink.
- **Golden fixtures** freeze what players see (section 3.3). **Contract tests** hold systems together (section 4).
  **Rule tests** keep the platform true: the Free plan, device keys, voice and words, no emoji.
- **QA runs** outside the suite: `npm run qa:holes` and `qa:engines` (playing holes with the real physics, the
  engines' footprints).
- **"Done means checked"** (`AGENTS.md`): tests, lint, and a look at the change in the Base44 preview.

## 9. What the repo review found

| | Finding | Why it matters | Proposal |
| --- | --- | --- | --- |
| F1 | **Work reaches `main` outside the branch flow.** The last ten commits on `main` before `740a43c` are Base44's builder ("File changes", "Manual code change"); the social web's second pass and the owner's desk arrived as copied files, not merges, so their branches still look 9 to 11 commits apart from `main` | Branch history no longer tells what is merged; a later merge of those branches would conflict or duplicate | Treat `social-web-2` and `owners-desk` as merged and close them; after the downgrade the Base44 agent is the only editor, so `AGENTS.md`'s "How to work" should say what it does instead of branches (one change, one commit, a dated note in the area doc) |
| F2 | **The Province Builder has no doc and no `AGENTS.md` rows** (still open, 2026-11-10) (`src/lib/province-builder/`, `src/components/game/builder/`, `src/routes/surveyor_.builder.jsx`, `ProvinceDraft`) | The Base44 agent navigates by `AGENTS.md`; an undocumented tool is one it may duplicate or break | A short `docs/province-builder.md` and rows in the Key Files tables |
| F3 | **The web freezes on 13 November** | Any word change to the web's lines after that is a new era, not an edit | The copy pass (marrow to zucchini, and the rest) before the 13th, or accept it as an era after |
| F4 | **A few very large files**: `strings.js` (85 KB), `overworld-ground.js` (69 KB), `town-layout.js` (66 KB), `keyart.js` (49 KB), `world.js` (45 KB) | Every agent edits `strings.js`, so it is the main conflict point; the others are slow to read for an agent with a small window | After launch, split `strings.js` by area under `src/lib/strings/` behind the same `t()`; leave the rest until a change needs them (a refactor changes nothing a player sees) |
| F5 | **The main bundle is 445 KB (140 KB gzipped)**, and the settings chunk 88 KB | Phones on slow networks; most of it is words and UI kit | Measure after the `strings.js` split; the words for screens not yet open can load with them |
| F6 | **The economy and Ministry Permits are design only** (`economy`, `rpg-design`) | The RPG's build order assumes the economy first | Section 10 |
| F7 | **Only the ads flag exists** | The RPG's three gates need one place | Section 7.2; built in RPG milestone 1 (`docs/rpg-milestones.md`) |
| F8 | **`pickPlaces` is not built** (`docs/refactor-plan.md` 4.9 step 6) | Hazard's Waters and later map additions need seeded placement | Build it with the first map feature that needs it, as planned |
| F9 | **Template server code remains** (`src/lib/ai.server.js`, `auth-middleware.js`) | Harmless while unused; the Free plan test guards it | Leave it: Base44 manages it |
| F10 | **Stale remote branches**: `founding-casts`, `social-web`, `province-residents`, `story-places`, `remove-spanish`, `agents-fixes`, `curtain-bunting`, `copilot/delete-46-stale-branches` | Noise for anyone choosing where to work | Delete after the owner confirms they are merged |
| F11 | **Telemetry after the downgrade is unconfirmed** | The ballot and the playtest loop read `HoleTelemetry` | Check it during the plan-change checks (`docs/player-data.md` 11) |

## 10. Order of work

**Before launch (to 16 November)**: freeze and polish, nothing new.

1. The copy pass on the game's words (including zucchini), before the web freezes on the 13th (F3).
2. `docs/province-builder.md` and its `AGENTS.md` rows (F2).
3. Close merged branches (F1, F10).
4. The plan-change checks, including telemetry (F11).

**After launch**, each landing on `main` as it is done:

1. **Economy, stage 1**: the Catalogue, the shop service and today's coin rules moved in, with the save fields.
2. **Flags and facts** (section 7.2): the flag service and the facts vocabulary, reported by golf first.
3. **Owner's desk, stages 2 and 3**: the story section, the Ballot box, volume and companion candidates.
4. **Ministry Permits**, milestone by milestone (`docs/rpg-milestones.md`), independent of the game's launch; its first
   milestone (flags, facts, the Ledger) needs nothing else first. In the order of `docs/rpg-design.md` section 17 (about 56 to 63 days, plus 6 to 8 for
   conversations): the Ledger and tracks, the prologue and Puttington, the garden, the pastimes, the founding
   chapters, then Volume One.
5. **World and province work the RPG reads but does not own**: Hazard's Waters and the Duckway on the world map;
   water in about one in three generated provinces (both `docs/rpg-design.md` 13.2). Handed to the world and
   province sessions.
6. After launch, when convenient: the `strings.js` split (F4, F5).

## 11. For the owner

1. **This shape**: the layers, the one rule, and contracts as the way systems meet. Agree, or change.
2. **After the downgrade**: how the Base44 agent works without branches (F1).
3. **The order of work** in section 10, especially the copy pass before the 13th.
4. **The social web's three defaults** (`docs/social-web-2.md` section 10): how warm the world runs, the spat
   subjects, weekly standings. They are dials, so they can change, but they are frozen with the web on the 13th.
