import { useEffect, useRef, useState } from "react";
import { loadAssetModule, loadThree, spawnAsset } from "@/game/polyfork";
import { readSessionTier, startTier } from "@/lib/graphics-tier";
import { LANDMARKS } from "@/lib/game-data/landmarks";
import { holdScenes } from "@/lib/scene-hold";
import { quietShaderChecks } from "@/game/scene-kit";

// A province's landmark turning once on a lit plinth: Freedom of the Province's moment (docs/design/m3a-ground.md
// 1.2a and 4.3, milestone 3 step 3.6; the canvas, ProvFreedom). The real Polyfork model the district and the map
// already use (src/lib/game-data/landmarks.js), on the pattern of the Garage's LiveCar: one renderer while it is on
// screen, the model let go when it goes. It turns once, slowly, and stops at its best angle; `onTurned` says when.
//
// Costs, so a phone never feels it: the scene behind holds on its last frame while this draws (src/lib/scene-hold.js);
// the light graphics tier draws at a pixel ratio of 1.25 without antialias and at half the frame rate; reduced motion
// draws it once, still. No CDN, no WebGL, or a lost context: `fallback` stays (the crest), and onTurned comes at once.
// Decorative: the caller says what it is in words.

const TURN_MS = 4200;
const BEST = -0.5; // the angle it rests at: a three-quarter view

function disposeModel(model) {
  model?.traverse((node) => {
    if (node.isMesh) node.geometry?.dispose();
  });
}

function tierNow() {
  try {
    return startTier({ coarsePointer: window.matchMedia?.("(pointer: coarse)").matches, sessionTier: readSessionTier(window.sessionStorage) });
  } catch {
    return "full";
  }
}

// `asset` and `params` turn any model instead of a province's landmark (a gift on the gift tray's plinth); `loop` keeps
// it turning slowly for as long as it is on screen (onTurned comes after the first turn).
export default function LiveLandmark({ provinceId, asset = null, params = null, width = 300, height = 260, calm = false, loop = false, onTurned, fallback = null }) {
  const canvasRef = useRef(null);
  const [shown, setShown] = useState(false);
  const turned = useRef(onTurned);
  turned.current = onTurned;
  const landmark = LANDMARKS[provinceId] || null;
  const spec = asset ? { asset, params } : landmark;
  const specKey = spec ? `${spec.asset}|${JSON.stringify(spec.params || {})}` : "";

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let renderer = null;
    let model = null;
    let told = false;
    const done = () => {
      if (told) return;
      told = true;
      turned.current?.();
    };
    const canvas = canvasRef.current;
    const release = holdScenes();
    // A CDN that never answers: after 6 s the moment goes on without the model (the fallback stays).
    const giveUp = setTimeout(done, 6000);
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      setShown(false);
      done();
    };
    (async () => {
      const [THREE, mod] = await Promise.all([loadThree().catch(() => null), spec ? loadAssetModule(spec.asset).catch(() => null) : null]);
      if (disposed) return;
      if (!THREE || !mod || !canvas) return done();
      model = spawnAsset(mod, spec.params);
      if (!model) return done();
      const light = tierNow() === "light";
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !light });
        quietShaderChecks(renderer);
      } catch {
        return done();
      }
      canvas.addEventListener("webglcontextlost", lost);
      renderer.setPixelRatio(light ? 1.25 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6ae, 1.9));
      const sun = new THREE.DirectionalLight(0xffffff, 2.6);
      sun.position.set(-3, 6, 5);
      scene.add(sun);
      const pivot = new THREE.Group();
      scene.add(pivot);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      model.position.set(-centre.x, -box.min.y, -centre.z);
      pivot.add(model);
      const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 400);
      const reach = Math.max(size.x, size.z) * 0.6 + size.y * 0.35;
      const distance = reach / Math.tan((30 * Math.PI) / 360) / Math.min(1, width / height);
      camera.position.set(0, size.y * 0.55 + distance * 0.22, distance);
      camera.lookAt(0, size.y * 0.45, 0);
      clearTimeout(giveUp);
      if (told) return;
      setShown(true);
      if (calm) {
        pivot.rotation.y = BEST;
        renderer.render(scene, camera);
        return done();
      }
      const start = performance.now();
      let last = 0;
      const draw = (now) => {
        if (disposed) return;
        const t = loop ? ((now - start) / TURN_MS) % 1 : Math.min(1, (now - start) / TURN_MS);
        if (loop && now - start >= TURN_MS) done();
        // Half the frame rate on the light tier.
        if (!light || now - last > 30 || t === 1) {
          last = now;
          const eased = loop ? t : t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          pivot.rotation.y = BEST - Math.PI * 2 * (1 - eased);
          renderer.render(scene, camera);
        }
        if (loop || t < 1) frame = requestAnimationFrame(draw);
        else done();
      };
      frame = requestAnimationFrame(draw);
    })();
    return () => {
      disposed = true;
      clearTimeout(giveUp);
      cancelAnimationFrame(frame);
      canvas?.removeEventListener("webglcontextlost", lost);
      disposeModel(model);
      renderer?.dispose();
      renderer?.forceContextLoss?.();
      release();
    };
    // The model's id and knobs say everything that matters about it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specKey, width, height, calm, loop]);

  return (
    <span aria-hidden="true" className="relative block" style={{ width, height }}>
      {!shown && fallback ? <span className="absolute inset-0 flex items-center justify-center">{fallback}</span> : null}
      <canvas ref={canvasRef} width={width} height={height} className={`absolute inset-0 h-full w-full ${shown ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}
