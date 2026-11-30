// The walker (docs/design/m7-compendium.md 8, B; a test helper, PURE): plays a quest through the engine as a player
// would, turning each step into the fact that satisfies it (a talk, a visit, a drive, the scene read, a choice) and
// never reporting a round of golf. `pick(step, entry)` chooses among a step's choices (the first, by default).
// Returns { quests, done, facts, golf } where `golf` counts any round.finished it had to report (always 0 if the
// quest needs no golf). A province's custom (milestone 3's step 3.8) is played as the chapter's own run, ending in the
// outcome `way(step)` picks ("beautifully" by default; "charmingly" for the other set of lines). A story drive
// (milestone 8) is played as the chapter's own drive, ending in the outcome `drive(step)` picks ("arrived" by default).

import { customOf } from "@/rpg/customs/index";
import { advance, align, choose, fill, isOpen, offerId, partLines, seeScene, startQuest, stepWhen } from "@/rpg/quests/engine";

const FILLER = { "town.talked": "person", "town.visited": "building", "car.arrived": "place", "pastime.finished": "pastime" };

// A fact that meets a condition: its kind and every field the condition names, with "{slots}" filled.
export function factFor(cond, cast = {}) {
  if (!cond) return null;
  const c = Array.isArray(cond.any) ? cond.any.find((x) => x.fact !== "round.finished") || cond.any[0] : cond;
  const data = {};
  for (const [field, want] of Object.entries(c)) {
    if (field === "fact") continue;
    const value = Array.isArray(want) ? want[0] : want;
    data[field] = typeof value === "string" ? fill(value, cast) : value;
  }
  if (FILLER[c.fact] && data[FILLER[c.fact]] === undefined) data[FILLER[c.fact]] = "x";
  return { kind: c.fact, data };
}

// An outcome of a province's custom that went this way.
function outcomeOf(province, way) {
  const outcomes = Object.entries(customOf(province)?.outcomes || {});
  return (outcomes.find(([, w]) => w === way) || outcomes[0] || [])[0];
}

export function walkQuest(quest, { quests = {}, day = "2026-12-01", pick = (step) => step.choices?.[0]?.id, way = () => "beautifully", drive = () => "arrived", ctx = {}, limit = 200 } = {}) {
  let q = quests[quest.id] ? quests : startQuest(quests, quest, day);
  const defs = (id) => (id === quest.id ? quest : null);
  const facts = [];
  let golf = 0;
  for (let i = 0; i < limit; i += 1) {
    const entry = align(q[quest.id], quest);
    if (!isOpen(entry)) break;
    const step = quest.steps[entry.s];
    const cast = entry.cast || {};
    let moved;
    if (step.scene && step.choices) moved = choose(q, quest, pick(step, entry), { day });
    else if (step.scene) moved = seeScene(q, quest, { day });
    else if (step.choices) moved = choose(q, quest, pick(step, entry), { day });
    else {
      const conds = step.all ? step.all : [stepWhen(step)];
      let out = q;
      for (const [i, cond] of conds.entries()) {
        // A part with lines (milestone 8, `says`) is talked to once for each of its lines.
        const times = step.all ? Math.max(1, partLines(step, i).length) : 1;
        for (let k = 0; k < times; k += 1) {
          const fact = factFor(cond, cast);
          // Someone with a line for this step says it as they are talked to (the town reports the offer).
          if (step.to && fact.kind === "town.talked") fact.data.offer = offerId.step(quest.id, step.id);
          if (step.says?.[i] && fact.kind === "town.talked") fact.data.offer = offerId.part(quest.id, step.id, i);
          if (step.custom) Object.assign(fact.data, { chapter: true, outcome: outcomeOf(step.custom, way(step)) });
          if (step.drive) Object.assign(fact.data, { chapter: quest.id, outcome: drive(step) });
          if (fact.kind === "round.finished") golf += 1;
          facts.push(fact);
          out = advance(out, defs, fact, { day, ...ctx }).quests;
        }
      }
      moved = { quests: out };
    }
    if (moved.quests === q) break;
    q = moved.quests;
  }
  return { quests: q, done: Boolean(q[quest.id]?.done), facts, golf };
}
