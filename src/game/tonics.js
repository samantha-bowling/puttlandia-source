// Tending a vegetable plant with a tonic, and the Gardener's Almanac (docs/design/produce-show.md, phase 2). PURE: a
// garden in, the next garden out, as src/game/home-layout.js's sow and pick.
//
// A vegetable plant (one that carries its vegetables, PLANTS[...].crop) takes one tonic while it is young and one more
// once it is leafy: two at most, never two of the same, none once it is ripe or still a sprout. What a tonic does shows
// when the plant ripens (src/game/crop-dress.js). A tonic used is gone: the garden counts them (`treated`), or the
// spots tended with it, whichever is more, so two devices tending offline both count once joined.
//
// The Almanac logs each vegetable as it ripens, plain or by its tonics, with the day it was first grown and how many
// times: `garden.almanac`, keyed "<plant>|<tonic>+<tonic>" (sorted). A spot is logged once (`logged`).

import { BED_SPOTS, PLANTS, bedSpots, growthOf } from "@/game/home-layout";
import { seasonOfMonth } from "@/economy/home-garden";
import { HYBRIDS, HYBRID_IDS, MOST_TONICS, TONICS, TONIC_IDS, isTonic } from "@/game/tonic-list";

// The plants a tonic suits: a vegetable plant's, and only its own for a signature tonic.
export const VEG_PLANTS = Object.freeze(Object.keys(PLANTS).filter((id) => PLANTS[id].crop));
export function tonicSuits(id, plant) {
  const tonic = TONICS[id];
  return Boolean(tonic && PLANTS[plant]?.crop && (!tonic.only || tonic.only === plant));
}

// How many tonics a growing plant may have by its stage today: 0 as a sprout or once ripe, 1 while young, 2 from leafy.
export function tonicRoom(entry, today) {
  const plant = PLANTS[entry?.plant];
  if (!plant?.crop || entry.picked) return 0;
  const { growth, ripe } = growthOf(entry, today);
  if (ripe) return 0;
  const stage = Math.floor(growth * (plant.stages.length - 1));
  return Math.max(0, Math.min(MOST_TONICS, stage));
}

// Why a tonic cannot go on a spot's plant today, or null: "plant" (not a vegetable it suits), "stage" (no room yet, or
// ripe), "twice" (already had it), "season" (not its season), "none" (none left).
export function tendProblem(entry, id, today, left = {}) {
  if (!isTonic(id) || !entry || !tonicSuits(id, entry.plant)) return "plant";
  const had = entry.treat || [];
  if (had.includes(id)) return "twice";
  if (had.length >= tonicRoom(entry, today)) return "stage";
  const season = TONICS[id].season;
  if (season && seasonOfMonth(today.slice(0, 7)) !== season) return "season";
  if ((left[id] || 0) <= 0) return "none";
  return null;
}

// Tonics used of an id: the garden's count, or the spots tended with it, whichever is more.
export function tonicUsed(garden, id) {
  let spots = 0;
  for (const entry of Object.values(garden?.spots || {})) if (entry?.treat?.includes(id)) spots += 1;
  return Math.max(garden?.treated?.[id] || 0, spots);
}

// Tonics left, by id: those held (src/rpg/tonics.js) less those used.
export function tonicsLeft(garden, held = {}) {
  const out = {};
  for (const id of TONIC_IDS) out[id] = Math.max(0, (held[id] || 0) - tonicUsed(garden, id));
  return out;
}

// Tend the plant in a bed's spot with a tonic. Returns the next garden, or the same one when it cannot be done.
export function tend(garden, bedId, n, id, today, held = {}) {
  if (n < 0 || n >= BED_SPOTS) return garden;
  const entry = bedSpots(garden, bedId)[n];
  if (!entry || tendProblem(entry, id, today, tonicsLeft(garden, held))) return garden;
  const key = `${bedId}:${n}`;
  const spot = garden.spots[key];
  return {
    ...garden,
    spots: { ...garden.spots, [key]: { ...spot, treat: [...(spot.treat || []), id] } },
    treated: { ...(garden.treated || {}), [id]: tonicUsed(garden, id) + 1 },
  };
}

// --- The Almanac ---

// A vegetable as the Almanac keys it: its plant and its tonics, sorted.
export const almanacKey = (plant, treat = []) => `${plant}|${[...treat].filter(isTonic).sort().join("+")}`;

// Log every vegetable plant ripe today that is not in the Almanac yet. Returns the next garden, or the same one.
export function logRipened(garden, today) {
  let next = garden;
  for (const [key, entry] of Object.entries(garden?.spots || {})) {
    if (!entry || entry.logged || !PLANTS[entry.plant]?.crop || !growthOf(entry, entry.picked || today).ripe) continue;
    const id = almanacKey(entry.plant, entry.treat);
    const was = next.almanac?.[id];
    const ripeOn = ripeDay(entry);
    next = {
      ...next,
      spots: { ...next.spots, [key]: { ...entry, logged: true } },
      almanac: { ...(next.almanac || {}), [id]: was ? { first: was.first < ripeOn ? was.first : ripeOn, n: was.n + 1 } : { first: ripeOn, n: 1 } },
    };
  }
  return next;
}
function ripeDay(entry) {
  const at = Date.parse(`${entry.day}T00:00:00Z`) + PLANTS[entry.plant].days * 86400000;
  return new Date(at).toISOString().slice(0, 10);
}

// An Almanac page: a vegetable plant's variants, in order (plain, its signature, then the rest), each with what grew
// it and whether it has been grown: [{ key, treat: [ids], grown: { first, n } | null }]. Hybrids (two tonics) only
// once grown, and counted apart (`secret`: how many two-tonic vegetables of this plant have been grown).
export function almanacPage(garden, plant) {
  if (!PLANTS[plant]?.crop) return { variants: [], named: [], hybrids: [] };
  const book = garden?.almanac || {};
  const singles = TONIC_IDS.filter((id) => tonicSuits(id, plant)).sort((a, b) => (TONICS[b].only ? 1 : 0) - (TONICS[a].only ? 1 : 0));
  const variants = [[], ...singles.map((id) => [id])].map((treat) => {
    const key = almanacKey(plant, treat);
    return { key, treat, grown: book[key] || null };
  });
  // The named hybrids it can grow (phase 4b), grown or not: a silhouette and a riddle until it is.
  const named = HYBRID_IDS.filter((id) => (!HYBRIDS[id].only || HYBRIDS[id].only === plant) && HYBRIDS[id].pair.every((t) => tonicSuits(t, plant))).map((hybrid) => {
    const treat = [...HYBRIDS[hybrid].pair];
    const key = almanacKey(plant, treat);
    return { key, treat, hybrid, grown: book[key] || null };
  });
  const isNamed = new Set(named.map((v) => v.key));
  const hybrids = Object.keys(book)
    .filter((key) => key.startsWith(`${plant}|`) && key.includes("+") && !isNamed.has(key))
    .sort()
    .map((key) => ({ key, treat: key.split("|")[1].split("+"), grown: book[key] }));
  return { variants, named, hybrids };
}

// How much of the Almanac is filled: { grown, of } over every vegetable plant's plain and single-tonic variants and the
// named hybrids it can grow.
export function almanacTally(garden) {
  let grown = 0;
  let of = 0;
  for (const plant of VEG_PLANTS) {
    const page = almanacPage(garden, plant);
    for (const v of [...page.variants, ...page.named]) {
      of += 1;
      if (v.grown) grown += 1;
    }
  }
  return { grown, of };
}
