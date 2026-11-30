import { useEffect, useRef, useState } from "react";
import { loadAssetModule, loadThree, spawnAsset } from "@/game/polyfork";
import { applySurface } from "@/game/surface";
import { cropAssets, cropKey, dressCrop } from "@/game/crop-dress";
import { cn } from "@/lib/utils";
import { quietShaderChecks } from "@/game/scene-kit";

// A prop on a stage in a panel (round 6, the owner 2026-11-20: the machines a player works are models, like the rest
// of the town): one of the owner's own models (public/models/, an "own-" id) or Polyfork's, live in a little canvas of
// its own, seen three-quarters from the front right. Its moving parts are posed by its `rig`, and the game's words are
// drawn on its named faces. The drawn stand-in (`fallback`) shows until the model has arrived, and for good if it
// cannot. It draws only while something moves, so a still prop costs nothing between changes.
//   asset     the model's id ("own-taxi-meter")
//   params    createAsset's options ({ colorway })
//   pose      { part: 0..1 }: how far through its rig range each moving part stands; eased there (at once with
//             reduced motion)
//   faces     { face name: { key, w, h, draw(g, w, h) } }: drawn on that named face, again whenever `key` changes
//   label     what the prop shows, in words (the canvas is a picture); none for a prop the panel already says in words
//   surface   a finish over the whole model (src/game/surface.js): a Home & Garden piece's, or a champion's band
const DONE = 0.002;

export default function ModelStage({ asset, params = null, pose = {}, faces = {}, label, className, style, fallback = null, surface = null, crop = null }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // The latest pose and faces, read by the running scene without setting it up again.
  const want = useRef({ pose, faces });
  want.current = { pose, faces };
  const kick = useRef(() => {});
  const disposeScene = useRef(null);
  const paramsKey = JSON.stringify(params || {});

  // A plant's vegetables, as a key: the stage is built again only when they look different.
  const cropId = cropKey(crop);
  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let renderer = null;
    let observer = null;
    let canvasHeld = null;
    // The context gone (the browser's limit, the device under pressure): back to the drawn prop, for good.
    const lost = (event) => {
      event.preventDefault();
      setReady(false);
      setFailed(true);
    };
    const painted = new Map(); // face name -> { key, texture, material }
    setReady(false);
    setFailed(false);

    (async () => {
      const needs = crop ? cropAssets(crop) : [];
      const [THREE, mod, ...vegMods] = await Promise.all([loadThree().catch(() => null), loadAssetModule(asset), ...needs.map((id) => loadAssetModule(id))]);
      const canvas = canvasRef.current;
      if (disposed || !THREE || !mod || !canvas) return;
      const model = spawnAsset(mod, JSON.parse(paramsKey));
      if (!model) return;
      // A plant's vegetables (src/game/crop-dress.js).
      if (crop) dressCrop(THREE, model, crop, Object.fromEntries(needs.map((id, n) => [id, vegMods[n]]).filter(([, m]) => m)), spawnAsset);
      if (surface) applySurface(THREE, model, surface);
      const rig = mod.rig || {};

      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        quietShaderChecks(renderer);
      } catch {
        // No WebGL here, or no context to spare: the drawn prop stays.
        setFailed(true);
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
      scene.add(model);

      // The parts' rest places, so a pose is always measured from where the model was made.
      const parts = Object.entries(rig)
        .map(([name, r]) => {
          const node = model.getObjectByName(name);
          return node ? { name, r, node, base: r.type === "slide" ? node.position[r.axis] : node.rotation[r.axis], now: 0 } : null;
        })
        .filter(Boolean);
      const place = (part) => {
        const [from, to] = part.r.range;
        const value = from + (to - from) * part.now;
        if (part.r.type === "slide") part.node.position[part.r.axis] = part.base + value;
        else part.node.rotation[part.r.axis] = part.base + THREE.MathUtils.degToRad(value);
      };

      // A soft shadow on the stage under the model, drawn once.
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const shadow = document.createElement("canvas");
      shadow.width = shadow.height = 128;
      const sg = shadow.getContext("2d");
      const glow = sg.createRadialGradient(64, 64, 8, 64, 64, 62);
      glow.addColorStop(0, "rgba(59,33,20,0.28)");
      glow.addColorStop(1, "rgba(59,33,20,0)");
      sg.fillStyle = glow;
      sg.fillRect(0, 0, 128, 128);
      const shadowTexture = new THREE.CanvasTexture(shadow);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.5, size.z * 1.6), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(centre.x, 0.001, centre.z);
      scene.add(floor);

      // Three-quarters from the front right and a little above, the model filling the frame with a margin.
      const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
      const radius = size.length() / 2;
      const aim = (width, height) => {
        camera.aspect = width / height;
        const fit = radius / Math.sin(THREE.MathUtils.degToRad(15)) / Math.min(1, camera.aspect) * 0.92;
        camera.position.set(centre.x + fit * 0.5, centre.y + fit * 0.38, centre.z + fit * 0.78);
        camera.lookAt(centre);
        camera.updateProjectionMatrix();
      };
      const resize = () => {
        const width = canvas.clientWidth || 200;
        const height = canvas.clientHeight || 200;
        renderer.setSize(width, height, false);
        aim(width, height);
      };
      resize();

      const paintFaces = () => {
        for (const [name, spec] of Object.entries(want.current.faces || {})) {
          if (!spec || painted.get(name)?.key === spec.key) continue;
          const face = model.getObjectByName(name);
          if (!face?.isMesh) continue;
          const w = spec.w || 512;
          const h = spec.h || 128;
          const surface = document.createElement("canvas");
          surface.width = w;
          surface.height = h;
          spec.draw(surface.getContext("2d"), w, h);
          const texture = new THREE.CanvasTexture(surface);
          texture.colorSpace = THREE.SRGBColorSpace;
          const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0 });
          const old = painted.get(name);
          old?.texture.dispose();
          old?.material.dispose();
          face.material = material;
          painted.set(name, { key: spec.key, texture, material });
        }
      };

      const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced-motion");
      let last = 0;
      const step = (now) => {
        frame = 0;
        if (disposed) return;
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
        last = now;
        let moving = false;
        for (const part of parts) {
          const target = Math.max(0, Math.min(1, Number(want.current.pose?.[part.name]) || 0));
          if (calm() || !dt) part.now = calm() ? target : part.now;
          else part.now += (target - part.now) * Math.min(1, dt * 14);
          if (Math.abs(target - part.now) < DONE) part.now = target;
          else moving = true;
          place(part);
        }
        paintFaces();
        renderer.render(scene, camera);
        if (moving) frame = requestAnimationFrame(step);
        else last = 0;
      };
      kick.current = () => {
        if (!frame && !disposed) frame = requestAnimationFrame(step);
      };
      // The first picture in its pose at once (no easing in from rest as it appears).
      for (const part of parts) {
        part.now = Math.max(0, Math.min(1, Number(want.current.pose?.[part.name]) || 0));
        place(part);
      }
      paintFaces();
      renderer.render(scene, camera);
      observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
        resize();
        kick.current();
      }) : null;
      observer?.observe(canvas);
      setReady(true);

      disposeScene.current = () => {
        for (const { texture, material } of painted.values()) {
          texture.dispose();
          material.dispose();
        }
        shadowTexture.dispose();
        scene.traverse((node) => {
          node.geometry?.dispose?.();
          if (node.material && !Array.isArray(node.material)) node.material.dispose?.();
        });
      };
    })();

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      canvasHeld?.removeEventListener("webglcontextlost", lost);
      disposeScene.current?.();
      disposeScene.current = null;
      kick.current = () => {};
      renderer?.dispose();
      // Give the context back now, not when the canvas is collected: browsers keep only about sixteen, and the
      // oldest to go would be the town's own.
      renderer?.forceContextLoss?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset, paramsKey, surface, cropId]);

  // A new pose or new words: draw again (and keep drawing while anything moves).
  const poseKey = JSON.stringify(pose);
  const facesKey = Object.entries(faces)
    .map(([name, spec]) => `${name}:${spec?.key}`)
    .join("|");
  useEffect(() => {
    kick.current();
  }, [poseKey, facesKey]);

  return (
    <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("relative block", className)} style={style}>
      {/* A new canvas for each model: a context given back stays lost, so a new model never reuses its canvas. */}
      {!failed && <canvas key={`${asset}|${paramsKey}`} ref={canvasRef} aria-hidden="true" className={cn("absolute inset-0 h-full w-full transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")} />}
      {/* The drawn prop until the model shows (it fades out as the model fades in), and for good if it cannot. */}
      {fallback && (
        <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-300", ready ? "opacity-0" : "opacity-100")}>
          {fallback}
        </span>
      )}
    </span>
  );
}
