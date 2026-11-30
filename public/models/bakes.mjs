import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// tower: hinge on z, pivot at the top of the biscuit base (group origin sits on the pivot).
export const rig = {
  tower: { axis: 'z', range: [0, 12] },
};

export const params = {
  kind: { type: 'choice', default: 'sponge', options: ['sponge', 'meringue'] },
  colorway: { type: 'choice', default: 'classic', options: ['classic', 'strawberry', 'lemon'] },
  bake: { type: 'color', default: '#d9a441' },
  filling: { type: 'color', default: '#b63735' },
  topping: { type: 'color', default: '#f9f5ec' },
};

const COLORWAYS = {
  classic: { bake: '#d9a441', filling: '#b63735', topping: '#f9f5ec' },
  strawberry: { bake: '#d9a441', filling: '#b63735', topping: '#e98aa6' },
  lemon: { bake: '#d9a441', filling: '#e8a825', topping: '#f9f5ec' },
};

const PALETTE = {
  leaf: '#4f8f44',
  stem: '#3f6634',
};

function paint(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function makeTriGeo(positions, hex) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

function lighten(hex, amt) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#f9f5ec'), amt);
  return `#${c.getHexString()}`;
}

function darken(hex, amt) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#574836'), amt);
  return `#${c.getHexString()}`;
}

function cyl(parts, rTop, rBot, h, segs, x, y, z, hex, rotY = 0, openEnded = false) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, openEnded);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y + h / 2, z);
  parts.push(paint(g, hex));
  g.dispose();
}

function addRodBetween(parts, pA, pB, rTop, rBot, segs, hex) {
  const vA = new THREE.Vector3(...pA);
  const vB = new THREE.Vector3(...pB);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(vA, vB).multiplyScalar(0.5);
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  g.applyQuaternion(q);
  g.translate(mid.x, mid.y, mid.z);
  parts.push(paint(g, hex));
  g.dispose();
}

/**
 * Adds a fluted radial ring (e.g., scalloped jam ooze or piped buttercream puffs)
 * around the cake waist.
 */
function addScallopedRing(parts, {
  yBot, yMid, yTop, rBot, rPeak, rValley, lobes, phase = 0, colorLight, colorShade,
}) {
  const steps = lobes * 2;
  const ringBot = [];
  const ringMid = [];
  const ringTop = [];
  for (let i = 0; i < steps; i++) {
    const a = phase + (i / steps) * Math.PI * 2;
    const isPeak = i % 2 === 0;
    const rm = isPeak ? rPeak : rValley;
    const rb = isPeak ? rBot * 1.02 : rBot * 0.96;
    ringBot.push([Math.cos(a) * rb, yBot, Math.sin(a) * rb]);
    ringMid.push([Math.cos(a) * rm, yMid, Math.sin(a) * rm]);
    ringTop.push([Math.cos(a) * rb, yTop, Math.sin(a) * rb]);
  }
  const posL = [];
  const posS = [];
  for (let i = 0; i < steps; i++) {
    const j = (i + 1) % steps;
    const target = i % 2 === 0 ? posL : posS;
    pushQuad(target, ringBot[i], ringMid[i], ringMid[j], ringBot[j]);
    pushQuad(target, ringMid[i], ringTop[i], ringTop[j], ringMid[j]);
  }
  if (posL.length) parts.push(makeTriGeo(posL, colorLight));
  if (posS.length) parts.push(makeTriGeo(posS, colorShade));
}

/**
 * Adds a delicate fluted piped buttercream swirl rosette (tapered twisted cone).
 */
function addPipedSwirl(parts, cx, yBase, cz, r, h, colorLight, colorShade) {
  const segs = 6;
  const twist = 0.45;
  const ring0 = [];
  const ring1 = [];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = a0 + twist;
    const flute = i % 2 === 0 ? 1.12 : 0.86;
    ring0.push([cx + Math.cos(a0) * r * flute, yBase, cz + Math.sin(a0) * r * flute]);
    ring1.push([cx + Math.cos(a1) * r * 0.56 * flute, yBase + h * 0.52, cz + Math.sin(a1) * r * 0.56 * flute]);
  }
  const peak = [cx, yBase + h, cz];
  const posL = [];
  const posS = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const target = i % 2 === 0 ? posL : posS;
    pushQuad(target, ring0[i], ring1[i], ring1[j], ring0[j]);
    pushTri(target, ring1[i], peak, ring1[j]);
  }
  parts.push(makeTriGeo(posL, colorLight));
  parts.push(makeTriGeo(posS, colorShade));
}

/**
 * Adds a crisp diamond-shaped mint leaf (4 tris double-sided).
 */
function addLeaf(parts, base, tip, width, upLift, color) {
  const dx = tip[0] - base[0];
  const dz = tip[2] - base[2];
  const len = Math.hypot(dx, dz) || 1;
  const px = (-dz / len) * (width * 0.5);
  const pz = (dx / len) * (width * 0.5);
  const midX = (base[0] + tip[0]) * 0.5;
  const midY = (base[1] + tip[1]) * 0.5 + upLift;
  const midZ = (base[2] + tip[2]) * 0.5;
  const left = [midX - px, midY, midZ - pz];
  const right = [midX + px, midY, midZ + pz];
  const pos = [];
  pushTri(pos, base, left, tip);
  pushTri(pos, base, tip, right);
  pushTri(pos, base, tip, left);
  pushTri(pos, base, right, tip);
  parts.push(makeTriGeo(pos, color));
}

function buildSponge(parts, { bake, filling, topping }) {
  const R = 0.12;
  const segs = 12;
  const crustDark = darken(bake, 0.28);
  const bakeRich = darken(bake, 0.08);
  const sugarTop = lighten(bake, 0.72);
  const creamShade = darken(topping, 0.08);
  const jamDark = darken(filling, 0.20);

  // Bottom plump Victoria sponge layer with softly bevelled golden-brown crust (y = 0..0.040)
  cyl(parts, R * 1.00, R * 0.94, 0.009, segs, 0, 0, 0, crustDark, 0, true);
  cyl(parts, R * 1.01, R * 1.00, 0.024, segs, 0, 0.009, 0, bake, 0, true);
  cyl(parts, R * 0.96, R * 1.01, 0.007, segs, 0, 0.033, 0, bakeRich, 0, true);

  // Rich scalloped jam layer oozing around the middle seam (y = 0.036..0.050)
  addScallopedRing(parts, {
    yBot: 0.036,
    yMid: 0.043,
    yTop: 0.050,
    rBot: R * 0.99,
    rPeak: R * 1.055,
    rValley: R * 0.985,
    lobes: 8,
    phase: 0.15,
    colorLight: filling,
    colorShade: jamDark,
  });

  // Plump piped buttercream puffs peeking around the middle (y = 0.046..0.068)
  addScallopedRing(parts, {
    yBot: 0.046,
    yMid: 0.057,
    yTop: 0.068,
    rBot: R * 1.00,
    rPeak: R * 1.075,
    rValley: R * 0.985,
    lobes: 9,
    phase: Math.PI / 9 + 0.15,
    colorLight: topping,
    colorShade: creamShade,
  });

  // Top plump domed Victoria sponge layer (y = 0.064..0.102)
  cyl(parts, R * 1.01, R * 0.96, 0.008, segs, 0, 0.064, 0, bakeRich, 0, true);
  cyl(parts, R * 0.99, R * 1.01, 0.024, segs, 0, 0.072, 0, bake, 0, true);
  // Domed golden-brown shoulder transitioning to pale sugar-dusted crown
  cyl(parts, R * 0.90, R * 0.99, 0.008, segs, 0, 0.096, 0, lighten(bake, 0.35), 0, true);
  // Pale sugar-dusted softly domed top (y = 0.104..0.112)
  cyl(parts, R * 0.42, R * 0.90, 0.006, segs, 0, 0.104, 0, sugarTop, 0, true);
  cyl(parts, 0.001, R * 0.42, 0.003, segs, 0, 0.110, 0, lighten(bake, 0.82), 0, true);

  // Delicate ring of 6 piped buttercream swirl rosettes on top
  const nSwirls = 6;
  for (let i = 0; i < nSwirls; i++) {
    const a = (i / nSwirls) * Math.PI * 2 + 0.25;
    const sr = R * 0.66;
    addPipedSwirl(parts, Math.cos(a) * sr, 0.105, Math.sin(a) * sr, 0.017, 0.021, topping, creamShade);
  }

  // Center glossy berry cluster (3 plump berries) + 2 crisp mint leaves
  const berries = [
    [0.0, 0.120, 0.0, 0.016, filling],
    [0.014, 0.116, 0.010, 0.012, jamDark],
    [-0.013, 0.116, 0.008, 0.012, filling],
  ];
  for (const [bx, by, bz, br, col] of berries) {
    const bg = new THREE.OctahedronGeometry(br, 0);
    bg.scale(1, 0.92, 1);
    bg.translate(bx, by, bz);
    parts.push(paint(bg, col));
    bg.dispose();
  }
  addLeaf(parts, [0.006, 0.113, -0.004], [0.036, 0.122, -0.022], 0.018, 0.004, PALETTE.leaf);
  addLeaf(parts, [-0.006, 0.113, -0.006], [-0.034, 0.120, -0.020], 0.016, 0.004, PALETTE.stem);
}

/**
 * Builds one sculpted fluted & twisted swirled meringue tier with alternating
 * cream & toasted-ivory facets for unmistakable meringue swirl readability.
 */
function addSwirledMeringueTier(parts, {
  cx, yBot, cz, rBot, rMid, rTop, h, flutes, twist, phase,
  tiltX = 0, tiltZ = 0, peakH = 0, colorLight, colorShade,
}) {
  const steps = flutes * 2;
  const makeRing = (yLocal, rBase, twistAng, amp) => {
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const a = phase + twistAng + (i / steps) * Math.PI * 2;
      const isRidge = i % 2 === 0;
      const r = rBase * (isRidge ? 1 + amp : 1 - amp);
      const lx = Math.cos(a) * r;
      const lz = Math.sin(a) * r;
      // Subtle local tilt for wonky precarious charm
      const ty = yLocal + lx * tiltZ - lz * tiltX;
      pts.push([cx + lx, yBot + ty, cz + lz]);
    }
    return pts;
  };

  const r0 = makeRing(0, rBot, 0, 0.10);
  const r1 = makeRing(h * 0.44, rMid, twist * 0.55, 0.13);
  const r2 = makeRing(h * 0.88, rTop, twist * 1.15, 0.11);
  const peak = [cx + (peakH > 0 ? 0.004 : 0), yBot + h + peakH, cz];

  const posL = [];
  const posS = [];
  for (let i = 0; i < steps; i++) {
    const j = (i + 1) % steps;
    const target = i % 2 === 0 ? posL : posS;
    pushQuad(target, r0[i], r1[i], r1[j], r0[j]);
    pushQuad(target, r1[i], r2[i], r2[j], r1[j]);
    pushTri(target, r2[i], peak, r2[j]);
  }
  parts.push(makeTriGeo(posL, colorLight));
  parts.push(makeTriGeo(posS, colorShade));
}

function buildMeringue(parts, towerParts, { bake, filling, topping }) {
  // Static crisp bevelled biscuit plinth base (y = 0..0.022)
  const biscuitRim = darken(bake, 0.30);
  const biscuitTop = lighten(bake, 0.12);
  cyl(parts, 0.094, 0.090, 0.014, 10, 0, 0, 0, biscuitRim);
  cyl(parts, 0.086, 0.094, 0.008, 10, 0, 0.014, 0, biscuitTop);

  // 4 slightly wonky stacked swirled meringue tiers (in tower local space, y = 0 is at world y = 0.022)
  const merLight = topping;
  const merShade = darken(topping, 0.10);
  const fillDark = darken(filling, 0.18);

  const tiers = [
    { cx: 0.000, cz: 0.000, rBot: 0.056, rMid: 0.082, rTop: 0.052, h: 0.058, phase: 0.0, tiltZ: 0.04, tiltX: -0.02, peakH: 0.004 },
    { cx: -0.006, cz: 0.004, rBot: 0.048, rMid: 0.070, rTop: 0.045, h: 0.054, phase: 0.5, tiltZ: -0.06, tiltX: 0.03, peakH: 0.004 },
    { cx: 0.008, cz: -0.004, rBot: 0.042, rMid: 0.058, rTop: 0.036, h: 0.050, phase: 1.0, tiltZ: 0.07, tiltX: -0.03, peakH: 0.004 },
    { cx: -0.004, cz: 0.003, rBot: 0.034, rMid: 0.046, rTop: 0.024, h: 0.048, phase: 1.5, tiltZ: -0.05, tiltX: 0.02, peakH: 0.018 },
  ];

  let y = 0;
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    if (i > 0) {
      // Glossy plump filling cushion peeking out between stacked meringue tiers
      cyl(towerParts, t.rBot * 1.12, t.rBot * 1.16, 0.010, 8, t.cx, y - 0.003, t.cz, i % 2 === 1 ? filling : fillDark, i * 0.4, true);
      y += 0.008;
    }
    addSwirledMeringueTier(towerParts, {
      cx: t.cx,
      yBot: y,
      cz: t.cz,
      rBot: t.rBot,
      rMid: t.rMid,
      rTop: t.rTop,
      h: t.h,
      flutes: 6,
      twist: 0.52,
      phase: t.phase,
      tiltX: t.tiltX,
      tiltZ: t.tiltZ,
      peakH: t.peakH,
      colorLight: merLight,
      colorShade: merShade,
    });
    y += t.h;
  }

  // Plump stemmed cherry + tiny green leaf perched atop the swirled peak
  const topT = tiers[tiers.length - 1];
  const cherryY = y + topT.peakH + 0.014;
  const cherryGeo = new THREE.IcosahedronGeometry(0.019, 0);
  cherryGeo.scale(1.04, 0.92, 1.04);
  cherryGeo.translate(topT.cx + 0.002, cherryY, topT.cz);
  towerParts.push(paint(cherryGeo, filling));
  cherryGeo.dispose();

  // Gently curved 2-segment cherry stem
  const s0 = [topT.cx + 0.002, cherryY + 0.014, topT.cz];
  const s1 = [topT.cx + 0.007, cherryY + 0.030, topT.cz - 0.002];
  const s2 = [topT.cx + 0.017, cherryY + 0.042, topT.cz - 0.004];
  addRodBetween(towerParts, s0, s1, 0.0022, 0.0026, 4, PALETTE.stem);
  addRodBetween(towerParts, s1, s2, 0.0024, 0.0022, 4, PALETTE.stem);
  addLeaf(towerParts, s1, [topT.cx - 0.014, cherryY + 0.036, topT.cz + 0.006], 0.014, 0.003, PALETTE.leaf);
}

export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts.kind) ? opts.kind : params.kind.default;
  const cw = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const colors = {
    bake: opts.bake ?? cw.bake,
    filling: opts.filling ?? cw.filling,
    topping: opts.topping ?? cw.topping,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `bakes-${kind}`;
  const parts = [];

  if (kind === 'sponge') {
    buildSponge(parts, colors);
  } else {
    const towerParts = [];
    buildMeringue(parts, towerParts, colors);
    const tg = mergeGeometries(towerParts, false);
    towerParts.forEach((g) => g.dispose());
    const tower = new THREE.Group();
    tower.name = 'tower';
    tower.position.set(0, 0.022, 0);
    const tm = new THREE.Mesh(tg, material);
    tm.name = 'tower-mesh';
    tm.castShadow = true;
    tm.receiveShadow = true;
    tower.add(tm);
    root.add(tower);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const body = new THREE.Mesh(merged, material);
  body.name = 'body';
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);
  return root;
}

export default createAsset;
