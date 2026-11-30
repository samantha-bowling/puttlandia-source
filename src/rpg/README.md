# src/rpg: Ministry Permits

The optional RPG layer. Read `docs/rpg-design.md` for the design and `docs/rpg-milestones.md` for what is built.

## The one rule

Nothing outside `src/rpg/` imports it, except its one door, `src/lib/ministry-door.js`, which loads `mount.js`
dynamically, in the browser, with the flag on. The layer reads the shared systems (facts, the clock, people, the
social web, provinces, the economy); they never read it. Screens show the layer through named slots
(`src/lib/slots.jsx`) that `mount.js` fills. `tests/rpg-boundary.test.js` checks all of this. With the build flag off
(`isMinistryOn()` in `src/lib/flags.js`), none of this is loaded and the game is exactly as it is without it.

## The Visitor's Handbook

The game's handbook (`/handbook`, `src/lib/handbook.js`) has Ministry Permits as chapter 11: "Coming soon"
(`ministry-soon`) while the layer is off for a player, and the chapter itself (`ministry`, words `hbMinistry1` and
`hbMinistry2` in `src/lib/strings.js`) once it is on. It lives on
main's side, never in `src/rpg/`. **Before the layer's release**, bring it up to date with what shipped: its two or
three lines, and one or two plates (the cottage and garden with a companion; a permit on the tee or a custom), taken
from the release candidate. How is in planning doc handbook, "Adding to it". It is on the release's checklist in
`docs/rpg-milestones.md` (section 3a).

## What is here

| File | What it is |
| --- | --- |
| `ledger.js` | The Ledger, re-exported from `src/lib/ledger.js` (its storage rules are shared, since the save keeps it) |
| `tracks.js` | Grade, Friendship, Bond and the Knacks, worked out from the Ledger. Never stored |
| `store.js` | The layer's record, kept in the save (`save.ministry`, shaped and joined by `src/lib/ministry-record.js`): read and changed through the save store |
| `runtime.js` | The opt-in's rules, and each fact counted into the Ledger (only once the player has said yes), folded once a day |
| `invitation.js` | When the letter is due (the third hole on a second day of play), and when the clerk asks. Pure, plus the hole counter |
| `quests/` | The quest engine: `engine.js` (pure), `storylets.js` (casting, today's errands), `validate.js`, `data.js` (append only), `index.js` (the world and words), `runtime.js` (against the layer's state) |
| `letters.js` | The Post Office's letters: a finished quest's, and the Chronicle's from friends; which were read |
| `ui/Scene.jsx` | A quest's scene on a card at a business: one tap a line, then choices and the reply |
| `ui/page.js`, `ui/announce.js` | A chapter's pages; what the player is told when a quest finishes |
| `ui/Docket.jsx` | The Docket's sheet, the quiet line in town, the Post Office's Docket and letters |
| `arrange.js`, `ui/Arrange.jsx` | Arrange: the rules on a draft of the garden (pure), and its tray and keys |
| `home.js`, `ui/Home.jsx` | The player's cottage: when it is theirs (the prologue's key), its door in town, the home screen on `/home` (the garden is `src/game/home.js`) |
| `visits.js`, `homecoming.js`, `ui/WhileOut.jsx` | Friends who visit the garden (and `missedVisits`, those who called while the player was out), how long since the player last came home (from the Ledger, never stored), and the "While you were out" note and the Ministry's line after a week away (docs/home.md 9.1) |
| `companions/`, `ui/Companion.jsx` | Companions: the pool (`pool.js`, append only), the rules (`care.js`, pure: Form C, care, likes), and the screens (Form C, care, a bond step, the page). The garden draws them (`src/game/home-companions.js`), and one coming along is drawn at the citizen's heels by `src/game/follower.js`; both pose them from their joints with the body plans and the walk in `src/game/companion-rig.js` |
| `ui/Photo.jsx`, `caption.js`, `ui/Postcards.jsx` | Photo at the cottage, the postcard's dealt caption, and the garden's postcards in the passport (slot `passport.postcards`; kept by `src/lib/garden-postcards.js`) |
| `tour.js`, `ui/Tour.jsx` | House tours: the link (`/home?tour=`, open 7 days), sending one, and what a tour shows (slot `home.tour`) |
| `ui/Invitation.jsx` | The letter, the envelope at the Post Office, the clerk at the Records Office, and the Settings section |
| `permits/index.js`, `permits/survey.js`, `ui/Permits.jsx`, `ui/Tee.jsx` | Permits: the rules (pure), the survey permits' readings, the window, the ceremony, the wallet, and the strip on the tee (slot `hole.tee`) |
| `permits/dispensations.js`, `ui/Dispensation.jsx`, `ui/Card.jsx` | Dispensations: which can be used and the day's charges (pure), the key and each one's paperwork on the hole (slot `hole.overlay`), and the card's line on the result sheet (slot `hole.card`), and Ace on Appeal's stamp (slot `hole.finish`) |
| `provinces/index.js` | Province packs: the founding four's almanac, delegate, flavour permit and Provincial companion (`packOf`), and worldState's provinces as the layer reads them (`provincesOf`) |
| `regard.js` | Regard: how a person feels about the player today (warm, neutral, cool), worked out from the Ledger, with cool fading and friendship steps never going down; `REGARD_INPUTS` is append-only |
| `conversation/` | What the layer brings to a conversation (`src/dialogue/conversation.js`), through `setTopicSource` with conversations on: so far the Inspector's weekly audit (`inspector.js`, pure: one Ministry moment a week, never with a Fold interlude open or played this week, never without a permit, cannot be failed) |
| `compendium/` | The Compendium (milestone 7, docs/design/m7-compendium.md): the volume form (`form.js`: `cleanVolume`, `volumeProblems`), the volume engine (`engine.js`: `volumeState`, `volumesDone`, `isVolumeOpen`, derived and never stored), a tentpole's live day and the "I was there" mark (`live.js`: `liveDay`, `thereToday`; milestone 8; the rules themselves are shared, `src/lib/live-days.js`), whether a dated volume's opening day has come for what its marks give (`opens.js`: `volumeDated`, `rewardDated`, `markDated`; m8 14b) and `volumes/` (`VOLUMES`, append only). Dealt chapters' lists, dealer and packs are main's side, `src/lib/chapters/` |
| `champions.js`, `ui/ChampionFiler.jsx` | Champions as epilogues: a champion beaten (the epilogue done and the card matched at par or better, in either order) is filed once as `champion.beaten`, read by Grade (150 merit) and `progressOf().champions` |
| `pastimes/story-drives.js`, `ui/StoryDrive.jsx` | Story drives and the marshal's drive (milestone 8, docs/design/m8-volume-two.md 3 and 4): the drives' registry, setting off, the level meter (the deliveries'), the along lines, arriving and its `pastime.finished` fact, the marshal's pack and course (pure); the start slip (`openStartSlip`, slot `app.overlay`), the map's drive card, the level meter and the marshal's strip (slot `world.overlay`, filling `world.card` and `world.moment`). The ducks and flags are drawn by `src/game/overworld/pack.js` |
| `quests/volume-two.js`, `compendium/volumes/volume-two.js` | Volume Two, the Great Duck Race and the Long Table (milestone 8, PR 5; docs/design/m8-volume-two.md 1 and 2): the eight chapters as quest data, spread into `QUESTS` (append only), and the volume record, dark until its read-through is recorded (PR 7) |
| `lens/volume-two.js`, `ui/VolumeTwoLens.jsx` | Volume Two through the lens (m8 9): the course on the Duckway by chapter, the Long Table and its scenes at the middle bridge, the Big Loop's ribbon and nesting mallard, the East Miller at the Atoll's kiosk, the afterwards lines (pure; then slots `world.overlay`, `town.overlay`, `district.overlay`, filling `world.moment`) |
| `lens/race-day.js`, `ui/RaceDay.jsx` | Race day (m8 5): the "there" mark filed on coming into Puttington, a district or the map on the live day, the ribbons' years, the Big Loop's lamps and bunting, the Duckway's banks and the marshal's flags, the roadside speakers while the marshal drives, Peregrine's rocket line, Inspector Fold at the lock, the Gazette's race-day lines (pure; then slots `town.overlay`, `district.overlay`, `world.overlay`, and the Gazette's notices). The yearly race is a standing quest in `quests/volume-two.js`, played under each year's id (`standingFor`) |
| `ui/Photograph.jsx`, `ui/map-placed.js` | The hearing's photograph on the scene card (a line's `picture`), and the layer's things on the map's waters from several sources at once (fishing's, the course's) |
| `mount.js` | Where the layer starts, loaded only through the door: the runtime, the invitation, other tabs, and the slots it fills (`app.overlay`, `post.letters` (the Ministry's fold, `src/rpg/ui/PostFold.jsx`, with the pile in `post.ministry`), `records.clerk`, `settings.ministry`, `town.docket`, `town.home`, `home.screen`, `hole.tee`, `hole.overlay`, `hole.card`, `hole.finish`, `town.bubbleKeys`, `town.overlay`, `district.overlay`, `business.scene.*`) and the town's offers |
| `index.js` | The Ledger and Tracks in one import, for the layer's own files and tests |

## Shared pieces it relies on

| Need | Use |
| --- | --- |
| Is the layer on in this build or browser | `isMinistryOn()`, `useMinistryConfig()` in `src/lib/flags.js` |
| What happened | `onFact` and `FACT_KINDS` in `src/lib/facts.js` (append only) |
| Showing something on a shared screen | `fillSlot(name, { id, order, Component })` in `src/lib/slots.jsx` |
| This device's id | `getSave().device` in `src/lib/player-store.js` |
| The relationship steps | `RELATION_TRACKS` in `src/lib/relations.js` |
