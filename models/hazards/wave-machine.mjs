import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  paddle: { axis: 'x', range: [-22, 22] },
  crank: { axis: 'x', range: [0, 360], type: 'spin' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'seaside',
    options: ['seaside', 'candy', 'plain'],
  },
  housing: { type: 'color', default: '#7fb0cf' },
  canopyA: { type: 'color', default: '#f9f5ec' },
  canopyB: { type: 'color', default: '#b63735' },
  paddle: { type: 'color', default: '#7c6a4e' },
};

const COLORWAYS = {
  seaside: {
    housing: '#7fb0cf',
    canopyA: '#f9f5ec',
    canopyB: '#b63735',
    paddle: '#7c6a4e',
  },
  candy: {
    housing: '#e98aa6',
    canopyA: '#f9f5ec',
    canopyB: '#9a8cc4',
    paddle: '#f9f5ec',
  },
  plain: {
    housing: '#f9f5ec',
    canopyA: '#2a3f8f',
    canopyB: '#e8e4de',
    paddle: '#7c6a4e',
  },
};

function makeRoundedRectShape(width, height, radius, cornerSteps = 1) {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w - 0.002, h - 0.002);
  const shape = new THREE.Shape();
  const corners = [
    [w - r, -h + r, -Math.PI / 2, 0],
    [w - r, h - r, 0, Math.PI / 2],
    [-w + r, h - r, Math.PI / 2, Math.PI],
    [-w + r, -h + r, Math.PI, (3 * Math.PI) / 2],
  ];
  let first = true;
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= cornerSteps; i++) {
      const a = a0 + ((a1 - a0) * i) / cornerSteps;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (first) {
        shape.moveTo(x, y);
        first = false;
      } else {
        shape.lineTo(x, y);
      }
    }
  }
  shape.closePath();
  return shape;
}

function makeChamferedPlinth(width, depth, height, radius) {
  const shape = makeRoundedRectShape(width, depth, radius, 1);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeWaveCrest(width, height, thickness) {
  const s = new THREE.Shape();
  const hw = width / 2;
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw * 0.72, height * 0.55);
  s.lineTo(hw * 0.15, height);
  s.lineTo(-hw * 0.55, height * 0.72);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

function makeScallopTab(width, height, depth) {
  const s = new THREE.Shape();
  const hw = width / 2;
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw * 0.65, -height * 0.72);
  s.lineTo(0, -height);
  s.lineTo(-hw * 0.65, -height * 0.72);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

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

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const housingColor = opts.housing ?? preset.housing;
  const canopyA = opts.canopyA ?? preset.canopyA;
  const canopyB = opts.canopyB ?? preset.canopyB;
  const paddleColor = opts.paddle ?? preset.paddle;

  const darkDeep = '#211f1d';
  const darkDetail = '#33312f';
  const brassColor = '#e1af0f';
  const brassTrim = '#c9a24a';
  const woodDark = '#574836';
  const woodLight = '#7c6a4e';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'wave-machine';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Housing footprint: z = -0.50 to zFront = +0.40 (depth 0.90), width ~1.72.
  // CRITICAL CLEARANCE: Nothing below y = 0.58 reaches past zFront (+0.40).
  const zFront = 0.4;

  // --- 1. Grounded Pier Plinth & Raised Legs (y = 0.00..0.58, strictly z <= 0.40) ---
  const plinthGeo = makeChamferedPlinth(1.72, 0.88, 0.08, 0.08);
  plinthGeo.translate(0, 0, -0.04); // z = -0.48..+0.40
  addStatic(plinthGeo, darkDetail);

  // Recessed central pier base cabinet (y = 0.08..0.56, z = -0.42..+0.30)
  const pierCabinet = new THREE.BoxGeometry(1.24, 0.48, 0.72);
  pierCabinet.translate(0, 0.32, -0.06);
  addStatic(pierCabinet, woodDark);

  // Two chunky front pier pilings (x = ±0.72, y = 0.08..0.58, z = +0.18..+0.38 <= 0.40)
  for (const side of [-1, 1]) {
    const leg = new THREE.BoxGeometry(0.18, 0.5, 0.2);
    leg.translate(side * 0.72, 0.33, 0.28);
    addStatic(leg, woodLight);
  }

  // Projecting sill deck at y = 0.56..0.60 (window sill sits at y = 0.60, above the 0.50 rail)
  const sillDeck = new THREE.BoxGeometry(1.72, 0.04, 0.9);
  sillDeck.translate(0, 0.58, -0.05); // z = -0.50..+0.40
  addStatic(sillDeck, brassTrim);

  // --- 2. Open Front Sluice Chute (reaches 0.65 forward to z = 1.05, lip at y = 0.60) ---
  // Underside sits at y = 0.58 so nothing below y = 0.58 reaches past zFront.
  const sluiceLen = 0.67; // z = +0.38..+1.05 (0.65 past zFront = 0.40)
  const sluiceZ = zFront + 0.65 - sluiceLen / 2; // 0.715
  const sluiceFloor = new THREE.BoxGeometry(1.2, 0.02, sluiceLen);
  sluiceFloor.translate(0, 0.59, sluiceZ);
  addStatic(sluiceFloor, darkDetail);

  for (const side of [-1, 1]) {
    const sluiceWall = new THREE.BoxGeometry(0.06, 0.12, sluiceLen);
    sluiceWall.translate(side * 0.57, 0.65, sluiceZ);
    addStatic(sluiceWall, housingColor);
  }

  // --- 3. Raised Seaside Pier Machine Housing (y = 0.60..1.46) ---
  // Rear main block (z = -0.48..+0.04, width 1.60, y = 0.60..1.46)
  const rearBlock = new THREE.BoxGeometry(1.6, 0.86, 0.52);
  rearBlock.translate(0, 1.03, -0.22);
  addStatic(rearBlock, housingColor);

  // Upper overhanging front brow (z = +0.04..+0.40, width 1.60, y = 1.24..1.46)
  const frontBrow = new THREE.BoxGeometry(1.6, 0.22, 0.36);
  frontBrow.translate(0, 1.35, 0.22);
  addStatic(frontBrow, housingColor);

  // Two side cheeks framing the raised paddle window (y = 0.60..1.24, inner opening 1.26 wide)
  for (const side of [-1, 1]) {
    const cheek = new THREE.BoxGeometry(0.17, 0.64, 0.34);
    cheek.translate(side * 0.715, 0.92, 0.21);
    addStatic(cheek, housingColor);
  }

  // Dark recessed backplate inside the raised paddle window
  const bayBack = new THREE.BoxGeometry(1.26, 0.64, 0.02);
  bayBack.translate(0, 0.92, 0.045);
  addStatic(bayBack, darkDeep);

  // --- 4. Scalloped Striped Seaside Awning (5 cream/red stripes sloping forward over window) ---
  const stripeCount = 5;
  const canopyW = 1.74;
  const stripeW = canopyW / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const x = -canopyW / 2 + stripeW * (i + 0.5);
    const col = i % 2 === 0 ? canopyA : canopyB;

    // Sloped awning deck (reaches z = +0.58, well within 0.65 limit, high at y >= 1.38)
    const roofSlope = new THREE.BoxGeometry(stripeW - 0.004, 0.075, 1.06);
    roofSlope.rotateX(0.22);
    roofSlope.translate(x, 1.54, 0.04);
    addStatic(roofSlope, col);

    // Chunky scalloped drop tab along the front awning edge
    const scallop = makeScallopTab(stripeW - 0.008, 0.13, 0.045);
    scallop.translate(x, 1.41, 0.56);
    addStatic(scallop, col);
  }

  // --- 5. Three Crest-Shaped Wave Cut-Outs Crowning the Top Edge (y = 1.62..1.78) ---
  for (let i = -1; i <= 1; i++) {
    const crest = makeWaveCrest(0.46, 0.17, 0.055);
    crest.translate(i * 0.48, 1.61, -0.44);
    addStatic(crest, i === 0 ? canopyA : housingColor);
  }

  // --- 6. Brass-Rimmed Porthole (upper front brow) & Rear Service Panel ---
  const frontRim = new THREE.CylinderGeometry(0.095, 0.1, 0.032, 6);
  frontRim.rotateX(Math.PI / 2);
  frontRim.translate(0, 1.35, 0.405);
  addStatic(frontRim, brassColor);

  const frontGlass = new THREE.CylinderGeometry(0.065, 0.065, 0.038, 6);
  frontGlass.rotateX(Math.PI / 2);
  frontGlass.translate(0, 1.35, 0.408);
  addStatic(frontGlass, darkDeep);

  // Rear service plate for 360-degree polish
  const backPanel = new THREE.BoxGeometry(0.96, 0.46, 0.03);
  backPanel.translate(0, 0.96, -0.49);
  addStatic(backPanel, darkDetail);

  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'housing';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- 7. Anchor: spout at the sluice lip's centre (0, 0.60, zFront + 0.65) ---
  const spout = new THREE.Object3D();
  spout.name = 'spout';
  spout.position.set(0, 0.6, zFront + 0.65);
  root.add(spout);

  // --- 8. Moving Part 1: paddle (hinge on x, range [-22, 22], inside raised window) ---
  // Pivot at (0, 1.21, 0.32). Bigger paddle board: 1.10 wide x 0.48 tall (local y = -0.10..-0.58 -> world y = 0.63..1.11).
  // At -22 deg (forward +z): max z = 0.32 + 0.58*sin(22) + 0.03*cos(22) = 0.565 (0.165 past zFront <= 0.65).
  // At +22 deg (back -z): min z = 0.32 - 0.58*sin(22) - 0.03*cos(22) = 0.075 (> bayBack 0.055 -> zero clipping).
  const paddleGroup = new THREE.Group();
  paddleGroup.name = 'paddle';
  paddleGroup.position.set(0, 1.21, 0.32);

  const paddleParts = [];
  const addPaddle = (geo, colorHex) => {
    paddleParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  const axleGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.2, 6);
  axleGeo.rotateZ(Math.PI / 2);
  addPaddle(axleGeo, darkDetail);

  for (const side of [-1, 1]) {
    const arm = new THREE.BoxGeometry(0.07, 0.24, 0.06);
    arm.translate(side * 0.34, -0.12, 0);
    addPaddle(arm, brassTrim);
  }

  // Big chunky wave paddle board (~1.10 wide x 0.48 tall)
  const board = new THREE.BoxGeometry(1.1, 0.48, 0.06);
  board.translate(0, -0.34, 0);
  addPaddle(board, paddleColor);

  const batten = new THREE.BoxGeometry(1.06, 0.06, 0.076);
  batten.translate(0, -0.26, 0);
  addPaddle(batten, woodDark);

  const mergedPaddle = mergeGeometries(paddleParts, false);
  paddleParts.forEach((g) => g.dispose());
  const paddleMesh = new THREE.Mesh(mergedPaddle, material);
  paddleMesh.name = 'paddle-mesh';
  paddleMesh.castShadow = true;
  paddleMesh.receiveShadow = true;
  paddleGroup.add(paddleMesh);
  root.add(paddleGroup);

  // --- 9. Moving Part 2: crank (spin on x, range [0, 360], side wheel on +x) ---
  const crankGroup = new THREE.Group();
  crankGroup.name = 'crank';
  crankGroup.position.set(0.84, 0.96, -0.2);

  const crankParts = [];
  const addCrank = (geo, colorHex) => {
    crankParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  const wheelDisc = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 6);
  wheelDisc.rotateZ(Math.PI / 2);
  addCrank(wheelDisc, brassColor);

  const spoke1 = new THREE.BoxGeometry(0.055, 0.42, 0.045);
  addCrank(spoke1, brassTrim);

  const hub = new THREE.CylinderGeometry(0.055, 0.055, 0.085, 6);
  hub.rotateZ(Math.PI / 2);
  addCrank(hub, darkDetail);

  const handle = new THREE.CylinderGeometry(0.026, 0.026, 0.1, 6);
  handle.rotateZ(Math.PI / 2);
  handle.translate(0.065, 0.17, 0);
  addCrank(handle, darkDetail);

  const mergedCrank = mergeGeometries(crankParts, false);
  crankParts.forEach((g) => g.dispose());
  const crankMesh = new THREE.Mesh(mergedCrank, material);
  crankMesh.name = 'crank-mesh';
  crankMesh.castShadow = true;
  crankMesh.receiveShadow = true;
  crankGroup.add(crankMesh);
  root.add(crankGroup);

  return root;
}

export default createAsset;
