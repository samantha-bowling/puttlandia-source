import { Pause } from "lucide-react";
import LaneCamera from "@/components/game/play/LaneCamera";
import Entrance from "@/components/game/play/Entrance";
import FlyOver from "@/components/game/play/FlyOver";
import LookAround from "@/components/game/play/LookAround";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ThumbDock, TopBar } from "@/design/hud";
import { useFinePointer } from "@/design/hooks";
import { Pill, Readout } from "@/design/primitives";
import EntryCoach from "@/components/game/play/EntryCoach";
import OneTapDock from "@/components/game/play/OneTapDock";
import DispensationMark from "@/components/game/DispensationMark";
import { PadPrompts } from "@/design/pad";
import { usePad } from "@/lib/use-pad";

// What is over the hole while it is played: the top bar (pause, the stroke count, the hole), a
// championship's ribbon and camera, the announcer's line, and the thumb zone (the power meter, or a hint).
export default function Hud({
  marked = null,
  status,
  mode,
  search,
  hole,
  lang,
  settings,
  accessibility,
  engineRef,
  result,
  strokes,
  strokeNumber,
  // The card was changed by a dispensation (an optional layer's): a small ink mark on the pill for the rest of the hole.
  dispensed = false,
  playing,
  moving,
  aimPower,
  peekZ,
  notice,
  covered,
  veil,
  paused,
  setPaused,
  entering,
  setEntering,
  shaped = false,
  cardEyebrow = null,
  flySection = null,
  lookSection = null,
  lookHeld = false,
  replay = 0,
  onReplay,
  onWaveThrough,
  waveDeclined = false,
  onWaveDecline,
  challenger = null,
}) {
  const looking = lookSection !== null;
  // A mouse: the let-go line says how to call a putt off (the right button or Escape).
  const finePointer = useFinePointer();
  // A controller in hand: the hints name its buttons (src/design/pad.jsx).
  const pad = usePad();
  // The challenge card in the thumb zone, before the first putt: while it is up it says the strokes to beat, so the
  // "Beat n" chip waits. The same conditions as the card itself (below).
  const challengeCardUp =
    playing && peekZ === null && !looking && aimPower === null && strokes === 0 && !moving && mode !== "entry" && Boolean(challenger || search.target);
  return (
    <>
      {/* HUD. Only its buttons take touches, so a drag can start anywhere, including under the labels. */}
      {status === "ready" && !(entering && (hole.world?.boss || shaped)) && (
        <TopBar keys={52} className={veil}>
          {result ? (
            <span aria-hidden="true" />
          ) : (
            <button
              type="button"
              aria-label={t("hudPause", lang)}
              onClick={() => setPaused(true)}
              className="btn pointer-events-auto h-[52px] w-[52px] rounded-full bg-white shadow-lip"
            >
              <Pause aria-hidden="true" size={24} className="fill-current" />
            </button>
          )}
          <Readout data-testid="stroke-counter" size="large" className="relative justify-self-center whitespace-nowrap">
            <span className="font-display text-xl font-bold">{tf("hudStroke", lang, { n: strokeNumber })}</span>
            {/* A built hole's par is its builder's, not the robot's (review G3): said so, so no one reads it as rated. */}
            <span className="text-sm font-extrabold text-dim">{tf(mode === "custom" ? "parBuilderN" : "parN", lang, { n: hole.par })}</span>
            {dispensed && (
              <span role="img" aria-label={t("hudDispensed", lang)} className="absolute -right-2 -top-2 flex h-6 w-6 -rotate-12 items-center justify-center rounded-full border-2 border-pen bg-paper text-pen">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" />
                </svg>
              </span>
            )}
          </Readout>
          {/* Before the first putt the challenge card says the strokes to beat; the chip takes over from then on. */}
          {search.target && !challengeCardUp ? (
            <span className="justify-self-end whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-note font-extrabold text-paper">
              {tf("hudTarget", lang, { n: search.target })}
            </span>
          ) : marked && !search.target && !result ? (
            // The strokes this hole was left at last time (the card's mark): the number to beat.
            <span className="justify-self-end whitespace-nowrap rounded-full bg-paper px-3 py-1.5 text-note font-extrabold text-ink shadow-sm">
              {tf("hudMarked", lang, { n: marked })}
            </span>
          ) : (
            <span aria-hidden="true" />
          )}
        </TopBar>
      )}

      {/* A championship: a gold ribbon with its name under the stroke counter, and the long lane's camera. */}
      {status === "ready" && hole.world?.boss && !result && !entering && (
        <div className={cn("pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+3.25rem)] z-hud flex justify-center", veil)}>
          <span className="rounded-b-tile bg-gold px-3 py-0.5 text-fine font-extrabold text-ink shadow-[0_2px_0_theme(colors.gold.lip)]">{hole.title || hole.name}</span>
        </div>
      )}
      {status === "ready" && !covered && hole.world?.boss && !shaped && hole.sections && !result && entering && (
        <Entrance hole={hole} engineRef={engineRef} reducedMotion={accessibility.reducedMotion} lang={lang} onDone={() => setEntering(false)} />
      )}
      {status === "ready" && !covered && shaped && !result && entering && (
        <FlyOver
          key={replay}
          hole={hole}
          engineRef={engineRef}
          section={flySection}
          reducedMotion={accessibility.reducedMotion}
          replay={replay > 0}
          lang={lang}
          eyebrow={cardEyebrow}
          onDone={() => setEntering(false)}
        />
      )}
      {status === "ready" && !shaped && hole.sections && !result && !paused && !entering && (
        <LaneCamera sections={hole.sections} peekZ={peekZ} engineRef={engineRef} lang={lang} className={veil} />
      )}
      {/* Looking round, on any hole but a championship's long lane (it has its own camera): a calm camera frames the
          whole course and stays put, so there is nothing to look round with. Only a shaped hole has a fly-over to replay. */}
      {status === "ready" && (shaped || !hole.sections) && !accessibility.reducedMotion && !result && !paused && !entering && !moving && (
        <LookAround hole={hole} look={lookSection} held={lookHeld} engineRef={engineRef} lang={lang} className={veil} onReplay={shaped ? onReplay : null} />
      )}

      {/* The announcer: one line at a time, gone in a moment. */}
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-none absolute inset-x-0 z-hud flex justify-center px-6",
          // Below a championship's ribbon.
          hole.world?.boss ? "top-[calc(max(1rem,env(safe-area-inset-top))+5.75rem)]" : "top-[calc(max(1rem,env(safe-area-inset-top))+4.25rem)]",
          veil,
        )}
      >
        {notice && playing && (
          <p key={notice} className="animate-pop-in rounded-full bg-paper px-4 py-1.5 text-center text-sm font-extrabold shadow-lip">
            {notice}
          </p>
        )}
      </div>

      {/* Thumb zone: the power meter while aiming, otherwise a hint until the first putt. Not while a fly-over or a
          championship's entrance is on screen: its own "tap to skip" sits there, and the two hints overlapped. */}
      {playing && peekZ === null && !looking && !(entering && (hole.world?.boss || shaped)) && (
        <ThumbDock hole className={veil}>
          {aimPower !== null ? (
            <>
              <div
                role="img"
                aria-label={tf("hudPowerAria", lang, { n: aimPower })}
                className="flex h-14 w-full items-center gap-3 rounded-full bg-ink px-[18px] text-paper"
              >
                <span className="font-display text-base font-semibold">{t("hudPower", lang)}</span>
                <span className="h-4 flex-1 overflow-hidden rounded-full bg-[#3D3878]">
                  <span className="block h-4 rounded-full bg-gold" style={{ width: `${aimPower}%` }} />
                </span>
                <span className="w-11 text-right font-display text-lg font-bold">{aimPower}%</span>
              </div>
              <Pill>
                {pad.active ? (
                  <PadPrompts
                    items={[
                      ["ls", "padAim"],
                      ["rt", "padSqueeze"],
                      ["b", "padCancel"],
                    ]}
                    lang={lang}
                    family={pad.family}
                  />
                ) : (
                  t(finePointer ? "hudLetGoMouse" : "hudLetGo", lang)
                )}
              </Pill>
            </>
          ) : (
            <>
              {mode === "entry" ? (
                // The entry hole teaches, and after enough strokes the clerk offers the papers anyway.
                <EntryCoach strokes={strokes} moving={moving} declined={waveDeclined} onDecline={onWaveDecline} lang={lang} onPapers={onWaveThrough} />
              ) : strokes === 0 && !moving && (challenger || search.target) ? (
                // Arrived by someone's link: who sent it and what to beat, before the first putt
                // (docs/challenge-and-shop-review.md, C1).
                <div data-testid="challenge-card" className="rounded-card bg-ink px-[18px] py-3 text-center text-paper">
                  <p className="eyebrow text-gold">
                    {challenger ? tf(search.target ? "hudChallengeFrom" : "hudChallengeHole", lang, { name: challenger }) : t("hudChallenge", lang)}
                  </p>
                  {search.target && <p className="font-display text-title font-bold leading-tight">{tf("hudChallengeBeat", lang, { n: search.target })}</p>}
                  {search.rebuilt && <p className="text-note font-bold text-paper/80">{t("hudChallengeRebuilt", lang)}</p>}
                  {search.target && search.d ? <DispensationMark n={search.d} lang={lang} tone="paper" className="pointer-events-auto" /> : null}
                  <p className="text-note font-bold text-paper/80">{t("hudDragHint", lang)}</p>
                </div>
              ) : (
                // One-tap players have the dock instead of the drag hint.
                strokes === 0 &&
                !moving && (
                  <>
                    {/* The day's weather on the day's hole (version 4): said before the first putt. */}
                    {hole?.weather?.twist && <Pill>{t(`twist_${hole.weather.twist}`, lang)}</Pill>}
                    {!settings.oneTap && (
                      <Pill>
                        {pad.active ? (
                          <PadPrompts
                            items={[
                              ["ls", "padAim"],
                              ["rt", "padPutt"],
                            ]}
                            lang={lang}
                            family={pad.family}
                          />
                        ) : (
                          t("hudDragHint", lang)
                        )}
                      </Pill>
                    )}
                  </>
                )
              )}
              {settings.oneTap && <OneTapDock engineRef={engineRef} settings={settings} moving={moving} lang={lang} />}
            </>
          )}
        </ThumbDock>
      )}
    </>
  );
}
