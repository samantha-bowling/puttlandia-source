import { useEffect, useRef, useState } from "react";
import CitizenPortrait from "@/components/game/CitizenPortrait";
import { citizenParams } from "@/game/citizens";
import { loadAssetModule, loadHelperModule, loadThree, spawnAsset } from "@/game/polyfork";
import { cn } from "@/lib/utils";
import { quietShaderChecks } from "@/game/scene-kit";

// A citizen's passport photo as the real Polyfork model, turning slowly in a little canvas of its own. The flat
// portrait (CitizenPortrait) stands in until the model arrives, and for good if the CDN cannot be reached.
// Decorative: the caller says who it is in words.
// `snapshot`: drawn once, kept as a picture and the canvas let go (for small places that need no live model, such as
// the home screen's passport chip), cached by citizen and size so it is there at once next time.
// Posed from Polyfork's Idle clip before the first draw (as the town's statue is, src/game/town.js): the models ship
// with no animation, and without a clip a humanoid stands in its rig's T-pose, arms straight out. A turning portrait
// keeps the idle playing; a still or a snapshot holds the posed frame. Without the clips it is drawn as before.
const snapshots = new Map();

// The Idle clip on `model`, a moment in. Resolves to the animation, or null when the clips cannot be had.
async function poseIdle(clips, model) {
  if (!clips || typeof clips.animate !== "function") return null;
  try {
    const anim = await clips.animate(model, { clips: ["Idle"] });
    if (!anim || typeof anim.update !== "function") return null;
    anim.update(0.4);
    return anim;
  } catch {
    return null;
  }
}

// Lets go of what the animation made (its actions and the mixer's caches for the model).
function stopAnim(anim, model) {
  try {
    anim?.mixer?.stopAllAction();
    if (model) anim?.mixer?.uncacheRoot(model);
  } catch {
    // Nothing more to free.
  }
}

// `close`: the face alone, for a small round frame (the chip), instead of head and shoulders.
export default function LiveCitizen({ id, className, backdrop = "bg-tint-blush", still = false, snapshot = false, close = false }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [picture, setPicture] = useState(null);

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let renderer = null;
    let anim = null;
    let posed = null;
    setReady(false);
    setPicture(null);
    const canvasNow = canvasRef.current;
    const key = `${id}|${canvasNow?.clientWidth || 0}x${canvasNow?.clientHeight || 0}|${close ? "close" : "bust"}`;
    if (snapshot && snapshots.has(key)) {
      setPicture(snapshots.get(key));
      return undefined;
    }

    (async () => {
      const [THREE, mod, clips] = await Promise.all([loadThree().catch(() => null), loadAssetModule(id), loadHelperModule("clips.mjs")]);
      if (disposed || !THREE || !mod || !canvasRef.current) return;
      const model = spawnAsset(mod, citizenParams(id));
      if (!model) return;
      anim = await poseIdle(clips, model);
      posed = model;
      const canvas = canvasRef.current;
      if (disposed || !canvas) {
        // Unmounted while the clips came: the clean-up has already run.
        stopAnim(anim, model);
        anim = null;
        return;
      }

      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      quietShaderChecks(renderer);
      const width = canvas.clientWidth || 100;
      const height = canvas.clientHeight || 100;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);

      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6ae, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 2.2);
      sun.position.set(2, 4, 5);
      scene.add(sun);

      const pivot = new THREE.Group();
      pivot.add(model);
      scene.add(pivot);
      // Measured as posed: a skinned mesh keeps the box it last computed, and a T-pose's is wider.
      model.updateMatrixWorld(true);
      model.traverse((node) => {
        if (node.isSkinnedMesh) node.computeBoundingBox();
      });
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      model.position.x -= centre.x;
      model.position.z -= centre.z;

      // Head and shoulders: the top third of the figure fills the frame.
      const focusY = box.max.y - size.y * (close ? 0.13 : 0.17);
      const view = size.y * (close ? 0.24 : 0.36);
      const camera = new THREE.PerspectiveCamera(28, width / height, 0.05, 50);
      camera.position.set(0, focusY, (view / 2) / Math.tan((28 * Math.PI) / 360) + size.z * 0.5);
      camera.lookAt(0, focusY, 0);

      const calm = still || snapshot || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced-motion");
      pivot.rotation.y = -0.35;
      const start = performance.now();
      let last = start;
      const draw = (now) => {
        if (disposed) return;
        if (!calm) {
          pivot.rotation.y = -0.35 + Math.sin((now - start) / 1400) * 0.45;
          if (anim) {
            try {
              anim.update(Math.min(0.1, Math.max(0, (now - last) / 1000)));
            } catch {
              anim = null;
            }
          }
          last = now;
        }
        renderer.render(scene, camera);
        if (!calm) frame = requestAnimationFrame(draw);
      };
      draw(start);
      if (snapshot) {
        // Read straight after drawing, in the same task, so the picture is there without keeping the drawing buffer.
        const url = canvas.toDataURL("image/png");
        // Kept only when posed, so a T-pose drawn while the clips were out of reach is tried again next time.
        if (anim) snapshots.set(key, url);
        stopAnim(anim, model);
        anim = null;
        renderer.dispose();
        renderer.forceContextLoss?.();
        renderer = null;
        setPicture(url);
        return;
      }
      setReady(true);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      stopAnim(anim, posed);
      anim = null;
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss?.();
      }
    };
  }, [id, still, snapshot, close]);

  return (
    <span aria-hidden="true" className={cn("relative block overflow-hidden", backdrop, className)}>
      {!ready && !picture && <CitizenPortrait id={id} backdrop="bg-transparent" className="absolute inset-0 h-full w-full" />}
      <canvas ref={canvasRef} className={cn("absolute inset-0 h-full w-full", ready ? "opacity-100" : "opacity-0")} />
      {picture && <img src={picture} alt="" className="absolute inset-0 h-full w-full" />}
    </span>
  );
}