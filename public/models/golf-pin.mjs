import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  pole: { axis: 'x', range: [0, 12] },
  flag: { axis: 'y', range: [0, 360] },
};

const COLORWAYS = {
  classic: {
    pole: '#f9f5ec',
    flag: '#b63735',
    rim: '#f9f5ec',
    cup: '#211f1d',
    cupLiner: '#e8e4de',
    hardware: '#e1af0f',
    face: '#f9f5ec',
  },
  royal: {
    pole: '#e1af0f',
    flag: '#2a3f8f',
    rim: '#e8e4de',
    cup: '#211f1d',
    cupLiner: '#c9ced8',
    hardware: '#c9a24a',
    face: '#f9f5ec',
  },
  candy: {
    pole: '#f9f5ec',
    flag: '#e98aa6',
    rim: '#f9f5ec',
    cup: '#211f1d',
    cupLiner: '#e8e4de',
    hardware: '#e1af0f',
    face: '#f9f5ec',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'classic',
    options: ['classic', 'royal', 'candy'],
  },
  pole: { type: 'color', default: COLORWAYS.classic.pole },
  flag: { type: 'color', default: COLORWAYS.classic.flag },
  rim: { type: 'color', default: COLORWAYS.classic.rim },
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

function pushPart(parts, geo, colorHex) {
  parts.push(paintGeometry(geo, colorHex));
  geo.dispose();
}

function makeRevolvedStrip(profile, segments) {
  const positions = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, y0] = profile[j];
      const [r1, y1] = profile[j + 1];
      const p00 = [r0 * c0, y0, r0 * s0];
      const p01 = [r0 * c1, y0, r0 * s1];
      const p10 = [r1 * c0, y1, r1 * s0];
      const p11 = [r1 * c1, y1, r1 * s1];
      positions.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeWavedStrip(stations, yBotFn, yTopFn, thickness, includeEdges = true) {
  const t = thickness / 2;
  const positions = [];
  function quad(a, b, c, d) {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  }

  const n = stations.length;
  const fBot = [], fTop = [], bBot = [], bTop = [];
  for (let i = 0; i < n; i++) {
    const { x, z, dy } = stations[i];
    const yb = yBotFn(i) + dy;
    const yt = yTopFn(i) + dy;
    fBot.push([x, yb, z + t]);
    fTop.push([x, yt, z + t]);
    bBot.push([x, yb, z - t]);
    bTop.push([x, yt, z - t]);
  }

  for (let i = 0; i < n - 1; i++) {
    quad(fBot[i], fBot[i + 1], fTop[i + 1], fTop[i]);
    quad(bBot[i + 1], bBot[i], bTop[i], bTop[i + 1]);
    if (includeEdges) {
      quad(fTop[i], fTop[i + 1], bTop[i + 1], bTop[i]);
      quad(bBot[i], bBot[i + 1], fBot[i + 1], fBot[i]);
    }
  }
  if (includeEdges) {
    quad(bBot[0], fBot[0], fTop[0], bTop[0]);
    quad(fBot[n - 1], bBot[n - 1], bTop[n - 1], fTop[n - 1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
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

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwKey];

  const poleColor = opts.pole ?? cw.pole;
  const flagColor = opts.flag ?? cw.flag;
  const rimColor = opts.rim ?? cw.rim;
  const cupColor = cw.cup;
  const cupLinerColor = cw.cupLiner;
  const hardwareColor = cw.hardware;
  const faceColor = cw.face;
  const charcoal = '#33312f';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'golf-pin';

  // Anchor at (0, 0, 0)
  const cupAnchor = new THREE.Object3D();
  cupAnchor.name = 'cup';
  cupAnchor.position.set(0, 0, 0);
  root.add(cupAnchor);

  // --- Static Cup Liner (diameter 1.16 -> outerR 0.58; cream rim band 0.06 wide -> 0.58..0.52) ---
  const cupParts = [];
  const cupSegs = 10;

  // Flush chamfered cream outer lip (0.58 outer -> 0.52 inner = exact 0.06 rim band, sits at y = 0)
  const creamLip = makeRevolvedStrip(
    [
      [0.58, 0.0],
      [0.574, 0.028],
      [0.52, 0.032],
    ],
    cupSegs
  );
  pushPart(cupParts, creamLip, rimColor);

  // Recessed stepped inner cup liner sleeve (tightens the dark hole visually with real depth)
  const innerLiner = makeRevolvedStrip(
    [
      [0.52, 0.032],
      [0.44, 0.010],
    ],
    cupSegs
  );
  pushPart(cupParts, innerLiner, cupLinerColor);

  // Recessed dark hole floor disc
  const cupFloor = new THREE.CircleGeometry(0.442, cupSegs);
  cupFloor.rotateX(-Math.PI / 2);
  cupFloor.translate(0, 0.008, 0);
  pushPart(cupParts, cupFloor, cupColor);

  // Grounded center cup socket with stepped brass ferrule ring
  const socketOuter = new THREE.CylinderGeometry(0.088, 0.106, 0.022, 6, 1, true);
  socketOuter.translate(0, 0.018, 0);
  pushPart(cupParts, socketOuter, charcoal);

  const socketTop = new THREE.CircleGeometry(0.088, 6);
  socketTop.rotateX(-Math.PI / 2);
  socketTop.translate(0, 0.029, 0);
  pushPart(cupParts, socketTop, charcoal);

  const socketRing = new THREE.CylinderGeometry(0.064, 0.072, 0.014, 6, 1, true);
  socketRing.translate(0, 0.032, 0);
  pushPart(cupParts, socketRing, hardwareColor);

  const cupMesh = new THREE.Mesh(mergeGeometries(cupParts, false), material);
  cupMesh.name = 'cup-liner';
  root.add(cupMesh);

  // --- Moving Pole Group (hinge x [0, 12] at (0, 0, 0)) ---
  const poleGroup = new THREE.Group();
  poleGroup.name = 'pole';
  poleGroup.position.set(0, 0, 0);
  root.add(poleGroup);

  const poleParts = [];

  // Banded ferrule at pole foot (starts at y = 0.026 so tilting 12 deg never dips below y = 0)
  const ferruleBase = new THREE.CylinderGeometry(0.050, 0.054, 0.068, 6, 1, true);
  ferruleBase.translate(0, 0.060, 0);
  pushPart(poleParts, ferruleBase, hardwareColor);

  const ferruleMid = new THREE.CylinderGeometry(0.046, 0.050, 0.036, 6, 1, true);
  ferruleMid.translate(0, 0.112, 0);
  pushPart(poleParts, ferruleMid, charcoal);

  const ferruleTop = new THREE.CylinderGeometry(0.038, 0.048, 0.028, 6, 1, true);
  ferruleTop.translate(0, 0.144, 0);
  pushPart(poleParts, ferruleTop, hardwareColor);

  // Lower tapered 8-sided pole shaft (y = 0.158..1.48)
  const shaftLower = new THREE.CylinderGeometry(0.035, 0.039, 1.322, 8, 1, true);
  shaftLower.translate(0, 0.158 + 1.322 / 2, 0);
  pushPart(poleParts, shaftLower, poleColor);

  // Mid-pole tournament accent band
  const midBand = new THREE.CylinderGeometry(0.039, 0.039, 0.14, 8, 1, true);
  midBand.translate(0, 1.55, 0);
  pushPart(poleParts, midBand, flagColor);

  // Upper tapered 8-sided pole shaft (y = 1.62..2.85)
  const shaftUpper = new THREE.CylinderGeometry(0.031, 0.035, 1.23, 8, 1, true);
  shaftUpper.translate(0, 1.62 + 1.23 / 2, 0);
  pushPart(poleParts, shaftUpper, poleColor);

  // Stepped brass crown collar beneath ball finial
  const crownLower = new THREE.CylinderGeometry(0.044, 0.035, 0.026, 6, 1, true);
  crownLower.translate(0, 2.863, 0);
  pushPart(poleParts, crownLower, charcoal);

  const crownUpper = new THREE.CylinderGeometry(0.050, 0.042, 0.028, 6, 1, true);
  crownUpper.translate(0, 2.890, 0);
  pushPart(poleParts, crownUpper, hardwareColor);

  // Faceted ball finial on top (reaches exact y = 3.00)
  const finial = new THREE.OctahedronGeometry(0.054, 1);
  finial.translate(0, 2.946, 0);
  pushPart(poleParts, finial, hardwareColor);

  const poleMesh = new THREE.Mesh(mergeGeometries(poleParts, false), material);
  poleMesh.name = 'pole-shaft';
  poleGroup.add(poleMesh);

  // --- Moving Flag Group (hinge y [0, 360] on pole axis) ---
  const flagGroup = new THREE.Group();
  flagGroup.name = 'flag';
  flagGroup.position.set(0, 2.52, 0);
  poleGroup.add(flagGroup);

  const flagParts = [];

  // Bold hoist sleeve wrapping around pole
  const sleeve = new THREE.CylinderGeometry(0.046, 0.046, 0.62, 8, 1, true);
  pushPart(flagParts, sleeve, flagColor);

  // Two brass pole sleeve rings / grommet collars (top & bottom)
  for (const ry of [-0.295, 0.295]) {
    const ring = new THREE.CylinderGeometry(0.052, 0.052, 0.026, 6, 1, true);
    ring.translate(0, ry, 0);
    pushPart(flagParts, ring, hardwareColor);
  }

  // Two tactile brass hoist grommets linking sleeve to cloth
  for (const gy of [-0.24, 0.24]) {
    const grommet = new THREE.BoxGeometry(0.024, 0.024, 0.024);
    grommet.translate(0.064, gy, 0);
    pushPart(flagParts, grommet, hardwareColor);
  }

  // Dynamic 3-panel billowing S-wave stations (x = 0.04 .. 0.94 -> 0.90 wide)
  const waveStations = [
    { x: 0.04, z: 0.0, dy: 0.0 },
    { x: 0.34, z: 0.024, dy: 0.020 },
    { x: 0.64, z: -0.022, dy: -0.015 },
    { x: 0.94, z: 0.018, dy: 0.016 },
  ];

  // Main flag cloth (0.90 wide x 0.60 tall, faces only since hems cap top/bottom/fly)
  const cloth = makeWavedStrip(
    waveStations,
    () => -0.30,
    () => 0.30,
    0.012,
    false
  );
  pushPart(flagParts, cloth, flagColor);

  // Contrasting stitched top & bottom hem trim following the exact billowing wave
  const topHem = makeWavedStrip(
    waveStations,
    () => 0.296,
    () => 0.326,
    0.018,
    true
  );
  pushPart(flagParts, topHem, hardwareColor);

  const botHem = makeWavedStrip(
    waveStations,
    () => -0.326,
    () => -0.296,
    0.018,
    true
  );
  pushPart(flagParts, botHem, hardwareColor);

  // Crisp trailing fly-edge stitched border trim
  const flyTip = waveStations[waveStations.length - 1];
  const flyTrim = new THREE.BoxGeometry(0.026, 0.652, 0.018);
  flyTrim.translate(flyTip.x + 0.011, flyTip.dy, flyTip.z);
  pushPart(flagParts, flyTrim, hardwareColor);

  const flagMesh = new THREE.Mesh(mergeGeometries(flagParts, false), material);
  flagMesh.name = 'flag-cloth';
  flagGroup.add(flagMesh);

  // Named faces: 0.85 x 0.55 set cleanly proud of the billowing wave (max cloth z = 0.024 + 0.006 = 0.030)
  const flagFaceFront = makeNamedFaceQuad('flag-face', 0.85, 0.55, faceColor, material);
  flagFaceFront.position.set(0.49, 0.004, 0.033);
  flagGroup.add(flagFaceFront);

  const flagFaceBack = makeNamedFaceQuad('flag-face-back', 0.85, 0.55, faceColor, material);
  flagFaceBack.position.set(0.49, 0.004, -0.031);
  flagFaceBack.rotation.y = Math.PI;
  flagGroup.add(flagFaceBack);

  return root;
}

export default createAsset;
