import { useEffect, useRef, useState } from "react";
import LoadingCurtain from "@/components/game/LoadingCurtain";
import { EngineError } from "@/design/scene";
import { t } from "@/lib/i18n";
import { ALL_COSMETICS as COSMETICS_CATALOG, cosmeticById } from "@/lib/cosmetics";
import { loadAssetModule, loadHelperModule } from "@/game/polyfork";
import { scheduleWarm, warm } from "@/lib/warm";
import { cn } from "@/lib/utils";
import { CANCEL_PX } from "@/game/putt-input";
import { useSettings } from "@/lib/settings";
import { useLatest } from "@/design/hooks";
import { useEngineStart, useEngineState } from "@/design/engine-start";
import { COLOR } from "@/design/tokens";
import { stageOn } from "@/economy/config";
import { dayKey, seasonFor } from "@/lib/clock";

// Mounts the 3D hole and nothing else. Everything inside it is rendered with three.js (WebGL) by
// src/game/engine.js, using Polyfork models imported from the CDN at runtime; three.js and the engine load in
// the browser after mount, so the page still server-renders. The screens draw their own HUD over the top.
//
//   interactive={false} camera="orbit"   a turning diorama (the main menu used this before it had key art)
//   interactive (default)                a playable hole; `engineRef.current` is the engine while it is up
//   ace={{ kind, citizen }}              how a hole in one is celebrated (src/lib/ace.js), read when it drops,
//                                        so a change never restarts the hole

function findCosmetic(id, category) {
  return (
    (cosmeticById(id)?.category === category ? cosmeticById(id) : null) ||
    COSMETICS_CATALOG.find((c) => c.category === category && c.defaultUnlocked) ||
    COSMETICS_CATALOG.find((c) => c.category === category)
  );
}

export default function GameViewport({
  hole,
  cosmetics,
  accessibility,
  interactive = true,
  camera,
  topReserve = 0,
  lang = "en",
  className,
  handlers,
  engineRef,
  onStatus,
  onCovered,
  loadingKey = "hudLoadingEngine",
  ace = null,
}) {
  const mountRef = useRef(null);
  // Loading, ready or error; what the loading curtain shows (whether three.js and the engine have arrived, and the
  // models' own count); and the engine once it is made.
  const engineState = useEngineState();
  const { status, steps, assets, localEngine } = engineState;
  // Where a finger is pressed to putt, in page pixels, and whether it is still inside the cancel ring.
  const [press, setPress] = useState(null);
  const frameRef = useRef(null);

  // The newest callbacks, without restarting the engine every time a parent re-renders.
  const handlersRef = useLatest(handlers);
  const onStatusRef = useLatest(onStatus);

  const aceRef = useLatest(ace);

  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
    const canvas = localEngine.current?.canvas;
    if (canvas && interactive) canvas.setAttribute("aria-label", t("hudCanvasLabel", lang));
  }, [lang, interactive]);

  const skinId = cosmetics?.ball_skin;
  const finish = cosmetics?.ball_finish || null;
  const trailId = cosmetics?.trail;
  const celebrationId = cosmetics?.celebration;
  const acePartyId = cosmetics?.ace_party || "";
  const { colorblind = false, reducedMotion = false, highContrast = false } = accessibility || {};
  const quality = useSettings().graphics || "auto";

  useEngineStart(
    engineState,
    {
      mountRef,
      engineRef,
      onStatus: (next) => onStatusRef.current?.(next),
      load: () => import("@/game/engine"),
      failure: "[puttlandia] 3D engine failed to start",
      skip: !hole,
      create: ({ THREE, module: { createGolfEngine }, container, live }) => {
        const celebration = findCosmetic(celebrationId, "celebration");
        // The equipped Ace Party, once stage 2 is open; none otherwise (there is no default to fall back to).
        const acePartyPiece = acePartyId && stageOn(dayKey()) >= 2 && cosmeticById(acePartyId)?.category === "ace_party" ? cosmeticById(acePartyId) : null;
        const call = (name, ...args) => handlersRef.current?.[name]?.(...args);

        const engine = createGolfEngine({
          THREE,
          container,
          hole,
          interactive,
          camera,
          topReserve,
          cosmetics: { skin: { ...findCosmetic(skinId, "ball_skin"), finish }, trail: findCosmetic(trailId, "trail"), celebration, ace_party: acePartyPiece },
          ace: () => aceRef.current,
          accessibility: { colorblind, reducedMotion, highContrast },
          quality,
          // The season round the hole (src/game/seasons.js): its scenery only.
          season: seasonFor(new Date()).key,
          handlers: {
            stroke: (count, at) => call("stroke", count, at),
            moving: (moving) => call("moving", moving),
            aim: (power) => call("aim", power),
            press: (at) => {
              if (!live.cancelled) setPress(at);
            },
            quip: (key, vars) => call("quip", key, vars),
            assets: (progress) => {
              live.setAssets(progress);
              call("assets", progress);
            },
            obstacleHit: (type, count) => call("obstacleHit", type, count),
            reset: () => call("reset"),
            peek: (z) => call("peek", z),
            flyover: (section) => call("flyover", section),
            look: (section) => call("look", section),
            held: (on) => call("held", on),
            ace: (beat) => {
              // The cheer throws screen confetti from both sides, whatever celebration is equipped.
              if (beat?.phase === "cheer" && !reducedMotion) {
                warm
                  .confetti()
                  .then((module) => {
                    const confetti = module.default || module;
                    const colors = [COLOR.gold, COLOR.pop, COLOR.turf, COLOR.turfDark, "#FFFFFF"];
                    confetti({ particleCount: 70, angle: 60, spread: 65, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true });
                    confetti({ particleCount: 70, angle: 120, spread: 65, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true });
                  })
                  .catch(() => {});
              }
              call("ace", beat);
            },
            snapshot: (blob) => call("snapshot", blob),
            // The hole's cinematic moments (docs/cinema.md): { id, phase: "start" | "end" }.
            moment: (beat) => call("moment", beat),
            // The replay of the stroke that holed it (docs/cinema.md, moment 2): { phase: "start" | "end" }.
            replay: (beat) => call("replay", beat),
            // The applicants' lineup at the cup (src/game/lineup.js): { walking }, and their name tags' places each frame.
            lineup: (state) => call("lineup", state),
            lineupTags: (labels) => call("lineupTags", labels),
            complete: (result) => {
              // The default fanfare also throws screen-space confetti; other celebrations stay in the 3D scene.
              if (!reducedMotion && celebration?.id === "cel-fanfare") {
                // Loaded on the first win rather than with the page (it is warmed once the hole has settled).
                warm
                  .confetti()
                  .then((module) => {
                    const confetti = module.default || module;
                    confetti({ particleCount: 55, spread: 70, origin: { y: 0.45 }, disableForReducedMotion: true });
                  })
                  .catch(() => {
                    // Confetti is decoration; a failure here must not block the score.
                  });
              }
              call("complete", result);
            },
          },
        });
        live.made(engine);
        if (interactive) engine.canvas.setAttribute("aria-label", t("hudCanvasLabel", langRef.current));
        // Console handle for inspection and automated checks. Development builds only: it can sink the
        // ball on demand, which has no business near a leaderboard.
        // On this computer only, never Base44's preview with a real account (fix review of 2026-11-25).
        if (import.meta.env.DEV && interactive && ["localhost", "127.0.0.1"].includes(globalThis.location?.hostname)) {
          window.game = {
            getState: () => engine.getState(),
            putt: (vx = 0, vz = -0.35) => engine.putt(vx, vz),
            sinkHoleNow: () => engine.sinkNow(),
            reset: () => engine.reset(),
          };
        }
        return engine;
      },
    },
    [hole, interactive, camera, topReserve, skinId, finish, trailId, celebrationId, acePartyId, colorblind, reducedMotion, highContrast, quality]
  );

  // Once the hole is up, the player's own citizen and Polyfork's clips are fetched quietly: a hole in one puts
  // them beside the cup, and the parade never waits on the network. (Usually already here from Puttington.)
  const aceCitizen = ace?.citizen || null;
  useEffect(() => {
    if (!interactive || status !== "ready" || !aceCitizen) return undefined;
    const id = setTimeout(() => {
      loadAssetModule(aceCitizen);
      loadHelperModule("clips.mjs");
    }, 2500);
    return () => clearTimeout(id);
  }, [interactive, status, aceCitizen]);
  useEffect(() => (interactive && status === "ready" ? scheduleWarm([warm.confetti], { delay: 4000 }) : undefined), [interactive, status]);

  return (
    <div ref={frameRef} className={cn("relative select-none overflow-hidden", className)}>
      {/* three.js mounts its WebGL canvas here. */}
      <div ref={mountRef} data-testid="three-golf-mount" className="absolute inset-0" />

      {press && <CancelRing at={press} frame={frameRef.current} lang={lang} />}

      {/* A scene that is only scenery fails quietly: the menu works without it. */}
      {interactive && (
        <LoadingCurtain
          status={status}
          steps={steps}
          assets={assets}
          heading={t(loadingKey, lang)}
          eyebrow={t("appName", lang)}
          lang={lang}
          reducedMotion={reducedMotion}
          onCovered={onCovered}
        />
      )}

      {interactive && status === "error" && (
        <EngineError lang={lang} onRetry={engineState.retry} underHud />
      )}
    </div>
  );
}

// The ring under the thumb while putting: let go inside it and the putt is called off. Bold while the finger
// is inside, faint once the drag has left it (so it is still there to come back to). Drawn by the page, not
// the 3D scene, so it sits exactly under the finger whatever the camera does.
function CancelRing({ at, frame, lang }) {
  const box = frame?.getBoundingClientRect?.() || { left: 0, top: 0 };
  const size = CANCEL_PX * 2 + 4;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-[5] grid place-items-center rounded-full border-[3px] border-dashed border-ink text-center font-body text-fine font-extrabold leading-[1.05] text-ink transition-opacity duration-150",
        at.inside ? "bg-paper/70 opacity-100" : "bg-paper/30 opacity-40"
      )}
      style={{ width: size, height: size, left: at.x - box.left - size / 2, top: at.y - box.top - size / 2 }}
    >
      <span className="max-w-[52px]">{t("hudCancelRing", lang)}</span>
    </div>
  );
}
