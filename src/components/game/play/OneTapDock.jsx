import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Crosshair, SlidersHorizontal } from "lucide-react";
import { Segmented } from "@/components/game/ui";
import { ONE_TAP_POWERS, clampNudges, powerAt } from "@/game/one-tap";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { updateSetting } from "@/lib/settings";

const POWER_LABELS = { soft: "oneTapSoft", medium: "oneTapMedium", firm: "oneTapFirm" };

// One-tap putting with aim and power (owner, 2026-11-14, option C). The first one-tap putt a player ever takes shows
// the panel open: power, the aim nudges either side of the putt key, and a line saying they will tuck away. After
// it the panel tucks behind the sliders key. The aim goes back on the cup after every putt; the power is kept
// (settings). The engine draws where the putt will go (`setQuickAim`) while the ball is still.
export default function OneTapDock({ engineRef, settings, moving, lang }) {
  const [open, setOpen] = useState(!settings.oneTapIntroSeen);
  const [nudges, setNudges] = useState(0);
  const power = powerAt(settings.oneTapPower);
  const first = !settings.oneTapIntroSeen;

  useEffect(() => {
    engineRef.current?.setQuickAim({ factor: power.factor, nudges });
  }, [engineRef, power.factor, nudges]);
  useEffect(() => () => engineRef.current?.setQuickAim(null), [engineRef]);

  const putt = () => {
    if (!engineRef.current?.quickPutt({ factor: power.factor, nudges })) return;
    setNudges(0);
    if (first) {
      updateSetting("oneTapIntroSeen", true);
      setOpen(false);
    }
  };
  const nudge = (by) => setNudges((n) => clampNudges(n + by));
  const powerName = t(POWER_LABELS[power.id], lang);
  const status =
    nudges === 0
      ? tf("oneTapOnCup", lang, { power: powerName })
      : tf(nudges > 0 ? "oneTapNudgedRight" : "oneTapNudgedLeft", lang, { n: Math.abs(nudges), power: powerName });
  const puttKey = (
    <button type="button" disabled={moving} onClick={putt} className="btn btn-secondary pointer-events-auto h-14 min-w-0 flex-1 gap-2 whitespace-nowrap px-3 [@media(max-width:359px)]:text-base">
      <Crosshair aria-hidden="true" size={20} strokeWidth={2.6} className="[@media(max-width:359px)]:hidden" />
      {t(nudges === 0 ? "hudOneTap" : "oneTapPutt", lang)}
    </button>
  );

  if (!open) {
    return (
      <div className="pointer-events-auto mb-1 flex w-full items-center gap-2.5">
        {puttKey}
        <button type="button" aria-label={t("oneTapAdjust", lang)} aria-expanded="false" onClick={() => setOpen(true)} className="btn btn-icon h-14 w-14 shrink-0">
          <SlidersHorizontal aria-hidden="true" size={22} strokeWidth={2.6} />
        </button>
      </div>
    );
  }
  // Compact, so the ball stays in view above it: one line (the intro the first time, "Back on the cup" once the aim
  // is nudged), the putt key between the nudges, and the power. Where it aims is drawn on the hole and read out.
  return (
    <section aria-label={t("oneTapAdjust", lang)} className="pointer-events-auto mb-1 flex w-full flex-col gap-2.5 rounded-sheet bg-paper px-3 pb-3 pt-2.5 shadow-sheet short:gap-2 short:pt-3">
      {/* On a short screen the first-time line is read out but not shown, so the ball stays above the panel. */}
      <div className={cn("flex min-h-11 items-center justify-center gap-2 text-center", nudges === 0 && first && "short:sr-only")}>
        {nudges !== 0 ? (
          <button type="button" onClick={() => setNudges(0)} className="h-11 px-2 font-display text-label font-semibold underline underline-offset-4">
            {t("oneTapBack", lang)}
          </button>
        ) : first ? (
          <p className="px-1 text-note font-bold leading-tight text-dim">{t("oneTapIntro", lang)}</p>
        ) : (
          <button type="button" onClick={() => setOpen(false)} className="h-11 px-2 font-display text-label font-semibold text-dim">
            {t("oneTapDone", lang)}
          </button>
        )}
        <span aria-live="polite" className="sr-only">
          {status}
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <button type="button" aria-label={t("oneTapLeft", lang)} onClick={() => nudge(-1)} className="btn btn-icon h-14 w-14 shrink-0">
          <ChevronLeft aria-hidden="true" size={26} strokeWidth={3} />
        </button>
        {puttKey}
        <button type="button" aria-label={t("oneTapRight", lang)} onClick={() => nudge(1)} className="btn btn-icon h-14 w-14 shrink-0">
          <ChevronRight aria-hidden="true" size={26} strokeWidth={3} />
        </button>
      </div>
      <Segmented
        label={t("oneTapPower", lang)}
        options={ONE_TAP_POWERS.map((entry, index) => ({ value: index, label: t(POWER_LABELS[entry.id], lang) }))}
        value={ONE_TAP_POWERS.indexOf(power)}
        onChange={(index) => updateSetting("oneTapPower", index)}
      />
    </section>
  );
}
