import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crown, Flame, Star } from "lucide-react";
import { tallyAt, tallyBeats, tallyPlan } from "@/lib/tally";
import { soundFX } from "@/lib/sound";
import { BUZZ, buzz } from "@/lib/haptics";

// The result sheet's tally (src/lib/tally.js; owner, 2026-11-16): the round's coins, streak and stars counted up
// once the sheet is up, with a tick, a clink as each lands, and each star landing in turn. A tap on the card skips to
// the end. Calm (reduced motion) shows the final numbers at once, with no sounds. A screen reader hears the final
// numbers from the start: what moves is hidden from it.

// `round`: what tallyPlan takes. `run`: the sheet is open. Returns the numbers on screen, and `skip()`.
export function useTally(round, { run, calm }) {
  const plan = useMemo(() => tallyPlan(round), [round]);
  const [t, setT] = useState(calm ? Infinity : 0);
  const clock = useRef({ start: null, last: 0, tick: 0, raf: 0, skipped: false, plan });
  // A new round on the same sheet (the next hole, straight on): the count starts again.
  if (clock.current.plan !== plan) {
    clock.current = { start: null, last: 0, tick: 0, raf: 0, skipped: false, plan };
    if (t !== (calm ? Infinity : 0)) setT(calm ? Infinity : 0);
  }

  useEffect(() => {
    if (calm) {
      setT(Infinity);
      return undefined;
    }
    if (!run || clock.current.skipped) return undefined;
    const c = clock.current;
    const frame = (now) => {
      if (c.start === null) c.start = now - c.last;
      const at = now - c.start;
      // A coin's tick as the count runs: every change of number, never closer than 55 ms.
      if (plan.coins > 0 && at > plan.coinsAt && at < plan.coinsAt + plan.coinsFor && now - c.tick >= 55) {
        const shown = tallyAt(plan, at).coins;
        if (shown !== tallyAt(plan, c.last).coins) {
          soundFX.playTally((at - plan.coinsAt) / plan.coinsFor);
          c.tick = now;
        }
      }
      for (const beat of tallyBeats(plan, c.last, at)) {
        if (beat.kind === "land") soundFX.playTallyLand();
        if (beat.kind === "streak") soundFX.playStreakUp();
        if (beat.kind === "star") {
          soundFX.playStar(beat.i, beat.fresh);
          buzz(beat.fresh ? BUZZ.rosette : BUZZ.tally);
        }
        if (beat.kind === "crown") {
          soundFX.playPaper("stamp");
          buzz(BUZZ.stamp);
        }
      }
      c.last = at;
      setT(at);
      if (at < plan.end) c.raf = requestAnimationFrame(frame);
    };
    c.raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(c.raf);
      // Paused (the sheet set aside): it picks up where it was.
      c.start = null;
    };
  }, [plan, run, calm]);

  const skip = useCallback(() => {
    cancelAnimationFrame(clock.current.raf);
    clock.current.skipped = true;
    setT(Infinity);
  }, []);

  // A tap or a key anywhere while it counts: straight to the end.
  const counting = run && !calm && t !== Infinity && t < plan.end;
  useEffect(() => {
    if (!counting) return undefined;
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [counting, skip]);

  return { ...tallyAt(plan, t), plan, skip, still: calm || t === Infinity };
}

// One of the sheet's three numbers, counting. `final` is what a screen reader hears; `value` is what shows now.
// `landed` gives it a bump and a gold glow that settles to a thin gold edge; `float` rises over it once (a day added: "+1").
export function TallyChip({ value, final, label, landed, still, float = null, icon = null, testid }) {
  return (
    <div
      data-testid={testid}
      className={`surface relative flex flex-col items-center gap-0.5 px-1.5 py-3 text-center ${landed && !still ? "animate-tally-land" : ""}`}
    >
      <span className="sr-only">{`${final} ${label}`}</span>
      <span aria-hidden="true" className="flex items-center gap-1 whitespace-nowrap font-display text-xl font-bold leading-tight tabular-nums roomy:text-2xl">
        {icon}
        {value}
      </span>
      <span aria-hidden="true" className="text-xs font-extrabold text-dim">
        {label}
      </span>
      {float && !still && (
        <span aria-hidden="true" className="pointer-events-none absolute -top-2 right-2 animate-tally-float rounded-full bg-gold px-2 py-0.5 font-display text-note font-bold text-ink">
          {float}
        </span>
      )}
    </div>
  );
}

// The streak's flame: lit once the streak has landed (and still when there is one to show).
export function StreakFlame({ lit }) {
  return <Flame aria-hidden="true" size={18} strokeWidth={2.4} className={lit ? "fill-gold text-ink" : "text-dim"} />;
}

// A star of the hole's row: empty until its moment, then landing, with a burst of rays (a bigger one if it is new).
export function TallyStar({ earned, shown, fresh, still, label }) {
  const lit = earned && shown;
  return (
    <span className="flex flex-col items-center gap-1">
      <span className="relative flex h-[38px] w-[38px] items-center justify-center">
        {/* The empty star stays underneath, so the row never jumps. */}
        <Star aria-hidden="true" size={38} strokeWidth={1.8} className="absolute fill-white text-[#8C88AD]" />
        {lit && (
          <Star aria-hidden="true" size={38} strokeWidth={1.8} className={`absolute fill-gold text-ink ${still ? "" : "animate-star-pop"}`} />
        )}
        {lit && !still && <Burst big={fresh} />}
      </span>
      <span className={`text-xs font-extrabold transition-colors duration-300 ${lit ? "" : "text-dim"}`}>{label}</span>
    </span>
  );
}

export function TallyCrown({ aced, shown, still, label }) {
  const lit = aced && shown;
  return (
    <span className="flex flex-col items-center gap-1">
      <span className="relative flex h-[38px] w-[38px] items-center justify-center">
        <span
          className={`flex h-[38px] w-[38px] items-center justify-center rounded-full ${
            lit ? `bg-gold text-ink ${still ? "" : "animate-crown-stamp"}` : "border-2 border-dashed border-dim text-dim"
          }`}
        >
          <Crown aria-hidden="true" size={20} strokeWidth={2.2} />
        </span>
        {lit && !still && <Burst big />}
      </span>
      <span className={`text-xs font-extrabold ${lit ? "" : "text-dim"}`}>{label}</span>
    </span>
  );
}

// Eight rays flung out from a star as it lands (twelve, and further, for a new one).
function Burst({ big }) {
  const n = big ? 12 : 8;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${(360 / n) * i}deg)` }}>
          <span
            className={`absolute -left-[1.5px] block w-[3px] rounded-full ${i % 2 ? "bg-pop" : "bg-gold"} ${big ? "animate-star-ray-big" : "animate-star-ray"}`}
            style={{ height: big ? 9 : 7 }}
          />
        </span>
      ))}
    </span>
  );
}
