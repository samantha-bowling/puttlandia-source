import { STAGE_2_OPENS, stageOn } from "@/economy/config";
import { dayKey } from "@/lib/clock";
import { updateSave } from "@/lib/player-store";
import { withFirstAce } from "@/lib/save";

// The first ace's Ace Party (docs/economy.md, section 15.3): when the choice is offered of itself, and making it.
// The choice is in the save (`first_ace`, one per player); whether this device has already put the sheet in front of
// the player is kept here, so "Decide later" is not asked again at every turn. The wardrobe's Ace parties tab offers
// it whenever it is still to make.
const STORAGE_KEY = "puttlandia_first_ace_offered_v1";

export function firstAceOffered() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markFirstAceOffered() {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Not kept: it may be offered once more on this device.
  }
}

// Whether to put the choice in front of the player now, unasked: stage 2 is open, they have aced a hole, they have
// not chosen, and this device has not offered it yet. `stage2` is the switch (STAGE_2_OPENS), for tests.
export function firstAceDue(profile, day = dayKey(), stage2 = STAGE_2_OPENS) {
  return stageOn(day, stage2) >= 2 && Boolean(profile?.first_ace_due) && !firstAceOffered();
}

// Choose (one of FIRST_ACE_PARTIES, from stage 2; the save refuses anything else, one already held, or a second
// choice). True if it is the player's.
export function chooseFirstAce(id, day = dayKey()) {
  if (stageOn(day) < 2) return false;
  const save = updateSave((current) => withFirstAce(current, id));
  return save?.first_ace?.id === id;
}
