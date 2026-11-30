import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'records',
    options: ['records', 'archive'],
  },
  boards: { type: 'color', default: '#c9a97a' },
  pages: { type: 'color', default: '#f9f5ec' },
  ribbonA: { type: 'color', default: '#b63735' },
  ribbonB: { type: 'color', default: '#b63735' },
};

const COLORWAYS = {
  records: {
    boards: '#c9a97a',
    pages: '#f9f5ec',
    ribbonA: '#b63735', // Classic British civil-service red legal tape
    ribbonB: '#b63735', // Unified red legal tape by default
    eyelet: '#c9a24a',  // Warm brass
    divider: '#d8ab4c', // Muted ochre archival divider slip
  },
  archive: {
    boards: '#b9b2a3',
    pages: '#e8e4de',
    ribbonA: '#2a3f8f', // Muted archive navy legal tape
    ribbonB: '#2a3f8f', // Unified archive navy by default
    eyelet: '#c9a24a',
    divider: '#7c8e6d', // Muted archival sage divider slip
  },
};

const DARK_INK = '#211f1d';
const CREAM = '#f9f5ec';
const LEAN_RAD = (-8 * Math.PI) / 180; // Lean back 8 degrees (top tilts toward -z)

function shadeHex(hex, amount) {
  const c = new THREE.Color(hex);
  const target = new THREE.Color(amount < 0 ? DARK_INK : CREAM);
  c.lerp(target, Math.min(1, Math.abs(amount)));
  return '#' + c.getHexString();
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

function addBox(list, w, h, d, x, y, z, colorHex, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

function addRawGeometry(list, positions, colorHex) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

/**
 * Adds a 5-face flush box (omitting the hidden back face resting against a surface),
 * projecting outward along dirZ (+1 = front, -1 = back). 10 triangles.
 */
function addFlushPad(list, w, h, d, cx, cy, zBase, dirZ, colorHex) {
  const hw = w / 2;
  const hh = h / 2;
  const z0 = zBase;
  const z1 = zBase + dirZ * d;

  const b0 = [cx - hw, cy - hh, z0];
  const b1 = [cx + hw, cy - hh, z0];
  const b2 = [cx + hw, cy + hh, z0];
  const b3 = [cx - hw, cy + hh, z0];
  const t0 = [cx - hw, cy - hh, z1];
  const t1 = [cx + hw, cy - hh, z1];
  const t2 = [cx + hw, cy + hh, z1];
  const t3 = [cx - hw, cy + hh, z1];

  const pos = [];
  const pq = (a, b, c, dPt) => {
    if (dirZ >= 0) {
      pos.push(...a, ...b, ...c, ...a, ...c, ...dPt);
    } else {
      pos.push(...a, ...c, ...b, ...a, ...dPt, ...c);
    }
  };
  pq(t0, t1, t2, t3); // outer face
  pq(b0, b1, t1, t0); // bottom
  pq(b1, b2, t2, t1); // right
  pq(b2, b3, t3, t2); // top
  pq(b3, b0, t0, t3); // left

  addRawGeometry(list, pos, colorHex);
}

/**
 * Builds a chamfered 2D cover plate (straight left spine edge, chamfered right corners).
 */
function makeCoverShape(xMin, xMax, yMin, yMax, chamfer) {
  const s = new THREE.Shape();
  s.moveTo(xMin, yMin);
  s.lineTo(xMax - chamfer, yMin);
  s.lineTo(xMax, yMin + chamfer);
  s.lineTo(xMax, yMax - chamfer);
  s.lineTo(xMax - chamfer, yMax);
  s.lineTo(xMin, yMax);
  s.closePath();
  return s;
}

/**
 * Adds a beveled ExtrudeGeometry cover board centered on zCenter.
 */
function addBeveledCover(list, xMin, xMax, yMin, yMax, chamfer, thickness, zCenter, bevel, colorHex) {
  const shape = makeCoverShape(xMin, xMax, yMin, yMax, chamfer);
  const depth = Math.max(0.0004, thickness - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  g.translate(0, 0, zCenter - depth / 2);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

/**
 * Helper computing the spine's outward bulge and z-half-thickness at a given normalized height t in [0..1].
 */
function spineProfileAt(t, halfThick, bulgeBase, bulgeMid, zScaleMid) {
  let f = 1.0;
  if (t < 0.22) f = t / 0.22;
  else if (t > 0.78) f = (1.0 - t) / 0.22;
  const bulge = bulgeBase + (bulgeMid - bulgeBase) * f;
  const zHalf = halfThick * (1.0 + (zScaleMid - 1.0) * f);
  return { bulge, zHalf };
}

/**
 * Adds the fuller, bulging rounded archival bookcloth spine along the left edge (-x),
 * lofted cleanly across 3 vertical bands with semicircular contour.
 */
function addBulgingSpine(list, xAttach, yMin, yMax, halfThick, bulgeBase, bulgeMid, zScaleMid, segs, colorHex) {
  const tStops = [0.0, 0.22, 0.78, 1.0];

  const rings = tStops.map((t) => {
    const y = yMin + (yMax - yMin) * t;
    const { bulge, zHalf } = spineProfileAt(t, halfThick, bulgeBase, bulgeMid, zScaleMid);
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI; // 0 = front (+z), PI/2 = left (-x), PI = back (-z)
      const x = xAttach - Math.sin(a) * bulge;
      const z = Math.cos(a) * zHalf;
      pts.push([x, y, z]);
    }
    return pts;
  });

  const pos = [];
  const pushTri = (a, b, c) => pos.push(...a, ...b, ...c);
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < segs; i++) {
      pushQuad(r0[i], r1[i], r1[i + 1], r0[i + 1]);
    }
  }

  const botCenter = [xAttach, yMin, 0];
  for (let i = 0; i < segs; i++) {
    pushTri(botCenter, rings[0][i], rings[0][i + 1]);
  }

  const topRing = rings[rings.length - 1];
  const topCenter = [xAttach, yMax, 0];
  for (let i = 0; i < segs; i++) {
    pushTri(topCenter, topRing[i + 1], topRing[i]);
  }

  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a 4-bar recessed bezel frame (mitered outer rim + inner recessed step)
 * around a front-facing (+z) or back-facing (-z) rectangle.
 */
function addBezelFrame(list, cx, cy, innerW, innerH, barW, zBase, zTop, colorHex, dirZ = 1) {
  const ix0 = cx - innerW / 2;
  const ix1 = cx + innerW / 2;
  const iy0 = cy - innerH / 2;
  const iy1 = cy + innerH / 2;
  const ox0 = ix0 - barW;
  const ox1 = ix1 + barW;
  const oy0 = iy0 - barW;
  const oy1 = iy1 + barW;

  const pos = [];
  const pushQuad = (a, b, c, d) => {
    if (dirZ >= 0) {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    } else {
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  };

  // 4 top face quads (mitered)
  pushQuad([ox0, oy0, zTop], [ox1, oy0, zTop], [ix1, iy0, zTop], [ix0, iy0, zTop]);
  pushQuad([ix0, iy1, zTop], [ix1, iy1, zTop], [ox1, oy1, zTop], [ox0, oy1, zTop]);
  pushQuad([ox0, oy1, zTop], [ox0, oy0, zTop], [ix0, iy0, zTop], [ix0, iy1, zTop]);
  pushQuad([ix1, iy1, zTop], [ix1, iy0, zTop], [ox1, oy0, zTop], [ox1, oy1, zTop]);

  // 4 outer skirt quads
  pushQuad([ox0, oy0, zBase], [ox1, oy0, zBase], [ox1, oy0, zTop], [ox0, oy0, zTop]);
  pushQuad([ox1, oy1, zBase], [ox0, oy1, zBase], [ox0, oy1, zTop], [ox1, oy1, zTop]);
  pushQuad([ox0, oy1, zBase], [ox0, oy0, zBase], [ox0, oy0, zTop], [ox0, oy1, zTop]);
  pushQuad([ox1, oy0, zBase], [ox1, oy1, zBase], [ox1, oy1, zTop], [ox1, oy0, zTop]);

  // 4 inner recessed step quads
  pushQuad([ix1, iy0, zBase], [ix0, iy0, zBase], [ix0, iy0, zTop], [ix1, iy0, zTop]);
  pushQuad([ix0, iy1, zBase], [ix1, iy1, zBase], [ix1, iy1, zTop], [ix0, iy1, zTop]);
  pushQuad([ix0, iy0, zBase], [ix0, iy1, zBase], [ix0, iy1, zTop], [ix0, iy0, zTop]);
  pushQuad([ix1, iy1, zBase], [ix1, iy0, zBase], [ix1, iy0, zTop], [ix1, iy1, zTop]);

  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a 3D hexagonal brass eyelet grommet visible on both +z and -z sides of the index tab,
 * with a dark recessed center bore.
 */
function addBrassEyelet(list, cx, cy, zBack, zFront, outerR, innerR, flangeH, brassHex, holeHex) {
  const segs = 6;
  const zF0 = zFront;
  const zF1 = zFront + flangeH;
  const zB0 = zBack;
  const zB1 = zBack - flangeH;

  const brassPos = [];
  const holePos = [];

  const pushTri = (arr, a, b, c) => arr.push(...a, ...b, ...c);
  const pushQuad = (arr, a, b, c, d) => {
    arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  };

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + Math.PI / 6;
    const a1 = ((i + 1) / segs) * Math.PI * 2 + Math.PI / 6;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const fo0 = [cx + c0 * outerR, cy + s0 * outerR, zF1];
    const fo1 = [cx + c1 * outerR, cy + s1 * outerR, zF1];
    const fi0 = [cx + c0 * innerR, cy + s0 * innerR, zF1];
    const fi1 = [cx + c1 * innerR, cy + s1 * innerR, zF1];
    const fb0 = [cx + c0 * outerR, cy + s0 * outerR, zF0];
    const fb1 = [cx + c1 * outerR, cy + s1 * outerR, zF0];

    pushQuad(brassPos, fi0, fo0, fo1, fi1);
    pushQuad(brassPos, fb0, fb1, fo1, fo0);

    const bo0 = [cx + c0 * outerR, cy + s0 * outerR, zB1];
    const bo1 = [cx + c1 * outerR, cy + s1 * outerR, zB1];
    const bi0 = [cx + c0 * innerR, cy + s0 * innerR, zB1];
    const bi1 = [cx + c1 * innerR, cy + s1 * innerR, zB1];
    const bb0 = [cx + c0 * outerR, cy + s0 * outerR, zB0];
    const bb1 = [cx + c1 * outerR, cy + s1 * outerR, zB0];

    pushQuad(brassPos, bi1, bo1, bo0, bi0);
    pushQuad(brassPos, bb1, bb0, bo0, bo1);

    const zHoleF = zF0 + flangeH * 0.25;
    const zHoleB = zB0 - flangeH * 0.25;
    pushTri(holePos, [cx, cy, zHoleF], [cx + c0 * innerR, cy + s0 * innerR, zHoleF], [cx + c1 * innerR, cy + s1 * innerR, zHoleF]);
    pushTri(holePos, [cx, cy, zHoleB], [cx + c1 * innerR, cy + s1 * innerR, zHoleB], [cx + c0 * innerR, cy + s0 * innerR, zHoleB]);
  }

  addRawGeometry(list, brassPos, brassHex);
  addRawGeometry(list, holePos, holeHex);
}

/**
 * Adds a peeking coloured archival divider slip on the open right page edge (12 tris).
 */
function addDividerSlip(list, xInner, xOuter, yCenter, height, thick, zCenter, colorHex) {
  const hh = height / 2;
  const ht = thick / 2;
  const taper = 0.0045;

  const p0 = [xInner, yCenter - hh, zCenter + ht];
  const p1 = [xOuter, yCenter - hh + taper, zCenter + ht];
  const p2 = [xOuter, yCenter + hh - taper, zCenter + ht];
  const p3 = [xInner, yCenter + hh, zCenter + ht];

  const q0 = [xInner, yCenter - hh, zCenter - ht];
  const q1 = [xOuter, yCenter - hh + taper, zCenter - ht];
  const q2 = [xOuter, yCenter + hh - taper, zCenter - ht];
  const q3 = [xInner, yCenter + hh, zCenter - ht];

  const pos = [];
  const pq = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  pq(p0, p1, p2, p3); // front
  pq(q1, q0, q3, q2); // back
  pq(p1, q1, q2, p2); // right edge
  pq(p3, p2, q2, q3); // top chamfered edge
  pq(q0, q1, p1, p0); // bottom chamfered edge

  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a crisp bent brass paperclip hooked continuously over the top edge of the front cover (32 tris).
 */
function addBrassPaperclip(list, cx, yTop, zFront, boardThick, brassHex) {
  const wire = 0.0018;
  const clipW = 0.0110;
  const outerLen = 0.025;
  const innerLen = 0.0175;
  const zClipFront = zFront + wire;
  const zClipBack = zFront - boardThick - wire * 0.6;
  const xOuter = cx - clipW / 2;
  const xInner = cx + clipW / 2;

  // Outer long front wire leg (left, meeting top hook flush)
  addFlushPad(list, wire, outerLen, wire, xOuter, yTop - outerLen / 2, zFront, 1, brassHex);
  // Bottom horizontal bend joining outer & inner front legs
  addFlushPad(list, clipW + wire, wire, wire, cx, yTop - outerLen + wire / 2, zFront, 1, brassHex);
  // Inner shorter front wire leg (right)
  addFlushPad(list, wire, innerLen, wire, xInner, yTop - outerLen + innerLen / 2, zFront, 1, brassHex);
  // Top saddle bar hooking cleanly over the front cover's top edge directly above the outer leg
  addBox(
    list,
    wire,
    wire,
    zClipFront - zClipBack,
    xOuter,
    yTop + wire * 0.45,
    (zClipFront + zClipBack) / 2,
    brassHex
  );
}

/**
 * Adds a 360-degree contour-matched closed legal tape band wrapping horizontally around the folder,
 * hugging the exact rounded bulging spine profile and the crisp right cover edge.
 */
function addHorizontalTapeWrap(list, yCenter, bandH, thick, xSpineAttach, spineBulge, spineZHalf, xRight, coverHalfZ, spineSegs, colorHex) {
  const y0 = yCenter - bandH / 2;
  const y1 = yCenter + bandH / 2;
  const zCoverOut = coverHalfZ + thick;
  const zSpineOut = spineZHalf + thick;
  const xR = xRight + thick;
  const c = 0.0016;

  const loop = [];
  const innerLoop = [];

  // Right cover edge (chamfered corners)
  loop.push([xR, coverHalfZ - c]);
  loop.push([xR - c, zCoverOut]);
  innerLoop.push([xRight, coverHalfZ - c]);
  innerLoop.push([xRight - c, coverHalfZ]);

  // Contour-matched spine curve (from front +z around -x to back -z)
  for (let i = 0; i <= spineSegs; i++) {
    const a = (i / spineSegs) * Math.PI;
    const ox = xSpineAttach - Math.sin(a) * (spineBulge + thick);
    const oz = Math.cos(a) * zSpineOut;
    loop.push([ox, oz]);

    const ix = xSpineAttach - Math.sin(a) * spineBulge;
    const iz = Math.cos(a) * spineZHalf;
    innerLoop.push([ix, iz]);
  }

  // Back-right chamfered corner
  loop.push([xR - c, -zCoverOut]);
  loop.push([xR, -(coverHalfZ - c)]);
  innerLoop.push([xRight - c, -coverHalfZ]);
  innerLoop.push([xRight, -(coverHalfZ - c)]);

  const pos = [];
  const pushQuad = (a, b, cPt, d) => {
    pos.push(...a, ...b, ...cPt, ...a, ...cPt, ...d);
  };

  const n = loop.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [ox0, oz0] = loop[i];
    const [ox1, oz1] = loop[j];
    const [ix0, iz0] = innerLoop[i];
    const [ix1, iz1] = innerLoop[j];

    pushQuad([ox0, y0, oz0], [ox0, y1, oz0], [ox1, y1, oz1], [ox1, y0, oz1]);
    pushQuad([ox0, y1, oz0], [ix0, y1, iz0], [ix1, y1, iz1], [ox1, y1, oz1]);
    pushQuad([ix0, y0, iz0], [ox0, y0, oz0], [ox1, y0, oz1], [ix1, y0, iz1]);
  }

  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a 360-degree closed legal tape band wrapping vertically around the folder
 * (front cover, top edge, back cover, bottom edge).
 */
function addVerticalTapeWrap(list, xCenter, bandW, thick, yBot, yTop, halfZ, colorHex) {
  const x0 = xCenter - bandW / 2;
  const x1 = xCenter + bandW / 2;
  const zOut = halfZ + thick;
  const yB = yBot - thick;
  const yT = yTop + thick;
  const c = 0.0016;

  const outer = [
    [yBot + c, zOut],
    [yTop - c, zOut],
    [yT, halfZ - c],
    [yT, -(halfZ - c)],
    [yTop - c, -zOut],
    [yBot + c, -zOut],
    [yB, -(halfZ - c)],
    [yB, halfZ - c],
  ];
  const inner = [
    [yBot + c, halfZ],
    [yTop - c, halfZ],
    [yTop, halfZ - c],
    [yTop, -(halfZ - c)],
    [yTop - c, -halfZ],
    [yBot + c, -halfZ],
    [yBot, -(halfZ - c)],
    [yBot, halfZ - c],
  ];

  const pos = [];
  const pushQuad = (a, b, cPt, d) => {
    pos.push(...a, ...b, ...cPt, ...a, ...cPt, ...d);
  };

  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [oy0, oz0] = outer[i];
    const [oy1, oz1] = outer[j];
    const [iy0, iz0] = inner[i];
    const [iy1, iz1] = inner[j];

    pushQuad([x0, oy0, oz0], [x1, oy0, oz0], [x1, oy1, oz1], [x0, oy1, oz1]);
    pushQuad([x1, oy0, oz0], [x1, iy0, iz0], [x1, iy1, iz1], [x1, oy1, oz1]);
    pushQuad([x0, iy0, iz0], [x0, oy0, oz0], [x0, oy1, oz1], [x0, iy1, iz1]);
  }

  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a flat, beveled legal-tape reef/cinch knot pad (10 tris, crisp official civil-service tie).
 */
function addFlatCinchKnot(list, w, h, d, cx, cy, zBase, colorHex) {
  const hw = w / 2;
  const hh = h / 2;
  const tw = hw * 0.78;
  const th = hh * 0.78;
  const z0 = zBase;
  const z1 = zBase + d;

  const b0 = [cx - hw, cy - hh, z0];
  const b1 = [cx + hw, cy - hh, z0];
  const b2 = [cx + hw, cy + hh, z0];
  const b3 = [cx - hw, cy + hh, z0];
  const t0 = [cx - tw, cy - th, z1];
  const t1 = [cx + tw, cy - th, z1];
  const t2 = [cx + tw, cy + th, z1];
  const t3 = [cx - tw, cy + th, z1];

  const pos = [];
  const pq = (a, b, c, dPt) => pos.push(...a, ...b, ...c, ...a, ...c, ...dPt);
  pq(t0, t1, t2, t3); // front flat crown
  pq(b0, b1, t1, t0); // bottom slope
  pq(b1, b2, t2, t1); // right slope
  pq(b2, b3, t3, t2); // top slope
  pq(b3, b0, t0, t3); // left slope

  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a clean flat-cut (straight-hemmed) tucked legal tape end emerging from beneath the cinch knot.
 */
function addFlatTapeTail(list, xOrig, yOrig, zFront, length, width, thick, angleRad, tiltX, colorHex) {
  const g = new THREE.BoxGeometry(width, length, thick);
  g.translate(0, -length / 2, 0);
  if (tiltX) g.rotateX(tiltX);
  g.rotateZ(angleRad);
  g.translate(xOrig, yOrig, zFront);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

export function createAsset(opts = {}) {
  const cwKey = opts.colorway && COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const base = COLORWAYS[cwKey];
  const palette = {
    boards: opts.boards || base.boards,
    pages: opts.pages || base.pages,
    ribbonA: opts.ribbonA || base.ribbonA,
    ribbonB: opts.ribbonB || base.ribbonB,
    eyelet: base.eyelet,
    divider: base.divider,
  };

  const boardsFront = palette.boards;
  const boardsBack = shadeHex(palette.boards, -0.05);
  const spineCloth = shadeHex(palette.boards, -0.56);
  const spineClothLip = shadeHex(palette.boards, -0.48);
  const bezelTrim = shadeHex(palette.boards, -0.26);
  const boardsTab = shadeHex(palette.boards, 0.04);
  const pagesFront = palette.pages;
  const pagesMid = shadeHex(palette.pages, -0.07);
  const pagesRear = shadeHex(palette.pages, -0.03);

  const tapeKnotFace = shadeHex(palette.ribbonB, 0.05);
  const tapeKnotUnder = shadeHex(palette.ribbonA, -0.14);
  const tapeTailA = shadeHex(palette.ribbonA, -0.06);
  const tapeTailB = shadeHex(palette.ribbonB, 0.04);
  const tapeRearPad = shadeHex(palette.ribbonB, -0.12);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const parts = [];

  // --- Core dimensions (local upright space, before -8° lean) ---
  const W = 0.240;
  const H_BODY = 0.292;
  const H_TOTAL = 0.320;
  const HALF_T = 0.0125; // 0.025m thick
  const BOARD_T = 0.0032;
  const X_RIGHT = W / 2; // +0.120
  const X_SPINE_ATTACH = -W / 2 + 0.012; // -0.108
  const SPINE_BULGE_BASE = 0.0135;
  const SPINE_BULGE_MID = 0.0172;
  const SPINE_Z_SCALE_MID = 1.12;
  const SPINE_SEGS = 4;

  // 1. Front & Back Chamfered Manila/Kraft Cardboard Covers
  const zFrontCenter = HALF_T - BOARD_T / 2;
  const zBackCenter = -HALF_T + BOARD_T / 2;
  addBeveledCover(parts, X_SPINE_ATTACH, X_RIGHT, 0, H_BODY, 0.008, BOARD_T, zFrontCenter, 0.001, boardsFront);
  addBeveledCover(parts, X_SPINE_ATTACH, X_RIGHT, 0, H_BODY, 0.008, BOARD_T, zBackCenter, 0.001, boardsBack);

  // 2. Reinforced Dark-Kraft / Linen Bookcloth Spine Wrapping the Bulging Left Edge
  addBulgingSpine(
    parts,
    X_SPINE_ATTACH,
    0.0005,
    H_BODY - 0.0005,
    HALF_T,
    SPINE_BULGE_BASE,
    SPINE_BULGE_MID,
    SPINE_Z_SCALE_MID,
    SPINE_SEGS,
    spineCloth
  );

  // Bookcloth overlap strips wrapping cleanly onto front and back covers (tucked into spine curve, clear of front-face bezel)
  const clothOverlapW = 0.0145;
  const clothOverlapX = X_SPINE_ATTACH - 0.0025 + clothOverlapW / 2;
  addFlushPad(parts, clothOverlapW, H_BODY - 0.001, 0.0012, clothOverlapX, H_BODY / 2, HALF_T, 1, spineClothLip);
  addFlushPad(parts, clothOverlapW, H_BODY - 0.001, 0.0012, clothOverlapX, H_BODY / 2, -HALF_T, -1, spineClothLip);

  // 3. Stepped Multi-Sheaf Cream Paper Dossier (visible along right, top, and bottom edges)
  const pageLeft = X_SPINE_ATTACH + 0.002;
  addBox(parts, (X_RIGHT - 0.0055) - pageLeft, H_BODY - 0.010, 0.0056, (pageLeft + X_RIGHT - 0.0055) / 2, H_BODY / 2, 0.0056, pagesFront);
  addBox(parts, (X_RIGHT - 0.0016) - pageLeft, H_BODY - 0.005, 0.0056, (pageLeft + X_RIGHT - 0.0016) / 2, H_BODY / 2 + 0.0012, 0.0, pagesMid);
  addBox(parts, (X_RIGHT - 0.0068) - pageLeft, H_BODY - 0.011, 0.0056, (pageLeft + X_RIGHT - 0.0068) / 2, H_BODY / 2 - 0.0006, -0.0056, pagesRear);

  // 4. Peeking Coloured Archival Divider Slip on the Open Right Page Edge
  addDividerSlip(parts, X_RIGHT - 0.006, X_RIGHT + 0.0058, 0.192, 0.046, 0.0022, 0.0012, palette.divider);

  // 5. Bent Brass Paperclip Hooked Over the Upper-Right Cover Edge (clear of tab, bezel & vertical tape)
  addBrassPaperclip(parts, 0.048, H_BODY, HALF_T, BOARD_T, palette.eyelet);

  // 6. Chamfered Top-Left Index Tab (rising from inner leaf)
  const tabZFront = 0.0092;
  const tabZBack = 0.0032;
  const tabShape = new THREE.Shape();
  tabShape.moveTo(-0.104, H_BODY - 0.003);
  tabShape.lineTo(0.022, H_BODY - 0.003);
  tabShape.lineTo(0.014, H_TOTAL);
  tabShape.lineTo(-0.096, H_TOTAL);
  tabShape.closePath();

  const tabBevel = 0.0009;
  const tabDepth = tabZFront - tabZBack - 2 * tabBevel;
  const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
    depth: tabDepth,
    bevelEnabled: true,
    bevelThickness: tabBevel,
    bevelSize: tabBevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  tabGeo.translate(0, 0, tabZBack + tabBevel);
  parts.push(paintGeometry(tabGeo, boardsTab));
  tabGeo.dispose();

  // 7. Brass Eyelet Ring on the Right Side of the Index Tab (clear of tab-face)
  const eyeletX = -0.002;
  const eyeletY = 0.306;
  addBrassEyelet(parts, eyeletX, eyeletY, tabZBack, tabZFront, 0.0072, 0.0038, 0.0016, palette.eyelet, DARK_INK);

  // 8. Named Face Recessed Bezels
  // front-face: 0.16m x 0.08m (2:1), centered at (-0.009, 0.205), clear of bookcloth spine & vertical tape
  const frontFaceX = -0.009;
  const frontFaceY = 0.205;
  const frontFaceW = 0.160;
  const frontFaceH = 0.080;
  const frontFaceZ = HALF_T + 0.0014;
  addBezelFrame(parts, frontFaceX, frontFaceY, frontFaceW, frontFaceH, 0.0048, HALF_T, HALF_T + 0.0034, bezelTrim, 1);

  // Subtle corner staples on top-left & top-right of the front label bezel
  const stapleY = frontFaceY + frontFaceH / 2 + 0.0024;
  addFlushPad(parts, 0.009, 0.0018, 0.0011, frontFaceX - frontFaceW / 2 + 0.008, stapleY, HALF_T + 0.0034, 1, DARK_INK);
  addFlushPad(parts, 0.009, 0.0018, 0.0011, frontFaceX + frontFaceW / 2 - 0.008, stapleY, HALF_T + 0.0034, 1, DARK_INK);

  // tab-face: 0.06m x 0.02m (3:1), centered at (-0.058, 0.306), clear of brass eyelet
  const tabFaceX = -0.058;
  const tabFaceY = 0.306;
  const tabFaceW = 0.060;
  const tabFaceH = 0.020;
  const tabFaceZ = tabZFront + 0.0011;
  addBezelFrame(parts, tabFaceX, tabFaceY, tabFaceW, tabFaceH, 0.0022, tabZFront, tabZFront + 0.0024, bezelTrim, 1);

  // 9. 360° Polish: Subtle Embossed Rear Filing Border on Back Cover (8-tri mitered bevel)
  {
    const cx = -0.009;
    const cy = 0.202;
    const iw = 0.142;
    const ih = 0.072;
    const bw = 0.0045;
    const z0 = -HALF_T;
    const z1 = -HALF_T - 0.0016;
    const ix0 = cx - iw / 2;
    const ix1 = cx + iw / 2;
    const iy0 = cy - ih / 2;
    const iy1 = cy + ih / 2;
    const ox0 = ix0 - bw;
    const ox1 = ix1 + bw;
    const oy0 = iy0 - bw;
    const oy1 = iy1 + bw;
    const rp = [];
    const pq = (a, b, c, d) => rp.push(...a, ...c, ...b, ...a, ...d, ...c);
    pq([ox0, oy0, z0], [ox1, oy0, z0], [ix1, iy0, z1], [ix0, iy0, z1]);
    pq([ix0, iy1, z1], [ix1, iy1, z1], [ox1, oy1, z0], [ox0, oy1, z0]);
    pq([ox0, oy1, z0], [ox0, oy0, z0], [ix0, iy0, z1], [ix0, iy1, z1]);
    pq([ix1, iy1, z1], [ix1, iy0, z1], [ox1, oy0, z0], [ox1, oy1, z0]);
    addRawGeometry(parts, rp, bezelTrim);
  }

  // 10. Official Legal Tape Cross-Wrap (unified red tape in records / archive navy in archive)
  const tapeAY = 0.088;
  const tapeBX = 0.092;
  const tapeW = 0.0135; // Crisp cotton legal-tape width
  const tapeAThick = 0.0022;
  const tapeBThick = 0.0026;

  // Horizontal tape wrap hugging the bulging bookcloth spine and right cover edge
  const spineAtTape = spineProfileAt(tapeAY / H_BODY, HALF_T, SPINE_BULGE_BASE, SPINE_BULGE_MID, SPINE_Z_SCALE_MID);
  addHorizontalTapeWrap(
    parts,
    tapeAY,
    tapeW,
    tapeAThick,
    X_SPINE_ATTACH,
    spineAtTape.bulge,
    spineAtTape.zHalf,
    X_RIGHT,
    HALF_T,
    SPINE_SEGS,
    palette.ribbonA
  );

  // Vertical tape wrap (360° around front, top, back, bottom; clear of front-face, paperclip & tab)
  addVerticalTapeWrap(
    parts,
    tapeBX,
    tapeW,
    tapeBThick,
    0.0,
    H_BODY,
    HALF_T,
    palette.ribbonB
  );

  // Flush rear tape cross-tuck pad (360° polish where tapes cross on back cover)
  addFlushPad(parts, tapeW + 0.003, tapeW + 0.003, 0.0012, tapeBX, tapeAY, -HALF_T - tapeBThick, -1, tapeRearPad);

  // 11. Understated Flat-Tied Legal Tape Cinch Knot & Tucked Flat-Cut Ends
  const knotBaseZ = HALF_T + tapeBThick;

  // Under-knot horizontal cinch shoulder (slightly wider than the vertical tape)
  addFlatCinchKnot(parts, tapeW + 0.009, tapeW + 0.001, 0.0034, tapeBX, tapeAY, knotBaseZ, tapeKnotUnder);

  // Central flat reef-knot cinch collar (crisp, understated, zero gift-bow loops)
  addFlatCinchKnot(parts, tapeW + 0.0015, tapeW + 0.0055, 0.0056, tapeBX, tapeAY, knotBaseZ + 0.0012, tapeKnotFace);

  // Two short, neatly tucked flat-cut legal tape tails emerging from beneath the cinch knot
  addFlatTapeTail(parts, tapeBX - 0.0038, tapeAY - 0.0065, knotBaseZ + 0.0018, 0.036, 0.0115, 0.0020, -0.34, -0.05, tapeTailA);
  addFlatTapeTail(parts, tapeBX + 0.0035, tapeAY - 0.0065, knotBaseZ + 0.0036, 0.031, 0.0115, 0.0020, 0.24, -0.06, tapeTailB);

  // --- Merge all static geometry, apply 8° backward lean, ground at y = 0, center x & z ---
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());

  merged.rotateX(LEAN_RAD);
  merged.computeBoundingBox();

  const frontFaceMesh = makeNamedFaceQuad('front-face', frontFaceW, frontFaceH, CREAM, material);
  const tabFaceMesh = makeNamedFaceQuad('tab-face', tabFaceW, tabFaceH, CREAM, material);

  const xAxis = new THREE.Vector3(1, 0, 0);
  const frontPos = new THREE.Vector3(frontFaceX, frontFaceY, frontFaceZ).applyAxisAngle(xAxis, LEAN_RAD);
  const tabPos = new THREE.Vector3(tabFaceX, tabFaceY, tabFaceZ).applyAxisAngle(xAxis, LEAN_RAD);

  const bbox = merged.boundingBox;
  const offsetX = -(bbox.min.x + bbox.max.x) / 2;
  const offsetY = -bbox.min.y;
  const offsetZ = -(bbox.min.z + bbox.max.z) / 2;

  merged.translate(offsetX, offsetY, offsetZ);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  const bodyMesh = new THREE.Mesh(merged, material);
  bodyMesh.name = 'case-file-body';

  frontFaceMesh.position.set(frontPos.x + offsetX, frontPos.y + offsetY, frontPos.z + offsetZ);
  frontFaceMesh.rotation.x = LEAN_RAD;

  tabFaceMesh.position.set(tabPos.x + offsetX, tabPos.y + offsetY, tabPos.z + offsetZ);
  tabFaceMesh.rotation.x = LEAN_RAD;

  const root = new THREE.Group();
  root.name = 'case-file';
  root.add(bodyMesh, frontFaceMesh, tabFaceMesh);

  return root;
}

export default createAsset;
