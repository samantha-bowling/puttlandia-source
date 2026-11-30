import { useEffect, useRef } from "react";
import { loadThree } from "@/game/polyfork";
import { cn } from "@/lib/utils";
import { useSettings } from "@/lib/settings";

// Mounts the key art behind the main menu and nothing else. Everything inside it is rendered with three.js
// (WebGL) by src/game/keyart.js, using Polyfork models imported from the CDN at runtime; three.js and the
// engine load in the browser after mount, so the menu still server-renders and is usable at once.
//
//   today   { event, colours: { wall, accent, flag }, weather }: what today's hole lends the island (the daily
//           touch), and today's weather (src/weather/weather.js)
//   frame   { top, right, bottom, left }: the fraction of this element the menu covers on each side
//           (src/lib/menu-frame.js works it out); the island is composed in what is left
//   viewRef a ref this attaches to its own element, so the menu can measure it
//
// It is only scenery: it has no loading or error screen of its own, and if three.js or the CDN cannot be
// reached the menu simply has a plain sky behind it.
// `onSettled()` runs once, when every model the scene asked for has arrived (or the scene could not start): the
// menu waits for it before warming up other screens, so the two do not compete on a phone.
export default function KeyArtViewport({ today, frame, accessibility, className, viewRef, onSettled }) {
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  const { reducedMotion = false, highContrast = false } = accessibility || {};
  const quality = useSettings().graphics || "auto";
  const event = today?.event;
  const wall = today?.colours?.wall;
  const accent = today?.colours?.accent;
  const flag = today?.colours?.flag;
  // Today's weather: read when the engine starts (it changes once a day).
  const weatherRef = useRef(today?.weather);
  weatherRef.current = today?.weather;
  const { top = 0, right = 0, bottom = 0, left = 0 } = frame || {};

  // The newest frame, for an engine that starts after the menu has been measured.
  const frameRef = useRef({ top, right, bottom, left });
  useEffect(() => {
    frameRef.current = { top, right, bottom, left };
    engineRef.current?.setFrame(frameRef.current);
  }, [top, right, bottom, left]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let engine = null;
    Promise.all([loadThree(), import("@/game/keyart")])
      .then(([THREE, { createKeyArtEngine }]) => {
        if (cancelled) return;
        engine = createKeyArtEngine({
          THREE,
          container,
          today: { event, colours: { wall, accent, flag }, weather: weatherRef.current },
          frame: frameRef.current,
          accessibility: { reducedMotion, highContrast },
          quality,
          handlers: {
            assets: (share) => {
              if (share >= 1) settledRef.current?.();
            },
          },
        });
        engineRef.current = engine;
      })
      .catch((err) => {
        console.error("[puttlandia] Key art failed to start", err);
        settledRef.current?.();
      });

    return () => {
      cancelled = true;
      if (engine) engine.dispose();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [event, wall, accent, flag, reducedMotion, highContrast, quality]);

  return (
    <div ref={viewRef} className={cn("relative select-none overflow-hidden", className)}>
      {/* three.js mounts its WebGL canvas here. */}
      <div ref={mountRef} data-testid="three-keyart-mount" className="absolute inset-0" />
    </div>
  );
}
