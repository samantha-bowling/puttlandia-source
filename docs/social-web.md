# The town's social web: a brief for the NPC work

Status: **sections 3 to 6 built** on branch `social-web` (2026-11-08); see section 10. Written 2026-11-07 against `main` at `c7122a7`. Agreed with the owner.
For: the session that owns the NPC work (`src/people/`, `src/chronicle/`, `src/dialogue/`). Read
`docs/npc-engine.md` and `AGENTS.md` first.

## 1. What and why

Puttington's people should know each other: neighbours, old friends from the same province, people who share a
hobby, and the odd rivalry or feud. Today they don't. A resident's gossip line ("Have you met {neighbour}?
Lovely. Very keen on {neighbourHobby}.") picks **a different random resident every day**
(`src/chronicle/sayings.js`, the `gossip` line: `others[hash(id|gossip|day) % others.length]`), so nobody
actually has a neighbour.

The web fixes that for every player, with Ministry Permits on or off.

## 2. Decisions this builds on (owner, 2026-11-07)

- **The town is the same for everyone.** The web is town truth: a pure function of the day, like the Chronicle,
  computed the same on every device. It stores nothing.
- **What a player does to the web is theirs alone**, and is not part of this brief. Ministry Permits will later
  add the player's side (how each person regards them, introductions they make, sides they take) in the
  player's own Ledger, read through the lens (`src/chronicle/lens.js`). The web never changes because of one
  player. Leave the seams named in section 7; build none of the RPG side.
- **It is a module in the people layer, not an engine.** It has no clock of its own; it runs on the Chronicle's.

## 3. The shape

`src/people/web.js`, pure (no three.js, no React, no network, no storage), tested like the Chronicle.

```js
tiesOn(day)            // every tie on that UTC day:   [{ id, a, b, kind, since, subject? }]
tiesOf(personKey, day) // one person's ties that day, closest first
feudsOn(day)           // the live feuds that day:     [{ id, a, b, subject, since, until }]
```

- `personKey` is the registry's key (`src/people/registry.js`): `keeper:<building>`, `walker:<who>`,
  `home:<id>`, `resident:<id>`. Province people and delegates will use the same kind of key later
  (`local:<province>:<n>`, `delegate:<province>`); design for more kinds arriving.
- `day` is a UTC day key, from the shared clock (`src/lib/clock.js`: `dayKeyOf`, `dayIndex`), as the Chronicle uses.
- A tie's `id` is stable and order-free: `tie:<smaller key>|<larger key>`, so the RPG can file things under it.

### 3.1 Kinds of tie

| Kind | Between | How it is made |
| --- | --- | --- |
| `neighbour` | People in the same building (the Lodging House's rooms, a flat and the business below it, a founding home and the next one round the Big Loop) | From where they live (`slot`, `place`) |
| `old-friends` | People from the same origin (`origin` in `content.js`) | Seeded, a chance per pair |
| `kindred` | People who share a hobby or a liked taste (`hobby`, `likes`) | Seeded, a chance per pair |
| `rival` | People with the same hobby who are both keen on winning it (the marrow show, the bench by the pond) | Seeded, rare |
| `feud` | A rival pair, for a while, about a named subject | Seeded from a dated list of subjects (section 3.4) |

The fixed cast's ties are written by hand, beside their lines in `src/people/cast.js` (who knows whom among
the keepers, walkers and founding families), and may include a few residents' slots ("whoever lives in No. 1
Loop Lane").

### 3.2 Rules

- **Symmetric**: if a knows b, b knows a, with the same kind.
- **A few each**: two to five ties per person, at most one rival; a newcomer starts with their neighbours
  only and gains the rest over their first fortnight (seeded day by day).
- **Comings and goings**: a resident's ties start when they arrive and end when they leave (`residentsOn`).
  Nobody has a tie with someone who is not in town.
- **The dead**: a resident who has died has no ties. Anyone who knew them may speak of them only through the
  remembering lines that already exist (`REMEMBERING` in `sayings.js`), for the time `REMEMBER_DAYS` allows.
- **`clean` people** (the student, anyone who could read as a child) have only `neighbour`, `old-friends` and
  `kindred` ties: never a rival or a feud.
- **Feuds are petty and end.** At most two live in town at once; each lasts a seeded 10 to 30 days, then ends
  (made up, or simply forgotten). Never involving a newcomer in their first week, or anyone in their last week
  in town.
- **Nothing existing shifts.** Draw every new choice from its own seed (`createSeededRng("web|...")`), never
  from the resident's existing generator, so no resident's name, body, hobby or anything else changes.
  `makeResident` is not edited.
- **Dated content.** Feud subjects, and any other new list, are dated, append-only eras in `content.js`
  (`era(since, [...])`, its header rules), with `since` set after the day this lands.

### 3.3 Temperament (owner, 2026-11-07)

Every person has one temperament, the same on every device, for life. It is town truth, like the web: the
base town uses it now, and Ministry Permits reads the same field later, so there is one answer to "who is
prickly".

| Temperament | In the town now | Left for the RPG |
| --- | --- | --- |
| `sunny` | Warm to everyone; gossip is kind | Quick to forgive |
| `prickly` | Slow to warm; gossip has an edge; the likeliest to be a rival | Ribs the player's golf and choices |
| `shy` | Gossips rarely; the shortest lines | Opens up over time |
| `proper` | Cares about manners and rules; likeliest to feud over a rule (the hedge, the bunting) | Sides with officialdom |
| `mischief` | Loves a bit of cheek; the likeliest to start a petty feud | Bored by politeness |

- **Dealt from its own seed** (`createSeededRng("web|temperament|<personKey>")`), never from the resident's
  generator. Weighted, so the town is mostly friendly: sunny 30%, proper 20%, shy 20%, prickly 15%,
  mischief 15%. `makeResident` is not edited; `temperamentOf(personKey)` in `web.js` returns it.
- **The fixed cast is written by hand** in `src/people/cast.js`, beside their ties, to match how they already
  speak. Do not change any of their lines to fit.
- **It shapes the web**: `prickly` and `mischief` weight the rival and feud chances up, `sunny` and `shy` weight
  them down. The section 3.2 bounds still hold.
- **`clean` people** may have any temperament, but still never a rival or a feud. A prickly student is merely
  grumpy.
- **In speech now**: new gossip and feud lines may have a variant per temperament (through `contextOn`), and a
  `shy` person's gossip comes up less often. Never at the player's expense; every variant passes the voice
  rules. Existing lines are not rewritten.
- **Never shown as a label.** No badge or word for a person's temperament on screen. Players learn it from how
  people talk.

### 3.3a Province people, roles and the mix (owner, 2026-11-08)

Since this brief was written, provinces have walkable districts with their own people (`docs/province-residents.md`,
`src/lib/story-roles.js`): founding provinces' **anchors** written by hand (`docs/founding-casts.md`), and
**generated locals** in every other district, all resolved by the people registry as `local:<province>:<id>`.
Temperament covers them too, with two additions.

- **Authored temperaments are read, not dealt.** Every fixed-cast person with a `temperament` in
  `src/people/cast.js` (the founding casts carry theirs; `CAST.locals[province][id].temperament`) keeps it.
  `temperamentOf(personKey)` deals only for people without one.
- **Role-weighted dealing.** A generated local's temperament is dealt from its own seed, as above, but weighted by
  its role (`role` on the district's resident). Put the weights beside the roles in `src/lib/story-roles.js`
  (`ROLE_TEMPERAMENTS`), so roles and their leanings are defined once:

  | Role | Leans toward |
  | --- | --- |
  | `greeter` | sunny, mischief |
  | `custodian` | proper, shy |
  | `keeper` | sunny, proper |
  | `local` | the town's own weights (above) |

- **Every district has a working mix**: at least one `prickly` or `mischief` person (to carry a chapter's dispute)
  and at least one `shy` or `sunny` person (to hold the lost thing, or need help), so a dealt chapter's Trouble beat
  always has someone to cast. If a generated district's dealt cast misses the mix, the **lowest-priority local**
  (the last in the district's order) is dealt again from the next seed until it does: deterministic, and only ever
  that one person. An authored district that misses the mix fails its test instead. **Superseded in part by the
  owner on 2026-11-08 (readiness check):** in a generated district the mix must be **among its locals**, because the
  Trouble beat casts from them. If nobody else among the locals supplies even one half, the local before the last is
  re-dealt too. Founding districts are exempt: their chapters are written by hand and name their people.
- **Monthly provinces**: the surveyor's office shows each dealt temperament with the cast; the owner's hero touch
  may override any, which is then stored with the release and frozen.
- **Tests**: every person has exactly one temperament; authored ones are kept; generated ones follow their role's
  weights over a large sample; every district, authored and generated, has the mix; the founding casts'
  temperaments are exactly as written.

### 3.4 Feud subjects (first era)

Small, specific and absurd, in the town's register: the marrow show, a hedge one inch over the line, who sits
on the bench by the pond, the right way to hang bunting, whether the gnome moved, the Clubhouse pie. Written
in `content.js`, words in `src/chronicle/words.js` (English first, as the Town Pages are; decision 4 in
`docs/npc-engine.md`).

## 4. Wire it in (the visible part)

1. **Gossip names real people.** The `gossip` line in `sayings.js` takes its `{neighbour}` from `tiesOf`
   (a neighbour or kindred tie, rotating by day) instead of any other resident. A resident with no ties yet keeps
   a line that needs no one (a newcomer's arrival talk already covers their first days).
2. **Rivals and feuds have a line or two.** New dated templates in `sayings.js` for a resident in a feud ("The
   hedge is a matter of principle now.") and about a neighbour's feud. They pass the voice rules
   (`src/dialogue/voice.js`): never at the player's expense, clean ones for `clean` people, at most one cheeky
   line per person (the dealt set's rule), golf's own words for any cheek.
3. **Around Town reports feuds** (optional, English first): a feud's start and end in the Town Pages
   (`src/chronicle/pages.js`), only for days after the new era's `since`.

The fixed cast's own lines and their order stay exactly as they are (`tests/fixtures/townsfolk-golden.json`).

## 5. What must not change

- `tests/fixtures/chronicle-golden.json`: the town and the Gazette papers it pins are unchanged. New feud
  notices were to be dated after it, so pinned days print exactly what they printed. **Changed by the owner on
  2026-11-08:** notices start on 2026-11-09 so the feature can be seen now. Papers up to 8 November are untouched;
  papers from 9 November, which did not exist yet, can carry a feud notice beyond what the fixture records.
- `tests/fixtures/townsfolk-golden.json`: every keeper, walker and household says the same sequence.
- No save field, no storage, no network. The Free-plan rules hold (`tests/free-plan.test.js`).
- What a resident says may change (gossip now names a real neighbour). The Gazette's back issues may not.

## 6. Tests (`tests/web.test.js`)

- Determinism: the same day gives the same web, in the page and in a worker.
- Symmetry: every tie appears from both sides with the same kind.
- Bounds: every person has two to five ties after their first fortnight, at most one rival; never more than two
  live feuds; every feud ends within 30 days.
- Comings and goings over five simulated years: nobody is tied to someone not in town on that day; the dead have
  no ties.
- `clean` people never have a rival or a feud.
- Temperament: every person has exactly one, the same across runs; over a large simulated town the shares are
  within a few points of the weights; the fixed cast's are the hand-written ones.
- Nothing shifted: every resident `makeResident` returns is unchanged for a fixed range of slots and tenants
  (compare against today's output, recorded before the change).
- Both golden fixtures pass unchanged.
- Gossip: a resident's `{neighbour}` is always someone they are tied to that day.
- Voice: every new line passes `voice.test.js`'s checks.

## 7. Seams for Ministry Permits (leave, do not build)

- Stable tie ids (`tie:<a>|<b>`), so a player's facts about a relationship can be filed under them.
- `tiesOf` returns plain data the RPG can read alongside the player's Ledger. The RPG will add, in
  `src/rpg/regard.js`: how each person regards the player, the knock-on effect of the player's friends' rivals,
  introductions and the sides taken in feuds, all per player and told through the lens.
- **Temperament** is dealt now (section 3.3). How a player's replies land on each temperament is the RPG's,
  held for the owner's review of the dialogue system; do not build it.

## 8. Part two, later: the monthly town ballot

**Not part of this build.** Settled by the owner on 2026-11-08 (`docs/rpg-design.md`, section 19.7, on the
`rpg-design` branch): **the owner decides, guided by the votes.** The question is written ahead with the monthly
hero touch; players vote in the Gazette from the 8th to the 15th (one vote a month in their own save); a Ballot box
in the owner's desk (the surveyor's office) tallies signed-in players' saves, counts only, never who voted; around
the 20th the owner chooses the result, which ships as code like approved terrain, and the Gazette says "The
Ministry has considered the town's views". It is built with the owner's desk, which is still to be designed.
The feuds this brief deals are what a ballot will usually be about, so keep their ids stable.

## 9. Size

About two and a half days for sections 3 to 6, temperament included, with the fixed cast's ties written by hand. Part two is separate.

The refactor (`docs/refactor-plan.md`) has landed, so build on its services rather than beside them: the clock
(`src/lib/clock.js`), context (`contextOn` in `src/dialogue/context.js`, which feud lines can use to pick a
variant) and the device-store register (`src/lib/device-stores.js`; the web stores nothing, so it adds no entry).

## 10. As built (2026-11-08)

`src/people/web.js`, `tests/web.test.js`. What the brief left open, and how it was settled in the build:

- **Feuds are between Chronicle residents only.** The fixed cast has hand-written rivals, but no names to print and no new
  lines to say it with (their lines are frozen), so a feud involving them could never be seen.
- **`clean` means the fixed cast's flag.** The registry marks every resident `clean` for their lines; reading that here
  would have banned every rival in town. Residents are all grown-ups.
- **Feuds come from fixed windows** (two tracks of 45-day windows, one feud each, track 1 keeping clear of track 0), so a
  feud depends on nothing before its own window and there are never more than two. About eight a year; a feud is
  running on about one day in three. A window with nobody suitable stays quiet.
- **Neighbours.** The Lodging House's rooms and the flats round the square are rings of next-door slots, each flat is
  also neighbours with the keeper below it, and No. 1 Loop Lane with the founding homes either side.
- **Dates (owner, 2026-11-08).** New lines, feuds and the Gazette's feud notices all start on 2026-11-09 (`WEB_SINCE`,
  `FEUD_NOTICES_SINCE`). Both are now frozen, because the feud windows are laid out from `WEB_SINCE`.
- **Friendships can lapse.** Holding everyone to five ties without replaying history means a departure can free room for
  an older friendship, which then takes a newer one's place: about 45 ties a year end while both people are still in
  town. Neighbours, rivals and feuds are not affected in practice.
- **Frozen once players have it** (readiness check, 2026-11-08). `tests/fixtures/web-golden.json` pins ties, feuds,
  notices and every temperament, and is never edited to make a change pass. To change anything later, use what is
  dated: a new era in `WEB_RULES` (the dials) or `NEIGHBOUR_RINGS` (a new room or flat, with its whole ring), a date on
  a written tie (the fourth column of `CAST.ties`), a new stand's `addedOn`. The feud windows and the temperament
  weights are not dated and never change. A temperament does not depend on today's date, even after a fair has ended.

Not built: the owner's desk showing the dealt temperaments (section 3.3a) waits on the desk showing a cast at all
(`docs/province-residents.md`, stage 5). `districtTemperaments(district)` is what it will read. An override for a
generated province goes in `CAST.temperamentOverrides`, set before release and then frozen; a hand-made district
writes its own in `CAST.locals`.
