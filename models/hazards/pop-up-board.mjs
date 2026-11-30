import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  board: { axis: 'y', range: [0, -0.62], type: 'slide' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'stadium',
    options: ['stadium', 'haunted', 'plain'],
  },
  board: { type: 'color', default: '#2a3f8f' },
  cap: { type: 'color', default: '#f9f5ec' },
  frame: { type: 'color', default: '#33312f' },
};

const COLORWAYS = {
  stadium: {
    board: '#2a3f8f',
    cap: '#f9f5ec',
    frame: '#33312f',
  },
  haunted: {
    board: '#9a8cc4',
    cap: '#f9f5ec',
    frame: '#33312f',
  },
  plain: {
    board: '#7c6a4e',
    cap: '#f9f5ec',
    frame: '#33312f',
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

function makeChamferedCap(w, h, d, inset) {
  const parts = [];
  const lowerH = Math.max(0.015, h - inset);

  const lower = new THREE.BoxGeometry(w, lowerH, d);
  lower.translate(0, lowerH / 2, 0);
  parts.push(lower);

  const topW = Math.max(0.02, w - inset * 2);
  const topD = Math.max(0.02, d - inset * 2);
  const cap = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, inset, 4);
  cap.rotateY(Math.PI / 4);
  const pos = cap.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (y > 0 ? topW : w));
    pos.setZ(i, pos.getZ(i) * (y > 0 ? topD : d));
  }
  cap.translate(0, lowerH + inset / 2, 0);
  parts.push(cap);

  return parts;
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const boardColor = opts.board ?? preset.board;
  const capColor = opts.cap ?? preset.cap;
  const frameColor = opts.frame ?? preset.frame;

  const darkDeep = '#211f1d';
  const brass = '#c9a24a';
  const faceColor = '#f9f5ec';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'pop-up-board';

  // --- 1. Static Ground-Level Slot Frame (<= 0.03 tall, flush with y = 0) ---
  const staticParts = [];
  const addStatic = (geo, hex) => {
    staticParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  // Inner slot opening clears the board (board is 2.02 x 0.23 at cap; slot opening is 2.06 x 0.26)
  const slotW = 2.06;
  const slotD = 0.26;
  const rimW = 0.08;
  const frameH = 0.028;

  // Front and rear frame rails
  for (const sz of [-1, 1]) {
    const rail = new THREE.BoxGeometry(slotW + rimW * 2, frameH, rimW);
    rail.translate(0, frameH / 2, sz * (slotD / 2 + rimW / 2));
    addStatic(rail, frameColor);
  }

  // Left and right frame end rails
  for (const sx of [-1, 1]) {
    const endRail = new THREE.BoxGeometry(rimW, frameH, slotD);
    endRail.translate(sx * (slotW / 2 + rimW / 2), frameH / 2, 0);
    addStatic(endRail, frameColor);
  }

  // Dark flush recessed slot floor strip at y = 0..0.006 so the slot reads dark when board is down
  const slotFloor = new THREE.BoxGeometry(slotW, 0.006, slotD);
  slotFloor.translate(0, 0.003, 0);
  addStatic(slotFloor, darkDeep);

  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const frameMesh = new THREE.Mesh(mergedStatic, material);
  frameMesh.name = 'slot-frame';
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  root.add(frameMesh);

  // --- 2. Moving Part: board (slide on Y axis, range [0, -0.62]) ---
  // Origin at (0, 0, 0) so setting board.position.y directly in [0, -0.62] slides it below y = 0.
  const boardGroup = new THREE.Group();
  boardGroup.name = 'board';

  const boardParts = [];
  const addBoard = (geo, hex) => {
    boardParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  // Main board body: 2.00 wide x 0.535 tall (y = 0..0.535) x 0.20 deep (z = -0.105..+0.095)
  const bodyW = 2.00;
  const bodyH = 0.535;
  const bodyD = 0.20;
  const bodyZ = -0.005;
  const bodyFrontZ = bodyZ + bodyD / 2; // +0.095
  const bodyBackZ = bodyZ - bodyD / 2; // -0.105

  const mainBody = new THREE.BoxGeometry(bodyW, bodyH, bodyD);
  mainBody.translate(0, bodyH / 2, bodyZ);
  addBoard(mainBody, boardColor);

  // 3D recessed bezel frame on front around board-face (1.90 wide x 0.50 tall, centered at y = 0.285)
  // Face spans x: [-0.95, +0.95], y: [0.035, 0.535]
  const bezelDepth = 0.018;
  const bezelZ = bodyFrontZ + bezelDepth / 2;

  // Left and right bezel bars (width 0.05 each)
  for (const sx of [-1, 1]) {
    const sideBar = new THREE.BoxGeometry(0.05, 0.50, bezelDepth);
    sideBar.translate(sx * 0.975, 0.285, bezelZ);
    addBoard(sideBar, boardColor);
  }

  // Bottom bezel bar (height 0.035, y = 0..0.035)
  const bottomBar = new THREE.BoxGeometry(bodyW, 0.035, bezelDepth);
  bottomBar.translate(0, 0.0175, bezelZ);
  addBoard(bottomBar, frameColor);

  // Chamfered top cap band (y = 0.535..0.600, total height = 0.60, overhangs slightly in X/Z)
  const capParts = makeChamferedCap(2.02, 0.065, 0.228, 0.022);
  for (const part of capParts) {
    part.translate(0, 0.535, 0);
    addBoard(part, capColor);
  }

  // Two tactile bolt heads on the front of the cap band (clear of board-face)
  for (const sx of [-1, 1]) {
    const bolt = new THREE.CylinderGeometry(0.022, 0.024, 0.016, 6);
    bolt.rotateX(Math.PI / 2);
    bolt.translate(sx * 0.80, 0.558, 0.118);
    addBoard(bolt, brass);
  }

  // Rear 360-degree polish: recessed back trim strip + two vertical stiffener ribs
  const backTrim = new THREE.BoxGeometry(1.76, 0.04, 0.012);
  backTrim.translate(0, 0.285, bodyBackZ - 0.006);
  addBoard(backTrim, frameColor);

  for (const sx of [-1, 1]) {
    const rib = new THREE.BoxGeometry(0.06, 0.44, 0.014);
    rib.translate(sx * 0.62, 0.27, bodyBackZ - 0.007);
    addBoard(rib, frameColor);
  }

  const mergedBoard = mergeGeometries(boardParts, false);
  boardParts.forEach((g) => g.dispose());
  const boardMesh = new THREE.Mesh(mergedBoard, material);
  boardMesh.name = 'board-mesh';
  boardMesh.castShadow = true;
  boardMesh.receiveShadow = true;
  boardGroup.add(boardMesh);

  // Named face: board-face (1.9 wide x 0.5 tall, 2-tri quad, UVs 0..1, recessed inside 3D bezel)
  const boardFace = makeNamedFaceQuad('board-face', 1.9, 0.5, faceColor, material);
  boardFace.position.set(0, 0.285, bodyFrontZ + 0.004);
  boardGroup.add(boardFace);

  root.add(boardGroup);

  return root;
}

export default createAsset;
