import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  style: {
    type: 'choice',
    default: 'bowler',
    options: ['bowler', 'flat-cap', 'trilby'],
  },
  colorway: {
    type: 'choice',
    default: 'charcoal',
    options: ['charcoal', 'tweed-brown', 'navy', 'oatmeal'],
  },
  body: { type: 'color', default: '#33312f' },
  band: { type: 'color', default: '#211f1d' },
  accent: { type: 'color', default: '#c9a24a' },
};

const COLORWAYS = {
  charcoal: {
    body: '#33312f',
    band: '#211f1d',
    accent: '#c9a24a',
  },
  'tweed-brown': {
    body: '#7c6a4e',
    band: '#574836',
    accent: '#c9a24a',
  },
  navy: {
    body: '#2a3f8f',
    band: '#211f1d',
    accent: '#e8e4de',
  },
  oatmeal: {
    body: '#efe2c6',
    band: '#8a6a45',
    accent: '#c9a24a',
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

function makeTriGeo(positions, hexColor) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

/**
 * Loft closed rings ordered CCW when viewed from +y (top).
 * Rings go from bottom to top.
 */
function buildVerticalLoft(rings, hexColor, capBottom = false, capTop = false) {
  const pos = [];
  const n = rings[0].length;
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushQuad(pos, r0[i], r0[j], r1[j], r1[i]);
    }
  }
  if (capBottom) {
    const r0 = rings[0];
    for (let i = 1; i < n - 1; i++) {
      pushTri(pos, r0[0], r0[i + 1], r0[i]);
    }
  }
  if (capTop) {
    const rTop = rings[rings.length - 1];
    for (let i = 1; i < n - 1; i++) {
      pushTri(pos, rTop[0], rTop[i], rTop[i + 1]);
    }
  }
  return makeTriGeo(pos, hexColor);
}

function ovalRing(n, rx, rz, yFn, cx = 0, cz = 0) {
  const ring = [];
  for (let i = 0; i < n; i++) {
    // CCW when viewed from +y: angle goes from +x toward -z
    const a = (i / n) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = -Math.sin(a); // +1 at front (+z), -1 at back (-z)
    const y = typeof yFn === 'function' ? yFn(ca, sa) : yFn;
    ring.push([cx + ca * rx, y, cz + sa * rz]);
  }
  return ring;
}

/**
 * Builds a sharp, flared pleated ribbon bow + brass clasp on the wearer's left (+x).
 * Total: 36 tris (12 per wing + 12 for bevelled buckle).
 */
function addSideBowAccent(parts, x, y, z, bandColor, accentColor) {
  // Two flared pinched ribbon wings extending along ±z
  for (const dir of [-1, 1]) {
    const zIn = z + dir * 0.004;
    const zOut = z + dir * 0.028;
    const xBase = x - 0.003;
    const xTip = x + 0.0075;
    const hIn = 0.0055;
    const hOut = 0.0105;

    // 4 vertices at inner pinch, 4 at outer flared edge
    const iBL = [xBase, y - hIn, zIn];
    const iTL = [xBase, y + hIn, zIn];
    const iTR = [xTip - 0.002, y + hIn, zIn];
    const iBR = [xTip - 0.002, y - hIn, zIn];

    const oBL = [xBase, y - hOut, zOut];
    const oTL = [xBase, y + hOut, zOut];
    const oTR = [xTip, y + hOut, zOut];
    const oBR = [xTip, y - hOut, zOut];

    const pos = [];
    if (dir > 0) {
      pushQuad(pos, iBR, oBR, oTR, iTR); // +x outer face
      pushQuad(pos, iTR, oTR, oTL, iTL); // +y top
      pushQuad(pos, oBR, iBR, iBL, oBL); // -y bottom
      pushQuad(pos, oBL, oTL, oTR, oBR); // +z outer end
      pushQuad(pos, iTL, oTL, oBL, iBL); // -x inner
    } else {
      pushQuad(pos, oBR, iBR, iTR, oTR); // +x outer face
      pushQuad(pos, oTR, iTR, iTL, oTL); // +y top
      pushQuad(pos, iBR, oBR, oBL, iBL); // -y bottom
      pushQuad(pos, oBR, oTR, oTL, oBL); // -z outer end
      pushQuad(pos, oTL, iTL, iBL, oBL); // -x inner
    }
    parts.push(makeTriGeo(pos, bandColor));
  }

  // Crisp raised brass center buckle / clasp (12 tris)
  const buckle = new THREE.BoxGeometry(0.010, 0.0175, 0.0115);
  buckle.translate(x + 0.0045, y, z);
  parts.push(paintGeometry(buckle, accentColor));
  buckle.dispose();
}

function buildBowler(parts, bodyColor, bandColor, accentColor) {
  const n = 16;

  // 1. Classic narrow curled bowler brim (sides roll up gracefully, subtle dip front/back)
  const curl = (ca) => 0.0165 * ca * ca;
  const brimBotIn = ovalRing(n, 0.111, 0.105, (ca) => 0.004 + curl(ca) * 0.22);
  const brimBotOut = ovalRing(n, 0.153, 0.143, (ca) => 0.000 + curl(ca) * 0.58);
  const brimLip = ovalRing(n, 0.160, 0.150, (ca) => 0.015 + curl(ca) * 1.18);
  const brimTopOut = ovalRing(n, 0.149, 0.140, (ca) => 0.022 + curl(ca) * 1.18);
  const brimTopIn = ovalRing(n, 0.113, 0.107, (ca) => 0.016 + curl(ca) * 0.32);

  parts.push(
    buildVerticalLoft(
      [brimBotIn, brimBotOut, brimLip, brimTopOut, brimTopIn],
      bodyColor,
      true,
      false
    )
  );

  // 2. Contour-matched hat band hugging lower crown
  const bandBot = ovalRing(n, 0.1165, 0.1105, (ca) => 0.016 + curl(ca) * 0.28);
  const bandTop = ovalRing(n, 0.1155, 0.1095, (ca) => 0.044 + curl(ca) * 0.18);
  const bandInset = ovalRing(n, 0.1115, 0.1055, (ca) => 0.046 + curl(ca) * 0.18);
  parts.push(buildVerticalLoft([bandBot, bandTop, bandInset], bandColor, false, false));

  // 3. Smoothly rounded elliptical bowler dome (16-sided, 5 rings)
  const c0 = ovalRing(n, 0.113, 0.107, 0.041);
  const c1 = ovalRing(n, 0.109, 0.103, 0.082);
  const c2 = ovalRing(n, 0.091, 0.086, 0.116);
  const c3 = ovalRing(n, 0.056, 0.053, 0.137);
  const c4 = ovalRing(n, 0.019, 0.018, 0.144);
  parts.push(buildVerticalLoft([c0, c1, c2, c3, c4], bodyColor, false, true));

  // 4. Sharper left-side bow + brass buckle accent (+x)
  addSideBowAccent(parts, 0.116, 0.033, 0.0, bandColor, accentColor);
}

function buildFlatCap(parts, bodyColor, bandColor, accentColor) {
  const n = 14;

  // 1. Tailored lower headband rim
  const b0 = ovalRing(n, 0.105, 0.114, 0.002, 0, -0.010);
  const b1 = ovalRing(n, 0.112, 0.121, 0.022, 0, -0.010);
  const b2 = ovalRing(n, 0.108, 0.117, 0.025, 0, -0.010);
  parts.push(buildVerticalLoft([b0, b1, b2], bandColor, true, false));

  // 2. Crisp curved forward peak (+z) tucked cleanly into the front crown brow
  const peakShape = new THREE.Shape();
  peakShape.moveTo(-0.094, -0.028);
  peakShape.lineTo(-0.088, 0.018);
  peakShape.lineTo(-0.072, 0.052);
  peakShape.lineTo(-0.038, 0.072);
  peakShape.lineTo(0.038, 0.072);
  peakShape.lineTo(0.072, 0.052);
  peakShape.lineTo(0.088, 0.018);
  peakShape.lineTo(0.094, -0.028);
  peakShape.closePath();

  const peakGeo = new THREE.ExtrudeGeometry(peakShape, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.0028,
    bevelSize: 0.0028,
    bevelSegments: 1,
    curveSegments: 1,
  });
  peakGeo.rotateX(Math.PI / 2 + 0.12);
  // Subtle natural downward brow curve on the peak edges
  const pPos = peakGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    pPos.setY(i, pPos.getY(i) - 0.55 * px * px);
  }
  peakGeo.translate(0, 0.025, 0.088);
  parts.push(paintGeometry(peakGeo, bandColor));
  peakGeo.dispose();

  // 3. Softly draped contoured flat-cap crown pulled seamlessly down over the peak brow (5 rings)
  const c0 = ovalRing(n, 0.111, 0.120, (ca, sa) => 0.021 - Math.max(0, sa) * 0.004, 0, -0.006);
  const c1 = ovalRing(n, 0.130, 0.148, (ca, sa) => 0.048 - Math.max(0, sa) * 0.016 - ca * ca * 0.003, 0, 0.010);
  const c2 = ovalRing(n, 0.124, 0.142, (ca, sa) => 0.076 - sa * 0.014, 0, 0.017);
  const c3 = ovalRing(n, 0.090, 0.104, (ca, sa) => 0.095 - sa * 0.012, 0, 0.011);
  const c4 = ovalRing(n, 0.038, 0.046, (ca, sa) => 0.102 - sa * 0.006, 0, 0.003);
  parts.push(buildVerticalLoft([c0, c1, c2, c3, c4], bodyColor, false, true));

  // 4. Crisp 6-sided bevelled crown top button
  const btn0 = ovalRing(6, 0.0135, 0.0135, 0.101, 0, 0.002);
  const btn1 = ovalRing(6, 0.0140, 0.0140, 0.1055, 0, 0.002);
  const btn2 = ovalRing(6, 0.0095, 0.0095, 0.1085, 0, 0.002);
  parts.push(buildVerticalLoft([btn0, btn1, btn2], accentColor, false, true));

  // 5. Tailored left-side strap tab + brass buckle on band (+x)
  const tab = new THREE.BoxGeometry(0.007, 0.011, 0.032);
  tab.translate(0.111, 0.013, -0.009);
  parts.push(paintGeometry(tab, bandColor));
  tab.dispose();

  const buckle = new THREE.BoxGeometry(0.0095, 0.014, 0.013);
  buckle.translate(0.1135, 0.013, -0.009);
  parts.push(paintGeometry(buckle, accentColor));
  buckle.dispose();
}

function buildTrilby(parts, bodyColor, bandColor, accentColor) {
  const n = 16;

  // 1. Crisp narrow trilby brim: snapped down at front (+z, sa > 0), smartly upturned at back (-z, sa < 0)
  const snap = (sa) => -0.018 * sa + 0.010 * sa * sa;
  const brimBotIn = ovalRing(n, 0.105, 0.118, (ca, sa) => 0.013 + snap(sa) * 0.22);
  const brimBotOut = ovalRing(n, 0.143, 0.158, (ca, sa) => 0.013 + snap(sa));
  const brimLip = ovalRing(n, 0.148, 0.163, (ca, sa) => 0.021 + snap(sa) * 1.12);
  const brimTopIn = ovalRing(n, 0.107, 0.120, (ca, sa) => 0.022 + snap(sa) * 0.28);

  parts.push(
    buildVerticalLoft(
      [brimBotIn, brimBotOut, brimLip, brimTopIn],
      bodyColor,
      true,
      false
    )
  );

  // 2. Contour-matched hat band hugging the snapped brim
  const bandBot = ovalRing(n, 0.110, 0.123, (ca, sa) => 0.021 + snap(sa) * 0.24);
  const bandTop = ovalRing(n, 0.107, 0.120, (ca, sa) => 0.049 + snap(sa) * 0.14);
  const bandInset = ovalRing(n, 0.103, 0.116, (ca, sa) => 0.051 + snap(sa) * 0.14);
  parts.push(buildVerticalLoft([bandBot, bandTop, bandInset], bandColor, false, false));

  // 3. Sculpted pinched trilby crown with crisp center crease dent (6 rings, n=16)
  const pinchedRing = (rx, rz, yBase, pinchStrength, dentStrength, backRake = 0.007) => {
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = -Math.sin(a); // +1 at front (+z), -1 at back (-z)
      // Pinch inward cleanly on front-left and front-right temples (sa > 0)
      const frontFactor = Math.max(0, sa);
      const pinch = 1 - pinchStrength * Math.pow(frontFactor, 0.85) * Math.abs(ca);
      // Center crease dent along x=0 (ca=0), twin raised shoulders at |ca| near 1
      const dent = -dentStrength * (1 - ca * ca);
      const y = yBase + dent + sa * backRake;
      ring.push([ca * rx * pinch, y, sa * rz]);
    }
    return ring;
  };

  const c0 = pinchedRing(0.105, 0.118, 0.047, 0.04, 0.0, 0.002);
  const c1 = pinchedRing(0.099, 0.113, 0.084, 0.20, 0.0, 0.005);
  const c2 = pinchedRing(0.087, 0.104, 0.118, 0.34, 0.006, 0.008);
  const c3 = pinchedRing(0.072, 0.094, 0.134, 0.38, 0.015, 0.010);
  const cRim = pinchedRing(0.052, 0.082, 0.137, 0.32, 0.022, 0.008);
  const cDent = pinchedRing(0.014, 0.064, 0.115, 0.10, 0.0, 0.005);

  parts.push(buildVerticalLoft([c0, c1, c2, c3, cRim, cDent], bodyColor, false, true));

  // 4. Sharper left-side bow + brass buckle accent (+x)
  addSideBowAccent(parts, 0.1085, 0.036, 0.0, bandColor, accentColor);
}

export function createAsset(opts = {}) {
  const style = opts.style || params.style.default;
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];

  const bodyColor = opts.body ?? preset.body;
  const bandColor = opts.band ?? preset.band;
  const accentColor = opts.accent ?? preset.accent;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const parts = [];

  if (style === 'flat-cap') {
    buildFlatCap(parts, bodyColor, bandColor, accentColor);
  } else if (style === 'trilby') {
    buildTrilby(parts, bodyColor, bandColor, accentColor);
  } else {
    buildBowler(parts, bodyColor, bandColor, accentColor);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  merged.translate(-cx, -bb.min.y, -cz);
  merged.computeBoundingBox();

  const root = new THREE.Group();
  root.name = 'lost-hat';

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'hat-body';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
