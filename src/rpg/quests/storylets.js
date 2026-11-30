import { createSeededRng, hashString } from "@/game/rng";
import { fill } from "@/rpg/quests/engine";

// Storylets (docs/rpg-design.md 9.3): small reusable scenes with slots, cast from the world by seed. A storylet is a
// quest (src/rpg/quests/engine.js) with `slots` declaring what each needs:
//
//   slots: {
//     person: { from: "people", kinds: ["walker"] },
//     friend: { from: "people", kinds: ["keeper"], not: ["person"] },
//     building: { from: "buildings", not: [] },
//     thing: { from: "things" },
//   }
//
// Slots are cast in the order written; `not` names earlier slots whose value this one may not repeat. Casting is
// worked out, never stored, except as a begun quest's own cast: the same storylet, world and seed always cast the
// same people, on every device.

// The world a storylet is cast from: { people: [{ key, kind }], buildings: [id], things: [string key] }.
export function castStorylet(storylet, world, seed) {
  const rng = createSeededRng(`rpg|storylet|${storylet.id}|${seed}`);
  const cast = {};
  for (const [name, need] of Object.entries(storylet.slots || {})) {
    const taken = new Set((need.not || []).map((other) => cast[other]));
    let pool = [];
    if (need.from === "people") pool = (world.people || []).filter((person) => !need.kinds || need.kinds.includes(person.kind)).map((person) => person.key);
    else if (need.from === "buildings") pool = [...(world.buildings || [])];
    else if (need.from === "things") pool = [...(world.things || [])];
    if (need.only) pool = pool.filter((value) => need.only.includes(value));
    pool = pool.filter((value) => !taken.has(value));
    if (!pool.length) return null;
    cast[name] = pool[Math.floor(rng() * pool.length)];
  }
  return { ...storylet, id: `${storylet.id}@${seed}`, base: storylet.id, cast };
}

// A storylet by the id of a quest cast from it ("word-for-someone@2026-11-10").
export const baseOf = (id) => String(id).split("@")[0];

// Today's errands: the same few for everyone on the same UTC day, each from a different storylet and given by a
// different person. A storylet that cannot be cast in this world is passed over.
export function errandsOn(day, storylets, world, count = 3) {
  // Each storylet's place in the day's order comes from the day and its own id alone, so adding a storylet never
  // reshuffles the others: a day's errands change only where the new one comes first.
  const pool = storylets.filter((storylet) => storylet.kind === "errand");
  const order = pool.map((storylet) => ({ storylet, at: hashString(`rpg|errands|${day}|${storylet.id}`) })).sort((a, b) => a.at - b.at || (a.storylet.id < b.storylet.id ? -1 : 1));
  const out = [];
  const givers = new Set();
  for (const { storylet } of order) {
    if (out.length >= count) break;
    // Cast again, with the next seed, while the giver is already giving one today.
    for (let tries = 0; tries < 4; tries++) {
      const quest = castStorylet(storylet, world, tries ? `${day}#${tries + 1}` : day);
      const giver = quest && fill(storylet.giver, quest.cast);
      if (!quest || givers.has(giver)) continue;
      givers.add(giver);
      out.push(quest);
      break;
    }
  }
  return out;
}
