import { useEffect, useRef, useState } from "react";
import { BallSwatch } from "@/components/game/shop/Swatch";
import { drawBallSkin } from "@/game/ball-skin";
import { loadThree } from "@/game/polyfork";
import { cn } from "@/lib/utils";
import { quietShaderChecks } from "@/game/scene-kit";

// A ball turning on its pedestal: the real 3D ball, drawn with the course's own skin (src/game/ball-skin.js), in a
// little canvas of its own, on the pattern of LiveCitizen.jsx. The flat swatch stands in until three.js arrives, for
// good if it cannot load, and again if the browser drops the WebGL context (iOS does). Still under reduced motion.
// Loaded only on the screen that shows it, and disposed when it goes. Decorative: the caller says what it is in words.
export default function LiveBall({ item, finish, size = 120, className }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let renderer = null;
    const parts = [];
    setReady(false);
    const canvas = canvasRef.current;
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      setReady(false);
    };

    (async () => {
      const THREE = await loadThree().catch(() => null);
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
      scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6ae, 1.8));
      const sun = new THREE.DirectionalLight(0xffffff, 2.4);
      sun.position.set(-2, 3, 4);
      scene.add(sun);

      const skin = document.createElement("canvas");
      skin.width = 256;
      skin.height = 128;
      drawBallSkin(skin.getContext("2d"), 256, 128, { ...item, finish });
      const texture = new THREE.CanvasTexture(skin);
      texture.colorSpace = THREE.SRGBColorSpace;
      const geometry = new THREE.SphereGeometry(1, 40, 28);
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: item.pattern === "metallic" || finish ? 0.24 : 0.42,
        metalness: item.pattern === "metallic" ? 0.35 : finish ? 0.2 : 0,
        emissive: new THREE.Color(item.emissive || "#000000"),
        emissiveIntensity: 0.1,
      });
      parts.push(texture, geometry, material);
      const ball = new THREE.Mesh(geometry, material);
      ball.rotation.x = 0.25;
      scene.add(ball);

      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
      camera.position.set(0, 0, 4.1);
      camera.lookAt(0, 0, 0);

      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced-motion");
      const start = performance.now();
      const draw = (now) => {
        if (disposed) return;
        if (!calm) ball.rotation.y = (now - start) / 2200;
        renderer.render(scene, camera);
        if (!calm) frame = requestAnimationFrame(draw);
      };
      draw(start);
      setReady(true);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas?.removeEventListener("webglcontextlost", lost);
      for (const part of parts) part.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss?.();
      }
    };
  }, [item, finish, size]);

  return (
    <span aria-hidden="true" className={cn("relative block", className)} style={{ width: size, height: size }}>
      {!ready && <BallSwatch item={item} finish={finish} size={size} className="absolute inset-0" />}
      <canvas key={`${item.id}|${finish || ""}|${size}`} ref={canvasRef} width={size} height={size} className={cn("absolute inset-0 h-full w-full", ready ? "opacity-100" : "opacity-0")} />
    </span>
  );
}
