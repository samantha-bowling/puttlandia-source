// The things Ministry Permits sells (docs/rpg-design.md 6 and 7, milestone 3): Catalogue entries, so the wallet charges
// at least each kind's floor and a passport built with an older list keeps what a newer one sold. Data only, on main's
// side, so the economy never imports the layer; the layer's own rules for them live in src/rpg/permits/.
// Ids are append-only: they are stored in players' purchases.

// Survey permits (rpg-design 7.2): comfort tools, priced near the penny end (owner, 2026-11-14): 300, the Rangefinder
// 500. `grade` is when each opens (the Unlocks table, src/rpg/unlocks.js, is the rule; this only orders the window).
export const PERMIT_ITEMS = Object.freeze(
  [
    { id: "permit-spirit-level", permit: "spirit-level", tier: "typical", grade: 1 },
    { id: "permit-pocket-watch", permit: "pocket-watch", tier: "typical", grade: 1 },
    { id: "permit-ordnance-survey", permit: "ordnance-survey", tier: "typical", grade: 2 },
    { id: "permit-rangefinder", permit: "rangefinder", tier: "grand", grade: 8 },
  ].map((row) => Object.freeze({ ...row, kind: "permit", category: "permit", source: "ministry", stage: 3 }))
);

// Dispensations (rpg-design 7.3, docs/design/m3a-ground.md 2.10): they change the card, never the ball. Priced with the
// survey permits (owner, 2026-11-14): 300 each, Preferred Lie 500.
export const DISPENSATION_ITEMS = Object.freeze(
  [
    { id: "permit-mulligan-voucher", permit: "mulligan-voucher", tier: "typical", grade: 1 },
    { id: "permit-water-wings", permit: "water-wings", tier: "typical", grade: 4 },
    { id: "permit-gimme-ribbon", permit: "gimme-ribbon", tier: "typical", grade: 7 },
    { id: "permit-preferred-lie", permit: "preferred-lie", tier: "grand", grade: 9 },
  ].map((row) => Object.freeze({ ...row, kind: "permit", category: "permit", source: "ministry", stage: 3 }))
);

// The car (rpg-design 8, docs/design/m3a-ground.md 3; milestone 3, step 3.5). One kind of part for every stat ("Spare
// Parts, Assorted", the owner's question 3): any part fits any stat. Each level of Engine, Tyres and Boot is one
// purchase, keyed `carstat-<stat>-<level>`, so two devices never buy the same level twice; `parts` is what it also
// takes from the crate, `grade` when it opens (level 3 at Grade 10, the Unlocks table's `car:level-3`).
export const PART_ITEMS = Object.freeze([Object.freeze({ id: "part-spare", kind: "part", category: "part", source: "ministry", stage: 3 })]);
export const CARSTAT_ITEMS = Object.freeze(
  ["engine", "tyres", "boot"].flatMap((stat) => [
    { id: `carstat-${stat}-2`, stat, level: 2, tier: "typical", parts: 4, grade: 1 },
    { id: `carstat-${stat}-3`, stat, level: 3, tier: "grand", parts: 8, grade: 10 },
  ]).map((row) => Object.freeze({ ...row, kind: "carstat", category: "carstat", source: "ministry", stage: 3 }))
);

// Volume One's keepsakes (docs/design/m4-volume-one.md 3.4 and 8; reconciliation C7 and C8): earned once by a chapter's
// mark, never sold. `mark` is the story mark that grants it (src/rpg/keepsakes.js is the rule); `piece` the garden piece
// it stands as (src/game/home-layout.js), `wear` what the citizen wears (the satchel), `sill` kept on the cottage's
// windowsill (the pencil).
export const KEEPSAKE_ITEMS = Object.freeze(
  [
    { id: "keepsake-v1-sprinkle-jar", mark: "volume-one:fondant", piece: "sprinklejar" },
    { id: "keepsake-v1-sail-scrap", mark: "volume-one:canton", piece: "sailscrap" },
    { id: "keepsake-v1-moon-milk-bottle", mark: "volume-one:dairy", piece: "moonmilk" },
    { id: "keepsake-v1-pencil", mark: "volume-one:filed", sill: true },
    { id: "keepsake-v1-satchel", mark: "volume-one:filed", wear: "satchel" },
    // Milestone 5's (docs/design/m5-pastimes.md 5.11): the two written strings' ends, and the motor show's board, held
    // once the player has been judged at a show (from the show record, no mark).
    { id: "keepsake-m5-hammer-picture", mark: "keepsake:chain:hammer", piece: "hammerpic" },
    { id: "keepsake-m5-sponge-recipe", mark: "keepsake:chain:recipe", piece: "recipe" },
    { id: "keepsake-m5-rosette-board", mark: null, show: true, piece: "rosetteboard" },
    // Milestone 7's (docs/design/m7-compendium.md B19): the cabinet of curiosities, held from the first dealt monthly
    // part counted (src/rpg/compendium/cabinet.js), and the newest champion's framed card, on the windowsill right of
    // the door once an epilogue is done. Neither is a story mark: both are read from the quests' progress.
    { id: "keepsake-m7-curio-cabinet", mark: null, parts: true, piece: "curiocabinet" },
    { id: "keepsake-m7-framed-card", mark: null, epilogue: true, sillRight: true },
    // Volume Two's (docs/design/m8-volume-two.md 6.2): each by its chapter's mark, each with its place at the cottage.
    // `shelf` is its place on the shelf by the door (src/game/home-layout.js HOME.shelf), in the order earned; `wall`
    // the framed photograph left of the door; `fence` the bunting on the fence's front run; `pond` the buoy on the
    // pond's stones; `wear` the sash, which is also a garden piece on its stand (`piece`, owner 2026-12-01). The race ribbons rack is held from the first race day the player was there for
    // (`there`: a `there:volume-two:<year>` mark, src/rpg/compendium/live.js); it is drawn with race day (PR 6).
    { id: "keepsake-v2-case-file", mark: "volume-two:opened", shelf: "case-file" },
    { id: "keepsake-v2-lock-key", mark: "volume-two:canton", shelf: "lock-key" },
    { id: "keepsake-v2-photo", mark: "volume-two:atoll", wall: "photo" },
    { id: "keepsake-v2-bunting", mark: "volume-two:fondant", fence: "bunting" },
    { id: "keepsake-v2-bell", mark: "volume-two:dairy", shelf: "bell" },
    { id: "keepsake-v2-buoy", mark: "volume-two:course", pond: "buoy" },
    { id: "keepsake-v2-sash", mark: "volume-two:raced", wear: "sash", piece: "sashstand" },
    { id: "keepsake-v2-recipe", mark: "volume-two:resumed", shelf: "recipe" },
    { id: "keepsake-v2-race-ribbons", mark: null, there: "volume-two" },
  ].map((row) => Object.freeze({ ...row, kind: "keepsake", category: "keepsake", source: "ministry", stage: 3 }))
);

export const MINISTRY_ITEMS = Object.freeze([...PERMIT_ITEMS, ...DISPENSATION_ITEMS, ...PART_ITEMS, ...CARSTAT_ITEMS, ...KEEPSAKE_ITEMS]);
