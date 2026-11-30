import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  leafLeft: { axis: 'y', range: [0, 80] },
  leafRight: { axis: 'y', range: [0, -80] },
  paddles: { axis: 'y', range: [0, 0.12], type: 'slide' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'canton',
    options: ['canton', 'weathered', 'race-day'],
  },
  stone: { type: 'color', default: '#e8e4de' },
  coping: { type: 'color', default: '#8a7d6e' },
  timber: { type: 'color', default: '#574836' },
  beam: { type: 'color', default: '#f9f5ec' },
  gear: { type: 'color', default: '#2a3f8f' },
  // Wing walls at both ends of the chamber, each side, out to the banks (metres past the chamber's outer face);
  // 0 for none. `wingStyle`: 'straight' runs them square across the water, 'splayed' angles them out from the chamber.
  wings: { type: 'number', default: 0, min: 0, max: 3 },
  wingStyle: { type: 'choice', default: 'splayed', options: ['straight', 'splayed'] },
  // Each wing's own length where the banks differ (-1: `wings`). Up = the +z end, left = -x.
  wingUpLeft: { type: 'number', default: -1, min: -1, max: 3 },
  wingUpRight: { type: 'number', default: -1, min: -1, max: 3 },
  wingDownLeft: { type: 'number', default: -1, min: -1, max: 3 },
  wingDownRight: { type: 'number', default: -1, min: -1, max: 3 },
};

const COLORWAYS = {
  canton: {
    stone: '#e8e4de',
    coping: '#8a7d6e',
    timber: '#574836',
    timberLight: '#695843',
    timberAccent: '#46392a',
    beam: '#f9f5ec',
    gear: '#2a3f8f',
    beamEnd: '#211f1d',
    bollards: '#33312f',
    iron: '#33312f',
  },
  weathered: {
    stone: '#c9c1b4',
    coping: '#7c7163',
    timber: '#7c6a4e',
    timberLight: '#8e7b5d',
    timberAccent: '#63543e',
    beam: '#e8e4de',
    gear: '#33312f',
    beamEnd: '#211f1d',
    bollards: '#33312f',
    iron: '#33312f',
  },
  'race-day': {
    stone: '#e8e4de',
    coping: '#8a7d6e',
    timber: '#574836',
    timberLight: '#695843',
    timberAccent: '#46392a',
    beam: '#f9f5ec',
    gear: '#e8a825',
    beamEnd: '#e8a825',
    bollards: '#33312f',
    iron: '#33312f',
  },
};

// Face bitmask for addBoxMasked: +x, -x, +y, -y, +z, -z
const F_PX = 1;
const F_NX = 2;
const F_PY = 4;
const F_NY = 8;
const F_PZ = 16;
const F_NZ = 32;
const F_ALL = 63;

function shadeHex(hex, factor) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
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

/**
 * Builds an axis-aligned box keeping only faces specified by `mask`,
 * reclaiming triangles on buried/grounded/internal faces.
 */
function makeMaskedBox(w, h, d, mask = F_ALL) {
  const hx = w / 2;
  const hy = h / 2;
  const hz = d / 2;
  const v = [];
  const quad = (a, b, c, e) => {
    v.push(...a, ...b, ...c, ...a, ...c, ...e);
  };
  if (mask & F_PX) quad([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]);
  if (mask & F_NX) quad([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]);
  if (mask & F_PY) quad([-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]);
  if (mask & F_NY) quad([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]);
  if (mask & F_PZ) quad([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]);
  if (mask & F_NZ) quad([hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Strips upward- and/or downward-facing cap triangles from an extruded vertical prism.
 */
function filterVerticalCaps(geometry, omitBottom = false, omitTop = false) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const pos = g.attributes.position;
  const out = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac).normalize();
    if (omitBottom && n.y < -0.9) continue;
    if (omitTop && n.y > 0.9) continue;
    out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  const res = new THREE.BufferGeometry();
  res.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  res.computeVertexNormals();
  return res;
}

function makeCollector() {
  const geos = [];
  return {
    geos,
    add(geo, hexColor) {
      geos.push(paintGeometry(geo, hexColor));
    },
    addBox(w, h, d, x, y, z, hexColor, rotY = 0, rotZ = 0, mask = F_ALL) {
      const geo = makeMaskedBox(w, h, d, mask);
      if (rotZ !== 0) geo.rotateZ(rotZ);
      if (rotY !== 0) geo.rotateY(rotY);
      geo.translate(x, y, z);
      geos.push(paintGeometry(geo, hexColor));
    },
    addCyl(rTop, rBot, h, segs, x, y, z, hexColor, openEnded = false, rotY = 0) {
      const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, openEnded);
      if (rotY !== 0) geo.rotateY(rotY);
      geo.translate(x, y, z);
      geos.push(paintGeometry(geo, hexColor));
    },
    buildMesh(material, name) {
      const merged = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(merged, material);
      if (name) mesh.name = name;
      return mesh;
    },
  };
}

/**
 * Extrudes an 8-point chamber wall profile (in XZ plane, `pts` = [[x, z], ...])
 * vertically from y = 0 to y = h.
 */
function makeWallCourse(pts, h, omitBottom = true, omitTop = false) {
  const shape = new THREE.Shape();
  // Shape (x, y_s) maps to world (x, y_world, -y_s) after rotateX(-PI/2)
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], -pts[i][1]);
  }
  shape.closePath();

  const raw = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
    curveSegments: 1,
  });
  raw.rotateX(-Math.PI / 2);
  return omitBottom || omitTop ? filterVerticalCaps(raw, omitBottom, omitTop) : raw;
}

/**
 * 4-triangle square pyramid grounded at y = 0 (open bottom) for crisp iron bolt studs.
 */
function makeBoltStud(halfW, h, x, y, z) {
  const top = [x, y + h, z];
  const fl = [x - halfW, y, z + halfW];
  const fr = [x + halfW, y, z + halfW];
  const br = [x + halfW, y, z - halfW];
  const bl = [x - halfW, y, z - halfW];
  const verts = [
    ...fl, ...fr, ...top,
    ...fr, ...br, ...top,
    ...br, ...bl, ...top,
    ...bl, ...fl, ...top,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 12-triangle tapered hexahedron along X (requires x0 < x1).
 * Set omitLeft/omitRight to skip buried internal end caps.
 */
function makeTaperedBeam(x0, x1, yBot0, yTop0, halfZ0, yBot1, yTop1, halfZ1, omitLeft = false, omitRight = false) {
  const LBF = [x0, yBot0, halfZ0];
  const LBB = [x0, yBot0, -halfZ0];
  const LTF = [x0, yTop0, halfZ0];
  const LTB = [x0, yTop0, -halfZ0];
  const RBF = [x1, yBot1, halfZ1];
  const RBB = [x1, yBot1, -halfZ1];
  const RTF = [x1, yTop1, halfZ1];
  const RTB = [x1, yTop1, -halfZ1];

  const verts = [
    ...LBF, ...RBF, ...RTF, ...LBF, ...RTF, ...LTF, // +z
    ...RBB, ...LBB, ...LTB, ...RBB, ...LTB, ...RTB, // -z
    ...LTF, ...RTF, ...RTB, ...LTF, ...RTB, ...LTB, // +y
    ...LBB, ...RBB, ...RBF, ...LBB, ...RBF, ...LBF, // -y
  ];
  if (!omitRight) verts.push(...RBF, ...RBB, ...RTB, ...RBF, ...RTB, ...RTF); // +x
  if (!omitLeft) verts.push(...LBB, ...LBF, ...LTF, ...LBB, ...LTF, ...LTB); // -x
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Seamless solid V-chevron stone mitre sill grounded at y = 0..h (open bottom).
 */
function makeMitreSill(halfSpanX, zEndFront, zEndBack, zApexFront, zApexBack, h) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfSpanX, -zEndFront);
  shape.lineTo(0, -zApexFront);
  shape.lineTo(halfSpanX, -zEndFront);
  shape.lineTo(halfSpanX, -zEndBack);
  shape.lineTo(0, -zApexBack);
  shape.lineTo(-halfSpanX, -zEndBack);
  shape.closePath();

  const raw = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
    curveSegments: 1,
  });
  raw.rotateX(-Math.PI / 2);
  return filterVerticalCaps(raw, true, false);
}

/**
 * 4-bar recessed bezel frame omitting hidden back faces (-z) and vertical bar end caps.
 */
function addBezelFrame(col, cx, cy, zBack, outerW, outerH, barW, depth, colorHex) {
  const zCenter = zBack + depth / 2;
  const innerH = outerH - barW * 2;
  const hMask = F_ALL & ~F_NZ;
  const vMask = F_ALL & ~(F_NZ | F_PY | F_NY);
  col.addBox(outerW, barW, depth, cx, cy + outerH / 2 - barW / 2, zCenter, colorHex, 0, 0, hMask);
  col.addBox(outerW, barW, depth, cx, cy - outerH / 2 + barW / 2, zCenter, colorHex, 0, 0, hMask);
  col.addBox(barW, innerH, depth, cx - outerW / 2 + barW / 2, cy, zCenter, colorHex, 0, 0, vMask);
  col.addBox(barW, innerH, depth, cx + outerW / 2 - barW / 2, cy, zCenter, colorHex, 0, 0, vMask);
}

/**
 * Builds one stepped stone chamber wall (side = -1 left bank, +1 right bank)
 * with darkened waterline plinth, hollow quoin recess, coping overhang,
 * forged iron heel-post anchor collar & V-straps, timber rubbing fenders,
 * and a cast-iron mushroom mooring bollard.
 */
function buildChamberWall(col, side, palette) {
  const wallPts = (xOut, xUp, xQuoin, xDn, zUp, zDn) => {
    const raw = [
      [side * xOut, zUp],
      [side * xUp, zUp],
      [side * xUp, 0.37],
      [side * xQuoin, 0.32],
      [side * xQuoin, 0.24],
      [side * xDn, 0.17],
      [side * xDn, zDn],
      [side * xOut, zDn],
    ];
    // Preserve CCW winding in shape coordinates when mirroring to side = -1
    return side > 0 ? raw : raw.slice().reverse();
  };

  // 1. Darkened damp waterline masonry plinth (y = 0.00 .. 0.16)
  const plinth = makeWallCourse(wallPts(1.795, 1.16, 1.215, 1.28, 1.215, -1.215), 0.16, true, false);
  col.add(plinth, palette.waterline);

  // 2. Lighter dressed stone ashlar wall body (y = 0.16 .. 0.30, top hidden under coping)
  const ashlar = makeWallCourse(wallPts(1.78, 1.16, 1.215, 1.28, 1.20, -1.20), 0.14, true, true);
  ashlar.translate(0, 0.16, 0);
  col.add(ashlar, palette.stone);

  // Outer towpath masonry buttress relief block (360° detail)
  const buttressMask = F_ALL & ~(F_NY | (side > 0 ? F_NX : F_PX));
  col.addBox(0.05, 0.19, 0.56, side * 1.795, 0.195, -0.52, palette.coping, 0, 0, buttressMask);

  // 3. Overhanging chamfered coping stones (y = 0.30 .. 0.36, omit buried bottom cap)
  const coping = makeWallCourse(wallPts(1.805, 1.14, 1.21, 1.26, 1.22, -1.22), 0.06, true, false);
  coping.translate(0, 0.30, 0);
  col.add(coping, palette.coping);

  // 4. Upstream coping plinth/pier at +z end (y = 0.36 .. 0.635, z = +0.98 .. +1.20)
  const pierW = 0.56;
  const pierD = 0.22;
  const pierCx = side * 1.47;
  const pierCz = 1.09;
  col.addBox(pierW, 0.23, pierD, pierCx, 0.475, pierCz, palette.stone, 0, 0, F_ALL & ~(F_PY | F_NY));
  col.addBox(pierW + 0.04, 0.045, pierD + 0.04, pierCx, 0.6125, pierCz, palette.coping, 0, 0, F_ALL & ~F_NY);

  // 5. Hollow-quoin wrought-iron heel-post anchor collar & V-anchor straps bolted into coping
  // Collar hugs the bank side of the cylindrical heel post (pivot at side*1.12, z=0.28)
  col.addBox(0.09, 0.046, 0.165, side * 1.20, 0.383, 0.28, palette.iron, 0, 0, F_ALL & ~F_NY);

  // Two V-shaped iron anchor straps bolted back onto the stone coping
  const strapLen = 0.35;
  const strapAngle = 0.46; // ~26.4° V spread
  const strapMask = F_ALL & ~(F_NY | (side > 0 ? F_NX : F_PX));
  for (const sgn of [-1, 1]) {
    const rotY = -side * sgn * strapAngle;
    const sx = side * 1.37;
    const sz = 0.28 + sgn * 0.085;
    col.addBox(strapLen, 0.026, 0.046, sx, 0.373, sz, palette.iron, rotY, 0, strapMask);
    // Chunky iron anchor bolt stud at outer strap end (4-tri pyramid)
    const bx = side * 1.50;
    const bz = 0.28 + sgn * 0.15;
    col.add(makeBoltStud(0.020, 0.024, bx, 0.386, bz), palette.iron);
  }

  // 6. Vertical timber rubbing fender beams along inner chamber wall (boats don't scrape stone)
  const fenderMask = F_ALL & ~(F_PY | F_NY | (side > 0 ? F_PX : F_NX));
  // Two downstream chamber fenders (clear of open ±80° gate leaves)
  col.addBox(0.032, 0.27, 0.068, side * 1.264, 0.165, -0.38, palette.timberAccent, 0, 0, fenderMask);
  col.addBox(0.032, 0.27, 0.068, side * 1.264, 0.165, -0.94, palette.timberAccent, 0, 0, fenderMask);
  // One upstream chamber fender (clear of closed gate)
  col.addBox(0.032, 0.27, 0.068, side * 1.144, 0.165, 0.86, palette.timberAccent, 0, 0, fenderMask);

  // 7. Classic cast-iron mushroom-head mooring bollard on downstream coping (clear of beam swing)
  const bx = side * 1.52;
  const bz = -0.82;
  // Bolted square base flange
  col.addBox(0.185, 0.026, 0.185, bx, 0.373, bz, palette.bollards, 0, 0, F_ALL & ~F_NY);
  // Slender tapered rope stem
  col.addCyl(0.056, 0.074, 0.21, 6, bx, 0.491, bz, palette.bollards, true);
  // Overhanging mushroom cap (flared underside + domed top; strip touching internal caps)
  const capLower = filterVerticalCaps(new THREE.CylinderGeometry(0.104, 0.092, 0.052, 6, 1, false), false, true);
  capLower.translate(bx, 0.622, bz);
  col.add(capLower, palette.bollards);
  const capDome = filterVerticalCaps(new THREE.CylinderGeometry(0.064, 0.104, 0.028, 6, 1, false), true, false);
  capDome.translate(bx, 0.662, bz);
  col.add(capDome, palette.bollards);
}

/**
 * Builds one mitre gate leaf in its local hinge frame (origin at heel post pivot).
 * side = -1 for leafLeft (extends +x, +z; beam extends -x, -z)
 * side = +1 for leafRight (extends -x, +z; beam extends +x, -z)
 */
function buildGateLeaf(side, mitreAngleRad, leafLength, beamOutLength, palette, material) {
  const dir = -side; // +1 for left leaf (points +x), -1 for right leaf (points -x)
  const col = makeCollector();
  const rotY = -dir * mitreAngleRad;

  function addLeafBox(lenS, h, thickT, sCenter, yCenter, tCenter, hexColor, tiltZ = 0, mask = F_ALL) {
    const geo = makeMaskedBox(lenS, h, thickT, mask);
    if (tiltZ !== 0) geo.rotateZ(dir * tiltZ);
    geo.translate(dir * sCenter, yCenter, tCenter);
    geo.rotateY(rotY);
    col.add(geo, hexColor);
  }

  function addLeafOpenPost(size, h, sCenter, yCenter, tCenter, hexColor) {
    const r = size * Math.SQRT1_2;
    const geo = new THREE.CylinderGeometry(r, r, h, 4, 1, true);
    geo.rotateY(Math.PI / 4);
    geo.translate(dir * sCenter, yCenter, tCenter);
    geo.rotateY(rotY);
    col.add(geo, hexColor);
  }

  // 1. Cylindrical/hexagonal oak heel post at pivot (0, y, 0), seated inside the stone hollow quoin
  col.addCyl(0.072, 0.072, 1.32, 6, 0, 0.72, 0, palette.timber, true, rotY);
  // Heavy dark iron heel-post hinge strap binding heel post to balance beam
  col.addBox(0.156, 0.075, 0.156, 0, 1.342, 0, palette.iron, rotY, 0, F_ALL & ~F_PY);

  // 2. Mitre post at s = leafLength - 0.05 + dark iron mitre-post hinge strap
  const mitreS = leafLength - 0.05;
  addLeafBox(0.10, 1.32, 0.115, mitreS, 0.72, 0, palette.timber, 0, F_ALL & ~F_PY);
  addLeafBox(0.12, 0.065, 0.132, mitreS, 1.348, 0, palette.iron, 0, F_ALL & ~F_PY);

  // 3. Alternating timber plank bays (3 vertical bays; start inside heel post so zero daylight sliver)
  const plankStart = 0.052;
  const plankSpan = leafLength - 0.12;
  const bayW = plankSpan / 3;
  const bay0S = plankStart + bayW * 0.5;
  const plankMask = F_PZ | F_NZ | F_NY;
  addLeafBox(bayW + 0.002, 1.30, 0.074, bay0S, 0.73, 0, palette.timber, 0, plankMask);
  addLeafBox(bayW + 0.002, 1.30, 0.074, bay0S + bayW, 0.73, 0, palette.timberLight, 0, plankMask);
  addLeafBox(bayW + 0.002, 1.30, 0.074, bay0S + bayW * 2, 0.73, 0, palette.timber, 0, plankMask);

  // 4. Two chunky horizontal cross-beams + proud diagonal timber brace (ends butt into posts)
  const braceLen = leafLength - 0.10;
  const braceS = leafLength * 0.5;
  const braceMask = F_ALL & ~(F_PX | F_NX);
  addLeafBox(braceLen, 0.125, 0.122, braceS, 0.24, 0, palette.timberAccent, 0, braceMask);
  addLeafBox(braceLen, 0.125, 0.122, braceS, 0.86, 0, palette.timberAccent, 0, braceMask);

  // Diagonal strut from lower heel corner up to upper mitre corner
  const diagDs = 0.82;
  const diagDy = 0.88;
  const diagLen = Math.hypot(diagDs, diagDy);
  const diagAngle = Math.atan2(diagDy, diagDs);
  addLeafBox(diagLen, 0.085, 0.108, 0.54, 0.70, 0, palette.timberAccent, diagAngle, braceMask);

  // Lower sluice paddle shutter + horizontal iron slide-frame bar (upstream +t face)
  addLeafBox(0.24, 0.28, 0.038, 0.54, 0.42, 0.054, palette.iron, 0, F_ALL & ~(F_NZ | F_PY));
  addLeafBox(0.30, 0.042, 0.046, 0.54, 0.57, 0.056, palette.iron, 0, F_ALL & ~(F_NZ | F_NY));

  // 5. Iconic tapered WHITE BALANCE BEAM across top of leaf, flaring toward heavy counterweight end
  // Underside strictly y = 1.380m (>= 1.02m above the 0.36m coping!)
  const beamInEnd = leafLength - 0.04;
  const tipLen = 0.25;
  const whiteOutEnd = -beamOutLength + tipLen;
  const beamOutTip = -beamOutLength;

  const addTaperedSegment = (sA, hA, wA, sB, hB, wB, hexColor, omitA = false, omitB = false) => {
    const xA = dir * sA;
    const xB = dir * sB;
    const geo =
      xA < xB
        ? makeTaperedBeam(xA, xB, 1.38, 1.38 + hA, wA / 2, 1.38, 1.38 + hB, wB / 2, omitA, omitB)
        : makeTaperedBeam(xB, xA, 1.38, 1.38 + hB, wB / 2, 1.38, 1.38 + hA, wA / 2, omitB, omitA);
    geo.rotateY(rotY);
    col.add(geo, hexColor);
  };

  // White balance beam (omit internal end cap at counterweight junction)
  addTaperedSegment(beamInEnd, 0.115, 0.125, whiteOutEnd, 0.155, 0.185, palette.beam, false, true);
  // Iron reinforcement end-band collar right at counterweight junction (proud for zero z-fighting)
  addLeafBox(0.038, 0.168, 0.200, whiteOutEnd + 0.012, 1.462, 0, palette.iron, 0, F_ALL & ~(F_PX | F_NX));
  // Bold dark (or race-day cab-yellow) counterweight tip (omit internal end cap at white beam junction)
  addTaperedSegment(whiteOutEnd, 0.155, 0.185, beamOutTip, 0.175, 0.215, palette.beamEnd, true, false);

  // 6. Narrow timber walkboard & iron stanchion handrail along downstream (-t) top edge of leaf
  const walkS = leafLength * 0.52;
  const walkLen = leafLength - 0.16;
  addLeafBox(walkLen, 0.04, 0.15, walkS, 1.29, -0.11, palette.timber, 0, F_ALL & ~F_PZ);
  addLeafOpenPost(0.032, 0.26, 0.22, 1.44, -0.17, palette.iron);
  addLeafOpenPost(0.032, 0.26, leafLength - 0.14, 1.44, -0.17, palette.iron);
  addLeafBox(walkLen - 0.06, 0.032, 0.032, walkS, 1.56, -0.17, palette.iron);

  // 7. Cast-iron paddle ratchet post mounted COAXIALLY atop the heel-post pivot
  // Seated solidly on sloped beam top (y = 1.514..1.594) with a stepped gear cap & side windlass spindle boss
  col.addBox(0.148, 0.072, 0.148, 0, 1.550, 0, palette.gear, rotY, 0, F_ALL & ~F_NY);
  // Protruding cast-iron windlass spindle boss on upstream (+t) face
  addLeafBox(0.056, 0.054, 0.068, 0, 1.554, 0.095, palette.iron, 0, F_ALL & ~F_NZ);
  // Ratchet pawl collar atop gear box
  col.addBox(0.096, 0.022, 0.096, 0, 1.594, 0, palette.iron, rotY, 0, F_ALL & ~F_NY);

  const group = new THREE.Group();
  group.name = side < 0 ? 'leafLeft' : 'leafRight';
  group.add(col.buildMesh(material, `${group.name}-mesh`));
  return group;
}

export function createAsset(opts = {}) {
  const colorwayName = opts.colorway && COLORWAYS[opts.colorway] ? opts.colorway : 'canton';
  const base = COLORWAYS[colorwayName];
  const copingColor = opts.coping ?? base.coping;
  const timberColor = opts.timber ?? base.timber;
  const palette = {
    stone: opts.stone ?? base.stone,
    coping: copingColor,
    waterline: shadeHex(copingColor, 0.72),
    timber: timberColor,
    timberLight: opts.timber ? shadeHex(timberColor, 1.18) : base.timberLight,
    timberAccent: opts.timber ? shadeHex(timberColor, 0.82) : base.timberAccent,
    beam: opts.beam ?? base.beam,
    gear: opts.gear ?? base.gear,
    beamEnd: base.beamEnd,
    bollards: base.bollards,
    iron: base.iron,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'canal-lock';

  // --- Static masonry: left & right chamber walls, seamless V-chevron mitre sill, sign bezel ---
  const staticCol = makeCollector();
  buildChamberWall(staticCol, -1, palette);
  buildChamberWall(staticCol, 1, palette);

  const X_PIVOT = 1.12;
  const Z_PIVOT = 0.28;
  const MITRE_DEG = 12;
  const MITRE_RAD = (MITRE_DEG * Math.PI) / 180;
  const LEAF_LEN = 1.135;
  const BEAM_OUT = 0.74;

  // Seamless solid V-chevron stone mitre sill grounded at y = 0.000..0.055
  const sillGeo = makeMitreSill(1.22, 0.37, 0.17, 0.61, 0.41, 0.055);
  staticCol.add(sillGeo, palette.waterline);

  // 4-bar recessed bezel on the +z face of the left coping pier for sign-face (0.40m x 0.20m)
  const signCx = -1.47;
  const signCy = 0.475;
  const signZFront = 1.20;
  const signW = 0.40;
  const signH = 0.20;
  const bezelBar = 0.024;
  const bezelDepth = 0.026;
  addBezelFrame(
    staticCol,
    signCx,
    signCy,
    signZFront,
    signW + bezelBar * 2,
    signH + bezelBar * 2,
    bezelBar,
    bezelDepth,
    palette.iron
  );

  // Wing walls, out from each end of the chamber to the banks, in the chamber's own courses
  const wings = Math.max(0, Math.min(3, Number(opts.wings) || 0));
  const wingOf = (side, end) => {
    const own = Number(opts[`wing${end > 0 ? 'Up' : 'Down'}${side < 0 ? 'Left' : 'Right'}`]);
    return Math.max(0, Math.min(3, Number.isFinite(own) && own >= 0 ? own : wings));
  };
  const splay = opts.wingStyle !== 'straight';
  const T = 0.24;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const length = wingOf(side, end);
      if (!(length > 0)) continue;
      const angle = splay ? Math.PI / 4 : 0;
      const dx = side * Math.cos(angle);
      const dz = end * Math.sin(angle);
      const x0 = side * 1.72;
      const z0 = end * (1.22 - T / 2);
      const cx = x0 + (dx * length) / 2;
      const cz = z0 + (dz * length) / 2;
      const rotY = -Math.atan2(dz, dx);
      const len = length + 0.16;
      staticCol.addBox(len, 0.16, T, cx, 0.08, cz, palette.waterline, rotY, 0, F_ALL & ~F_NY);
      staticCol.addBox(len, 0.14, T * 0.94, cx, 0.23, cz, palette.stone, rotY, 0, F_ALL & ~(F_NY | F_PY));
      staticCol.addBox(len + 0.02, 0.06, T + 0.04, cx, 0.33, cz, palette.coping, rotY, 0, F_ALL);
    }
  }

  root.add(staticCol.buildMesh(material, 'chamber-walls'));

  // Standalone named face: sign-face (2-tri quad, 0.40m x 0.20m, UVs 0..1, facing +z)
  const signFace = makeNamedFaceQuad('sign-face', signW, signH, '#f9f5ec', material);
  signFace.position.set(signCx, signCy, signZFront + 0.004);
  root.add(signFace);

  // --- Moving mitre gates: leafLeft & leafRight ---
  const leafLeft = buildGateLeaf(-1, MITRE_RAD, LEAF_LEN, BEAM_OUT, palette, material);
  leafLeft.position.set(-X_PIVOT, 0, Z_PIVOT);
  root.add(leafLeft);

  const leafRight = buildGateLeaf(1, MITRE_RAD, LEAF_LEN, BEAM_OUT, palette, material);
  leafRight.position.set(X_PIVOT, 0, Z_PIVOT);
  root.add(leafRight);

  // --- Sliding paddle spindles: coaxial with heel-post pivots so they stay seated even when gates open ±80°! ---
  const paddlesCol = makeCollector();
  const spindleR = 0.044 * Math.SQRT1_2;
  for (const [sx, sz, rot] of [
    [-X_PIVOT, Z_PIVOT, -MITRE_RAD],
    [X_PIVOT, Z_PIVOT, MITRE_RAD],
  ]) {
    // Square ratchet rack shaft (y = 1.40..1.605 at rest; lifts cleanly to 1.52..1.725 at +0.12m)
    paddlesCol.addCyl(spindleR, spindleR, 0.205, 4, sx, 1.5025, sz, palette.iron, true, rot + Math.PI / 4);
    // Chunky top cap / lifting head
    paddlesCol.addBox(0.068, 0.026, 0.068, sx, 1.615, sz, palette.gear, rot, 0, F_ALL & ~F_NY);
  }

  const paddlesGroup = new THREE.Group();
  paddlesGroup.name = 'paddles';
  paddlesGroup.add(paddlesCol.buildMesh(material, 'paddle-spindles'));
  root.add(paddlesGroup);

  return root;
}

export default createAsset;
