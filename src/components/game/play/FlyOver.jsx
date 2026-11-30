import { useCallback, useEffect, useRef, useState } from "react";
import { pieceName } from "@/components/game/play/sections";
import { t, tf } from "@/lib/i18n";
import { useFinePointer } from "@/design/hooks";
import { cn } from "@/lib/utils";
import { soundFX } from "@/lib/sound";
import { Pill } from "@/design/primitives";

// A shaped hole's fly-over (docs/course-pieces.md, Phase B): on the first visit the camera flies the route from
// the cup back to the tee, naming each section as it passes, and a tap anywhere skips it. Later visits open
// straight on the tee; "Replay fly-over" (LookAround.jsx) plays it again whenever the player likes. Reduced
// motion: no flight, the card alone for a moment.
const FLYOVER_KEY = "puttlandia_flyover_seen";
function readSeen() {
  try {
    const seen = JSON.parse(window.localStorage.getItem(FLYOVER_KEY) || "[]");
    return Array.isArray(seen) ? seen.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}
// Which hole this is, for remembering it was seen: a world hole by its place and tier, any other by its seed.
export const flyoverId = (hole) => (hole.world ? `${hole.world.poiId}:${hole.world.tier}` : String(hole.seed || hole.name || ""));
export const flyoverSeen = (hole) => readSeen().includes(flyoverId(hole));

// `eyebrow`: the hole card's line (docs/cinema.md, moment 10; src/components/game/play/hole-card.js), shown at the top
// of this card, so a shaped hole has one card, never two (owner, 2026-11-27).
export default function FlyOver({ hole, engineRef, section, reducedMotion, replay, lang, onDone, eyebrow = null }) {
  const click = useFinePointer();
  const id = flyoverId(hole);
  const [first] = useState(() => !readSeen().includes(id));
  const doneRef = useRef(false);
  const startedRef = useRef(false);
  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    try {
      const seen = readSeen();
      if (!seen.includes(id)) window.localStorage.setItem(FLYOVER_KEY, JSON.stringify([...seen, id].slice(-200)));
    } catch {
      // Not remembered: the fly-over plays again next time.
    }
    engineRef.current?.flyOver(false);
    engineRef.current?.holdOnCup?.(false);
    onDone();
  }, [engineRef, onDone, id]);

  useEffect(() => {
    // A championship is presented with a fanfare, as the straight lane's entrance always was.
    if (hole.world?.boss) soundFX.playFanfare();
    // The engine says when the flight ends (`section` back to null after it began); with no flight, a moment.
    const flying = (first || replay) && !reducedMotion && engineRef.current?.flyOver(true);
    startedRef.current = Boolean(flying);
    if (flying) return undefined;
    // A championship shows its card on every visit, as its entrance always did; other holes only the first time. With
    // no flight, a championship's card stands over the cup, so its opening view shows where the hole ends (R14).
    if (hole.world?.boss) engineRef.current?.holdOnCup?.(true);
    const timer = setTimeout(finish, first || replay || hole.world?.boss ? 2200 : 0);
    return () => clearTimeout(timer);
    // Once, when it opens.
  }, []);
  const seenSection = useRef(false);
  useEffect(() => {
    if (section !== null && section !== undefined) seenSection.current = true;
    else if (seenSection.current && startedRef.current) finish();
  }, [section, finish]);

  const sections = hole.sections || [];
  const place = hole.world?.provinceName ? `${hole.world.provinceName} · ` : "";
  return (
    <button
      type="button"
      onClick={finish}
      aria-label={t("flyoverSkipAria", lang)}
      data-testid="flyover"
      className="absolute inset-0 z-cover flex cursor-pointer flex-col items-center justify-between bg-transparent px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-left focus-visible:-outline-offset-[6px]"
    >
      <span className={cn("flex w-full max-w-sm flex-col items-center gap-1 rounded-key bg-ink px-5 py-4 text-center text-paper shadow-lip", !reducedMotion && "animate-pop-in")}>
        {eyebrow && <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-paper/80">{eyebrow}</span>}
        <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-gold">
          {hole.world?.boss ? t("entrancePresents", lang) : tf(first ? "flyoverFirst" : "flyoverAgain", lang, { place, par: hole.par })}
        </span>
        <span className="font-display text-key font-bold leading-tight">{hole.title || hole.name}</span>
        {sections.length > 0 && (
          <span className="mt-2 flex w-full flex-col gap-1.5">
            {sections.map((s, i) => (
              <span
                key={s.key || i}
                className={cn(
                  "flex items-center gap-3 rounded-tile px-3 py-1.5 text-left transition-colors",
                  section === i ? "bg-paper text-ink" : "bg-transparent text-paper/80",
                )}
              >
                <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-read font-bold", section === i ? "bg-gold text-ink" : "bg-paper/15")}>
                  {i + 1}
                </span>
                <span className="font-display text-read font-bold leading-tight">{t(pieceName(hole, s), lang)}</span>
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="flex flex-col items-center gap-2">
        <span className="rounded-full bg-gold px-3.5 py-1 text-fine font-extrabold uppercase tracking-[0.1em] text-ink shadow-lip">{t("flyoverLabel", lang)}</span>
        <Pill as="span" className="text-note shadow-lip">{t(click ? "flyoverSkipClick" : "flyoverSkip", lang)}</Pill>
      </span>
    </button>
  );
}
