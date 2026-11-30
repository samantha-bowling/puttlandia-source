// Choosing a citizen and a name: the parts of the one picker (src/components/game/CitizenPicker.jsx) that need no
// screen. PURE: no storage, no React.
import { dealNames, isNameParts } from "@/lib/names";

// The applicant picked to start with: the middle of the three, so "Grant citizenship" is never grey (owner's mockup,
// 2026-11-28), unless the screen hands one in (the Records Office's passport photo, shown before the lineup).
export const START_PICK = 1;
export function startPick(given, count = 3) {
  return Number.isInteger(given) && given >= 0 && given < count ? given : Math.min(START_PICK, Math.max(0, count - 1));
}

// The names on offer: three dealt from the device's seed (src/lib/names.js), never typed. A player who already has a
// name (changing citizen at the Records Office) finds it first in the first round, so granting a new citizen never
// renames them by surprise; "Three more" deals fresh ones.
export function choiceNames(seed, round = 0, current = null) {
  const dealt = dealNames(seed, round);
  if (round !== 0 || !isNameParts(current)) return dealt;
  const key = (parts) => parts.slice(0, 2).join(".");
  return [[...current], ...dealt.filter((parts) => key(parts) !== key(current))].slice(0, dealt.length);
}
