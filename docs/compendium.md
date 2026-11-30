# The Compendium

How Ministry Permits tells its story, so it stays consistent across years of volumes and monthly chapters while the town around it keeps changing. Part of Ministry Permits (`docs/rpg-design.md`, section 10). A draft for the owner's review; nothing is built. Written 2026-11-07 against `main` at `26791d5`.

It has three parts, the same pattern as the rest of the game: **the canon** (a document: what is always true), **the volume form** (data: the shape every volume fills in), and **the checks** (tests: what catches drift).

## 1. How the story is built (owner's direction, 2026-11-07)

An ending closes a part of the player's life in Puttlandia, never the game. Three layers:

| Layer | Ends? | What it is |
| --- | --- | --- |
| **Volumes** | Yes | A story arc with its own question and a real answer. Volume One is the prologue and the four founding chapters, and it ends when the player finds the first enumerator |
| **Chapters** | Yes, each one | One per province, self-contained, arriving with the province. Each answers a small question of its own. A chapter may belong to a volume or stand alone |
| **The town's life** | Never | People arrive and leave, feuds come and go, the shop turns, the car show and the ballot come round each month. The Chronicle, the social web and the calendar, not the story |

- **The census can be finished and still renew.** Volume One files the old Census; new provinces keep arriving, so there is always someone new to count. An ending changes the player's role rather than removing it.
- **After an ending**, the town is different for that player: someone moves to Puttington, the player is promoted (the narrator's word for them changes), and their role grows. After Volume One the player becomes the one who welcomes newcomers and delegates.
- **Later volumes** each have a small spine and a real ending, and **a new kind of story**, not a sequel: a story that has ended stays ended (owner, 2026-11-07). Peregrine's ends with Volume One; he lives in the rocket and can be visited, but no thread is kept going for its own sake. Each new volume starts from a different Big Loop landmark and is worked backwards from it.
- **Twice a year, scheduled** (owner, 2026-11-08), on the game's own seasons (`seasonFor` in `src/lib/clock.js`): a **Blossom volume** opening in early March, and a **Harvest volume** opening in early September, each on the second Saturday of its month (clear of the 1st and the ballot week). Volume One is there at launch.
- **Every volume has a tentpole** at its middle (owner, 2026-11-08): a dated town event for everyone (the live event: the town turns out; being there earns a cosmetic "I was there" stamp and keepsake, never progress, as presence at a province's arrival does) and **a story version playable any time**, so no step is locked to a real-world day. Holiday beats come from the game's own festivals (the Blossom, Summer, Harvest and Frost Fairs), never real-world holidays. A tentpole may become a yearly event (the Great Duck Race does), the owner's call per volume.
- Later volumes are a little more compact: three or four chapters plus the tentpole, so two a year stay sustainable.

## 2. The canon

What every volume, chapter, storylet and line must agree with. When the game and this section disagree, the game's code and `AGENTS.md` win, and this section is corrected.

### 2.1 The world

- **Puttlandia** is a small, cheerful nation where mini golf is a civic matter. It is governed by **the Crown** and run by **the Ministry**, which loves a form and means well.
- **Puttington** is the capital: the square, the Big Loop, the businesses (Records Office, Pro Shop, Post Office, Clubhouse, Workshop, Gazette, Garage, the booth) and the homes of the founding families.
- **The four founding provinces**, open from the start: the Province of Fondant Hills (sweets), the Canton of Perpetual Windmills (Windmill Canton), the Autonomous Atoll of Pink Beaks (Pink Beak Atoll), the Lunar Dairy Protectorate (Lunar Dairy). Names as `src/lib/game-data/calendar.js` and `src/lib/world.js` spell them.
- **The season's fair**, which changes with the calendar, and **the frontier** beyond the Welcome Gate, opened in a fixed order (`FRONTIER`, append-only). New provinces arrive each month (`docs/monthly-provinces.md`), and some visit as delegations to the Legation.
- **Nothing is ever in real danger.** No one is hurt, lost for good or truly threatened. Trouble is small: a lost hat, a hedge an inch over the line, a windmill that will not turn.
- **The ball is sacred.** No story changes how golf plays.

- **The gnomes** (owner, 2026-11-08): who keeps moving the nation's garden gnomes is a running mystery, never answered. It may surface in the Gazette or a monthly chapter; no story ever solves it.

### 2.2 People

- **The player**: a citizen, admitted after the entry hole, with a chosen face and name (the papers). In the story, **the newcomer**, appointed **Enumerator to the Crown**. The story uses the passport's name and citizen everywhere and never assumes how long they have been here (it reads the save).
- **The fixed cast** (`src/people/cast.js`): the keepers at each business, the walkers (the astronaut, the pirate captain, the angler, the student and the rest) and the founding families round the Big Loop. Their voices are already written; a volume uses them as they are and never rewrites their existing lines.
- **The residents** (`src/chronicle/`): seeded, the same for everyone; they arrive, live, move away and die on the Chronicle's dates. **The Chronicle is the truth** about who lives in Puttington on a given day.
- **Ties and temperament** (`src/people/web.js`, `docs/social-web.md`): who knows whom, rivals and feuds, and each person's temperament (sunny, prickly, shy, proper, mischief). Stories cast people in keeping with their temperament.
- **The first enumerator** (Volume One): appointed at the founding, left the Census unfinished and went off into the provinces, and never stopped counting. Joyful and eccentric, always on the move, always one province ahead (owner, 2026-11-07). The rest is in `docs/volumes/volume-one.md`.
- **Barnaby Hazard, the Far Rower** (owner, 2026-11-08): a founding-era frontiersman, the first to row out past the founding provinces in a little rowboat, charting every lake and river. The Decree gave the nation's shared waters his name, **Hazard's Waters**, because nobody else had been far enough to argue. Never met, only remembered: his rowboat and plaque at the big lake's jetty, and his field notes, which are the fish log (the comic species names and notes are his). His one unproven fish is the coelacanth ("Saw it once. Nobody believes me."); catching it proves him right. Kept distinct from the first enumerator: Hazard's work is **finished but doubted**, the Enumerator's **unfinished**.
- **The bureaucrat: Inspector Fold**, of the Office of Tidiness, also the Inspector who audits permits in daily play. Pompous, officious, fond of rationalising things people love; disagreeable, never cruel; always loses, and is never humiliated. Speaks in the Ministry's register, so is never cheeky.
- **No children** in any story role, and no one who could read as a child is ever cheeky (the student is always clean).

### 2.3 Voices

| Who | Register | Rules |
| --- | --- | --- |
| **The narrator** (the Ministry's archivist) | Ministry | Third person, deadpan and fond. Never cheeky. Calls the player "the newcomer" in Volume One, and by their new title after |
| **The Ministry, the clerk, the bureaucrat** | Ministry | Mock-official, as camp and silly as it likes, never a double meaning |
| **Townsfolk** | Townsfolk | Their own voices. About one cheeky line in three or four, never more than one per person in a scene, clean golf jokes only (`src/dialogue/voice.js`). Rivals and prickly people may rib the player's golf and choices, never the player |
| **Puttlandian Decree** (a setting) | Ministry | How the Ministry writes when it writes formally: the interface only, in the player's choice of mode. Agrees with the canon (the Crown, the Ministry; no Supreme Flamingo, Grand Duchy, empire or Parliament). The bureaucrat speaks it fluently; the Clerk lapses into it when moved. Story and townsfolk lines are never rewritten into it |
| **Everyone** | | No emoji. No "tip" or tipping language. Never about the player's body or name. No alcohol (the Clubhouse is coffee and pie). English only: the Spanish translation is being removed (`docs/remove-spanish.md`) |

### 2.4 What never happens

- No one dies in a story's plot (owner, 2026-11-07). Residents die only on the Chronicle's dates; a friend who dies is remembered gently (a letter, a keepsake, a bench), as the Gazette does: how they lived, never how they died.
- No romance (owner, 2026-11-07).
- No villain who wins, no real threat, no one humiliated.
- Nothing sacred, ceremonial or from a real culture's rites; no weapons.
- Nothing that needs golf to finish. Every chapter works for a player who never putts.
- Nothing locked to a real-world day. A chapter can be read in one sitting or over a week.
- Nothing that makes the player's life harder for a choice they made (people may like them less; that is all).

### 2.5 Tension, within the rules

Stories may have friction (`docs/rpg-design.md`, section 19.6): a neighbour who does not like the newcomer, a feud the player may end up on one side of, a rival, the bureaucrat. Every friction resolves or softens within its chapter or volume, and the player is never punished for a side they took.

## 3. The volume form

Every volume is one data file (`src/rpg/compendium/volumes/<id>.js`) that fills in the same form. The story engine runs any volume that fits the form: a new volume is new writing, not new code.

| Field | What it holds |
| --- | --- |
| `id`, `title`, `number` | `volume-one`, "The Census", 1 |
| `question` | The question the volume opens, in one line |
| `answer` | The answer, in one line (kept out of every player-facing string until the end) |
| `feeling` | What it should leave the player with, in a few words (for the read-through, not the game) |
| `opensWhen` | An unlock rule (`src/lib/unlocks.js`): for Volume One, accepting the invitation; for later ones, the volume before finished, plus anything else |
| `cast` | Person keys, new and returning, each with their role in the volume |
| `chapters` | The chapters in it: each a chapter id, the province, whether it is required, and the beat it carries |
| `clues` | Each clue: an id, the chapter it sits in, what it reveals, and which clues together point to the answer |
| `finale` | The scene that answers the question, and what unlocks it (an unlock rule over the clues found) |
| `afterwards` | What changes for the player when it ends: who moves where (through the lens, never the shared Chronicle), the player's new title, new storylets and roles that open |
| `rewards` | Keepsakes, stamps, a page in the Census Book, coins and merit (rows in the economy) |
| `bureaucrat` | Optional: the scheme in this volume, where it shows, how it fails |
| `kind` | `launch`, `blossom` or `harvest` |
| `opens` | The day it opens (UTC): the second Saturday of March for Blossom, of September for Harvest; none for Volume One, open from release |
| `traceSlots` | Optional lines a dealt chapter may carry while the volume runs; never needed by the finale |
| `readThrough` | Who read it through as a player, and when. **A volume without `readThrough` never opens** |
| `landmark` | The Big Loop oddity (`TOWN.landmarks`) the volume leaves its mark on: someone moves into it, it gains a door, a plaque, a light. Volume One: the toy rocket, Peregrine's home. Each volume claims a different one (owner, 2026-11-07); there are eleven |

Chapters keep the shape `docs/rpg-design.md` gives them (arrive, meet, the local custom, a small trouble, be counted), as hand-written sequences of storylets.

## 3a. Monthly chapters: dealt, with one hero touch (owner, 2026-11-07)

A province that arrives after launch gets its chapter the way it gets its kit (`src/lib/province-kit.js`): **dealt once at approval, from the province's theme, and stored as positions in append-only lists**, never dealt again, so a released chapter never changes.

| Part | What it is |
| --- | --- |
| **The skeleton** | Five beats in every chapter: Arrive, Meet, the Custom, the Trouble, Counted. Optional: one trace line in the Counted beat, never a clue any finale needs, and an Inspector Fold beat. Peregrine's trace (from `PEREGRINE_TRACES`) is shown only to a player who has not yet filed Volume One, and drops once they have (owner, 2026-11-14); a later volume's comes from its `traceSlots` |
| **The theme almanac** | Per kit theme (`KIT_THEMES`): customs, odd things to find, what people are proud of, weather sayings, keepsakes. Append-only lists, like the kit's words |
| **Beat cards** | Per beat, interchangeable scene templates. Each declares what it needs: a theme, a person of a temperament, a kind of place in the district (a shop, the water, the landmark) |
| **Trouble kinds** | Lost, stuck, a dispute or feud, a celebration short of something, a misunderstanding with the Ministry |
| **Resolutions** | Find, fix, mediate, gather, deliver, perform, each through a pastime (deliveries, fishing, gnomes, postcards, passenger rides) |
| **The cast** | The province's residents and its district, cast by temperament (the prickly one has the dispute, the shy one the lost thing), through the social web |

- **`dealChapter`** in `src/lib/chapters/deal.js` deals a pack (almanac, chapter, postcard, champion, and the province part: flavour, crest, welcome) once at approval, one seed per part (`CHAPTER|<province>|<theme>|<part>|<round>`), and stores it as positions in `PACKS` (`src/lib/chapters/packs.js`, main's side, pure), never in `approved-terrain.js`. The owner's desk shows it in the province's own entry on Places (its chapter tab), where any one part can be dealt again, and writes the pack line beside the terrain line. Built packs are pinned by `tests/fixtures/packs-golden.json` (`docs/design/m7-compendium.md` 8, H4 and H10).
- **Variety, held by tests**: no trouble kind within three provinces of the last; no custom used twice in a theme; no two provinces in a row solved the same way. Every chapter passes the checks in section 5.
- **Postcards from the delegates** (owner, 2026-11-07): a province's delegate writes to the player before the province arrives (a postcard at the Post Office, through the shared activity cue): who they are, what home is like, one thing to look for. Written from where they are, so it reads true; dealt with the chapter and part of the hero touch.
- **Inspector Fold in monthly chapters** (owner, 2026-11-07): about one chapter in four, never two in a row, as one beat (he tries to tidy away the province's custom; the town wins). A volume with a Fold scheme may use him more. A test holds the rule.
- **One hero touch a month** (owner, 2026-11-07): the owner writes the custom in a line, one line for each resident, and may rewrite any one beat, about 20 to 30 minutes. **The office gives her something to work with**: each hero slot shows the dealt draft and two or three alternatives in the house voice, to pick, edit or replace. Hero lines are the owner's own words, so they are kept as text: committed to `src/lib/strings.js` under the province's keys, through the same ready-made message to the Base44 agent the office already writes for approved terrain, and checked by the voice rules like every line. If the hero touch is not done by the 24th of the month before arrival, the dealt draft releases as it is, and is final. Drafts are dealt at approval and hero-touched ahead from the desk's galley tray, so there is always a backlog of finished chapters (owner, 2026-11-14).

## 4. Preproduction: what goes into a volume

Each step leaves a document in `docs/volumes/<id>.md`, so the reasoning travels with the volume.

| Step | Produces |
| --- | --- |
| 1. The pitch | One page: the question, the answer, the feeling, why this volume now |
| 2. The cast | Who is in it; how each speaks; what each wants |
| 3. The beat sheet | The arc chapter by chapter: what each reveals and how it moves the question |
| 4. The clue map | Where each clue sits, so the answer is fair and the chapters work in any order |
| 5. Afterwards | What the town is like for the player when it ends |
| 6. The writing | The chapters, in the house voices, in English, into `src/lib/strings.js` |
| 7. The read-through | Someone reads it as a player would: does it land, is it fair, is it kind? The owner's reviewer reads here |
| 8. The checks | Section 5, passing |

## 5. The checks

The full list is `docs/design/m7-compendium.md`, section 8: the form, any order, no golf needed, the town agrees, the voices, the canon, the budget, the dealer and packs, the engine and champions. They run in `tests/compendium.test.js`, `tests/compendium-volumes.test.js`, `tests/compendium-quests.test.js`, `tests/compendium-pins.test.js`, `tests/chapters.test.js` and `tests/champions.test.js`.

## 6. How it reads the town

- **The Chronicle and the social web are the truth.** A volume reads them; it never writes to them.
- **What the player changes is theirs.** A volume's `afterwards` changes only the player's own copy of the town, through the lens (`src/chronicle/lens.js`) and the Ledger, as everything the player does in Ministry Permits does.
- **Context and memory**: lines vary with `contextOn` (season, weather, time, events) and the Ledger (who the player helped, what they gave), so a volume played in winter and one played in summer read a little differently.
- **Provinces that arrive later** fit the canon through their pack (`docs/rpg-design.md`, section 11): a small clue slot lets a monthly chapter carry a trace of a running volume without being written into it.

## 7. Where the code lives

| Part | Where |
| --- | --- |
| The volume engine (reads the form, tracks clues and the finale, applies `afterwards`) | `src/rpg/compendium/engine.js`, on the quest engine and storylets (`docs/rpg-design.md`, section 9) |
| The volumes, as data | `src/rpg/compendium/volumes/` |
| Their preproduction | `docs/volumes/` |
| Their words | `src/lib/strings.js` |
| The checks | `tests/compendium.test.js` |
| The places a volume or chapter needs in a province | `STORY_NEEDS` in `src/lib/story-places.js` (`docs/story-places.md`); a beat card asks only for baseline kinds unless the district offers more |

Built with Ministry Permits' story step (section 17, step 13); the canon and Volume One's preproduction can be done now.

## 8. Open questions

1. ~~How often a volume arrives~~: twice a year, with a tentpole each (section 1).
2. **Volume One**: the pitch, cast, beat sheet and clue map, to be worked through with the owner (`docs/volumes/volume-one.md`).
3. **The first enumerator**: settled in part (joyful, eccentric, on the move); the rest in `docs/volumes/volume-one.md`.
4. ~~The bureaucrat~~: Inspector Fold (`docs/volumes/volume-one.md`, section 2a).
