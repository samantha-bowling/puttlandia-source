import { useEffect, useRef, useState } from "react";
import { Slot } from "@/lib/slots";
import LoadingCurtain from "@/components/game/LoadingCurtain";
import { useFadeOut, useLatest } from "@/design/hooks";
import { ChatBubble, EngineError, SPEECH_FADE_MS, SceneSign, SpeechBubble, applyLabels, measureLabels } from "@/design/scene";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PIN_SIZE, placeSigns } from "@/lib/sign-layout";
import { useSettings } from "@/lib/settings";
import { useEngineStart, useEngineState } from "@/design/engine-start";
import { PadGlyph } from "@/design/pad";
import { WalkStick, paintStick } from "@/design/walk-stick";
import { usePad } from "@/lib/use-pad";

// Mounts a walkable district (src/game/district.js). Everything inside it is three.js; this wrapper starts the
// engine, hands it the citizen, and keeps the business signs and the speech bubble where the engine says they
// belong, as Puttington's wrapper does (TownViewport.jsx).
//   signs:  [{ id: "building:<id>", text, icon, onClick }]
//   cinema: a cinematic moment has the screen (docs/cinema.md): the stick steps back (the screen passes no signs)
//   bubble: { name, line } | null: what the tapped local is saying
//   weather: the day's weather (src/weather/weather.js weatherOn), for the sky, what falls and who is out
//   insets: { top, bottom }: pixels the screen's own header and buttons cover
export default function DistrictViewport({ district, gate, citizen, signs = [], cinema = false, bubble = null, weather = null, placeName, accessibility, lang = "en", className, handlers, engineRef, onStatus, onCovered, insets }) {
  const mountRef = useRef(null);
  const signEls = useRef(new Map());
  const signSizes = useRef(new Map());
  const engineState = useEngineState();
  // A controller in hand, and the sign whose door its A would go in at (src/game/district.js noteAhead).
  const pad = usePad();
  const [ahead, setAhead] = useState(null);
  // The thumbstick on a touch screen (src/design/walk-stick.jsx), drawn straight to its style as the engine says.
  const stickRef = useRef(null);
  const stickRestRef = useRef(null);
  const [touch] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  const { status, steps, assets, localEngine } = engineState;
  const shown = useFadeOut(bubble, SPEECH_FADE_MS);
  // Who is chatting to whom just now (the engine says when it changes): a little bubble over each.
  const [chats, setChats] = useState([]);

  const handlersRef = useLatest(handlers);
  const onStatusRef = useLatest(onStatus);
  const insetsRef = useLatest(insets);

  useEffect(() => {
    const canvas = localEngine.current?.canvas;
    if (canvas) canvas.setAttribute("aria-label", tf("districtCanvasLabel", lang, { place: placeName }));
  }, [lang, status, placeName]);

  const { reducedMotion = false, highContrast = false } = accessibility || {};
  const quality = useSettings().graphics || "auto";

  useEngineStart(
    engineState,
    {
      mountRef,
      engineRef,
      onStatus: (next) => onStatusRef.current?.(next),
      load: () => import("@/game/district"),
      failure: "[puttlandia] The district failed to start",
      create: ({ THREE, module: { createDistrictEngine }, container, live }) => {
        const call = (name, ...args) => handlersRef.current?.[name]?.(...args);

        const engine = createDistrictEngine({
          THREE,
          container,
          district,
          gate,
          weather,
          accessibility: { reducedMotion, highContrast },
          quality,
          handlers: {
            arrive: (id) => call("arrive", id),
            // A door with no business behind it, the landmark reached (for its plaque or its best view), and the
            // citizen setting off or stopping: the district's own touches (src/lib/district-touches.js).
            door: (id) => call("door", id),
            landmark: (why) => call("landmark", why),
            moving: (on) => call("moving", on),
            walked: () => call("walked"),
            talk: (key) => call("talk", key),
            chats: (keys) => setChats(keys),
            camera: (state) => call("camera", state),
            ahead: (sign) => setAhead(sign),
            stick: (state) => paintStick(stickRef.current, stickRestRef.current, state),
            // A layer's errands (src/lib/scene-errands.js): a walk to a story place ended, a placed thing tapped.
            reached: (spot) => call("reached", spot),
            placed: (id, source) => call("placed", id, source),
            assets: (progress) => live.setAssets(progress),
            labels: (list) => placeLabels(list, container),
          },
        });
        live.made(engine);
        if (import.meta.env.DEV) window.district = { getState: () => engine.getState(), walkTo: (x, z) => engine.walkTo({ x, z }), walkToBuilding: (id) => engine.walkToBuilding(id), talkTo: (key) => engine.talkTo(key), setPlaced: (list) => engine.setPlaced(list), sitAt: (spot) => engine.sitAt(spot), frameSpot: (spot, kind) => engine.frameSpot(spot, kind), boundsOf: (id) => engine.boundsOf(id), setStageFrame: (f) => engine.setStageFrame(f), setLandmarkSpin: (r) => engine.setLandmarkSpin(r), landmarkSpinPart: () => engine.landmarkSpinPart(), moveActor: (id, to) => engine.moveActor(id, to), setNight: (on) => engine.setNight(on), whereIs: (spot) => engine.whereIs(spot), walkToLandmark: (why) => engine.walkToLandmark(why) };
        return engine;
      },
    },
    [district.id, gate, reducedMotion, highContrast, quality, weather?.day]
  );

  // Writes where each sign and the bubble go straight to their style, every frame: no React render per frame.
  function placeLabels(list, container) {
    const { labels } = placeSigns(
      measureLabels(list, signEls.current, signSizes.current),
      { width: container.clientWidth, height: container.clientHeight, top: insetsRef.current?.top || 0, bottom: insetsRef.current?.bottom || 0 },
      { pinSize: PIN_SIZE }
    );
    applyLabels(labels, signEls.current);
  }

  useEffect(() => {
    if (status === "ready" && citizen) localEngine.current?.setCitizen(citizen);
    // The id and what they wear say everything that matters about `citizen`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, citizen?.id, citizen?.wear?.join(",")]);

  const keep = (id) => (el) => (el ? signEls.current.set(id, el) : signEls.current.delete(id));

  return (
    <div className={cn("relative select-none overflow-hidden", className)}>
      <div ref={mountRef} data-testid="three-district-mount" className="absolute inset-0" />

      {status === "ready" &&
        signs.map((sign) => (
          <SceneSign
            key={sign.id}
            signRef={keep(sign.id)}
            id={sign.id}
            text={sign.text}
            icon={sign.icon}
            onClick={sign.onClick}
            tone={sign.tone}
            pin="small"
            className="px-3 text-read roomy:px-3.5"
            // With a controller in hand, the door A would go in at (src/design/pad.jsx).
            lead={pad.active && ahead === sign.id ? <PadGlyph button="a" family={pad.family} className="-ml-1 mr-1" /> : undefined}
          />
        ))}

      {/* A cinematic moment (docs/cinema.md) has the screen: no stick. */}
      {status === "ready" && touch && !cinema && <WalkStick stickRef={stickRef} restRef={stickRestRef} resting />}
      {status === "ready" && chats.map((key) => <ChatBubble key={key} bubbleRef={keep(`chat:${key}`)} testId="district-chat" />)}

      {status === "ready" && shown && (
        <SpeechBubble bubbleRef={keep("talk")} testId="district-bubble" name={shown.value.name} line={shown.value.line} leaving={shown.leaving}
          mark={shown.value.person ? <Slot name="speech.mark" person={shown.value.person} /> : null}
          voice={shown.value.person || null} say={shown.value}
          kind={shown.value.kind || null} />
      )}
      <p aria-live="polite" className="sr-only">
        {bubble ? `${bubble.name}: ${bubble.line}` : ""}
      </p>

      <LoadingCurtain status={status} steps={steps} assets={assets} heading={t("districtLoading", lang)} eyebrow={placeName} lang={lang} reducedMotion={reducedMotion} onCovered={onCovered} />

      {status === "error" && <EngineError lang={lang} onRetry={engineState.retry} />}
    </div>
  );
}