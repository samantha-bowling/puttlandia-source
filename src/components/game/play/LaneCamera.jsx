import { Crosshair } from "lucide-react";
import { SECTION_NAME } from "@/components/game/play/sections";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// A championship's camera: a chip for each section (the far one at the top) flies the camera to look at it;
// while looking, a drag pans and a pinch zooms, and the target button snaps back to the ball.
export default function LaneCamera({ sections, peekZ, engineRef, lang, className }) {
  const looking = peekZ !== null;
  const at = looking ? sections.reduce((best, section, i) => (Math.abs(section.centre - peekZ) < Math.abs(sections[best].centre - peekZ) ? i : best), 0) : -1;
  return (
    <>
      <div role="group" aria-label={t("laneCamera", lang)} className={cn("absolute right-4 top-1/2 z-hud flex -translate-y-1/2 flex-col gap-2", className)}>
        {[...sections.keys()].reverse().map((i) => (
          <button
            key={sections[i].key}
            type="button"
            aria-pressed={at === i}
            aria-label={tf("laneLookAt", lang, { n: i + 1, name: t(SECTION_NAME[sections[i].key], lang) })}
            onClick={() => engineRef.current?.lookAlong(sections[i].centre)}
            className={cn("btn h-11 w-11 rounded-full font-display text-lg font-bold shadow-lip", at === i ? "bg-ink text-gold" : "bg-white text-ink")}
          >
            {i + 1}
          </button>
        ))}
        {looking && (
          <button
            type="button"
            aria-label={t("laneBackToBall", lang)}
            onClick={() => engineRef.current?.lookAlong(null)}
            className="btn h-11 w-11 rounded-full bg-gold text-ink shadow-lip"
          >
            <Crosshair aria-hidden="true" size={20} strokeWidth={2.6} />
          </button>
        )}
      </div>
      {looking && (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-[max(2.25rem,env(safe-area-inset-bottom))] z-hud flex flex-col items-center gap-1.5",
            className,
          )}
        >
          <p className="rounded-full bg-ink px-4 py-1.5 text-sm font-extrabold text-paper">
            {tf("laneLooking", lang, { n: at + 1, name: t(SECTION_NAME[sections[at].key], lang) })}
          </p>
          <p className="rounded-full bg-paper px-3.5 py-1 text-note font-bold">{t("laneHint", lang)}</p>
        </div>
      )}
    </>
  );
}
