// The Docket's chat nudge (rpg-design 21.1, "People remember me"): from the player's third day with the layer until
// their first proper chat. While it is due it is Puttington's one Docket line (owner, 2026-11-22; the gap review's 5:
// one strip over the thumb zone, never two), and the Docket's own step comes back after the first chat. PURE.

import { dayKey } from "@/lib/clock";
import { hasStory } from "@/lib/ledger";
import { isPlaying } from "@/rpg/runtime";

// The Ledger's mark for a first chat (src/rpg/conversation/session.js keeps it under the same name).
export const FIRST_CHAT_MARK = "conv:first";

// How many whole days since the player took up the Ministry, or -1 for a player not playing.
function daysIn(state, today) {
  if (!isPlaying(state) || !state.optInAt) return -1;
  return Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dayKey(state.optInAt)}T00:00:00Z`)) / 86400000);
}

// The days the chat nudge holds Puttington's strip: the player's third, fourth and fifth (owner, 2026-11-22). After
// them the strip gives the Docket's own step back; the Docket's card asks until the first chat (chatDue).
export const NUDGE_DAYS = 3;

// Whether a chat is still asked of the player: from their third day with the layer until their first proper chat.
// The Docket's own card (src/rpg/ui/Docket.jsx) and the strip of an empty Docket read this.
export function chatDue(state, today = dayKey()) {
  if (hasStory(state?.ledger, FIRST_CHAT_MARK)) return false;
  return daysIn(state, today) >= 2;
}

// Whether the chat nudge holds Puttington's one strip over the Docket's step: the first NUDGE_DAYS days it is due.
export function chatNudgeDue(state, today = dayKey()) {
  return chatDue(state, today) && daysIn(state, today) < 2 + NUDGE_DAYS;
}
