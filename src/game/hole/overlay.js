// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never
// imported (cdn.js says why).
//
// THE OVERLAY: what is drawn over the hole that is not the hole. Later features draw through it rather than
// inside the engine. Today: the aim arrow (`setAim`, `clearAim`), the splash where a ball went into a pond
// (`splash`), and the colourblind badges (`makeBadge`; each badge rides on its obstacle, so it moves with it).
// Markers and lines for the RPG (a bank preview, a countdown) belong here when they are built.
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { canvasTexture } from "../scene-kit";
import { TAU } from "./util";
import { aimArrowLength } from "@/lib/hole-aids";


// A shape badge that floats over an obstacle in colourblind mode, so type never depends on colour alone.
export function makeBadge(THREE, type) {
  const info = OBSTACLE_CATALOG.find((o) => o.id === type);
  const texture = canvasTexture(THREE, 128, 128, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(6, 6, 116, 116, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#000000";
    ctx.lineWidth = 9;
    ctx.lineJoin = "round";
    ctx.beginPath();
    const shape = info?.shape || "circle";
    if (shape === "cross") {
      ctx.moveTo(36, 22);
      ctx.lineTo(92, 78);
      ctx.moveTo(92, 22);
      ctx.lineTo(36, 78);
      ctx.stroke();
    } else if (shape === "triangle") {
      ctx.moveTo(64, 16);
      ctx.lineTo(98, 78);
      ctx.lineTo(30, 78);
      ctx.closePath();
      ctx.fill();
    } else if (shape === "chevron") {
      // Four chevrons pointing out (the boost pad speeds the ball up whichever way it goes).
      ctx.moveTo(48, 34); ctx.lineTo(64, 18); ctx.lineTo(80, 34);
      ctx.moveTo(48, 94); ctx.lineTo(64, 110); ctx.lineTo(80, 94);
      ctx.moveTo(34, 48); ctx.lineTo(18, 64); ctx.lineTo(34, 80);
      ctx.moveTo(94, 48); ctx.lineTo(110, 64); ctx.lineTo(94, 80);
      ctx.stroke();
    } else if (shape === "hex") {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        ctx.lineTo(64 + Math.cos(a) * 32, 48 + Math.sin(a) * 32);
      }
      ctx.closePath();
      ctx.fill();
    } else if (shape === "square") {
      ctx.fillRect(36, 20, 56, 56);
    } else if (shape === "arch") {
      ctx.arc(64, 70, 30, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.arc(64, 48, 30, 0, TAU);
      ctx.fill();
    }
    ctx.font = "bold 30px monospace";
    ctx.textAlign = "center";
    ctx.fillText(type.slice(0, 3).toUpperCase(), 64, 114);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.setScalar(0.85);
  sprite.renderOrder = 20;
  return sprite;
}

export function createOverlay({ THREE, scene, decal, flat }) {
  // Splash: a ring that widens and fades where a ball went into a pond.
  const splashRing = decal(new THREE.RingGeometry(0.34, 0.46, 28), flat("#ffffff", { transparent: true, opacity: 0 }), 0.014, 7);
  splashRing.visible = false;
  scene.add(splashRing);
  let splashT = 1;
  function splashAt(x, z, y = 0) {
    splashRing.position.set(x, y + 0.014, z);
    splashRing.visible = true;
    splashT = 0;
  }

  // The aim arrow: dots and a head along the putt, green to red with its power.
  const aimGroup = new THREE.Group();
  aimGroup.visible = false;
  scene.add(aimGroup);
  const aimMaterial = flat("#fef08a", { transparent: true, opacity: 0.95, depthTest: false });
  const aimDots = [];
  const aimDotGeometry = new THREE.CircleGeometry(0.1, 12);
  for (let i = 0; i < 9; i++) {
    const dot = new THREE.Mesh(aimDotGeometry, aimMaterial);
    dot.rotation.x = -Math.PI / 2;
    dot.renderOrder = 15;
    aimGroup.add(dot);
    aimDots.push(dot);
  }
  const aimHeadShape = new THREE.Shape();
  aimHeadShape.moveTo(0, 0.34);
  aimHeadShape.lineTo(0.26, -0.14);
  aimHeadShape.lineTo(-0.26, -0.14);
  aimHeadShape.closePath();
  const aimHead = new THREE.Mesh(new THREE.ShapeGeometry(aimHeadShape), aimMaterial);
  aimHead.rotation.x = -Math.PI / 2;
  aimHead.renderOrder = 15;
  aimGroup.add(aimHead);
  const aimColors = [new THREE.Color("#34d399"), new THREE.Color("#fbbf24"), new THREE.Color("#f43f5e")];

  const arrow = { x: 0, z: 0, length: 0 }; // where the arrow is, so a guide can start past its head
  function setAim({ at, angle, power }) {
    aimGroup.visible = power > 0.04;
    // A guide is drawn only with the arrow: hidden in the same frame as it, whatever hides it (the merged tracks'
    // review, 2026-11-19: it could stay a frame behind the arrow). setGuide shows it again.
    if (!aimGroup.visible) {
      guideGroup.visible = false;
      return;
    }
    const length = aimArrowLength(power);
    arrow.x = at.x;
    arrow.z = at.z;
    arrow.length = length;
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    aimGroup.position.set(at.x, (at.y || 0) + 0.06, at.z);
    aimDots.forEach((dot, i) => {
      const d = 0.72 + (i / aimDots.length) * (length - 0.72);
      dot.position.set(dirX * d, 0, dirZ * d);
      dot.visible = d < length - 0.2;
    });
    aimHead.position.set(dirX * length, 0, dirZ * length);
    aimHead.rotation.z = angle + Math.PI;
    if (power < 0.5) aimMaterial.color.lerpColors(aimColors[0], aimColors[1], power * 2);
    else aimMaterial.color.lerpColors(aimColors[1], aimColors[2], (power - 0.5) * 2);
  }
  function clearAim() {
    aimGroup.visible = false;
    guideGroup.visible = false;
  }

  // A guide an optional layer draws while aiming (src/lib/hole-aids.js): dots along the points given, at the turf's
  // height, drawn over everything else on the turf, white with an ink rim so they read on any lane's colour. A point
  // marked `bank` (the Spirit Level's first bank, mobile sweep #4) gets a ring, shown even under the arrow, and a line
  // with a bank starts past the arrow's head. Nothing is drawn, or made, unless a layer asks.
  const guideGroup = new THREE.Group();
  guideGroup.visible = false;
  scene.add(guideGroup);
  const guideDots = [];
  let guideKit = null;
  let guideMaterial = null;
  let guideRimMaterial = null;
  function guideParts() {
    if (!guideKit) {
      guideMaterial = flat("#ffffff", { transparent: true, opacity: 0.95, depthTest: false });
      guideRimMaterial = flat("#1d1b2e", { transparent: true, opacity: 0.55, depthTest: false });
      guideKit = { dot: new THREE.CircleGeometry(0.1, 12), rim: new THREE.CircleGeometry(0.15, 14), ring: new THREE.RingGeometry(0.22, 0.31, 24), ringRim: new THREE.RingGeometry(0.17, 0.36, 24) };
      const flatOn = (object, order) => {
        object.rotation.x = -Math.PI / 2;
        object.renderOrder = order;
        return object;
      };
      const bank = new THREE.Group();
      bank.add(flatOn(new THREE.Mesh(guideKit.ringRim, guideRimMaterial), 16), flatOn(new THREE.Mesh(guideKit.ring, guideMaterial), 17), flatOn(new THREE.Mesh(guideKit.dot, guideMaterial), 17));
      bank.visible = false;
      guideGroup.add(bank);
      guideKit.bank = bank;
      guideKit.flatOn = flatOn;
    }
    return guideKit;
  }
  function setGuide(points, heightAt = () => 0) {
    if (!points || !points.length) {
      guideGroup.visible = false;
      return;
    }
    const kit = guideParts();
    // A banked line starts past the arrow's head; a short line with no bank is drawn whole, over the arrow.
    const bank = points.find((p) => p.bank);
    const clear = bank ? arrow.length + 0.3 : 0;
    const dots = points.filter((p) => !p.bank && Math.hypot(p.x - arrow.x, p.z - arrow.z) > clear);
    while (guideDots.length < dots.length) {
      const dot = new THREE.Group();
      dot.add(kit.flatOn(new THREE.Mesh(kit.rim, guideRimMaterial), 16), kit.flatOn(new THREE.Mesh(kit.dot, guideMaterial), 17));
      guideGroup.add(dot);
      guideDots.push(dot);
    }
    guideDots.forEach((dot, i) => {
      const point = dots[i];
      dot.visible = Boolean(point);
      if (point) dot.position.set(point.x, (heightAt(point.x, point.z) || 0) + 0.07, point.z);
    });
    kit.bank.visible = Boolean(bank);
    if (bank) kit.bank.position.set(bank.x, (heightAt(bank.x, bank.z) || 0) + 0.08, bank.z);
    guideGroup.visible = dots.length > 0 || Boolean(bank);
  }
  function update(dt, reducedMotion) {
    if (splashT < 1) {
      splashT = Math.min(1, splashT + dt * (reducedMotion ? 4 : 1.6));
      splashRing.scale.setScalar(1 + splashT * 2.4);
      splashRing.material.opacity = 0.9 * (1 - splashT);
      splashRing.visible = splashT < 1;
    }
  }
  return { setAim, clearAim, setGuide, splash: splashAt, update };
}
