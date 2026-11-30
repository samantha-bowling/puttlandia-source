// The volume engine (docs/design/m7-compendium.md 5.3, milestone 7 step 2): a volume's state, worked out from the
// quests' progress and the Ledger's story marks each time it is asked. Nothing here is stored: a player who opts in
// late, or joins two devices, gets the same state from the same progress. PURE.

import { hasStory } from "@/lib/ledger";
import { cleanVolume } from "@/rpg/compendium/form";

const isDone = (progress, id) => Boolean(progress?.[id]?.done);

// The quest that finishes a volume, and the mark that says so: the finale's own finish.mark (R4). Null when the
// finale's quest is not known.
export function finishMarkOf(volume, defs) {
  const finale = defs?.[volume?.finale?.quest];
  return finale?.finish?.mark || null;
}

// Whether a volume is finished for this player: its finale's mark is in the Ledger's story.
export function volumeDone(volume, { ledger, defs }) {
  const mark = finishMarkOf(volume, defs);
  return Boolean(mark && ledger && hasStory(ledger, mark));
}

// How many volumes are finished, for milestone 6's progressOf().volumes (the Fantasy companions' "or").
export function volumesDone(ledger, { volumes = [], defs = {} } = {}) {
  return volumes.filter((v) => volumeDone(v, { ledger, defs })).length;
}

function clueFound(clue, progress, defs) {
  const entry = progress?.[clue.quest];
  if (!entry) return false;
  if (entry.done) return true;
  if (!clue.step) return false;
  const steps = defs?.[clue.quest]?.steps || [];
  const at = steps.findIndex((s) => s.id === clue.step);
  if (at < 0) return false;
  const now = steps.findIndex((s) => s.id === entry.step);
  return now > at;
}

// A volume rule against the player's progress (the rules are in form.js).
export function ruleHolds(rule, ctx) {
  if (!rule) return true;
  if (rule.invalid) return false;
  if ("all" in rule) return rule.all.every((r) => ruleHolds(r, ctx));
  if ("volume" in rule) {
    const other = (ctx.volumes || []).find((v) => v.id === rule.volume);
    return Boolean(other) && volumeDone(other, ctx);
  }
  if ("quests" in rule) return rule.quests.every((id) => isDone(ctx.progress, id));
  if ("accepted" in rule) return ctx.accepted === true;
  if ("chapters" in rule) {
    const need = rule.chapters === "all" ? ctx.required : rule.chapters;
    return ctx.chaptersDone >= need;
  }
  if ("clues" in rule) return ctx.cluesFound >= rule.clues;
  return false;
}

// A volume's state:
//   { id, open, opensOn, chapters: [{ quest, done, at }], clues: [{ id, found }], finaleOpen, hinting, done, doneOn,
//     next }
// `ctx`: { progress (the quests' progress by id), ledger, defs (quest data by id), day ("YYYY-MM-DD"), accepted,
//          volumes }. `next` names the one thing the passport's slip and the Docket can say, never a list:
//   { kind: "opens", on } | { kind: "after", volume } | { kind: "chapters", left } | { kind: "finale" } | null
export function volumeState(raw, ctx = {}) {
  const volume = cleanVolume(raw);
  const progress = ctx.progress || {};
  const defs = ctx.defs || {};
  const day = ctx.day || "";
  const chapters = volume.chapters.map((c) => ({ quest: c.quest, required: c.required, done: isDone(progress, c.quest), at: progress[c.quest]?.done || "" }));
  const required = chapters.filter((c) => c.required);
  const chaptersDone = required.filter((c) => c.done).length;
  const clues = volume.clues.map((c) => ({ id: c.id, found: clueFound(c, progress, defs) }));
  const cluesFound = clues.filter((c) => c.found).length;
  const rules = { ...ctx, progress, defs, chaptersDone, cluesFound, required: required.length };
  const dated = !volume.opens || (Boolean(volume.readThrough) && day >= volume.opens.on);
  const ready = ruleHolds(volume.opensWhen, rules);
  const open = dated && ready;
  const finaleOpen = open && ruleHolds(volume.finale.opensWhen, rules);
  const hinting = open && !finaleOpen && Boolean(volume.finale.hintWhen) && ruleHolds(volume.finale.hintWhen, rules);
  const done = volumeDone(volume, { ledger: ctx.ledger, defs });
  const doneOn = done ? progress[volume.finale.quest]?.done || "" : "";
  let next = null;
  if (!done) {
    if (!dated) next = { kind: "opens", on: volume.opens?.on || "" };
    else if (!ready) {
      const after = volume.opensWhen && "volume" in volume.opensWhen ? volume.opensWhen.volume : null;
      next = after ? { kind: "after", volume: after } : null;
    } else if (!finaleOpen) next = { kind: "chapters", left: Math.max(0, required.length - chaptersDone) };
    else next = { kind: "finale" };
  }
  return { id: volume.id, open, opensOn: volume.opens?.on || null, chapters, clues, finaleOpen, hinting, done, doneOn, next };
}

// Whether the volume `id` is open for this player: volumeState's own `open` (dated, read through, and its opensWhen
// met), for a quest's `requires.volume` (milestone 8; the context's `volumeOpen`, src/rpg/quests/runtime.js). `ctx` as
// volumeState's, with `volumes` the list to find it in (VOLUMES); a volume not in the list is never open.
export function isVolumeOpen(id, ctx = {}) {
  const volume = (ctx.volumes || []).find((v) => v?.id === id);
  return Boolean(volume) && volumeState(volume, ctx).open;
}
