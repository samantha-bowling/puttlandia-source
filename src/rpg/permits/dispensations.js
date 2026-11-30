import { chargesUsed } from "@/lib/save";
import { DISPENSATIONS, carriedOf, isDispensation } from "@/rpg/permits/index";
import { isOpen } from "@/rpg/unlocks";

// Dispensations (docs/rpg-design.md 7.3, docs/design/m3a-ground.md 2, milestone 3 step 3.4): they change the card,
// never the ball's physics. PURE: which can be used now, the day's charges, and the entry each adds to the round's
// `waived` list (src/lib/round.js, `scoreCard`). The hole's key and its paperwork are src/rpg/ui/Dispensation.jsx.

// Each permit's entry on the card.
export const KIND = Object.freeze({ "mulligan-voucher": "mulligan", "water-wings": "wings", "gimme-ribbon": "gimme", "preferred-lie": "lie" });
export const GIMME_REACH = 0.9;
export const LIE_REACH = 1;

// Where they work: every hole that counts. Never the entry hole, the tester pack, a draft, or practice.
const OFF = new Set(["entry", "testpack", "draft"]);
export const worksOn = ({ mode, practice = false } = {}) => typeof mode === "string" && mode !== "" && !practice && !OFF.has(mode);

// A day's charges for each: one, two from Grade 10, three from Grade 20 (the Unlocks table).
export function allowance(progress = {}) {
  return 1 + (isOpen("charges:2", progress) ? 1 : 0) + (isOpen("charges:3", progress) ? 1 : 0);
}

// The day's charges left for one dispensation: the allowance less the uses on every device today (UTC).
export function chargesLeft(save, id, { progress = {}, today }) {
  if (!isDispensation(id)) return 0;
  return Math.max(0, allowance(progress) - chargesUsed(save, id, today));
}

// The carried dispensations, in the wallet's order, with each one's charges left today.
export function carriedDispensations(state, save, { progress = {}, today }) {
  return carriedOf(state, save, progress)
    .filter(isDispensation)
    .map((id) => ({ id, kind: KIND[id], left: chargesLeft(save, id, { progress, today }), of: allowance(progress) }));
}

// What the key offers now, from the carried ones with a charge left, for the ball as it lies:
//   table = { swung, atRest, canTakeBack, stroke, ball: { x, z }, cup: { x, z } }
// `stroke`: the stroke a Mulligan would strike, as the card numbers it (the round's `lastStroke`); `swung` when absent.
// Water Wings never: it acts by itself. Each offer is { id, kind, stroke? (Mulligan), m? (Gimme, metres to the cup) }.
export function offersNow(carried, table = {}) {
  if (!table.atRest || !(table.swung > 0)) return [];
  const out = [];
  for (const one of carried || []) {
    if (!one || !(one.left > 0)) continue;
    if (one.kind === "mulligan" && table.canTakeBack) out.push({ id: one.id, kind: "mulligan", stroke: table.stroke ?? table.swung });
    if (one.kind === "gimme" && table.ball && table.cup) {
      const m = Math.hypot(table.ball.x - table.cup.x, table.ball.z - table.cup.z);
      if (m <= GIMME_REACH) out.push({ id: one.id, kind: "gimme", m: Math.max(0.1, Math.round(m * 10) / 10) });
    }
    if (one.kind === "lie") out.push({ id: one.id, kind: "lie" });
  }
  return out;
}

// Water Wings: the first water penalty of the hole, while carried with a charge left.
export function wingsApply(carried, waived = []) {
  const wings = (carried || []).find((one) => one?.kind === "wings");
  return Boolean(wings && wings.left > 0 && !waived.some((entry) => entry?.kind === "wings"));
}

// The entry a use adds to the round's `waived` list.
// `stroke` (Water Wings): the engine's number of the stroke whose splash it waived.
export function waivedEntry(id, { penalty = 0, stroke = null } = {}) {
  const kind = KIND[id];
  if (!kind) return null;
  if (kind === "mulligan") return { kind, penalty: Math.max(0, Math.floor(Number(penalty) || 0)) };
  if (kind === "wings" && Number.isInteger(stroke) && stroke >= 1) return { kind, stroke };
  return { kind };
}

// A Mulligan's penalty to strike off: the stroke's penalties less one Water Wings already waived on that same stroke,
// so a penalty is never struck off the card twice. `waived`: the round's list (Water Wings keeps its stroke there); a
// number is read as that stroke directly.
export function mulliganPenalty(back, waived = []) {
  const penalty = Math.max(0, Math.floor(Number(back?.penalty) || 0));
  const wingsOn = Array.isArray(waived) ? waived.some((e) => e?.kind === "wings" && e.stroke === back?.stroke) : waived === back?.stroke;
  return Math.max(0, penalty - (wingsOn ? 1 : 0));
}

// The permit an entry on the card was written with (the card's marks name it).
export const permitOfKind = (kind) => DISPENSATIONS.find((id) => KIND[id] === kind) || null;
