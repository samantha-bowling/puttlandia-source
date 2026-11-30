// The owner's desk: Pacing (milestone 6, step 6.12; docs/rpg-design.md 21; docs/design/m6-companions-conversations-desk.md
// 4.4). PURE: saves in, totals out. Writes nothing.
//
// The rules (21.2, the owner's privacy text): totals for groups of at least MIN_GROUP signed-in players, never one
// person's record, never a guest (a guest's save never leaves the device), worked out in the owner's browser. A cell
// from fewer than MIN_GROUP shows no number (null); a starting week with fewer is not given at all.
//
// Who: signed-in players who took up the Ministry, grouped by the week their prologue began (`quests.prologue.at`;
// `optInAt` is not used, since a later switch off would move it). Offered is `invited` set; switched off is
// `optIn: "off"`. Every save is hostile: only a record this copy reads counts, and every day is clamped to the plan's
// range (0 to MAX_DAY days from the start), so a forged save moves a median by one place at most.

import { isCurrentMinistry } from "@/lib/ministry-record";
import { totals } from "@/lib/ledger";
import { dayIndex, dayKeyOf } from "@/lib/clock";

export const MIN_GROUP = 5;
export const BACK_ON = [1, 3, 7, 14, 30];
export const MAX_DAY = 400;
export const GONE_AFTER = 14;
export const LATER = "later"; // a day the whole starting week has not reached yet
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// The systems a player meets, with the plan's day (21.1) and how a save says when it was first met (a day key or
// null). `measured` false: the game does not record it yet (a later milestone adds it); the desk says so.
export const FIRSTS = [
  { id: "invitation", plan: 1, first: (m) => (DAY.test(m.invited) ? m.invited : null) },
  { id: "prologue", plan: 2, first: (m) => startOf(m) },
  { id: "companion", plan: 2, first: (m) => totals(m.ledger, "companion.cared").first },
  { id: "chapter", plan: 3, measured: false },
  { id: "chat", plan: 3, first: (m) => totals(m.ledger, "town.talked").first },
  { id: "pastime", plan: 7, first: (m) => totals(m.ledger, "pastime.finished").first },
  { id: "friend", plan: 7, measured: false },
  { id: "permit", plan: 7, measured: false },
  { id: "grade3", plan: 14, measured: false },
  { id: "papers", plan: 14, measured: false },
  { id: "bond", plan: 14, measured: false },
  { id: "rival", plan: 30, measured: false },
];

// The day the prologue began (a quest entry's `at` is a day key), or null.
function startOf(record) {
  const at = record?.quests?.prologue?.at;
  return typeof at === "string" && DAY.test(at) ? at : null;
}

// The Monday (UTC) of a day's week, as "YYYY-MM-DD".
export function weekOf(day) {
  const index = dayIndex(day);
  const weekday = (index + 3) % 7; // 1970-01-01 was a Thursday: Monday is 0
  return dayKeyOf(index - weekday);
}

const clampDay = (n) => Math.max(0, Math.min(MAX_DAY, n));
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};
const share = (n, of) => (of >= MIN_GROUP ? Math.round((n * 100) / of) : null);

// The players worth counting, each reduced to numbers: { start, days (indexes from the start), firsts: { id: day } }.
// Nothing else of a save is kept.
export function pacingPlayers(saves) {
  const out = [];
  for (const save of saves) {
    const record = save?.ministry;
    if (!isCurrentMinistry(record)) continue;
    const start = startOf(record);
    if (!start) continue;
    const from = dayIndex(start);
    const days = [...new Set((Array.isArray(save.days) ? save.days : []).filter((day) => DAY.test(day)).map((day) => dayIndex(day) - from).filter((n) => n >= 0 && n <= MAX_DAY))].sort((a, b) => a - b);
    const firsts = {};
    for (const system of FIRSTS) {
      if (system.measured === false) continue;
      const day = system.first(record);
      if (day && DAY.test(day)) firsts[system.id] = clampDay(dayIndex(day) - from);
    }
    out.push({ start, week: weekOf(start), days, firsts, off: record.optIn === "off" });
  }
  return out;
}

// Everything the Pacing tab shows, for `today`:
//   cohorts   [{ week, players, back: { <n>: per cent } }] for starting weeks of MIN_GROUP or more, newest first.
//             A day not yet reached by the whole week is LATER
//   firsts    [{ id, plan, measured, met, median }] (median null below MIN_GROUP)
//   stops     [{ id, n }] of those not seen for GONE_AFTER days, the last system they met; only rows of MIN_GROUP or more
//   invitation { offered, began, off } shares of those offered, or nulls below MIN_GROUP
//   players   how many players count at all; `hidden` how many are in weeks too small to show
export function pacingReport(saves, today) {
  const players = pacingPlayers(saves);
  const now = dayIndex(today);
  const weeks = new Map();
  for (const player of players) weeks.set(player.week, [...(weeks.get(player.week) || []), player]);
  const cohorts = [];
  let hidden = 0;
  for (const [week, group] of [...weeks.entries()].sort(([a], [b]) => (a < b ? 1 : -1))) {
    if (group.length < MIN_GROUP) {
      hidden += group.length;
      continue;
    }
    const back = {};
    for (const n of BACK_ON) {
      const reached = group.filter((player) => now - dayIndex(player.start) >= n);
      back[n] = reached.length === group.length ? share(reached.filter((player) => player.days.some((day) => day >= n)).length, reached.length) : LATER;
    }
    cohorts.push({ week, players: group.length, back });
  }
  const firsts = FIRSTS.map((system) => {
    if (system.measured === false) return { id: system.id, plan: system.plan, measured: false, met: null, median: null };
    const days = players.map((player) => player.firsts[system.id]).filter((n) => Number.isInteger(n));
    return { id: system.id, plan: system.plan, measured: true, met: days.length >= MIN_GROUP ? days.length : null, median: days.length >= MIN_GROUP ? median(days) : null };
  });
  const gone = players.filter((player) => now - (dayIndex(player.start) + (player.days.at(-1) ?? 0)) >= GONE_AFTER);
  const stopCounts = new Map();
  for (const player of gone) {
    const last = Object.entries(player.firsts).sort(([a, x], [b, y]) => y - x || FIRSTS.findIndex((s) => s.id === b) - FIRSTS.findIndex((s) => s.id === a))[0]?.[0];
    if (last) stopCounts.set(last, (stopCounts.get(last) || 0) + 1);
  }
  const stops = [...stopCounts.entries()].filter(([, n]) => n >= MIN_GROUP).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  // The invitation: everyone it reached, whether or not they began.
  const offered = saves.filter((save) => isCurrentMinistry(save?.ministry) && DAY.test(save.ministry.invited));
  const invitation = {
    offered: offered.length >= MIN_GROUP ? offered.length : null,
    began: share(offered.filter((save) => startOf(save.ministry)).length, offered.length),
    off: share(offered.filter((save) => save.ministry.optIn === "off").length, offered.length),
  };
  return { cohorts, firsts, stops, invitation, players: players.length, hidden };
}
