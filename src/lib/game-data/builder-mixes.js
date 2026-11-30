// The builder's starter mixes (owner, 2026-11-26): a handful of obstacles dealt onto the quick lane in the spirit of
// the game's own holes. Each is one of the generator's leans (`MIX_FLAVOURS` in src/game/generator.js), the twelve
// layouts' bags folded into five that play differently: a preset brings the bag, never the layout's shape, so it is
// named for what is in it, not for a layout it cannot bring.
//
// Dealing a mix only fills a draft (the builder's own work, made at the builder's say-so); nothing here decides a
// hole anyone else plays, so it may deal from Math.random.
import { MIX_FLAVOURS } from "@/game/generator";

// The generator's shared bag (its MIX_BASE), which each lean adds to.
const BASE = { gnome: 2, flamingo: 2, molasses: 2, bumper: 2, boost: 1, ramp: 1, windmill: 1 };

export const BUILDER_MIXES = [
  { id: "garden", lean: "promenade" },
  { id: "fast", lean: "leap" },
  { id: "bumpers", lean: "divide" },
  { id: "slow", lean: "chicane" },
  { id: "mills", lean: "gate" },
];

export const mixWeights = (id) => {
  const mix = BUILDER_MIXES.find((m) => m.id === id);
  return { ...BASE, ...(mix ? MIX_FLAVOURS[mix.lean] || {} : {}) };
};

// `count` obstacle types drawn from a mix's bag, by weight, at most two of a kind, each draw making its kind rarer,
// as the generator deals (dealMix).
export function dealTypes(id, count, random = Math.random) {
  const weights = mixWeights(id);
  const have = {};
  const out = [];
  for (let i = 0; i < count; i++) {
    const open = Object.keys(weights).filter((type) => weights[type] > 0 && (have[type] || 0) < 2);
    if (!open.length) break;
    let total = 0;
    for (const type of open) total += weights[type];
    let roll = random() * total;
    let pick = open[open.length - 1];
    for (const type of open) {
      roll -= weights[type];
      if (roll < 0) {
        pick = type;
        break;
      }
    }
    out.push(pick);
    have[pick] = (have[pick] || 0) + 1;
    weights[pick] = Math.max(0, weights[pick] - 1);
  }
  return out;
}

// The first few types of a mix as its card shows them: the most likely, in order.
export function mixPreview(id, count = 5) {
  const weights = mixWeights(id);
  const out = [];
  const have = {};
  for (let i = 0; i < count; i++) {
    const open = Object.keys(weights).filter((type) => weights[type] > 0 && (have[type] || 0) < 2);
    if (!open.length) break;
    const pick = open.reduce((best, type) => (weights[type] > weights[best] ? type : best), open[0]);
    out.push(pick);
    have[pick] = (have[pick] || 0) + 1;
    weights[pick] -= 1;
  }
  return out;
}
