import { useCallback, useEffect, useRef, useState } from "react";
import { CitizenPicker, LineupTags, useCitizenChoice } from "@/components/game/CitizenPicker";
import { SkipLayer } from "@/design/cinema";
import { t } from "@/lib/i18n";

// How long the granted passport stays before the hole carries on by itself (the gold key goes at once).
export const CARRY_ON_MS = 1500;

// The papers at the cup: after the entry hole (sunk, aced or waved through by the clerk), and for a newcomer who
// arrived by a challenge link. The hole engine walks three applicants in from beyond the back board and the camera eases
// round to them (src/game/engine.js `showLineup`, src/game/lineup.js); a tap or any key skips straight to them standing
// there; Calm camera and reduced motion cut there with no walk. The dock is the one picker (CitizenPicker), over a
// light paper scrim.
//   engineRef  the hole engine
//   events     a ref the play screen's engine handlers forward `lineup` and `lineupTags` to
//   arrival    "ace" | "strokes" | "waved" | "challenge", with `strokes`
//   current    the player's name now, if they have one, offered first (only a player with no citizen is shown the
//              lineup, but a name is never replaced by surprise)
//   onDone     where the gold key (and the wait after granting) leads: called once, whichever comes first
//   onward     the gold key's words once granted (a key in strings.js), saying where it goes
export default function CupLineup({ engineRef, events, seed, current = null, arrival, strokes, calm, lang, onDone, onward = "arrivalOnward" }) {
  const choice = useCitizenChoice({ seed, current });
  const { applicants, picked, setPicked, granted } = choice;
  const [walking, setWalking] = useState(!calm);
  const tagsTo = useRef(null);
  const dockRef = useRef(null);

  // The engine's word on the walk, and the tags' places every frame.
  useEffect(() => {
    events.current = {
      state: (state) => setWalking(Boolean(state?.walking)),
      tags: (labels) => tagsTo.current?.(labels),
    };
    return () => {
      events.current = null;
    };
  }, [events]);
  const listen = useCallback((fn) => {
    tagsTo.current = fn;
    return () => {
      if (tagsTo.current === fn) tagsTo.current = null;
    };
  }, []);

  // The applicants into the scene (again for "Three more", standing in place), the pick, and the one granted.
  useEffect(() => {
    engineRef.current?.showLineup(applicants, { walk: !calm });
  }, [engineRef, applicants, calm]);
  useEffect(() => {
    engineRef.current?.selectApplicant(picked);
  }, [engineRef, applicants, picked]);
  useEffect(() => {
    if (granted) engineRef.current?.featureApplicant(granted.index);
  }, [engineRef, granted]);
  useEffect(() => () => engineRef.current?.clearLineup(), [engineRef]);
  // The paper wash behind the applicants (src/game/lineup.js), fading in with the dock, so the walk-in is seen at full
  // colour, and lighter once granted. Under reduced motion it is simply on.
  useEffect(() => {
    engineRef.current?.setLineupScrim(walking ? 0 : granted ? 0.35 : 0.55);
  }, [engineRef, walking, granted, applicants]);

  // Keep the row clear of the dock: under it on a phone, beside it on a computer (where it sits at the lower left).
  useEffect(() => {
    const report = () => {
      const dock = dockRef.current?.getBoundingClientRect();
      if (!dock) return;
      const beside = dock.top > 0 && window.innerHeight - dock.bottom > 8 && dock.right < window.innerWidth * 0.5;
      engineRef.current?.setLineupInsets(beside ? { top: 24, bottom: 0, left: Math.round(dock.right) } : { top: 24, bottom: Math.round(window.innerHeight - dock.top) });
    };
    report();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(report) : null;
    if (observer && dockRef.current) observer.observe(dockRef.current);
    window.addEventListener("resize", report);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("resize", report);
    };
  }, [engineRef, walking, granted]);

  // Granted: on by itself after a moment, or at once by the gold key; only ever once (review of 2026-11-28, E).
  const left = useRef(false);
  const timer = useRef(null);
  const leave = useCallback(() => {
    clearTimeout(timer.current);
    if (left.current) return;
    left.current = true;
    onDone();
  }, [onDone]);
  useEffect(() => {
    if (!granted) return undefined;
    timer.current = setTimeout(leave, CARRY_ON_MS);
    return () => clearTimeout(timer.current);
  }, [granted, leave]);

  const skip = useCallback(() => {
    engineRef.current?.skipLineup();
    setWalking(false);
  }, [engineRef]);

  // A tap in the scene picks the applicant nearest it (the tags are real buttons, for keys and screen readers).
  const tapScene = (event) => {
    if (granted) return;
    const index = engineRef.current?.pickApplicant(event.clientX, event.clientY) ?? -1;
    if (index >= 0) setPicked(index);
  };

  return (
    <div data-testid="cup-lineup" className="absolute inset-0">
      {/* Taps on the scene pick whoever is nearest. The paper wash itself is drawn by the engine, behind the applicants. */}
      <div aria-hidden="true" onClick={tapScene} className="absolute inset-0 z-sign" />
      <div className="pointer-events-none absolute inset-0 z-sign">
        <LineupTags applicants={applicants} picked={picked} onPick={setPicked} listen={listen} hidden={Boolean(granted) || walking} lang={lang} />
      </div>
      {!walking && <CitizenPicker ref={dockRef} choice={choice} place="hole" arrival={arrival} strokes={strokes} onOnward={leave} onwardLabel={onward} lang={lang} />}
      <SkipLayer active={walking} onSkip={skip} label={t("cinemaSkip", lang)} />
    </div>
  );
}
