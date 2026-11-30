import { Crosshair, Eye, Play, Undo2 } from "lucide-react";
import { pieceName } from "@/components/game/play/sections";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useFinePointer } from "@/design/hooks";
import { PadGlyph, PadPrompts } from "@/design/pad";
import { usePad } from "@/lib/use-pad";

// Looking round a hole (any hole; a shaped one also has its sections and its fly-over): a button leaves the ball so the player can turn, zoom and slide the camera over
// the terrain; a chip for each section jumps to it; "Replay fly-over" plays the fly-over again; "Aim from here"
// keeps the view and aims from it, "Behind the ball" returns to the ball. `look` is the section the camera is
// nearest (-1 for none), or null when not looking; `held` is true while aiming from a view kept that way.
export default function LookAround({ hole, look, held, engineRef, lang, className, onReplay }) {
  const looking = look !== null && look !== undefined;
  const finePointer = useFinePointer();
  // With a controller in hand: Y looks round and comes back, the right stick turns (src/game/hole/input.js).
  const pad = usePad();
  const sections = hole.sections || [];
  const name = (i) => t(pieceName(hole, sections[i]), lang);
  return (
    <>
      <div className={cn("absolute right-4 top-1/2 z-hud flex -translate-y-1/2 flex-col gap-2", className)}>
        {looking ? (
          [...sections.keys()].reverse().map((i) => (
            <button
              key={sections[i].key || i}
              type="button"
              aria-pressed={look === i}
              aria-label={tf("lookAt", lang, { n: i + 1, name: name(i) })}
              onClick={() => engineRef.current?.lookAtSection(i)}
              className={cn("btn h-11 w-11 rounded-full font-display text-lg font-bold shadow-lip", look === i ? "bg-ink text-gold" : "bg-white text-ink")}
            >
              {i + 1}
            </button>
          ))
        ) : (
          <>
            <button
              type="button"
              aria-label={t("lookAround", lang)}
              data-testid="look-around"
              onClick={() => engineRef.current?.lookAround(true)}
              className="btn relative h-11 w-11 rounded-full bg-white text-ink shadow-lip"
            >
              <Eye aria-hidden="true" size={20} strokeWidth={2.6} />
              {pad.active && <PadGlyph button="y" family={pad.family} className="absolute -left-2 -top-2" />}
            </button>
            {held && (
              <button
                type="button"
                aria-label={t("lookBehindBall", lang)}
                title={t("lookBehindBall", lang)}
                data-testid="look-behind-ball"
                onClick={() => engineRef.current?.behindBall()}
                className="btn h-11 w-11 rounded-full bg-ink text-gold shadow-lip"
              >
                <Undo2 aria-hidden="true" size={20} strokeWidth={2.6} />
              </button>
            )}
          </>
        )}
      </div>
      {looking && (
        <div className={cn("absolute inset-x-0 bottom-[max(2.25rem,env(safe-area-inset-bottom))] z-hud flex flex-col items-center gap-2 px-4", className)}>
          <p className="pointer-events-none rounded-full bg-ink px-4 py-1.5 text-sm font-extrabold text-paper">
            {look >= 0 ? tf("lookingAround", lang, { n: look + 1, name: name(look) }) : t("lookingAroundFree", lang)}
          </p>
          <p className="pointer-events-none rounded-full bg-paper px-3.5 py-1 text-note font-bold">
            {pad.active ? (
              <PadPrompts
                items={[
                  ["rs", "padLook"],
                  ["y", "lookBack"],
                ]}
                lang={lang}
                family={pad.family}
              />
            ) : (
              t(finePointer ? "lookHintMouse" : "lookHint", lang)
            )}
          </p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            {onReplay && (
              <button type="button" onClick={onReplay} className="btn gap-2 rounded-full bg-white px-4 py-2 text-note font-extrabold text-ink shadow-lip">
                <Play aria-hidden="true" size={16} strokeWidth={2.6} />
                {t("lookReplay", lang)}
              </button>
            )}
            <button
              type="button"
              data-testid="look-behind"
              onClick={() => engineRef.current?.behindBall()}
              className="btn gap-2 rounded-full bg-white px-4 py-2 text-note font-extrabold text-ink shadow-lip"
            >
              <Undo2 aria-hidden="true" size={16} strokeWidth={2.6} />
              {t("lookBehindBall", lang)}
            </button>
            <button
              type="button"
              data-testid="look-back"
              onClick={() => engineRef.current?.lookAround(false)}
              className="btn gap-2 rounded-full bg-gold px-4 py-2 text-note font-extrabold text-ink shadow-lip"
            >
              <Crosshair aria-hidden="true" size={16} strokeWidth={2.6} />
              {t("lookBack", lang)}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
