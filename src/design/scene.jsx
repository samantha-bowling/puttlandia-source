import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { TriangleAlert, WifiOff } from "lucide-react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSpokenLine } from "@/lib/voices";
import { COLOR } from "@/design/tokens";

// What is drawn by the page over a 3D scene. src/design/README.md says what to use when.

// How long a finished speech bubble takes to fade (its duration-300 class). Pass to useFadeOut.
export const SPEECH_FADE_MS = 300;

// What a tapped townsperson says, over their head. The engine moves it every frame through `bubbleRef`, so it starts
// hidden. The words are read out by the viewport's own live region, which is why this is aria-hidden.
// speaker: who is talking, so the town can tell a new speaker from the same one.
// `mark`: anything an optional layer pins to the bubble's top corner (the slot "speech.mark", with the speaker's key:
// Ministry Permits' heart when a friendship moves, src/rpg/ui/Moments.jsx). Decoration: the bubble is read out by the
// screen's own live region.
// `voice`: the speaker's person key, to say the line in their voice with its words typing in step (src/lib/voices.js;
// owner, 2026-11-18); `say`, the utterance (the same words said again start over). With no `voice` it shows at once.
// `kind`: what kind of line it is ("cheeky", "needle"), for how it is said.
export function SpeechBubble({ bubbleRef, testId, name, line, leaving, speaker, mark = null, voice = null, register = null, say = null, kind = null }) {
  const spoken = useSpokenLine(line, voice, { register, active: !leaving, say, kind });
  return (
    <div
      ref={bubbleRef}
      data-testid={testId}
      data-speaker={speaker}
      aria-hidden="true"
      style={{ visibility: "hidden" }}
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-bubble w-max max-w-[min(260px,72vw)] pb-2 transition-opacity duration-300 ease-out",
        leaving ? "opacity-0" : "opacity-100"
      )}
    >
      <div className="relative rounded-control bg-paper px-3.5 pb-2.5 pt-2 text-ink shadow-lip">
        <p className="font-display text-read font-bold leading-tight text-pop-deep">{name}</p>
        <p className="font-body text-speech font-bold leading-snug">
          <SpokenText text={line} shown={spoken.shown} />
        </p>
        <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-paper" />
        {mark && <span className="absolute -top-3 left-2">{mark}</span>}
      </div>
    </div>
  );
}

// A line typing in: the words said so far, and the rest held invisibly in place, so whatever holds the line keeps
// its size from the first word (a bubble the engine places every frame never jumps). Not for screen readers: give
// them the whole line elsewhere.
export function SpokenText({ text, shown }) {
  const line = String(text || "");
  if (shown >= line.length) return line;
  return (
    <>
      {line.slice(0, shown)}
      <span className="opacity-0">{line.slice(shown)}</span>
    </>
  );
}

// THE WAY TO SHOW SOMEONE SPEAKING on a card or sheet (docs/voices.md): their words, said aloud in their own voice as
// they type. `who` their person key (null: shown, not said); `say` changes to say the same words again; `reveal`
// false shows the words at once. Screen readers get the whole line once (`live` makes it a polite live region);
// the typing is for the eyes. `as` the element ("p" by default, "span" inside another), `className` its look.
// A screen that shows speech any other way fails tests/voices-guard.test.js unless it is listed as silent.
// Waiting for its turn (src/lib/voices.js, SpeakingTurns), a line whose words type shows three dots where they will be.
// `active` false shows the words whole and says nothing (a line already heard). Anything else (data-testid) is passed on.
export function Said({ who, text, say, reveal = true, active = true, live = false, as: As = "p", className, children, ...rest }) {
  const line = String(text || "");
  const spoken = useSpokenLine(line, line ? who : null, { say, reveal, active });
  const waiting = spoken.turn === "waiting" && spoken.shown === 0 && line.length > 0;
  // A tap on their words while they talk hushes the voice (the words go on), and whoever is waiting their turn is next.
  return (
    <As className={className} onClick={spoken.hush} {...rest} {...(live ? { "aria-live": "polite" } : {})}>
      {children}
      <span aria-hidden="true">
        {waiting && <span className="mr-1 tracking-[0.2em] text-dim">···</span>}
        <SpokenText text={line} shown={spoken.shown} />
      </span>
      <span className="sr-only">{line}</span>
    </As>
  );
}

// A person's photograph: their Polyfork citizen's portrait render (`body`), or `stand` (a place's tile) for a speaker
// with no figure, or a plain tile. A `body` that is one of the game's own portraits (src/rpg/portraits.js photoOf) is
// that picture, or the Polyfork stock photograph photoOf falls back to. Nothing else is taken as an address: a body id
// can come from a save (a citizen's, seen on a tour of someone's cottage), and must never point the page at another
// site (adversarial review, 2026-11-24); anything not a plain id draws no photograph.
const OWN_PORTRAIT = /^\/portraits\/[a-z0-9_-]{1,80}\.webp(\?v=[a-z0-9]{1,16})?$/i;
const STOCK_PHOTO = /^https:\/\/polyfork\.dev\/files\/[a-z0-9-]{1,80}\/renders\/hero\.png$/;
const BODY_ID = /^[a-z0-9-]{1,80}$/;
export function portraitOf(body) {
  if (!body || typeof body !== "string") return null;
  if (OWN_PORTRAIT.test(body) || STOCK_PHOTO.test(body)) return body;
  return BODY_ID.test(body) ? `https://polyfork.dev/files/${body}/renders/hero.png` : null;
}

function Portrait({ body, className }) {
  const src = portraitOf(body);
  if (!src) return null;
  return <img src={src} alt="" loading="lazy" className={cn("h-full w-full object-cover object-top", className)} onError={(event) => (event.currentTarget.style.visibility = "hidden")} />;
}

const SLIP_EDGE = { background: `repeating-linear-gradient(90deg, ${COLOR.pen} 0 18px, transparent 18px 26px, ${COLOR.popDeep} 26px 44px, transparent 44px 52px)` };

// THE COUNTER SLIP: anyone speaking at a counter (UI pass round 3, the owner 2026-11-18: every speaker at a counter;
// 2026-11-19: every keeper too). Letter paper with the pen-and-stamp edge, the speaker's photograph clipped to it, their
// name typed and their words in print. It only draws: the caller says the words (useSpokenLine) and hands over how many
// are `shown` and `onHush`, for a tap on them. Screen readers get the whole line at once.
//   body    the speaker's Polyfork citizen, for the photograph; `stand` is drawn in its place when there is none
//   photo   false when the photograph is elsewhere on the screen (a scene on a computer, beside the panel)
//   large   the words a size up (the panel on a computer)
export function CounterSlip({ body = null, stand = null, name, text, shown, onHush, photo = true, large = false, className, ...rest }) {
  const line = String(text || "");
  return (
    <div className={cn("relative flex items-start gap-3 overflow-hidden rounded-paper bg-letter px-3.5 pb-3 pt-3.5 text-left text-ink shadow-paper", large && "px-4 pb-3.5 pt-4", className)} {...rest}>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[5px] opacity-55" style={SLIP_EDGE} />
      {photo && (
        <span aria-hidden="true" className="relative mt-1 flex h-16 w-[58px] shrink-0 -rotate-3 items-center justify-center overflow-hidden border-[3px] border-white bg-tint-sand shadow-paper-low">
          {body ? <Portrait body={body} /> : stand}
        </span>
      )}
      {/* voice: said by the caller's useSpokenLine, which hands over `shown`; a tap on the words hushes the voice */}
      <p onClick={onHush} className="m-0 flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-mono text-fine font-semibold uppercase tracking-[0.08em] text-pop-deep">{name}</span>
        <span className={cn("font-news font-medium leading-snug [overflow-wrap:anywhere]", large ? "text-name" : "text-speech")}>
          <span aria-hidden="true">
            <SpokenText text={line} shown={shown ?? line.length} />
          </span>
          <span className="sr-only">{line}</span>
        </span>
      </p>
    </div>
  );
}

// Who is speaking, large, beside a scene's panel on a computer (the owner, 2026-11-19, direction A): their photograph
// pinned on the scrim with a name tag under it, or the place's own tile for the narrator and for a speaker with no
// figure. `name` and `place` are words; `stand` the place's tile.
// `faded`: kept up through a narrator's line, a little faded, so the picture never empties (the owner, 2026-11-23).
export function SpeakerPortrait({ body, name, place, stand, faded = false }) {
  if (!body) return <div className="flex flex-col items-center gap-4">{stand}</div>;
  return (
    <figure aria-hidden="true" data-testid="speaker-portrait" data-faded={faded ? "true" : undefined} className={cn("m-0 flex flex-col items-center transition-[opacity,filter] duration-300", faded && "opacity-70 saturate-50")}>
      <span className="block h-[400px] w-[320px] -rotate-2 overflow-hidden border-8 border-white bg-tint-sand shadow-paper-lift">
        <Portrait key={body} body={body} />
      </span>
      <figcaption className="relative -mt-6 flex rotate-[1.5deg] flex-col items-center gap-0.5 overflow-hidden rounded-paper bg-letter px-6 pb-3 pt-4 text-ink shadow-paper">
        <span className="absolute inset-x-0 top-0 h-[5px] opacity-55" style={SLIP_EDGE} />
        <span className="font-mono text-fine font-semibold uppercase tracking-[0.08em] text-pop-deep">{name}</span>
        {place && <span className="font-news text-read font-bold">{place}</span>}
      </figcaption>
    </figure>
  );
}

// Two locals chatting to each other, overheard: a small bubble of three dots over whoever is talking just now.
// No words: what they say to you is theirs to say when you tap them (src/dialogue/engine.js). Placed like the
// speech bubble, by the engine's labels (id "chat:<person key>"); the dots only bob with motion allowed.
export function ChatBubble({ bubbleRef, testId }) {
  return (
    <div ref={bubbleRef} data-testid={testId} aria-hidden="true" style={{ visibility: "hidden" }} className="pointer-events-none absolute left-0 top-0 z-bubble w-max pb-1.5">
      <div className="relative flex items-center gap-1 rounded-control bg-paper px-2.5 py-2 shadow-lip">
        {[0, 150, 300].map((delay) => (
          <span key={delay} style={{ animationDelay: `${delay}ms` }} className="h-1.5 w-1.5 rounded-full bg-ink motion-safe:animate-bounce" />
        ))}
        <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-paper" />
      </div>
    </div>
  );
}

// The 3D could not start: what happened, what usually fixes it, a key to try again and the way back to the menu (the
// screen's own top bar is not drawn when its 3D never started, and a game on a home screen has no browser Back). With
// no signal, the engine's code could not be fetched: it says that instead (docs/failure-and-day-two-review.md, F1).
// On the hole it sits under the HUD (underHud); elsewhere it covers the HUD.
export function EngineError({ lang, onRetry, underHud = false }) {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  // Whether this browser can draw 3D at all: only then is the advice about hardware acceleration the right advice.
  const [noGraphics] = useState(() => {
    try {
      const canvas = document.createElement("canvas");
      return !(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    } catch {
      return false;
    }
  });
  const Icon = offline ? WifiOff : TriangleAlert;
  return (
    <div role="alert" className={cn("absolute inset-0 flex flex-col items-center justify-center gap-4 bg-paper px-8 text-center text-ink", underHud ? "z-sign" : "z-hud")}>
      <Icon aria-hidden="true" className={cn("h-10 w-10", offline ? "text-dim" : "text-pop")} />
      <h2 className="font-display text-head font-bold">{t(offline ? "offlineTitle" : "hudEngineTitle", lang)}</h2>
      <p className="max-w-xs text-base font-bold text-dim">{t(offline ? "offlineBody" : noGraphics ? "hudEngineError" : "hudEngineFailed", lang)}</p>
      <button type="button" onClick={onRetry} className="btn btn-primary w-full max-w-xs">
        {t("hudRetry", lang)}
      </button>
      <Link to="/" className="btn btn-quiet">
        {t("backToMenu", lang)}
      </Link>
    </div>
  );
}

// The labels over a 3D scene (src/lib/sign-layout.js, placeSigns), measured and placed every frame by writing straight
// to each element: no React render per frame.
//
// Each label's full size, measured while it is full size (a pin cannot be measured), and whether it is a pin now.
export function measureLabels(list, els, sizes) {
  const out = [];
  for (const item of list) {
    const el = els.get(item.id);
    if (!el) continue;
    const pinned = el.dataset.pin === "true";
    if (!pinned) sizes.set(item.id, { w: el.offsetWidth, h: el.offsetHeight });
    const size = sizes.get(item.id) || { w: el.offsetWidth, h: el.offsetHeight };
    out.push({ ...item, width: size.w, height: size.h, pinned, cued: el.dataset.cued === "true" });
  }
  return out;
}

export function applyLabels(labels, els) {
  for (const { id, x, y, pin, shown } of labels) {
    const el = els.get(id);
    if (!el) continue;
    if (pin !== (el.dataset.pin === "true")) el.dataset.pin = pin ? "true" : "false";
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    el.style.visibility = shown ? "visible" : "hidden";
  }
}

// A sign over a building in Puttington or a district: its icon and name, shrinking to a round pin (data-pin, set by
// applyLabels) when it would land on a nearer one. The pin's tap area stays 44 px across. Its text size and padding
// come from the caller (className); `lead` goes before the icon (the activity cue), `children` after the name.
const PIN_BOX = {
  // Puttington: a 40 px pin, 2 px of extra tap area round it.
  large: "data-[pin=true]:h-10 data-[pin=true]:w-10 data-[pin=true]:before:-inset-[2px]",
  // The districts: a 34 px pin, 5 px round it.
  small: "data-[pin=true]:h-[34px] data-[pin=true]:w-[34px] data-[pin=true]:before:-inset-[5px]",
};

// `tone`: "sky" for a sign that is a view rather than a door (a district's best-view marker).
export function SceneSign({ signRef, id, text, icon: Icon, pressed, pin = "large", lead, tone, className, children, ...rest }) {
  return (
    <button
      type="button"
      ref={signRef}
      data-sign={id}
      data-pin="false"
      title={text}
      aria-pressed={pressed === undefined ? undefined : pressed}
      style={{ visibility: "hidden" }}
      className={cn(
        "btn group absolute left-0 top-0 z-sign h-11 whitespace-nowrap rounded-full font-semibold",
        "data-[pin=true]:z-pin data-[pin=true]:min-w-0 data-[pin=true]:gap-0 data-[pin=true]:px-0 data-[pin=true]:before:absolute data-[pin=true]:before:content-['']",
        PIN_BOX[pin],
        className,
        pressed ? "bg-gold shadow-lip-gold-sm" : tone === "sky" ? "bg-tint-sky shadow-board-sky" : "bg-white shadow-lip"
      )}
      {...rest}
    >
      {lead}
      {Icon && <Icon aria-hidden="true" size={16} strokeWidth={2.5} className="mr-0.5 shrink-0 group-data-[pin=true]:mr-0" />}
      <span className="truncate group-data-[pin=true]:sr-only">{text}</span>
      {children}
    </button>
  );
}
