// Race day through the lens (docs/design/m8-volume-two.md 5; the rules are src/rpg/lens/race-day.js): for everyone
// Volume Two is open for, the Great Duck Race's live day in their own copy of the world. Each piece draws nothing on
// any other day, and nothing at all before the volume opens.
//
//   RaceDayThere   in Puttington, a district and on the map (town.overlay, district.overlay, world.overlay): coming
//                  in on race day files the "there" mark, once a year (never progress)
//   TownRaceDay    Puttington (town.overlay): lamp posts along the Big Loop by the duck pond, bunting between them
//   MapRaceDay     the map (world.overlay): townsfolk on the Duckway's banks and the marshal's flags on race day, and the
//                  roadside speakers at their bridges while the marshal's drive is aboard, any day
//   DistrictFold   Windmill Canton (district.overlay): Inspector Fold at the lock on the first race day after the
//                  volume, for a player who named a buoy; a tap and he says his line
import { useEffect, useMemo, useState } from "react";
import { Said } from "@/design/scene";
import { DeskCard, useWideScreen } from "@/design/desk";
import { Sheet } from "@/components/game/ui";
import { dayKey } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { soundFX } from "@/lib/sound";
import { SPEAKERS } from "@/rpg/quests/data";
import { useMinistryState, updateState } from "@/rpg/store";
import { BANKS_SOURCE, LOOP_SOURCE, ROADSIDE_SOURCE, banksPlaced, foldLine, loopPlaced, marshalAboard, raceDayOf, roadsidePlaced, thereDue, withThere } from "@/rpg/lens/race-day";
import { RIVER } from "@/rpg/lens/volume-two";
import { placeOnMap } from "@/rpg/ui/map-placed";
import { riverBridges } from "@/rpg/ui/StoryDrive";

// Being there: the mark filed as the player comes in on race day (and on a later visit that day, if the first was
// before the layer could write it). Drawing nothing.
export function RaceDayThere() {
  const state = useMinistryState();
  const day = dayKey();
  const due = thereDue(state, day);
  useEffect(() => {
    if (!due) return;
    updateState((current) => withThere(current, day));
  }, [due, day]);
  return null;
}

// Puttington on race day: the Big Loop's lamp posts and bunting, in the player's course colours (white until chosen).
export function TownRaceDay() {
  const state = useMinistryState();
  const day = dayKey();
  const placed = useMemo(() => loopPlaced(state, day), [state, day]);
  const key = JSON.stringify(placed);
  useEffect(() => {
    setPlaced(LOOP_SOURCE, placed);
    // Keyed on what is placed, not on the list's object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => setPlaced(LOOP_SOURCE, []), []);
  return null;
}

// The map: the banks on race day, and the roadside speakers while the marshal drives.
export function MapRaceDay({ errands }) {
  const state = useMinistryState();
  const day = dayKey();
  const bridges = useMemo(() => (errands ? riverBridges(errands, RIVER).map((b) => ({ id: b.id, s: b.s || 0 })) : []), [errands]);
  const marshalling = marshalAboard(state);
  const live = raceDayOf(state, day).live;
  const banks = useMemo(() => (live ? banksPlaced(state, { day, bridges, marshalling }) : []), [live, state, day, bridges, marshalling]);
  const roadside = useMemo(() => (marshalling ? roadsidePlaced(state, { bridges }) : []), [marshalling, state, bridges]);
  const banksKey = JSON.stringify(banks);
  const roadsideKey = JSON.stringify(roadside);
  useEffect(() => {
    placeOnMap(errands, BANKS_SOURCE, banks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errands, banksKey]);
  useEffect(() => {
    placeOnMap(errands, ROADSIDE_SOURCE, roadside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errands, roadsideKey]);
  useEffect(
    () => () => {
      placeOnMap(errands, BANKS_SOURCE, []);
      placeOnMap(errands, ROADSIDE_SOURCE, []);
    },
    [errands]
  );
  return null;
}

// Inspector Fold at the Canton's lock (vo2Z9): stood beside the millstream, a tap and his line on a card.
const FOLD_SOURCE = "rpg-v2-fold";
const FOLD_TAP = "v2-fold";
export function DistrictFold({ district, lang }) {
  const state = useMinistryState();
  const day = dayKey();
  const line = district?.id === "windmill-canton" ? foldLine(state, day) : null;
  const [open, setOpen] = useState(false);
  const wide = useWideScreen();
  useEffect(() => {
    setPlaced(FOLD_SOURCE, line ? [{ id: FOLD_TAP, place: "windmill-canton", spot: "millstream", nudge: 2, height: 1.8, tap: true, glint: 6, figure: { id: SPEAKERS.fold.body, params: {} } }] : []);
  }, [line]);
  useEffect(() => () => setPlaced(FOLD_SOURCE, []), []);
  useEffect(
    () =>
      onPlacedTap((id, source) => {
        if (source !== FOLD_SOURCE) return;
        soundFX.playPaper("flick");
        setOpen(true);
      }),
    []
  );
  if (!line || !open) return null;
  const words = (
    <div className="flex flex-col gap-2">
      {/* Where he stands, as the fishing waters name it (Peregrine's card names his rocket the same way). */}
      <p className="m-0 text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("fishWater_windmill-canton_millstream", lang)}</p>
      <p className="m-0 font-display text-head font-bold leading-tight text-pop-deep">{t(SPEAKERS.fold.name, lang)}</p>
      <Said data-testid="fold-line" who="fold" text={t(line, lang)} className="m-0 text-speech leading-snug" />
    </div>
  );
  if (wide) {
    return (
      <DeskCard onClose={() => setOpen(false)} title={t("vo2RaceTitle", lang)} lang={lang} testid="fold-card" className="w-[min(640px,92vw)] grid-cols-1" surfaceClassName="bg-paper" left={null} right={<div className="pt-12">{words}</div>} />
    );
  }
  return (
    <Sheet open onOpenChange={(next) => !next && setOpen(false)} title={t("vo2RaceTitle", lang)} lang={lang}>
      <div data-testid="fold-card" className="flex flex-col gap-4">
        {words}
        <button type="button" data-autofocus onClick={() => setOpen(false)} className="btn btn-primary">
          {t("close", lang)}
        </button>
      </div>
    </Sheet>
  );
}
