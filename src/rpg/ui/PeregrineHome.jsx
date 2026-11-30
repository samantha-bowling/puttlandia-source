// Peregrine at home (docs/design/m4-volume-one.md 8.1, 8.4), for a player who has filed the Census: his bicycle, his lamp
// and his letterbox at the rocket's pedestal (Polyfork's models, placed through src/lib/placed.js), and tapping any of
// them opens a small card with one of his lines, picked by the day. His story has ended: no thread, no choices.
import { Said } from "@/design/scene";
import { useEffect, useState } from "react";
import { dayKey } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { soundFX } from "@/lib/sound";
import { DeskCard, useWideScreen } from "@/design/desk";
import { ROCKET_SOURCE, homeLine, isEnumerator, rocketPlaced } from "@/rpg/afterwards";
import { useMinistryState } from "@/rpg/store";
import { peregrineRaceLine } from "@/rpg/lens/race-day";
import { Sheet } from "@/components/game/ui";

// The town's overlay (slot "town.overlay"): keeps his things placed, and the card when one is tapped.
export function PeregrineHome({ lang }) {
  const state = useMinistryState();
  const home = isEnumerator(state);
  const [open, setOpen] = useState(false);
  const wide = useWideScreen();
  useEffect(() => {
    setPlaced(ROCKET_SOURCE, home ? rocketPlaced(state) : []);
  }, [home, state]);
  useEffect(() => () => setPlaced(ROCKET_SOURCE, []), []);
  useEffect(
    () =>
      onPlacedTap((id, source) => {
        if (source !== ROCKET_SOURCE) return;
        soundFX.playPaper("flick");
        setOpen(true);
      }),
    []
  );
  if (!home || !open) return null;
  // Race day (milestone 8, m8 5.1): his line from the rocket, for a player Volume Two is open for.
  const today = dayKey();
  const line = t(peregrineRaceLine(state, today) || homeLine(today), lang);
  const words = (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("pereRocketWhere", lang)}</p>
      <p className="m-0 font-display text-head font-bold leading-tight text-pop-deep">{t("speakerPeregrine", lang)}</p>
      <Said data-testid="peregrine-line" who="peregrine" text={line} className="m-0 font-news text-speech leading-snug" />
    </div>
  );
  if (wide) {
    return (
      <DeskCard
        onClose={() => setOpen(false)}
        title={t("pereRocketHead", lang)}
        lang={lang}
        testid="peregrine-card"
        className="w-[min(640px,92vw)] grid-cols-1"
        surfaceClassName="bg-paper"
        left={null}
        right={<div className="pt-12">{words}</div>}
      />
    );
  }
  return (
    <Sheet open onOpenChange={(next) => !next && setOpen(false)} title={t("pereRocketHead", lang)} lang={lang}>
      <div data-testid="peregrine-card" className="flex flex-col gap-4">
        {words}
        <button type="button" data-autofocus onClick={() => setOpen(false)} className="btn btn-primary">
          {t("close", lang)}
        </button>
      </div>
    </Sheet>
  );
}
