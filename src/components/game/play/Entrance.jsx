import { useCallback, useEffect, useRef, useState } from "react";
import { SECTION_NAME } from "@/components/game/play/sections";
import { t, tf } from "@/lib/i18n";
import { useFinePointer } from "@/design/hooks";
import { cn } from "@/lib/utils";
import { soundFX } from "@/lib/sound";
import { Pill } from "@/design/primitives";
import { COLOR } from "@/design/tokens";

// A championship's entrance. First visit: the Ministry presents it, bunting drops, and the camera flies the
// lane from the cup back to the tee, stopping on each section as it is named (about six seconds; a tap
// skips). Later visits, and reduced motion: the card alone, for a moment, over the cup (R14, 2026-11-20).
const ENTRANCE_KEY = "puttlandia_entrance_seen";
function readSeen() {
  try {
    const seen = JSON.parse(window.localStorage.getItem(ENTRANCE_KEY) || "[]");
    return Array.isArray(seen) ? seen.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}
const SECTION_LINE = { moat: "entranceMoat", mill: "entranceMill", guard: "entranceGuard" };
const BUNTING = [COLOR.gold, COLOR.pop, COLOR.turf, "#93C5FD"];
export default function Entrance({ hole, engineRef, reducedMotion, lang, onDone }) {
  const click = useFinePointer();
  const [step, setStep] = useState(-1); // which section is being named (the far one first), -1 for none
  const id = hole.world.poiId;
  // Whether this player has seen this entrance before (kept on this device only; a convenience).
  const [first] = useState(() => !readSeen().includes(id));
  const doneRef = useRef(false);
  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    try {
      const seen = readSeen();
      if (!seen.includes(id)) window.localStorage.setItem(ENTRANCE_KEY, JSON.stringify([...seen, id].slice(-60)));
    } catch {
      // Not remembered: the full entrance plays again next time.
    }
    engineRef.current?.lookAlong(null);
    engineRef.current?.holdOnCup?.(false);
    onDone();
  }, [engineRef, onDone, id]);
  useEffect(() => {
    soundFX.playFanfare();
    const timers = [];
    if (first && !reducedMotion) {
      const order = [...hole.sections.keys()].reverse();
      order.forEach((i, n) => {
        timers.push(
          setTimeout(
            () => {
              setStep(i);
              engineRef.current?.lookAlong(hole.sections[i].centre);
            },
            900 + n * 1700,
          ),
        );
      });
      timers.push(setTimeout(finish, 900 + order.length * 1700 + 400));
    } else {
      // No fly along the lane: the card stands over the cup, so the opening view shows where the hole ends (R14).
      engineRef.current?.holdOnCup?.(true);
      timers.push(setTimeout(finish, 2200));
    }
    return () => timers.forEach(clearTimeout);
    // Once, when the hole opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const section = step >= 0 ? hole.sections[step] : null;
  return (
    <button
      type="button"
      onClick={finish}
      aria-label={t("entranceSkip", lang)}
      data-testid="entrance"
      className="absolute inset-0 z-cover flex cursor-pointer flex-col items-center justify-between bg-transparent px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-left focus-visible:-outline-offset-[6px]"
    >
      <span aria-hidden="true" className={cn("flex w-full justify-between", !reducedMotion && "animate-pop-in")}>
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="h-7 w-7" style={{ background: BUNTING[i % BUNTING.length], clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />
        ))}
      </span>
      <span className="flex w-full max-w-sm flex-col items-center gap-1 rounded-key bg-ink px-5 py-4 text-center text-paper shadow-lip">
        <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-gold">{t("entrancePresents", lang)}</span>
        <span className="font-display text-key font-bold leading-tight">{hole.title || hole.name}</span>
        <span className="text-note font-bold opacity-80">{tf("entranceSession", lang, { par: hole.par })}</span>
        {section && (
          <span key={section.key} className="mt-2 flex w-full items-center gap-3 rounded-control bg-paper px-3 py-2 text-left text-ink">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold font-display text-lg font-bold">{step + 1}</span>
            <span className="flex min-w-0 flex-col">
              <span className="font-display text-speech font-bold leading-tight">{t(SECTION_NAME[section.key], lang)}</span>
              <span className="text-fine font-bold text-dim">{t(SECTION_LINE[section.key], lang)}</span>
            </span>
          </span>
        )}
      </span>
      <Pill as="span" className="text-note uppercase tracking-[0.08em] shadow-lip">{t(click ? "entranceTapClick" : "entranceTap", lang)}</Pill>
    </button>
  );
}
