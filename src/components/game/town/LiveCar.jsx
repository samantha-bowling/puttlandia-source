import { useEffect, useRef, useState } from "react";
import { dressCar, undressCar } from "@/game/car-finish";
import { loadAssetModule, loadThree, spawnAsset } from "@/game/polyfork";
import { cn } from "@/lib/utils";
import { quietShaderChecks } from "@/game/scene-kit";

// A car turning on the Garage's turntable: the real Polyfork model, built with the knobs it is driven with (`car` as
// paintedCar returns it, so a paint being tried shows on the car's own knob), in a canvas of its own, on the pattern of
// LiveBall.jsx. One renderer for as long as it is on screen: another car or another coat swaps the model, never the
// renderer (a canvas whose context was let go cannot be drawn on again). A block of the car's colour stands in until
// the model arrives, and for good if the CDN cannot be reached or the browser drops the WebGL context. Still under
// reduced motion. Disposed when it goes. Decorative: the caller says what it is in words.
// Only the geometry is let go: a Polyfork module may share its materials and textures between the models it spawns
// (the engine's own disposeTree leaves materials alone for the same reason).
function disposeModel(model) {
  undressCar(model);
  model?.traverse((node) => {
    if (node.isMesh) node.geometry?.dispose();
  });
}

export default function LiveCar({ car, width = 280, height = 160, className }) {
  const canvasRef = useRef(null);
  const stage = useRef(null); // { THREE, renderer, scene, camera, pivot, model, calm }
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const paramsKey = JSON.stringify(car?.params || {});

  // The renderer, the light and the turning, for as long as the component is on screen.
  useEffect(() => {
    let disposed = false;
    let frame = 0;
    const canvas = canvasRef.current;
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      setReady(false);
    };
    (async () => {
      const THREE = await loadThree().catch(() => null);
      if (disposed || !THREE || !canvas) return;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        quietShaderChecks(renderer);
      } catch {
        return;
      }
      canvas.addEventListener("webglcontextlost", lost);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6ae, 1.8));
      const sun = new THREE.DirectionalLight(0xffffff, 2.4);
      sun.position.set(-3, 5, 4);
      scene.add(sun);
      const pivot = new THREE.Group();
      scene.add(pivot);
      const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 200);
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced-motion");
      stage.current = { THREE, renderer, scene, camera, pivot, model: null, calm };
      pivot.rotation.y = -0.6;
      const start = performance.now();
      // Still under reduced motion: drawn once now and once per car (below), never every frame.
      const draw = (now) => {
        if (disposed) return;
        pivot.rotation.y = -0.6 + (now - start) / 3200;
        renderer.render(scene, camera);
        frame = requestAnimationFrame(draw);
      };
      if (calm) renderer.render(scene, camera);
      else frame = requestAnimationFrame(draw);
      setReady(true);
    })();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas?.removeEventListener("webglcontextlost", lost);
      const held = stage.current;
      stage.current = null;
      if (held) {
        disposeModel(held.model);
        held.renderer.dispose();
        held.renderer.forceContextLoss?.();
      }
      setReady(false);
    };
  }, [width, height]);

  // The car itself: built again for another car or another coat, in the same renderer.
  useEffect(() => {
    let stale = false;
    // The car on the turntable stays until the next one is in its place, so trying a tin never flashes the block.
    if (!car || !ready) return undefined;
    loadAssetModule(car.asset).then((mod) => {
      const held = stage.current;
      if (stale || !held || !mod) return;
      const model = spawnAsset(mod, car.params);
      if (!model) return;
      const { THREE, pivot, camera } = held;
      // Its decal and trim, drawn on before it is placed (src/game/car-finish.js).
      if (car.decal || car.trim) dressCar(THREE, model, { decal: car.decal, trim: car.trim, band: car.band });
      if (held.model) {
        pivot.remove(held.model);
        disposeModel(held.model);
      }
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      model.position.set(-centre.x, -box.min.y, -centre.z);
      pivot.add(model);
      held.model = model;
      // Far enough back that the car, turning, always fits the frame: its length across the frame's width (a wide frame
      // sees more across than up), and its height and depth, seen from a little above, up the frame's height. Before,
      // the length was fitted to the height alone, which left a wide frame's car small in the middle.
      const reach = Math.max(size.x, size.z) * 0.62 + size.y * 0.3;
      const half = Math.tan((30 * Math.PI) / 360);
      const across = reach / (half * (width / height));
      const up = (size.y * 0.55 + Math.max(size.x, size.z) * 0.22) / half;
      const distance = Math.max(across, up) * 1.04;
      camera.position.set(0, size.y * 0.9 + distance * 0.32, distance);
      camera.lookAt(0, size.y * 0.4, 0);
      if (held.calm) held.renderer.render(held.scene, camera);
      setShown(true);
    });
    return () => {
      stale = true;
    };
    // The car's id, asset and knobs say everything that matters about it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [car?.id, car?.asset, car?.finish, paramsKey, ready, width, height]);

  return (
    <span aria-hidden="true" className={cn("relative block", className)} style={{ width, height }}>
      {!(ready && shown) && car && (
        <span className="absolute inset-x-[18%] bottom-[18%] top-[38%] rounded-tile" style={{ background: car.standIn?.color, boxShadow: "inset -6px -8px 0 rgb(var(--pl-ink) / 0.14)" }} />
      )}
      <canvas key={`${width}x${height}`} ref={canvasRef} width={width} height={height} className={cn("absolute inset-0 h-full w-full", ready && shown ? "opacity-100" : "opacity-0")} />
    </span>
  );
}
