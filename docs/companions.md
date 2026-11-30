# The Companion Contract

What may be a companion in Ministry Permits, and how a new one joins, so the pool stays consistent while Polyfork's catalogue keeps growing. The companion pool's version of the citizen pool's rules (AGENTS.md, Hub Town, "Citizens are an approved pool"; `docs/npc-engine.md`, decision 11). Part of Ministry Permits (`docs/rpg-design.md`, section 12.2). Written 2026-11-07 against `main` at `93e5a27`. Nothing is built.

## 1. Companions and creatures are different things (owner, 2026-11-07)

- **Province and environmental creatures are never companions**: the gulls on the Atoll, flying insects, horses, a district's fish, any animal that is part of a place. They are scenery, authored with their province (`docs/province-continuity.md`, Decisions 3; `docs/npc-engine.md`, decision 13).
- **Companions are their own kind**, owned by Ministry Permits, adopted and raised at home. A species may be both (ducks on the Atoll's lagoon, a duck in the garden); the companion is always a separate entry in `COMPANION_POOL`, never the province's own animal.

## 2. The three classes

| Class | What it is | Tiers | How it is opened |
| --- | --- | --- | --- |
| **Home animals** | Animals a person could keep at home or in a garden | Common, Eccentric | Grade (Common at Grade 1, Eccentric at Grade 5) |
| **Provincial exceptions** | One per province, in its spirit, whimsical where the province is (owner, 2026-11-07): a flamingo from Pink-Beak Atoll, a **miniature moon cow** from Lunar Dairy | Provincial | Freeholder standing in that province |
| **Fantasy creatures** | Gentle creatures of story: a teacup dragon, say (owner, 2026-11-07) | Fantasy: the Royal rank's own schedule, on Letters Patent (milestone 6) | **Earned through deep engagement, never bought**: finishing a volume, Freedom of a Province, beating a champion. Rare: a handful in the pool at most |

**Story companions**: a home animal may also be opened by a story instead of a grade, earned and never sold: Volume Two's mallard, the descendant of the duck that won the Great Duck Race (`docs/volumes/volume-two.md`), a duck of its own in the pool, never the Big Loop's nesting mallard.

## 3. The rules every companion passes

1. **Its class**: a home animal; or a Provincial exception approved with its province's pack, in that province's spirit; or a fantasy creature, on the fantasy schedule (the Royal rank's own, with its own unlock row and Letters Patent; milestone 6). Never insects, never horses or ponies, never wild predators, never a province's scenery.
2. **Companion size**: every companion is drawn at companion size (about a metre at most on its longest side), whatever its species' real size, so it rides in the car's seat and lives in the garden. A species that cannot plausibly be small is a Provincial, Royal or fantasy exception with a reason in the story (the Lunar Dairy breeds its cows miniature; the Crown's menagerie breeds its elephants and giraffes garden-sized), or it does not join.
3. **Alive on screen**: its model has the parts or authored animations to idle, follow, sit, react happily (a wiggle, a hop) and sleep, or the game can pose those from its named pivots; and it has a stand-in drawn from primitives until it arrives, as every citizen does.
4. **Fit and tone**: nothing that reads as food, nothing sacred or ceremonial, no armour or weapons, nothing injured or sad, nothing frightening (a fantasy creature is gentle and small). Colours from the model's own knobs.
5. **Owner-approved, then frozen**: candidates are listed by the same periodic catalogue check that finds new citizens (`docs/npc-engine.md`, decision 11), with their class, size, parts and clips. The owner approves each and gives it its tier. Once released an entry never changes (ids append-only); a retired companion goes to `RETIRED_COMPANIONS`, and a player who has one keeps it.
6. **Never better or worse**: a companion does nothing for play (`docs/rpg-design.md`, section 12.2). A rare one is rarer, not stronger.

## 4. What the code holds

| Part | Where |
| --- | --- |
| The pool: each entry's id, Polyfork asset, class, tier, province (Provincial only), params, size, stand-in | `src/rpg/companions/pool.js` (`COMPANION_POOL`, `RETIRED_COMPANIONS`) |
| The catalogue facts the tests check (size, parts, clips), recorded from Polyfork | `tests/fixtures/companion-catalogue.json`, like `district-catalogue.json` |
| The checks | `tests/companions.test.js`: every entry is in a class; every Provincial entry names a province and every province has at most one; fantasy creatures, and only they, take the fantasy tier, and fantasy entries are earned by an unlock rule, never priced in the economy; size, parts or clips, and a stand-in; ids never reused; no entry is a province creature's id |
| The story tier (milestone 8) | `tier: "story"` with `opens: { story: "<mark>" }` and no grade, province, steward or pedigree, a home animal (`tierProblems`, `storyMarkOf` in `pool.js`); never open on the register, never dealt, never adopted on a form (`openKinds` in `src/rpg/companions/care.js`); `tests/companion-story-tier.test.js`, on a fixture kind (`tests/fixtures/companion-story-kind.json`) until Volume Two's mallard joins |
| The duckling (milestone 8, PR 5) | `mallard`, the pool's last entry: `duck-base` at a mallard's browns (plumage `#8A6A48`, wing `#6E5236`, feather tips `#4E3A26`, a little more head and build), size 0.5, `tier: "story"`, `opens: { story: "volume-two:resumed" }`. She arrives with the Long Table's finish (`finish.companion` in `src/rpg/quests/volume-two.js`; `welcomeStory` and `storyCompanionId` in `care.js`, filed by `settle` in `src/rpg/quests/runtime.js` and owed again on any device by `storyCompanionsOwed`), named as chosen there: her three names are `STORY_NAMES` (append-only in `NAMES` for their words, never dealt by `dealNames`). One id on every device, so two copies join one duckling. Care words in the duck's pattern (peas, oats, lettuce; neck, wings, tail; splash, puddle, paddle); her lines are the lines doc's section 13. `tests/volume-two.test.js` |

## 5. As built (2026-11-11, milestone 2, step 2.7)

The Common tier: `dog` (`dog-base`, drawn as a collie), `cat` (`cat-base`), `rabbit` (`rabbit-base`), `duck`
(`duck-base`) and `hen` (`chicken-base`), each at companion size (0.6 to 0.9 m) with three or four coats from the
model's own knobs. All five are rigged with no clips; every movement is posed from the named joints
(`src/game/home-companions.js`), which is what rule 3 allows. Checked by `tests/companions.test.js`: class, tier, size,
asset id, stand-in, every word, ids never reused. Not yet: `tests/fixtures/companion-catalogue.json` (the catalogue
facts) arrives with the periodic catalogue check.

**One walk, in the garden and at the citizen's heels (2026-11-17).** The owner saw the duck slide across Puttington's
square with its legs still. A companion coming along (step 3.5) is drawn by `src/game/follower.js`, which only moved
the model and bobbed it; and it bobbed it only when it was more than a quarter of a metre behind, which keeping pace
with the citizen it never is. The body plans, the poses, the joints and the walk itself are now in
`src/game/companion-rig.js`, used by both the garden and the follower, so a companion walks the same walk wherever it
is: a waddle for a bird, a trot for a dog. In town and the districts it also sits once the citizen has stood for a
moment (the garden's own sit), which the follower's header had promised and not done. Two things are the follower's
own: whether it is walking is how fast it is going (smoothed, since its steps to keep up are uneven), and its steps
are capped at 3.4 cycles a second, because a small animal at a person's jog would otherwise step faster than a screen
can show. Before its model arrives, and for a model with no rig, it hops along as a whole. Under reduced motion its
legs still carry it, with no bob and no roll. Checked by `tests/follower.test.js`.

## 6. Picking a kind (owner, 2026-11-19)

The mobile sweep of 2026-11-19 (Track D) found that a tap on a Common or Eccentric kind in the Register of Kinds was
dropped: it dealt three random animals of that tier instead, and "Three others, please" dealt again. That went against
the rule this layer was built on (companions are chosen freely, never random draws). **A tap now picks that kind**, as
Provincial and Royal already did.

- **The register** (`src/rpg/ui/Register.jsx`): an open Common or Eccentric plate calls `onPick(tier, kind)`. Form C
  opens for that kind.
- **Form C** (`FormC` in `src/rpg/ui/Companion.jsx`): Section 1 is the coat (the kind's own coats, its first ticked),
  under the thing the form says about it; Section 2 the three names on file; then the stamp. The one animal waits in
  the middle of the lawn in the coat ticked (`offerFor(seed, kind, coat, progress)` in `src/rpg/companions/care.js`:
  pure, the line seeded by the player's seed and the kind, `null` for a kind that is not open). "Back to the register"
  takes the place of "Three others, please"; "Not just now" puts the form away.
- **More than one companion** (M6 design 1.4, owner 2026-11-14): a household holds up to 24 (`MAX_COMPANIONS`); Common
  and Eccentric kinds can be adopted as often as the player likes; Provincial, Royal and fantasy kinds are one of each.
  So Form C stays open from its two keys once a companion is held, as built in step 6.14. A plate with one of its kind
  at home says so, "In your household" (or "In your household: 2"; its label and the status line name them), and a
  Common or Eccentric plate stays open to adopt another. `registerOf` gives each plate `household`, every known animal
  of its kind; `held` is still only for the one-per-household tiers, and is what refuses a second.
- **Once the stamp is down** the animal on offer leaves the lawn and the new companion stands in its place
  (`onSigned(id)` from Form C and the tier papers). Before, the offer and the form's hint stayed behind the papers, so
  a second rabbit stood beside the new one (sweep #13).
- `dealOffer` and `dealAgain` are kept, unchanged, for the save's `deal` field and the pinned Common offers
  (`tests/fixtures/form-c-common-offers.json`); no screen deals any more. Checked by `tests/companion-tiers.test.js`
  ("a tap on the register picks the kind").

Also in this pass, on a phone: the care card's name takes two lines before it is cut (sweep #11), the care view frames
the citizen and the companion further back so the citizen's head clears the garden's title (`src/game/home.js`, upright
screens only; sweep #12), and Form C's APPROVED stamp comes down across the photograph's corner, clear of the Clerk's
handwriting.

## 7. Known candidates (2026-11-07, unchecked)

From Polyfork's Cozy Farm kit and Animals collection: duck (`duck-base`, rigged, authored animations, editable colours), chicken, farm dog, goat, pig, sheep, cow. Still to find: cats, rabbits. Each goes through rule 3's check before it is offered to the owner.
