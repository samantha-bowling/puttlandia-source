// The parts of a cinematic moment drawn over a 3D scene (docs/cinema.md): letterbox bars, a title card, and the layer
// that lets a tap or any key skip. The rules (src/lib/cinema.js): every moment can be skipped, Calm camera never
// animates (the global `.reduced-motion` class stops these animations, so each simply appears in its end state), and
// nothing here is ever under 44px to press or 12px to read.
import { useEffect } from "react";
import { Pill } from "@/design/primitives";

// Bars over the top and bottom of the screen, over the HUD. `on` slides them in; the hole-in-one's are these. Under Calm
// camera there are no bars at all (`calm`), as the hole in one has always done.
export function Letterbox({ on, calm = false, depth = "11dvh" }) {
  if (!on || calm) return null;
  return (
    <>
      <div aria-hidden="true" className="ace-bar-top pointer-events-none absolute inset-x-0 top-0 z-cover bg-ink" style={{ height: depth }} />
      <div aria-hidden="true" className="ace-bar-bottom pointer-events-none absolute inset-x-0 bottom-0 z-cover bg-ink" style={{ height: depth }} />
    </>
  );
}

// A title card. Three looks, one component:
//   "broadcast": a lower-third, as on a televised round (a hole's number, name and par, with the province's crest).
//   "storybook": centred, as a chapter heading in a storybook (a district's name the first time it is seen; a chapter
//                closed), over a soft scrim so white words read on a bright district. `place` is "high" (the
//                default) or "low" (the statue's unveiling, where the subject fills the top of the frame).
//   "sign":      a roadside sign on two posts (the map's border crossing): "Now entering", the name, a motto, a band
//                in the province's colour (`band`, a CSS colour from the province's palette).
// `eyebrow` is the small line above (Hole 7, Chapter Two, Now entering), `title` the big one, `sub` the line under
// (Par 3, Fondant Hills, the motto). `crest` is an optional node drawn beside a broadcast card. Words come from
// src/lib/strings.js.
// `seconds`: how long the card shows, fade included; pass the moment's own length (src/lib/cinema.js) so the fade ends
// as the moment does. The card is drawn for the eye only: say its words with `Announce`, which stays mounted.
export function TitleCard({ look = "broadcast", eyebrow, title, sub, crest = null, band = null, place = "high", seconds = null, className = "" }) {
  if (!title) return null;
  const timing = Number.isFinite(seconds) && seconds > 0 ? { animationDuration: `${seconds}s` } : undefined;
  if (look === "storybook") {
    const at = place === "low" ? "bottom-[max(7rem,calc(env(safe-area-inset-bottom)+6rem))]" : "top-[22dvh]";
    return (
      <div aria-hidden="true" style={timing} className={`cinema-card-story pointer-events-none absolute inset-x-0 ${at} z-cover flex justify-center px-6 ${className}`}>
        <div className="max-w-[34rem] rounded-card bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.42),rgba(0,0,0,0.18)_60%,transparent_80%)] px-8 py-5 text-center text-paper [text-shadow:0_2px_0_rgba(0,0,0,0.35)]">
          {eyebrow && <p className="text-note font-extrabold uppercase tracking-[0.18em]">{eyebrow}</p>}
          <p className="font-display text-page font-bold leading-tight">{title}</p>
          {sub && <p className="mt-1 text-read font-bold">{sub}</p>}
        </div>
      </div>
    );
  }
  if (look === "sign") {
    return (
      <div aria-hidden="true" style={timing} className={`cinema-card-sign pointer-events-none absolute inset-x-0 top-[48%] lg:top-[16%] z-cover flex justify-center px-5 ${className}`}>
        <div className="flex max-w-[26rem] flex-col items-center">
          <div className="overflow-hidden rounded-tile border-4 border-ink bg-paper text-center shadow-lip-ink">
            <div className="h-2" style={{ background: band || "currentColor" }} />
            <div className="px-6 py-2">
              {eyebrow && <p className="text-fine font-extrabold uppercase tracking-[0.18em] text-dim">{eyebrow}</p>}
              <p className="font-display text-title font-bold leading-tight text-ink">{title}</p>
              {sub && <p className="text-note font-bold text-ink">{sub}</p>}
            </div>
          </div>
          <div className="flex w-[60%] justify-between">
            <span className="block h-6 w-2 bg-ink" />
            <span className="block h-6 w-2 bg-ink" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" style={timing} className={`cinema-card-broadcast pointer-events-none absolute bottom-[max(6.5rem,calc(env(safe-area-inset-bottom)+5.5rem))] left-[max(1rem,env(safe-area-inset-left))] z-cover ${className}`}>
      <div className="flex items-stretch overflow-hidden rounded-tile bg-paper shadow-lip-ink">
        {crest && <div className="flex items-center bg-ink px-3 text-paper">{crest}</div>}
        <div className="px-4 py-2">
          {eyebrow && <p className="text-fine font-extrabold uppercase tracking-[0.14em] text-dim">{eyebrow}</p>}
          <p className="font-display text-head font-bold leading-tight text-ink">{title}</p>
          {sub && <p className="text-note font-bold text-ink">{sub}</p>}
        </div>
      </div>
    </div>
  );
}

// A polite live region that is always on the page, so a screen reader hears a moment's words when `text` changes (a
// region mounted with its words already inside is often not read). Keep one mounted per screen; pass "" between moments.
export function Announce({ text = "" }) {
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  );
}

// What skips a moment. Two forms:
//   "screen" (the default): the whole screen is a key, with a hint pill at its foot, and any key on the keyboard skips
//            too. For moments that stop play (the ace's parade, a replay, an establishing shot). It takes every tap, and
//            the key still reaches the game, as the ace's always has.
//   "pill":  only the hint pill is a key (44px), at the foot of the screen; no keyboard listener. For moments that
//            play while the player can still act (the championship's stakes, the hole card), so aiming is never
//            blocked and no key does two things.
// `label` names it for screen readers; `hint` is shown (leave it out for the first second, as the ace's drop does; a
// pill always shows one).
export function SkipLayer({ onSkip, label, hint = null, active = true, form = "screen" }) {
  const listens = active && form === "screen" && Boolean(onSkip);
  useEffect(() => {
    if (!listens) return undefined;
    const onKey = () => onSkip();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listens, onSkip]);
  if (!active) return null;
  if (form === "pill") {
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-tap flex justify-center pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={onSkip} aria-label={label} className="pointer-events-auto min-h-[44px] cursor-pointer rounded-full bg-transparent p-0">
          <Pill as="span" className="text-note uppercase tracking-[0.08em] shadow-lip">
            {hint || label}
          </Pill>
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onSkip}
      aria-label={label}
      className="absolute inset-0 z-tap flex cursor-pointer items-end justify-center bg-transparent pb-[max(1.5rem,env(safe-area-inset-bottom))] focus-visible:-outline-offset-[6px]"
    >
      {hint && (
        <Pill as="span" className="pointer-events-none text-note uppercase tracking-[0.08em] shadow-lip">
          {hint}
        </Pill>
      )}
    </button>
  );
}
