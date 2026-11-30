import { Link } from "@tanstack/react-router";
import { AudioLines, ClipboardPen, Ghost, Music, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import HowHard from "@/components/game/play/HowHard";
import ToggleKey from "@/components/game/play/ToggleKey";
import { ShapeGlyph } from "@/components/game/icons";
import { Modal } from "@/components/game/ui";
import { PadPrompts } from "@/design/pad";
import { usePad } from "@/lib/use-pad";
import { DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";
import { t, tf } from "@/lib/i18n";
import { setMusic } from "@/lib/settings";

// The pause dialog: resume (gold), start the hole again, sound and music, rate this hole, what the
// obstacles are, and leave. From par plus two strokes, leaving can mark the card with the strokes taken so far
// (`markCard` in src/lib/save.js): no hole is capped, and the mark is the number to beat next time.
export default function PauseMenu({
  paused,
  setPaused,
  hole,
  strokeNumber,
  lang,
  restart,
  markable = false,
  leaveMarked,
  strokes = 0,
  settings,
  updateSetting,
  obstacleTypes,
  tracked,
  feedback,
  answer,
  rating,
  setRating,
  home,
  homeSearch,
  ghostAvailable = false,
}) {
  const wide = useWideScreen();
  // A controller in hand: the card says Start carries on, not Esc.
  const pad = usePad();
  // The keys, the same on a phone and a computer: resume, start again, sound and music, rating; then marking the card
  // and leaving. On a phone the obstacles' legend sits between the two.
  const keys = (
    <>
      <button type="button" data-autofocus onClick={() => setPaused(false)} className="btn btn-primary mb-1.5 gap-2.5">
        <Play aria-hidden="true" size={22} className="fill-current" />
        {t("pauseResume", lang)}
      </button>
      <button type="button" onClick={restart} className="btn btn-secondary mb-1 h-14 text-name">
        <RotateCcw aria-hidden="true" size={20} strokeWidth={2.8} />
        {t("pauseRestart", lang)}
      </button>
      {/* Effects, music and voices (mobile sweep polish: voices were only in Settings). Voices are effects, so with the
          effects off their key is dimmed and does nothing, as Settings hides their switch. */}
      <div className="grid grid-cols-3 gap-2.5">
        <ToggleKey
          stacked
          on={settings.sound}
          onClick={() => updateSetting("sound", !settings.sound)}
          icon={settings.sound ? Volume2 : VolumeX}
          label={t(settings.sound ? "soundOn" : "soundOff", lang)}
        />
        <ToggleKey
          stacked
          on={settings.music}
          onClick={() => setMusic(!settings.music)}
          icon={Music}
          label={t(settings.music ? "musicOn" : "musicOff", lang)}
        />
        <ToggleKey
          stacked
          on={settings.voices}
          disabled={!settings.sound}
          onClick={() => updateSetting("voices", !settings.voices)}
          icon={AudioLines}
          label={t(settings.voices ? "voicesOn" : "voicesOff", lang)}
        />
      </div>
      {/* The ghost ball (docs/cinema.md, moment 3): only on a hole that has one to show. */}
      {ghostAvailable && (
        <ToggleKey on={settings.ghost !== false} onClick={() => updateSetting("ghost", settings.ghost === false)} icon={Ghost} label={t(settings.ghost !== false ? "ghostOn" : "ghostOff", lang)} />
      )}
      {tracked &&
        (rating ? (
          <HowHard value={feedback.difficulty} onAnswer={answer} lang={lang} />
        ) : (
          <button type="button" onClick={() => setRating(true)} className="btn btn-quiet">
            {t("pauseRate", lang)}
          </button>
        ))}
    </>
  );
  const leave = (
    <>
      {markable && (
        <button type="button" onClick={leaveMarked} className="btn btn-secondary mb-1 h-auto min-h-14 flex-col gap-0.5 py-2 text-name">
          <span className="flex items-center gap-2">
            <ClipboardPen aria-hidden="true" size={20} strokeWidth={2.6} />
            {t("pauseMarkCard", lang)}
          </span>
          <span className="text-note font-bold text-dim">{tf("pauseMarkCardSub", lang, { n: strokes })}</span>
        </button>
      )}
      <Link to={home} search={homeSearch} className="btn btn-quiet">
        {t("pauseQuit", lang)}
      </Link>
    </>
  );
  const subtitle = tf("pauseSub", lang, { hole: hole.title || hole.name, n: strokeNumber, par: hole.par });
  // On a computer: the hole on the left, what it is and what each of its obstacles does, and the keys in the panel.
  if (wide) {
    return (
      <DeskPanel
        open={paused}
        onClose={() => setPaused(false)}
        title={t("pauseTitle", lang)}
        lang={lang}
        testid="pause-desk"
        panelWidth={380}
        left={
          <div className="flex w-[520px] max-w-full flex-col gap-4 rounded-sheet bg-letter p-7 text-left shadow-sheet">
            <p className="eyebrow">{t("pauseHoleEyebrow", lang)}</p>
            <h3 className="font-display text-title font-bold leading-[1.1]">{hole.title || hole.name}</h3>
            <p className="text-read font-bold text-dim">{tf("pauseStrokeLine", lang, { n: strokeNumber, par: hole.par })}</p>
            {obstacleTypes.length > 0 && (
              <>
                <div aria-hidden="true" className="border-t border-lip" />
                <ul aria-label={t("hudLegend", lang)} className="flex flex-col gap-3.5">
                  {obstacleTypes.map((entry) => (
                    <li key={entry.id} className="flex items-center gap-3.5">
                      <ShapeGlyph shape={entry.shape} size={28} />
                      <span className="flex min-w-0 flex-col">
                        <span className="text-label font-extrabold leading-tight">{entry.name}</span>
                        <span className="text-note font-bold text-dim">{entry.desc}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="text-note font-extrabold text-dim">
              {/* With a controller in hand, Start carries on, not Esc (src/design/pad.jsx). */}
              {pad.active ? <PadPrompts items={[["start", "padCarryOn"]]} lang={lang} family={pad.family} className="justify-start" /> : t("pauseEscLine", lang)}
            </p>
          </div>
        }
        panel={
          <>
            <DeskPanelHead title={t("pauseTitle", lang)} />
            <div className="flex flex-col gap-3">
              {keys}
              {leave}
            </div>
          </>
        }
      />
    );
  }
  return (
    <Modal open={paused} onOpenChange={setPaused} title={t("pauseTitle", lang)} subtitle={subtitle}>
      {keys}
      {settings.shapeLabels && obstacleTypes.length > 0 && (
        <ul aria-label={t("hudLegend", lang)} className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-note font-extrabold">
          {obstacleTypes.map((entry) => (
            <li key={entry.id} className="flex items-center gap-1.5">
              <ShapeGlyph shape={entry.shape} size={16} />
              {entry.shortName}
            </li>
          ))}
        </ul>
      )}
      {leave}
    </Modal>
  );
}
