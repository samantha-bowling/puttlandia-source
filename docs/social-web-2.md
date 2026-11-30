# The social web, second pass: a world of relationships

A refinement brief for the social web (`src/people/web.js`, `docs/social-web.md`), written 2026-11-08 with the
owner against `main` at `f09c376`. It widens the web from Puttington to the whole world, lets relationships warm
and mellow over time, adds feuds at three scales, and gives the RPG and the province system one shared contract
for relationships. Built on `social-web-2` on 2026-11-08, stages 1 to 6 (section 9); section 11 records what the build settled.

## 1. What is there today (read from the code)

- **Only Puttington's Chronicle residents are in the web**, plus the fixed cast's hand-written ties
  (`CAST.ties`). **Province people have no ties**: the founding casts know nobody, not even each other.
- **Rivals** form between two residents with the same hobby who are both keen; they are heard only as gossip.
  Nothing connects them to golf.
- **Feuds**: at most two at once, 10 to 30 days, always between two residents who were rivals. When one ends the
  Gazette says they made up or forgot, and nothing follows.
- **Ties never change kind.** Neighbours, old friends and kindred stay as they began; nobody grows closer, no feud
  turns into a friendship, no rivalry mellows.
- **Cost**: every pair of residents is compared for each day (cached 32 days). Fine for about forty people, not for
  a world of several hundred.
- **Starts 9 November** (`WEB_SINCE` and `FEUD_NOTICES_SINCE` in `src/chronicle/content.js`), and
  `tests/fixtures/web-golden.json` freezes it once players have it.

## 2. Decisions (owner, 2026-11-08)

1. **Move the start date** so this pass lands before the web freezes. The game is not live, so nobody has the web
   yet: `WEB_SINCE` and `FEUD_NOTICES_SINCE` move to the day this pass ships, and the golden fixture is recorded
   once, then, on purpose.
2. **One relationship model for everyone**: townsfolk relate to each other on the same steps as the player relates
   to them (section 3). The world's relationships are town truth, seeded and shared; the player's are the RPG's, in
   their own Ledger. One vocabulary, one set of lines.
3. **Feuds at three scales**: person to person; Puttington against a province; province against province. The
   Atoll and Windmill Canton's forty-year quarrel over the Great Duck Race is the first province rivalry, written
   by hand.
4. **Province rivalries are a contract** (section 6), owned by the province system and read by the RPG, and the
   Compendium can declare the rivalries and feuds its stories need, so the two stay in step both ways.

## 3. One relationship model

`src/lib/relations.js`, shared data, pure:

| Track | Steps | Moves by |
| --- | --- | --- |
| **Warm** | stranger, acquaintance, friend, close friend | Time together (seeded, slow), shared tastes, a feud made up |
| **Rival** | rival, old rival, grudging respect | Time (rivalries mellow), a feud ended well |
| **Feud** | a state on a tie, not a step: two people (or places) at odds, for a while | Starts from a rivalry or a subject; ends made up, forgotten, or settled |

- **The same steps the player has** (`docs/rpg-design.md`, section 19.6: Regard's warm side, and the rival track).
  Townsfolk move along them over time; the player moves along them through what they do.
- **Kinds stay as the reason for a tie** (neighbour, old friends, kindred, rival); the step is how close it is now.
  So two kindred spirits start as acquaintances and may become friends after a season.
- **Warming is seeded and slow**: a tie's step on a day is worked out from when it began and its own seed, so it is
  the same for everyone and never depends on order of discovery. Most ties reach friend in one to three seasons;
  close friends are rare (a few per place).
- **Feuds end three ways**: made up (the tie warms a step), forgotten (back where it was), or settled (rivals
  become old rivals). Some made-up feuds become friendships: the Gazette's best stories.
- **Nothing decays by itself**, as for the player; a tie ends only when someone leaves (and is remembered, as now).

## 4. A world web

- **Every person is in it**: Chronicle residents, the fixed cast, every province's people (founding anchors and
  generated locals) and delegates, through their person keys.
- **Ties form within a place** (Puttington, each district) as today, so a province's handful of people know each
  other: each founding cast gets its own hand-written ties in `CAST.ties`, generated districts are dealt.
- **A few ties cross borders**, through connectors rather than every pair in the world:
  - a Puttington resident and a delegate or local from their home province are old friends (by `origin`);
  - keepers in the same trade (two tea rooms, two kiosks) are kindred across provinces;
  - golf rivals across provinces (section 5).
  A person has at most two cross-border ties.
- **Small provinces are protected**: no person in more than one feud at a time; each province in at most one live
  feud at a time; a district never has more than half its people in rivalries.
- **Scale**: ties are placed per place plus the connector lists, not across all pairs. A performance test holds a
  year of the whole world to a budget (worked out in a test, timed on a phone-class budget), and the day cache
  keeps its bound.

## 5. Golf rivalries, for flavour

- **A rival kind for golf**: townsfolk who are golf rivals talk about their (fictional, seeded) scores, never the
  player's. "Beat the West Miller by a stroke on the windmill hole. He says the wind was mine."
- **In the Gazette**: an occasional "rivalry standings" note (who beat whom this week), from seeds, so the town
  feels like it plays the game too.
- **Without the RPG**, all of this is world flavour. **The player's own rival** stays the RPG's (opened only with
  prickly or mischief people, never anyone `clean`), and may well be someone who already has a rival of their own.

## 6. Feuds at three scales, and the relationship contract

| Scale | Between | How often | Who owns it |
| --- | --- | --- | --- |
| **Person** | Two people anywhere, from a rivalry (as today, now world-wide) | At most two live at once in Puttington, one per province | The web, seeded |
| **Town and province** | Puttington against a province (a rare spat: a borrowed trophy, a disputed boundary hedge) | A few a year | The web, seeded, from a list of subjects |
| **Province and province** | Two provinces, long-running | Written by hand, or dealt for monthly provinces | **The province system**, in the contract below |

**The contract**: `PROVINCE_RELATIONS` in `src/lib/relations.js` (append only, dated), the province system's,
read by the RPG, the Gazette and the web:

```
{ id: "rel:pink-beak-atoll|windmill-canton", a, b, kind: "rivalry", subject: "duck-race",
  since: "<the founding>", story: "volume-two" }
```

- **Province rivalries are world truth** and shared: the Gazette prints them, people from both provinces mention
  them, and the web leans their people's cross-border ties toward rival.
- **A story resolves one only in the player's copy**: when Volume Two ends, the player's Ledger says so, and
  through the lens their world shows the provinces twinned while everyone else's still squabbles. The contract
  entry never changes.
- **Monthly provinces** may be dealt a rivalry with a neighbour at approval (shown on the owner's desk, kept or
  dropped in the sitting), stored with the release.
- `provinceProfile(id).relations` carries a province's entries.

**Both ways, like story places** (`docs/story-places.md`): the Compendium declares what its stories need in
`STORY_RELATIONS` (append only): a province rivalry (`{ for: "volume-two", rel: "rel:pink-beak-atoll|windmill-canton" }`),
or a person-scale rivalry between named anchors. `tests/relations.test.js` fails if a story needs a relation the
world does not have, or if a relation a story uses is removed or changed.

## 7. Ownership

| Part | Owned by |
| --- | --- |
| The relationship steps and the contract | `src/lib/relations.js`, shared |
| Person ties, warming, person and town feuds, golf rivalries | The social web |
| Province rivalries | The province system (`PROVINCE_RELATIONS`) |
| What stories need | The Compendium (`STORY_RELATIONS`) |
| The player's own relationships | Ministry Permits, in the Ledger, on the same steps |
| What people say about all of it | The Chronicle's sayings and the cast, through `speak` and the voice rules |

## 8. What must not change

- Every existing resident's name, body, hobby and home (`tests/fixtures/residents-before-web.json`), the
  Chronicle's golden fixture, the townsfolk golden fixture, every released district and its ids, every
  temperament already written by hand.
- Ties, feuds and temperaments once the new start date has passed: `web-golden.json` is recorded once and then
  never edited to make a change pass; anything that may change later is dated.

## 9. Staged build

Stage 1 is built (2026-11-08): `src/lib/relations.js`, `tests/relations.test.js`, `provinceProfile(id).relations`, and
`WEB_SINCE` and `FEUD_NOTICES_SINCE` moved to 2026-11-13 (owner, 2026-11-08: the town is already talking at launch on the 16th) with `tests/fixtures/web-golden.json` recorded again.

1. **The contract and the move**: `src/lib/relations.js` (steps, `PROVINCE_RELATIONS` with the Atoll and Canton
   rivalry, `STORY_RELATIONS` with Volume Two's need), its test, `provinceProfile(id).relations`; move `WEB_SINCE`
   and `FEUD_NOTICES_SINCE` to the ship date.
2. **The world web**: province people in, ties within each district (hand-written for the founding four), the
   cross-border connectors, the caps; the performance test.
3. **Warming**: the step on each tie, the three endings of a feud, the Gazette and gossip noticing a friendship or
   a mellowed rivalry.
4. **Feud scales**: town and province spats; province rivalries in the Gazette and in what people say.
5. **Golf rivalries**: the kind, the lines, the standings note.
6. Record `web-golden.json` once, on purpose, with every test passing.

Stage 2 is built (2026-11-08): `src/people/world-web.js`, `CAST.localTies` and `CAST.crossTies`, the caps, `tests/world-web.test.js` with
the performance budget; temperament moved to `src/people/temperament.js` (`web.js` re-exports it).
Stage 3 is built (2026-11-08): `src/people/warmth.js`, the three endings of a feud, `src/people/web-news.js`, the lines; `tests/warmth.test.js`.
Stage 4 is built (2026-11-08): spats and a district's own quarrels in `world-web.js`, province rivalries from `PROVINCE_RELATIONS` in the
Gazette and in speech, `src/people/web-lines.js`; `tests/feud-scales.test.js`.
Stage 5 is built (2026-11-08): the `golf-rival` kind, the lines, the weekly standings; `tests/golf-rivalries.test.js`.
Stage 6 is built (2026-11-08): `tests/fixtures/web-golden.json` recorded once, with everything else passing.

## 10. Open questions

1. **How warm the world runs**: how many friends a person has after a year, and how rare close friends are. A
   starting proposal is in section 3; the owner tunes it by reading a simulated year.
2. **Town and province spat subjects**: a starting list, in the house voice, for the owner to approve.
3. **The rivalry standings**: weekly in the Gazette, or monthly?

Defaults taken in the build, for the owner to change (each is a dated dial or an append-only list):

1. **How warm**: the section 3 proposal as written (`WARM_RULES`): 80% of ties reach friend, in 91 to 273 days; 10% of friends become close.
   A simulated year to December 2027 has 215 ties in the world: 129 friends, 54 acquaintances, 7 close friends (4 in Puttington, at most
   1 in any province), 16 old rivals, 6 rivals, 3 at grudging respect, about two friends per person.
2. **Spat subjects**: a borrowed trophy, a disputed boundary hedge, a signpost that points the wrong way on purpose, whose turn it is to
   have the bandstand, a recipe printed without permission, a visiting mascot who never left. About three spats a year.
3. **Standings**: weekly, every seventh day from `WEB_SINCE`, one pair per paper.

## 11. As built (2026-11-08)

What the brief left open, and how the build settled it:

- **`tiesOn` and `feudsOn` stay Puttington's.** The world's are `districtTiesOn`, `crossBorderTiesOn` and `districtFeudsOn`, and `tiesOf`
  joins them for one person, so the first pass's bounds (two to five ties, two feuds) still mean what they said.
- **Hand-written province ties are `CAST.localTies` and `CAST.crossTies`**, beside `CAST.ties` in `cast.js` rather than in it: `CAST.ties`
  is the Puttington list and `tests/web.test.js` holds it to Puttington's people.
- **Delegates are not in the web yet**: no delegate exists as a person in the code. The connectors take any person key, so they join when
  the Legation's people do.
- **One rival and one golf rival**: a person may have one of each. So the West Miller can be the East Miller's golf rival and the
  Sandcastle Architect's rival across the Atoll and Canton's quarrel, with the Canton still at two of five in a rivalry.
- **The Bandmaster and the Head Judge's "long, polite standoff" is `kindred`**, not `rival`: a third pair would put Fondant Hills over half.
- **"Each province in at most one live feud"** counts a person-scale feud or a spat. A province rivalry is long-running background and does
  not count, or the Atoll and the Canton could never have anything else happen to them.
- **A district's own quarrels reach the Gazette only for the founding four**, and spats only involve them, so the paper never names a
  province a player has not reached (as `ORIGINS` already does). Generated provinces still have them, and their people talk about them.
- **Puttington's fixed cast says nothing new**: their lines are frozen (`townsfolk-golden.json`). Residents and province people carry the
  new lines. A province person's are added only when `districtPeople` is given a `day`.
- **A province relation added after launch carries `addedOn`**, so the days before it stay as they were. The first entry, dated by the
  owner, does not need one.
- **Province rivalries lean cross-border ties to rival only within the caps**: a friendly tie stays friendly if making it a rivalry would
  put either person over one rival, or their district over half.
- **Friends who fall out again**: a feud is drawn from the rival kind, and a pair whose feud became a friendship keep that kind, so they can
  feud again. Their tie stays on the warm track. It is rare and left as a story.
- **What can still change later**: the windows for spats and district quarrels are laid out from `WEB_SINCE` and fixed; moving `WEB_SINCE`
  forward re-deals them, which is allowed only until the day it names has passed.

## Adversarial review (2026-11-08)

Reviewed independently before reaching `main`. No security findings: the web reads only code data and the day. Fixed:
who pairs with whom across borders now uses a province's first cast, so a later stand or anchor moves nobody; `clean`
now reaches a province's locals, in dealt and written ties; a tie older than the first warmth rules no longer crashes the
town; filled-in titles start sentences with a capital; "the long one by the pond" became "the hole by the pond".
`web-golden.json` changed for those two wordings only, before the web's first day. No local is flagged `clean` yet.
The Stargazer of Lunar Dairy (a student's hoodie body, built as an adult) is `clean`, decided by the owner, so the written
rivalry with the Moon Farmer became `kindred`.
