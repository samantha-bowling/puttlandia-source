import { useEffect, useRef, useState } from "react";
import { drawBallSkin } from "@/game/ball-skin";
import { loadAssetModule, loadThree, spawnAsset } from "@/game/polyfork";
import { applySurface } from "@/game/surface";
import { cropAssets, cropKey, dressCrop } from "@/game/crop-dress";
import { STAND_APPLE, STAND_ASSET, liesFlat, standParams } from "@/game/prize-stand";
import { quietShaderChecks } from "@/game/scene-kit";
import { cn } from "@/lib/utils";

// The shop's pedestal and the prize on it, in one little scene (owner, 2026-12-01): Polyfork's pedestal with its apple
// taken off, its cushion chosen for the prize (src/lib/cushion.js), and the prize sitting on the cushion in the same
// light. A ball turns, as LiveBall's does; a model stands still, as ModelStage's does. Everything is still under reduced
// motion. One WebGL context, given back when the stand goes. Until it is drawn, and for good if it cannot be (no WebGL,
// a model that will not load, a lost context), `onState(false)` keeps the drawn pedestal showing.
//   ball      { item, finish }: a ball, drawn with the course's own skin
//   model     { asset, params, surface, crop }: a Home & Garden piece or an accessory (src/game/home-preview.js)
//   colors    the prize's colours, for its cushion
const BALL_SIZE = 0.31; // the ball's radius, as a share of the pedestal's width
const MODEL_SIZE = 0.74; // a model's widest side, as a share of the pedestal's width

export default function PrizeStand({ ball = null, model = null, colors = [], className, onState }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  const report = useRef(onState);
  report.current = onState;
  const ballKey = ball ? JSON.stringify([ball.item?.id, ball.item?.color, ball.item?.emissive, ball.item?.pattern, ball.finish || ""]) : "";
  const modelKey = model ? JSON.stringify([model.asset, model.params || {}, model.surface || null, cropKey(model.crop || null)]) : "";
  const colorKey = colors.join(",");

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let renderer = null;
    let observer = null;
    let canvasHeld = null;
    const parts = [];
    const show = (on) => {
      if (disposed && on) return;
      setReady(on);
      report.current?.(on);
    };
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      show(false);
    };
    show(false);

    (async () => {
      const crop = model?.crop || null;
      const needs = crop ? cropAssets(crop) : [];
      const [THREE, standMod, prizeMod, ...vegMods] = await Promise.all([
        loadThree().catch(() => null),
        loadAssetModule(STAND_ASSET),
        model ? loadAssetModule(model.asset) : Promise.resolve(null),
        ...needs.map((id) => loadAssetModule(id)),
      ]);
      const canvas = canvasRef.current;
      if (disposed || !THREE || !standMod || !canvas || (model && !prizeMod)) return;
      const stand = spawnAsset(standMod, standParams(colors));
      if (!stand) return;
      stand.getObjectByName(STAND_APPLE)?.removeFromParent();

      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        quietShaderChecks(renderer);
      } catch {
        return;
      }
      canvasHeld = canvas;
      canvas.addEventListener("webglcontextlost", lost);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae9a, 1.6));
      const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
      sun.position.set(-1.2, 2.5, 2);
      scene.add(sun);
      scene.add(stand);
      stand.updateMatrixWorld(true);
      const top = new THREE.Box3().setFromObject(stand);
      const width = top.max.x - top.min.x;
      const middle = new THREE.Vector3((top.min.x + top.max.x) / 2, top.max.y, (top.min.z + top.max.z) / 2);

      let prize = null;
      let turns = false;
      if (ball) {
        const skin = document.createElement("canvas");
        skin.width = 256;
        skin.height = 128;
        drawBallSkin(skin.getContext("2d"), 256, 128, { ...ball.item, finish: ball.finish });
        const texture = new THREE.CanvasTexture(skin);
        texture.colorSpace = THREE.SRGBColorSpace;
        const geometry = new THREE.SphereGeometry(1, 40, 28);
        const material = new THREE.MeshStandardMaterial({
          map: texture,
          roughness: ball.item.pattern === "metallic" || ball.finish ? 0.24 : 0.42,
          metalness: ball.item.pattern === "metallic" ? 0.35 : ball.finish ? 0.2 : 0,
          emissive: new THREE.Color(ball.item.emissive || "#000000"),
          emissiveIntensity: 0.1,
        });
        parts.push(texture);
        prize = new THREE.Mesh(geometry, material);
        const radius = width * BALL_SIZE;
        prize.scale.setScalar(radius);
        prize.rotation.x = 0.25;
        prize.position.set(middle.x, middle.y + radius * 0.92, middle.z);
        turns = true;
      } else if (model) {
        prize = spawnAsset(prizeMod, model.params || {});
        if (!prize) return;
        if (crop) dressCrop(THREE, prize, crop, Object.fromEntries(needs.map((id, n) => [id, vegMods[n]]).filter(([, m]) => m)), spawnAsset);
        if (model.surface) applySurface(THREE, prize, model.surface);
        // A neck piece lies on the cushion with its front to the viewer, not on its point.
        if (liesFlat(model.params)) prize.rotation.x = -Math.PI / 2.4;
        prize.rotation.y = 0.35;
        prize.updateMatrixWorld(true);
        const raw = new THREE.Box3().setFromObject(prize);
        const across = Math.max(raw.max.x - raw.min.x, raw.max.z - raw.min.z) || 1;
        prize.scale.multiplyScalar((width * MODEL_SIZE) / across);
        prize.updateMatrixWorld(true);
        const placed = new THREE.Box3().setFromObject(prize);
        const mid = placed.getCenter(new THREE.Vector3());
        prize.position.set(middle.x - mid.x, middle.y - placed.min.y - width * 0.01, middle.z - mid.z);
      }
      if (prize) scene.add(prize);
      scene.updateMatrixWorld(true);

      // The whole stand framed from the front right and a little above, as the drawn one is seen.
      const all = new THREE.Box3().setFromObject(scene);
      const centre = all.getCenter(new THREE.Vector3());
      const camera = new THREE.PerspectiveCamera(24, 1, 0.01, 50);
      const dir = new THREE.Vector3(Math.sin(0.5), 0.3, Math.cos(0.5)).normalize();
      const corners = [];
      for (const x of [all.min.x, all.max.x]) for (const y of [all.min.y, all.max.y]) for (const z of [all.min.z, all.max.z]) corners.push(new THREE.Vector3(x, y, z));
      const aim = (w, h) => {
        camera.aspect = w / h;
        const half = THREE.MathUtils.degToRad(camera.fov / 2);
        let distance = 1;
        // Far enough that every corner is inside the frame, with a small margin.
        for (let n = 0; n < 2; n += 1) {
          camera.position.copy(centre).addScaledVector(dir, distance);
          camera.lookAt(centre);
          camera.updateMatrixWorld(true);
          let need = 0;
          for (const corner of corners) {
            const p = corner.clone().applyMatrix4(camera.matrixWorldInverse);
            const depth = -p.z;
            need = Math.max(need, Math.abs(p.y) / Math.tan(half) + (distance - depth), Math.abs(p.x) / (Math.tan(half) * camera.aspect) + (distance - depth));
          }
          distance = need * 1.04;
        }
        camera.position.copy(centre).addScaledVector(dir, distance);
        camera.lookAt(centre);
        camera.updateProjectionMatrix();
      };
      const resize = () => {
        const w = canvas.clientWidth || 200;
        const h = canvas.clientHeight || 240;
        renderer.setSize(w, h, false);
        aim(w, h);
      };
      resize();

      const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced-motion");
      const start = performance.now();
      const draw = (now) => {
        frame = 0;
        if (disposed) return;
        if (turns && prize && !calm()) prize.rotation.y = (now - start) / 2200;
        renderer.render(scene, camera);
        if (turns && !calm()) frame = requestAnimationFrame(draw);
      };
      draw(start);
      observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
        resize();
        if (!frame) draw(performance.now());
      }) : null;
      observer?.observe(canvas);
      parts.push({ dispose: () => scene.traverse((node) => {
        node.geometry?.dispose?.();
        if (node.material && !Array.isArray(node.material)) node.material.dispose?.();
      }) });
      show(true);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      canvasHeld?.removeEventListener("webglcontextlost", lost);
      for (const part of parts) part.dispose();
      renderer?.dispose();
      // Give the context back now: browsers keep only about sixteen.
      renderer?.forceContextLoss?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ballKey, modelKey, colorKey]);

  return (
    <span aria-hidden="true" className={cn("pointer-events-none block", className)}>
      {/* A new canvas for each prize: a context given back stays lost. */}
      <canvas key={`${ballKey}|${modelKey}|${colorKey}`} ref={canvasRef} className={cn("h-full w-full transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")} />
    </span>
  );
}
