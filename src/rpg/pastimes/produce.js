// The Produce Show (docs/design/produce-show.md, phase 3; the owner's mockups and rulings, 2026-11-24). PURE: no React,
// no three.js, no storage.
//
// On the middle weekend of each month (src/lib/clock.js produceWeekend) Puttington's schoolhouse holds a produce show:
// trestle tables in the school hall, three townsfolk judging by their temperaments, as at the car show
// (src/rpg/pastimes/show.js, whose machinery this follows). Three classes, one vegetable from the player's garden in
// each, judged on its own: Heaviest, Most Peculiar, Best Dressed. A class's rosette is Highly Commended, Second Prize or
// First Prize; a vegetable all three judges call Excellent is Best in Show, and its plant is painted in a band by the
// month's First Prizes (one, silver; two, gold; all three, holo). Entering does not pick a vegetable: it goes home to
// its bed.
//
// Kept in the Ministry record as `produce` (src/lib/ministry-record.js): { "<month>": { heaviest, peculiar, dressed:
// { best (0 to 2), at }, best?: { spot, sown, band, at } } }. Pay is day claims under the show's Saturday, one per
// rosette a class (each the step up) and one for Best in Show, so a better rosette pays only the difference. A class's
// First Prize wins a tonic once a month (PRIZE_TONICS; src/rpg/tonics.js counts them).

import { createSeededRng } from "@/game/rng";
import { cropOf, cropParts } from "@/game/crop-dress";
import { PLANTS, growthOf } from "@/game/home-layout";
import { TONICS } from "@/game/tonic-list";
import { dayIndex, produceWeekend } from "@/lib/clock";
import { pickPeople } from "@/lib/places";
import { townPeople } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";
import { PRODUCE_BEST_PAY, PRODUCE_CLASSES, PRODUCE_PAY } from "@/economy/sources";

export const CLASSES = PRODUCE_CLASSES;
// Rosettes in a class: 0 Highly Commended, 1 Second Prize, 2 First Prize. Best in Show is apart.
export const CLASS_ROSETTES = Object.freeze(["hc", "second", "first"]);
// A class's First Prize wins a tonic, once a month (owner, 2026-11-24).
export const PRIZE_TONICS = Object.freeze({ heaviest: "giant", peculiar: "ghost", dressed: "face" });
// The bands Best in Show paints, by the month's First Prizes.
export const BANDS_BY_FIRSTS = Object.freeze([null, "silver", "gold", "holo"]);
const NUMBERS = Array.from({ length: 38 }, (_, i) => i + 11).filter((n) => n !== 13);

// --- When ---

export function produceOn(day) {
  const show = produceWeekend(String(day).slice(0, 7));
  return show && (day === show.sat || day === show.sun) ? show : null;
}

// The show this month's notice is about, from the Monday before.
export function produceNoticeOn(day) {
  const show = produceWeekend(String(day).slice(0, 7));
  if (!show) return null;
  const at = dayIndex(day);
  return at >= dayIndex(show.sat) - 5 && at <= dayIndex(show.sun) ? show : null;
}

// --- Who ---

const townFolk = () => townPeople().filter((p) => p.kind === "keeper" || p.kind === "walker").map((p) => ({ key: p.key, kind: p.kind }));

// The month's three judges: townsfolk of three different temperaments where the town allows, the same for everyone,
// dealt apart from the car show's.
export function produceJudgesOf(month) {
  return pickPeople(`rpg|produce|${month}`, { from: townFolk(), distinct: true, count: 3 }).map((person) => ({ person, temperament: temperamentOf(person) }));
}

export function produceNumber(month, device = "") {
  const rng = createSeededRng(`rpg|produce|${month}|number|${device}`);
  return NUMBERS[Math.floor(rng() * NUMBERS.length) % NUMBERS.length];
}

// --- What a vegetable is, for the judges ---

// A vegetable plant's weight on a day: each vegetable on it, by its plant's weight ripe and how much bigger it has
// grown, in kilos (a carrot a hundred grams or so, a marrow near a kilo, a Giant marrow several).
const RIPE_KG = Object.freeze({ marrow: 0.9, chilli: 0.02, eggplant: 0.35, broccoli: 0.5, carrot: 0.12 });
const RIPE_SIZE = Object.freeze({ marrow: 1.6, chilli: 1.5, eggplant: 1.35, broccoli: 2.0, carrot: 2.5 });
const LOUD = new Set(["glitter", "glow", "dragon"]);
const QUIET = new Set(["ghost", "frosted", "velvet"]);
const MOVES = new Set(["float", "cloud", "dragon"]);
const STRANGE = new Set(["curl", "egg", "cloud", "topsy", "dragon", "float", "ghost", "giant"]);
const FACE = new Set(["face", "moustache"]);

// The vegetable as judged: { plant, treat, kilos, size (how many times its ripe size), plain, signature, strange,
// moves, quiet, loud, face, moustache, finish, tonics }. `entry`: a garden spot ({ plant, day, treat }).
export function vegOf(entry, today) {
  const plant = entry?.plant;
  if (!PLANTS[plant]?.crop) return null;
  const crop = cropOf(entry, today, "");
  const { parts } = cropParts(crop);
  const ref = RIPE_SIZE[plant] || 1;
  const kilos = parts.reduce((n, p) => n + (RIPE_KG[plant] || 0.1) * Math.pow(p.s / ref, 3), 0);
  const size = parts.length ? Math.max(...parts.map((p) => p.s)) / ref : 0;
  const treat = (crop?.ripe ? crop.treat : []) || [];
  const has = (set) => treat.some((id) => set.has(id));
  return {
    plant,
    treat: [...treat],
    kilos: Math.round(kilos * 100) / 100,
    size: Math.round(size * 100) / 100,
    plain: treat.length === 0,
    signature: treat.some((id) => TONICS[id]?.only === plant),
    strange: has(STRANGE),
    moves: has(MOVES),
    quiet: has(QUIET),
    loud: has(LOUD),
    face: treat.includes("face"),
    moustache: treat.includes("moustache"),
    finish: treat.some((id) => TONICS[id]?.finish),
    tonics: treat.length,
    // A companion's accessory lent to it (phase 4b): counts as dressed, in Best Dressed.
    dress: typeof entry.dress?.id === "string" && entry.dress.id ? entry.dress.id.split(":")[0] : null,
    onlyDressed: (treat.length > 0 || Boolean(entry.dress?.id)) && treat.every((id) => FACE.has(id)),
  };
}

// The basket's vegetables that can be entered (phase 5): one of each vegetable picked and kept, plain and as it was the
// day it ripened. [{ spot: "basket:<plant>", entry, veg, basket: true }], heaviest first.
export function basketEntrants(garden, today) {
  const out = [];
  for (const [plant, n] of Object.entries(garden?.basket || {})) {
    if (!(n > 0) || !PLANTS[plant]?.crop) continue;
    const entry = { plant, day: dayBefore(today, PLANTS[plant].days) };
    const veg = vegOf(entry, today);
    if (veg) out.push({ spot: `basket:${plant}`, entry, veg, basket: true });
  }
  return out.sort((a, b) => b.veg.kilos - a.veg.kilos || (a.spot < b.spot ? -1 : 1));
}
const dayBefore = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);

// A garden sowing's rosettes on the record, best first: [{ month, cls, best }] (its tag shows the first).
export function rosettesOf(produce, spot, sown) {
  const out = [];
  for (const [month, entry] of Object.entries(produce || {}))
    for (const cls of CLASSES) {
      const c = entry?.[cls];
      if (c && c.spot === spot && c.sown === sown) out.push({ month, cls, best: c.best });
    }
  return out.sort((a, b) => b.best - a.best || (a.month < b.month ? 1 : -1));
}

// The garden's vegetables that can be entered on a day: every ripe vegetable plant still standing, by its spot.
// [{ spot ("bed-1:0"), entry, veg }], heaviest first.
export function entrantsOf(garden, today) {
  const out = [];
  for (const [spot, entry] of Object.entries(garden?.spots || {})) {
    if (!entry || entry.picked || !PLANTS[entry.plant]?.crop || !growthOf(entry, today).ripe) continue;
    const veg = vegOf(entry, today);
    if (veg) out.push({ spot, entry, veg });
  }
  return out.sort((a, b) => b.veg.kilos - a.veg.kilos || (a.spot < b.spot ? -1 : 1));
}

// --- The judging ---

// What a judge looks for in a class, by temperament: two lines, each { look (a string key), ok, found: { key, n? } }.
// The mark is how many are met (0 Commended, 1 Very Good, 2 Excellent).
const T = ["proper", "mischief", "sunny", "shy", "prickly"];
const weightLine = (v, want) => ({ look: want === "giant" ? "produceLook_giant" : "produceLook_weight", ok: want === "giant" ? v.size >= 2 : v.size >= 1.35, found: { key: "produceFound_kilos", n: v.kilos } });
const tonicsFound = (v) => (v.tonics || v.dress ? { key: "produceFound_tonics", treat: v.treat, ...(v.dress ? { dress: v.dress } : {}) } : { key: "produceFound_plain" });
export function produceSheetOf(temperament, cls, v) {
  const t = T.includes(temperament) ? temperament : "proper";
  if (!v) return [];
  const line = (look, ok, found = tonicsFound(v)) => ({ look, ok: Boolean(ok), found });
  if (cls === "heaviest") {
    if (t === "proper") return [weightLine(v, "big"), line("produceLook_plain", v.plain || (v.tonics === 1 && v.treat[0] === "glazed"))];
    if (t === "mischief") return [weightLine(v, "giant"), line("produceLook_surprise", v.tonics > 0)];
    if (t === "sunny") return [weightLine(v, "big"), line("produceLook_cheerful", v.face || v.loud)];
    if (t === "shy") return [weightLine(v, "big"), line("produceLook_notShowy", !v.loud && !v.face && !v.moves)];
    return [weightLine(v, "giant"), line("produceLook_oneThing", v.tonics <= 1)];
  }
  if (cls === "peculiar") {
    if (t === "proper") return [line("produceLook_strange", v.strange), line("produceLook_stillAVegetable", !v.treat.includes("ghost"))];
    if (t === "mischief") return [line("produceLook_strange", v.strange), line("produceLook_moves", v.moves)];
    if (t === "sunny") return [line("produceLook_strange", v.strange), line("produceLook_smile", v.face)];
    if (t === "shy") return [line("produceLook_strange", v.strange), line("produceLook_quiet", v.quiet)];
    return [line("produceLook_ownTrick", v.signature), line("produceLook_oneTrick", v.tonics === 1)];
  }
  if (t === "proper") return [line("produceLook_moustache", v.moustache), line("produceLook_neat", !v.loud && !v.moves)];
  if (t === "mischief") return [line("produceLook_face", v.face), line("produceLook_loud", v.loud || v.moves)];
  if (t === "sunny") return [line("produceLook_face", v.face), line("produceLook_sparkle", v.moustache || v.dress || v.treat.includes("glitter"))];
  if (t === "shy") return [line("produceLook_kindFace", v.face), line("produceLook_quiet", v.quiet || !v.moustache)];
  return [line("produceLook_dressed", v.face || v.moustache || v.dress), line("produceLook_nothingElse", v.onlyDressed)];
}

export function produceMarkOf(temperament, cls, v) {
  return produceSheetOf(temperament, cls, v).filter((l) => l.ok).length;
}

// A class's rosette for its sum of marks (0 to 6): 0-1 Highly Commended, 2-3 Second, 4-6 First.
export const classRosette = (sum) => (sum >= 4 ? 2 : sum >= 2 ? 1 : 0);

// A class judged: { cls, marks: [{ person, temperament, mark }], sum, rosette, best (all three Excellent) }.
export function judgeClass(judges, cls, v) {
  const marks = (judges || []).map((j) => ({ person: j.person, temperament: j.temperament, mark: produceMarkOf(j.temperament, cls, v) }));
  const sum = marks.reduce((n, m) => n + m.mark, 0);
  return { cls, marks, sum, rosette: classRosette(sum), best: marks.length === 3 && sum === 6 };
}

// The whole show judged: { classes: { <cls>: judgeClass(...) | null }, firsts, best: <cls> | null, band }. `entries`:
// { <cls>: veg | null }. Best in Show is the first class (in CLASSES order) called Excellent by all three.
export function judgeShow(judges, entries) {
  const classes = {};
  for (const cls of CLASSES) classes[cls] = entries?.[cls] ? judgeClass(judges, cls, entries[cls]) : null;
  const firsts = CLASSES.filter((cls) => classes[cls]?.rosette === 2).length;
  const best = CLASSES.find((cls) => classes[cls]?.best) || null;
  return { classes, firsts, best, band: best ? BANDS_BY_FIRSTS[Math.max(1, firsts)] : null };
}

// --- The pay and the record ---

// The day claims for a show judged ([[source, day, coins]], for withDayClaims): one per rosette a class up to it, and
// Best in Show's. Those already claimed are skipped by the save.
export function produceClaimsFor(show, judged) {
  const out = [];
  for (const cls of CLASSES) {
    const r = judged?.classes?.[cls]?.rosette;
    if (!Number.isInteger(r)) continue;
    for (let i = 0; i <= r; i += 1) out.push([`produce_${cls}_${i}`, show.sat, PRODUCE_PAY[i] - (i ? PRODUCE_PAY[i - 1] : 0)]);
  }
  if (judged?.best) out.push(["produce_best", show.sat, PRODUCE_BEST_PAY]);
  return out;
}

const BAND_RANK = { silver: 1, gold: 2, holo: 3 };
// The record with a show judged joined in: each class's better rosette (and the day first won), and Best in Show's
// plant (its spot and the day it was sown) with the better band. `entries`: { <cls>: { spot, sown } }.
export function withProduce(state, { show, day, judged, entries }) {
  const had = state?.produce?.[show.month] || {};
  const next = { ...had };
  let changed = false;
  for (const cls of CLASSES) {
    const r = judged?.classes?.[cls]?.rosette;
    if (!Number.isInteger(r)) continue;
    if (!had[cls] || had[cls].best < r) {
      const from = entries?.[cls];
      next[cls] = { best: r, at: day, ...(from?.spot ? { spot: from.spot, sown: from.sown } : {}) };
      changed = true;
    }
  }
  const won = judged?.best ? entries?.[judged.best] : null;
  if (won?.spot && judged.band && (!had.best || BAND_RANK[judged.band] > BAND_RANK[had.best.band])) {
    next.best = { spot: won.spot, sown: won.sown, band: judged.band, at: day };
    changed = true;
  }
  return changed ? { ...state, produce: { ...(state?.produce || {}), [show.month]: next } } : state;
}

// The month's results on the record, or null.
export function produceOf(state, month) {
  const entry = state?.produce?.[month];
  return entry && typeof entry === "object" ? entry : null;
}

// The tonics won at the show (a class's First Prize, once a month): { id: n }.
export function prizeTonics(produce) {
  const out = {};
  for (const month of Object.values(produce || {})) {
    for (const cls of CLASSES) {
      if (month?.[cls]?.best === 2) {
        const id = PRIZE_TONICS[cls];
        out[id] = (out[id] || 0) + 1;
      }
    }
  }
  return out;
}

// The band a garden spot's plant wears for a Best in Show, or null: the best band of any month it won, for that sowing.
export function produceBand(produce, spot, sown) {
  let band = null;
  for (const month of Object.values(produce || {})) {
    const b = month?.best;
    if (b && b.spot === spot && b.sown === sown && (!band || BAND_RANK[b.band] > BAND_RANK[band])) band = b.band;
  }
  return band;
}

// --- The rivals ---

// A rival's vegetables, the same for everyone that month: for each class a vegetable of their own, grown on and tended
// as the rival likes, judged by the same three. { person, entries: { <cls>: veg }, spots: { <cls>: a garden spot, to
// draw it }, result: judgeShow(...) }.
const RIVAL_PLANTS = Object.freeze(["marrow", "broccoli", "eggplant", "chilli", "carrot"]);
const RIVAL_TONICS = Object.freeze(["face", "moustache", "float", "glitter", "glazed", "giant", "ghost"]);
export function produceRivalEntry(person, show, judges) {
  const rng = createSeededRng(`rpg|produce|${show.month}|rival|${person}`);
  const pick = (list) => list[Math.floor(rng() * list.length) % list.length];
  const entries = {};
  const spots = {};
  for (const cls of CLASSES) {
    const plant = pick(RIVAL_PLANTS);
    const treat = [];
    if (cls === "dressed" || rng() < 0.5) treat.push(cls === "dressed" ? "face" : pick(RIVAL_TONICS));
    if (rng() < 0.4) {
      const more = cls === "dressed" ? "moustache" : pick(RIVAL_TONICS);
      if (!treat.includes(more)) treat.push(more);
    }
    const days = PLANTS[plant].days + Math.floor(rng() * 8);
    const sown = new Date(Date.parse(`${show.sat}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
    spots[cls] = { plant, day: sown, treat };
    entries[cls] = vegOf(spots[cls], show.sat);
  }
  return { person, entries, spots, result: judgeShow(judges, entries) };
}

// A match with a rival from a show judged: by the three classes' rosettes added up ("won", "halved" or "lost").
export function produceRivalResult(mine, theirs) {
  const sum = (judged) => CLASSES.reduce((n, cls) => n + (judged?.classes?.[cls]?.rosette ?? -1), 0) + (judged?.best ? 1 : 0);
  const a = sum(mine);
  const b = sum(theirs);
  return a === b ? "halved" : a > b ? "won" : "lost";
}

// --- What the screens say ---

export function produceTasteKey(temperament) {
  return `produceTaste_${T.includes(temperament) ? temperament : "proper"}`;
}
export function produceRemarkKey(temperament, mark) {
  return `produceSays_${T.includes(temperament) ? temperament : "proper"}_${Math.max(0, Math.min(2, mark))}`;
}
// What would win a judge round next time in a class, as a string key.
export function produceTipKey(temperament, cls) {
  return `produceTip_${T.includes(temperament) ? temperament : "proper"}_${CLASSES.includes(cls) ? cls : "heaviest"}`;
}
