import { useSyncExternalStore } from "react";
import { padNowState, subscribePad } from "@/game/gamepad";

// Whether a controller is what the player is using now, and which kind ({ active, family }): src/game/gamepad.js.
// The server render, and a page that has never seen a controller, say no.
const NONE = Object.freeze({ active: false, family: "xbox" });
export function usePad() {
  return useSyncExternalStore(subscribePad, padNowState, () => NONE);
}
