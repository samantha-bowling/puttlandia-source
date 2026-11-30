// Part of Puttington's engine (src/game/town.js), which wires these together. three.js is injected, never
// imported (cdn.js says why).
//
// The small kit everything in the square is built with: the palette and bands along a path, on top of the
// scene kit the four engines share (src/game/scene-kit.js: cached materials, meshes, decals, freeing).
import { createSceneKit } from "../scene-kit";

export function townPalette(highContrast) {
  return {
    grass: highContrast ? "#15803d" : "#B9E3A0",
    grassDark: highContrast ? "#166534" : "#A6D98A",
    paving: highContrast ? "#ffffff" : "#F6ECD2",
    pavingDark: highContrast ? "#0f172a" : "#E2D3AE",
    water: "#6FD0C8",
    cream: "#FFF8E7",
    ink: "#1e1b4b",
    gold: "#FFC533",
    wood: "#C68E5E",
    bark: "#8A5A3C",
    leaf: "#4F8F44",
    leafLight: "#7DBB6A",
    sky: highContrast ? "#f8fafc" : "#bae6fd",
    sand: highContrast ? "#ffffff" : "#EADBB4",
    pop: "#F0527A",
    paper: "#FFF8E7",
  };
}

export function createKit(THREE) {
  const { standard, mesh, decal: lay, disposeTree } = createSceneKit(THREE, { roughness: 0.85 });
  // A flat decal in one colour (see the scene kit's `decal`), with its own material.
  const decal = (geometry, color, y, { opacity = 1, order = 1 } = {}) => lay(geometry, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }), y, order);

  // A flat band along a polyline, `width` across, lying at height y.
  function bandGeometry(points, width) {
    const pos = [];
    const half = width / 2;
    const normalAt = (i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      return { x: -dz / d, z: dx / d };
    };
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i];
      const b = points[i + 1];
      const na = normalAt(i);
      const nb = normalAt(i + 1);
      const a1 = [a.x + na.x * half, a.z + na.z * half];
      const a2 = [a.x - na.x * half, a.z - na.z * half];
      const b1 = [b.x + nb.x * half, b.z + nb.z * half];
      const b2 = [b.x - nb.x * half, b.z - nb.z * half];
      // Lying flat: x and z become the plane's x and -y once the decal is turned face up.
      pos.push(a1[0], -a1[1], 0, b1[0], -b1[1], 0, b2[0], -b2[1], 0, a1[0], -a1[1], 0, b2[0], -b2[1], 0, a2[0], -a2[1], 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return g;
  }

  return { standard, mesh, decal, disposeTree, bandGeometry };
}
