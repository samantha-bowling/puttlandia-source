import { growthOf, PLANTS } from "@/game/home-layout";
import { slipGnome } from "@/rpg/pastimes/gnomes";
import { hasHome } from "@/rpg/home";
import { totals } from "@/rpg/ledger";
import { friendships, trackOf } from "@/rpg/tracks";
import { lettersFor, unreadLetters } from "@/rpg/letters";
import { visitorAt, visitorsOf } from "@/rpg/visits";
import { partsArrivedBetween } from "@/rpg/compendium/arrivals";
import { liveDay, yearsThere } from "@/rpg/compendium/live";
import { markDated, rewardDated } from "@/rpg/compendium/opens";
import { dayKey } from "@/lib/clock";

// Progress made felt (docs/rpg-design.md 5.4, step 2.9): a gain is a moment, never a meter. This module works out
// the moments, purely; src/rpg/ui/Moments.jsx shows them.
//
//   movesOf(before, after)   what a counted fact moved: a friendship's step (a heart over the person), a knack's step
//                            (the sparkle), the grade, a companion's bond. Nothing that did not move.
//   stampsOf(state)          the layer's stamps on the passport's visa page, each earned once, with the day it was
//   whileOut(state, ...)     the While You Were Out slip: what changed while the player was away, four lines at most

export const KNACKS = Object.freeze(["driving", "angling", "keenEye", "charm"]);

function stepsOf(ledger, companions) {
  const out = new Map();
  for (const entry of friendships(ledger)) out.set(`friendship|${entry.key}`, entry.step);
  for (const knack of KNACKS) out.set(`knack|${knack}`, trackOf(ledger, knack).step);
  out.set("grade|", trackOf(ledger, "grade").step);
  for (const c of companions || []) if (c?.id) out.set(`bond|${c.id}`, trackOf(ledger, "bond", c.id).step);
  return out;
}

// What moved between two states: [{ track, key, from, to }], each a step up. A friendship new to the Ledger starts
// at step 0 (Stranger), so meeting someone is not a move; reaching Acquaintance is.
export function movesOf(before, after) {
  if (!before?.ledger || !after?.ledger || before.ledger === after.ledger) return [];
  const was = stepsOf(before.ledger, after.companions?.list);
  const now = stepsOf(after.ledger, after.companions?.list);
  const moves = [];
  for (const [id, to] of now) {
    const from = was.get(id) ?? 0;
    if (to <= from) continue;
    const [track, key] = id.split("|");
    moves.push({ track, key, from, to });
  }
  return moves;
}

// The layer's stamps (the visa page, rpg-design 5.4): one rubber-stamp mark per thing done, each in its own ink and
// shape, with the day it was earned. Derived from the record, so nothing else can grant one.
//   { id, words: string key, sub: string key | "" | a name, ink, shape: "circle" | "rect" | "double", day }
// A chapter's stamp is its finishing mark (quests/data.js, finish.mark); one this copy has no stamp for is a plain one.
const INKS = { pop: "#E0457B", teal: "#087A56", navy: "#1B2F5E", red: "#C8322B", plum: "#7A3FA0", pen: "#2A3F8F" };
export const CHAPTER_STAMPS = Object.freeze({
  "volume-one:prologue": { words: "stampAppointed", sub: "", ink: INKS.pop, shape: "circle" },
  "volume-one:atoll": { words: "stampAtoll", sub: "stampWelcomed", ink: INKS.teal, shape: "rect" },
  // Milestone 4 (docs/design/m4-volume-one.md 2.3): one visa stamp per province, the chapter's (reconciliation C6).
  "volume-one:fondant": { words: "stampFondant", sub: "stampJudged", ink: INKS.red, shape: "circle" },
  "volume-one:canton": { words: "stampCanton", sub: "stampOnTime", ink: INKS.navy, shape: "rect" },
  "volume-one:dairy": { words: "stampDairy", sub: "stampSungHome", ink: INKS.plum, shape: "circle" },
  "volume-one:filed": { words: "stampCensusFiled", sub: "stampEnumeratorRealm", ink: INKS.pop, shape: "double" },
});

// Volume Two's stamps (docs/design/m8-volume-two.md 6.4), by the ids the volume's record names. RACE RESUMED lands with
// the finale's mark, in the file's pink ribbon; I WAS THERE with the first `there:volume-two:<year>` mark (filed on race
// day, src/rpg/ui/RaceDay.jsx): one stamp, each year added under it, in the Canton's navy. Volume Two's other chapters
// stamp nothing of their own.
export const STORY_STAMPS = Object.freeze({
  "stamp-v2-resumed": Object.freeze({ mark: "volume-two:resumed", words: "stampRaceResumed", sub: "stampEnumeratorRealm", ink: "#e98aa6", shape: "double" }),
  "stamp-v2-there": Object.freeze({ there: "volume-two", words: "stampWasThere", sub: "stampRaceDay", ink: "#2a3f8f", shape: "circle" }),
});
// The live rule the "there" stamps' days come from (the volume's tentpole, src/rpg/compendium/volumes/volume-two.js).
const THERE_RULE = "summer:second-saturday";
const STAMP_OF_MARK = Object.fromEntries(Object.entries(STORY_STAMPS).filter(([, look]) => look.mark).map(([id, look]) => [look.mark, id]));
// The chapter marks that stamp nothing (Volume Two's, before its finale).
const UNSTAMPED = new Set(["volume-two:opened", "volume-two:canton", "volume-two:atoll", "volume-two:fondant", "volume-two:dairy", "volume-two:course", "volume-two:raced"]);

// A dated volume's stamps (its `rewards.stamps`, and a chapter's mark) land only from its opening day, by the reading
// device's clock (`day`; m8 14b).
export function stampsOf(state, { defs, day = dayKey() } = {}) {
  const out = [];
  const done = Object.entries(state?.quests || {}).filter(([, entry]) => entry?.done);
  done.sort(([, a], [, b]) => a.done.localeCompare(b.done));
  for (const [id, entry] of done) {
    const mark = defs?.(id)?.finish?.mark;
    if (!mark || UNSTAMPED.has(mark) || !markDated(mark, day)) continue;
    if (STAMP_OF_MARK[mark]) {
      if (!rewardDated(STAMP_OF_MARK[mark], day)) continue;
      const { words, sub, ink, shape } = STORY_STAMPS[STAMP_OF_MARK[mark]];
      out.push({ id: STAMP_OF_MARK[mark], words, sub, ink, shape, day: entry.done });
      continue;
    }
    const look = CHAPTER_STAMPS[mark] || { words: "stampChapter", sub: "", ink: INKS.navy, shape: "double" };
    out.push({ id: `mark:${mark}`, ...look, day: entry.done });
  }
  // I WAS THERE (m8 6.4): one stamp from the first race day the player was there, dated that day, with every year they
  // were there added under it (`years`, oldest first). Being there is never progress (src/rpg/compendium/live.js).
  for (const [id, look] of Object.entries(STORY_STAMPS)) {
    if (!look.there || !state?.ledger || !rewardDated(id, day)) continue;
    const years = yearsThere(look.there, state.ledger.story);
    if (!years.length) continue;
    out.push({ id, words: look.words, sub: look.sub, ink: look.ink, shape: look.shape, years, day: liveDay(THERE_RULE, years[0]) || "" });
  }
  const first = state?.deliveries?.firstClass;
  if (typeof first === "string" && first) out.push({ id: "first-class", words: "stampFirstClass", sub: "stampPostOffice", ink: INKS.red, shape: "circle", day: first });
  for (const c of state?.companions?.list || []) {
    if (!c?.id || !state?.ledger) continue;
    if (trackOf(state.ledger, "bond", c.id).step >= 4) out.push({ id: `kindred:${c.id}`, words: "stampKindred", sub: c.name || "", ink: INKS.plum, shape: "rect", day: "" });
  }
  // The Appeals Desk (step 3.4, docs/design/m3a-ground.md 2.4): once an Ace on Appeal has been won, with the count the
  // Ledger keeps of the result "Appeal". Pen-blue, round, never the ace's stamp.
  const appeals = state?.ledger ? totals(state.ledger, "round.finished", "Appeal") : null;
  if (appeals?.count > 0) {
    out.push({ id: "appeals-desk", words: "stampAppeals", sub: "stampAppealCount", n: appeals.count, ink: INKS.pen, shape: "circle", day: typeof appeals.first === "string" ? appeals.first : "" });
  }
  return out;
}

// The While You Were Out slip: what changed while the player was away, in the Clerk's hand. Shown on the first visit
// of a later day, and only when there is something true to say. Each line is { tick, key, args }; at most four.
//   since  the last day the player was here; today  this day; seed  the device, for the cottage's visitors
export const SLIP_TICKS = Object.freeze(["warmed", "letter", "ripe", "visit", "waited", "callAgain"]);

// `gnomes`: today's gnomes for this player (dayOf in src/rpg/pastimes/gnomes.js), for the census's line after weeks away.
// `waiting`: the letters in the pigeonholes (questLetters in src/rpg/quests/runtime.js), for the parts line. `parts`
// ({ arrived, waiting }) stands in for both, for the tests.
export function whileOut(state, { since, today, seed = "", gnomes = null, waiting = [], parts: given = null }) {
  if (!since || !today || since >= today) return null;
  const away = Math.max(1, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) / 86400000));
  const lines = [];
  // A letter waiting at the Post Office.
  const letters = unreadLetters(lettersFor(state, { today }));
  if (letters) lines.push({ tick: "letter", key: letters > 1 ? "slipLetters" : "slipLetter", args: { n: letters } });
  // Monthly parts that came from the frontier while they were away, waiting in the pigeonholes (m7 9.1 and 11).
  const came = new Set(given ? given.arrived : partsArrivedBetween(since, today));
  const parts = came.size ? (given ? given.waiting : waiting).filter((item) => item.kind === "chapter" && came.has(item.quest?.cast?.province)).length : 0;
  if (parts) lines.push({ tick: "letter", key: parts > 1 ? "slipParts" : "slipPart", args: { n: parts } });
  // Something in the garden that ripened while they were away (it was not ripe on the day they left).
  const ripe = [];
  for (const entry of Object.values(state?.garden?.spots || {})) {
    if (!entry || entry.picked || !PLANTS[entry.plant]) continue;
    if (growthOf(entry, today).ripe && !growthOf(entry, since).ripe && !ripe.includes(entry.plant)) ripe.push(entry.plant);
  }
  if (ripe.length) lines.push({ tick: "ripe", key: ripe.length > 1 ? "slipRipeMany" : "slipRipe", args: { plant: ripe[0] } });
  // A friend who called at the cottage on one of the days away (the cottage's own visitors, src/rpg/visits.js).
  if (hasHome(state) && state?.ledger) {
    const friends = visitorsOf(state.ledger);
    if (friends.length) {
      // The days they were away: from the day they left (after they had gone) to yesterday, three at most.
      for (let d = 0; d < Math.min(away, 3); d++) {
        const day = addDays(since, d);
        const key = visitorAt(day, 15, friends, seed) || visitorAt(day, 11, friends, seed) || visitorAt(day, 19, friends, seed);
        if (key) {
          lines.push({ tick: "visit", key: "slipVisit", args: { person: key } });
          break;
        }
      }
    }
  }
  // One of their gnomes, standing somewhere today, after two weeks or more away (m5 4.5).
  const gnome = slipGnome(state, gnomes, away);
  if (gnome) lines.push({ tick: "gnome", key: "gnomeSlip", args: { place: gnome.place } });
  // A companion, who waited.
  const companion = (state?.companions?.list || []).find((c) => c?.name);
  if (companion) lines.push({ tick: "waited", key: "slipWaited", args: { name: companion.name } });
  if (!lines.length) return null;
  return { away, lines: lines.slice(0, 4) };
}

function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
