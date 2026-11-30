// The volume form (docs/design/m7-compendium.md 5.1, milestone 7 step 1): every volume is one data file in this
// form, checked here before it can ever open. PURE: no storage, no React, no strings.
//
// A volume:
//   { id, number, title,                      "volume-one", 1, a string key
//     question, answer, feeling,              string keys (the answer is never shown before the finale)
//     kind,                                   "launch" | "blossom" | "harvest"
//     opens,                                  { on: "YYYY-MM-DD" } (UTC), or null (Volume One: open from the release)
//     opensWhen,                              a volume rule (below)
//     cast: [{ key, role }],                  person keys, permanent
//     chapters: [{ quest, province, required, beat }],
//     clues: [{ id, quest, step?, reveals, points: [answer ids] }],
//     traceSlots: [{ id, reveals }],          optional lines a dealt chapter may carry while the volume runs
//     finale: { quest, opensWhen, hintWhen? }, its quest's own finish.mark is the volume's "finished" (R4)
//     tentpole: { quest, live: { rule, stamp, keepsake } } | null,   `rule` one liveDay knows (src/rpg/compendium/live.js)
//     afterwards: { title, view, letters, storylets, relations },
//     rewards: { coins: [claim ids], keepsakes: [ids], stamps: [ids], merit: n },
//     bureaucrat: { scheme, where, fails } | null,
//     landmark,                               one of Puttington's attractions; no two volumes share one
//     readThrough: { by, on } | null }        signed off before `opens.on`; a volume without it never opens
//
// A volume rule (opensWhen, finale.opensWhen, finale.hintWhen) is data:
//   null                         open
//   { volume: "<id>" }           that volume is finished (its finale's own mark is in the Ledger)
//   { quests: ["<id>", ...] }    every one of these quests is done
//   { accepted: true }           the player has said yes to the invitation
//   { chapters: n | "all" }      this many of this volume's required chapters are done
//   { clues: n }                 this many of this volume's clues are found
//   { all: [rules] }             every one holds

import { secondSaturday } from "@/lib/clock";
import { isLiveRule } from "@/rpg/compendium/live";

export const VOLUME_KINDS = Object.freeze(["launch", "blossom", "harvest"]);
export const RULE_KEYS = Object.freeze(["volume", "quests", "accepted", "chapters", "clues", "all"]);

const ID = /^[a-z][a-z0-9-]{0,40}$/;
const KEY = /^[A-Za-z][A-Za-z0-9_-]{0,80}$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const text = (v) => (typeof v === "string" ? v : "");
const list = (v) => (Array.isArray(v) ? v : []);
const strings = (v) => list(v).filter((x) => typeof x === "string");

function cleanRule(rule) {
  if (rule === null || rule === undefined) return null;
  if (typeof rule !== "object" || Array.isArray(rule)) return null;
  const [key] = Object.keys(rule);
  if (!RULE_KEYS.includes(key) || Object.keys(rule).length !== 1) return { invalid: true };
  const v = rule[key];
  if (key === "volume") return { volume: text(v) };
  if (key === "quests") return { quests: strings(v) };
  if (key === "accepted") return { accepted: true };
  if (key === "chapters") return { chapters: v === "all" ? "all" : Math.max(0, Math.floor(Number(v) || 0)) };
  if (key === "clues") return { clues: Math.max(0, Math.floor(Number(v) || 0)) };
  return { all: list(v).map(cleanRule) };
}

function cleanDay(v) {
  return v && typeof v === "object" && DAY.test(text(v.on)) ? { on: v.on } : null;
}

// The volume in its canonical shape: every field present and of its type. A well-formed volume comes back equal to
// what went in (check A1); anything else is mended to the empty value of its field, which the checks then report.
export function cleanVolume(raw) {
  const v = raw && typeof raw === "object" ? raw : {};
  const finale = v.finale && typeof v.finale === "object" ? v.finale : {};
  const after = v.afterwards && typeof v.afterwards === "object" ? v.afterwards : {};
  const rewards = v.rewards && typeof v.rewards === "object" ? v.rewards : {};
  const tentpole = v.tentpole && typeof v.tentpole === "object" ? v.tentpole : null;
  const out = {
    id: text(v.id),
    number: Number.isInteger(v.number) ? v.number : 0,
    title: text(v.title),
    question: text(v.question),
    answer: text(v.answer),
    feeling: text(v.feeling),
    kind: VOLUME_KINDS.includes(v.kind) ? v.kind : "",
    opens: cleanDay(v.opens),
    opensWhen: cleanRule(v.opensWhen),
    cast: list(v.cast).map((c) => ({ key: text(c?.key), role: text(c?.role) })),
    chapters: list(v.chapters).map((c) => ({ quest: text(c?.quest), province: text(c?.province), required: c?.required !== false, beat: text(c?.beat) })),
    clues: list(v.clues).map((c) => {
      const clue = { id: text(c?.id), quest: text(c?.quest), reveals: text(c?.reveals), points: strings(c?.points) };
      if (typeof c?.step === "string") clue.step = c.step;
      return clue;
    }),
    traceSlots: list(v.traceSlots).map((t) => ({ id: text(t?.id), reveals: text(t?.reveals) })),
    finale: { quest: text(finale.quest), opensWhen: cleanRule(finale.opensWhen), hintWhen: cleanRule(finale.hintWhen) },
    tentpole: tentpole
      ? { quest: text(tentpole.quest), live: { rule: text(tentpole.live?.rule), stamp: text(tentpole.live?.stamp), keepsake: text(tentpole.live?.keepsake) } }
      : null,
    afterwards: {
      title: text(after.title),
      view: strings(after.view),
      letters: strings(after.letters),
      storylets: strings(after.storylets),
      relations: strings(after.relations),
    },
    rewards: { coins: strings(rewards.coins), keepsakes: strings(rewards.keepsakes), stamps: strings(rewards.stamps), merit: Math.max(0, Number(rewards.merit) || 0) },
    bureaucrat: v.bureaucrat && typeof v.bureaucrat === "object" ? { scheme: text(v.bureaucrat.scheme), where: text(v.bureaucrat.where), fails: text(v.bureaucrat.fails) } : null,
    landmark: text(v.landmark),
    readThrough: v.readThrough && typeof v.readThrough === "object" && DAY.test(text(v.readThrough.on)) ? { by: text(v.readThrough.by), on: v.readThrough.on } : null,
  };
  return out;
}

// The second Saturday of a month, as "YYYY-MM-DD" (UTC): the clock's own (src/lib/clock.js), named here as before.
export { secondSaturday };

// The day a volume of this kind may open in a year: Blossom the second Saturday of March, Harvest of September
// (docs/design/m7-compendium.md 5.5). A second Saturday always falls on the 8th to the 14th, so it never meets the
// 1st (a province's day), the 16th (the shop's) or the month's last weekend.
export function openingDay(kind, year) {
  if (kind === "blossom") return secondSaturday(year, 3);
  if (kind === "harvest") return secondSaturday(year, 9);
  return null;
}

function ruleProblems(rule, where, ctx, out, push) {
  if (!rule) return;
  if (rule.invalid) return push(where, "is not a volume rule");
  if ("all" in rule) return rule.all.forEach((r, i) => ruleProblems(r, `${where}.all[${i}]`, ctx, out, push));
  if ("volume" in rule) {
    const at = ctx.volumes.findIndex((x) => x.id === rule.volume);
    if (at < 0 || at >= ctx.index) push(where, `names the volume "${rule.volume}", which does not come earlier`);
  }
  if ("quests" in rule) for (const id of rule.quests) if (!ctx.quests[id]) push(where, `names the quest "${id}", which does not exist`);
}

// Deep equality, key order aside.
function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]));
}

function keysIn(volume) {
  const keys = [volume.title, volume.question, volume.answer, volume.feeling, volume.afterwards.title];
  for (const c of volume.clues) keys.push(c.reveals);
  for (const t of volume.traceSlots) keys.push(t.reveals);
  if (volume.bureaucrat) keys.push(volume.bureaucrat.scheme, volume.bureaucrat.fails);
  return keys.filter(Boolean);
}

// The checks of the form (docs/design/m7-compendium.md 8, A1 to A11), over one volume in its place in `volumes`.
// `ctx`: { volumes, quests: { id: quest }, hasKey(key), rewardKnown(id), landmarks: [ids] }.
// Returns [{ check, text }]: empty when the volume passes. The desk's volume card shows the same sentences.
export function volumeProblems(raw, ctx) {
  const out = [];
  const push = (check, sentence) => out.push({ check, text: sentence });
  const volumes = ctx.volumes || [];
  const index = volumes.findIndex((v) => v === raw || v.id === raw?.id);
  const volume = cleanVolume(raw);
  const quests = ctx.quests || {};
  const hasKey = ctx.hasKey || (() => true);
  const rewardKnown = ctx.rewardKnown || (() => true);
  const where = (check) => (field, sentence) => push(check, `${field} ${sentence}`);

  if (!same(volume, raw)) push("A1", "The volume is not in the form: a field is missing or of the wrong type.");
  if (!ID.test(volume.id)) push("A2", "Its id is not a plain lower-case id.");
  if (volumes.filter((v) => v.id === volume.id).length > 1) push("A2", `The id "${volume.id}" is used twice.`);
  if (index >= 0 && volume.number !== index + 1) push("A2", `Its number is ${volume.number}; its place says ${index + 1}.`);
  for (const key of keysIn(volume)) if (!KEY.test(key) || !hasKey(key)) push("A3", `The string "${key}" is not in the strings.`);
  const chapterIds = new Set(volume.chapters.map((c) => c.quest));
  for (const c of volume.chapters) {
    const q = quests[c.quest];
    if (!q) push("A4", `The chapter "${c.quest}" is not a quest.`);
    else if (q.kind !== "chapter") push("A4", `"${c.quest}" is a ${q.kind}, not a chapter.`);
    else if (!q.finish?.mark) push("A4", `The chapter "${c.quest}" has no finish mark, so it can never be counted.`);
  }
  if (!volume.chapters.length) push("A4", "It has no chapters.");
  const clueIds = new Set();
  for (const c of volume.clues) {
    if (clueIds.has(c.id)) push("A5", `The clue "${c.id}" is listed twice.`);
    clueIds.add(c.id);
    if (!chapterIds.has(c.quest)) push("A5", `The clue "${c.id}" is in "${c.quest}", which is not one of its chapters.`);
    else if (c.step && !(quests[c.quest]?.steps || []).some((s) => s.id === c.step)) push("A5", `The clue "${c.id}" names the step "${c.step}", which "${c.quest}" does not have.`);
  }
  const finale = quests[volume.finale.quest];
  if (!finale) push("A6", `The finale "${volume.finale.quest}" is not a quest.`);
  else {
    if (chapterIds.has(volume.finale.quest)) push("A6", "The finale is also one of its chapters.");
    if (!finale.finish?.mark) push("A6", "The finale has no finish mark, so the volume could never be finished.");
  }
  const landmarks = ctx.landmarks || [];
  if (!landmarks.includes(volume.landmark)) push("A7", `The landmark "${volume.landmark}" is not one of Puttington's.`);
  else if (volumes.some((v, i) => i !== index && v.landmark === volume.landmark)) push("A7", `The landmark "${volume.landmark}" is another volume's.`);
  if (!volume.kind) push("A8", "It has no kind (launch, blossom or harvest).");
  if (volume.opens) {
    const year = Number(volume.opens.on.slice(0, 4));
    if (volume.opens.on !== openingDay(volume.kind, year)) push("A8", `It opens on ${volume.opens.on}; a ${volume.kind || "volume"} opens on ${openingDay(volume.kind, year) || "a second Saturday of March or September"}.`);
    if (!volume.readThrough) push("A9", "It has an opening day but no read-through, so it will not open.");
    else if (volume.readThrough.on >= volume.opens.on) push("A9", "Its read-through is not before its opening day.");
  }
  const ctxRules = { volumes, index: index < 0 ? volumes.length : index, quests };
  ruleProblems(volume.opensWhen, "opensWhen", ctxRules, out, where("A10"));
  ruleProblems(volume.finale.opensWhen, "finale.opensWhen", ctxRules, out, where("A10"));
  ruleProblems(volume.finale.hintWhen, "finale.hintWhen", ctxRules, out, where("A10"));
  // A tentpole's live day is worked out from its rule (src/rpg/compendium/live.js), so the rule is one it knows.
  if (volume.tentpole && !isLiveRule(volume.tentpole.live.rule)) push("A10", `tentpole.live.rule "${volume.tentpole.live.rule}" is not a live day the game knows.`);
  const rewards = [...volume.rewards.coins, ...volume.rewards.keepsakes, ...volume.rewards.stamps];
  for (const id of rewards) if (!rewardKnown(id)) push("A11", `The reward "${id}" is not in the Catalogue or the quest rewards.`);
  // B5 lives here too, since it is a fact of the form: a trace is never needed.
  const traces = new Set(volume.traceSlots.map((t) => t.id));
  const named = JSON.stringify(volume.finale.opensWhen || {});
  for (const id of traces) if (named.includes(`"${id}"`)) push("B5", `The finale needs the trace "${id}"; traces are never needed.`);
  return out;
}
