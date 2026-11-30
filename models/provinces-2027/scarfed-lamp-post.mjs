import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  scarfEnd: { axis: 'y', range: [0, 20] },
};

export const params = {
  post: {
    type: 'choice',
    default: 'iron',
    options: ['iron', 'timber'],
  },
  colorway: {
    type: 'choice',
    default: 'cranberry-scarf',
    options: ['cranberry-scarf', 'pumpkin-scarf', 'moss-scarf'],
  },
  postColor: { type: 'color', default: '#33312f' },
  lantern: { type: 'color', default: '#33312f' },
  scarfA: { type: 'color', default: '#9e2f45' },
  scarfB: { type: 'color', default: '#efe2c6' },
  cap: { type: 'color', default: '#d9652b' },
  panes: { type: 'color', default: '#f9f5ec' },
};

const COLORWAYS = {
  'cranberry-scarf': {
    post: '#33312f',
    lantern: '#33312f',
    scarfA: '#9e2f45',
    scarfB: '#efe2c6',
    cap: '#d9652b',
    panes: '#f9f5ec',
  },
  'pumpkin-scarf': {
    post: '#33312f',
    lantern: '#33312f',
    scarfA: '#d9652b',
    scarfB: '#6d7d3a',
    cap: '#9e2f45',
    panes: '#f9f5ec',
  },
  'moss-scarf': {
    post: '#574836',
    lantern: '#33312f',
    scarfA: '#6d7d3a',
    scarfB: '#d9b25f',
    cap: '#efe2c6',
    panes: '#f9f5ec',
  },
};

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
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

function addRaw(list, positions, hexColor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  list.push(paintGeometry(g, hexColor));
  g.dispose();
}

function pushTri(pos, a, b, c) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(pos, a, b, c, d) {
  pushTri(pos, a, b, c);
  pushTri(pos, a, c, d);
}

/**
 * Adds a faceted frustum/cylinder with optional lean fan bottom/top caps.
 */
function addPrism(list, yBot, yTop, rBot, rTop, segs, hexColor, capBot = false, capTop = false, rotY = 0, tiltZ = 0) {
  const bot = [];
  const top = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + rotY;
    const xB = Math.sin(a) * rBot;
    const zB = Math.cos(a) * rBot;
    const xT = Math.sin(a) * rTop;
    const zT = Math.cos(a) * rTop;
    bot.push([xB, yBot + xB * tiltZ, zB]);
    top.push([xT, yTop + xT * tiltZ, zT]);
  }
  const pos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    pushQuad(pos, bot[i], bot[j], top[j], top[i]);
  }
  if (capTop) {
    for (let i = 1; i < segs - 1; i++) {
      pushTri(pos, top[0], top[i], top[i + 1]);
    }
  }
  if (capBot) {
    for (let i = 1; i < segs - 1; i++) {
      pushTri(pos, bot[0], bot[i + 1], bot[i]);
    }
  }
  addRaw(list, pos, hexColor);
}

/**
 * Plush pillowed wool coil hugging the lamp post (2 sub-bands bulging softly at center
 * and tucking into the post/adjacent coil at top and bottom, 24 tris for 6 segs).
 */
function addPillowedCoil(list, yBot, yTop, rBot, rMid, rTop, segs, hexColor, rotY = 0, tiltZ = 0) {
  const yMid = (yBot + yTop) * 0.5;
  const bot = [];
  const mid = [];
  const top = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + rotY;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const xB = sa * rBot;
    const xM = sa * rMid;
    const xT = sa * rTop;
    bot.push([xB, yBot + xB * tiltZ, ca * rBot]);
    mid.push([xM, yMid + xM * tiltZ, ca * rMid]);
    top.push([xT, yTop + xT * tiltZ, ca * rTop]);
  }
  const pos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    pushQuad(pos, bot[i], bot[j], mid[j], mid[i]);
    pushQuad(pos, mid[i], mid[j], top[j], top[i]);
  }
  addRaw(list, pos, hexColor);
}

/**
 * Plush rolled ribbed beanie cuff (2 sub-bands bulging softly outward at the middle
 * with deep crisp rib valleys + subtle groove shading, 48 tris for 6 ridges).
 */
function addPillowedRibbedCuff(
  list,
  yBot,
  yTop,
  rBotIn,
  rBotOut,
  rMidIn,
  rMidOut,
  rTopIn,
  rTopOut,
  ridges,
  hexColor,
) {
  const n = ridges * 2;
  const yMid = (yBot + yTop) * 0.5;
  const bot = [];
  const mid = [];
  const top = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const isOuter = i % 2 === 0;
    bot.push([sa * (isOuter ? rBotOut : rBotIn), yBot, ca * (isOuter ? rBotOut : rBotIn)]);
    mid.push([sa * (isOuter ? rMidOut : rMidIn), yMid, ca * (isOuter ? rMidOut : rMidIn)]);
    top.push([sa * (isOuter ? rTopOut : rTopIn), yTop, ca * (isOuter ? rTopOut : rTopIn)]);
  }
  const ridgePos = [];
  const valleyPos = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const target = i % 2 === 0 ? ridgePos : valleyPos;
    pushQuad(target, bot[i], bot[j], mid[j], mid[i]);
    pushQuad(target, mid[i], mid[j], top[j], top[i]);
  }
  const baseCol = new THREE.Color(hexColor);
  const grooveHex = '#' + baseCol.clone().multiplyScalar(0.86).getHexString();
  addRaw(list, ridgePos, hexColor);
  addRaw(list, valleyPos, grooveHex);
}

/**
 * Adds a box with optional omitted hidden faces for lean tri counts.
 */
function addBox(
  list,
  w,
  h,
  d,
  x,
  y,
  z,
  hexColor,
  rx = 0,
  ry = 0,
  rz = 0,
  omitTop = false,
  omitBot = false,
  omitLeft = false,
  omitRight = false,
) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const verts = [
    [-hw, -hh, -hd],
    [hw, -hh, -hd],
    [hw, -hh, hd],
    [-hw, -hh, hd],
    [-hw, hh, -hd],
    [hw, hh, -hd],
    [hw, hh, hd],
    [-hw, hh, hd],
  ];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  const v = new THREE.Vector3();
  const pts = verts.map(([vx, vy, vz]) => {
    v.set(vx, vy, vz).applyQuaternion(q);
    return [v.x + x, v.y + y, v.z + z];
  });
  const [b0, b1, b2, b3, t0, t1, t2, t3] = pts;
  const pos = [];
  pushQuad(pos, b3, b2, t2, t3); // +z front
  pushQuad(pos, b1, b0, t0, t1); // -z back
  if (!omitRight) pushQuad(pos, b2, b1, t1, t2); // +x right
  if (!omitLeft) pushQuad(pos, b0, b3, t3, t0); // -x left
  if (!omitTop) pushQuad(pos, t3, t2, t1, t0); // +y top
  if (!omitBot) pushQuad(pos, b0, b1, b2, b3); // -y bottom
  addRaw(list, pos, hexColor);
}

/**
 * Crisp 2-visible-face outward corner mullion framing the lantern panes (4 tris each, omits hidden inner face).
 */
function addCornerMullion(list, sx, sz, yBot, yTop, rBot, rTop, size, hexColor) {
  const aOut = Math.atan2(sx, sz);
  const aLeft = aOut - Math.PI * 0.65;
  const aRight = aOut + Math.PI * 0.65;

  function triRing(y, rCenter) {
    const cx = sx * rCenter;
    const cz = sz * rCenter;
    return [
      [cx + Math.sin(aOut) * size, y, cz + Math.cos(aOut) * size],
      [cx + Math.sin(aRight) * size * 0.85, y, cz + Math.cos(aRight) * size * 0.85],
      [cx + Math.sin(aLeft) * size * 0.85, y, cz + Math.cos(aLeft) * size * 0.85],
    ];
  }

  const bot = triRing(yBot, rBot);
  const top = triRing(yTop, rTop);
  const pos = [];
  // Only the 2 outward-facing sides (0->1 and 2->0); face 1->2 is buried inside the cream glass panes
  pushQuad(pos, bot[0], bot[1], top[1], top[0]);
  pushQuad(pos, bot[2], bot[0], top[0], top[2]);
  addRaw(list, pos, hexColor);
}

/**
 * Triangular gusset bracket (8 tris) supporting the lantern collar along +z or -z.
 */
function addKneeBracket(list, dirZ, yBot, yTop, zInner, zOuter, halfW, hexColor) {
  const z0 = dirZ * zInner;
  const z1 = dirZ * zOuter;
  const l0 = [-halfW, yBot, z0];
  const l1 = [-halfW, yTop, z0];
  const l2 = [-halfW, yTop, z1];
  const r0 = [halfW, yBot, z0];
  const r1 = [halfW, yTop, z0];
  const r2 = [halfW, yTop, z1];
  const pos = [];
  if (dirZ > 0) {
    pushTri(pos, l0, l2, l1);
    pushTri(pos, r0, r1, r2);
    pushQuad(pos, l0, r0, r2, l2);
    pushQuad(pos, l1, l2, r2, r1);
  } else {
    pushTri(pos, l0, l1, l2);
    pushTri(pos, r0, r2, r1);
    pushQuad(pos, r0, l0, l2, r2);
    pushQuad(pos, l2, l1, r1, r2);
  }
  addRaw(list, pos, hexColor);
}

/**
 * Lofted curved ribbon for draped and wind-swept scarf tails (8 tris per segment + optional caps).
 * Each station defines { pos, uAxis, vAxis, uSize, vSize } where (uAxis x vAxis) points
 * along the ribbon direction from station[0] toward station[N-1].
 */
function addCurvedScarfTail(list, stations, segColors, capStart = false, capEnd = true) {
  const rings = stations.map(({ pos, uAxis, vAxis, uSize, vSize }) => {
    const hu = uSize * 0.5;
    const hv = vSize * 0.5;
    const p = new THREE.Vector3(...pos);
    const u = new THREE.Vector3(...uAxis).normalize();
    const v = new THREE.Vector3(...vAxis).normalize();
    return [
      p.clone().addScaledVector(u, -hu).addScaledVector(v, hv).toArray(),
      p.clone().addScaledVector(u, hu).addScaledVector(v, hv).toArray(),
      p.clone().addScaledVector(u, hu).addScaledVector(v, -hv).toArray(),
      p.clone().addScaledVector(u, -hu).addScaledVector(v, -hv).toArray(),
    ];
  });

  for (let s = 0; s < stations.length - 1; s++) {
    const a = rings[s];
    const b = rings[s + 1];
    const pos = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      // With (u x v) pointing a -> b, outward side normal uses b[i] -> b[j] -> a[j] -> a[i]
      pushQuad(pos, b[i], b[j], a[j], a[i]);
    }
    if (s === 0 && capStart) {
      pushQuad(pos, a[0], a[1], a[2], a[3]);
    }
    if (s === stations.length - 2 && capEnd) {
      pushQuad(pos, b[0], b[3], b[2], b[1]);
    }
    addRaw(list, pos, segColors[s]);
  }
}

/**
 * Chunky blunt-tipped 3-sided wool fringe tuft (7 tris, soft plush yarn end, never claw-like).
 */
function addSoftTassel(list, x, y, z, w, h, d, hexColor, rx = 0, ry = 0, rz = 0) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const verts = [
    [-hw, 0, hd],
    [hw, 0, hd],
    [0, 0, -hd],
    [-hw * 0.68, -h, hd * 0.68],
    [hw * 0.68, -h, hd * 0.68],
    [0, -h, -hd * 0.68],
  ];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  const v = new THREE.Vector3();
  const pts = verts.map(([vx, vy, vz]) => {
    v.set(vx, vy, vz).applyQuaternion(q);
    return [v.x + x, v.y + y, v.z + z];
  });
  const [t0, t1, t2, b0, b1, b2] = pts;
  const pos = [];
  pushQuad(pos, b0, b1, t1, t0);
  pushQuad(pos, b1, b2, t2, t1);
  pushQuad(pos, b2, b0, t0, t2);
  pushTri(pos, b0, b2, b1);
  addRaw(list, pos, hexColor);
}

export function createAsset(opts = {}) {
  const postStyle = opts.post === 'timber' ? 'timber' : 'iron';
  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];

  const explicitPostColor =
    opts.postColor ?? (typeof opts.post === 'string' && opts.post.startsWith('#') ? opts.post : null);
  const defaultTimberHex = colorwayKey === 'moss-scarf' ? '#574836' : '#7c6a4e';
  const col = {
    post: explicitPostColor ?? (postStyle === 'timber' ? defaultTimberHex : preset.post),
    lantern: opts.lantern ?? preset.lantern,
    scarfA: opts.scarfA ?? preset.scarfA,
    scarfB: opts.scarfB ?? preset.scarfB,
    cap: opts.cap ?? preset.cap,
    panes: opts.panes ?? preset.panes,
  };

  const staticParts = [];

  // 1. Stepped plinth at y = 0 & Post shaft (within ~0.12m solid post radius)
  if (postStyle === 'iron') {
    // 6-sided stepped cast-iron plinth (y = 0..0.38m, 32 tris)
    addPrism(staticParts, 0.0, 0.16, 0.24, 0.21, 6, col.post, true, true, Math.PI / 6);
    addPrism(staticParts, 0.16, 0.38, 0.17, 0.105, 6, col.post, false, false, Math.PI / 6);
    // Fluted hexagonal cast-iron shaft (y = 0.38..2.56m, 12 tris)
    addPrism(staticParts, 0.38, 2.56, 0.105, 0.072, 6, col.post, false, false, Math.PI / 6);
    // Decorative cast-iron waist moulding at y = 1.02m (16 tris)
    addPrism(staticParts, 0.94, 1.06, 0.095, 0.118, 6, col.post, false, true, Math.PI / 6);
  } else {
    // Stepped square plinth (y = 0..0.36m, 22 tris)
    addBox(staticParts, 0.42, 0.16, 0.42, 0, 0.08, 0, col.lantern);
    addBox(staticParts, 0.28, 0.20, 0.28, 0, 0.26, 0, col.post, 0, 0, 0, false, true);
    // Square timber post (0.16m x 0.16m, 8 tris)
    addBox(staticParts, 0.16, 2.20, 0.16, 0, 1.46, 0, col.post, 0, 0, 0, true, true);
    // Two iron strap bands around timber post (16 tris)
    addBox(staticParts, 0.185, 0.07, 0.185, 0, 0.56, 0, col.lantern, 0, 0, 0, true, true);
    addBox(staticParts, 0.185, 0.07, 0.185, 0, 2.34, 0, col.lantern, 0, 0, 0, true, true);
    // Knee brackets on +z and -z ONLY (keeping +x and -x at y = 2.60m clear for bunting! 16 tris)
    addKneeBracket(staticParts, 1, 2.34, 2.56, 0.075, 0.19, 0.036, col.post);
    addKneeBracket(staticParts, -1, 2.34, 2.56, 0.075, 0.19, 0.036, col.post);
  }

  // 2. Bunting collar ring at y = 2.60m (kept completely clear on +x and -x! 16 tris)
  addPrism(staticParts, 2.56, 2.64, 0.125, 0.125, 6, col.lantern, true, false, Math.PI / 6);

  // 3. Chunky 4-sided glazed lantern sitting directly on top (y = 2.64..2.91m, 52 tris)
  addBox(staticParts, 0.24, 0.045, 0.24, 0, 2.6625, 0, col.lantern, 0, 0, 0, false, true);
  addPrism(staticParts, 2.68, 2.885, 0.132, 0.168, 4, col.panes, false, false, Math.PI / 4);
  const corners = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (const [sx, sz] of corners) {
    addCornerMullion(staticParts, sx, sz, 2.675, 2.89, 0.092, 0.118, 0.022, col.lantern);
  }
  addBox(staticParts, 0.29, 0.04, 0.29, 0, 2.895, 0, col.lantern, 0, 0, 0, true, false);

  // 4. Soft knitted ribbed beanie + cute subdiv-1 icosphere pompom over lantern roof (152 tris)
  // Plush rolled 6-ridge ribbed beanie cuff with crisp rib valleys (y = 2.90..2.978m, 48 tris)
  addPillowedRibbedCuff(staticParts, 2.90, 2.978, 0.136, 0.164, 0.146, 0.184, 0.140, 0.168, 6, col.cap);
  // Plumper softly rounded 2-tier 6-sided beanie dome aligned with cuff ribs (y = 2.968..3.092m, 24 tris)
  addPrism(staticParts, 2.968, 3.038, 0.168, 0.128, 6, col.cap, false, false, 0);
  addPrism(staticParts, 3.038, 3.092, 0.128, 0.048, 6, col.cap, false, false, 0);
  // Cute subdiv-1 icosphere pompom perched snugly on top (80 tris)
  const pomGeo = new THREE.IcosahedronGeometry(0.054, 1);
  pomGeo.translate(0, 3.12, 0);
  staticParts.push(paintGeometry(pomGeo, col.scarfB));
  pomGeo.dispose();

  // 5. Plush wind-swept knitted scarf wound twice around the post (y = 1.58..2.02m)
  // Two softly pillowed wool coils sharing a clean tucked waist seam at y = 1.80m (zero jagged overlap, 48 tris)
  addPillowedCoil(staticParts, 1.58, 1.80, 0.096, 0.164, 0.130, 6, col.scarfA, 0, 0.04);
  addPillowedCoil(staticParts, 1.80, 2.02, 0.130, 0.158, 0.094, 6, col.scarfB, 0, 0.04);

  // Cozy draped hanging tail on front-left (-x, +z), shoulder tucked seamlessly into lower coil belly (18 tris)
  // Direction runs down (-y): uAxis = right (+x,+z), vAxis = outward (+z,-x) so u x v = -y!
  addCurvedScarfTail(
    staticParts,
    [
      { pos: [-0.056, 1.72, 0.094], uAxis: [0.94, 0, 0.34], vAxis: [-0.34, 0, 0.94], uSize: 0.112, vSize: 0.056 },
      { pos: [-0.072, 1.40, 0.124], uAxis: [0.94, 0.04, 0.34], vAxis: [-0.34, 0.05, 0.94], uSize: 0.112, vSize: 0.052 },
      { pos: [-0.064, 1.13, 0.122], uAxis: [0.94, -0.05, 0.34], vAxis: [-0.34, -0.04, 0.94], uSize: 0.104, vSize: 0.048 },
    ],
    [col.scarfA, col.scarfB],
    false,
    true,
  );
  // Two chunky blunt wool fringe tufts on draped hanging tail (14 tris)
  addSoftTassel(staticParts, -0.092, 1.14, 0.114, 0.046, 0.078, 0.042, col.scarfA, 0.04, -0.34, 0.06);
  addSoftTassel(staticParts, -0.038, 1.14, 0.132, 0.046, 0.078, 0.042, col.scarfA, 0.06, -0.34, -0.04);

  // 6. Moving part: scarfEnd (gracefully curving/billowing lifted tail, strictly clearing post at [0, 20 deg])
  // Pivot sits cleanly on the outer +x belly of the lower coil at (0.138, 1.72, 0.02).
  // Direction runs outward (+x): uAxis = +y (width), vAxis = +z (thickness) => u x v = +x!
  const scarfParts = [];
  addCurvedScarfTail(
    scarfParts,
    [
      { pos: [-0.015, 0.0, 0.0], uAxis: [0, 1, 0], vAxis: [0, 0, 1], uSize: 0.112, vSize: 0.048 },
      { pos: [0.115, 0.030, 0.016], uAxis: [-0.18, 0.98, 0], vAxis: [-0.14, 0, 0.99], uSize: 0.110, vSize: 0.046 },
      { pos: [0.245, 0.012, 0.036], uAxis: [0.12, 0.99, 0], vAxis: [-0.16, 0, 0.99], uSize: 0.106, vSize: 0.042 },
      { pos: [0.355, 0.028, 0.056], uAxis: [-0.12, 0.99, 0], vAxis: [-0.16, 0, 0.99], uSize: 0.096, vSize: 0.036 },
    ],
    [col.scarfB, col.scarfA, col.scarfB],
    false,
    true,
  );
  // Two chunky blunt wind-swept wool fringe tufts streaming off the billowing tip (14 tris)
  addSoftTassel(scarfParts, 0.350, 0.050, 0.056, 0.042, 0.076, 0.038, col.scarfA, 0, -0.16, Math.PI / 2 - 0.12);
  addSoftTassel(scarfParts, 0.350, 0.004, 0.056, 0.042, 0.076, 0.038, col.scarfA, 0, -0.16, Math.PI / 2 - 0.22);

  const staticMerged = mergeGeometries(staticParts, false);
  for (const p of staticParts) p.dispose();

  const scarfMerged = mergeGeometries(scarfParts, false);
  for (const p of scarfParts) p.dispose();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const group = new THREE.Group();
  group.name = 'scarfed-lamp-post';

  const bodyMesh = new THREE.Mesh(staticMerged, material);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const scarfEndGroup = new THREE.Group();
  scarfEndGroup.name = 'scarfEnd';
  scarfEndGroup.position.set(0.138, 1.72, 0.02);
  const scarfMesh = new THREE.Mesh(scarfMerged, material);
  scarfMesh.castShadow = true;
  scarfMesh.receiveShadow = true;
  scarfEndGroup.add(scarfMesh);
  group.add(scarfEndGroup);

  return group;
}

export default createAsset;
