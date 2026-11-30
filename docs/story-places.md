# Story places: the contract between the provinces and the story

Keeps the walkable districts and Ministry Permits' story in lock step: the story names the places it needs by
kind, each district says which of its places are of which kind, and a test fails whenever the two disagree.
Added 2026-11-08 against `main` at `bd960e7`. The code is `src/lib/story-places.js`; the check is
`tests/story-places.test.js`.

## Why a contract

The RPG layer is behind its flags and lands late; the districts are built now. A one-off note between sessions
drifts. So the contract is plain data on `main` that both sides read, and the test is the lock step: neither side
can change without it going red.

## The three parts

| Part | What it is | Owned by |
| --- | --- | --- |
| `PLACE_KINDS` | The vocabulary: gathering, landmark, shop, hall, water, pasture, lookout, quiet | This contract |
| `DISTRICT_SPOTS` | Each hand-made district's places, by kind, pointing at ids the district already has (`building`, `feature` or `landmark: true`), with `tags` to narrow a kind | The province system: a new hand-made district adds its list here |
| `GENERATED_SPOTS` | The frozen generated plan's places (`landmark`, `kiosk`, `green`), the same for every generated district | The province system, with the plan in `src/game/district-generate.js` |
| `STORY_NEEDS` | What the story needs, by province and kind (Volume One and Volume Two today). Append only | Ministry Permits (`docs/volumes/`) |
| `BASELINE` | What every district offers: a gathering place, a landmark, a shop | Both |

**A district may declare its own places** (`spots` on the district, the same shape), which is how the province engine says what a richer generated district offers (a seaside province's pier and water, say); `spotsFor` reads those first, and the test holds them to the same rules. Otherwise the lists here are used.

The district files are not edited for the contract: spots point at their existing stable ids, so a district's
data stays its own.

## What the test holds

- Every kind used anywhere is in the vocabulary.
- Every hand-made district has its places listed, and every listed place really exists in it (a renamed or
  removed building, feature or landmark fails, naming the district and the spot).
- Every district, hand-made or generated, meets the baseline.
- Every story need is met by its province's district.

## Rules for each side

- **Province system**: keep building, feature and landmark ids stable (they are named here and by the story). A
  new hand-made district adds its `DISTRICT_SPOTS` entry in the same change. A district that must lose a place
  the story uses talks to the owner first; the test says which need.
- **Story**: a volume or chapter that needs a place adds a `STORY_NEEDS` row (append only) and names it by id in
  its own data. A need no district meets fails the test until a district offers it, so ask the province side,
  rather than weakening the need. Monthly chapter beat cards ask only for baseline kinds unless the province's
  district offers more.
- **The province registry** (`src/lib/provinces.js`) carries them: `provinceProfile(id).story.spots` is
  `spotsFor(district)`, beside `story.places` (every id a story may name). This file stays the source; the
  table in `docs/province-continuity.md` ("Story places") lists the same ids for the province side.
