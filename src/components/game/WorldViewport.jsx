import { useEffect, useMemo, useRef, useState } from "react";
import LoadingCurtain from "@/components/game/LoadingCurtain";
import { EngineError } from "@/design/scene";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSettings } from "@/lib/settings";
import AdFrame from "@/components/game/AdFrame";
import { AD_SLOTS, adapterFor, createAdGovernor, pinAd, sizeFor } from "@/lib/ads";
import { usePerfFlag } from "@/design/hooks";
import { useEngineStart, useEngineState } from "@/design/engine-start";

// Mounts the world map. Everything inside it is rendered with three.js (WebGL) by src/game/overworld.js;
// this wrapper starts the engine, hands it the world as the player currently sees it and the car they
// drive, and keeps the signs where the engine says they belong.
//
// `signs` are the only DOM drawn over the map: real buttons, each pinned to a point in the world (a hole,
// a province, a toll gate, Puttington). The engine reports where every frame, and this writes it straight
// to each element's style: no React render per frame. The thumb stick under a dragging finger is drawn the
// same way.
//   signs: [{ id: "poi:<id>" | "province:<id>" | "lock:<id>" | "hub:<id>", ariaLabel, onClick, className, children }]
// `clearTop`: pixels at the top of the view that the screen's top bar covers; a sign whose foot is in that band is
// hidden rather than drawn half under the bar's keys (seen on a phone, 2026-11-30).
export default function WorldViewport({ world, car, balls, start, weather = null, signs = [], clearTop = 0, accessibility, lang = "en", className, handlers, engineRef, onStatus, onCovered, ads }) {
  const mountRef = useRef(null);
  const stickRef = useRef(null);
  const knobRef = useRef(null);
  const signEls = useRef(new Map());
  // Loading, ready or error; what the loading curtain shows (whether three.js and the engine have arrived, and the
  // models' own count); and the engine once it is made.
  const engineState = useEngineState();
  const { status, steps, assets, localEngine } = engineState;

  // Roadside ads (off unless `ads` is an enabled config): which sign slots the engine has built, the pinned
  // frames React renders for them, and the governor that allows one live ad at a time.
  const adsOn = Boolean(ads?.enabled);
  const adFrames = useRef(new Map());
  const adGovernor = useRef(null);
  const adSeen = useRef(new Set());
  const [adSlotIds, setAdSlotIds] = useState([]);
  const adapter = useMemo(() => adapterFor(ads || { enabled: false }, { label: t("adLabel", lang), line: t("adHouseLine", lang) }), [ads, lang]);
  if (adsOn && !adGovernor.current) adGovernor.current = createAdGovernor();

  // The newest props, without restarting the engine every time a parent re-renders.
  const latest = useRef({ handlers, onStatus, world, car, balls, start, weather, clearTop });
  useEffect(() => {
    latest.current = { handlers, onStatus, world, car, balls, start, weather, clearTop };
  });

  useEffect(() => {
    const canvas = localEngine.current?.canvas;
    if (canvas) canvas.setAttribute("aria-label", t("worldCanvasLabel", lang));
  }, [lang, status]);

  const { reducedMotion = false, highContrast = false } = accessibility || {};
  const quality = useSettings().graphics || "auto";
  const perf = usePerfFlag();

  useEngineStart(
    engineState,
    {
      mountRef,
      engineRef,
      onStatus: (next) => latest.current.onStatus?.(next),
      load: () => import("@/game/overworld"),
      failure: "[puttlandia] The world map failed to start",
      create: ({ THREE, module: { createOverworldEngine }, container, live }) => {
        const call = (name, ...args) => latest.current.handlers?.[name]?.(...args);

        const engine = createOverworldEngine({
          THREE,
          container,
          world: latest.current.world,
          car: latest.current.car,
          balls: latest.current.balls,
          start: latest.current.start,
          weather: latest.current.weather,
          accessibility: { reducedMotion, highContrast },
          quality,
          ads: adsOn,
          handlers: {
            ads: (list) => {
              const governor = adGovernor.current;
              for (const report of list) {
                const slot = AD_SLOTS[report.slot];
                if (!adSeen.current.has(slot.id)) {
                  adSeen.current.add(slot.id);
                  setAdSlotIds([...adSeen.current]);
                }
                const frame = adFrames.current.get(slot.id);
                if (!frame) continue;
                const pin = pinAd(report, sizeFor(slot, window.innerWidth));
                const allowed = pin.visible && governor ? governor.acquire(slot.id, { idle: true }) : false;
                if (!pin.visible && governor) governor.release(slot.id);
                frame.place(pin, allowed);
              }
            },
            near: (what) => call("near", what),
            arrived: (target) => call("arrived", target),
            driving: (target) => call("driving", target),
            ball: (found) => call("ball", found),
            look: (on) => call("look", on),
            panned: () => call("panned"),
            moved: () => call("moved"),
            blocked: (why) => call("blocked", why),
            // The car has driven into a province (or Puttington): the roadside sign (moment 12, docs/cinema.md).
            province: (id) => call("province", id),
            // Boating: the boat put out (or tied up again), and the car brought round to where it landed.
            afloat: (state) => call("afloat", state),
            landed: (info) => call("landed", info),
            assets: (progress) => {
              live.setAssets(progress);
              call("assets", progress);
            },
            stick: (at) => {
              const ring = stickRef.current;
              const knob = knobRef.current;
              if (!ring || !knob) return;
              ring.style.visibility = at ? "visible" : "hidden";
              if (!at) return;
              ring.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`;
              knob.style.transform = `translate(${Math.round(at.dx)}px, ${Math.round(at.dy)}px)`;
            },
            labels: (list) => {
              // A sign stands on its point (its foot), so one whose foot is up under the top bar is hidden.
              const clear = latest.current.clearTop || 0;
              for (const item of list) {
                const el = signEls.current.get(item.id);
                if (!el) continue;
                el.style.transform = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px) translate(-50%, -100%)`;
                el.style.visibility = item.visible && item.y > clear ? "visible" : "hidden";
              }
            },
          },
        });
        live.made(engine);
        // Console handle for inspection and automated checks. Development builds only.
        if (import.meta.env.DEV) {
          window.worldMap = {
            getState: () => engine.getState(),
            three: engine.three,
            driveTo: (target) => engine.driveTo(target),
            press: (key, down) => engine.press(key, down),
            setZoom: (value) => engine.setZoom(value),
            setLook: (on) => engine.setLook(on),
            lookAt: (x, z, zoom) => engine.lookAt(x, z, zoom),
            turnBy: (radians) => engine.turnBy(radians),
            // An optional layer's car (Ministry Permits, step 3.5), for checking by hand.
            setCar: (spec) => engine.setCar(spec),
            setTune: (tune) => engine.setTune(tune),
            seat: (body) => engine.seat(body),
          };
        }
        return engine;
      },
    },
    [reducedMotion, highContrast, quality, adsOn]
  );

  // The world changes as stars are earned and the saved progress arrives: tell the engine.
  useEffect(() => {
    if (status === "ready") localEngine.current?.setWorld(world);
  }, [status, world]);

  // A new day brings new lost balls.
  const ballsDay = balls?.day;
  useEffect(() => {
    if (status === "ready" && balls) localEngine.current?.setBalls(balls);
    // The day says when the balls change; what has been found the engine already knows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, ballsDay]);

  const carId = car?.id;
  const carPaint = car?.paint;
  useEffect(() => {
    if (status === "ready" && car) localEngine.current?.setCar(car);
    // The id and the paint say everything that matters about `car`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, carId, carPaint]);

  return (
    <div className={cn("relative select-none overflow-hidden", className)}>
      {/* three.js mounts its WebGL canvas here. */}
      <div ref={mountRef} data-testid="three-world-mount" className="absolute inset-0" />

      {/* The thumb stick: only a picture of where the drag began and which way it is pulling. */}
      <div
        ref={stickRef}
        aria-hidden="true"
        style={{ visibility: "hidden" }}
        className="pointer-events-none absolute left-0 top-0 z-sign flex h-28 w-28 items-center justify-center rounded-full border-[3px] border-white/80 bg-ink/15"
      >
        <span ref={knobRef} className="h-12 w-12 rounded-full bg-white shadow-lip" />
      </div>

      {status === "ready" &&
        signs.map((sign) => (
          <button
            key={sign.id}
            type="button"
            ref={(el) => {
              if (el) signEls.current.set(sign.id, el);
              else signEls.current.delete(sign.id);
            }}
            data-sign={sign.id}
            aria-label={sign.ariaLabel}
            aria-pressed={sign.pressed === undefined ? undefined : sign.pressed}
            onClick={sign.onClick}
            style={{ visibility: "hidden" }}
            className={cn("absolute left-0 top-0 z-sign", sign.className)}
          >
            {sign.children}
          </button>
        ))}

      {status === "ready" &&
        adsOn &&
        adSlotIds.map((id) => <AdFrame key={id} slot={AD_SLOTS[id]} size={sizeFor(AD_SLOTS[id], typeof window === "undefined" ? 1024 : window.innerWidth)} adapter={adapter} lang={lang} registry={adFrames.current} />)}

      {perf && status === "ready" && <PerfReadout engineRef={localEngine} />}

      <LoadingCurtain
        status={status}
        steps={steps}
        assets={assets}
        heading={t("worldLoading", lang)}
        eyebrow={t("worldTitle", lang)}
        lang={lang}
        reducedMotion={reducedMotion}
        onCovered={onCovered}
      />

      {status === "error" && <EngineError lang={lang} onRetry={engineState.retry} />}
    </div>
  );
}

// A small readout of how the map is running, for checking on a real phone without developer tools: open
// the map with ?perf=1 (it stays on for the visit; ?perf=0 turns it off). Not for players; nothing links to it.
function PerfReadout({ engineRef }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    const id = setInterval(() => setState(engineRef.current?.getState?.() || null), 500);
    return () => clearInterval(id);
  }, [engineRef]);
  if (!state) return null;
  const k = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[calc(env(safe-area-inset-top)+76px)] z-cover -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink/80 px-2 py-1 font-mono text-fine leading-tight text-paper">
      <div>
        {state.fps ?? "-"} fps · {state.tier} · x{state.pixelRatio}
      </div>
      <div>
        {state.drawCalls} calls · {k(state.triangles)} tris
      </div>
      <div>
        places {state.places.filter((p) => p.state === "ready").length}/{state.places.length}
      </div>
    </div>
  );
}
