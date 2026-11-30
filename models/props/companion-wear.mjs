import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  bell: { axis: 'x', range: [-25, 25] },
  tag: { axis: 'x', range: [-20, 20] },
  pouch: { axis: 'z', range: [-15, 15] },
};

const COLORWAYS = {
  red: { main: '#b63735', detail: '#f9f5ec' },
  navy: { main: '#2a3f8f', detail: '#f9f5ec' },
  gingham: { main: '#b63735', detail: '#f9f5ec' },
  pond: { main: '#5f8a4a', detail: '#f9f5ec' },
};

export const params = {
  kind: {
    type: 'choice',
    default: 'bandana',
    options: [
      'bandana',
      'bow',
      'bell-collar',
      'little-hat',
      'straw-boater',
      'scarf',
      'daisy-chain',
      'bow-tie',
      'luggage-tag',
      'satchel',
      'bobble-hat',
      'sports-cap',
      'goggles',
      'party-hat',
    ],
  },
  radius: {
    type: 'number',
    default: 0.07,
    min: 0.03,
    max: 0.14,
  },
  colorway: {
    type: 'choice',
    default: 'red',
    options: ['red', 'navy', 'gingham', 'pond'],
  },
  main: { type: 'color', default: '#b63735' },
  detail: { type: 'color', default: '#f9f5ec' },
};

const NECK_TILT = (15 * Math.PI) / 180;
const BRASS = '#e1af0f';
const BRASS_TRIM = '#c9a24a';
const DARK = '#211f1d';
const STEM_GREEN = '#5f8a4a';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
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

function pushPart(parts, geo, hexColor) {
  parts.push(paintGeometry(geo, hexColor));
  geo.dispose();
}

function pushTri(positions, colors, p0, p1, p2, color) {
  positions.push(
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
  );
  for (let i = 0; i < 3; i++) {
    colors.push(color.r, color.g, color.b);
  }
}

function pushQuad(positions, colors, p0, p1, p2, p3, color) {
  pushTri(positions, colors, p0, p1, p2, color);
  pushTri(positions, colors, p0, p2, p3, color);
}

function makeRawGeo(positions, colors) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Plush rounded-cushion ring around the Y axis (4-point rounded cross-section).
 * Optional frontFoldBoost gently thickens/rounds the +z front collar fold.
 */
function makePlushRing(innerR, thickness, height, segs, mainHex, detailHex, gingham, frontFoldBoost = 0) {
  const positions = [];
  const colors = [];
  const cA = new THREE.Color(mainHex);
  const cB = new THREE.Color(detailHex);

  const rings = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const frontFactor = Math.max(0, c);
    const t = thickness * (1 + frontFoldBoost * frontFactor);
    const h = height * (1 + frontFoldBoost * 0.45 * frontFactor);
    const midR = innerR + t * 0.52;
    const outR = innerR + t;

    // 4-point plush cross-section: outer, top, inner, bottom (CCW looking along +tangent)
    rings.push([
      [s * outR, 0, c * outR],
      [s * midR, h * 0.5, c * midR],
      [s * innerR, 0, c * innerR],
      [s * midR, -h * 0.5, c * midR],
    ]);
  }

  for (let i = 0; i < segs; i++) {
    const r0 = rings[i];
    const r1 = rings[(i + 1) % segs];
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      const col = gingham && ((i + k) % 2 === 1) ? cB : cA;
      pushQuad(positions, colors, r0[k], r1[k], r1[kn], r0[kn], col);
    }
  }
  return makeRawGeo(positions, colors);
}

/**
 * Lathe solid around Y axis. Profile points are [radius, y, optionalHexOverride].
 */
function makeLathePart(profile, segs, mainHex, detailHex, gingham, bandChecker = false) {
  const positions = [];
  const colors = [];
  const cA = new THREE.Color(mainHex);
  const cB = new THREE.Color(detailHex);

  for (let j = 0; j < profile.length - 1; j++) {
    const [r0, y0, bandHex] = profile[j];
    const [r1, y1] = profile[j + 1];
    const overrideCol = bandHex ? new THREE.Color(bandHex) : null;

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const s0 = Math.sin(a0), c0 = Math.cos(a0);
      const s1 = Math.sin(a1), c1 = Math.cos(a1);

      const col = overrideCol || (gingham && ((bandChecker ? i + j : i) % 2 === 1) ? cB : cA);

      if (r0 < 1e-5 && r1 > 1e-5) {
        pushTri(positions, colors, [0, y0, 0], [s1 * r1, y1, c1 * r1], [s0 * r1, y1, c0 * r1], col);
      } else if (r1 < 1e-5 && r0 > 1e-5) {
        pushTri(positions, colors, [s0 * r0, y0, c0 * r0], [s1 * r0, y0, c1 * r0], [0, y1, 0], col);
      } else if (r0 > 1e-5 && r1 > 1e-5) {
        pushQuad(
          positions,
          colors,
          [s0 * r0, y0, c0 * r0],
          [s1 * r0, y0, c1 * r0],
          [s1 * r1, y1, c1 * r1],
          [s0 * r1, y1, c0 * r1],
          col,
        );
      }
    }
  }
  return makeRawGeo(positions, colors);
}

/**
 * Builds a closed lofted tube/cushion from an array of rings (each ring = N points).
 * Optionally caps start and/or end to their ring centroids.
 */
function makeLoftedMesh(rings, capStart, capEnd, colorFn) {
  const positions = [];
  const colors = [];
  const n = rings[0].length;

  for (let j = 0; j < rings.length - 1; j++) {
    const r0 = rings[j];
    const r1 = rings[j + 1];
    for (let i = 0; i < n; i++) {
      const inext = (i + 1) % n;
      const col = colorFn(j, i);
      pushQuad(positions, colors, r0[i], r0[inext], r1[inext], r1[i], col);
    }
  }

  if (capStart) {
    const r0 = rings[0];
    const cx = r0.reduce((s, p) => s + p[0], 0) / n;
    const cy = r0.reduce((s, p) => s + p[1], 0) / n;
    const cz = r0.reduce((s, p) => s + p[2], 0) / n;
    const center = [cx, cy, cz];
    for (let i = 0; i < n; i++) {
      const inext = (i + 1) % n;
      pushTri(positions, colors, center, r0[inext], r0[i], colorFn(0, i));
    }
  }

  if (capEnd) {
    const rLast = rings[rings.length - 1];
    const cx = rLast.reduce((s, p) => s + p[0], 0) / n;
    const cy = rLast.reduce((s, p) => s + p[1], 0) / n;
    const cz = rLast.reduce((s, p) => s + p[2], 0) / n;
    const center = [cx, cy, cz];
    for (let i = 0; i < n; i++) {
      const inext = (i + 1) % n;
      pushTri(positions, colors, center, rLast[i], rLast[inext], colorFn(rings.length - 1, i));
    }
  }

  return makeRawGeo(positions, colors);
}

function buildBandana(root, material, r, mainColor, detailColor, gingham) {
  const parts = [];
  const t = Math.max(0.011, r * 0.18);
  const h = Math.max(0.020, r * 0.32);
  const outerR = r + t;

  // 1. Smooth 12-sided plush rolled neck ring with gently bunched front collar fold (96 tris)
  parts.push(makePlushRing(r, t, h, 12, mainColor, detailColor, gingham, 0.35));

  // 2. Softly draped, gently curved front triangular bib hugging the neck & chest (52 tris)
  const cMain = new THREE.Color(mainColor);
  const cDetail = new THREE.Color(detailColor);
  const bibPos = [];
  const bibCol = [];
  const thick = Math.max(0.006, r * 0.095);

  const arcPt = (deg, rad, y) => {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a) * rad, y, Math.cos(a) * rad];
  };

  // 3-row curved cloth grid tapering smoothly to a soft blunted tip
  const row0F = [
    arcPt(-46, outerR + t * 0.02, h * 0.02),
    arcPt(-16, outerR + t * 0.34, h * 0.06),
    arcPt(16, outerR + t * 0.34, h * 0.06),
    arcPt(46, outerR + t * 0.02, h * 0.02),
  ];
  const row1F = [
    arcPt(-30, outerR + r * 0.17, -r * 0.56),
    arcPt(-10, outerR + r * 0.22, -r * 0.60),
    arcPt(10, outerR + r * 0.22, -r * 0.60),
    arcPt(30, outerR + r * 0.17, -r * 0.56),
  ];
  const row2F = [
    arcPt(-8, outerR + r * 0.12, -r * 1.16),
    arcPt(8, outerR + r * 0.12, -r * 1.16),
  ];

  const offsetBack = (pt, d) => [pt[0] * 0.94, pt[1] + d * 0.12, pt[2] - d];
  const row0B = row0F.map((p) => offsetBack(p, thick));
  const row1B = row1F.map((p) => offsetBack(p, thick));
  const row2B = row2F.map((p) => offsetBack(p, thick));

  // Front & back upper draped panels (3 quads each)
  for (let i = 0; i < 3; i++) {
    const col = gingham && i % 2 === 1 ? cDetail : cMain;
    pushQuad(bibPos, bibCol, row1F[i], row1F[i + 1], row0F[i + 1], row0F[i], col);
    pushQuad(bibPos, bibCol, row0B[i], row0B[i + 1], row1B[i + 1], row1B[i], col);
  }
  // Front & back lower panels tapering to soft rounded point
  const colLL = gingham ? cDetail : cMain;
  const colLC = cMain;
  const colLR = gingham ? cDetail : cMain;
  pushTri(bibPos, bibCol, row1F[0], row2F[0], row1F[1], colLL);
  pushQuad(bibPos, bibCol, row2F[0], row2F[1], row1F[2], row1F[1], colLC);
  pushTri(bibPos, bibCol, row1F[2], row2F[1], row1F[3], colLR);

  pushTri(bibPos, bibCol, row1B[0], row1B[1], row2B[0], colLL);
  pushQuad(bibPos, bibCol, row1B[1], row1B[2], row2B[1], row2B[0], colLC);
  pushTri(bibPos, bibCol, row1B[2], row1B[3], row2B[1], colLR);

  // Contrasting hem edge rim along the perimeter of the bib (flush, zero protruding rods)
  pushQuad(bibPos, bibCol, row0F[0], row0B[0], row1B[0], row1F[0], cDetail);
  pushQuad(bibPos, bibCol, row1F[0], row1B[0], row2B[0], row2F[0], cDetail);
  pushQuad(bibPos, bibCol, row2F[0], row2B[0], row2B[1], row2F[1], cDetail);
  pushQuad(bibPos, bibCol, row2F[1], row2B[1], row1B[3], row1F[3], cDetail);
  pushQuad(bibPos, bibCol, row1F[3], row1B[3], row0B[3], row0F[3], cDetail);

  // Subtle folded top collar hem band across the front bib top
  for (let i = 0; i < 3; i++) {
    pushQuad(bibPos, bibCol, row0F[i], row0F[i + 1], row0B[i + 1], row0B[i], cDetail);
  }

  parts.push(makeRawGeo(bibPos, bibCol));

  // 3. Plump rounded rear knot at -z (6-sided pillow lathe = 24 tris)
  const kr = Math.max(0.011, r * 0.17);
  const knotProfile = [
    [0, -kr * 0.78],
    [kr * 0.85, -kr * 0.52],
    [kr * 1.05, 0],
    [kr * 0.85, kr * 0.52],
    [0, kr * 0.78],
  ];
  const knotGeo = makeLathePart(knotProfile, 6, detailColor, detailColor, false);
  knotGeo.translate(0, 0, -(outerR + kr * 0.45));
  parts.push(knotGeo);

  // 4. Two soft curved rear tails emerging from the knot (2 x 28 = 56 tris)
  for (const dir of [-1, 1]) {
    const tailCol = new THREE.Color(gingham && dir === 1 ? detailColor : mainColor);
    const makeRing = (cx, cy, cz, wx, hy, dz) => [
      [cx - wx, cy, cz + dz],
      [cx, cy + hy, cz],
      [cx + wx, cy, cz - dz],
      [cx, cy - hy, cz],
    ];
    const z0 = -(outerR + kr * 0.55);
    const rings = [
      makeRing(dir * kr * 0.35, -kr * 0.05, z0, kr * 0.25, kr * 0.32, kr * 0.22),
      makeRing(dir * kr * 1.25, -kr * 0.38, z0 - kr * 0.55, kr * 0.42, kr * 0.48, kr * 0.26),
      makeRing(dir * kr * 1.95, -kr * 0.85, z0 - kr * 0.85, kr * 0.30, kr * 0.36, kr * 0.18),
    ];
    parts.push(makeLoftedMesh(rings, false, true, () => tailCol));
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.rotateX(NECK_TILT);

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'bandana';
  root.add(mesh);
}

function buildBow(root, material, mainColor, detailColor, gingham) {
  const parts = [];
  const cMain = new THREE.Color(mainColor);
  const cDetail = new THREE.Color(detailColor);

  // 1. Two plump, softly rounded, pinched oval ribbon loops (2 x 56 = 112 tris)
  // Spans x in [-0.040, +0.040] (0.08 m across)
  const segs = 8;
  for (const dir of [-1, 1]) {
    const baseCol = gingham && dir === 1 ? cDetail : cMain;
    const altCol = gingham && dir === 1 ? cMain : cDetail;

    const stations = [
      { x: 0.004, cy: 0.022, ry: 0.006, rz: 0.006, dimple: 0.0 },
      { x: 0.015, cy: 0.024, ry: 0.013, rz: 0.010, dimple: 0.18 },
      { x: 0.029, cy: 0.025, ry: 0.016, rz: 0.012, dimple: 0.14 },
      { x: 0.039, cy: 0.024, ry: 0.010, rz: 0.007, dimple: 0.0 },
    ];

    const rings = stations.map((st) => {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        // When stepping +x (dir = 1), ring goes CCW around +x; when stepping -x (dir = -1), reverse angle
        const a = (dir === 1 ? -1 : 1) * (i / segs) * Math.PI * 2;
        const ca = Math.cos(a); // +z front, -z back
        const sa = Math.sin(a); // +y top, -y bottom
        // Soft pinch dimple on front/back center of each loop
        const pinch = 1 - st.dimple * Math.pow(Math.abs(ca), 3);
        const y = st.cy + sa * st.ry;
        const z = ca * st.rz * pinch;
        ring.push([dir * st.x, y, z]);
      }
      return ring;
    });

    parts.push(
      makeLoftedMesh(rings, false, true, (j, i) => {
        if (gingham && (j + i) % 2 === 1) return altCol;
        return baseCol;
      }),
    );
  }

  // 2. Softly rounded pillow center knot wrap (8-sided barrelled lathe = 48 tris)
  const knotProfile = [
    [0, 0.010],
    [0.0078, 0.012],
    [0.0095, 0.018],
    [0.0098, 0.026],
    [0.0080, 0.033],
    [0, 0.035],
  ];
  const knotGeo = makeLathePart(knotProfile, 8, detailColor, detailColor, false);
  knotGeo.scale(0.95, 1.0, 1.25);
  parts.push(knotGeo);

  // 3. Two gently curving V-notched ribbon tails reaching down to y = 0 (2 x 28 = 56 tris)
  for (const dir of [-1, 1]) {
    const tailCol = gingham && dir === -1 ? cDetail : cMain;
    const tPos = [];
    const tCol = [];
    const th = 0.0045;

    // 3 columns (left, mid, right) x 3 rows (top tucked under knot, mid curve, notched tip)
    const rowTop = [
      [dir * 0.002, 0.016, 0.002],
      [dir * 0.006, 0.016, 0.0025],
      [dir * 0.010, 0.016, 0.002],
    ];
    const rowMid = [
      [dir * 0.007, 0.008, 0.0045],
      [dir * 0.013, 0.008, 0.0052],
      [dir * 0.019, 0.008, 0.0045],
    ];
    const rowBot = [
      [dir * 0.012, 0.000, 0.0055],
      [dir * 0.019, 0.0038, 0.0060], // V-notch indentation!
      [dir * 0.026, 0.000, 0.0050],
    ];

    const backOf = (p) => [p[0], p[1], p[2] - th];
    const r0F = dir === 1 ? rowTop : [...rowTop].reverse();
    const r1F = dir === 1 ? rowMid : [...rowMid].reverse();
    const r2F = dir === 1 ? rowBot : [...rowBot].reverse();
    const r0B = r0F.map(backOf);
    const r1B = r1F.map(backOf);
    const r2B = r2F.map(backOf);

    for (let c = 0; c < 2; c++) {
      pushQuad(tPos, tCol, r1F[c], r1F[c + 1], r0F[c + 1], r0F[c], tailCol);
      pushQuad(tPos, tCol, r2F[c], r2F[c + 1], r1F[c + 1], r1F[c], tailCol);
      pushQuad(tPos, tCol, r0B[c], r0B[c + 1], r1B[c + 1], r1B[c], tailCol);
      pushQuad(tPos, tCol, r1B[c], r1B[c + 1], r2B[c + 1], r2B[c], tailCol);
    }
    // Side & notched bottom edges
    pushQuad(tPos, tCol, r0F[0], r0B[0], r1B[0], r1F[0], tailCol);
    pushQuad(tPos, tCol, r1F[0], r1B[0], r2B[0], r2F[0], tailCol);
    pushQuad(tPos, tCol, r2F[0], r2B[0], r2B[1], r2F[1], tailCol);
    pushQuad(tPos, tCol, r2F[1], r2B[1], r2B[2], r2F[2], tailCol);
    pushQuad(tPos, tCol, r2F[2], r2B[2], r1B[2], r1F[2], tailCol);
    pushQuad(tPos, tCol, r1F[2], r1B[2], r0B[2], r0F[2], tailCol);

    parts.push(makeRawGeo(tPos, tCol));
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  merged.computeBoundingBox();
  if (merged.boundingBox && Math.abs(merged.boundingBox.min.y) > 1e-6) {
    merged.translate(0, -merged.boundingBox.min.y, 0);
  }

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'bow';
  root.add(mesh);
}

function buildBellCollar(root, material, r, mainColor, detailColor, gingham) {
  const parts = [];
  const t = Math.max(0.010, r * 0.16);
  const h = Math.max(0.019, r * 0.29);
  const outerR = r + t;

  // 1. Smoothly rounded 12-sided plush collar strap (96 tris)
  parts.push(makePlushRing(r, t, h, 12, mainColor, detailColor, gingham, 0));

  // 2. Tiny brass buckle & keeper stud accent at back (-z) (24 tris)
  const bkW = Math.max(0.014, r * 0.22);
  const bkH = h * 1.18;
  const bkD = Math.max(0.006, t * 0.62);
  const buckle = new THREE.BoxGeometry(bkW, bkH, bkD);
  buckle.translate(0, 0, -(outerR + bkD * 0.28));
  pushPart(parts, buckle, BRASS);

  // Small brass keeper stud beside the buckle (12 tris open-ended)
  const stud = new THREE.CylinderGeometry(bkD * 0.55, bkD * 0.65, bkD * 0.6, 6, 1, true);
  stud.rotateX(Math.PI / 2);
  stud.translate(bkW * 0.85, 0, -(outerR + bkD * 0.15));
  pushPart(parts, stud, BRASS_TRIM);

  // 3. Rounded brass hanging loop at front bottom (+z) (12 tris open-ended)
  const loopR = Math.max(0.005, r * 0.085);
  const hangLoop = new THREE.CylinderGeometry(loopR, loopR, Math.max(0.006, h * 0.35), 6, 1, true);
  hangLoop.rotateZ(Math.PI / 2);
  hangLoop.translate(0, -h * 0.44, outerR + loopR * 0.45);
  pushPart(parts, hangLoop, BRASS_TRIM);

  const mergedCollar = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  mergedCollar.rotateX(NECK_TILT);

  const collarMesh = new THREE.Mesh(mergedCollar, material);
  collarMesh.name = 'collar';
  root.add(collarMesh);

  // Pivot for bell at front-bottom hanging loop (in tilted world coordinates)
  const localY = -h * 0.55;
  const localZ = outerR + loopR * 0.85;
  const pivotY = localY * Math.cos(NECK_TILT) - localZ * Math.sin(NECK_TILT);
  const pivotZ = localY * Math.sin(NECK_TILT) + localZ * Math.cos(NECK_TILT);

  const bellGroup = new THREE.Group();
  bellGroup.name = 'bell';
  bellGroup.position.set(0, pivotY, pivotZ);

  const bellParts = [];
  const bellR = Math.max(0.013, r * 0.21);
  const stemH = Math.max(0.0045, bellR * 0.34);

  // Hanging bail ring (12 tris open-ended cylinder or 6-sided stem)
  const bail = new THREE.CylinderGeometry(bellR * 0.22, bellR * 0.24, stemH, 6, 1, true);
  bail.translate(0, -stemH * 0.5, 0);
  pushPart(bellParts, bail, BRASS_TRIM);

  // Rounder 10-sided spherical brass jingle bell with integrated equatorial ridge (80 tris)
  const cy = -(stemH + bellR);
  const bellProfile = [
    [0, cy - bellR, BRASS],
    [bellR * 0.68, cy - bellR * 0.74, BRASS],
    [bellR * 1.00, cy - bellR * 0.14, BRASS_TRIM],
    [bellR * 1.08, cy + bellR * 0.12, BRASS],
    [bellR * 0.72, cy + bellR * 0.72, BRASS],
    [0, cy + bellR, BRASS],
  ];
  bellParts.push(makeLathePart(bellProfile, 10, BRASS, BRASS, false));

  // Crisp dark bottom jingle slot (12 tris)
  const slit = new THREE.BoxGeometry(bellR * 0.96, bellR * 0.20, bellR * 0.24);
  slit.translate(0, cy - bellR * 0.84, 0);
  pushPart(bellParts, slit, DARK);

  const mergedBell = mergeGeometries(bellParts, false);
  for (const p of bellParts) p.dispose();

  const bellMesh = new THREE.Mesh(mergedBell, material);
  bellMesh.name = 'bell-body';
  bellGroup.add(bellMesh);
  root.add(bellGroup);
}

function buildLittleHat(root, material, mainColor, detailColor, gingham) {
  const parts = [];
  // Small round-crowned hat, 0.08 m across brim, origin at brim base center (0, 0, 0)

  // 1. Gently curved, softly rolled 10-sided brim (90 tris)
  const brimProfile = [
    [0, 0],
    [0.032, 0],
    [0.0395, 0.0045],
    [0.0410, 0.0090],
    [0.0365, 0.0110],
    [0.0250, 0.0080],
  ];
  parts.push(makeLathePart(brimProfile, 10, mainColor, detailColor, gingham, false));

  // 2. Neat contrasting hatband hugging the crown base (20 tris, no hidden caps)
  const bandProfile = [
    [0.0262, 0.0075, detailColor],
    [0.0258, 0.0175, detailColor],
  ];
  parts.push(makeLathePart(bandProfile, 10, detailColor, detailColor, false));

  // 3. Softly domed 10-sided crown (70 tris)
  const crownProfile = [
    [0.0254, 0.0168],
    [0.0242, 0.0295],
    [0.0195, 0.0400],
    [0.0112, 0.0468],
    [0, 0.0495],
  ];
  parts.push(makeLathePart(crownProfile, 10, mainColor, detailColor, gingham, true));

  // 4. Charming tiny side feather + tucked band knot on +x side (36 tris)
  const knot = new THREE.BoxGeometry(0.005, 0.0085, 0.0085);
  knot.translate(0.0265, 0.0125, 0.002);
  pushPart(parts, knot, gingham ? mainColor : detailColor);

  // Cute curved feather plume rising jauntily from the hatband knot
  const fCol = new THREE.Color(gingham ? mainColor : detailColor);
  const fRings = [
    [
      [0.0255, 0.014, 0.000],
      [0.0275, 0.014, 0.002],
      [0.0255, 0.014, 0.004],
      [0.0240, 0.014, 0.002],
    ],
    [
      [0.0310, 0.026, -0.004],
      [0.0345, 0.026, 0.000],
      [0.0310, 0.026, 0.004],
      [0.0285, 0.026, 0.000],
    ],
    [
      [0.0335, 0.038, -0.009],
      [0.0360, 0.038, -0.006],
      [0.0335, 0.038, -0.003],
      [0.0318, 0.038, -0.006],
    ],
  ];
  parts.push(makeLoftedMesh(fRings, false, true, () => fCol));

  // 5. Tiny domed crown button topper (12 tris)
  const btnProfile = [
    [0.0052, 0.0488, detailColor],
    [0.0045, 0.0512, detailColor],
    [0, 0.0522, detailColor],
  ];
  parts.push(makeLathePart(btnProfile, 6, detailColor, detailColor, false));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'little-hat';
  root.add(mesh);
}

function buildStrawBoater(root, material, mainColor, detailColor) {
  const parts = [];
  // A straw boater the same 0.08 m across the brim as the little hat, origin at the brim base centre (0, 0, 0): a flat,
  // stiff brim, a straight flat-topped crown and a ribbon band knotted on the +x side. The straw is a two-tone weave.
  const weave = new THREE.Color(mainColor).multiplyScalar(0.86).getHexString();
  const straw = `#${weave}`;

  // 1. Flat stiff brim with a rolled edge (14 sides)
  const brimProfile = [
    [0, 0],
    [0.0400, 0],
    [0.0414, 0.0017],
    [0.0400, 0.0034],
    [0.0212, 0.0034],
  ];
  parts.push(makeLathePart(brimProfile, 14, mainColor, straw, true, true));

  // 2. Straight crown with a flat top
  const crownProfile = [
    [0.0212, 0.0034],
    [0.0209, 0.0215],
    [0.0198, 0.0236],
    [0, 0.0240],
  ];
  parts.push(makeLathePart(crownProfile, 14, mainColor, straw, true, true));

  // 3. Ribbon band, just proud of the crown
  const bandProfile = [
    [0.0218, 0.0042, detailColor],
    [0.0216, 0.0118, detailColor],
  ];
  parts.push(makeLathePart(bandProfile, 14, detailColor, detailColor, false));

  // 4. The ribbon's knot and two short tails on the +x side
  const knot = new THREE.BoxGeometry(0.0045, 0.0085, 0.0075);
  knot.translate(0.0228, 0.0080, 0);
  pushPart(parts, knot, detailColor);
  for (const side of [-1, 1]) {
    const tail = new THREE.BoxGeometry(0.0022, 0.0080, 0.0042);
    tail.rotateX(side * 0.35);
    tail.translate(0.0236, 0.0046, side * 0.0030);
    pushPart(parts, tail, detailColor);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'straw-boater';
  root.add(mesh);
}

function buildScarf(root, material, r, mainColor, detailColor) {
  const parts = [];
  // A knitted scarf, wound once round the neck (inner radius r, like the bandana), knotted at the front just off to the
  // +x side, its two ends hanging down the chest, striped in the two colours and fringed. Origin at the joint, front +z.
  const t = Math.max(0.014, r * 0.3);
  const h = Math.max(0.026, r * 0.48);
  const outerR = r + t;

  // 1. The chunky wrap, striped round (12 sides)
  parts.push(makePlushRing(r, t, h, 12, mainColor, detailColor, true, 0.2));

  // 2. The knot: a plump pillow at the front, a little to +x
  const kr = Math.max(0.012, r * 0.26);
  const knotProfile = [
    [0, -kr * 0.8],
    [kr * 0.9, -kr * 0.5],
    [kr * 1.05, 0],
    [kr * 0.9, kr * 0.5],
    [0, kr * 0.8],
  ];
  const knot = makeLathePart(knotProfile, 8, mainColor, mainColor, false);
  knot.rotateX(Math.PI / 2);
  const kx = r * 0.32;
  const kz = outerR + kr * 0.35;
  knot.translate(kx, -h * 0.1, kz);
  parts.push(knot);

  // 3. The two ends: knitted bands in alternating colours, the longer one in front, each ending in a fringe
  const w = Math.max(0.016, r * 0.5);
  const d = Math.max(0.006, r * 0.13);
  const ends = [
    { x: kx - w * 0.28, z: kz + d * 0.9, bands: 5, lean: 0.10, twist: -0.12 },
    { x: kx + w * 0.38, z: kz - d * 0.2, bands: 4, lean: -0.06, twist: 0.16 },
  ];
  const band = r * 0.26;
  for (const end of ends) {
    let y = -h * 0.1 - kr * 0.6;
    for (let i = 0; i < end.bands; i++) {
      const piece = new THREE.BoxGeometry(w, band, d);
      const sway = end.lean * i * band;
      piece.rotateZ(end.lean * 0.5);
      piece.rotateY(end.twist);
      piece.translate(end.x + sway, y - band / 2, end.z + i * band * 0.12);
      pushPart(parts, piece, i % 2 === 0 ? mainColor : detailColor);
      y -= band * 0.98;
    }
    // Fringe: five short tassels along the bottom edge
    for (let f = 0; f < 5; f++) {
      const tassel = new THREE.BoxGeometry(w * 0.09, band * 0.7, d * 0.7);
      const fx = end.x + end.lean * end.bands * band + (f - 2) * w * 0.2;
      tassel.translate(fx, y - band * 0.35, end.z + end.bands * band * 0.12);
      pushPart(parts, tassel, detailColor);
    }
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.rotateX(NECK_TILT);

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'scarf';
  root.add(mesh);
}

// ============================================================================
// Batch 2 Companion Wear (8 new kinds — neck kinds level in x/z, head <= 0.08m)
// ============================================================================

/**
 * 3-point cross-section thin stem ring around the Y axis (6 * segs tris).
 */
function makeTriRing(innerR, thickness, height, segs, hexColor) {
  const positions = [];
  const colors = [];
  const col = new THREE.Color(hexColor);
  const outR = innerR + thickness;
  const midR = innerR + thickness * 0.55;

  const rings = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    rings.push([
      [s * outR, height * 0.35, c * outR],
      [s * innerR, 0, c * innerR],
      [s * midR, -height * 0.5, c * midR],
    ]);
  }

  for (let i = 0; i < segs; i++) {
    const r0 = rings[i];
    const r1 = rings[(i + 1) % segs];
    for (let k = 0; k < 3; k++) {
      const kn = (k + 1) % 3;
      pushQuad(positions, colors, r0[k], r1[k], r1[kn], r0[kn], col);
    }
  }
  return makeRawGeo(positions, colors);
}

/**
 * 1. daisy-chain (Neck): 7 dainty, cute, sculptural 3D wildflower daisies spaced gracefully
 *    along a delicate thin #5f8a4a green stem band, with tiny 3D green leaf accents anchored
 *    directly onto the stem chord midpoints between blooms.
 */
function buildDaisyChain(root, material, r, mainColor, detailColor, gingham) {
  const parts = [];
  const count = 7;
  const stemT = Math.max(0.0032, r * 0.052);
  const stemH = Math.max(0.0038, r * 0.062);
  const outerR = r + stemT;

  // 1. Delicate thin green stem band (7 segs x 3-point section = 42 tris)
  parts.push(makeTriRing(r, stemT, stemH, count, STEM_GREEN));

  // 2. 7 dainty, cute sculptural 6-petal 3D wildflower daisies (7 x 30 = 210 tris)
  const flowerR = clamp(r * 0.27, 0.010, 0.036);
  const budR = flowerR * 0.35;
  const budBaseZ = flowerR * 0.12;
  const budTopZ = flowerR * 0.46;
  const calyxZ = -flowerR * 0.20;

  for (let d = 0; d < count; d++) {
    const swap = gingham && d % 2 === 1;
    const cCenter = new THREE.Color(swap ? detailColor : mainColor);
    const cPetal = new THREE.Color(swap ? mainColor : detailColor);

    const pos = [];
    const col = [];
    const apex = [0, 0, budTopZ];
    const cBack = [0, 0, calyxZ];
    const petals = 6;
    const step = (Math.PI * 2) / petals;

    // Plump 6-sided domed center bud ring
    const B = [];
    for (let p = 0; p < petals; p++) {
      const a = p * step;
      B.push([Math.cos(a) * budR, Math.sin(a) * budR, budBaseZ]);
    }

    for (let p = 0; p < petals; p++) {
      const pn = (p + 1) % petals;
      // Plump domed center bud facet (1 tri)
      pushTri(pos, col, apex, B[p], B[pn], cCenter);

      // Individual dainty 3D sculpted teardrop petal with raised central spine & solid back (4 tris)
      const aMid = (p + 0.5) * step;
      const dA = step * 0.30;
      const rBase = budR * 0.58;
      const rMid = flowerR * 0.66;

      const base = [Math.cos(aMid) * rBase, Math.sin(aMid) * rBase, flowerR * 0.16];
      const left = [Math.cos(aMid - dA) * rMid, Math.sin(aMid - dA) * rMid, -flowerR * 0.01];
      const right = [Math.cos(aMid + dA) * rMid, Math.sin(aMid + dA) * rMid, -flowerR * 0.01];
      const tip = [Math.cos(aMid) * flowerR, Math.sin(aMid) * flowerR, flowerR * 0.14];

      pushTri(pos, col, base, left, tip, cPetal);
      pushTri(pos, col, base, tip, right, cPetal);
      pushTri(pos, col, cBack, tip, left, cPetal);
      pushTri(pos, col, cBack, right, tip, cPetal);
    }

    const daisyGeo = makeRawGeo(pos, col);
    // Gentle organic petal rotation & upward wildflower tilt so blooms read clearly from above
    daisyGeo.rotateZ((d % 2 === 0 ? 1 : -1) * 0.16);
    daisyGeo.rotateX(-0.58 + (d % 2 === 0 ? -0.05 : 0.05));
    const angle = (d / count) * Math.PI * 2;
    daisyGeo.rotateY(angle);
    // Anchor directly onto the stem vertex so calyx embeds cleanly into the stem at every radius
    const dist = r + stemT * 0.72;
    daisyGeo.translate(Math.sin(angle) * dist, stemH * 0.18, Math.cos(angle) * dist);
    parts.push(daisyGeo);
  }

  // 3. 7 tiny solid 3D green leaf accents anchored directly onto stem chord midpoints (7 x 4 = 28 tris)
  const cLeaf = new THREE.Color('#4d773c');
  const leafL = flowerR * 0.78;
  const leafW = flowerR * 0.30;
  const leafH = flowerR * 0.12;
  const chordMidR = (r + stemT * 0.52) * Math.cos(Math.PI / count);
  for (let d = 0; d < count; d++) {
    const lPos = [];
    const lCol = [];
    // Slight negative z overlap at base so leaf embeds firmly into the stem chord at all radii
    const pBase = [0, 0, -stemT * 0.35];
    const pTip = [0, leafH * 0.25, leafL];
    const pL = [-leafW, leafH * 0.95, leafL * 0.45];
    const pR = [leafW, leafH * 0.95, leafL * 0.45];

    pushTri(lPos, lCol, pBase, pL, pTip, cLeaf);
    pushTri(lPos, lCol, pBase, pTip, pR, cLeaf);
    pushTri(lPos, lCol, pBase, pR, pL, cLeaf);
    pushTri(lPos, lCol, pTip, pL, pR, cLeaf);

    const leafGeo = makeRawGeo(lPos, lCol);
    const dir = d % 2 === 0 ? 1 : -1;
    leafGeo.rotateX(-0.30);
    leafGeo.rotateZ(dir * 0.26);
    const angle = ((d + 0.5) / count) * Math.PI * 2;
    leafGeo.rotateY(angle + dir * 0.32);
    leafGeo.translate(Math.sin(angle) * chordMidR, stemH * 0.05, Math.cos(angle) * chordMidR);
    parts.push(leafGeo);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'daisy-chain';
  root.add(mesh);
}

/**
 * 2. bow-tie (Neck): thin detail band + smart, compact, flatter main bow tie at +z.
 */
function buildBowTie(root, material, r, mainColor, detailColor, gingham) {
  const parts = [];
  const t = Math.max(0.005, r * 0.085);
  const h = Math.max(0.008, r * 0.13);
  const outerR = r + t;

  // 1. Thin round neck band in detail (12 segs = 96 tris)
  parts.push(makePlushRing(r, t, h, 12, detailColor, mainColor, gingham, 0));

  // 2. Two crisp pinched bow-tie wings in main at +z (2 x 30 = 60 tris)
  const bw = clamp(r * 0.45, 0.015, 0.050);
  const bh = bw * 0.44;
  const bd = bw * 0.21;
  const zCenter = outerR + bd * 0.85;
  const cMain = new THREE.Color(mainColor);
  const cDetail = new THREE.Color(detailColor);

  const segs = 6;
  for (const dir of [-1, 1]) {
    const stations = [
      { x: bw * 0.14, ry: bh * 0.42, rz: bd * 0.65 },
      { x: bw * 0.62, ry: bh * 0.88, rz: bd * 1.00 },
      { x: bw * 1.00, ry: bh * 1.00, rz: bd * 0.62 },
    ];
    const rings = stations.map((st) => {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (dir === 1 ? -1 : 1) * (i / segs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        ring.push([dir * st.x, sa * st.ry, zCenter + ca * st.rz]);
      }
      return ring;
    });
    parts.push(
      makeLoftedMesh(rings, false, true, (j, i) => {
        if (gingham && (j + i + (dir === 1 ? 1 : 0)) % 2 === 1) return cDetail;
        return cMain;
      }),
    );
  }

  // 3. Smart tailored center knot in main (6-sided barrel lathe = 36 tris)
  const kw = bw * 0.22;
  const kh = bh * 0.56;
  const knotProfile = [
    [0, -kh],
    [kw * 0.92, -kh * 0.82],
    [kw * 1.05, 0],
    [kw * 0.92, kh * 0.82],
    [0, kh],
  ];
  const knotGeo = makeLathePart(knotProfile, 6, mainColor, detailColor, false);
  knotGeo.scale(1.0, 1.0, 1.15);
  knotGeo.translate(0, 0, zCenter);
  parts.push(knotGeo);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'bow-tie';
  root.add(mesh);
}

/**
 * 3. luggage-tag (Neck): thin detail cord band + brass clasp & 3D split-ring loop connecting
 *    firmly into the hanging rounded-corner main tag's brass eyelet; rig.tag swings around x [-20, 20].
 */
function buildLuggageTag(root, material, r, mainColor, detailColor, gingham) {
  const bandParts = [];
  const t = Math.max(0.005, r * 0.08);
  const h = Math.max(0.007, r * 0.11);
  const outerR = r + t;

  // 1. Thin round cord band in detail (96 tris)
  bandParts.push(makePlushRing(r, t, h, 12, detailColor, mainColor, gingham, 0));

  // 2. Snug brass collar clasp sleeve wrapped around front (+z) of cord (12 tris)
  const claspW = Math.max(0.0055, r * 0.085);
  const claspH = h * 1.24;
  const claspD = t * 1.55;
  const clasp = new THREE.BoxGeometry(claspW, claspH, claspD);
  clasp.translate(0, 0, r + t * 0.52);
  pushPart(bandParts, clasp, BRASS);

  const mergedBand = mergeGeometries(bandParts, false);
  for (const p of bandParts) p.dispose();
  const bandMesh = new THREE.Mesh(mergedBand, material);
  bandMesh.name = 'luggage-tag-band';
  root.add(bandMesh);

  // 3. Swinging tag group — hinge pivot right at the brass clasp-to-ring attachment point
  const pivotY = -claspH * 0.46;
  const pivotZ = outerR + t * 0.18;

  const tagGroup = new THREE.Group();
  tagGroup.name = 'tag';
  tagGroup.position.set(0, pivotY, pivotZ);

  const tagParts = [];
  const tagW = clamp(r * 0.42, 0.014, 0.046);
  const tagH = tagW * 1.42;
  const tagThick = clamp(r * 0.055, 0.0028, 0.0065);
  const bailGap = Math.max(0.0025, r * 0.036);

  const hw = tagW * 0.5;
  const cham = tagW * 0.18;
  const topY = -bailGap;
  const botY = topY - tagH;
  const holeY = topY - tagW * 0.28;
  const holeR = tagW * 0.14;

  // Real 3D brass split-ring / hanging bail loop in YZ plane connecting collar clasp directly
  // through the luggage tag's top brass eyelet (6 segs x 3-point section = 36 tris)
  const ringWireT = clamp(tagThick * 0.42, 0.0014, 0.0032);
  const ringWireH = ringWireT * 1.15;
  const ringTopY = ringWireT * 0.35;
  const splitCenterY = (ringTopY + holeY) * 0.5;
  const splitOuterR = (ringTopY - holeY) * 0.5 + ringWireT * 0.35;
  const splitInnerR = Math.max(ringWireT * 0.65, splitOuterR - ringWireT);
  const splitRing = makeTriRing(splitInnerR, ringWireT, ringWireH, 6, BRASS);
  splitRing.rotateZ(Math.PI / 2);
  splitRing.translate(0, splitCenterY, 0);
  tagParts.push(splitRing);

  // Rounded-corner luggage tag with real punched hole via ExtrudeGeometry (~56 tris)
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cham * 1.3, topY);
  shape.lineTo(hw - cham * 1.3, topY);
  shape.lineTo(hw, topY - cham * 1.3);
  shape.lineTo(hw, botY + cham);
  shape.lineTo(hw - cham, botY);
  shape.lineTo(-hw + cham, botY);
  shape.lineTo(-hw, botY + cham);
  shape.lineTo(-hw, topY - cham * 1.3);
  shape.closePath();

  const hole = new THREE.Path();
  const hSegs = 6;
  for (let i = 0; i < hSegs; i++) {
    const a = (i / hSegs) * Math.PI * 2;
    const hx = Math.cos(a) * holeR;
    const hy = holeY + Math.sin(a) * holeR;
    if (i === 0) hole.moveTo(hx, hy);
    else hole.lineTo(hx, hy);
  }
  hole.closePath();
  shape.holes.push(hole);

  const tagGeo = new THREE.ExtrudeGeometry(shape, {
    depth: tagThick,
    bevelEnabled: false,
    curveSegments: 1,
  });
  tagGeo.translate(0, 0, -tagThick * 0.5);
  pushPart(tagParts, tagGeo, mainColor);

  // Brass #e1af0f eyelet ring framing the punched hole (6 segs x 4 = 48 tris)
  const eyelet = makePlushRing(holeR * 0.88, holeR * 0.52, tagThick * 1.38, 6, BRASS, BRASS, false, 0);
  eyelet.rotateX(Math.PI / 2);
  eyelet.translate(0, holeY, 0);
  tagParts.push(eyelet);

  const mergedTag = mergeGeometries(tagParts, false);
  for (const p of tagParts) p.dispose();
  const tagMesh = new THREE.Mesh(mergedTag, material);
  tagMesh.name = 'tag-body';
  tagGroup.add(tagMesh);
  root.add(tagGroup);
}

/**
 * 4. satchel (Neck): detail strap band + strap keeper & 3D brass D-ring firmly connecting
 *    into the tiny buckled main pouch at animal's left side (+x); rig.pouch swings around z [-15, 15].
 */
function buildSatchel(root, material, r, mainColor, detailColor, gingham) {
  const bandParts = [];
  const t = Math.max(0.006, r * 0.10);
  const h = Math.max(0.011, r * 0.17);
  const outerR = r + t;

  const pw = clamp(r * 0.62, 0.020, 0.072);
  const ph = pw * 0.80;
  const pt = pw * 0.44;

  // 1. Round strap band in detail (96 tris)
  bandParts.push(makePlushRing(r, t, h, 12, detailColor, mainColor, gingham, 0));

  // 2. Strap keeper cuff wrapping snugly around +x side of collar (12 tris)
  const keepW = t * 1.50;
  const keepH = h * 1.20;
  const keepD = Math.max(0.008, pw * 0.32);
  const keeper = new THREE.BoxGeometry(keepW, keepH, keepD);
  keeper.translate(r + t * 0.60, 0, 0);
  pushPart(bandParts, keeper, detailColor);

  // 3. Real 3D brass D-ring in XY plane embedded into the strap keeper at +x (36 tris)
  const dWireT = clamp(r * 0.038, 0.0018, 0.0046);
  const dWireH = dWireT * 1.15;
  const dInnerR = Math.max(0.0028, r * 0.052);
  const dCenterX = outerR + dInnerR * 0.50;
  const dCenterY = -h * 0.40;
  const dRing = makeTriRing(dInnerR, dWireT, dWireH, 6, BRASS);
  dRing.rotateX(Math.PI / 2);
  dRing.translate(dCenterX, dCenterY, 0);
  bandParts.push(dRing);

  const mergedBand = mergeGeometries(bandParts, false);
  for (const p of bandParts) p.dispose();
  const bandMesh = new THREE.Mesh(mergedBand, material);
  bandMesh.name = 'satchel-strap';
  root.add(bandMesh);

  // 4. Swinging pouch group at +x — hinge pivot sits right on the brass D-ring loop
  const pivotX = dCenterX + dInnerR * 0.55;
  const pivotY = dCenterY - dInnerR * 0.55;

  const pouchGroup = new THREE.Group();
  pouchGroup.name = 'pouch';
  pouchGroup.position.set(pivotX, pivotY, 0);

  const pouchParts = [];
  const cMain = new THREE.Color(mainColor);
  const cDet = new THREE.Color(detailColor);

  const tabH = Math.max(0.0035, pw * 0.11);
  const pouchCenterX = pt * 0.32;
  const topY = -tabH;
  const botY = topY - ph;

  // Solid 3D connector strap tab looping directly over the brass D-ring at (0,0,0) into pouch top (12 tris)
  const makeTabRing = (cx, y, rx, rz) => [
    [cx + rx, y, rz],
    [cx - rx, y, rz],
    [cx - rx, y, -rz],
    [cx + rx, y, -rz],
  ];
  const tabRings = [
    makeTabRing(0, dWireT * 0.45, pt * 0.14, pw * 0.14),
    makeTabRing(pouchCenterX * 0.72, topY - ph * 0.08, pt * 0.18, pw * 0.16),
  ];
  pouchParts.push(makeLoftedMesh(tabRings, true, true, () => cDet));

  // Main softly pillowed pouch body (3 stations x 8 pts + caps = 48 tris)
  const makeRectRing = (y, rx, rz) => {
    const cx = rx * 0.72;
    const cz = rz * 0.78;
    return [
      [pouchCenterX + rx, y, cz],
      [pouchCenterX + cx, y, rz],
      [pouchCenterX - cx, y, rz],
      [pouchCenterX - rx, y, cz],
      [pouchCenterX - rx, y, -cz],
      [pouchCenterX - cx, y, -rz],
      [pouchCenterX + cx, y, -rz],
      [pouchCenterX + rx, y, -cz],
    ];
  };
  const pouchRings = [
    makeRectRing(topY, pt * 0.44, pw * 0.47),
    makeRectRing(topY - ph * 0.52, pt * 0.54, pw * 0.52),
    makeRectRing(botY, pt * 0.44, pw * 0.46),
  ];
  pouchParts.push(makeLoftedMesh(pouchRings, true, true, () => cMain));

  // Fold-over satchel flap on outer (+x) face with chamfered bottom corners (~20 tris)
  const flapH = ph * 0.52;
  const flapW = pw * 0.50;
  const flapCham = pw * 0.12;
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-flapW, topY + pt * 0.08);
  flapShape.lineTo(flapW, topY + pt * 0.08);
  flapShape.lineTo(flapW, topY - flapH + flapCham);
  flapShape.lineTo(flapW - flapCham, topY - flapH);
  flapShape.lineTo(-flapW + flapCham, topY - flapH);
  flapShape.lineTo(-flapW, topY - flapH + flapCham);
  flapShape.closePath();

  const flapDepth = pt * 0.24;
  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: flapDepth,
    bevelEnabled: false,
    curveSegments: 1,
  });
  flapGeo.rotateY(Math.PI / 2);
  flapGeo.translate(pouchCenterX + pt * 0.42, 0, 0);
  pushPart(pouchParts, flapGeo, mainColor);

  // Contrasting vertical buckle strap on outer (+x) face (12 tris)
  const bStrap = new THREE.BoxGeometry(pt * 0.14, flapH * 0.92, pw * 0.16);
  bStrap.translate(pouchCenterX + pt * 0.64, topY - flapH * 0.52, 0);
  pushPart(pouchParts, bStrap, detailColor);

  // Brass buckle frame + dark center keeper on outer (+x) face (24 tris)
  const bkH = ph * 0.20;
  const bkW = pw * 0.24;
  const buckle = new THREE.BoxGeometry(pt * 0.18, bkH, bkW);
  buckle.translate(pouchCenterX + pt * 0.68, topY - flapH * 0.82, 0);
  pushPart(pouchParts, buckle, BRASS);

  const bkCenter = new THREE.BoxGeometry(pt * 0.20, bkH * 0.48, bkW * 0.52);
  bkCenter.translate(pouchCenterX + pt * 0.69, topY - flapH * 0.82, 0);
  pushPart(pouchParts, bkCenter, DARK);

  const mergedPouch = mergeGeometries(pouchParts, false);
  for (const p of pouchParts) p.dispose();
  const pouchMesh = new THREE.Mesh(mergedPouch, material);
  pouchMesh.name = 'pouch-body';
  pouchGroup.add(pouchMesh);
  root.add(pouchGroup);
}

/**
 * 5. bobble-hat (Head): knitted beanie in main, turned-up ribbed cuff (real geometry) &
 *    fat pompom in detail. Open oval base ~0.079 x 0.069m at y = 0.
 */
function buildBobbleHat(root, material, mainColor, detailColor, gingham) {
  const parts = [];
  const rx = 0.0395; // 0.079 m wide (<= 0.08 m)
  const rz = 0.0345; // 0.069 m deep (oval base)

  // 1. Turned-up ribbed cuff with 8 real-geometry vertical ribs (16 segs x 3 bands = 96 tris)
  const cuffSegs = 16;
  const cuffRows = [
    { y: 0.005, s: 0.80, ribAmp: 0.0 },  // inner tucked rim (open base)
    { y: 0.000, s: 0.94, ribAmp: 0.06 }, // bottom edge at y = 0
    { y: 0.009, s: 0.95, ribAmp: 0.05 }, // mid-cuff crest reaches 1.00 * rx/rz
    { y: 0.0175, s: 0.90, ribAmp: 0.05 }, // top of turned-up cuff
  ];
  const cuffPos = [];
  const cuffCol = [];
  const cDet = new THREE.Color(detailColor);
  const cMain = new THREE.Color(mainColor);

  const cRings = cuffRows.map((row) => {
    const ring = [];
    for (let i = 0; i < cuffSegs; i++) {
      const a = (i / cuffSegs) * Math.PI * 2;
      const rib = (i % 2 === 0 ? 1 : -1) * row.ribAmp;
      const sc = row.s + rib;
      ring.push([Math.sin(a) * rx * sc, row.y, Math.cos(a) * rz * sc]);
    }
    return ring;
  });

  for (let j = 0; j < cRings.length - 1; j++) {
    const r0 = cRings[j];
    const r1 = cRings[j + 1];
    for (let i = 0; i < cuffSegs; i++) {
      const inext = (i + 1) % cuffSegs;
      const col = gingham && j >= 1 && i % 2 === 1 ? cMain : cDet;
      pushQuad(cuffPos, cuffCol, r0[i], r0[inext], r1[inext], r1[i], col);
    }
  }
  parts.push(makeRawGeo(cuffPos, cuffCol));

  // 2. Softly domed oval beanie body in main (10 segs = 70 tris)
  const crownProfile = [
    [0.0350, 0.0165],
    [0.0342, 0.0285],
    [0.0285, 0.0395],
    [0.0175, 0.0475],
    [0, 0.0510],
  ];
  const crownGeo = makeLathePart(crownProfile, 10, mainColor, detailColor, gingham, true);
  crownGeo.scale(1.0, 1.0, rz / rx);
  parts.push(crownGeo);

  // 3. Fat fluffy pompom in detail on top (8 segs = 48 tris)
  const pomR = 0.0135;
  const pomY = 0.0595;
  const pomProfile = [
    [0, pomY - pomR * 0.90],
    [pomR * 0.78, pomY - pomR * 0.62],
    [pomR * 1.02, pomY],
    [pomR * 0.78, pomY + pomR * 0.62],
    [0, pomY + pomR * 0.92],
  ];
  parts.push(makeLathePart(pomProfile, 8, detailColor, detailColor, false));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'bobble-hat';
  root.add(mesh);
}

/**
 * 6. sports-cap (Head): 6-panel cap in main, top button & curved peaked brim (+z) in detail.
 *    Crown width <= 0.08m, peak sticks out <= 0.035m, base at y = 0.
 */
function buildSportsCap(root, material, mainColor, detailColor, gingham) {
  const parts = [];
  const crownR = 0.038; // 0.076 m wide (<= 0.08 m)

  // 1. Six-panel domed crown (12 segs = 6 panels of 2 facets each, 108 tris)
  const crownPos = [];
  const crownCol = [];
  const cMain = new THREE.Color(mainColor);
  const cDet = new THREE.Color(detailColor);
  const segs = 12;
  const profile = [
    [crownR * 0.96, 0.000],
    [crownR * 1.00, 0.007],
    [crownR * 0.95, 0.019],
    [crownR * 0.74, 0.031],
    [crownR * 0.38, 0.0385],
    [0, 0.0410],
  ];

  for (let j = 0; j < profile.length - 1; j++) {
    const [r0, y0] = profile[j];
    const [r1, y1] = profile[j + 1];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      // Subtle seam pinch at every 6-panel boundary (even i) so 6 panels read clearly
      const p0 = i % 2 === 0 ? 0.975 : 1.0;
      const p1 = (i + 1) % 2 === 0 ? 0.975 : 1.0;
      const s0 = Math.sin(a0), c0 = Math.cos(a0);
      const s1 = Math.sin(a1), c1 = Math.cos(a1);
      const panelIdx = Math.floor(i / 2);
      const col = gingham && (panelIdx + j) % 2 === 1 ? cDet : cMain;

      if (r1 < 1e-5) {
        pushTri(
          crownPos,
          crownCol,
          [s0 * r0 * p0, y0, c0 * r0 * p0],
          [s1 * r0 * p1, y0, c1 * r0 * p1],
          [0, y1, 0],
          col,
        );
      } else {
        pushQuad(
          crownPos,
          crownCol,
          [s0 * r0 * p0, y0, c0 * r0 * p0],
          [s1 * r0 * p1, y0, c1 * r0 * p1],
          [s1 * r1 * p1, y1, c1 * r1 * p1],
          [s0 * r1 * p0, y1, c0 * r1 * p0],
          col,
        );
      }
    }
  }
  parts.push(makeRawGeo(crownPos, crownCol));

  // 2. Top crown button in detail (6 segs = 18 tris)
  const btnProfile = [
    [0.0058, 0.0402, detailColor],
    [0.0050, 0.0430, detailColor],
    [0, 0.0442, detailColor],
  ];
  parts.push(makeLathePart(btnProfile, 6, detailColor, detailColor, false));

  // 3. Gently arched peaked brim pointing +z in detail (48 tris)
  // Peak protrudes 0.030 m past crown front (z_max = 0.068 m <= 0.038 + 0.035)
  const brimPos = [];
  const brimCol = [];
  const brimThick = 0.0038;
  const cols = [-58, -28, 0, 28, 58];
  const makeArcRow = (radAdd, yCenter, yDropSide, zExtra) =>
    cols.map((deg) => {
      const a = (deg * Math.PI) / 180;
      const tSide = Math.abs(deg) / 58;
      const rRad = crownR + radAdd * (1 - 0.55 * tSide * tSide);
      const x = Math.sin(a) * rRad;
      const z = Math.cos(a) * rRad + zExtra * (1 - tSide * tSide);
      const y = yCenter - yDropSide * tSide * tSide;
      return [x, y, z];
    });

  const row0T = makeArcRow(-0.002, 0.0085, 0.0025, 0.0);
  const row1T = makeArcRow(0.013, 0.0075, 0.0035, 0.004);
  const row2T = makeArcRow(0.022, 0.0062, 0.0022, 0.008); // center z = 0.038 + 0.022 + 0.008 = 0.068
  const dropBot = (p) => [p[0], Math.max(0.0005, p[1] - brimThick), p[2]];
  const row0B = row0T.map(dropBot);
  const row1B = row1T.map(dropBot);
  const row2B = row2T.map(dropBot);

  for (let i = 0; i < cols.length - 1; i++) {
    // Top faces
    pushQuad(brimPos, brimCol, row0T[i], row1T[i], row1T[i + 1], row0T[i + 1], cDet);
    pushQuad(brimPos, brimCol, row1T[i], row2T[i], row2T[i + 1], row1T[i + 1], cDet);
    // Bottom faces
    pushQuad(brimPos, brimCol, row0B[i], row0B[i + 1], row1B[i + 1], row1B[i], cDet);
    pushQuad(brimPos, brimCol, row1B[i], row1B[i + 1], row2B[i + 1], row2B[i], cDet);
    // Front lip
    pushQuad(brimPos, brimCol, row2T[i], row2B[i], row2B[i + 1], row2T[i + 1], cDet);
  }
  // Left & right edges
  pushQuad(brimPos, brimCol, row0T[0], row0B[0], row1B[0], row1T[0], cDet);
  pushQuad(brimPos, brimCol, row1T[0], row1B[0], row2B[0], row2T[0], cDet);
  const last = cols.length - 1;
  pushQuad(brimPos, brimCol, row0B[last], row0T[last], row1T[last], row1B[last], cDet);
  pushQuad(brimPos, brimCol, row1B[last], row1T[last], row2T[last], row2B[last], cDet);
  parts.push(makeRawGeo(brimPos, brimCol));

  // 4. Neat rear adjustable strap & clasp at -z (24 tris)
  const rStrap = new THREE.BoxGeometry(0.022, 0.0065, 0.0035);
  rStrap.translate(0, 0.0065, -(crownR + 0.0005));
  pushPart(parts, rStrap, detailColor);

  const rClasp = new THREE.BoxGeometry(0.0065, 0.008, 0.0048);
  rClasp.translate(0, 0.0065, -(crownR + 0.0012));
  pushPart(parts, rClasp, DARK);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'sports-cap';
  root.add(mesh);
}

/**
 * 7. goggles (Head): padded main headband (~0.079m wide, widest part) at y = 0 +
 *    pair of round flying goggles pushed up on forehead (+z) with brass #c9a24a rims & detail lenses.
 */
function buildGoggles(root, material, mainColor, detailColor, gingham) {
  const parts = [];
  const bandInnerR = 0.0315;
  const bandThick = 0.008; // outerR = 0.0395 -> 0.079 m wide (<= 0.08 m)
  const bandH = 0.016;

  // 1. Padded headband around crown, base at y = 0 (12 segs = 96 tris)
  const bandGeo = makePlushRing(bandInnerR, bandThick, bandH, 12, mainColor, detailColor, gingham, 0);
  bandGeo.translate(0, bandH * 0.5, 0);
  parts.push(bandGeo);

  // 2. Nose bridge connecting the two goggle cups at +z (12 tris)
  const bridge = new THREE.BoxGeometry(0.012, 0.0055, 0.005);
  bridge.translate(0, 0.0135, 0.0395);
  pushPart(parts, bridge, BRASS_TRIM);

  // 3. Pair of round flying goggles pushed up onto forehead (+z) (2 x 64 = 128 tris)
  const cupR = 0.0122;
  const lensR = 0.0094;
  for (const side of [-1, 1]) {
    // Brass #c9a24a rim with dark cushion back (8 segs x 3 bands = 48 tris)
    const cupProfile = [
      [cupR * 0.84, -0.0045, DARK],
      [cupR * 1.02, -0.0010, BRASS_TRIM],
      [cupR * 1.00, 0.0055, BRASS_TRIM],
      [lensR * 0.96, 0.0062, BRASS_TRIM],
    ];
    const cupGeo = makeLathePart(cupProfile, 8, BRASS_TRIM, BRASS_TRIM, false);
    cupGeo.rotateX(Math.PI / 2);

    // Slightly domed detail lens sealed inside the brass rim (8 segs = 16 tris)
    const lensProfile = [
      [0, 0.0015, detailColor],
      [lensR, 0.0040, detailColor],
      [0, 0.0068, detailColor],
    ];
    const lensGeo = makeLathePart(lensProfile, 8, detailColor, detailColor, false);
    lensGeo.rotateX(Math.PI / 2);

    const goggleUnit = mergeGeometries([cupGeo, lensGeo], false);
    cupGeo.dispose();
    lensGeo.dispose();

    // Gently tilted upward (pushed up on forehead) & angled around forehead curve
    goggleUnit.rotateX(-0.20);
    goggleUnit.rotateY(side * 0.30);
    goggleUnit.translate(side * 0.0155, 0.0135, 0.0375);
    parts.push(goggleUnit);
  }

  // 4. Brass rear strap buckle at -z (12 tris)
  const rearBuckle = new THREE.BoxGeometry(0.010, 0.012, 0.004);
  rearBuckle.translate(0, bandH * 0.5, -(bandInnerR + bandThick));
  pushPart(parts, rearBuckle, BRASS_TRIM);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'goggles';
  root.add(mesh);
}

/**
 * 8. party-hat (Head): 0.07m tall cone in main with 3 real-geometry spiral stripes in detail
 *    + fat detail pompom on top. Base at y = 0, width <= 0.08m (chin elastic omitted cleanly).
 */
function buildPartyHat(root, material, mainColor, detailColor, gingham) {
  const parts = [];
  const segs = 9; // divisible by 3 -> 3 bold spiral stripes
  const bands = 5;
  const coneH = 0.070;
  const baseR = 0.034; // 0.068 m across (with subtle trim ~0.071 m <= 0.08 m)
  const topR = 0.0028;
  const totalTwist = Math.PI * 1.15;

  const cMain = new THREE.Color(mainColor);
  const cDet = new THREE.Color(detailColor);

  // 1. Twisted 9-sided cone with 3 continuous spiral stripes in detail (90 tris + 9 base cap = 99 tris)
  const conePos = [];
  const coneCol = [];
  const rings = [];
  for (let j = 0; j <= bands; j++) {
    const t = j / bands;
    const y = t * coneH;
    const rad = baseR * (1 - t) + topR * t;
    const twist = t * totalTwist;
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2 + twist;
      ring.push([Math.sin(a) * rad, y, Math.cos(a) * rad]);
    }
    rings.push(ring);
  }

  for (let j = 0; j < bands; j++) {
    const r0 = rings[j];
    const r1 = rings[j + 1];
    for (let i = 0; i < segs; i++) {
      const inext = (i + 1) % segs;
      const isStripe = i % 3 === 0;
      const isGinghamAlt = gingham && i % 3 === 1 && j % 2 === 1;
      const col = isStripe || isGinghamAlt ? cDet : cMain;
      pushQuad(conePos, coneCol, r0[i], r0[inext], r1[inext], r1[i], col);
    }
  }
  // Clean flat base cap at y = 0 (9 tris)
  const bRing = rings[0];
  for (let i = 0; i < segs; i++) {
    const inext = (i + 1) % segs;
    pushTri(conePos, coneCol, [0, 0, 0], bRing[inext], bRing[i], i % 3 === 0 ? cDet : cMain);
  }
  parts.push(makeRawGeo(conePos, coneCol));

  // 2. Crisp little paper-fringe trim ring around base at y = 0 (9 segs x 3-point = 54 tris)
  const trimRing = makeTriRing(baseR - 0.001, 0.0032, 0.0055, segs, detailColor);
  trimRing.translate(0, 0.00275, 0);
  parts.push(trimRing);

  // 3. Fat pompom in detail on top of the 0.07m cone (8 segs = 48 tris)
  const pomR = 0.0095;
  const pomY = coneH + pomR * 0.55;
  const pomProfile = [
    [0, pomY - pomR * 0.88],
    [pomR * 0.78, pomY - pomR * 0.60],
    [pomR * 1.02, pomY],
    [pomR * 0.78, pomY + pomR * 0.60],
    [0, pomY + pomR * 0.90],
  ];
  parts.push(makeLathePart(pomProfile, 8, detailColor, detailColor, false));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'party-hat';
  root.add(mesh);
}

export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts.kind) ? opts.kind : params.kind.default;
  const cwName = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwName];
  const mainColor = opts.main ?? cw.main;
  const detailColor = opts.detail ?? cw.detail;
  const gingham = cwName === 'gingham';
  const radius = clamp(
    typeof opts.radius === 'number' ? opts.radius : params.radius.default,
    params.radius.min,
    params.radius.max,
  );

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `companion-wear-${kind}`;

  if (kind === 'bandana') {
    buildBandana(root, material, radius, mainColor, detailColor, gingham);
  } else if (kind === 'bow') {
    buildBow(root, material, mainColor, detailColor, gingham);
  } else if (kind === 'bell-collar') {
    buildBellCollar(root, material, radius, mainColor, detailColor, gingham);
  } else if (kind === 'little-hat') {
    buildLittleHat(root, material, mainColor, detailColor, gingham);
  } else if (kind === 'straw-boater') {
    buildStrawBoater(root, material, mainColor, detailColor);
  } else if (kind === 'scarf') {
    buildScarf(root, material, radius, mainColor, detailColor);
  } else if (kind === 'daisy-chain') {
    buildDaisyChain(root, material, radius, mainColor, detailColor, gingham);
  } else if (kind === 'bow-tie') {
    buildBowTie(root, material, radius, mainColor, detailColor, gingham);
  } else if (kind === 'luggage-tag') {
    buildLuggageTag(root, material, radius, mainColor, detailColor, gingham);
  } else if (kind === 'satchel') {
    buildSatchel(root, material, radius, mainColor, detailColor, gingham);
  } else if (kind === 'bobble-hat') {
    buildBobbleHat(root, material, mainColor, detailColor, gingham);
  } else if (kind === 'sports-cap') {
    buildSportsCap(root, material, mainColor, detailColor, gingham);
  } else if (kind === 'goggles') {
    buildGoggles(root, material, mainColor, detailColor, gingham);
  } else if (kind === 'party-hat') {
    buildPartyHat(root, material, mainColor, detailColor, gingham);
  }

  return root;
}

export default createAsset;
