import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  blades: { axis: 'y', range: [0, 360], type: 'spin' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'aero',
    options: ['aero', 'brass', 'sky'],
  },
  housing: { type: 'color', default: '#f9f5ec' },
  grille: { type: 'color', default: '#2a3f8f' },
  blades: { type: 'color', default: '#b63735' },
};

const COLORWAYS = {
  aero: {
    housing: '#f9f5ec',
    grille: '#2a3f8f',
    blades: '#b63735',
  },
  brass: {
    housing: '#e1af0f',
    grille: '#33312f',
    blades: '#f9f5ec',
  },
  sky: {
    housing: '#7fb0cf',
    grille: '#f9f5ec',
    blades: '#e8a825',
  },
};

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function makeLatheRing(points, segments = 12) {
  const pts = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, segments);
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const housingColor = opts.housing ?? preset.housing;
  const grilleColor = opts.grille ?? preset.grille;
  const bladesColor = opts.blades ?? preset.blades;

  const darkDeep = '#211f1d';
  const darkDetail = '#33312f';
  const brassAccent = '#c9a24a';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'updraft-fan';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // --- 1. Grounded Dark Stepped Plinth Rim (y = 0.00..0.07, outer radius 0.90 -> 1.80 across) ---
  const plinthGeo = makeLatheRing(
    [
      [0.9, 0.0],
      [0.9, 0.04],
      [0.86, 0.07],
    ],
    10
  );
  addStatic(plinthGeo, darkDetail);

  // --- 2. Bevelled Round Housing Shell (y = 0.07..0.35, sloping cleanly to flat top) ---
  const housingGeo = makeLatheRing(
    [
      [0.86, 0.07],
      [0.77, 0.3],
      [0.72, 0.35],
    ],
    10
  );
  addStatic(housingGeo, housingColor);

  // --- 3. Stepped Top Grille Rim Ring (flush at y = 0.35, nothing above 0.35) ---
  const rimGeo = makeLatheRing(
    [
      [0.72, 0.35],
      [0.62, 0.35],
      [0.62, 0.31],
    ],
    10
  );
  addStatic(rimGeo, grilleColor);

  // --- 4. Deep Dark Interior Fan Shaft (reads clearly as an air well from 45° overhead) ---
  const wellGeo = makeLatheRing(
    [
      [0.62, 0.31],
      [0.62, 0.03],
      [0.0, 0.03],
    ],
    10
  );
  addStatic(wellGeo, darkDeep);

  // --- 5. Flat Top Grille Bars & Concentric Rings (flush top at y = 0.35, thickness 0.03) ---
  // 6 chunky radial bars from inner hub ring (r = 0.17) to outer rim (r = 0.63)
  const barLen = 0.46;
  const barMidR = 0.4;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + Math.PI / 6;
    const bar = new THREE.BoxGeometry(barLen, 0.03, 0.055);
    bar.translate(barMidR, 0.335, 0);
    bar.rotateY(angle);
    addStatic(bar, grilleColor);
  }

  // Concentric inner grille ring framing the spinning nose cap (top at y = 0.35)
  const innerRing = makeLatheRing(
    [
      [0.21, 0.32],
      [0.21, 0.35],
      [0.16, 0.35],
      [0.16, 0.32],
    ],
    8
  );
  addStatic(innerRing, grilleColor);

  // Concentric mid-radius grille ring (r = 0.40..0.44, top at y = 0.35)
  const midRing = makeLatheRing(
    [
      [0.44, 0.322],
      [0.44, 0.35],
      [0.4, 0.35],
      [0.4, 0.322],
    ],
    8
  );
  addStatic(midRing, grilleColor);

  // --- 6. Two Side Intake Vents (left -x and right +x, nestled on the bevelled housing wall) ---
  for (const side of [-1, 1]) {
    const ventHousing = new THREE.BoxGeometry(0.11, 0.12, 0.36);
    ventHousing.rotateZ(side * 0.36);
    ventHousing.translate(side * 0.78, 0.17, 0);
    addStatic(ventHousing, darkDetail);

    const ventSlat = new THREE.BoxGeometry(0.04, 0.022, 0.28);
    ventSlat.rotateZ(side * 0.36);
    ventSlat.translate(side * 0.828, 0.17, 0);
    addStatic(ventSlat, brassAccent);
  }

  // --- 7. Four Tactile Brass Rim Rivets (flush at y = 0.35, never protruding above) ---
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rivet = new THREE.BoxGeometry(0.045, 0.016, 0.045);
    rivet.rotateY(a);
    rivet.translate(Math.cos(a) * 0.675, 0.342, Math.sin(a) * 0.675);
    addStatic(rivet, brassAccent);
  }

  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'housing';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- 8. Moving Part: blades (spin on y, range [0, 360], pivot at center) ---
  const bladesGroup = new THREE.Group();
  bladesGroup.name = 'blades';

  const bladeParts = [];
  const addBlade = (geo, colorHex) => {
    bladeParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Central rotor hub & bevelled nose cap visible through the open center grille ring (top at y = 0.34)
  const hubCyl = new THREE.CylinderGeometry(0.14, 0.15, 0.2, 6);
  hubCyl.translate(0, 0.17, 0);
  addBlade(hubCyl, darkDetail);

  const noseCap = new THREE.CylinderGeometry(0.08, 0.135, 0.07, 6);
  noseCap.translate(0, 0.305, 0);
  addBlade(noseCap, brassAccent);

  // 5 chunky pitched fan blades clearly visible beneath the grille
  const numBlades = 5;
  for (let i = 0; i < numBlades; i++) {
    const angle = (i * Math.PI * 2) / numBlades;
    const blade = new THREE.BoxGeometry(0.43, 0.026, 0.21);
    blade.rotateX(0.36); // ~21 deg pitch
    blade.translate(0.34, 0.18, 0);
    blade.rotateY(angle);
    addBlade(blade, bladesColor);
  }

  const mergedBlades = mergeGeometries(bladeParts, false);
  bladeParts.forEach((g) => g.dispose());
  const bladesMesh = new THREE.Mesh(mergedBlades, material);
  bladesMesh.name = 'blades-mesh';
  bladesMesh.castShadow = true;
  bladesMesh.receiveShadow = true;
  bladesGroup.add(bladesMesh);
  root.add(bladesGroup);

  return root;
}

export default createAsset;
