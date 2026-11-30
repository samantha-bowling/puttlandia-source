import { useEffect, useId, useRef, useState } from "react";
import { raiseCurtain } from "@/lib/scene-hold";
import { useDeviceReducedMotion, useLatest } from "@/design/hooks";
import { t } from "@/lib/i18n";
import {
  CELEBRATE_MS,
  LIFT_MS,
  SHOW_DELAY_MS,
  exitPlan,
  loadProgress,
  nextProgress,
  pickQuip,
  releaseDelay,
  RISE_SHARE,
  riseFor,
} from "@/lib/loading-progress";
import { cn } from "@/lib/utils";

// The loading screen for the three 3D screens (a hole, Puttington, the map): a paper curtain, a ball that rolls
// a bar to a cup, and a flag in the cup. When the scene is ready the ball drops in, the flag ripples, a little
// confetti goes up and the curtain lifts on its bunting. Not used on the main menu: that scene is scenery, and
// the menu has to be tappable at once.
//
//   status   "loading" | "ready" | "error", the viewer's own
//   steps    { three, engine }: whether each has arrived (the viewer marks them as its imports resolve)
//   assets   { total, loaded, failed } or null: the engine's own `assets` events
//   heading  what is being loaded, in the game's voice (townLoading, worldLoading, ...), already translated
//   eyebrow  where, in a few words (Puttington, a province)
//   onCovered(covered) told whenever that changes: true from mount until the curtain has lifted (or was never
//            needed). Screens hold their own buttons and cards back until then, so nothing of theirs is drawn
//            over the curtain.
//
// Timings and the reasons for them are in src/lib/loading-progress.js. Everything moves with CSS transforms,
// clip-paths and opacity (see `.curtain-*` in index.css), so Settings > Calm camera and prefers-reduced-motion
// (which collapse every animation to its end state) leave it correct, and in those cases it simply goes.
// It never sits in front of the player: from the moment the scene is ready it ignores touches.

// Fourteen pieces of confetti thrown up and out of the cup, all inside the 52px kept free above the bar so that
// none can land on the heading.
const BIT_FILLS = ["bg-gold", "bg-pop", "bg-turf", "bg-turf-dark"];
const BITS = Array.from({ length: 14 }, (_, i) => {
  const angle = -Math.PI * (0.08 + 0.84 * (i / 13));
  const distance = 30 + (i % 3) * 8;
  return {
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance),
    r: (i % 2 ? 1 : -1) * (120 + i * 25),
    fill: BIT_FILLS[i % BIT_FILLS.length],
    round: i % 3 === 0,
  };
});

// The bunting is Puttington's own: Polyfork's bunting run in its "fete-warm" colourway (TOWN.bunting in
// town-layout.js), drawn flat. Pale yellow, dusty pink, cream and sage, in that order, on a rusty-brown cord;
// narrow pennants (0.22 m wide, 0.33 m drop, one every 0.28 m) with a little gap between them and a blunt tip.
// They repeat across the width at a fixed size, so the row is 43px tall on every screen and always clears the
// top when the curtain lifts (it goes 64px past the edge).
const BUNTING_CORD = "#8A4B32";
const BUNTING_FLAGS = ["#EDD68F", "#E9B6A4", "#F8F6F0", "#8FA37E"];
const PENNANT_STEP = 34; // px, one pennant and its gap
const PENNANT_PATH = "M4 0 L30 0 L18.2 38 L15.8 38 Z"; // 26 wide, 38 deep, a 2.4px blunt tip

// The bunting, a row of pennants on a cord, 43px tall: the curtain's lower edge, and the top of the first round's drive
// card (src/components/game/play/FirstRoundInterlude.jsx).
export function Bunting({ className }) {
  const pennantsId = `pennants-${useId().replace(/:/g, "")}`;
  return (
    <div aria-hidden="true" className={className}>
      <svg width="100%" height="43" className="block">
        <defs>
          <pattern id={pennantsId} width={PENNANT_STEP * BUNTING_FLAGS.length} height="43" patternUnits="userSpaceOnUse">
            {BUNTING_FLAGS.map((fill, i) => (
              <path key={fill} d={PENNANT_PATH} transform={`translate(${i * PENNANT_STEP} 4)`} fill={fill} />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="43" fill={`url(#${pennantsId})`} />
        <rect width="100%" height="4" rx="2" fill={BUNTING_CORD} />
      </svg>
    </div>
  );
}

export default function LoadingCurtain({ status, steps, assets, heading, eyebrow, lang = "en", reducedMotion = false, onCovered }) {
  const prefersReduced = useDeviceReducedMotion();
  const calm = reducedMotion || prefersReduced;

  const [phase, setPhase] = useState("wait"); // wait | shown | celebrate | lift | done
  const [progress, setProgress] = useState(0);
  const [quip, setQuip] = useState(0);
  const [celebrated, setCelebrated] = useState(false);
  const shownAt = useRef(null);
  const readyAt = useRef(null);

  // Whether anything of the screen's own may show yet. The lift is slow, so the screen's top bar is let in
  // as the curtain's lower edge clears it, most of the way through the lift, rather than at its very end.
  const [clearing, setClearing] = useState(false);
  const onCoveredRef = useLatest(onCovered);
  const covered = phase !== "done" && !clearing;
  useEffect(() => {
    onCoveredRef.current?.(covered);
  }, [covered]);
  // Moments that come on their own wait until no curtain covers the screen (src/lib/scene-hold.js).
  useEffect(() => (covered ? raiseCurtain() : undefined), [covered]);

  // The quip is chosen after mount, so the server's first render and the browser's agree.
  useEffect(() => {
    setQuip(pickQuip(Math.random()));
  }, []);

  // A load quicker than SHOW_DELAY_MS never shows the curtain.
  useEffect(() => {
    if (phase !== "wait") return undefined;
    const timer = setTimeout(() => {
      shownAt.current = Date.now();
      setPhase("shown");
    }, SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // The ball only ever rolls forward.
  useEffect(() => {
    const value = loadProgress({ three: steps?.three, engine: steps?.engine, assets, ready: status === "ready" });
    setProgress((previous) => nextProgress(previous, value));
  }, [steps, assets, status]);

  // When the scene is ready: let go at once if its models are in, otherwise within RELEASE_CAP_MS. How it lets go
  // depends on how long the curtain was up (see exitPlan).
  useEffect(() => {
    if (status === "error") {
      setPhase("done"); // the viewer's own error panel takes over
      return undefined;
    }
    if (status !== "ready" || (phase !== "wait" && phase !== "shown")) return undefined;
    if (readyAt.current === null) readyAt.current = Date.now();
    const timer = setTimeout(
      () => {
        const shownFor = shownAt.current === null ? null : Date.now() - shownAt.current;
        const plan = exitPlan({ shownFor, reducedMotion: calm });
        if (plan === "none") setPhase("done");
        else if (plan === "lift") setPhase("lift");
        else {
          setProgress(1);
          setCelebrated(true);
          setPhase("celebrate");
        }
      },
      releaseDelay({ assets, readyFor: Date.now() - readyAt.current })
    );
    return () => clearTimeout(timer);
  }, [status, assets, phase, calm]);

  // celebrate, then lift, then gone.
  useEffect(() => {
    if (phase === "celebrate") {
      const timer = setTimeout(() => setPhase("lift"), CELEBRATE_MS);
      return () => clearTimeout(timer);
    }
    if (phase === "lift") {
      const clear = setTimeout(() => setClearing(true), Math.round(LIFT_MS * 0.7));
      const timer = setTimeout(() => setPhase("done"), LIFT_MS);
      return () => {
        clearTimeout(clear);
        clearTimeout(timer);
      };
    }
    return undefined;
  }, [phase]);

  // The viewer starts over (a retry, or settings that rebuild the scene): so does the curtain.
  useEffect(() => {
    if (status !== "loading" || phase !== "done") return;
    shownAt.current = null;
    readyAt.current = null;
    setProgress(0);
    setCelebrated(false);
    setClearing(false);
    setQuip(pickQuip(Math.random()));
    setPhase("wait");
  }, [status, phase]);

  if (phase === "wait" || phase === "done") return null;

  const lifting = phase === "lift";
  // As the ball nears the cup the curtain starts to drift up, a little, so the lift continues a movement
  // rather than starting from rest. Calm camera keeps it still.
  const rise = calm ? 0 : riseFor(phase === "shown" ? progress : 1) * RISE_SHARE;
  return (
    <div
      role="status"
      data-testid="loading-curtain"
      data-phase={phase}
      style={{ "--rise": rise }}
      className={cn("curtain-sheet absolute inset-0 z-hud", celebrated && "is-celebrating", lifting && "curtain-lifting", (phase === "celebrate" || lifting) && "pointer-events-none")}
    >
      <div className="absolute inset-0 animate-fade-in">
        <div className="absolute inset-0 bg-paper" />

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 px-8 pb-[70px] text-center short:pb-9">
          <p className="eyebrow md:text-note">{eyebrow}</p>
          <p className="max-w-[300px] font-display text-page font-bold leading-[1.1] text-ink short:text-title md:max-w-[480px] md:text-[40px] md:short:text-title">
            {heading}
          </p>

          {/* The bar, the cup at its end, the flag in the cup. The 52px above the bar belong to the flag and the confetti alone. */}
          <div
            className="curtain-block"
            role="progressbar"
            aria-label={t("loadingProgress", lang)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            style={{ "--p": progress }}
          >
            <div className="curtain-track" />
            <div className="curtain-fill" />
            <div className="curtain-ring" />
            <div className="curtain-cup" />
            <div className="curtain-move">
              <div className="curtain-ball">
                <div className="curtain-dimples">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            </div>
            <div className="curtain-pole" />
            <svg aria-hidden="true" className="curtain-flag" width="40" height="26" viewBox="0 0 40 26">
              <path d="M40 1 L2 13 L40 25 Z" className="fill-pop" />
            </svg>
            {celebrated && (
              <div aria-hidden="true" className="curtain-bits">
                {BITS.map((bit, i) => (
                  <span
                    key={i}
                    className={cn("curtain-bit", bit.fill, bit.round && "rounded-full")}
                    style={{ "--dx": bit.dx, "--dy": bit.dy, "--r": bit.r }}
                  />
                ))}
              </div>
            )}
          </div>

          <p aria-hidden="true" className="min-h-[1.35em] max-w-[280px] text-base font-medium leading-[1.35] text-dim md:max-w-[380px] md:text-lg">
            {quip ? t(`loadQuip${quip}`, lang) : ""}
          </p>
        </div>

        <Bunting className="curtain-bunting" />
      </div>
    </div>
  );
}
