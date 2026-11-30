import { STANDING_STEPS } from "@/rpg/standing";

// The Unlocks table (docs/rpg-design.md 5.3, milestone 3 step 3.1): one table says what every step opens. The
// passport's "coming up", the promotion letter and every "opens at" label read it, and nothing in the layer opens
// anywhere else. Pure data and two readers.
//
// A row: `id` what opens (a "*" stands for the key it is per: a province, a person, a companion), `track` and `step`
// what opens it (Grade by number; Standing, Friendship and Bond by the step's index), and `or` another way in.
// Ids are words the layer and its tests agree on; add rows, never rename one a screen reads.

const grade = (step, ...ids) => ids.map((id) => ({ id, track: "grade", step }));
const per = (track, step, ...ids) => ids.map((id) => ({ id, track, step, per: true }));
const standing = (name, ...ids) => per("standing", STANDING_STEPS.indexOf(name), ...ids);

export const UNLOCKS = Object.freeze(
  [
    ...grade(1, "wallet:1", "permit:mulligan-voucher", "permit:spirit-level", "permit:pocket-watch", "companions:common"),
    ...grade(2, "permit:ordnance-survey"),
    ...grade(3, "wallet:2"),
    ...grade(4, "permit:water-wings"),
    ...grade(5, "companions:eccentric", "garden:bed-3"),
    ...grade(6, "wallet:3"),
    ...grade(7, "permit:gimme-ribbon"),
    ...grade(8, "permit:rangefinder"),
    ...grade(9, "permit:preferred-lie"),
    ...grade(10, "charges:2", "car:level-3"),
    // Royal companions: Grade 15, or beating any province's champion.
    { id: "companions:royal", track: "grade", step: 15, or: { champions: 1 } },
    ...grade(20, "charges:3"),
    ...standing("regular", "favours:*"),
    ...standing("local", "shelf:*"),
    ...standing("freeholder", "flavour-permit:*", "companion:provincial:*"),
    ...standing("freedom", "town-change:*", "keepsake:freedom:*"),
    ...per("friendship", 1, "lines:*"),
    ...per("friendship", 2, "story:*", "keepsake:friend:*"),
    ...per("friendship", 3, "visits:*", "gift:made:*"),
    ...per("bond", 1, "trick:1:*"),
    ...per("bond", 2, "accessory:1:*"),
    ...per("bond", 3, "accessory:2:*"),
    ...per("bond", 4, "trick:2:*", "pose:*"),
    // Fantasy companions (milestone 6, 6.9): deep engagement, any one of a volume finished, a Freedom, a champion beaten.
    // The track is nobody's ("deep"): only `or` opens it.
    { id: "companions:fantasy", track: "deep", step: 1, or: { volumes: 1, freedoms: 1, champions: 1 } },
    // The cars' second keys (milestone 3, step 3.5; owner, 2026-11-16): each car earned without golf, whichever comes
    // first. The kei van's golf key (lost balls) is already one a non-golfer meets. `key`: the one province or knack.
    { id: "car:camper", track: "knack", step: 2, key: "driving" },
    ...grade(6, "car:school-bus"),
    ...grade(8, "car:convertible"),
    ...grade(12, "car:wedge"),
    ...grade(10, "car:golf-cart"),
    { id: "car:rover", track: "standing", step: STANDING_STEPS.indexOf("freeholder"), key: "lunar-dairy" },
    // Passenger rides (milestone 5, step 6): the Driving knack's first step (question 4; owner, 2026-11-17).
    { id: "pastime:rides", track: "knack", step: 1, key: "driving" },
  ].map((row) => Object.freeze(row))
);

// The row for an id, and the key it is for ("favours:windmill-canton" is the "favours:*" row, for
// "windmill-canton"). Null for an id the table does not have.
export function rowFor(id) {
  const text = String(id || "");
  const exact = UNLOCKS.find((row) => !row.per && row.id === text);
  if (exact) return { row: exact, key: null };
  for (const row of UNLOCKS) {
    if (!row.per) continue;
    const head = row.id.slice(0, -1); // "favours:"
    if (text.startsWith(head) && text.length > head.length && !text.slice(head.length).includes("*")) return { row, key: text.slice(head.length) };
  }
  return null;
}

// What opens it, in a form a label can say: { track, step, key, or } or null.
export function opensAt(id) {
  const found = rowFor(id);
  if (!found) return null;
  const { track, step, or } = found.row;
  return { track, step, key: found.key ?? found.row.key ?? null, ...(or ? { or } : {}) };
}

// Whether it is open for this player. `progress`: { grade, standing: { <province>: step }, friendship: { <key>: step },
// bond: { <companion>: step }, champions }. Anything not given counts as nothing reached; an id the table does not
// have is never open (a typo opens nothing).
export function isOpen(id, progress = {}) {
  const at = opensAt(id);
  if (!at) return false;
  // `or`: any one of these counts reached opens it (docs/design/reconciliation.md C15).
  for (const [key, need] of Object.entries(at.or || {})) if (need > 0 && (Number(progress[key]) || 0) >= need) return true;
  if (at.track === "grade") return (Number(progress.grade) || 1) >= at.step;
  const steps = progress[at.track];
  const reached = steps && Object.hasOwn(steps, at.key) ? Number(steps[at.key]) || 0 : 0;
  return reached >= at.step;
}

// What the next grade opens, for the passport's "coming up" and the promotion letter: the ids at the first grade past
// `grade` that opens anything, with that grade.
export function nextGradeOpens(grade) {
  const g = Math.max(1, Math.floor(Number(grade) || 1));
  const later = UNLOCKS.filter((row) => row.track === "grade" && row.step > g);
  if (!later.length) return null;
  const step = Math.min(...later.map((row) => row.step));
  return { grade: step, ids: later.filter((row) => row.step === step).map((row) => row.id) };
}

// A promotion's coin bonus (rpg-design 5.3): 100, plus 100 for each ten grades reached.
export function promotionBonus(grade) {
  const g = Math.max(1, Math.floor(Number(grade) || 1));
  return 100 + 100 * Math.floor(g / 10);
}
