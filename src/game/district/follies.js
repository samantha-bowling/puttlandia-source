// Part of a walkable district's engine (src/game/district.js), which wires these together. three.js is
// injected, never imported (cdn.js says why).
//
// The district's follies (`district.follies`): oversized seaside things drawn from primitives by
// src/game/seaside-follies.js, the same shapes the map's miniature uses, swapped for a model where one exists
// (src/game/folly-models.js). Floats bob on the lagoon unless
// motion is calmed. Returns the tick that bobs them.
import { buildFolly } from "../seaside-follies";
import { upgradeFolly } from "../folly-models";
import { yawFor } from "./models";

export function buildDistrictFollies({ THREE, scene, kit, district, coarsePointer, reducedMotion }) {
  const bobbers = [];
  for (const item of district.follies || []) {
    const folly = buildFolly(THREE, kit, item, { coarsePointer });
    if (!folly) continue;
    const holder = new THREE.Group();
    holder.position.set(item.x, 0, item.z);
    holder.rotation.y = yawFor(item.ry);
    holder.userData.folly = item.kind;
    holder.add(folly);
    scene.add(holder);
    upgradeFolly(THREE, folly, item.kind, { alive: () => Boolean(holder.parent) });
    if (item.bob && !reducedMotion) bobbers.push({ holder, ...item.bob, phase: item.x * 0.37 });
  }
  return (t) => {
    for (const b of bobbers) {
      b.holder.position.y = Math.sin(t * b.speed * Math.PI * 2 + b.phase) * b.amp;
      b.holder.rotation.z = Math.sin(t * b.speed * Math.PI + b.phase) * b.amp * 0.5;
    }
  };
}