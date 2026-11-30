// Part of a walkable district's engine (src/game/district.js), which wires these together. three.js is
// injected, never imported (cdn.js says why).
//
// Understudies from primitives for a district's landmark and its creatures, at the model's real size, shown
// until the Polyfork model arrives (or for good, if it cannot be fetched). Each stands on y = 0, front +Z.
import { flamingoFloat } from "../seaside-follies";

// The landmark's understudy, by its `shape` (src/game/districts/landmarks.js), `size` [w, h, d] in metres.
export function landmarkStandIn(THREE, kit, palette, landmark) {
  const { standard, mesh } = kit;
  const [w, h, d] = landmark.size;
  const colour = landmark.colour;
  const g = new THREE.Group();
  const add = (geometry, tint, y) => {
    const part = mesh(geometry, standard(tint));
    part.position.y = y;
    g.add(part);
    return part;
  };
  const r = Math.min(w, d) / 2;
  switch (landmark.shape) {
    case "flamingo-float":
      g.add(flamingoFloat(THREE, kit, { scale: h / 3.6, pink: colour }));
      break;
    case "cake":
      add(new THREE.CylinderGeometry(r, r, h * 0.4, 20), colour, h * 0.2);
      add(new THREE.CylinderGeometry(r * 0.72, r * 0.72, h * 0.32, 20), palette.cream, h * 0.56);
      add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, h * 0.28, 20), colour, h * 0.86);
      break;
    case "windmill":
      add(new THREE.CylinderGeometry(r * 0.55, r * 0.8, h * 0.72, 10), palette.cream, h * 0.36);
      add(new THREE.ConeGeometry(r * 0.7, h * 0.16, 10), colour, h * 0.8);
      for (let i = 0; i < 4; i++) {
        const sail = mesh(new THREE.BoxGeometry(w * 0.08, w * 0.48, 0.12), standard(palette.wood));
        sail.position.set(0, h * 0.68, r * 0.7);
        sail.rotation.z = (i * Math.PI) / 2;
        sail.translateY(w * 0.24);
        g.add(sail);
      }
      break;
    case "rocket":
      add(new THREE.CylinderGeometry(r * 0.3, r * 0.34, h * 0.7, 14), palette.cream, h * 0.35);
      add(new THREE.ConeGeometry(r * 0.3, h * 0.3, 14), colour, h * 0.85);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(new THREE.BoxGeometry(0.15, h * 0.2, r * 0.6), standard(colour));
        fin.position.set(Math.sin((i * Math.PI) / 2) * r * 0.45, h * 0.1, Math.cos((i * Math.PI) / 2) * r * 0.45);
        fin.rotation.y = (i * Math.PI) / 2;
        g.add(fin);
      }
      break;
    case "cone":
      add(new THREE.ConeGeometry(r, h, 12), colour, h / 2);
      break;
    case "spire":
      add(new THREE.CylinderGeometry(r * 0.12, r * 0.2, h * 0.75, 8), palette.cream, h * 0.375);
      add(new THREE.SphereGeometry(r * 0.6, 12, 8), colour, h * 0.8);
      break;
    case "ball":
      add(new THREE.SphereGeometry(Math.min(r, h / 2), 16, 12), colour, Math.min(r, h / 2));
      break;
    case "drum":
      add(new THREE.CylinderGeometry(r, r * 0.85, h, 18), colour, h / 2);
      break;
    case "disc":
      add(new THREE.CylinderGeometry(r, r, Math.min(h, 1.2), 24), colour, Math.min(h, 1.2) / 2);
      break;
    default:
      add(new THREE.BoxGeometry(w, h, d), colour, h / 2);
  }
  return g;
}

// A creature's understudy: for now the only kind is a cow, a white body, a dark head, four legs.
export function creatureStandIn(THREE, kit, palette, creature) {
  const { standard, mesh } = kit;
  const s = (creature.height || 1.46) / 1.46;
  const g = new THREE.Group();
  const box = (w, h, d, colour, x, y, z) => {
    const part = mesh(new THREE.BoxGeometry(w * s, h * s, d * s), standard(colour));
    part.position.set(x * s, y * s, z * s);
    g.add(part);
  };
  box(0.8, 0.7, 1.7, "#FFFFFF", 0, 0.95, 0);
  box(0.42, 0.42, 0.5, palette.ink, 0, 1.2, 1.05);
  for (const [x, z] of [[-0.28, 0.6], [0.28, 0.6], [-0.28, -0.6], [0.28, -0.6]]) box(0.16, 0.6, 0.16, palette.ink, x, 0.3, z);
  return g;
}