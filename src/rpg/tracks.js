// Tracks (docs/rpg-design.md 5.2): how far the player has come, worked out from the Ledger every time and never
// stored. A Track is data: which facts feed it and how much each weighs, and where its steps fall. One function,
// trackOf, works out any Track for any key.
//
// Built in milestone 1: Grade's Ledger-fed merit, Friendship, Bond and the four Knacks. Milestone 3 (step 3.1) adds
// Grade's merit for quests and chapters (the `quest.finished` fact) and for friendship steps; Standing reads world
// progress as well as the Ledger, so it is src/rpg/standing.js (docs/rpg-milestones.md).
//
// The thresholds marked TUNING are first guesses, to be set against the pacing plan (rpg-design 21.1) and playtests.
// Grade's merit is the design's: a hole 10, par +10, under par +15 (an ace is under par too), an ace +25 more. An Ace
// on Appeal is under par (+15) and never the ace's +25.
// Grade's curve is the design's own: reaching grade G takes 40 x G x (G - 1) merit, so grade 30 is 34,800.

import { RELATION_TRACKS } from "@/lib/relations";
import { totals, subjectsOf } from "@/rpg/ledger";
import { championMerit } from "@/rpg/champions";

// A feed: a kind of fact, counted by `count` (every time) or `days` (once a day), times its weight. `subject`
// limits it to facts about one thing: a string, or "key" for the Track's own key (this person, this companion).
// `days` is once a day per subject: with no subject, a day spent talking to three people counts three (Charm grows
// from how many people the player talks to, not only from showing up).
// `except` leaves one subject out of a feed that is about every subject.
const feed = (kind, by, weight, subject, except) => ({ kind, by, weight, subject, except });

// A hole finished again the same day is filed as a "Repeat" (src/rpg/runtime.js, filedAs): no merit at all
// (owner, 2026-11-11). It still counts as a day played.
const RESULT_MERIT = [
  feed("round.finished", "count", 10, undefined, "Repeat"),
  feed("round.finished", "count", 10, "Par"),
  feed("round.finished", "count", 15, "Birdie"),
  feed("round.finished", "count", 15, "Eagle"),
  feed("round.finished", "count", 15, "Ace"),
  feed("round.finished", "count", 25, "Ace"),
  // Ace on Appeal (step 3.4): under par, never an ace (docs/design/m3a-ground.md 2.4).
  feed("round.finished", "count", 15, "Appeal"),
];

// Quests (rpg-design 5.2): an errand 20, a hand-written quest 50, a chapter 100. The fact is filed by the quest's kind
// (src/rpg/quests/runtime.js); a kind with no row here earns nothing until it is given one.
export const QUEST_MERIT = Object.freeze({ errand: 20, quest: 50, chapter: 100 }); // TUNING
const QUEST_FEEDS = Object.entries(QUEST_MERIT).map(([kind, weight]) => feed("quest.finished", "count", weight, kind));

// A gentle routine's bonus to a day of care (rpg-design 12.2): one more from the second day in a row, one more again
// from the fourth.
export const ROUTINE_BONUS = Object.freeze([1, 1]); // TUNING

// A passenger set down (milestone 5, step 6; m5 6.3): 2, one more if smooth, one more again if scenic, and one more in
// the hatchback, the friendly car (rows filed by src/rpg/runtime.js, rideRows). TUNING.
const RIDE_FEEDS = [feed("ride.given", "count", 2, "key"), ...["smooth", "scenic", "friendly"].map((row) => feed("ride.given", "count", 1, `key|${row}`))];

export const TRACKS = Object.freeze({
  grade: {
    per: null,
    // A rival's match is merit as a quest, once a day per rival (milestone 6, step 6.8; rpg-design 5.2). TUNING.
    feeds: [...RESULT_MERIT, feed("ball.returned", "count", 2), ...QUEST_FEEDS, feed("rival.played", "days", 20)],
    // Champions beaten (milestone 7): 150 each, once per province (src/rpg/champions.js).
    derived: (ledger) => bondMerit(ledger) + friendshipMerit(ledger) + championMerit(ledger),
    // Merit needed to reach each grade; grade 1 is where everyone starts.
    curve: (grade) => 40 * grade * (grade - 1),
  },
  friendship: {
    per: "person",
    // Milestone 6, step 6.7: a day answered in a manner they like warms them a point more (a wry-liker warms faster to
    // wry), filed by the runtime as `<person>:liked` (src/rpg/runtime.js). TUNING.
    // Milestone 8 (m8 8): a day the player spoke up for them in a chapter's choice (a choice's `warms`), filed by the
    // quest runtime as `<person>:spoke` (src/rpg/quests/runtime.js): 2, between a talk's 1 and a gift's 3. TUNING.
    feeds: [feed("town.talked", "days", 1, "key"), feed("item.given", "count", 3, "key"), feed("item.given", "count", 6, "key|loved"), feed("dialogue.chose", "days", 1, "key:liked"), feed("favour.done", "count", 4, "key"), ...RIDE_FEEDS, feed("show.judged", "days", 2, "key"), feed("dialogue.chose", "days", 2, "key:spoke")],
    steps: RELATION_TRACKS.warm,
    thresholds: [0, 3, 15, 40], // TUNING
  },
  // Mindful care counts (rpg-design 12.2): a day cared for at all is 2; each way it was cared for that day (Feed,
  // Brush, Play) adds 1, for variety; each of those it loved adds 2 more. So a day of everything it loves is 11, a
  // day of care on autopilot 5, a quick feed 3. Nothing is ever taken away. Steps: New arrival, Settling in, Firm
  // friends, Inseparable, Kindred spirits (owner, 2026-11-11). A gentle routine (its favourite time, days in a row)
  // adds a little (src/rpg/companions/routine.js).
  bond: {
    per: "companion",
    feeds: [
      feed("companion.cared", "days", 2, "key"),
      ...["feed", "brush", "play"].flatMap((way) => [feed("companion.cared", "days", 1, `key:${way}`), feed("companion.cared", "days", 2, `key:${way}:loved`)]),
      feed("companion.along", "count", 1, "key"),
      // A gentle routine (milestone 6): from the second day in a row in its favourite time, one more; from the fourth, two.
      feed("companion.cared", "days", ROUTINE_BONUS[0], "key:rhythm:2"),
      feed("companion.cared", "days", ROUTINE_BONUS[1], "key:rhythm:4"),
    ],
    steps: ["0", "1", "2", "3", "4"],
    thresholds: [0, 10, 40, 110, 240], // TUNING
  },
  driving: {
    per: null,
    feeds: [feed("pastime.finished", "count", 3, "deliveries"), feed("pastime.finished", "count", 3, "passengers"), feed("car.drove", "days", 1)],
    steps: ["none", "knack", "real knack", "true knack"],
    thresholds: [0, 10, 40, 100], // TUNING
  },
  angling: {
    per: null,
    feeds: [feed("pastime.finished", "count", 2, "fishing"), feed("photo.taken", "count", 1, "fish")],
    steps: ["none", "knack", "real knack", "true knack"],
    thresholds: [0, 10, 40, 100], // TUNING
  },
  keenEye: {
    per: null,
    feeds: [feed("ball.returned", "count", 1), feed("photo.taken", "count", 1), feed("pastime.finished", "count", 1, "gnomes")],
    steps: ["none", "knack", "real knack", "true knack"],
    thresholds: [0, 10, 40, 100], // TUNING
  },
  charm: {
    per: null,
    feeds: [feed("town.talked", "days", 1), feed("item.given", "count", 2), feed("favour.done", "count", 1)],
    steps: ["none", "knack", "real knack", "true knack"],
    thresholds: [0, 10, 40, 100], // TUNING
  },
});

// The points a Track has for one key (or for the player, when the Track is not per anything).
export function trackPoints(ledger, trackId, key) {
  const track = TRACKS[trackId];
  if (!track) throw new Error(`Unknown track "${trackId}"`);
  if (track.per && !key) throw new Error(`The ${trackId} track is per ${track.per}: say whose`);
  let points = 0;
  for (const { kind, by, weight, subject, except } of track.feeds) {
    if (except && by === "days") throw new Error("A feed counted by days cannot leave a subject out");
    // "key" is the Track's own key; "key:feed" a row filed under it (src/rpg/runtime.js, rowsOf).
    const about = typeof subject === "string" && (subject === "key" || subject.startsWith("key:") || subject.startsWith("key|")) ? `${key}${subject.slice(3)}` : subject;
    const sum = totals(ledger, kind, about);
    const left = except ? totals(ledger, kind, except).count : 0;
    points += weight * (by === "days" ? sum.days : sum.count - left);
  }
  if (track.derived) points += track.derived(ledger);
  return points;
}

// Where a Track stands: its step (an index and a name), the points, and how many more the next step needs (null at
// the top of a stepped Track; Grade has no top).
export function trackOf(ledger, trackId, key) {
  const track = TRACKS[trackId];
  const points = trackPoints(ledger, trackId, key);
  if (track.curve) {
    // Solve 40 x G x (G - 1) <= points for the largest G, then settle any rounding by a step either way.
    let grade = Math.max(1, Math.floor((1 + Math.sqrt(1 + points / 10)) / 2));
    while (grade > 1 && track.curve(grade) > points) grade -= 1;
    while (track.curve(grade + 1) <= points) grade += 1;
    return { track: trackId, step: grade, name: String(grade), points, toNext: track.curve(grade + 1) - points };
  }
  let step = 0;
  for (let i = 0; i < track.thresholds.length; i++) if (points >= track.thresholds[i]) step = i;
  const next = track.thresholds[step + 1];
  return { track: trackId, step, name: track.steps[step], points, toNext: next === undefined ? null : next - points };
}

// Every person the player has a friendship with, by key, with where each stands.
export function friendships(ledger) {
  // A gift's verdict rows (`<person>|loved`) are not people.
  const keys = new Set([...subjectsOf(ledger, "town.talked"), ...subjectsOf(ledger, "item.given"), ...subjectsOf(ledger, "favour.done"), ...subjectsOf(ledger, "ride.given")].map((s) => s.subject).filter((s) => s && !s.includes("|")));
  return [...keys].sort().map((key) => ({ key, ...trackOf(ledger, "friendship", key) }));
}

// Grade's merit from companions (rpg-design 12.2, "each bond step earns merit"): every step past New arrival, for each
// companion. Generous for the first few and tapering after, so the third still matters and the fifteenth is for love.
export const BOND_STEP_MERIT = [40, 40, 40, 20, 10, 5]; // TUNING: by the companion's place, oldest first; the last
// is kept for every later one.
export function companionKeys(ledger) {
  return subjectsOf(ledger, "companion.cared")
    .filter((s) => /^c[0-9a-z]{8}$/.test(s.subject))
    .sort((a, b) => (a.first < b.first ? -1 : a.first > b.first ? 1 : a.subject < b.subject ? -1 : 1))
    .map((s) => s.subject);
}
export function bondMerit(ledger) {
  return companionKeys(ledger).reduce((sum, key, i) => sum + trackOf(ledger, "bond", key).step * BOND_STEP_MERIT[Math.min(i, BOND_STEP_MERIT.length - 1)], 0);
}

// Grade's merit from friendship (rpg-design 5.2, "friendship and bond steps"): each step a person has reached past
// Stranger, for everyone. Steps never go down, so neither does this.
export const FRIENDSHIP_STEP_MERIT = 15; // TUNING
export function friendshipMerit(ledger) {
  return friendships(ledger).reduce((sum, entry) => sum + entry.step * FRIENDSHIP_STEP_MERIT, 0);
}
