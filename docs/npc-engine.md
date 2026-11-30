# The Puttington Chronicle: an NPC engine for the Gazette

Design review, 2026-11-06. Read against `main` at `17a1a37` and the `rpg-design` branch at `eb30e55`. Decisions in section 12; the design is agreed. Nothing built yet.

## 1. The constraint that decides the architecture

Puttlandia runs on the Base44 Free plan: no server code, no workflows, and no player ever reads another player's records. So there is no database where "the town" can live and no cron job that moves someone in on a Tuesday.

**The answer is the one the holes already use: the town is a seed.** Who lives in Puttington on a given day, who arrived, who left and what the Gazette says about it are a pure function of the UTC day. Every player computes the same town on the same day, offline, with no shared storage. Back issues of the Gazette are free: any past day can be regenerated.

## 2. What the repo already gives us

| Built | Role in the Chronicle |
| --- | --- |
| `src/game/rng.js` (`createSeededRng`, `hashString`) and `dayKey()` in `save.js` | The clock and the dice |
| `src/game/citizens.js`: approved pool of 51 Polyfork humanoids, `standInLook(id)` | Base bodies for residents, and the understudy pattern |
| `TOWN.walkers` (16 fixed) and `keeper`s (8) in `town-layout.js` | The permanent cast; the walker list becomes "fixed cast + today's residents" |
| `HOUSEHOLDS` (8 homes, tappable, speak from indoors) | Where residents live; the hook for "who lives here now" |
| `chatter.js`: tags (event, season, time, player state), no-repeat rotation | How residents talk, including about their own news |
| The Gazette dialog in `routes/town.jsx` and `GazetteExtra.jsx`; `withGazetteRead` | The surface, and the unread badge on the sign |
| `rpg-design`: province packs with residents, storylets, the Ledger, "a resident moves in" as a town change | The consumer. The Census should read this population, not invent a second one |

Gap worth noting: citizens today are spawned with **no Polyfork params at all**. Every Villager is the same Villager. The dynamic-model knobs are untouched.

## 3. Recommended shape

A new pure layer, `src/chronicle/`, no three.js, no React, no network, tested like the generator. It works with Ministry Permits off; the RPG reads from it.

| File | Role |
| --- | --- |
| `src/chronicle/residents.js` | `makeResident(seed)`: base body, look knobs, name, age, two liked tags and one puzzlement, a speech quirk, a household. Pure |
| `src/chronicle/chronicle.js` | `townOn(day)` (who lives where) and `eventsOn(day)` (what happened). Pure |
| `src/chronicle/looks.js` | Seeded knob choices from approved allowlists; the understudy colours from the same choices |
| `src/chronicle/notices.js` | Gazette templates, slot filling, which events make the paper |
| `src/dialogue/engine.js` | Every NPC line: authored, templated and news-driven, with the voice rules enforced (section 5). Replaces `src/lib/chatter.js` |
| `src/dialogue/lines.js` | Line metadata: register, cheeky or clean, when it may be said, its slots. Words stay in `strings.js` |
| `src/people/registry.js` | One register of everyone who is not the player: the fixed cast and the Chronicle's residents (section 6) |
| `src/chronicle/content.js` | Append-only lists: first names, surnames, life-update kinds, notice templates, approved garments, with eras (section 7) |
| `town-layout.js` / `town.js` | `castFor(day)` replaces the static walker list: fixed cast plus today's residents |

### 3.1 The simulation: slot timelines, not a history replay

Replaying every day since launch to know today's town grows forever and makes a bug in day 40 rewrite day 400. Instead:

- The town has **slots**: a bed in a household, a room at a lodging house.
- Each slot has its own timeline of tenancies, generated from `hash(slotId, n)`: tenant n arrives on day A, stays a seeded length, leaves (moves away, retires, or, rarely, an obituary) on day B. Tenant n+1 arrives after a seeded gap.
- `townOn(day)` walks each slot's timeline to that day: cost is slots x tenancies so far (a few hundred steps a year), and slots never affect each other.
- Life updates are per resident per day: `hash(residentId, day)` against a small chance, then a seeded kind (took up the trombone, won the marrow show, feuding with the gnome census, repainted the door, adopted a goose).

Proposed starting dials (all data, tuned in playtest):

| Dial | Proposal |
| --- | --- |
| Population | About 17 residents beyond the fixed cast (19 slots: 10 Lodging House rooms, 8 flats above businesses, No. 1 Loop Lane) |
| A newcomer | Every 3 days or so on average, never three weeks without one (occasionally two in a day) |
| Departures | Matched to arrivals so population holds steady |
| Life updates | 1 to 3 in each day's paper |
| Obituaries | One every two months or so on average, the first in March 2027; elderly residents only (78 or older, after at least 60 days in town) |
| Visible in town | Newcomers walk for their first week; the rest rotate in by day |

### 3.2 Who never changes

The fixed cast is permanent and never appears in a departure or obituary: the 8 keepers, the 16 named walkers, the founding families in the 8 homes, every province resident and delegate, and anyone with a role in a Ministry Permits chapter. The Chronicle only moves its own residents.

## 4. Dynamic models: what Polyfork gives us

Surveyed on 2026-11-06 for all 51 approved bodies (`qa/polyfork-bodies.js`). Every body is a program with knobs on one shared skeleton, so the Idle, Walk and Run clips and `pose.js` work unchanged; a rebuild is about 14 ms, under 4,000 triangles, one material. What the published bodies actually expose:

| Knob | On | Notes |
| --- | --- | --- |
| `figure` | All | masculine or feminine; every garment refits to it |
| `age` | Most | kid, teen, adult, old. Residents only ever get adult or old |
| `build` | All | girth, roughly 0.86 to 1.18 |
| `expression` | About half | neutral, warm, stern, weary, alert, squint |
| Colour zones | All | 8 to 42 per body, each tagged fabric, leather, metal, rubber, skin, hair or glass |
| Toggles and colourways | About a third | hat, gloves, satchel, sunglasses, suitcase; named colourways with presets |

**No garment slots.** Polyfork's 14-slot outfit builder is its own character creator, not a runtime knob on published bodies. So there is nothing to swap and no garment allowlist to keep; variety comes from body choice, figure, age, build, expression, toggles and recolouring. That is still a lot: 51 bodies times two figures, a build range and free colour on every zone.

The plan:

- **Few bodies, many people.** Residents start from a handful of base bodies and get their individuality from seeded knobs. One module download makes dozens of distinct people, which is lighter than today's 16 distinct walker modules.
- **Colour: variety, not the brand palette.** Residents dress in the whole spectrum, not the UI's pink, gold and mint. Pure random colour reads as clown costumes, so outfits are dealt from a wide **wardrobe palette** (around 50 colours: earthy, muted, pastel and bright, across every hue) with simple outfit rules: one statement colour, one or two supporting colours, the rest neutrals. Fabric zones take the outfit; leather, metal and rubber get their own small ranges so belts and boots stay believable. The UI keeps the brand palette; the people don't wear it.
- **Skin and hair are colour zones, not knobs.** A skin tone is dealt from a realistic range onto `skin`, with the zones made of skin (`crease`, `mouth`) shaded to match; hair, brows, stubble and moustache share a hair colour.
- **Age is a visible clock.** On the town calendar a resident moves from `adult` to `old`, and their hair zones grey over the months before that. This is what makes an obituary land as the end of a life the player watched, rather than a random deletion.
- **Spread the builds.** At ~14 ms each, build residents a few per frame after the square's own models load, the same way the village is deferred today. Phones keep their three-walkers-in-four rule.
- **Understudies follow the knobs.** `standInLook` takes the resident's chosen colours, so the primitive figure matches the model that replaces it.

**A problem in today's cast.** The pool's rule is "no children", but the trainspotter body (a current walker) offers only `kid` or `teen`, and the porter and spectator default to `teen`. The porter and spectator can be set to `adult`; the trainspotter cannot. The trainspotter walker now wears the Passenger body (section 12). The porter and spectator are now always built as adults, and the trainspotter body is retired from the applicant pool (section 12).

## 5. The dialogue engine

Today's townsfolk talk through `src/lib/chatter.js`: a no-repeat rotation of authored lines, with topical lines for the day's event, season, time and player state. It is good and stays the core. What it can't do is speak for people who didn't exist when the strings were written, or know what happened in town. The dialogue engine extends it rather than replacing its behaviour.

**One call for every line**: `speak(person, context)` returns the next line for anyone: a keeper, a walker, a household, a Chronicle resident, the ace remark, later an RPG storylet.

**Where lines come from**, in priority order:

1. **Topical**: today's event, season, time of day, player state (as now).
2. **News**: the Chronicle's events. A newcomer's arrival lines for their first week; neighbours gossiping about it ("Have you met Mavis? She introduces her houseplant."); a resident talking about their own life update; a departure.
3. **Everyday**: the person's own rotation, no repeats until all heard (as now).

**Generated residents get authored templates, never generated prose.** Tone can't be guaranteed by an algorithm, only by writing. Every resident line comes from a hand-written template with slots ({neighbour}, {landmark}, {province}, {hobby}, {thing}). Each resident is dealt a set of templates by seed, so they keep a consistent personality. A speech quirk is a family of templates written in that voice (the over-sharer, the pedant, the gossip, the optimist), not string mangling.

**The voice rules from `AGENTS.md`, enforced by data and tests, not by memory:**

| Rule | How the engine holds it |
| --- | --- |
| Ministry never cheeky | Every line declares its register: `ministry` or `townsfolk`. A `ministry` line marked cheeky fails a test |
| About one line in three or four is cheeky, never more than one per person | A person's dealt set holds at most one cheeky line; the test checks every fixed-cast member and 1,000 generated residents |
| No one is "the cheeky one" | Every townsperson's set holds exactly one cheeky line where the pool allows |
| The student, and anyone who could read as a child, is always clean | A `clean` flag on the person; the deal skips cheeky templates for them |
| Golf's own words only, nothing that only works dirty | A cheeky line must use a word from the golf lexicon; a blocklist (anatomy, sex words, alcohol) fails any line. The lexicon check catches drift; the human review is still the real gate |
| Never about the player, their body or name | There is no {player} slot. Townsfolk templates cannot name the player at all |
| One joke per line, short | A length limit sized to the bubble's 4.7 seconds; a test fails over it |
| Never joke about the dead | A resident who has died can be mentioned only through a dedicated, always-clean "remembering" template family ("Feeding the duck for Harold now."), for a set time after the obituary |
| Never promise a rule the game doesn't have | News lines come from Chronicle facts only; a topical line must stay true while its tag holds (as now) |
| Spanish gets no wordplay | Retired 2026-11-08 with Spanish itself; no `spanishLiteral` flag is needed |

**Memory**: the device store (`puttlandia_chatter_v1`) keeps working; it gains news lines heard, so a player hears each arrival line once.

## 6. One register for every NPC (the light refactor)

Today the people who talk are spread across four places: keepers inside `TOWN.buildings`, `TOWN.walkers`, the `TOPICAL` map, `HOUSEHOLDS` in `town-layout.js`, and the walker's ace line in `ace.js`. The key art and the ace crowd draw bodies from the pool separately. If the Chronicle is added beside that, the town has two kinds of people with two sets of rules. Instead:

- **`src/people/registry.js`**: one list of everyone who is not the player. Each entry has: id, kind (`keeper`, `walker`, `household`, `resident`), body (pool id), look (knobs), name, register, `clean`, voice, and line set. The fixed cast moves here as data; `town-layout.js` keeps only where people stand and how they walk (`side`, `roams`, `speed`), referring to registry ids.
- **`townPeople()` and `townHouseholds()` become thin adapters** over the registry, so `town.js` and `routes/town.jsx` barely change.
- **Stable keys.** Walkers are keyed by list position today (`walker:0`); adding a resident would shift those keys. They become `walker:<id>`. The chatter store is a convenience, so old keys are simply dropped by the sanitizer (a player may hear a line again once).
- **Voice exceptions are listed, not hidden.** Every keeper's and walker's one cheeky line is marked in `src/people/cast.js`, and `REVIEWED_EXCEPTIONS` in `src/dialogue/voice.js` lists any line kept despite a rule. It is empty: the one line that broke a rule (the mechanic's) was removed.
- **The fixed cast gets dynamic looks too.** Each keeps its current base body, with a hand-picked knob set, so the existing walkers stop being identical copies of their pool entry without changing who they are.
- **The ace crowd and the key art draw from the registry**, so a newcomer can turn up clapping at your ace.
- **Behaviour is pinned before anything moves.** A golden test records the line sequence every current keeper, walker and household gives for a fixed seed, before the refactor. Keepers and households give exactly the same sequences after it. Walkers give the same lines and the same topical lines first; only the shuffle of their everyday lines changes once, because the shuffle is seeded by the key and the key is now who they are. Their routes round town change once for the same reason.

## 7. The Gazette: Town Pages

Below the ace front page (when there is one) and today's board, a **Town Pages** section:

- **Comings and Goings**: arrivals, with where they came from (a province, which ties the world in) and departures.
- **Around Town**: the day's life updates.
- **Notices**: the lost golden ball, bench plaques, the occasional council matter.
- **In Memoriam**: rare, fond, never a cause of death.

Voice follows the copy-tone plan: the Gazette is the Ministry, dry and deadpan; a quoted resident gets the townsfolk voice and its occasional cheek. A pink dot on the Gazette's sign when there is a newcomer, like Extra.

**The paper should be backed by the town.** A newcomer is only "new" if you can find them:

- A moving van outside their home on arrival day (needs a footprint test entry).
- They walk the loop for their first week and have arrival lines when tapped.
- Their home answers a tap with their own line while they live there.
- On departure, the home's line changes and a vacancy sign goes up until the next tenant.

## 8. Relationship to Ministry Permits

One population, two layers.

- **The Chronicle is the base**: shared, seeded, the same for everyone, present with the RPG off.
- **The RPG is per player**: friendship, favours and the Census are facts in that player's Ledger about Chronicle residents. Province packs call the same `makeResident`.
- **Per-player rendering**: if a player has befriended a resident who is leaving, their copy of the paper (and a letter at the Post Office) tells it as a friend moving away. The event is shared; how it reads is personal.
- **Order**: the Chronicle lands before Ministry Permits, so the RPG builds on it instead of the other way round.

### The contract (built in phase 6, `src/chronicle/lens.js`)

What the RPG gives the Chronicle, and what it gets back. Every function is pure and works out any day again, so nothing new is stored; the RPG files what counts in its Ledger by the stable keys.

| The RPG gives | |
| --- | --- |
| `makeLens({ friends, cares })` | Person keys from the Ledger (`resident:<id>`, as `residentKey`). `friends`: befriended. `cares`: anyone the Ledger cares about (quest givers, chapter roles); always includes friends |

| The RPG gets | |
| --- | --- |
| `personalPaper(day, lens)`, `townPages(day, back, { lens })` | The Town Pages as this player reads them. A friend's departure or milestone birthday in the friend's words (`FRIEND_MOVES`, `FRIEND_RETIREMENTS`, `FRIEND_BIRTHDAYS`; items carry `friend: true`) |
| `lettersOn(day, lens)` | `[{ id, day, kind, from, name, text }]`: a friend's farewell on the day they leave and a postcard `LETTER_DAYS` (7) later. In the friend's own voice (townsfolk). The `id` is stable, for filing "read" once. Shown at the Post Office, which is the RPG's to build |
| `ledgerFacts(day, lens)` | The day as facts: `chronicle.arrived`, `chronicle.left` (`how`: move or retire), `chronicle.died`, `chronicle.birthday`, `chronicle.news`, each with a key like `2026-11-20\|chronicle.left\|resident:lodging-3-2` |
| `speak({ ..., offers })` | A storylet, quest or letter line said by anyone, as an offer: `{ id, to, key or text }`. The offering system tests its words against `src/dialogue/voice.js` |

**The same town for everyone, endings included** (Sam, 2026-11-06). A lens changes how news reads, never what happens. A friend who dies has the same obituary, bench plaque and remembrance as anyone, and the RPG gets `chronicle.died` for them; a friend who dies writes no letters. Anything the RPG wants to do with that (a storylet at the bench, a line from a mutual friend) is the RPG's, through `speak` offers.

**What the lens does not do.** It never changes what happens, who lives where, who is out walking or what the shared paper says; it never stores anything; and it never names the player.

## 9. Pitfalls

- **Append-only is not enough.** `names.js` stays safe because it stores indices. A pick of `hash % list.length` silently changes the moment a list grows, which would rename every past resident and rewrite every back issue. Every list carries **eras**: content added on a date only affects slots and events after that date. Mirror the generator's version freeze with a golden test: the first N days of the Chronicle never change.
- **Obituary tone.** Elderly Chronicle residents only, after a visible life in town; fond, short, about how they lived; never how they died; never anyone in the fixed cast or a province. Friends included: the same for every player.
- **No children.** The pool already excludes them, so there are no births. Newcomers arrive as adults.
- **Spanish.** Slot-filled Spanish templates run into gender agreement ("el nuevo vecino / la nueva vecina"). Either every template is hand-written in both languages with neutral constructions, or the Town Pages ship English-first.
- **Clocks.** Same as the daily hole: a device with the wrong date sees the wrong paper. Already accepted.
- **Base44 navigability.** Content stays in data files with tests that fail when something is missing, so the Base44 agent can add a life-update kind or a template safely after the downgrade.

## 10. Tests to add

- Determinism: same day, same town, in the page and in a worker.
- Golden Chronicle: the first N days match a fixture forever.
- Population stays within bounds over five simulated years.
- Every resident's body is in the approved pool; every garment is on the allowlist.
- Every event kind has strings in every language shipped.
- No fixed-cast member ever leaves or dies.
- Obituaries only for residents above the elderly threshold who lived in town a minimum time.
- New props (moving van, vacancy sign, lodging house) pass the footprint test.
- Voice: every line has a register; no `ministry` line is cheeky; at most one cheeky line per person; `clean` people never get one; cheeky lines use the golf lexicon and none hits the blocklist; every line fits the bubble.
- No template has a player slot; the dead appear only in remembering templates.
- Refactor golden test: every current keeper, walker and household says the same sequence for a fixed seed before and after.
- Wardrobe: every resident outfit has one statement colour and passes the outfit rules; colours come from the wardrobe palette, not the UI tokens.

## 11. Phases

0. **Done (2026-11-06).** Polyfork knobs surveyed (`qa/polyfork-bodies.js`): no garment slots, so no allowlist is needed.
1. **Done (2026-11-06), branch `people-registry`.** The people registry (`src/people/`), the dialogue engine (`src/dialogue/engine.js`, formerly `src/lib/chatter.js`) and the voice rules (`src/dialogue/voice.js`), with today's cast moved in. Keepers and households say exactly what they said (golden fixture); walkers say the same lines, keyed by who they are.
2. **Done (2026-11-06), branch `chronicle`.** `src/chronicle/` pure, with tests: slot timelines, residents, events, the Gazette's Town Pages in words. No visuals yet.
3. **Done (2026-11-06), branch `town-residents`.** Residents walk Puttington with dealt looks (wardrobe palette, skin, greying hair, age, build) and their own lines through the dialogue engine. Every knob checked against the live Polyfork bodies.
4. **Done (2026-11-06), branch `gazette-town-pages`.** The Town Pages in the Gazette's dialog, as mocked up: comings and goings with a "find them" walk for newcomers out in town, around town, in memoriam, a week of back issues, a quiet-day line, and "New" on the Gazette's sign until it is read. Notices (the lost golden ball, bench plaques) are left for later.
5. **Done (2026-11-06), branch `town-move-in`.** The Lodging House and No. 1 Loop Lane in the village, a removal van on moving day, a for-sale sign while Loop Lane is empty, homes that speak with whoever lives there, Notices in the Town Pages, and `townDay(day)` (src/lib/town-day.js) as the one read-only view of the town for every screen. Only two free plots exist round the Big Loop, so Loop Lane is one cottage, not three; the Lodging House has ten rooms.
6. **Done (2026-11-07), branch `npc-phase-6`.** `speak(person, …)` in `src/dialogue/engine.js` is the one call for every line (offers, then topical and news, then everyday; it names the speaker too), and the town screen uses nothing else; the ace remark is the first offer. `src/chronicle/lens.js` is Ministry Permits' way in: a lens from the Ledger (`makeLens({ friends, cares })`), the paper told through it (`personalPaper`, and `townPages(..., { lens })`), letters from departing friends (`lettersOn`), and the day as Ledger facts (`ledgerFacts`). With no lens everything is the shared town, exactly (tests/lens.test.js). Nothing in `src/rpg/` yet: the RPG builds the lens from its Ledger and the Post Office that shows the letters.

### Backlog

- **Spanish for the Chronicle** (dropped 2026-11-08: Spanish was removed, `docs/remove-spanish.md`; kept as history): hand-written Spanish templates for the Town Pages (`src/chronicle/words.js`, including the `FRIEND_` lines and the letters) and residents' lines (`src/chronicle/sayings.js`), written with neutral constructions so gender agrees, then the English-only test lifted. With it, the `spanishLiteral` flag on cheeky lines, so a translator confirms each golf joke still works.
- **Ministry Permits' side of the contract** (section 8): the Ledger that builds a lens, friendships, and the Post Office that shows `lettersOn`. Built with the RPG, not here.
- **A periodic look for new citizens** (decision 11): a check of Polyfork's catalogue for humanoids the pool has not seen, filed for the owner's review. Belongs with the Surveyor's Office's Polyfork checks (`docs/province-continuity.md`, step 4).

## 12. Decisions (2026-11-06)

1. **Town calendar: one town year per real month.** Residents age on that clock and the age knob shows it. Birthdays can make the paper.
2. **Obituaries: real, with a softer touch.** Elderly Chronicle residents only, after a visible life in town. Fond and short, about how they lived, never how they died, and never anyone in the fixed cast or a province (only the Chronicle's own residents). A friend dies like anyone: the same obituary for every player (Sam, 2026-11-06: the town is consistent, and mortality is part of it).
3. **Homes: founding families permanent.** The eight founding households never move. Newcomers arrive at a new Lodging House; No. 1 Loop Lane changes hands, with a sign between tenants (only one free plot was left for it).
4. **Town Pages are English first.** (History: Spanish was removed on 2026-11-08, so the game is English throughout.) Spanish players see the rest of the game in Spanish and the Town Pages in English until hand-written Spanish templates are added. Tests check strings for English only until then.
5. **Colour: a wide wardrobe palette, not the brand palette** (decided 2026-11-06). Outfit rules keep it looking dressed, not random.
6. **Every NPC's dialogue follows the voice rules through one dialogue engine, and today's townsfolk move into the same register** (decided 2026-11-06), with their current lines and behaviour unchanged.
7. **Generated residents' lines are English first** (decided 2026-11-06), like the Town Pages, for the same gender-agreement reason. The fixed cast stays bilingual. (History: Spanish was removed on 2026-11-08.)
8. **The trainspotter walker wears the Passenger body now** (decided 2026-11-06): same person, same lines. The trainspotter body offered only kid or teen. Walkers now have a `who` (the person) separate from their body, so a swap like this changes nothing else.
9. **The mechanic's "unsatisfied" line is removed** (decided 2026-11-06). The voice rules have no exceptions left.
11. **The pool grows by review, never by itself** (decided 2026-11-08). Polyfork's library keeps growing, so new humanoids are looked for from time to time and listed as candidates. A candidate joins `CITIZEN_POOL` only after the owner approves it, on the same fit-and-tone check as a terrain, with its age knob checked (an adult default or an `age: "adult"` param; a body that offers only a kid or a teen never joins). New bodies widen future choices only: a released cast, a resident already dealt and a player's chosen citizen never change because of them.
12. **Province residents are province content, resolved here** (decided 2026-11-08). A province's data says who lives there and what they wear; `src/people/registry.js` resolves every province's cast through one shared adapter, under `local:<province>:<resident>` keys; their words live in `src/people/cast.js` and are said by `speak`. They are fixed cast (section 3.2): never moved or retired by the Chronicle.
13. **Animals and insects are not people** (decided 2026-11-08). They are a separate creature category: authored per province, drawn through the same Polyfork pipeline, never in the people registry, never given friendship, standing or dialogue rotation, and never a companion. See `docs/province-continuity.md`, Decisions.
10. **The applicant pool is grown-ups only** (decided 2026-11-06). The porter and spectator are always built as adults, wherever they appear (applicants, walkers, key art, the ace crowd, the statue). The trainspotter body is retired from the pool: never dealt again, but a player who already chose it keeps it. Removing it reshuffles which three applicants a player is dealt, once.