# A new province every month

Status: **built** (the Border Crossing, arriving and settling, and the province calendar below). The sections after
"The calendar" are the plan as it was agreed, kept as the record of why.
Mockup: "Puttlandia Visiting Province" design canvas. Row one is the arrival (the map, the card at the
Border Crossing, the Gazette). Row two is settling: the December map, the coach loading the car at the booth,
being set down at the province's road, the road joining up, the Gazette verdict, and the passport's arrival stamps
beside travel papers.

The RPG layer has answered its five questions ("For the RPG layer"); the second round of points is agreed; the coach is decided, and the three follow-up points are settled (third round).

## The calendar (owner's decision, 2026-11-20; built)

The eleven built-in frontier provinces are now the first year's monthly arrivals:

- **Three are there at launch**, opened by stars (or travel papers): Cinder County (60 stars), Tumbleweed
  Territory (120) and The Upper Air (180). The founding four and the fair hold 300 stars (six places of three tiers
  each since 2026-11-24; the gates were 30, 60 and 90, then 12 more, with three places), so these ask for replays:
  par everywhere, then second tiers and birdies, then third tiers and championships. After them each province in
  the order the frontier fills in asks 24 more (`unlockStars(rank)` in `src/lib/world.js`).
- **The other eight arrive at the Border Crossing** (`arrives` on their `FRONTIER` line), in a year lined up with
  the seasons:

  | Month | Province |
  | --- | --- |
  | Dec 2026 | The Tall Timbers |
  | Jan 2027 | Chrome Commons |
  | Feb 2027 | The Grand Bleachers |
  | Mar 2027 | The Far Shore (not tied to Easter: the terrain is Rapa Nui's) |
  | Apr 2027 | Blossom Prefecture |
  | May 2027 | Gate Seven (approved terrain, 2026-11-23: the airport) |
  | Jun 2027 | Marshmallow Lakes |
  | Jul 2027 | The Soggy Bottom |
  | Aug 2027 | Last Tuesday (approved terrain, 2026-11-23: the Chronos Hearth) |
  | Sep 2027 | The Lost Property (approved terrain, 2026-11-24: the Countryside Railway, retuned to chalk downs) |
  | Oct 2027 | The Midnight Shire (Halloween) |
  | Nov 2027 | Sweater Weather (approved terrain, 2026-11-24: the Medieval Village, retuned to harvest gold) |
  | Dec 2027 | Mistletoe Flats (approved terrain, 2026-11-23: the Christmas Village) |
  | Jan 2028 on | New provinces from the owner |

  The Lost Property and Sweater Weather reuse a terrain the world already has, retuned (`retune` on their line in
  `src/lib/approved-terrain.js`): approved lines after Mistletoe Flats, so no existing hole moves.

  The approved terrains each have a hand-made district of their own, drawn on the map as itself (owner,
  2026-11-23), like the built-ins; see `docs/province-lookdev.md`.

- **How it works:**
  - **Holes never change.** A province's holes come from its place in the `FRONTIER` list (the ground,
    `holeSlot` = `frontierSlot(k)`, and the par asked for, `depth` = k + 1), which is append only. Where it stands
    on the map and what it costs come from its **rank**, the order the frontier fills in (`frontierRanks`):
    launch provinces first, then by month. `tests/fixtures/frontier-hole-jobs.json` pins every built-in hole's
    inputs, at every date (`tests/province-calendar.test.js`).
  - **Before its month a built-in is still in `allProvinces`**, so its district, holes and hole-book entries can be
    found by id, but it is nowhere on the map and no papers open it (`arrived: false`). Approved terrain is left
    out until its month, as before.
  - **In its month** it visits the Border Crossing, exactly as an approved province does: its first hole is open to
    everyone, a taste; the rest of it and its championship open with its stars (owner, 2026-11-23: "free taste, then
    earn", so it feels earned). A round there still welcomes it (`ARRIVING_BUILT_INS` in `src/lib/world-progress.js`
    lets the save keep its id): the arrival stamp and the "welcomed in person" line, nothing that opens it.
  - **After its month it is earned like any frontier province**: its stars, in the frontier's order, or papers.
    Welcoming it no longer keeps it open (until 2026-11-23 it did; no player had welcomed one yet, the first arrival
    being 1 December 2026, so nobody lost anything).
  - **Nobody loses a province.** Every province a beta player had open at the old prices (9 + 7k, and papers), played or not: recorded
    once as `kept` in their world progress (`withBetaKept` in `src/lib/world-progress.js`, run by
    `src/lib/world-store.js` on load and when the account's copy arrives) for anyone with a day played before
    `CALENDAR_FROM`, until `KEEP_UNTIL`. A round at a hole that is not open (a link straight to it) earns its stars
    and opens nothing, as before.
  - **Hazard's Mere** opens with the first frontier province open on the frontier itself, not with a month's visitor,
    so its jetty does not open and shut from month to month (`src/lib/waters.js`).
  - **One province a month.** The surveyor's office gives each approval the first month nobody arrives in, the
    built-ins' included (`nextFreeMonth`, `takenMonths`), so new provinces fill May, August and September 2027
    first. Should two ever share a month, the built-in visits and the other settles straight away.
  - **A rank changes only before its province arrives**: a month is only ever given that has not come yet, so a new
    approval moves only provinces still to come. The desk will not hand out a line whose month has gone by without it
    (`deskDecisions`): pasted late, it would stand ahead of provinces already settled and move them. The owner approves
    it again for a new month.
  - **One list tells of arrivals** (`arrivalLines`): the Gazette and the town's talk (`src/lib/border-news.js`), the
    Legation and the settling toast (`src/routes/world.jsx`), and the arrival stamps (`src/routes/passport.jsx`).
    When a month has an arrival, it leads the Gazette for the first week; the province that settles that month has
    the second week.
  - **The owner's desk** shows the release calendar: every month for a year and a half, who arrives (built in,
    approved, or a line still to add) and the open months, with a warning on the first open one (`ReleaseQueue` in
    `src/components/game/desk/Provinces.jsx`).
  - **No deploy is needed for an arrival**: months are in the code, so they arrive on their own, on any Base44 plan.
  - **A built-in district is not there before its month.** A link straight to it (`/district/<id>`) goes back to the
    map unless the province is already the player's (kept from the beta): `provinceHereFor` in
    `src/lib/world.js`, used by `src/routes/district.$districtId.jsx`. Its lake, its people and its hero lines arrive
    with it (the provinces and waters review, 2026-11-23). The same gate keeps every fair but the season's closed: a
    link to another season's or year's field goes back to the map (owner, 2026-11-23). The owner walks any district
    from the desk.
  - **A kept province keeps its block until its month** (owner, 2026-11-24): a beta player's kept province that has not
    arrived stands where the frontier put it with the first three approved lines (`KEPT_MAP_LINES` in
    `src/lib/world.js`), so a line approved later for an earlier month (The Lost Property, before The Midnight Shire)
    never moves it on their map. From its month it goes by its rank like everyone's.
  - **A kept province spends its own month at the Border Crossing.** A beta player's kept province that has not
    arrived for everyone stands on its own block for them; in its month it visits the Border Crossing like everyone's,
    and settles back afterwards. Nothing is lost on the way (accepted, 2026-11-23).
- **The RPG layer** reads the calendar through `provinceArrival(id)` and `arrivalLines` (M7, B22 in
  `docs/design/m7-compendium.md`): a built-in's part, delegate, prelude and postcards arrive with its month
  (`src/rpg/compendium/arrivals.js`, `src/rpg/delegate-postcards.js`, `src/rpg/ui/Flavour.jsx`).

## What we want

- Puttlandia keeps growing: **one new province a month, permanently**, from a backlog made ahead of time.
- Every player can play the new province **the month it arrives**, whatever their star count.
- Nothing is ever taken away. Stars, stamps, balls and finishes earned anywhere are kept.
- It reads as part of the story of the country, not as a content drop.

## What the game did before the calendar

- The world is Puttington at the centre, four founding provinces, the season's fair, and the **frontier**
  (`src/lib/world.js`).
- The frontier already grows without limit. `FRONTIER` is append-only, and `frontierSlot(k)` places the k-th
  province in the next free block: the three blocks south of Puttington first, then outward ring by ring.
  Terrain approved in the surveyor's office is appended after the built-in list.
- Frontier provinces open in order, by stars: the k-th needs `9 + 7k` stars (`unlockStars`). The 12th needs
  86. Only the next two locked provinces are shown on the map; the rest are still under cloud.
- The deeper a province sits on the frontier, the higher the par its holes are asked for (`frontierDepth`,
  `targetParFor`).

So growth is already possible. **The gap is reach.** If each month's province is simply appended to the
frontier, it is at the far end of the star ladder, and most players see a locked block with a new name on it.

## The proposal: arrive, then settle

One monthly event, in two halves.

1. **Arrival (first day of the month).** The new province docks at the **Border Crossing**, a block reserved
   west of Pink-Beak Atoll at slot (-2, 0). It is open to everyone, with no stars needed. A lane joins it to
   Pink-Beak. The Gazette leads with it, and a walker in Puttington mentions it once.
2. **The month.** Three holes with three tiers, like any province, plus its boss hole (the championship).
   A countdown appears on its card in the last week.
3. **Settling (last day of the month).** It joins the frontier for good, in the next free frontier block,
   and the Border Crossing is empty until the next arrival (an empty customs booth and a sign naming who is
   next).
   - **Anyone who played it during its month keeps it open**, whatever their star count.
   - Anyone who arrives later reaches it the normal way, by stars, in its place on the frontier.
   - Its stars count toward opening the frontier, like any province's.

What changes on the map: one reserved block, one lane. No existing province moves, and the frontier skips the
Border Crossing block.

Why one event and not two (a new frontier province plus a separate visitor): a single beat a month is easier
to make, easier to explain and easier to build anticipation around. The backlog is one queue.

### Why not rotate provinces out (the "map seasons" idea)

Considered earlier: retire old provinces to an archive, Fortnite style. It is not needed if the map grows,
and it takes something away from players. Parked. If the map ever gets too big to drive, revisit it then,
with the rule that unlocks count stars ever earned.

## The story

Puttlandia is a nation run on paperwork: the Ministry, citizenship, passports, papers, permits. A new
province fits as **a citizenship application**.

- **Arrival.** A foreign province turns up at the Border Crossing asking to join the country. The player's
  passport gets an **arrival stamp** (WELCOMED) for visiting.
- **The hearing.** The province's boss hole is its hearing (the boss names are already written as hearings,
  audits and tribunals). Players are the ones who play it and so decide whether it belongs.
- **Naturalisation.** At month's end there is a short ceremony, the province gets a road and a permanent
  block, and the Gazette prints the verdict ("Application approved after only four weeks of review. A
  Ministry record."). The province gets its own entry in the register.
- **Later in the record.** The passport shows which provinces the player welcomed in person and which they
  reached afterwards.

Tone rules still apply: Ministry voice, dry rather than cute, no emoji. A province never fails its
application; the joke is the paperwork, not the outcome.

## For the RPG layer

What this gives an RPG layer to hang things on:

- **A monthly arc** with a fixed shape: arrival, hearing, ceremony.
- **A role for the player** as the citizen whose play admits a province.
- **A record of presence.** "Was there when it arrived" is a fact the save can hold per province. That suits
  reputation, titles or a "founding witness" kind of status.
- **New characters each month.** Each province can bring a delegate (an ambassador, a clerk, a mayor) who
  stays in the world after it settles.

### Answers from the RPG layer

1. **Who is the player?** The Newcomer, Enumerator to the Crown: a citizen working for the Ministry. The
   citizenship framing works as written. With the RPG layer on, an arriving province's chapter is **its
   census**.
2. **Does the RPG track time?** One daily rhythm, and no story step tied to the calendar. The release queue
   is the RPG's arrival calendar. A chapter opens the day its province docks and **never closes**, so
   latecomers can still play it.
3. **What does presence earn?** Cosmetic only. Presence shows as the arrival stamp on the Census Book page, a
   "welcomed in person" line, and a garden keepsake. It never feeds progress, companions, friendship or
   chapters.
4. **Who writes each province?** Split by owner, in **one release-queue entry** per province:
   - The kit engine owns the name, holes, boss, ball and Gazette copy.
   - The RPG owns the **province pack**: residents, the delegate and the chapter, generated from the kit's
     tags so every arrival has them on day one.
   - Both are reviewed together in the surveyor's office before release.
5. **Does a settled province keep a role?** Yes, permanently. Its delegate moves to Puttington, its residents
   stay befriendable, its standing keeps growing, and storylets keep drawing on it.

### What the answers change

- **The release-queue entry has two halves**, with one release date and one approval:
  - `kit`: terrain, name, short name, boss name, ball, palette, Gazette arrival and verdict copy, tags.
  - `pack`: residents, delegate, chapter (owned by the RPG layer, generated from `kit.tags`).
  - The surveyor's office shows both side by side and approves the entry as a whole. An entry with a
    missing or unapproved half does not release.
- **The arrival stamp is one record shown in two places**: the passport's stamp page and the Census Book page.
  The save holds it once.
- **Presence is display-only in the save.** The "played during its month" field is read by the stamp, the
  "welcomed in person" line and the keepsake, and by nothing that gates progress. A test should hold that
  line.

### Points to settle with the RPG layer

- **Generated packs follow the same rules as holes.** If residents and delegates are generated from tags,
  the generation must be seeded and the same for everyone, and once released a pack never changes:
  friendships and standing are filed against those residents. Word lists it draws from are append-only, like
  `src/lib/names.js`. Suggest the pack is generated once at approval and stored in the entry, rather than
  regenerated on every device, so a later change to the generator cannot rename anyone.
- **Puttington gains a delegate every month**: twelve a year. They need a place to live (an embassy row, a
  delegates' quarter) and a limit on how many stand around the fountain at once, or the town fills up and the
  map's phone budget suffers. Suggest a small set on show each day, chosen by the daily rhythm, with the
  rest at their embassies.
- **A chapter that never closes, on a frontier that is gated.** A latecomer's province is behind stars on
  the frontier. Does its census chapter wait until the province is open to them, or can it start from
  Puttington through the delegate? The second keeps the RPG from being gated by golf skill; the first keeps
  the two layers in step.

### Agreed with the RPG layer (second round)

1. **Out-of-order openings.** "Played it that month, keeps it open" means an open province can sit beyond
   locked ones on the frontier. `worldState` has to allow it: today it opens the frontier strictly in order
   (`frontierOpen`). The new rule is that a frontier province is open if the stars reach it in order **or**
   the player welcomed it in person. The map shows every open province plus the next two locked ones in
   order. Travel papers (an RPG-layer item, the second key to a settled gate) go to **the next locked
   province in order, skipping ones already open**.
2. **When the month turns.** 00:00 UTC on the 1st, like the daily hole (see Technical notes).
3. **Keep the words distinct.**
   - The **arrival stamp** (visiting an arrival) and **travel papers** (the second key to a settled gate) look
     different in the passport: different shape, ink and page.
   - The **Border Crossing is never locked**, so it is never drawn or named as a toll gate. It gets its own
     customs booth, open barrier and sign.
4. **The boss stays golf.** The boss-as-hearing is golf content for everyone, matching the RPG layer's rule
   that the champion is an optional golf epilogue. The census chapter runs alongside it, and **neither waits
   for the other**.

### Decided: the delegation's coach carries the car

Out-of-order openings raise a road problem. `frontierSlot` puts every province next to an older one, but
that older one may be locked for this player, and a toll gate is "always a dead end, never a way through"
(AGENTS.md). A welcomed province can end up with no open road to it. Decided (Sam, with the RPG layer,
`docs/rpg-design.md` section 18 on `rpg-design`):

- **A coach from the Border Crossing, and it is a car transporter.** The customs booth lists the welcomed
  provinces that have no open road. The coach loads the player's own car and sets them down with it at that
  province's road, where they drive freely. The booth brings them back the same way.
- **The gate rule does not change.** The welcomed province's borders with locked neighbours stay toll gates,
  dead ends as now.
- **Only while there is no road.** Once stars or travel papers open the provinces in between, the road joins
  up and the coach stops serving that province: "The delegation's coach has been retired. The road is
  open." The map stays a place you drive, not a menu of fast travel.
- **Not transit lanes.** Driving through a locked province would undercut what locked means and what travel
  papers are for, and would put its lost balls, gnomes and postcard subjects within reach before it opens.

Rules that follow, for both layers:

- **One reachability function.** `world.js` gains one function that says which places this player can get
  to, by road or by coach. Everything that picks a destination uses it: the map's routes, and on the RPG side
  mail rounds, storylets, passenger rides, gnomes and postcards. Nothing can send a player somewhere they
  cannot get to.
- **Daily errands use places open to everyone**: Puttington, the founding provinces, the fair and the Border
  Crossing. They are the same for every player, so they cannot depend on anyone's progress.
- **A coach ride is not driving.** It does not feed the Driving knack or count against a mail round's clock.
- **In code**, the ride is a scene change like the map's existing moves: a short loading scene (the car
  rolls up the ramp), then the car is placed at the province's road stop. The coach is not a vehicle that
  drives on the map's lanes.

### Settled with the RPG layer (third round)

1. **Packs are generated once and stored.** A province pack is generated when the release is approved in
   the surveyor's office, reviewed with the kit, and committed to the repo as data; it is never regenerated.
   It stores ids and indices, not text, the way player names do (each resident's body, look settings, name,
   tags and voice). Seeding alone is not safe: picking from a list by seed silently changes when the list
   grows, and would rename people a player has befriended. A golden test pins every released pack; a change
   to the generator affects only packs approved after it. **The kit follows the same rule:** the dealt
   championship name and ball are stored in the approved line as indices into append-only lists, never
   re-dealt from the seed.
2. **Delegates live in a Legation by the Border Crossing**, not in Puttington, which has no room left (its
   last two plots became the Lodging House and No. 1 Loop Lane, and the Lodging House belongs to the
   Chronicle's rotating residents). Tapping the Legation lists every delegate, and the player can talk to any
   of them. Puttington sees them as visitors: two or three a day walk the loop (the player's friends and
   anyone with an open quest first, then this month's arrival), so the town grows in story without more
   models on screen. This replaces "the delegate moves to Puttington" above.
3. **A latecomer gets a prelude, not the chapter.** Once a province has settled, its delegate offers a
   prelude to anyone with the layer on, whether or not they can reach the province: meet them at the
   Legation, hear about home, do one favour in Puttington. The chapter waits until the province is open (by
   stars, papers or presence), because its steps happen there. The prelude never issues travel papers, so
   the frontier still opens in order.
4. **A dealt chapter begins at the Post Office** (milestone 7): its monthly part comes to the pigeonholes,
   at most one open at a time, and the delegate's postcard comes from the 24th of the month before.

## Technical notes

Checked in `src/lib/world.js`:

- **Hole layouts are safe to move.** Layouts, seeds and pars are keyed by the province's id and the POI's id
  (`WORLD-<poi id>-T<tier>`), not by where it sits.
- **Two things do depend on position, and need pinning at arrival:**
  - The **terrain chunk** a hole is played on comes from the POI's map position. Moving the province
    changes the ground under its holes. Fix: the province's spec records its final frontier block at
    arrival, and the POIs (and so the chunks) are worked out from that block, not the Border Crossing.
  - The **par the hole is asked for** comes from `unlockStars` through `frontierDepth`. Fix: give it the
    `unlockStars` of its final frontier place from the day it arrives, so its holes never change.
- **The frontier stays append-only.** An arrival is appended to the frontier list the day it arrives, with
  its final slot. Being at the Border Crossing is a display state for its first month, not a different
  place in the list.
- **"Played it during its month" is a save field.** It needs a sanitize rule, a merge rule and a test
  (AGENTS.md, player data). It can be inferred from any result recorded on its POIs before it settled, but a
  stored flag is clearer.
- **Calendar.** The month turns at **00:00 UTC on the 1st**, like the daily hole, so everyone sees the
  arrival at the same moment (in Bellevue that is 4 pm on the last day of the previous month, 5 pm in
  summer time). Arrival dates come from the release queue, not from the calendar alone, so a month can be
  skipped or a release moved. The Gazette's dateline uses the UTC date.
- **Boss hole unlock.** Bosses open with 36 of a province's 54 stars (`BOSS_STARS` in `src/lib/world.js`: par on
  every one of its six places' three tiers; 18 of 27 before the six places, 2026-11-24). That is reachable in a
  month, but it is the main thing to watch in playtests for arrivals.

## Build order

Bosses come first (agreed), then this.

1. Bosses on `generator-next` (in progress, see `docs/generator-review.md`).
2. The province kit engine: names, boss names and balls dealt from vetted lists, approval in the surveyor's
   office, and a release queue with dates.
3. The Border Crossing: reserved slot, lane, card, countdown, empty-booth state.
4. Arrive and settle: final slot and par pinned at arrival, the "played during its month" save field,
   staying open after settling (out-of-order openings in `worldState`), the reachability function, and the
   delegation's coach.
5. Story beats: Gazette arrival and verdict pages, arrival stamp, ceremony, walker line.
6. The province pack in the release queue and the surveyor's office (with the RPG layer), the arrival stamp
   on the Census Book page, and the delegate's home in Puttington.

## Decisions so far

- Cadence: monthly, from a pre-made backlog (agreed).
- The map grows; provinces are not rotated out (Sam, this round).
- Arrive-then-settle and the citizenship framing: **proposed, waiting on feedback**.
- Visitor stars count toward the frontier: **proposed**.
- The player is the Newcomer, Enumerator to the Crown; an arrival's chapter is its census (RPG layer).
- No story step is tied to the calendar; chapters never close (RPG layer).
- Presence is cosmetic only (agreed by both).
- One release-queue entry per province, kit plus pack, approved together in the surveyor's office (RPG layer).
- Settled provinces keep a permanent role; delegates live in the Legation by the Border Crossing and visit
  Puttington (RPG layer, third round).
- Out-of-order openings allowed; travel papers go to the next locked province in order (agreed).
- The month turns at 00:00 UTC on the 1st (agreed).
- Arrival stamp and travel papers look different; the Border Crossing is never a toll gate (agreed).
- The visa stamp is now the **arrival stamp**, inked WELCOMED (Sam, 2026-11-18): "Visas" stacked with the
  Gazette's "Four Weeks of Paperwork" read as naturalisation paperwork. The passport's page is "Arrival stamps",
  the RPG page "Arrival stamps & endorsements", and the settling headline "Welcomed After Only Four Weeks of
  Bunting". Words only: the record, its keys and the code names (`visas`, `visaWord`) are unchanged.
- The boss stays golf for everyone; the census chapter runs alongside, neither waits (agreed).
- Reaching a welcomed province beyond locked ones: the delegation's coach, carrying the car, only while there
  is no road; one reachability function for every destination (Sam, with the RPG layer).
- Packs and kits are generated once at approval and stored as indices; golden test pins released packs.
- Latecomers get a prelude through the delegate; the chapter waits until the province is open.
