import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'gilt',
    options: ['gilt', 'oak', 'black'],
  },
  frame: { type: 'color', default: '#c9a24a' },
  mount: { type: 'color', default: '#f9f5ec' },
};

const COLORWAYS = {
  gilt: {
    frame: '#c9a24a',
    mount: '#f9f5ec',
  },
  oak: {
    frame: '#7c6a4e',
    mount: '#f9f5ec',
  },
  black: {
    frame: '#33312f',
    mount: '#f9f5ec',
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

function makeNamedFaceQuad(name, width, height, hexColor, material) {
  const geo = new THREE.PlaneGeometry(width, height, 1, 1);
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

function addFrameBar(list, w, h, d, x, y, z, colorHex, tiltRad) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  g.rotateX(tiltRad);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const frameColor = opts.frame ?? preset.frame;
  const mountColor = opts.mount ?? preset.mount;

  const trimLipColor =
    frameColor.toLowerCase() === '#c9a24a' ? '#e1af0f' : '#c9a24a';
  const backColor = '#33312f';
  const cardDefaultColor = '#f9f5ec';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'framed-card';

  const tiltDeg = 12;
  const tiltRad = -THREE.MathUtils.degToRad(tiltDeg); // leans top back toward -z

  const frameW = 0.160;
  const frameH = 0.200;
  const frameD = 0.018;
  const barW = 0.017;

  // Center of frame in pre-tilt coords: (0, frameH / 2, 0)
  const midY = frameH / 2;
  const parts = [];

  // --- 1. Chunky moulded outer frame (4 bars) ---
  addFrameBar(parts, frameW, barW, frameD, 0, frameH - barW / 2, 0, frameColor, tiltRad);
  addFrameBar(parts, frameW, barW, frameD, 0, barW / 2, 0, frameColor, tiltRad);
  addFrameBar(parts, barW, frameH - barW * 2, frameD, -frameW / 2 + barW / 2, midY, 0, frameColor, tiltRad);
  addFrameBar(parts, barW, frameH - barW * 2, frameD, frameW / 2 - barW / 2, midY, 0, frameColor, tiltRad);

  // Subtle stepped front moulding bevel ridge along the outer rim
  const ridgeW = 0.008;
  const ridgeD = 0.005;
  const ridgeZ = frameD / 2 + ridgeD / 2 - 0.001;
  addFrameBar(parts, frameW - 0.008, ridgeW, ridgeD, 0, frameH - ridgeW / 2 - 0.004, ridgeZ, trimLipColor, tiltRad);
  addFrameBar(parts, frameW - 0.008, ridgeW, ridgeD, 0, ridgeW / 2 + 0.004, ridgeZ, trimLipColor, tiltRad);
  addFrameBar(parts, ridgeW, frameH - ridgeW * 2 - 0.008, ridgeD, -frameW / 2 + ridgeW / 2 + 0.004, midY, ridgeZ, trimLipColor, tiltRad);
  addFrameBar(parts, ridgeW, frameH - ridgeW * 2 - 0.008, ridgeD, frameW / 2 - ridgeW / 2 - 0.004, midY, ridgeZ, trimLipColor, tiltRad);

  // --- 2. Cream mount (mat) inside the frame with recessed window for card-face ---
  const cardW = 0.100;
  const cardH = 0.130;
  const innerW = frameW - barW * 2; // 0.126
  const innerH = frameH - barW * 2; // 0.166
  const matTopH = (innerH - cardH) / 2; // 0.018
  const matSideW = (innerW - cardW) / 2; // 0.013
  const matD = 0.005;
  const matZ = 0.003;

  addFrameBar(parts, innerW, matTopH, matD, 0, midY + cardH / 2 + matTopH / 2, matZ, mountColor, tiltRad);
  addFrameBar(parts, innerW, matTopH, matD, 0, midY - cardH / 2 - matTopH / 2, matZ, mountColor, tiltRad);
  addFrameBar(parts, matSideW, cardH, matD, -cardW / 2 - matSideW / 2, midY, matZ, mountColor, tiltRad);
  addFrameBar(parts, matSideW, cardH, matD, cardW / 2 + matSideW / 2, midY, matZ, mountColor, tiltRad);

  // --- 3. Solid dark backing board ---
  addFrameBar(parts, innerW + 0.006, innerH + 0.006, 0.006, 0, midY, -0.005, backColor, tiltRad);

  // Compute current minY of tilted frame so we know exact ground plane
  let frameMinY = Infinity;
  for (const g of parts) {
    g.computeBoundingBox();
    frameMinY = Math.min(frameMinY, g.boundingBox.min.y);
  }

  // --- 4. Fold-out easel stand behind the frame ---
  // Hinge tab on the upper-middle back of the backing board
  addFrameBar(parts, 0.044, 0.022, 0.006, 0, 0.122, -0.010, backColor, tiltRad);

  // Angled easel leg extending from hinge down to frameMinY at z = -0.056
  const legTopY = 0.118 * Math.cos(tiltRad) - (-0.010) * Math.sin(tiltRad);
  const legTopZ = 0.118 * Math.sin(tiltRad) + (-0.010) * Math.cos(tiltRad);
  const legBotY = frameMinY + 0.004;
  const legBotZ = -0.054;
  const dy = legTopY - legBotY;
  const dz = legTopZ - legBotZ;
  const legLen = Math.hypot(dy, dz);
  const legAngle = Math.atan2(dz, dy);

  const legGeo = new THREE.BoxGeometry(0.036, legLen, 0.008);
  legGeo.rotateX(legAngle);
  legGeo.translate(0, (legTopY + legBotY) / 2, (legTopZ + legBotZ) / 2);
  parts.push(paintGeometry(legGeo, backColor));
  legGeo.dispose();

  // Small horizontal easel foot pad resting flat at frameMinY
  const footGeo = new THREE.BoxGeometry(0.040, 0.006, 0.016);
  footGeo.translate(0, frameMinY + 0.003, legBotZ);
  parts.push(paintGeometry(footGeo, backColor));
  footGeo.dispose();

  // Merge all static parts and normalize so minY === 0 and Z is centered
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();
  const minY = merged.boundingBox.min.y;
  const centerZ = (merged.boundingBox.min.z + merged.boundingBox.max.z) / 2;
  merged.translate(0, -minY, -centerZ);

  const frameMesh = new THREE.Mesh(merged, material);
  frameMesh.name = 'frame';
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  root.add(frameMesh);

  // --- Named Face: card-face (0.10 x 0.13 m single quad, UVs 0..1, recessed behind cream mount) ---
  const cardFace = makeNamedFaceQuad('card-face', cardW, cardH, cardDefaultColor, material);
  const cardLocal = new THREE.Vector3(0, midY, 0.0012);
  cardLocal.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
  cardFace.position.set(cardLocal.x, cardLocal.y - minY, cardLocal.z - centerZ);
  cardFace.rotation.x = tiltRad;
  root.add(cardFace);

  return root;
}

export default createAsset;
