import { dayKey } from "@/lib/clock";
import { onFact } from "@/lib/facts";

// The invitation (docs/rpg-design.md 3.1 and 21.1; docs/rpg-milestones.md, step 2.3). One invitation, two ways in:
//
//   - a letter at the Post Office, which arrives after the third hole on a second day of play;
//   - the clerk at the Records Office, whenever the player calls in.
//
// Both are offered only to a player whose papers are stamped (a citizen chosen), and only while the player has not
// answered. A player who says no hears no more of it, but can take it up in Settings at any time.
//
// Nothing about the player's play is stored to decide this: the holes are counted in memory, on this page, for
// today only; the days played are the save's own. The one thing kept is the day the letter arrived (`invited`).

export const HOLES_FOR_LETTER = 3;

// Whether the player has finished their papers and may be offered the invitation at all.
export const papersStamped = (settings) => Boolean(settings?.citizen);

// Whether the letter is due now. PURE.
//   state        the layer's state (src/rpg/store.js)
//   days         the days the player has played (the save's `days`)
//   holesToday   holes finished today on this page
export function letterDue({ state, days, holesToday, papers, today = dayKey() }) {
  if (!state || state.optIn !== "unasked" || state.invited || !papers) return false;
  const before = (days || []).some((day) => typeof day === "string" && day < today);
  return before && holesToday >= HOLES_FOR_LETTER;
}

// The letter arrives: kept as the day it came. PURE.
export function deliverLetter(state, today = dayKey()) {
  if (state.optIn !== "unasked" || state.invited) return state;
  return { ...state, invited: today };
}

// What the player has waiting at the Post Office: the letter, until it is answered. PURE.
export const letterWaiting = (state) => state?.optIn === "unasked" && Boolean(state.invited);

// Whether the clerk at the Records Office raises the matter. PURE.
export const clerkAsks = (state, settings) => state?.optIn === "unasked" && papersStamped(settings);

// Count holes as they are finished and deliver the letter when it is due. Returns the function that stops it.
//   read()     { state, days, papers } as they are now
//   update     applies a change to the stored state (updateState in src/rpg/store.js)
export function startInvitation({ read, update }) {
  let counted = { day: "", holes: 0 };
  return onFact((fact) => {
    if (fact.kind !== "round.finished") return;
    const today = dayKey(fact.at);
    counted = counted.day === today ? { day: today, holes: counted.holes + 1 } : { day: today, holes: 1 };
    const { state, days, papers } = read();
    if (letterDue({ state, days, papers, holesToday: counted.holes, today })) update((latest) => deliverLetter(latest, today));
  });
}
