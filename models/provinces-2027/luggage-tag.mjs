import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  swing: { axis: 'x', range: [0, 15] },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'manila',
    options: ['manila', 'cream', 'parcel-red'],
  },
  tag: { type: 'color', default: '#f2b84b' },
  border: { type: 'color', default: '#c9a24a' },
  eyelet: { type: 'color', default: '#e1af0f' },
  string: { type: 'color', default: '#e8e4de' },
};

const COLORWAYS = {
  manila: {
    tag: '#f2b84b',
    border: '#c9a24a',
    eyelet: '#e1af0f',
    string: '#e8e4de',
  },
  cream: {
    tag: '#f9f5ec',
    border: '#e8e4de',
    eyelet: '#c9a24a',
    string: '#7c6a4e',
  },
  'parcel-red': {
    tag: '#b63735',
    border: '#f9f5ec',
    eyelet: '#c9a24a',
    string: '#e8e4de',
  },
};

const LABEL_CREAM = '#f9f5ec';
const EYELET_HOLE_DARK = '#211f1d';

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

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

/**
 * Builds a bevelled annular ring (reinforced paper washer or raised brass grommet)
 * on one side of the card (dir = +1 for +z, -1 for -z). 2 quads per seg = 32 tris.
 */
function buildBevelRing(zBase, dir, outerR, bevelR, innerR, height, hexColor, segs = 8) {
  const pos = [];
  const zTop = zBase + dir * height;

  const pBaseOut = [];
  const pTopOut = [];
  const pTopIn = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pBaseOut.push([ca * outerR, sa * outerR, zBase]);
    pTopOut.push([ca * bevelR, sa * bevelR, zTop]);
    pTopIn.push([ca * innerR, sa * innerR, zTop]);
  }

  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    if (dir > 0) {
      pushQuad(pos, pBaseOut[i], pBaseOut[j], pTopOut[j], pTopOut[i]);
      pushQuad(pos, pTopOut[i], pTopOut[j], pTopIn[j], pTopIn[i]);
    } else {
      pushQuad(pos, pBaseOut[j], pBaseOut[i], pTopOut[i], pTopOut[j]);
      pushQuad(pos, pTopOut[j], pTopOut[i], pTopIn[i], pTopIn[j]);
    }
  }

  return makeTriGeo(pos, hexColor);
}

/**
 * Builds a flat 6-sided dark eyelet hole disc on one face (4 tris).
 */
function buildHoleDisc(zPos, dir, radius, hexColor, segs = 6) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius, zPos]);
  }
  const pos = [];
  for (let i = 1; i < segs - 1; i++) {
    if (dir > 0) {
      pushTri(pos, pts[0], pts[i], pts[i + 1]);
    } else {
      pushTri(pos, pts[0], pts[i + 1], pts[i]);
    }
  }
  return makeTriGeo(pos, hexColor);
}

/**
 * Builds a single mitered, bevelled 4-bar recessed picture-frame bezel (24 tris)
 * framing the `label` named face cleanly on +z.
 */
function buildMiteredBezel(cx, cy, zBase, innerW, innerH, barW, barD, bevelInset, hexColor) {
  const hwIn = innerW * 0.5;
  const hhIn = innerH * 0.5;
  const hwOut = hwIn + barW;
  const hhOut = hhIn + barW;
  const hwTopOut = hwOut - bevelInset;
  const hhTopOut = hhOut - bevelInset;
  const zTop = zBase + barD;
  const zRecess = zBase + 0.0003;

  // 4 corners CCW when viewed from +z: BL, BR, TR, TL
  const rBaseOut = [
    [cx - hwOut, cy - hhOut, zBase],
    [cx + hwOut, cy - hhOut, zBase],
    [cx + hwOut, cy + hhOut, zBase],
    [cx - hwOut, cy + hhOut, zBase],
  ];
  const rTopOut = [
    [cx - hwTopOut, cy - hhTopOut, zTop],
    [cx + hwTopOut, cy - hhTopOut, zTop],
    [cx + hwTopOut, cy + hhTopOut, zTop],
    [cx - hwTopOut, cy + hhTopOut, zTop],
  ];
  const rTopIn = [
    [cx - hwIn, cy - hhIn, zTop],
    [cx + hwIn, cy - hhIn, zTop],
    [cx + hwIn, cy + hhIn, zTop],
    [cx - hwIn, cy + hhIn, zTop],
  ];
  const rBaseIn = [
    [cx - hwIn, cy - hhIn, zRecess],
    [cx + hwIn, cy - hhIn, zRecess],
    [cx + hwIn, cy + hhIn, zRecess],
    [cx - hwIn, cy + hhIn, zRecess],
  ];

  const pos = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // Outer bevel slope
    pushQuad(pos, rBaseOut[i], rBaseOut[j], rTopOut[j], rTopOut[i]);
    // Flat raised top bezel face
    pushQuad(pos, rTopOut[i], rTopOut[j], rTopIn[j], rTopIn[i]);
    // Inner recessed step down to label
    pushQuad(pos, rTopIn[i], rTopIn[j], rBaseIn[j], rBaseIn[i]);
  }
  return makeTriGeo(pos, hexColor);
}

/**
 * Builds a smooth, twist-free closed 5-sided tubular string loop using parallel-transport framing.
 */
function buildStringLoop(points, radius, hexColor) {
  const sides = 5;
  const n = points.length;
  const pts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));

  // Compute smooth tangents at every control point
  const tangents = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    tangents.push(new THREE.Vector3().subVectors(next, prev).normalize());
  }

  // Parallel-transport normal frame along the closed loop
  const normals = [];
  const t0 = tangents[0];
  const initRef = Math.abs(t0.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  let curN = new THREE.Vector3().crossVectors(t0, initRef).normalize();
  normals.push(curN.clone());

  for (let i = 1; i < n; i++) {
    const tPrev = tangents[i - 1];
    const tCur = tangents[i];
    const axis = new THREE.Vector3().crossVectors(tPrev, tCur);
    const axisLen = axis.length();
    if (axisLen > 1e-6) {
      axis.divideScalar(axisLen);
      const angle = Math.acos(THREE.MathUtils.clamp(tPrev.dot(tCur), -1, 1));
      curN = curN.clone().applyAxisAngle(axis, angle).normalize();
    }
    // Re-orthogonalize against tCur
    curN.addScaledVector(tCur, -curN.dot(tCur)).normalize();
    normals.push(curN.clone());
  }

  // Distribute any residual loop-closure twist smoothly around the loop
  const tLast = tangents[n - 1];
  const axisClose = new THREE.Vector3().crossVectors(tLast, t0);
  let closedN = normals[n - 1].clone();
  if (axisClose.length() > 1e-6) {
    axisClose.normalize();
    const angClose = Math.acos(THREE.MathUtils.clamp(tLast.dot(t0), -1, 1));
    closedN.applyAxisAngle(axisClose, angClose).normalize();
  }
  closedN.addScaledVector(t0, -closedN.dot(t0)).normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, normals[0]).normalize();
  const twistErr = Math.atan2(closedN.dot(b0), closedN.dot(normals[0]));

  const rings = [];
  for (let i = 0; i < n; i++) {
    const t = tangents[i];
    const corrAngle = -twistErr * (i / n);
    const nVec = normals[i].clone().applyAxisAngle(t, corrAngle).normalize();
    const bVec = new THREE.Vector3().crossVectors(t, nVec).normalize();

    const ring = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a) * radius;
      const sa = Math.sin(a) * radius;
      ring.push([
        pts[i].x + nVec.x * ca + bVec.x * sa,
        pts[i].y + nVec.y * ca + bVec.y * sa,
        pts[i].z + nVec.z * ca + bVec.z * sa,
      ]);
    }
    rings.push(ring);
  }

  const pos = [];
  for (let i = 0; i < n; i++) {
    const r0 = rings[i];
    const r1 = rings[(i + 1) % n];
    for (let s = 0; s < sides; s++) {
      const nextS = (s + 1) % sides;
      pushQuad(pos, r0[s], r0[nextS], r1[nextS], r1[s]);
    }
  }
  return makeTriGeo(pos, hexColor);
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];

  const tagColor = opts.tag ?? preset.tag;
  const borderColor = opts.border ?? preset.border;
  const eyeletColor = opts.eyelet ?? preset.eyelet;
  const stringColor = opts.string ?? preset.string;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  // Dimensions (metres)
  const tagW = 0.060;
  const tagH = 0.120;
  const tagD = 0.006;
  const clipX = 0.015;
  const clipY = 0.019;
  const botChamfer = 0.003;
  const pivotY = 0.104; // Eyelet center Y in world coords; tag bottom edge at y = 0

  const root = new THREE.Group();
  root.name = 'luggage-tag';

  // --- 1. Clean, untwisted 16-point planar U-looped parcel string (160 tris) ---
  // Lies cleanly in the YZ plane (x=0): passes straight through the eyelet (0, pivotY, 0),
  // arches smoothly out front (+z) and back (-z) clearing the top edge (y=0.120) by 6.5mm+
  // across swing [0, 15 deg], with zero figure-8 or S-twist from any view!
  const stringPts = [
    [0.000, pivotY, 0.0000],       // 0: inside eyelet
    [0.000, 0.1055, 0.0100],       // 1: exits front (+z) cleanly
    [0.000, 0.1185, 0.0138],       // 2: clears front top edge safely (tag at 15deg reaches +0.0070)
    [0.000, 0.1380, 0.0155],       // 3: front leg rising
    [0.000, 0.1610, 0.0152],       // 4: front mid-loop
    [0.000, 0.1830, 0.0128],       // 5: front upper arch
    [0.000, 0.2000, 0.0085],       // 6: near front crown
    [0.000, 0.2095, 0.0036],       // 7: front crown
    [0.000, 0.2120, 0.0000],       // 8: top apex
    [0.000, 0.2095, -0.0036],      // 9: back crown
    [0.000, 0.2000, -0.0085],      // 10: near back crown
    [0.000, 0.1830, -0.0128],      // 11: back upper arch
    [0.000, 0.1610, -0.0152],      // 12: back mid-loop
    [0.000, 0.1380, -0.0155],      // 13: back leg descending
    [0.000, 0.1185, -0.0138],      // 14: clears back top edge safely
    [0.000, 0.1055, -0.0100],      // 15: enters back (-z) cleanly
  ];

  const stringGeo = buildStringLoop(stringPts, 0.0018, stringColor);
  const stringMesh = new THREE.Mesh(stringGeo, material);
  stringMesh.name = 'tag-string';
  stringMesh.castShadow = true;
  stringMesh.receiveShadow = true;
  root.add(stringMesh);

  // --- 2. Swinging tag assembly (pivots at eyelet center (0, pivotY, 0)) ---
  const swingGroup = new THREE.Group();
  swingGroup.name = 'swing';
  swingGroup.position.set(0, pivotY, 0);
  root.add(swingGroup);

  const tagParts = [];

  // Clipped-top chamfered card body (8-vertex shape with crisp bevels -> 60 tris)
  const yBot = -pivotY;
  const yTop = tagH - pivotY;
  const hw = tagW * 0.5;
  const bevel = 0.0013;
  const innerD = tagD - bevel * 2;

  const shape = new THREE.Shape();
  shape.moveTo(-(hw - bevel - botChamfer), yBot + bevel);
  shape.lineTo(hw - bevel - botChamfer, yBot + bevel);
  shape.lineTo(hw - bevel, yBot + bevel + botChamfer);
  shape.lineTo(hw - bevel, yTop - clipY);
  shape.lineTo(hw - clipX, yTop - bevel);
  shape.lineTo(-(hw - clipX), yTop - bevel);
  shape.lineTo(-(hw - bevel), yTop - clipY);
  shape.lineTo(-(hw - bevel), yBot + bevel + botChamfer);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  bodyGeo.translate(0, 0, -innerD * 0.5);
  tagParts.push(paintGeometry(bodyGeo, tagColor));
  bodyGeo.dispose();

  // Reinforced paper eyelet washer + raised brass grommet ring on front (+z) and back (-z)
  const zFront = tagD * 0.5;
  const zBack = -tagD * 0.5;

  // Reinforced paper washers (borderColor, 64 tris total)
  tagParts.push(buildBevelRing(zFront, 1, 0.0114, 0.0108, 0.0070, 0.0009, borderColor, 8));
  tagParts.push(buildBevelRing(zBack, -1, 0.0114, 0.0108, 0.0070, 0.0009, borderColor, 8));

  // Raised brass grommet rings (eyeletColor, 64 tris total)
  tagParts.push(buildBevelRing(zFront + 0.0007, 1, 0.0076, 0.0067, 0.0038, 0.0020, eyeletColor, 8));
  tagParts.push(buildBevelRing(zBack - 0.0007, -1, 0.0076, 0.0067, 0.0038, 0.0020, eyeletColor, 8));

  // Dark recessed center eyelet hole discs (8 tris total)
  tagParts.push(buildHoleDisc(zFront + 0.0014, 1, 0.0040, EYELET_HOLE_DARK, 6));
  tagParts.push(buildHoleDisc(zBack - 0.0014, -1, 0.0040, EYELET_HOLE_DARK, 6));

  // Richer mitered bevelled 4-bar recessed bezel around `label` (24 tris)
  const labelW = 0.048;
  const labelH = 0.075;
  const barW = 0.0038;
  const barD = 0.0026;
  const labelCenterY = yBot + 0.0042 + barW + labelH * 0.5;
  tagParts.push(
    buildMiteredBezel(0, labelCenterY, zFront, labelW, labelH, barW, barD, 0.0011, borderColor)
  );

  const tagMerged = mergeGeometries(tagParts, false);
  for (const p of tagParts) p.dispose();
  const tagMesh = new THREE.Mesh(tagMerged, material);
  tagMesh.name = 'tag-body';
  tagMesh.castShadow = true;
  tagMesh.receiveShadow = true;
  swingGroup.add(tagMesh);

  // Named face: `label` (0.048 x 0.075 m, 2-tri UV [0..1], +z, plain cream)
  const labelFace = makeNamedFaceQuad('label', labelW, labelH, LABEL_CREAM, material);
  labelFace.position.set(0, labelCenterY, zFront + 0.0005);
  swingGroup.add(labelFace);

  // Ensure exact minY = 0 in rest pose
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(root);
  if (Math.abs(bb.min.y) > 1e-6) {
    root.position.y -= bb.min.y;
  }

  return root;
}

export default createAsset;
