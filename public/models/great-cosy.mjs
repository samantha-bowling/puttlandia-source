import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  pompom: { axis: 'z', range: [0, 10] },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'harvest',
    options: ['harvest', 'orchard', 'first-frost'],
  },
  stripeA: { type: 'color', default: '#d9652b' },
  stripeB: { type: 'color', default: '#9e2f45' },
  stripeC: { type: 'color', default: '#efe2c6' },
  cables: { type: 'color', default: '#6d7d3a' },
  cuff: { type: 'color', default: '#9e2f45' },
  pompom: { type: 'color', default: '#efe2c6' },
  stone: { type: 'color', default: '#d9d2c0' },
  strand: { type: 'color', default: '#d9652b' },
};

const COLORWAYS = {
  harvest: {
    stripeA: '#d9652b',
    stripeB: '#9e2f45',
    stripeC: '#efe2c6',
    cables: '#6d7d3a',
    cuff: '#9e2f45',
    pompom: '#efe2c6',
    stone: '#d9d2c0',
    strand: '#d9652b',
  },
  orchard: {
    stripeA: '#6d7d3a',
    stripeB: '#d9b25f',
    stripeC: '#efe2c6',
    cables: '#b63735',
    cuff: '#6d7d3a',
    pompom: '#d9652b',
    stone: '#d9d2c0',
    strand: '#6d7d3a',
  },
  'first-frost': {
    stripeA: '#2a3f8f',
    stripeB: '#efe2c6',
    stripeC: '#9e2f45',
    cables: '#efe2c6',
    cuff: '#2a3f8f',
    pompom: '#f9f5ec',
    stone: '#cfcac0',
    strand: '#9e2f45',
  },
};

function paintGeometry(geometry, colorInput) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) {
    g.deleteAttribute('uv');
  }
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const color = colorInput instanceof THREE.Color ? colorInput : new THREE.Color(colorInput);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function blendHex(hexA, hexB, t) {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
}

/**
 * Returns 8 (x, z) vertices in CCW order (looking from +y down) for a chamfered square.
 */
function chamferedSquareRing(hw, ch) {
  const c = hw - ch;
  return [
    [c, hw],    // 0: +z right
    [hw, c],    // 1: +x front
    [hw, -c],   // 2: +x back
    [c, -hw],   // 3: -z right
    [-c, -hw],  // 4: -z left
    [-hw, -c],  // 5: -x back
    [-hw, c],   // 6: -x front
    [-c, hw],   // 7: +z left
  ];
}

/**
 * Builds a frustum connecting two 8-point chamfered rings at y0 and y1,
 * optionally capped and optionally skipping faces (0..7) for the unravelling notch.
 */
function makeChamferedFrustum({
  y0,
  y1,
  hw0,
  ch0,
  hw1,
  ch1,
  capBottom = false,
  capTop = false,
  skipFaces = null,
}) {
  const r0 = chamferedSquareRing(hw0, ch0);
  const r1 = chamferedSquareRing(hw1, ch1);
  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  for (let i = 0; i < 8; i++) {
    if (skipFaces && skipFaces.has(i)) continue;
    const j = (i + 1) % 8;
    const a = [r0[i][0], y0, r0[i][1]];
    const b = [r0[j][0], y0, r0[j][1]];
    const c = [r1[j][0], y1, r1[j][1]];
    const d = [r1[i][0], y1, r1[i][1]];
    pushTri(a, b, c);
    pushTri(a, c, d);
  }

  if (capBottom) {
    const center = [0, y0, 0];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      pushTri(center, [r0[j][0], y0, r0[j][1]], [r0[i][0], y0, r0[i][1]]);
    }
  }

  if (capTop) {
    const center = [0, y1, 0];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      pushTri(center, [r1[i][0], y1, r1[i][1]], [r1[j][0], y1, r1[j][1]]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/**
 * Builds a pillowed wool stripe band: tucked slightly at y0 & y1 stitch-row seams
 * and bulging softly outward at mid-band so every stripe reads as thick squishy wool.
 */
function makePillowedStripe({
  y0,
  y1,
  hw0,
  hwMid,
  hw1,
  chRatio = 0.255,
  capBottom = false,
  capTop = false,
  skipFaces = null,
}) {
  const yMid = (y0 + y1) * 0.5;
  const lower = makeChamferedFrustum({
    y0,
    y1: yMid,
    hw0,
    ch0: hw0 * chRatio,
    hw1: hwMid,
    ch1: hwMid * chRatio,
    capBottom,
    capTop: false,
    skipFaces,
  });
  const upper = makeChamferedFrustum({
    y0: yMid,
    y1,
    hw0: hwMid,
    ch0: hwMid * chRatio,
    hw1,
    ch1: hw1 * chRatio,
    capBottom: false,
    capTop,
    skipFaces,
  });
  return mergeGeometries([lower, upper], false);
}

/**
 * Builds a plump, softly bevelled vertical wool pillow rib (open-backed, 12 tris)
 * with a broad flat-crowned rounded arch cross-section and soft top/bottom tucks
 * so cuff ribs & roof pleats read as plush rounded wool pillows (never sharp fins).
 */
function makePillowedRib(w, h, d) {
  const hw = w * 0.5;
  const cw = hw * 0.52;
  const hh = h * 0.5;
  const hy = hh * 0.72;
  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a, b, c, e) => {
    pushTri(a, b, c);
    pushTri(a, c, e);
  };

  // 4-point rounded arch cross-section at bottom & top of main pillow span
  const blBot = [-hw, -hy, 0];
  const flBot = [-cw, -hy, d];
  const frBot = [cw, -hy, d];
  const brBot = [hw, -hy, 0];

  const blTop = [-hw, hy, 0];
  const flTop = [-cw, hy, d];
  const frTop = [cw, hy, d];
  const brTop = [hw, hy, 0];

  const tipTop = [0, hh, d * 0.28];
  const tipBot = [0, -hh, d * 0.28];

  // 3-facet softly rounded pillow body (6 tris)
  pushQuad(blBot, flBot, flTop, blTop);
  pushQuad(flBot, frBot, frTop, flTop);
  pushQuad(frBot, brBot, brTop, frTop);
  // Softly tucked top cap (3 tris)
  pushTri(blTop, flTop, tipTop);
  pushTri(flTop, frTop, tipTop);
  pushTri(frTop, brTop, tipTop);
  // Softly tucked bottom cap (3 tris)
  pushTri(blBot, tipBot, flBot);
  pushTri(flBot, tipBot, frBot);
  pushTri(frBot, tipBot, brBot);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/**
 * Swept 5-sided plump rounded wool strand along a 3D path (for the hero unravelling cascade).
 */
function makePlumpStrandTube(points, radius) {
  const n = points.length;
  const sides = 5;
  const rings = [];
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const tang = new THREE.Vector3().subVectors(next, prev).normalize();

    let side = new THREE.Vector3().crossVectors(refUp, tang);
    if (side.lengthSq() < 0.05) {
      side = new THREE.Vector3().crossVectors(refAlt, tang);
    }
    side.normalize();
    const binorm = new THREE.Vector3().crossVectors(tang, side).normalize();

    const r = radius * (1.0 + 0.08 * Math.sin(i * 1.4));
    const ring = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const v = p
        .clone()
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(binorm, Math.sin(a) * r);
      if (v.y < 0) v.y = 0;
      ring.push(v);
    }
    rings.push(ring);
  }

  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < n - 1; i++) {
    const cur = rings[i];
    const nxt = rings[i + 1];
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      pushTri(cur[k], cur[k2], nxt[k2]);
      pushTri(cur[k], nxt[k2], nxt[k]);
    }
  }
  // End cap at start
  const r0 = rings[0];
  for (let k = 1; k < sides - 1; k++) {
    pushTri(r0[0], r0[k + 1], r0[k]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/**
 * Helper to compute tower cosy base half-width at height y (between y=1.45 and y=8.45).
 */
function towerHalfWidthAt(y) {
  const t = Math.max(0, Math.min(1, (y - 1.45) / (8.45 - 1.45)));
  return 1.82 - t * 0.30; // 1.82m at bottom -> 1.52m at top
}

/**
 * Adds a unified, softly cushioned mitered 4-bar knit window bezel (26 tris total per window!)
 * with solid recessed dark interior and zero z-fighting against pillowed stripes.
 */
function addCushionedKnitWindow(parts, { side, lateral, y, w = 0.56, h = 0.72, bezelColor, darkColor }) {
  const hw = towerHalfWidthAt(y);
  const taperTilt = 0.042;

  const groupMat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  let rotY = 0;
  if (side === '+z') {
    pos.set(lateral, y, hw);
    rotY = 0;
  } else if (side === '-z') {
    pos.set(-lateral, y, -hw);
    rotY = Math.PI;
  } else if (side === '+x') {
    pos.set(hw, y, -lateral);
    rotY = Math.PI * 0.5;
  } else {
    pos.set(-hw, y, lateral);
    rotY = -Math.PI * 0.5;
  }
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-taperTilt, rotY, 0, 'YXZ'));
  groupMat.compose(pos, q, new THREE.Vector3(1, 1, 1));

  // Mitered cushioned knit bezel:
  // Outer base tucked into pillowed wall -> proud cushioned rim -> inner recessed lip -> dark interior
  const ow = w * 0.5 + 0.13;
  const oh = h * 0.5 + 0.13;
  const cw = w * 0.5 + 0.06;
  const ch = h * 0.5 + 0.06;
  const iw = w * 0.5 - 0.04;
  const ih = h * 0.5 - 0.04;

  const zBack = -0.02;
  const zCrown = 0.175;
  const zInner = 0.085;

  const outerRing = [
    [-ow, -oh, zBack],
    [ow, -oh, zBack],
    [ow, oh, zBack],
    [-ow, oh, zBack],
  ];
  const crownRing = [
    [-cw, -ch, zCrown],
    [cw, -ch, zCrown],
    [cw, ch, zCrown],
    [-cw, ch, zCrown],
  ];
  const innerRing = [
    [-iw, -ih, zInner],
    [iw, -ih, zInner],
    [iw, ih, zInner],
    [-iw, ih, zInner],
  ];

  const framePos = [];
  const pushQuad = (a, b, c, e) => {
    framePos.push(
      a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
      a[0], a[1], a[2], c[0], c[1], c[2], e[0], e[1], e[2]
    );
  };

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // Softly sloped outer wool cushion (8 tris)
    pushQuad(outerRing[i], outerRing[j], crownRing[j], crownRing[i]);
    // Softly sloped inner recessed knit bevel (8 tris)
    pushQuad(crownRing[i], crownRing[j], innerRing[j], innerRing[i]);
  }

  const frameGeo = new THREE.BufferGeometry();
  frameGeo.setAttribute('position', new THREE.Float32BufferAttribute(framePos, 3));
  frameGeo.applyMatrix4(groupMat);
  parts.push(paintGeometry(frameGeo, bezelColor));

  // Solid recessed dark interior quad cleanly proud of the pillowed wool wall (z = 0.085m)
  const backPos = [];
  const p = innerRing;
  backPos.push(
    p[0][0], p[0][1], p[0][2], p[1][0], p[1][1], p[1][2], p[2][0], p[2][1], p[2][2],
    p[0][0], p[0][1], p[0][2], p[2][0], p[2][1], p[2][2], p[3][0], p[3][1], p[3][2]
  );
  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute('position', new THREE.Float32BufferAttribute(backPos, 3));
  backGeo.applyMatrix4(groupMat);
  parts.push(paintGeometry(backGeo, darkColor));
}

/**
 * Adds a sculpted, plump, intertwined double-strand S-braid Aran knit cable panel
 * running up front (+z) or back (-z). Uses a 4-point rounded wool-rope arch cross-section
 * so both intertwined strands read as juicy braided wool ropes.
 */
function addSculptedCablePanel(parts, sideSign, cableColor) {
  const yStart = 1.62;
  const yEnd = 8.22;
  const steps = 8; // Exact 4 segments per full sine cycle -> hits every braid peak cleanly!
  const strandW = 0.145;
  const strandProud = 0.185;
  const strandInset = 0.015;
  const ampX = 0.175;
  const cycles = 2.0; // 2 full juicy figure-8 Aran cable twists up the tower

  const cableShade = blendHex(cableColor, '#1f1b18', 0.10);

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const phase = sIdx * Math.PI;
    const rings = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = yStart + t * (yEnd - yStart);
      const hw = towerHalfWidthAt(y);
      const angle = t * Math.PI * 2 * cycles + phase;

      const x = Math.sin(angle) * ampX * sideSign;
      // Alternating over/under braid depth so strands weave over each other
      const weaveDepth = Math.cos(angle) * 0.048;
      // Gentle taper at top & bottom ends so cable tucks softly into the cuff & top stripe
      const endTaper = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - t) * 4.5) * Math.PI * 0.5);
      const localProud = (strandProud + weaveDepth) * (0.48 + 0.52 * endTaper);
      const localW = strandW * (0.68 + 0.32 * endTaper);

      const zWall = sideSign * hw;
      const outZ = sideSign;

      // 4-point plump rounded wool-rope arch cross-section (open-backed: 3 quads = 6 tris/seg)
      const p0 = [x - localW, y, zWall - outZ * strandInset];
      const p1 = [x - localW * 0.48, y, zWall + outZ * localProud];
      const p2 = [x + localW * 0.48, y, zWall + outZ * localProud];
      const p3 = [x + localW, y, zWall - outZ * strandInset];
      rings.push([p0, p1, p2, p3]);
    }

    const pos = [];
    const pushTri = (a, b, c) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };

    for (let i = 0; i < steps; i++) {
      const cur = rings[i];
      const nxt = rings[i + 1];
      for (let k = 0; k < 3; k++) {
        if (sideSign > 0) {
          pushTri(cur[k], cur[k + 1], nxt[k + 1]);
          pushTri(cur[k], nxt[k + 1], nxt[k]);
        } else {
          pushTri(cur[k], nxt[k + 1], cur[k + 1]);
          pushTri(cur[k], nxt[k], nxt[k + 1]);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    parts.push(paintGeometry(geo, sIdx === 0 ? cableColor : cableShade));
  }
}

/**
 * Builds a plump rounded open-backed yarn band for the small wound base yarn ball.
 */
function makeMiniBallBand({ center, r, squashY, rotX, rotZ, width = 0.095, proud = 0.036, segments = 6 }) {
  const euler = new THREE.Euler(rotX, 0, rotZ, 'XYZ');
  const u = new THREE.Vector3(1, 0, 0).applyEuler(euler).normalize();
  const v = new THREE.Vector3(0, 1, 0).applyEuler(euler).normalize();
  const rings = [];
  const hw = width * 0.5;

  for (let i = 0; i < segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const dir = new THREE.Vector3().addScaledVector(u, c).addScaledVector(v, s).normalize();
    const surf = new THREE.Vector3(
      center.x + dir.x * r,
      center.y + dir.y * r * squashY,
      center.z + dir.z * r
    );
    const outN = new THREE.Vector3(dir.x, dir.y / squashY, dir.z).normalize();
    const tang = new THREE.Vector3().addScaledVector(u, -s).addScaledVector(v, c).normalize();
    const side = new THREE.Vector3().crossVectors(tang, outN).normalize();

    const p0 = surf.clone().addScaledVector(outN, -0.015).addScaledVector(side, -hw);
    const p1 = surf.clone().addScaledVector(outN, proud);
    const p2 = surf.clone().addScaledVector(outN, -0.015).addScaledVector(side, hw);
    for (const p of [p0, p1, p2]) {
      if (p.y < 0.002) p.y = 0.002;
    }
    rings.push([p0, p1, p2]);
  }

  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let i = 0; i < segments; i++) {
    const cur = rings[i];
    const nxt = rings[(i + 1) % segments];
    for (let k = 0; k < 2; k++) {
      pushTri(cur[k], cur[k + 1], nxt[k + 1]);
      pushTri(cur[k], nxt[k + 1], nxt[k]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const baseCw = COLORWAYS[cwKey];
  const colors = {
    stripeA: opts.stripeA ?? baseCw.stripeA,
    stripeB: opts.stripeB ?? baseCw.stripeB,
    stripeC: opts.stripeC ?? baseCw.stripeC,
    cables: opts.cables ?? baseCw.cables,
    cuff: opts.cuff ?? baseCw.cuff,
    pompom: opts.pompom ?? baseCw.pompom,
    stone: opts.stone ?? baseCw.stone,
    strand: opts.strand ?? baseCw.strand,
  };

  const darkColor = '#211f1d';
  const woodDark = '#574836';
  const woodLight = '#7c6a4e';
  const brassColor = '#c9a24a';
  const stoneShadow = blendHex(colors.stone, '#4a453c', 0.18);
  const cuffShadow = blendHex(colors.cuff, '#1d1614', 0.14);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const staticParts = [];

  // =========================================================================
  // 1. DRESSED STONE WATCHTOWER PLINTH & ARCHED TIMBER DOOR (+z, y = 0..1.05m)
  // =========================================================================
  // Grounded stepped base plinth at y = 0 (hw=1.88, ch=0.48 -> max corner r = 2.34m < 2.4m)
  staticParts.push(
    paintGeometry(
      makeChamferedFrustum({
        y0: 0,
        y1: 0.24,
        hw0: 1.88,
        ch0: 0.48,
        hw1: 1.84,
        ch1: 0.46,
        capBottom: true,
        capTop: true,
      }),
      stoneShadow
    )
  );

  // Bare dressed-stone watchtower lower shaft showing below the y=0.85m ribbed cuff
  staticParts.push(
    paintGeometry(
      makeChamferedFrustum({
        y0: 0.24,
        y1: 1.05,
        hw0: 1.73,
        ch0: 0.43,
        hw1: 1.69,
        ch1: 0.41,
        capBottom: false,
        capTop: false,
      }),
      colors.stone
    )
  );

  // Dressed-stone doorstep (+z)
  const stepGeo = new THREE.BoxGeometry(1.22, 0.16, 0.34);
  stepGeo.translate(0, 0.08, 1.94);
  staticParts.push(paintGeometry(stepGeo, colors.stone));

  // Arched stone door surround & recessed arched timber door (+z)
  const archShape = new THREE.Shape();
  const dw = 0.52;
  const dh = 0.56;
  archShape.moveTo(-dw, 0);
  archShape.lineTo(dw, 0);
  archShape.lineTo(dw, dh);
  archShape.lineTo(dw * 0.62, dh + 0.22);
  archShape.lineTo(-dw * 0.62, dh + 0.22);
  archShape.lineTo(-dw, dh);
  archShape.closePath();

  const doorSurround = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.14,
    bevelEnabled: false,
  });
  doorSurround.translate(0, 0.16, 1.66);
  staticParts.push(paintGeometry(doorSurround, stoneShadow));

  const leafShape = new THREE.Shape();
  const lw = 0.40;
  const lh = 0.48;
  leafShape.moveTo(-lw, 0);
  leafShape.lineTo(lw, 0);
  leafShape.lineTo(lw, lh);
  leafShape.lineTo(lw * 0.58, lh + 0.17);
  leafShape.lineTo(-lw * 0.58, lh + 0.17);
  leafShape.lineTo(-lw, lh);
  leafShape.closePath();

  const doorLeaf = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.08,
    bevelEnabled: false,
  });
  doorLeaf.translate(0, 0.16, 1.74);
  staticParts.push(paintGeometry(doorLeaf, woodDark));

  // Timber strap & brass door handle accent
  const doorStrap = new THREE.BoxGeometry(0.76, 0.06, 0.03);
  doorStrap.translate(0, 0.46, 1.83);
  staticParts.push(paintGeometry(doorStrap, darkColor));

  const doorKnob = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  doorKnob.translate(0.24, 0.46, 1.85);
  staticParts.push(paintGeometry(doorKnob, brassColor));

  // =========================================================================
  // 2. PLUSH RIBBED KNIT HEM CUFF (y = 0.85 .. 1.46m, 12 softly bevelled ribs)
  // =========================================================================
  staticParts.push(
    paintGeometry(
      makePillowedStripe({
        y0: 0.85,
        y1: 1.46,
        hw0: 1.84,
        hwMid: 1.91,
        hw1: 1.83,
        chRatio: 0.25,
        capBottom: true,
        capTop: false,
      }),
      cuffShadow
    )
  );

  // 12 softly rounded vertical wool pillow cuff ridges tucked neatly against the cuff band
  const cuffH = 0.60;
  const cuffY = 1.155;
  const flatOffsets = [-0.62, 0.62];
  const flatFaces = [
    { pos: (o) => [o, cuffY, 1.855], rotY: 0 },
    { pos: (o) => [o, cuffY, -1.855], rotY: Math.PI },
    { pos: (o) => [1.855, cuffY, o], rotY: Math.PI * 0.5 },
    { pos: (o) => [-1.855, cuffY, o], rotY: -Math.PI * 0.5 },
  ];
  for (const f of flatFaces) {
    for (const o of flatOffsets) {
      const rib = makePillowedRib(0.32, cuffH, 0.082);
      rib.rotateY(f.rotY);
      const [rx, ry, rz] = f.pos(o);
      rib.translate(rx, ry, rz);
      staticParts.push(paintGeometry(rib, colors.cuff));
    }
  }
  const cornerDist = 1.615;
  const corners = [
    [cornerDist, cornerDist, Math.PI * 0.25],
    [cornerDist, -cornerDist, Math.PI * 0.75],
    [-cornerDist, -cornerDist, -Math.PI * 0.75],
    [-cornerDist, cornerDist, -Math.PI * 0.25],
  ];
  for (const [cx, cz, ry] of corners) {
    const rib = makePillowedRib(0.32, cuffH, 0.082);
    rib.rotateY(ry);
    rib.translate(cx, cuffY, cz);
    staticParts.push(paintGeometry(rib, colors.cuff));
  }

  // =========================================================================
  // 3. PILLOWED WOOL STRIPE BANDS (y = 1.45 .. 8.45m, 7 squishy knit bands)
  // =========================================================================
  const stripeCycle = [
    colors.stripeA,
    colors.stripeB,
    colors.stripeC,
    colors.stripeA,
    colors.stripeB,
    colors.stripeC,
    colors.stripeA,
  ];

  // Band index 5 (y = 6.45 .. 7.45) is the HERO UNRAVELLING ROW!
  const unravelBandIdx = 5;
  const skipFacesUnravel = new Set([0, 1]);

  for (let i = 0; i < 7; i++) {
    const y0Base = 1.45 + i * 1.0;
    const y1Base = y0Base + 1.0;
    const yMidBase = y0Base + 0.5;
    // Slight vertical overlap eliminates any hairline seams while keeping tucked stitch-row valleys
    const y0 = y0Base - 0.015;
    const y1 = y1Base + 0.015;
    const seamTuck = -0.025;
    const midBulge = 0.068; // Generous squishy outward wool bulge!

    const hw0 = towerHalfWidthAt(y0Base) + seamTuck;
    const hwMid = towerHalfWidthAt(yMidBase) + midBulge;
    const hw1 = towerHalfWidthAt(y1Base) + seamTuck;

    if (i === unravelBandIdx) {
      // Exposed bare stone watchtower core behind the unravelling row
      const coreHw0 = towerHalfWidthAt(y0Base) - 0.14;
      const coreHw1 = towerHalfWidthAt(y1Base) - 0.14;
      staticParts.push(
        paintGeometry(
          makeChamferedFrustum({
            y0: y0Base - 0.04,
            y1: y1Base + 0.04,
            hw0: coreHw0,
            ch0: coreHw0 * 0.24,
            hw1: coreHw1,
            ch1: coreHw1 * 0.24,
            capBottom: false,
            capTop: false,
          }),
          colors.stone
        )
      );

      // Lower 36% of the unravelling row still intact all around, tucked neatly against the stone core
      const ySplit = y0Base + 0.36;
      const hwSplit = towerHalfWidthAt(ySplit) + 0.018;
      staticParts.push(
        paintGeometry(
          makeChamferedFrustum({
            y0,
            y1: ySplit,
            hw0,
            ch0: hw0 * 0.255,
            hw1: hwSplit,
            ch1: hwSplit * 0.255,
            capBottom: false,
            capTop: true,
          }),
          colors.strand
        )
      );

      // Upper 64% intact on the other 6 faces, cleanly undone on faces 0 (+z/+x chamfer) & 1 (+x)
      staticParts.push(
        paintGeometry(
          makeChamferedFrustum({
            y0: ySplit - 0.012,
            y1,
            hw0: hwSplit,
            ch0: hwSplit * 0.255,
            hw1,
            ch1: hw1 * 0.255,
            capBottom: false,
            capTop: false,
            skipFaces: skipFacesUnravel,
          }),
          colors.strand
        )
      );
    } else {
      staticParts.push(
        paintGeometry(
          makePillowedStripe({
            y0,
            y1,
            hw0,
            hwMid,
            hw1,
            chRatio: 0.255,
            capBottom: false,
            capTop: false,
          }),
          stripeCycle[i]
        )
      );
    }
  }

  // =========================================================================
  // 4. FULLER SOFTLY PLEATED WOOL BEANIE ROOF DOME (y = 8.44 .. 9.82m)
  // =========================================================================
  // Smooth convex knitted dome transitioning from chamfered wool shoulder to gathered crown
  staticParts.push(
    paintGeometry(
      makeChamferedFrustum({
        y0: 8.43,
        y1: 9.02,
        hw0: 1.54,
        ch0: 0.40,
        hw1: 1.24,
        ch1: 0.38,
        capBottom: false,
        capTop: true,
      }),
      colors.stripeB
    )
  );

  // Softly domed upper beanie tiers (overlapping cleanly for zero gaps)
  const crownLow = new THREE.CylinderGeometry(0.96, 1.38, 0.44, 8, 1, true);
  crownLow.rotateY(Math.PI / 8);
  crownLow.translate(0, 9.16, 0);
  staticParts.push(paintGeometry(crownLow, colors.stripeC));

  const crownMid = new THREE.CylinderGeometry(0.56, 1.00, 0.34, 8, 1, true);
  crownMid.rotateY(Math.PI / 8);
  crownMid.translate(0, 9.52, 0);
  staticParts.push(paintGeometry(crownMid, colors.cuff));

  const crownTop = new THREE.CylinderGeometry(0.32, 0.58, 0.18, 8, 1, true);
  crownTop.rotateY(Math.PI / 8);
  crownTop.translate(0, 9.74, 0);
  staticParts.push(paintGeometry(crownTop, cuffShadow));

  const crownCap = new THREE.CircleGeometry(0.34, 8);
  crownCap.rotateX(-Math.PI * 0.5);
  crownCap.translate(0, 9.82, 0);
  staticParts.push(paintGeometry(crownCap, cuffShadow));

  // 8 plump, softly rounded radial wool pleats hugging the beanie dome
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pleat = makePillowedRib(0.24, 1.00, 0.095);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.92, a, 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.sin(a) * 0.89, 9.36, Math.cos(a) * 0.89),
      q,
      new THREE.Vector3(1, 1, 1)
    );
    pleat.applyMatrix4(m);
    staticParts.push(paintGeometry(pleat, i % 2 === 0 ? colors.cuff : colors.stripeB));
  }

  // =========================================================================
  // 5. TWO PLUMP SCULPTED S-BRAIDED CABLE PANELS (front +z and back -z)
  // =========================================================================
  addSculptedCablePanel(staticParts, 1, colors.cables);
  addSculptedCablePanel(staticParts, -1, colors.cables);

  // =========================================================================
  // 6. EIGHT CUSHIONED 4-BAR RIBBED KNIT WINDOWS (2 per side, solid dark interiors)
  // =========================================================================
  addCushionedKnitWindow(staticParts, {
    side: '+z',
    lateral: -0.80,
    y: 3.95,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '+z',
    lateral: 0.80,
    y: 5.55,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '-z',
    lateral: -0.80,
    y: 3.95,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '-z',
    lateral: 0.80,
    y: 5.55,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '+x',
    lateral: -0.25,
    y: 3.55,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '+x',
    lateral: 0.22,
    y: 5.45,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '-x',
    lateral: 0.0,
    y: 4.95,
    bezelColor: colors.cuff,
    darkColor,
  });
  addCushionedKnitWindow(staticParts, {
    side: '-x',
    lateral: 0.0,
    y: 6.85,
    bezelColor: colors.cuff,
    darkColor,
  });

  // =========================================================================
  // 7. HERO UNRAVELLING WAVY WOOL STRAND & PLUMP WOUND BASE YARN BALL
  // =========================================================================
  // Thick, lively wavy wool strand cascading from undone row (y=6.82) down +x/+z corner to base ball
  const strandPts = [
    new THREE.Vector3(1.50, 6.82, 1.22),
    new THREE.Vector3(1.76, 6.16, 1.32),
    new THREE.Vector3(1.92, 5.22, 1.02),
    new THREE.Vector3(1.96, 4.20, 1.34),
    new THREE.Vector3(2.02, 3.10, 1.04),
    new THREE.Vector3(2.06, 2.00, 1.28),
    new THREE.Vector3(2.02, 1.02, 1.08),
    new THREE.Vector3(1.88, 0.44, 0.96),
    new THREE.Vector3(1.70, 0.36, 0.88),
  ];
  staticParts.push(paintGeometry(makePlumpStrandTube(strandPts, 0.090), colors.strand));

  // Plump, clear wound ball of yarn resting at the foot of the strand (center r=1.896m + 0.44m = 2.336m <= 2.4m)
  const baseBallR = 0.44;
  const baseBallSquash = 0.86;
  const baseBallPos = new THREE.Vector3(1.68, 0.36, 0.88);
  const baseBall = new THREE.IcosahedronGeometry(baseBallR, 1);
  const bbPos = baseBall.attributes.position;
  for (let i = 0; i < bbPos.count; i++) {
    const x = bbPos.getX(i) + baseBallPos.x;
    let y = bbPos.getY(i) * baseBallSquash + baseBallPos.y;
    const z = bbPos.getZ(i) + baseBallPos.z;
    if (y < 0) y = 0;
    bbPos.setXYZ(i, x, y, z);
  }
  bbPos.needsUpdate = true;
  staticParts.push(paintGeometry(baseBall, colors.strand));

  // Two plump rounded overlapping wrap bands on the base yarn ball
  const strandShade = blendHex(colors.strand, colors.cuff, 0.48);
  for (const [rxA, rzA, col] of [
    [0.52, 0.38, strandShade],
    [-0.68, 1.12, colors.cuff],
  ]) {
    staticParts.push(
      paintGeometry(
        makeMiniBallBand({
          center: baseBallPos,
          r: baseBallR,
          squashY: baseBallSquash,
          rotX: rxA,
          rotZ: rzA,
          width: 0.11,
          proud: 0.030,
          segments: 6,
        }),
        col
      )
    );
  }

  // =========================================================================
  // 8. CRISP WOODEN KNITTER'S LADDER LEANING ON -x SIDE (y = 0 .. 3.7m)
  // =========================================================================
  const ladderLen = 3.74;
  const ladderTiltZ = -0.135;
  const ladderMat = new THREE.Matrix4().compose(
    new THREE.Vector3(-2.02, 1.85, 0.0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, ladderTiltZ)),
    new THREE.Vector3(1, 1, 1)
  );

  for (const zOff of [-0.30, 0.30]) {
    const rail = new THREE.BoxGeometry(0.085, ladderLen, 0.085);
    rail.translate(0, 0, zOff);
    rail.applyMatrix4(ladderMat);
    const rp = rail.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      if (rp.getY(i) < 0) rp.setY(i, 0);
    }
    rp.needsUpdate = true;
    staticParts.push(paintGeometry(rail, woodLight));
  }

  for (let r = 0; r < 6; r++) {
    const ry = -1.36 + r * 0.54;
    const rung = new THREE.CylinderGeometry(0.034, 0.034, 0.58, 4, 1, true);
    rung.rotateX(Math.PI * 0.5);
    rung.translate(0, ry, 0);
    rung.applyMatrix4(ladderMat);
    staticParts.push(paintGeometry(rung, woodDark));
  }

  // =========================================================================
  // 9. MERGE STATIC BODY & BUILD RIGGED FLUFFY POMPOM GROUP
  // =========================================================================
  const staticMerged = mergeGeometries(staticParts, false);
  staticMerged.computeBoundingBox();

  const minY = staticMerged.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    staticMerged.translate(0, -minY, 0);
  }
  staticMerged.computeBoundingBox();
  staticMerged.computeBoundingSphere();

  const root = new THREE.Group();
  root.name = 'great-cosy';

  const bodyMesh = new THREE.Mesh(staticMerged, material);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // Pompom hinge group: pivot at base of pompom where it meets the gathered crown (y = 9.80)
  const pompomPivotY = 9.80 - minY;
  const pompomGroup = new THREE.Group();
  pompomGroup.name = 'pompom';
  pompomGroup.position.set(0, pompomPivotY, 0);

  const pompomParts = [];
  const neck = new THREE.CylinderGeometry(0.24, 0.28, 0.16, 6, 1, true);
  neck.translate(0, 0.08, 0);
  pompomParts.push(paintGeometry(neck, cuffShadow));

  // Big fluffy subdiv-1 icosphere pompom with subtle organic wool-tuft fullness
  const pomSphere = new THREE.IcosahedronGeometry(0.65, 1);
  const pp = pomSphere.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i);
    const y = pp.getY(i);
    const z = pp.getZ(i);
    const fluff = 1.0 + 0.055 * Math.sin(x * 7.1 + y * 5.3) * Math.cos(z * 6.7);
    pp.setXYZ(i, x * fluff, y * fluff + 0.68, z * fluff);
  }
  pp.needsUpdate = true;
  pompomParts.push(paintGeometry(pomSphere, colors.pompom));

  const pomMerged = mergeGeometries(pompomParts, false);
  pomMerged.computeBoundingBox();
  pomMerged.computeBoundingSphere();

  const pomMesh = new THREE.Mesh(pomMerged, material);
  pomMesh.castShadow = true;
  pomMesh.receiveShadow = true;
  pompomGroup.add(pomMesh);

  root.add(pompomGroup);

  return root;
}

export default createAsset;
