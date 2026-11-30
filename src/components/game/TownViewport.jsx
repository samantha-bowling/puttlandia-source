import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Slot } from "@/lib/slots";
import ActivityCue from "@/components/game/ActivityCue";
import { useFadeOut, useLatest, usePerfFlag } from "@/design/hooks";
import { CountBadge } from "@/design/primitives";
import { EngineError, SPEECH_FADE_MS, SceneSign, SpeechBubble, applyLabels, measureLabels } from "@/design/scene";
import LoadingCurtain from "@/components/game/LoadingCurtain";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { LINEUP_TAG } from "@/components/game/CitizenPicker";
import { createSignSettle, placeSigns } from "@/lib/sign-layout";
import { useSettings } from "@/lib/settings";
import { useEngineStart, useEngineState } from "@/design/engine-start";
import { PadGlyph } from "@/design/pad";
import { WalkStick, paintStick } from "@/design/walk-stick";
import { usePad } from "@/lib/use-pad";


// Mounts Puttington's town square. Everything inside it is rendered with three.js (WebGL) by
// src/game/town.js; this wrapper starts the engine, hands it the citizen (or the applicants to choose
// between), and keeps the signs where the engine says they belong.
//
// `signs` are the only DOM drawn over the scene: real buttons, so they work with a keyboard and a screen
// reader, each pinned to a point in the 3D world. The engine reports where every frame, and this writes it
// straight to the element's style: no React render per frame.
//   signs: [{ id: "building:records" | "applicant:0", text, icon?, badge?: { text, tone: "pop" | "soft" }, ariaLabel?, pressed?, compact?, onClick }]
//   bubble: { name, line } | null: what the tapped townsperson is saying, pinned over their head
//   today:  { event, colours: { wall, accent, flag } }: what today's hole lends the square (as in the key art)
//   insets: { top, bottom, keepOut }: pixels the screen's own header and bottom buttons cover, and boxes of keys below
//   the header (the legend key). Signs stay between the first two and off the boxes.
//   statue: { citizen, stars } once the player has a hole in one: their citizen in gold by the fountain
//   start:  "plot" to come in at the plot behind the golf ball (out of the player's cottage); a building's id to come
//           in at its door (back from a screen it led to); the fountain otherwise
//   ownHome: whether the plot behind the golf ball is the player's cottage (Ministry Permits): its "To let" board
//            comes down
// Icons are how the square is read now, so they are a little bigger than the pins a crowded sign used to shrink to.
const TOWN_PIN = 40;

export default function TownViewport({
  citizen,
  // A cinematic moment has the screen (docs/cinema.md): the stick steps back (the screen passes no signs).
  cinema = false,
  applicants,
  featured = -1,
  // "choosing" | "light" | null: a paper wash over the square behind the applicants, while a citizen is chosen.
  scrim = null,
  selected = -1,
  signs = [],
  bubble = null,
  today,
  accessibility,
  lang = "en",
  className,
  handlers,
  engineRef,
  onStatus,
  onCovered,
  insets,
  statue = null,
  cue = null,
  ownHome = false,
  start = null,
}) {
  const mountRef = useRef(null);
  const signEls = useRef(new Map());
  // Each sign's full size, measured while it is full size (a pinned sign cannot be measured).
  const signSizes = useRef(new Map());
  const bubbleShift = useRef(null); // how far the speech bubble was moved off the signs last frame
  // Loading, ready or error; what the loading curtain shows (whether three.js and the engine have arrived, and the
  // models' own count); and the engine once it is made.
  const engineState = useEngineState();
  const { status, steps, assets, localEngine } = engineState;
  // The signs wait for the loading curtain to go and the camera to settle (mobile sweep #6), then fade in, once.
  const coveredRef = useRef(true);
  const settleRef = useRef(null);
  if (!settleRef.current) settleRef.current = createSignSettle();
  const [signsUp, setSignsUp] = useState(false);
  const signsUpRef = useLatest(signsUp);
  const onCoveredRef = useLatest(onCovered);
  const covering = useRef((covered) => {
    coveredRef.current = covered;
    onCoveredRef.current?.(covered);
  }).current;
  // The bubble on screen: the line being said, or the last one while it fades out (SPEECH_FADE_MS) once
  // the townsperson has finished. A new line replaces it at once.
  const shown = useFadeOut(bubble, SPEECH_FADE_MS); // { value, leaving }

  // The newest callbacks, without restarting the engine every time a parent re-renders.
  const handlersRef = useLatest(handlers);
  const onStatusRef = useLatest(onStatus);
  const insetsRef = useLatest(insets);
  // Signs that stay icons unless the mouse or keyboard is on them, and the one that is.
  const quietRef = useRef(new Set());
  const hoverRef = useRef(null);
  useEffect(() => {
    quietRef.current = new Set(signs.filter((sign) => sign.quiet).map((sign) => sign.id));
  });

  useEffect(() => {
    const canvas = localEngine.current?.canvas;
    if (canvas) canvas.setAttribute("aria-label", t("townCanvasLabel", lang));
  }, [lang, status]);

  const { reducedMotion = false, highContrast = false } = accessibility || {};
  const perf = usePerfFlag();
  const { graphics, townView } = useSettings();
  const quality = graphics || "auto";
  // The thumbstick (src/game/walk-input.js): drawn here, straight to the element's style as the engine says.
  // A faint ring at rest shows it is there, on a touch screen at street level or through the eyes.
  const stickRef = useRef(null);
  const stickRestRef = useRef(null);
  const [viewKind, setViewKind] = useState(townView);
  useEffect(() => setViewKind(townView), [townView]);
  // A controller in hand, and the sign whose door its A would go in at (src/game/town.js noteAhead).
  const pad = usePad();
  const [ahead, setAhead] = useState(null);
  const [touch] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  // The player's view of the square (Settings, or the view key): read at the start, then changed in place.
  const viewRef = useRef(townView);
  viewRef.current = townView;
  const event = today?.event;
  const wall = today?.colours?.wall;
  const accent = today?.colours?.accent;
  const flag = today?.colours?.flag;
  // Who is out in town today is read when the engine starts, without restarting it if a parent re-renders.
  const residentsRef = useRef(today?.residents);
  residentsRef.current = today?.residents;
  const chronicleRef = useRef(today?.chronicle);
  chronicleRef.current = today?.chronicle;
  const weatherRef = useRef(today?.weather);
  weatherRef.current = today?.weather;
  // Words painted into the scene itself (the board on the road arch), in the player's language.
  const archText = t("townArch", lang);
  const archBackText = t("townArchBack", lang);

  useEngineStart(
    engineState,
    {
      mountRef,
      engineRef,
      onStatus: (next) => onStatusRef.current?.(next),
      load: () => import("@/game/town"),
      failure: "[puttlandia] The town square failed to start",
      create: ({ THREE, module: { createTownEngine }, container, live }) => {
        const call = (name, ...args) => handlersRef.current?.[name]?.(...args);

        const engine = createTownEngine({
          THREE,
          container,
          accessibility: { reducedMotion, highContrast },
          quality,
          today: { event, colours: wall ? { wall, accent, flag } : undefined, residents: residentsRef.current || [], chronicle: chronicleRef.current, weather: weatherRef.current },
          labels: { arch: archText, archBack: archBackText },
          start,
          view: viewRef.current,
          handlers: {
            arrive: (id) => call("arrive", id),
            walked: () => call("walked"),
            moving: (moving) => call("moving", moving),
            applicant: (index) => call("applicant", index),
            talk: (key) => call("talk", key),
            ball: (id) => call("ball", id),
            camera: (state) => call("camera", state),
            view: (kind) => {
              setViewKind(kind);
              call("view", kind);
            },
            stick: (state) => paintStick(stickRef.current, stickRestRef.current, state),
            ahead: (sign) => setAhead(sign),
            // A layer's errands (src/lib/scene-errands.js): a walk to a story place ended, a placed thing tapped.
            reached: (spot) => call("reached", spot),
            placed: (id, source) => call("placed", id, source),
            assets: (progress) => {
              live.setAssets(progress);
              call("assets", progress);
            },
            labels: (list) => {
              if (!signsUpRef.current && settleRef.current(list, performance.now(), coveredRef.current)) setSignsUp(true);
              // A new speaker starts over their own head, not where the last one's bubble was.
              const speaker = signEls.current.get("talk")?.dataset.speaker || "";
              const last = bubbleShift.current?.speaker === speaker ? bubbleShift.current : null;
              const { labels, bubbleMove } = placeSigns(
                measureLabels(list, signEls.current, signSizes.current),
                { width: container.clientWidth, height: container.clientHeight, top: insetsRef.current?.top || 0, bottom: insetsRef.current?.bottom || 0, keepOut: insetsRef.current?.keepOut || [] },
                { pinSize: TOWN_PIN, quiet: quietRef.current, hovered: hoverRef.current, bubble: true, lastBubble: last }
              );
              bubbleShift.current = bubbleMove && { ...bubbleMove, speaker };
              applyLabels(labels, signEls.current);
            },
          },
        });
        live.made(engine);
        // Console handle for inspection and automated checks. Development builds only.
        if (import.meta.env.DEV) {
          window.town = {
            getState: () => engine.getState(),
            walkTo: (x, z) => engine.walkTo({ x, z }),
            walkToBuilding: (id) => engine.walkToBuilding(id),
            arriveAt: (id) => engine.arriveAt(id),
            talkTo: (key) => engine.talkTo(key),
            walkToBall: () => engine.walkToBall(),
            turnCamera: (radians) => engine.turnCamera(radians),
            zoomCamera: (factor) => engine.zoomCamera(factor),
            recenterCamera: () => engine.recenterCamera(),
            setView: (view) => engine.setView(view),
            // A layer's errands (Ministry Permits, step 0), for checking by hand.
            setPlaced: (list) => engine.setPlaced(list),
            sitAt: (spot) => engine.sitAt(spot),
            frameSpot: (spot, kind) => engine.frameSpot(spot, kind),
            boundsOf: (id) => engine.boundsOf(id),
          };
        }
        return engine;
      },
    },
    [reducedMotion, highContrast, quality, event, wall, accent, flag, archText, archBackText]
  );

  // Who is in the square: the applicants while the player is choosing, otherwise their citizen.
  const citizenId = citizen?.id;
  const citizenWear = citizen?.wear ? citizen.wear.join(",") : "";
  const applicantIds = applicants ? applicants.map((entry) => entry.id).join(",") : "";
  // Two effects, so a citizen granted while the lineup still stands (the chosen one front and centre) does not line the
  // applicants up again.
  useEffect(() => {
    const engine = localEngine.current;
    if (status !== "ready" || !engine) return;
    if (citizen) engine.setCitizen(citizen);
    // The id (and what the citizen wears) say everything that matters about `citizen`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, citizenId, citizenWear]);
  useEffect(() => {
    const engine = localEngine.current;
    if (status !== "ready" || !engine) return;
    if (applicants) engine.showApplicants(applicants);
    else engine.endChoosing();
    // The ids say everything that matters about `applicants`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, applicantIds]);

  // Another view, chosen while in the square.
  useEffect(() => {
    const engine = localEngine.current;
    if (status === "ready" && engine) engine.setView(townView);
  }, [status, townView]);

  // The plot's board comes down once the cottage is the player's.
  useEffect(() => {
    const engine = localEngine.current;
    if (status === "ready" && engine) engine.setOwnHome(ownHome);
  }, [status, ownHome]);

  // The arrow goes to whichever place is next.
  useEffect(() => {
    const engine = localEngine.current;
    if (status === "ready" && engine) engine.setCue(cue);
  }, [status, cue]);

  // The statue goes up (or changes, or gains a star) as the player's save says.
  const statueId = statue?.citizen?.id || "";
  const statueStars = statue?.stars || 0;
  const statueCrown = statue?.crown || "";
  useEffect(() => {
    const engine = localEngine.current;
    if (status !== "ready" || !engine) return;
    engine.setStatue(statueId ? { citizen: statue.citizen, stars: statueStars, crown: statueCrown || null } : null);
    // The id, the count and the crown say everything that matters about `statue`.
  }, [status, statueId, statueStars, statueCrown]);

  useEffect(() => {
    const engine = localEngine.current;
    if (status === "ready" && engine && applicants && selected >= 0) engine.selectApplicant(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, selected, applicantIds]);

  // The paper wash behind the applicants, drawn by the engine between the square and them (src/game/lineup.js).
  useEffect(() => {
    const engine = localEngine.current;
    if (status === "ready" && engine) engine.setChooserScrim?.(scrim === "light" ? 0.35 : scrim ? 0.55 : 0);
  }, [status, scrim]);

  // Citizenship granted: the chosen one front and centre (src/game/lineup.js).
  useEffect(() => {
    const engine = localEngine.current;
    if (status === "ready" && engine && applicants && featured >= 0) engine.featureApplicant(featured);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, featured, applicantIds]);

  return (
    <div className={cn("relative select-none overflow-hidden", className)}>
      {/* three.js mounts its WebGL canvas here. */}
      <div ref={mountRef} data-testid="three-town-mount" className="absolute inset-0" />

      {status === "ready" && (
        // Held back (inert and see-through) until the curtain has gone and the camera has settled; then they fade in.
        <div inert={!signsUp} className={cn("pointer-events-none absolute inset-0 [&>*]:pointer-events-auto", signsUp ? "animate-fade-in" : "opacity-0")}>
        {signs.map((sign) => (
          <SceneSign
            key={sign.id}
            signRef={(el) => {
              if (el) signEls.current.set(sign.id, el);
              else signEls.current.delete(sign.id);
            }}
            id={sign.id}
            text={sign.text}
            icon={sign.icon}
            pressed={sign.pressed}
            data-cued={sign.cue ? "true" : undefined}
            aria-label={sign.ariaLabel}
            onClick={sign.onClick}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") hoverRef.current = sign.id;
            }}
            onPointerLeave={() => {
              if (hoverRef.current === sign.id) hoverRef.current = null;
            }}
            onFocus={(event) => {
              if (event.target.matches(":focus-visible")) hoverRef.current = sign.id;
            }}
            onBlur={() => {
              if (hoverRef.current === sign.id) hoverRef.current = null;
            }}
            // Three name tags share the width of a phone: smaller, and a long name wraps to a second line (LINEUP_TAG).
            className={sign.compact ? LINEUP_TAG : "px-3 text-read roomy:px-3.5"}
            lead={
              (sign.cue || (pad.active && ahead === sign.id)) && (
                <>
                  {/* With a controller in hand, the door A would go in at (src/design/pad.jsx; owner, 2026-11-24). */}
                  {pad.active && ahead === sign.id && <PadGlyph button="a" family={pad.family} className="-ml-1 mr-1" />}
                  {sign.cue && <ActivityCue onDismiss={sign.onDismissCue} dismissLabel={t("close", lang)} />}
                </>
              )
            }
          >
            {/* A pin with no icon is a pink dot; one with something waiting has a pink spot on its edge. */}
            {!sign.icon && <span aria-hidden="true" className="hidden h-2.5 w-2.5 rounded-full bg-pop group-data-[pin=true]:block" />}
            {sign.badge && (
              <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 hidden h-3 w-3 rounded-full border-2 border-white bg-pop group-data-[pin=true]:block" />
            )}
            {/* Walking there already: tapping the sign again goes straight in (owner, 2026-11-16). */}
            {sign.goIn && (
              <span aria-hidden="true" className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-gold px-2 py-0.5 text-note font-extrabold text-ink group-data-[pin=true]:hidden">
                {t("townGoIn", lang)}
                <ArrowRight size={14} strokeWidth={3} />
              </span>
            )}
            {/* What is waiting inside, on the sign itself: a count on pink, or how far along on paper. */}
            {sign.badge && !sign.goIn && (
              <CountBadge aria-hidden="true" tone={sign.badge.tone === "pop" ? "pop" : "mint"} className="ml-0.5 group-data-[pin=true]:hidden">
                {sign.badge.text}
              </CountBadge>
            )}
          </SceneSign>
        ))}
        </div>
      )}

      {/* What a tapped townsperson says: pinned over their head, gone by itself, and read out by the live region. */}
      {status === "ready" && shown && (
        <SpeechBubble
          bubbleRef={(el) => {
            if (el) signEls.current.set("talk", el);
            else signEls.current.delete("talk");
          }}
          testId="town-bubble"
          speaker={shown.value.name}
          name={shown.value.name}
          line={shown.value.line}
          leaving={shown.leaving}
          mark={shown.value.person ? <Slot name="speech.mark" person={shown.value.person} /> : null}
          voice={shown.value.person || null}
          say={shown.value}
          kind={shown.value.kind || null}
        />
      )}
      <p aria-live="polite" className="sr-only">
        {bubble ? `${bubble.name}: ${bubble.line}` : ""}
      </p>

      {status === "ready" && touch && !cinema && <WalkStick stickRef={stickRef} restRef={stickRestRef} resting={signsUp && !applicants && viewKind !== "overhead"} />}

      {perf && status === "ready" && <TownPerfReadout engineRef={localEngine} />}

      <LoadingCurtain
        status={status}
        steps={steps}
        assets={assets}
        heading={t("townLoading", lang)}
        eyebrow={t("townName", lang)}
        lang={lang}
        reducedMotion={reducedMotion}
        onCovered={covering}
      />

      {status === "error" && <EngineError lang={lang} onRetry={engineState.retry} />}
    </div>
  );
}

// The developer's readout (`?perf=1`, docs/world-map-mobile.md): frames per second as the page draws them, the
// engine's draw calls and triangles, and how many of the town's models have arrived. For checking a real phone with the
// real models; nothing in the game links to it.
function TownPerfReadout({ engineRef }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    let frames = 0;
    let raf = requestAnimationFrame(function tick() {
      frames += 1;
      raf = requestAnimationFrame(tick);
    });
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const fps = Math.round((frames * 1000) / (now - last));
      frames = 0;
      last = now;
      const engine = engineRef.current?.getState?.();
      setState(engine ? { fps, ...engine } : null);
    }, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(id);
    };
  }, [engineRef]);
  if (!state) return null;
  const k = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[calc(env(safe-area-inset-top)+76px)] z-cover -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink/80 px-2 py-1 font-mono text-fine leading-tight text-paper">
      <div>{state.fps} fps</div>
      <div>
        {state.drawCalls} calls · {k(state.triangles)} tris · {state.merged} merged
      </div>
      <div>
        models {state.assets?.loaded ?? 0}/{state.assets?.total ?? 0} · {state.assets?.failed ?? 0} stand-ins
      </div>
    </div>
  );
}
