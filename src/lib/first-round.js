// A new citizen's first round (owner's rulings, 2026-11-28): three holes played back to back, with no menu and no map
// between them.
//   Act I    The Grand Old Hole   the entry hole (/play?mode=entry)
//   Act II   The Bottleneck       fondant-hills:2, tier 1
//   Act III  The Tax Funnel       fondant-hills:3, tier 1
// Between Act I's papers and Act II goes the interlude (src/components/game/play/FirstRoundInterlude.jsx): the drive card
// and the intro film before it, once, for a new citizen (`interludeBeats` below; docs/intro.md).
//
// Nothing is stored for it: whether a player is in the round is read from the save and the map's progress as they
// stand (`firstRoundState`). PURE, apart from the little memory of Act I's strokes at the end (that hole keeps no
// result of its own), which is never written anywhere.
import { dayKey, daysBetween } from "@/lib/clock";
import { playerStats } from "@/lib/player-stats";
import { tierRecord } from "@/lib/world-progress";

export const FIRST_ROUND_ACTS = Object.freeze([
  Object.freeze({ act: 1, entry: true }),
  Object.freeze({ act: 2, poi: "fondant-hills:2", tier: 1 }),
  Object.freeze({ act: 3, poi: "fondant-hills:3", tier: 1 }),
]);
const ACT_POIS = FIRST_ROUND_ACTS.filter((entry) => entry.poi).map((entry) => entry.poi);

// The acts as numerals, for the screens ("Act II").
export const ACT_NUMERALS = Object.freeze({ 1: "I", 2: "II", 3: "III" });

// Where a player stands in the first round, from what they have played. The rule:
//   own       everything this player has ever finished is the first round's: at least one hole (Act I, the entry
//             hole), no hole that keeps a result (today's, the week's, a remix, a challenge or a built hole), no record
//             on the map but the acts' own at tier 1 (no other place, tier, Encore or championship), Act III only after
//             Act II, and every hole counted is Act I once plus each round on the acts (so quick play, the tester pack,
//             a second go at the entry hole, or anything else the save counts but does not file, is history of another
//             kind). A returning player, or one who arrived by a challenge link, is never "own".
//   active    own, Act III not yet finished, and the player's first day played (the save's earliest `days` entry) is
//             today or yesterday (UTC, src/lib/clock.js): the round is under way, and `nextAct` (2 or 3) is the one to
//             play. A beta player whose only hole is an old go at the entry hole is a returning player, never pulled in
//             (owner's ruling; review of 2026-11-28, finding 3)
//   complete  own, and both acts finished: the round is over and nothing else has been played since
// A player who has played anything else is out of the round for good, and everything is as it was before it existed.
//   holes     how many holes the save counts as finished (playerStats `holes`, the passport's holes_played)
//   results   the save's results (`save.results`: holes filed by seed)
//   progress  the map's progress (src/lib/world-store.js)
//   days      the save's days played (`save.days`, sorted); left out, the first day is not asked about
//   today     the day key of today (dayKey)
// Returns { own, active, complete, nextAct, acts: [{ act, poi, tier, played, best, stars, plays }] }.
export function firstRoundState({ holes = 0, results = {}, progress = null, days = null, today = dayKey() } = {}) {
  const acts = FIRST_ROUND_ACTS.map((entry) => {
    if (entry.entry) return { act: entry.act, entry: true, played: holes > 0 };
    const record = tierRecord(progress, entry.poi, entry.tier);
    return { act: entry.act, poi: entry.poi, tier: entry.tier, played: Boolean(record), best: record?.best || null, stars: record?.stars || 0, plays: record?.plays || 0 };
  });
  const [, two, three] = acts;
  const pois = progress?.pois || {};
  const onlyActs = Object.entries(pois).every(([poiId, tiers]) => ACT_POIS.includes(poiId) && Object.keys(tiers || {}).every((tier) => Number(tier) === 1));
  const noEncore = !progress?.encore || Object.keys(progress.encore).length === 0;
  const noResults = !results || Object.keys(results).length === 0;
  const inOrder = !three.played || two.played;
  const counted = holes === 1 + two.plays + three.plays;
  const own = holes >= 1 && noResults && onlyActs && noEncore && inOrder && counted;
  const complete = own && two.played && three.played;
  // A day key sorts as it reads, so the earliest is the smallest; a list with none (or a first day after today, from a
  // clock set ahead) does not say the player is returning.
  const first = Array.isArray(days) ? days.filter((day) => typeof day === "string" && day).sort()[0] : null;
  const fresh = !first || daysBetween(first, today) <= 1;
  const active = own && !complete && fresh;
  return { own, active, complete, nextAct: active ? (two.played ? 3 : 2) : null, acts };
}

// The same, from a whole save (src/lib/save.js) and the map's progress.
export function firstRoundOf(save, progress, today = dayKey()) {
  return firstRoundState({ holes: save ? playerStats({ save }).holes : 0, results: save?.results || {}, progress, days: save?.days || [], today });
}

// The act a hole is, when it is played as part of the round (2 or 3), or null: the hole is one of the acts, the round is
// under way, and the act is not ahead of where the round stands (Act III only once Act II is done; Act II may be played
// again while Act III waits).
export function roundActOf(state, poiId, tier) {
  if (!state?.active) return null;
  const entry = FIRST_ROUND_ACTS.find((act) => act.poi && act.poi === poiId && act.tier === (Math.floor(Number(tier)) || 1));
  if (!entry || entry.act > state.nextAct) return null;
  return entry.act;
}

// The acts' places the map opens for the round while it is under way (src/lib/world.js `worldState`, `opens`): the next
// act's, and the acts already played, never one ahead (so Act III cannot be played, and paid, before Act II by its
// address). Act II stands at a place that is otherwise opened by finishing the one before it.
export function firstRoundOpens(state) {
  if (!state?.active) return [];
  return FIRST_ROUND_ACTS.filter((entry) => entry.poi && (entry.act <= state.nextAct || state.acts?.find((act) => act.act === entry.act)?.played)).map((entry) => entry.poi);
}

// Where the play screen goes for an act: { to, search } for the router. Act II goes by the interlude.
export function actRoute(act) {
  const entry = FIRST_ROUND_ACTS.find((item) => item.act === act && item.poi);
  if (!entry) return { to: "/", search: undefined };
  return { to: "/play", search: { mode: "world", poi: entry.poi, tier: entry.tier, ...(act === 2 ? { interlude: 1 } : {}) } };
}

// Where Act I's papers lead once granted: on to Act II when the round is under way, the menu otherwise.
export function afterPapers(state) {
  return state?.active && state.nextAct === 2 ? actRoute(2) : { to: "/", search: undefined };
}

// The round's stars: what the acts earned (Act I, the entry hole, gives none).
export function roundStars(state) {
  return (state?.acts || []).reduce((sum, act) => sum + (act.stars || 0), 0);
}

// The coins the round earned: every round's coins and the first hole's daily bonus. Only for a round that is the player's
// whole history (`own`), where that is exactly what the save holds; null otherwise.
export function roundCoins(save, state) {
  if (!state?.own || !save) return null;
  let bonus = 0;
  for (const [row, slots] of Object.entries(save.claim_days || {})) {
    if (!row.startsWith("daily:") || !Array.isArray(slots)) continue;
    for (const coins of slots) bonus += Math.max(0, Math.floor(Number(coins) || 0));
  }
  return playerStats({ save }).coins + bonus;
}

// --- The interlude between Act I and Act II: THE INTRO FILM'S HOOK ------------------------------------------------------
// What plays, in order, between Act I's papers and Act II, while Act II loads behind: the intro film (docs/intro.md),
// when it is to play (`film: true`; its own rules, `introWay` in src/lib/intro.js, decide that: once on a device, and
// never by itself under Calm camera), then the drive card. src/components/game/play/FirstRoundInterlude.jsx draws each
// beat; the film's component is its `FILM` constant. AGENTS.md, "The first round", says the same.
export function interludeBeats({ film = false } = {}) {
  return film ? ["film", "drive"] : ["drive"];
}

// How long the drive card stays before it carries on by itself.
export const DRIVE_CARD_MS = 3000;

// --- Act I's strokes ------------------------------------------------------------------------------------------------
// The entry hole files no result, so the round card's first row learns its strokes from the hole itself, in this visit
// only. Kept in memory: never stored. After a reload the row shows the hole as done (or as an ace, from the Hall of Aces).
let actOneStrokes = null;
export function noteActOne(strokes) {
  const n = Math.floor(Number(strokes));
  actOneStrokes = n >= 1 && n <= 50 ? n : null;
}
export function actOneStrokesNoted() {
  return actOneStrokes;
}

