import { useEffect, useMemo } from "react";
import { setPlaced } from "@/lib/placed";
import { fillSlot } from "@/lib/slots";
import { t } from "@/lib/i18n";
import { dayKey } from "@/lib/clock";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { align, isOpen } from "@/rpg/quests/engine";
import { QUESTS } from "@/rpg/quests/data";
import { TABLE } from "@/rpg/quests/volume-two";
import { BIGLOOP_SOURCE, COURSE_SOURCE, KIOSK_SOURCE, RIVER, bigLoopPlaced, coursePlaced, kioskPlaced } from "@/rpg/lens/volume-two";
import { placeOnMap } from "@/rpg/ui/map-placed";
import { middleBridge, riverBridges, useDriveArrived } from "@/rpg/ui/StoryDrive";
import { SceneCard, sceneSlotOf } from "@/rpg/ui/Scene";
import { useVisitRunning } from "@/lib/scene-visit";
import { devConsole } from "@/rpg/dev-volumes";

// Volume Two through the lens (docs/design/m8-volume-two.md 9; the rules are src/rpg/lens/volume-two.js): the course
// growing on the Duckway as the player builds it, the Long Table at its middle bridge while the finale is open (its
// scenes on the map's own card, as the rides' arrival plays there), the Big Loop's ribbon and nesting mallard once
// the volume is done, and the East Miller at the Atoll's kiosk while he is wanted there. Nothing is drawn for a player
// who has not reached it, and nothing at all before the volume opens.

// On the map (slot "world.overlay"): the course, and the table's scenes when the car is parked at the middle bridge.
export function MapCourse({ errands, near, lang }) {
  const state = useMinistryState();
  const playing = isPlaying(state);
  const bridges = useMemo(() => (errands ? riverBridges(errands, RIVER).map((b) => ({ id: b.id, s: b.s || 0 })) : []), [errands]);
  // On race day the course is drawn whole for everyone the volume is open for (design 5.1).
  const day = dayKey();
  const placed = useMemo(() => (playing ? coursePlaced(state, { bridges, lang, day }) : []), [playing, state, bridges, lang, day]);
  const key = JSON.stringify(placed);
  useEffect(() => {
    placeOnMap(errands, COURSE_SOURCE, placed);
    // Keyed on what is placed, not on the list's object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errands, key]);
  useEffect(() => () => placeOnMap(errands, COURSE_SOURCE, []), [errands]);

  // The Long Table's scene, once the car is at the middle bridge (the chili's and the Angler's arrival place).
  const waiting = playing && tableSceneOpen(state);
  // A reply still playing after the last choice keeps the card up until its last beat, and its "Done" opens the
  // chapter's closing page (the read-through, 2026-11-24: naming the duckling finished the chapter, the card went with
  // it, and her reply, the Clerk's line and the volume's last page were never seen).
  const running = useVisitRunning(TABLE_SLOT);
  const middle = errands ? middleBridge(errands, RIVER) : null;
  // The chili's or the Angler's arrival card is read and put away first (its line is the way in).
  const arriving = useDriveArrived();
  const here = Boolean((waiting || running) && !(arriving && !running) && middle && near?.kind === "water" && near.id === middle.id);
  useEffect(() => {
    if (!here) return undefined;
    return fillSlot("world.moment", { id: "ministry-long-table", order: 2, Component: LongTableMoment });
  }, [here]);
  // For checking by hand on a development server only: the middle bridge, to drive to and look at.
  useEffect(() => {
    if (!import.meta.env?.DEV || !devConsole() || !errands) return undefined;
    window.ministryCourse = { middle: () => middleBridge(errands, RIVER)?.id || null, bridges: () => riverBridges(errands, RIVER), frame: (id, kind = "bank") => errands.frame?.(id || middleBridge(errands, RIVER)?.id, kind), unframe: () => errands.frame?.(null) };
    return () => {
      delete window.ministryCourse;
    };
  }, [errands]);
  return null;
}

// The slot the table's card holds while a visit plays (src/lib/scene-visit.js).
const TABLE_SLOT = sceneSlotOf({ building: TABLE.building, district: TABLE.district, slotted: false });

// Whether one of the finale's scenes at the table is open now.
const FINALE = QUESTS.find((quest) => quest.id === "v2-table");
export function tableSceneOpen(state) {
  const entry = align(state?.quests?.["v2-table"], FINALE);
  const step = isOpen(entry) ? FINALE?.steps[entry.s] : null;
  return Boolean(step?.scene && step.at?.building === TABLE.building && step.at?.district === TABLE.district);
}

// The table's card on the map: its name, and the scene playing there.
function LongTableMoment({ lang }) {
  return (
    <section data-testid="long-table" className="flex flex-col gap-3">
      <span className="self-start rounded-full bg-ink px-3 py-1.5 font-display text-read font-bold text-paper">{t("vo2TablePlace", lang)}</span>
      <SceneCard building={TABLE.building} district={TABLE.district} lang={lang} />
    </section>
  );
}

// In Puttington (slot "town.overlay"): the ribbon on the giant duck, and the guest of honour nesting beside it.
export function TownBigLoop() {
  const state = useMinistryState();
  const placed = useMemo(() => bigLoopPlaced(state), [state]);
  const key = JSON.stringify(placed);
  useEffect(() => {
    setPlaced(BIGLOOP_SOURCE, placed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => setPlaced(BIGLOOP_SOURCE, []), []);
  return null;
}

// In a district (slot "district.overlay"): the East Miller at the Atoll's kiosk while the pineapple step is open.
export function DistrictKiosk() {
  const state = useMinistryState();
  const placed = useMemo(() => kioskPlaced(state), [state]);
  const key = JSON.stringify(placed);
  useEffect(() => {
    setPlaced(KIOSK_SOURCE, placed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => setPlaced(KIOSK_SOURCE, []), []);
  return null;
}
