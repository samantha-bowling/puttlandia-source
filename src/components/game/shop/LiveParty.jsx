import { useEffect, useRef, useState } from "react";
import { PartySwatch } from "@/components/game/shop/Swatch";
import { partyOf } from "@/economy/party";
import { loadThree } from "@/game/polyfork";
import { COLOR } from "@/design/tokens";
import { cn } from "@/lib/utils";
import { quietShaderChecks } from "@/game/scene-kit";

// A party on its pedestal: the real Cheer or Ace Party (src/game/party.js), thrown from a little green with a cup, again
// and again, in a canvas of its own, on the pattern of LiveBall.jsx. The flat burst stands in until three.js arrives,
// for good if it cannot load, and again if the browser drops the WebGL context. Under reduced motion it is shown still.
// Loaded only on the screen that shows it, and disposed when it goes. Decorative: the caller says what it is in words.
const PAUSE_SECONDS = 0.8;

export default function LiveParty({ item, size = 140, className }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let renderer = null;
    let party = null;
    const parts = [];
    setReady(false);
    const canvas = canvasRef.current;
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      setReady(false);
    };
    const description = partyOf(item);

    (async () => {
      if (!description) return;
      const [THREE, { createParty }] = await Promise.all([loadThree().catch(() => null), import("@/game/party")]);
      if (disposed || !THREE || !canvas) return;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        quietShaderChecks(renderer);
      } catch {
        return;
      }
      canvas.addEventListener("webglcontextlost", lost);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size, false);

      const scene = new THREE.Scene();
      const green = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ color: COLOR.turf }));
      green.rotation.x = -Math.PI / 2;
      const cup = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: COLOR.ink }));
      cup.rotation.x = -Math.PI / 2;
      cup.position.y = 0.01;
      scene.add(green, cup);
      parts.push(green.geometry, green.material, cup.geometry, cup.material);

      // An Ace Party goes higher: the camera stands further back.
      const ace = description.tier === "ace_party";
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
      camera.position.set(0, ace ? 4.2 : 2.6, ace ? 9.5 : 6.2);
      camera.lookAt(0, ace ? 3.2 : 1, 0);

      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced-motion");
      party = createParty({ THREE, scene, party: description, at: { x: 0, z: 0 }, reducedMotion: calm });
      if (!party) return;
      party.play();
      let last = performance.now();
      let rest = 0;
      const draw = (now) => {
        if (disposed) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!calm) {
          party.update(dt, now / 1000);
          // Again, after a pause.
          if (!party.active) {
            rest += dt;
            if (rest >= PAUSE_SECONDS) {
              rest = 0;
              party.play();
            }
          }
        }
        renderer.render(scene, camera);
        if (!calm) frame = requestAnimationFrame(draw);
      };
      draw(last);
      setReady(true);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas?.removeEventListener("webglcontextlost", lost);
      party?.dispose();
      for (const part of parts) part.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss?.();
      }
    };
  }, [item, size]);

  return (
    <span aria-hidden="true" className={cn("relative block", className)} style={{ width: size, height: size }}>
      {!ready && <PartySwatch item={item} size={size} className="absolute inset-0" />}
      <canvas key={`${item.id}|${size}`} ref={canvasRef} width={size} height={size} className={cn("absolute inset-0 h-full w-full rounded-full", ready ? "opacity-100" : "opacity-0")} />
    </span>
  );
}
