import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  head: { axis: 'y', range: [0, 360], type: 'spin' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'brass',
    options: ['brass', 'garden', 'fete'],
  },
  base: { type: 'color', default: '#33312f' },
  head: { type: 'color', default: '#e1af0f' },
};

const COLORWAYS = {
  brass: {
    base: '#33312f',
    head: '#e1af0f',
  },
  garden: {
    base: '#5f8a4a',
    head: '#f9f5ec',
  },
  fete: {
    base: '#b63735',
    head: '#f9f5ec',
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

function makeLatheRing(points, segments = 10) {
  const pts = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, segments);
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const baseColor = opts.base ?? preset.base;
  const headColor = opts.head ?? preset.head;

  const darkDeep = '#211f1d';
  const brassCollar = '#e1af0f';
  const brassTrim = '#c9a24a';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'lawn-sprinkler';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // --- 1. Weighted Round Base (0.60 across -> r = 0.30, lowest vertex at y = 0) ---
  // Grounded dark lower plinth rim (y = 0.00..0.04)
  const plinthGeo = makeLatheRing(
    [
      [0.0, 0.0],
      [0.3, 0.0],
      [0.3, 0.04],
      [0.28, 0.06],
    ],
    8
  );
  addStatic(plinthGeo, darkDeep);

  // Main domed weighted cast-metal base (y = 0.06..0.18)
  const domeGeo = makeLatheRing(
    [
      [0.28, 0.06],
      [0.25, 0.13],
      [0.14, 0.18],
      [0.06, 0.18],
    ],
    8
  );
  addStatic(domeGeo, baseColor);

  // Tactile side hose-inlet coupling nut on -z
  const hoseNut = new THREE.CylinderGeometry(0.056, 0.056, 0.08, 6);
  hoseNut.rotateX(Math.PI / 2);
  hoseNut.translate(0, 0.09, -0.27);
  addStatic(hoseNut, brassCollar);

  // --- 2. Vertical Stem & Brass Collar (y = 0.18..0.58) ---
  const stemBaseRing = new THREE.CylinderGeometry(0.09, 0.105, 0.045, 6);
  stemBaseRing.translate(0, 0.195, 0);
  addStatic(stemBaseRing, brassTrim);

  const stemGeo = new THREE.CylinderGeometry(0.05, 0.058, 0.37, 6);
  stemGeo.translate(0, 0.395, 0);
  addStatic(stemGeo, baseColor);

  // Chunky brass collar near top of stem (y = 0.47..0.56)
  const collarGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.085, 6);
  collarGeo.translate(0, 0.515, 0);
  addStatic(collarGeo, brassCollar);

  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'base';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- 3. Moving Part: head (spin on y, range [0, 360], pivot at top of stem y = 0.58) ---
  const headPivotY = 0.58;
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  headGroup.position.set(0, headPivotY, 0);

  const headParts = [];
  const addHead = (geo, colorHex) => {
    headParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Central rotating swivel hub + domed cap (local y = 0.00..0.14 -> world 0.58..0.72)
  const swivelHub = new THREE.CylinderGeometry(0.072, 0.076, 0.09, 6);
  swivelHub.translate(0, 0.045, 0);
  addHead(swivelHub, headColor);

  const swivelCap = new THREE.CylinderGeometry(0.036, 0.068, 0.05, 6);
  swivelCap.translate(0, 0.115, 0);
  addHead(swivelCap, brassTrim);

  // Two symmetric angled spray arms ending in flared nozzles (reaching y ~ 0.80, span ~ 0.58)
  const armLen = 0.22;
  const armTiltZ = 0.38; // upward angle from horizontal (~22 deg)
  const nozzleLen = 0.075;

  const nozzleTips = [];
  for (const side of [-1, 1]) {
    // Arm starts at hub edge (0, 0.055, 0) and goes outward along side * +x, angled up
    const dx = side * Math.cos(armTiltZ);
    const dy = Math.sin(armTiltZ);

    const armGeo = new THREE.CylinderGeometry(0.024, 0.028, armLen, 6);
    // Align cylinder (+y) along (dx, dy, 0)
    armGeo.rotateZ(-side * (Math.PI / 2 - armTiltZ));
    armGeo.translate(dx * (armLen / 2 + 0.04), 0.055 + dy * (armLen / 2 + 0.04), 0);
    addHead(armGeo, headColor);

    // Joint elbow collar at outer end of arm
    const endX = dx * (armLen + 0.04);
    const endY = 0.055 + dy * (armLen + 0.04);

    // Nozzle angled upward and slightly tangentially for classic rotary jet silhouette
    const nDir = new THREE.Vector3(side * 0.52, 0.72, side * 0.46).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nDir);
    const nozzleGeo = new THREE.CylinderGeometry(0.022, 0.038, nozzleLen, 6);
    nozzleGeo.applyQuaternion(q);
    nozzleGeo.translate(
      endX + nDir.x * (nozzleLen * 0.45),
      endY + nDir.y * (nozzleLen * 0.45),
      nDir.z * (nozzleLen * 0.45)
    );
    addHead(nozzleGeo, darkDeep);

    const tip = new THREE.Vector3(
      endX + nDir.x * (nozzleLen * 0.95),
      endY + nDir.y * (nozzleLen * 0.95),
      nDir.z * (nozzleLen * 0.95)
    );
    nozzleTips.push(tip);
  }

  const mergedHead = mergeGeometries(headParts, false);
  headParts.forEach((g) => g.dispose());
  const headMesh = new THREE.Mesh(mergedHead, material);
  headMesh.name = 'head-mesh';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Anchors inside the head group at each nozzle's tip
  const nozzle1 = new THREE.Object3D();
  nozzle1.name = 'nozzle-1';
  nozzle1.position.copy(nozzleTips[0]);
  headGroup.add(nozzle1);

  const nozzle2 = new THREE.Object3D();
  nozzle2.name = 'nozzle-2';
  nozzle2.position.copy(nozzleTips[1]);
  headGroup.add(nozzle2);

  root.add(headGroup);

  return root;
}

export default createAsset;
