import { updateSave } from "@/lib/player-store";
import { withClaim } from "@/lib/save";
import { dayKey } from "@/lib/clock";
import { defsFor } from "@/rpg/quests/index";
import { getState } from "@/rpg/store";
import { QUEST_REWARDS, STANDING_REWARDS } from "@/economy/sources";
import { parseStanding } from "@/rpg/quests/volume-two";

// A finished quest's coins, paid into the wallet once, as an economy claim ("quest:<id>", or a standing quest's year
// "yearly:<id>:<year>"; src/economy/sources.js). The
// claim lives in the save, so it travels with the account and is never paid twice, whichever device finishes it.

// A standing quest's year (the yearly race, "v2-yearly:2028"; milestone 8) is claimed "yearly:<id>", once a year.
export const claimKey = (questId) => (parseStanding(questId) ? `yearly:${questId}` : `quest:${questId}`);

// The coins a finished quest pays, or 0: the economy's table, the one place the amounts live.
export function coinsFor(quest) {
  const id = String(quest?.id);
  if (parseStanding(id)) return Object.hasOwn(STANDING_REWARDS, id) ? STANDING_REWARDS[id] : 0;
  return Object.hasOwn(QUEST_REWARDS, id) ? QUEST_REWARDS[id] : 0;
}

// Pay what the events' finished quests pay. Returns the coins paid now (0 for a quest already paid).
export function payFor(events, state = getState()) {
  let paid = 0;
  const defs = defsFor(state.quests, dayKey());
  for (const event of events || []) {
    if (event.type !== "done") continue;
    const coins = coinsFor(defs(event.quest));
    if (!coins) continue;
    updateSave((save) => {
      const next = withClaim(save, claimKey(event.quest), coins);
      if (next !== save) paid += coins;
      return next;
    });
  }
  return paid;
}

// Every finished quest's coins not yet claimed, paid now: a claim missed while the save could not be written (another
// copy of the game newer than this one) is paid the next time it can be. Returns the coins paid.
export function payOwed(state = getState()) {
  const defs = defsFor(state.quests, dayKey());
  const owed = Object.entries(state.quests || {})
    .filter(([id, entry]) => entry?.done && coinsFor(defs(id)))
    .map(([id]) => ({ type: "done", quest: id }));
  return owed.length ? payFor(owed, state) : 0;
}
