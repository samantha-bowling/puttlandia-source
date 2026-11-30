// Volume One's keepsakes (docs/design/m4-volume-one.md 3.4 and 8): each is granted once by its chapter's story mark,
// so it is worked out from the record and never stored twice. Two devices that both finish a chapter join one mark,
// so they hold one keepsake. Pure.
import { KEEPSAKE_ITEMS } from "@/economy/ministry-items";
import { HOME_GIFT } from "@/game/home-layout";
import { hasStory } from "@/lib/ledger";
import { isPlaying } from "@/rpg/runtime";
import { ROSETTES, plaquesOf } from "@/rpg/pastimes/show";
import { cabinetOf, framedChampionOf } from "@/rpg/compendium/cabinet";
import { yearsThere } from "@/rpg/compendium/live";
import { QUESTS } from "@/rpg/quests/data";
import { parseStanding } from "@/rpg/quests/volume-two";
import { rewardDated } from "@/rpg/compendium/opens";
import { dayKey } from "@/lib/clock";

export const KEEPSAKES = KEEPSAKE_ITEMS;

// The keepsakes the player holds, in the Catalogue's order: none for someone who has not taken up the Ministry. A dated
// volume's keepsakes are held only from its opening day, by the reading device's clock (`day`; m8 14b).
export function keepsakesOf(state, day = dayKey()) {
  if (!isPlaying(state) || !state?.ledger) return [];
  return KEEPSAKES.filter((item) => {
    if (!rewardDated(item.id, day)) return false;
    if (item.show) return plaquesOf(state).length > 0;
    if (item.parts) return cabinetOf(state).length > 0;
    if (item.epilogue) return framedChampionOf(state) !== null;
    // Volume Two's race ribbons rack (m8 6.2): from the first race day the player was there for (or, from 2028, a
    // yearly race marshalled).
    if (item.there) return ribbonYears(state).length > 0;
    return hasStory(state.ledger, item.mark);
  });
}

// The Rosette Board's rosettes: each month's best, newest first, the last six (Rosette places, src/rpg/ui/Rosette.jsx).
const BOARD_PLACE = Object.freeze({ hc: "commended", second: "second", first: "first", best: "best" });
export const BOARD_MONTHS = 6;
export function boardRosettes(state) {
  return plaquesOf(state)
    .slice(0, BOARD_MONTHS)
    .map((p) => ({ month: p.month, place: BOARD_PLACE[ROSETTES[p.best]] || "commended" }));
}

// What the player's citizen wears from the story (["satchel"] after the finale).
export function wearOf(state) {
  return keepsakesOf(state)
    .map((item) => item.wear)
    .filter(Boolean);
}

// The champion's framed card on the windowsill right of the door (m7 B19), or null.
export function framedCardOnSill(state) {
  return keepsakesOf(state).some((item) => item.sillRight) ? framedChampionOf(state) : null;
}

// What the cabinet of curiosities holds: [{ n, province, key, curio }], newest first (src/rpg/compendium/cabinet.js).
export function cabinetHolds(state) {
  return keepsakesOf(state).some((item) => item.parts) ? cabinetOf(state) : [];
}

// Whether the pencil is on the cottage's windowsill.
export function pencilOnSill(state) {
  return keepsakesOf(state).some((item) => item.sill);
}

// The garden pieces the player holds: the Ministry's gift with the key, and one of each keepsake earned. Whatever is
// not placed waits in Arrange's tray.
export function heldPieces(state) {
  const held = { ...HOME_GIFT };
  for (const item of keepsakesOf(state)) if (item.piece) held[item.piece] = (held[item.piece] || 0) + 1;
  return held;
}

// --- Volume Two's keepsakes at the cottage (docs/design/m8-volume-two.md 6.2) ---

// The shelf by the door: its keepsakes in the order earned (the day each one's chapter was done), at most four.
const MARK_QUEST = Object.fromEntries(QUESTS.filter((quest) => quest.finish?.mark).map((quest) => [quest.finish.mark, quest.id]));
export function shelfHolds(state) {
  const held = keepsakesOf(state).filter((item) => item.shelf);
  const day = (item) => state?.quests?.[MARK_QUEST[item.mark]]?.done || "9999-12-31";
  return held
    .map((item, i) => ({ item, i }))
    .sort((a, b) => (day(a.item) < day(b.item) ? -1 : day(a.item) > day(b.item) ? 1 : a.i - b.i))
    .slice(0, 4)
    .map(({ item }) => item.shelf);
}

// The ruling's photograph on the front wall, left of the door: whether it is held.
export const photoOnWall = (state) => keepsakesOf(state).some((item) => item.wall === "photo");

// The bunting along the fence's front run, in the colours chosen at the Tea Room (v2-fondant's `bunting`), or null.
export const BUNTING_COLOURS = Object.freeze({
  navyPink: Object.freeze(["#2a3f8f", "#e98aa6"]),
  every: Object.freeze(["#E0457B", "#FFC533", "#5B8DEF", "#7FC77F", "#2a3f8f", "#e98aa6"]),
  white: Object.freeze(["#FFFDF6"]),
});
export function buntingColours(state, { fallback = null } = {}) {
  const chose = state?.quests?.["v2-fondant"]?.c?.bunting;
  return BUNTING_COLOURS[chose] || fallback;
}
export function buntingOnFence(state) {
  return keepsakesOf(state).some((item) => item.fence === "bunting") ? buntingColours(state, { fallback: BUNTING_COLOURS.white }) : null;
}

// The course buoy on the pond's stones: whether it is held.
export const buoyByPond = (state) => keepsakesOf(state).some((item) => item.pond === "buoy");

// --- The race ribbons rack (docs/design/m8-volume-two.md 6.2; owner, 2026-11-23) ---

// The years a player marshalled the yearly race: its years finished (`v2-yearly:<year>`, done).
export function yearsMarshalled(state) {
  return Object.entries(state?.quests || {})
    .filter(([id, entry]) => entry?.done && parseStanding(id)?.base === "v2-yearly")
    .map(([id]) => parseStanding(id).year)
    .sort((a, b) => a - b);
}
// One ribbon a year: every race day the player was there for (`there:volume-two:<year>`, from the first live day, 12
// June 2027), and from 2028 every year they marshalled the yearly race. Oldest first.
export function ribbonYears(state) {
  if (!isPlaying(state) || !state?.ledger) return [];
  return [...new Set([...yearsThere("volume-two", state.ledger.story), ...yearsMarshalled(state)])].sort((a, b) => a - b);
}
// The race ribbons rack in the porch: the years on it, oldest first, once it is held ([] until then).
export function ribbonsOnWall(state) {
  return keepsakesOf(state).some((item) => item.there) ? ribbonYears(state) : [];
}
