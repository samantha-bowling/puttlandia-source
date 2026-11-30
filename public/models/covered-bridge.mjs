import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'barn',
    options: ['barn', 'painted', 'weathered'],
  },
  walls: { type: 'color', default: '#b63735' },
  trim: { type: 'color', default: '#f9f5ec' },
  roof: { type: 'color', default: '#33312f' },
  arch: { type: 'color', default: '#e8e4de' },
  lanterns: { type: 'boolean', default: true },
};

const COLORWAYS = {
  barn: {
    walls: '#b63735',
    trim: '#f9f5ec',
    roof: '#33312f',
    arch: '#e8e4de',
    wood: '#7c6a4e',
    woodDark: '#574836',
    foliage: '#4f7342',
    flowerA: '#f9f5ec',
    flowerB: '#e8a825',
  },
  painted: {
    walls: '#f9f5ec',
    trim: '#5f8a4a',
    roof: '#33312f',
    arch: '#e8e4de',
    wood: '#7c6a4e',
    woodDark: '#574836',
    foliage: '#4d7240',
    flowerA: '#c94c46',
    flowerB: '#e8a825',
  },
  weathered: {
    walls: '#a8a69e',
    trim: '#dbd5c9',
    roof: '#525659',
    arch: '#c9c1b4',
    wood: '#7e7669',
    woodDark: '#5c554b',
    foliage: '#5d7252',
    flowerA: '#e4ddd0',
    flowerB: '#cfa14b',
  },
};

// Face bitmasks for hidden-face culling
const F_PX = 1;
const F_NX = 2;
const F_PY = 4;
const F_NY = 8;
const F_PZ = 16;
const F_NZ = 32;
const F_ALL = 63;

function shadeHex(hex, deltaL = 0, deltaS = 0) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  hsl.l = THREE.MathUtils.clamp(hsl.l + deltaL, 0.04, 0.96);
  hsl.s = THREE.MathUtils.clamp(hsl.s + deltaS, 0, 1);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
}

function finalizePart(rawGeo, colorInput) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');
  if (geo.getAttribute('normal')) geo.deleteAttribute('normal');
  geo.computeVertexNormals();

  const color = colorInput instanceof THREE.Color ? colorInput : new THREE.Color(colorInput);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function makeTriGeo(tris) {
  const positions = new Float32Array(tris.length * 9);
  let k = 0;
  for (const [a, b, c] of tris) {
    positions[k++] = a[0]; positions[k++] = a[1]; positions[k++] = a[2];
    positions[k++] = b[0]; positions[k++] = b[1]; positions[k++] = b[2];
    positions[k++] = c[0]; positions[k++] = c[1]; positions[k++] = c[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geo;
}

function makeHexahedron(verts, mask = F_ALL) {
  const faces = [];
  if (mask & F_PZ) { faces.push([4, 5, 6], [4, 6, 7]); }
  if (mask & F_NZ) { faces.push([1, 0, 3], [1, 3, 2]); }
  if (mask & F_PX) { faces.push([5, 1, 2], [5, 2, 6]); }
  if (mask & F_NX) { faces.push([0, 4, 7], [0, 7, 3]); }
  if (mask & F_PY) { faces.push([7, 6, 2], [7, 2, 3]); }
  if (mask & F_NY) { faces.push([0, 1, 5], [0, 5, 4]); }

  const positions = new Float32Array(faces.length * 9);
  let k = 0;
  for (const [a, b, c] of faces) {
    const va = verts[a];
    const vb = verts[b];
    const vc = verts[c];
    positions[k++] = va[0]; positions[k++] = va[1]; positions[k++] = va[2];
    positions[k++] = vb[0]; positions[k++] = vb[1]; positions[k++] = vb[2];
    positions[k++] = vc[0]; positions[k++] = vc[1]; positions[k++] = vc[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geo;
}

function addBox(parts, w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0, mask = F_ALL) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const verts = [
    [-hw, -hh, -hd],
    [ hw, -hh, -hd],
    [ hw,  hh, -hd],
    [-hw,  hh, -hd],
    [-hw, -hh,  hd],
    [ hw, -hh,  hd],
    [ hw,  hh,  hd],
    [-hw,  hh,  hd],
  ];
  const g = makeHexahedron(verts, mask);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  parts.push(finalizePart(g, color));
}

function addBeamBetween(parts, p0, p1, thicknessY, depthZ, color, mask = F_ALL) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  const mx = (p0[0] + p1[0]) * 0.5;
  const my = (p0[1] + p1[1]) * 0.5;
  const mz = (p0[2] + p1[2]) * 0.5;

  const hw = len * 0.5;
  const hh = thicknessY * 0.5;
  const hd = depthZ * 0.5;
  const verts = [
    [-hw, -hh, -hd],
    [ hw, -hh, -hd],
    [ hw,  hh, -hd],
    [-hw,  hh, -hd],
    [-hw, -hh,  hd],
    [ hw, -hh,  hd],
    [ hw,  hh,  hd],
    [-hw,  hh,  hd],
  ];
  const g = makeHexahedron(verts, mask);
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  g.applyQuaternion(q);
  g.translate(mx, my, mz);
  parts.push(finalizePart(g, color));
}

function buildStoneArchAndAbutments(parts, archHex) {
  const stoneMain = new THREE.Color(archHex);
  const stoneLight = shadeHex(archHex, 0.08, -0.02);
  const stoneMid = shadeHex(archHex, -0.085, 0.015);
  const stoneDark = shadeHex(archHex, -0.185, 0.025);
  const stoneWater = shadeHex(archHex, -0.28, 0.03);
  const stoneWaterCap = shadeHex(archHex, -0.2, 0.02);

  // Dimensions
  const HALF_LEN = 6.0;
  const UPPER_HALF_LEN = 5.96; // Cleanly inset from waterline plinth & quoins to prevent coplanar z-fighting
  const WATER_TOP_Y = 1.0;
  const ARCH_RX = 3.5;
  const ARCH_SPRING_Y = 1.45;
  const ARCH_RY = 3.0; // Crown at y = 4.45 (>= 3.5 clear height)
  const SPANDREL_TOP_Y = 5.9;
  const STONE_HALF_W = 1.94;
  const ARCH_SEGS = 9; // Matches N_VOUS = 9 exactly so barrel vault & voussoirs share identical chord angles (zero hairline crack!)

  // 1. Main upper stone arch + spandrels (starts at y = WATER_TOP_Y so zero coplanar overlap with plinth)
  const shape = new THREE.Shape();
  shape.moveTo(-UPPER_HALF_LEN, WATER_TOP_Y);
  shape.lineTo(-ARCH_RX, WATER_TOP_Y);
  shape.lineTo(-ARCH_RX, ARCH_SPRING_Y);
  for (let i = 1; i < ARCH_SEGS; i++) {
    const t = Math.PI - (i / ARCH_SEGS) * Math.PI;
    shape.lineTo(Math.cos(t) * ARCH_RX, ARCH_SPRING_Y + Math.sin(t) * ARCH_RY);
  }
  shape.lineTo(ARCH_RX, ARCH_SPRING_Y);
  shape.lineTo(ARCH_RX, WATER_TOP_Y);
  shape.lineTo(UPPER_HALF_LEN, WATER_TOP_Y);
  shape.lineTo(UPPER_HALF_LEN, SPANDREL_TOP_Y);
  shape.lineTo(-UPPER_HALF_LEN, SPANDREL_TOP_Y);
  shape.closePath();

  const mainStoneGeo = new THREE.ExtrudeGeometry(shape, {
    depth: STONE_HALF_W * 2,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  mainStoneGeo.translate(0, 0, -STONE_HALF_W);
  parts.push(finalizePart(mainStoneGeo, stoneMain));

  // 2. Grounded darker damp waterline plinths on both abutments (y = 0..1.0, full x to +-6.0)
  for (const sx of [-1, 1]) {
    const xOuter = sx * HALF_LEN;
    const xInner = sx * 3.42;
    const cx = (xOuter + xInner) * 0.5;
    const w = Math.abs(xOuter - xInner);
    // Strip buried bottom (-y) and top (+y covered by matching cap)
    addBox(parts, w, WATER_TOP_Y, 4.14, cx, WATER_TOP_Y * 0.5, 0, stoneWater, 0, 0, 0, F_ALL & ~(F_NY | F_PY));

    // Stepped waterline bevel cap (y = 1.0..1.12, strip buried bottom)
    addBox(parts, w, 0.12, 4.04, cx, WATER_TOP_Y + 0.06, 0, stoneWaterCap, 0, 0, 0, F_ALL & ~F_NY);

    // Stepped stone impost / springer block at arch springing line (y = 1.32..1.52, strip embedded outer-x)
    const outerXMask = sx > 0 ? F_PX : F_NX;
    addBox(parts, 0.72, 0.2, 4.12, sx * 3.74, ARCH_SPRING_Y - 0.03, 0, stoneLight, 0, 0, 0, F_ALL & ~outerXMask);

    // Dressed-stone mid-belt course on the x = +-6 end face (strip embedded inner-x)
    const innerXMask = sx > 0 ? F_NX : F_PX;
    addBox(parts, 0.08, 0.24, 3.88, sx * 5.96, 3.55, 0, stoneMid, 0, 0, 0, F_ALL & ~innerXMask);
  }

  // 3. Flared stone cutwaters / buttresses with bevelled overhanging stone caps
  for (const sx of [-1, 1]) {
    const cx = sx * 4.75;
    for (const sz of [-1, 1]) {
      const innerZMask = sz > 0 ? F_NZ : F_PZ;
      const zIn = sz * 1.92;
      const zBaseOut = sz * 2.24;
      const zMidOut = sz * 2.16;
      const zTopOut = sz * 2.04;
      const zCapOut = sz * 2.10; // Proud bevelled cornice overhang!

      const baseHalfX = 0.62;
      const topHalfX = 0.52;
      const zA = Math.min(zIn, zBaseOut);
      const zB = Math.max(zIn, zBaseOut);
      const zMidA = Math.min(zIn, zMidOut);
      const zMidB = Math.max(zIn, zMidOut);

      // Base tier (strip bottom, top, inner-z)
      const baseVerts = [
        [cx - baseHalfX, 0, zA],
        [cx + baseHalfX, 0, zA],
        [cx + topHalfX, 1.06, zMidA],
        [cx - topHalfX, 1.06, zMidA],
        [cx - baseHalfX, 0, zB],
        [cx + baseHalfX, 0, zB],
        [cx + topHalfX, 1.06, zMidB],
        [cx - topHalfX, 1.06, zMidB],
      ];
      parts.push(finalizePart(makeHexahedron(baseVerts, F_ALL & ~(F_NY | F_PY | innerZMask)), stoneWater));

      // Tapered shaft tier (strip bottom, top, inner-z)
      const shaftTopHalfX = 0.44;
      const zTopA = Math.min(zIn, zTopOut);
      const zTopB = Math.max(zIn, zTopOut);
      const shaftVerts = [
        [cx - topHalfX, 1.06, zMidA],
        [cx + topHalfX, 1.06, zMidA],
        [cx + shaftTopHalfX, 4.32, zTopA],
        [cx - shaftTopHalfX, 4.32, zTopA],
        [cx - topHalfX, 1.06, zMidB],
        [cx + topHalfX, 1.06, zMidB],
        [cx + shaftTopHalfX, 4.32, zTopB],
        [cx - shaftTopHalfX, 4.32, zTopB],
      ];
      parts.push(finalizePart(makeHexahedron(shaftVerts, F_ALL & ~(F_NY | F_PY | innerZMask)), stoneMid));

      // Bevelled overhanging stone cap (flares slightly outward at lip then slopes steeply back to wall)
      const capBotHalfX = 0.50;
      const capTopHalfX = 0.38;
      const zCapBotA = Math.min(zIn, zCapOut);
      const zCapBotB = Math.max(zIn, zCapOut);
      const zCapTop = sz * 1.94;
      const zCapTopA = Math.min(zIn, zCapTop);
      const zCapTopB = Math.max(zIn, zCapTop);
      const capVerts = [
        [cx - capBotHalfX, 4.32, zCapBotA],
        [cx + capBotHalfX, 4.32, zCapBotA],
        [cx + capTopHalfX, 4.74, zCapTopA],
        [cx - capTopHalfX, 4.74, zCapTopA],
        [cx - capBotHalfX, 4.32, zCapBotB],
        [cx + capBotHalfX, 4.32, zCapBotB],
        [cx + capTopHalfX, 4.74, zCapTopB],
        [cx - capTopHalfX, 4.74, zCapTopB],
      ];
      // Keep bottom face since cap overhangs shaft slightly! Strip only inner-z.
      parts.push(finalizePart(makeHexahedron(capVerts, F_ALL & ~innerZMask), stoneLight));
    }
  }

  // 4. High-contrast dressed stone voussoirs, proud keystone & stone hood-moulding ring
  const N_VOUS = 9;
  const ringThickX = 0.56;
  const ringThickY = 0.56;
  const hoodThick = 0.13;
  for (let i = 0; i < N_VOUS; i++) {
    const isKeystone = i === 4;
    const t0 = Math.PI - (i / N_VOUS) * Math.PI;
    const t1 = Math.PI - ((i + 1) / N_VOUS) * Math.PI;
    const extraR = isKeystone ? 0.22 : 0;
    const ix0 = Math.cos(t0) * (ARCH_RX - 0.02);
    const iy0 = ARCH_SPRING_Y + Math.sin(t0) * (ARCH_RY - 0.02);
    const ix1 = Math.cos(t1) * (ARCH_RX - 0.02);
    const iy1 = ARCH_SPRING_Y + Math.sin(t1) * (ARCH_RY - 0.02);

    const ox0 = Math.cos(t0) * (ARCH_RX + ringThickX + extraR);
    const oy0 = ARCH_SPRING_Y + Math.sin(t0) * (ARCH_RY + ringThickY + extraR);
    const ox1 = Math.cos(t1) * (ARCH_RX + ringThickX + extraR);
    const oy1 = ARCH_SPRING_Y + Math.sin(t1) * (ARCH_RY + ringThickY + extraR);

    const vColor = isKeystone ? stoneLight : i % 2 === 0 ? stoneMid : stoneDark;
    const zProtrude = isKeystone ? 2.12 : 2.04;

    for (const sz of [-1, 1]) {
      const innerZMask = sz > 0 ? F_NZ : F_PZ;
      const zInner = sz * 1.90; // Deeply overlaps STONE_HALF_W (1.94) to seal under-arch barrel seam
      const zOuter = sz * zProtrude;
      const zMin = Math.min(zInner, zOuter);
      const zMax = Math.max(zInner, zOuter);
      const verts = [
        [ix0, iy0, zMin],
        [ix1, iy1, zMin],
        [ox1, oy1, zMin],
        [ox0, oy0, zMin],
        [ix0, iy0, zMax],
        [ix1, iy1, zMax],
        [ox1, oy1, zMax],
        [ox0, oy0, zMax],
      ];
      // Strip inner-z AND shared radial seams between non-keystone voussoirs
      let vMask = F_ALL & ~innerZMask;
      if (!isKeystone) {
        if (i > 0) vMask &= ~F_NX;
        if (i < N_VOUS - 1) vMask &= ~F_PX;
      }
      parts.push(finalizePart(makeHexahedron(verts, vMask), vColor));

      // Hood-moulding ring curving cleanly above the 8 non-keystone voussoirs
      if (!isKeystone) {
        const hx0 = Math.cos(t0) * (ARCH_RX + ringThickX + hoodThick);
        const hy0 = ARCH_SPRING_Y + Math.sin(t0) * (ARCH_RY + ringThickY + hoodThick);
        const hx1 = Math.cos(t1) * (ARCH_RX + ringThickX + hoodThick);
        const hy1 = ARCH_SPRING_Y + Math.sin(t1) * (ARCH_RY + ringThickY + hoodThick);
        const zHoodOut = sz * 2.045;
        const hzMin = Math.min(zInner, zHoodOut);
        const hzMax = Math.max(zInner, zHoodOut);
        const hVerts = [
          [ox0, oy0, hzMin],
          [ox1, oy1, hzMin],
          [hx1, hy1, hzMin],
          [hx0, hy0, hzMin],
          [ox0, oy0, hzMax],
          [ox1, oy1, hzMax],
          [hx1, hy1, hzMax],
          [hx0, hy0, hzMax],
        ];
        // Only outer-z and outer-extrados (+y in hex coords) needed! Inner-z & inner-intrados (-y) & radial seams are flush/hidden.
        let hMask = (sz > 0 ? F_PZ : F_NZ) | F_PY;
        if (i === 0) hMask |= F_NX;
        if (i === N_VOUS - 1) hMask |= F_PX;
        parts.push(finalizePart(makeHexahedron(hVerts, hMask), stoneLight));
      }
    }
  }

  // 5. Protruding alternating stone corner quoins up all 4 abutment corners (x in [-6..+6], z in [-2..+2])
  const quoinYs = [1.72, 2.86, 4.02, 5.18];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const innerXMask = sx > 0 ? F_NX : F_PX;
      const innerZMask = sz > 0 ? F_NZ : F_PZ;
      const qMask = F_ALL & ~(innerXMask | innerZMask);
      for (let i = 0; i < quoinYs.length; i++) {
        const isLongX = i % 2 === 0;
        const qw = isLongX ? 0.56 : 0.34;
        const qd = isLongX ? 0.32 : 0.52;
        const qh = 0.52;
        const qx = sx * (HALF_LEN - qw * 0.5);
        const qz = sz * (2.00 - qd * 0.5);
        const qColor = isLongX ? stoneLight : stoneMid;
        addBox(parts, qw, qh, qd, qx, quoinYs[i], qz, qColor, 0, 0, 0, qMask);
      }
    }
  }

  // 6. Scattered proud dressed-stone masonry blocks across spandrels & abutments (zero z-fighting!)
  const spandrelBlocks = [
    // [x, y, w, h, color]
    [-3.15, 5.32, 0.72, 0.34, stoneLight],
    [ 3.15, 5.32, 0.72, 0.34, stoneMid],
    [-4.95, 5.26, 0.64, 0.36, stoneMid],
    [ 4.95, 5.26, 0.64, 0.36, stoneLight],
  ];
  for (const sz of [-1, 1]) {
    const innerZMask = sz > 0 ? F_NZ : F_PZ;
    for (const [bx, by, bw, bh, bc] of spandrelBlocks) {
      addBox(parts, bw, bh, 0.06, bx, by, sz * 1.95, bc, 0, 0, 0, F_ALL & ~innerZMask);
    }
  }

  // 7. Chamfered stone deck stringcourse / coping band (y = 5.90..6.18, full x in [-6, +6])
  addBox(parts, 12.0, 0.11, 4.02, 0, 5.955, 0, stoneMid, 0, 0, 0, F_ALL & ~F_PY);
  addBox(parts, 12.0, 0.17, 4.12, 0, 6.095, 0, stoneLight);

  // 8. Corbelled stone dentil blocks tucked under the deck stringcourse (y = 5.72..5.90)
  const dentilXs = [-4.6, -2.3, 0, 2.3, 4.6];
  for (const sz of [-1, 1]) {
    const innerZMask = sz > 0 ? F_NZ : F_PZ;
    for (const dx of dentilXs) {
      addBox(parts, 0.34, 0.18, 0.14, dx, 5.81, sz * 1.98, stoneDark, 0, 0, 0, F_ALL & ~(F_PY | innerZMask));
    }
  }
}

function buildDeck(parts, woodHex) {
  // Flat walking deck strictly at y = 6.30, x in [-6, +6], z in [-2, +2]
  const plankLight = new THREE.Color(woodHex);
  const plankDark = shadeHex(woodHex, -0.045, 0.01);

  const N_PLANKS = 8;
  const plankLen = 12.0 / N_PLANKS;
  for (let i = 0; i < N_PLANKS; i++) {
    const cx = -6.0 + (i + 0.5) * plankLen;
    // Strip buried bottom (-y) and internal plank-to-plank X seams
    let mask = F_ALL & ~F_NY;
    if (i > 0) mask &= ~F_NX;
    if (i < N_PLANKS - 1) mask &= ~F_PX;
    addBox(parts, plankLen, 0.12, 4.0, cx, 6.24, 0, i % 2 === 0 ? plankLight : plankDark, 0, 0, 0, mask);
  }
}

function buildBridgeBody(parts, palette) {
  const wallBase = new THREE.Color(palette.walls);
  const wallLight = shadeHex(palette.walls, 0.022, 0.005);
  const wallDark = shadeHex(palette.walls, -0.028, 0.005);
  const wallFrieze = shadeHex(palette.walls, -0.04, 0.005);
  const ventDark = new THREE.Color('#272523');
  const trimMain = new THREE.Color(palette.trim);
  const trimShade = shadeHex(palette.trim, -0.05, 0);
  const woodMain = new THREE.Color(palette.wood);
  const woodDark = new THREE.Color(palette.woodDark);
  const foliageCol = new THREE.Color(palette.foliage);
  const flowerA = new THREE.Color(palette.flowerA);
  const flowerB = new THREE.Color(palette.flowerB);

  const BODY_HALF_X = 5.82; // 11.64m body, 0.18m gable overhang to +-6.0
  const BODY_LEN = BODY_HALF_X * 2;
  const SIDE_WALL_HALF_X = BODY_HALF_X - 0.04; // Tucked cleanly inside gable & corner posts (zero portal corner-post sliver!)
  const SIDE_WALL_LEN = SIDE_WALL_HALF_X * 2;
  const TRIM_INNER_LEN = BODY_LEN - 0.28; // Tucks 0.02m into corner posts so zero seam gap
  const DECK_Y = 6.3;
  const WAIN_TOP_Y = 7.8;
  const WIN_TOP_Y = 8.95;
  const WALL_TOP_Y = 9.45;
  const PEAK_Y = 11.44;
  const WALL_OUT_Z = 1.92;
  const WALL_IN_Z = 1.68;
  const WALL_THICK = WALL_OUT_Z - WALL_IN_Z;
  const WALL_MID_Z = (WALL_OUT_Z + WALL_IN_Z) * 0.5;

  // 1. Side lower wainscot walls (y = 6.30..7.80) with subtle board-and-batten tonal variation
  const N_BOARDS = 6;
  const boardW = SIDE_WALL_LEN / N_BOARDS;
  const wainH = WAIN_TOP_Y - DECK_Y;
  const wainCy = DECK_Y + wainH * 0.5;
  const boardColors = [wallBase, wallLight, wallDark, wallBase, wallLight, wallDark];
  const postXs = [-2.6, 0, 2.6];

  for (const sz of [-1, 1]) {
    const innerZMask = sz > 0 ? F_NZ : F_PZ;
    const outerZMask = sz > 0 ? F_PZ : F_NZ;

    for (let i = 0; i < N_BOARDS; i++) {
      const cx = -SIDE_WALL_HALF_X + (i + 0.5) * boardW;
      // Only outer & inner Z faces visible (top/bottom/X ends are covered by deck, sill, gables & neighbors)
      addBox(parts, boardW, wainH, WALL_THICK, cx, wainCy, sz * WALL_MID_Z, boardColors[i], 0, 0, 0, F_PZ | F_NZ);
    }

    // Base sill trim grounding wall onto deck (only outer-z & top visible)
    addBox(parts, TRIM_INNER_LEN, 0.14, 0.08, 0, DECK_Y + 0.07, sz * (WALL_OUT_Z + 0.03), trimShade, 0, 0, 0, outerZMask | F_PY);

    // 2. Upper wall frieze above window band (y = 8.95..9.45, strip top & X ends)
    const friezeH = WALL_TOP_Y - WIN_TOP_Y;
    addBox(parts, SIDE_WALL_LEN, friezeH, WALL_THICK, 0, WIN_TOP_Y + friezeH * 0.5, sz * WALL_MID_Z, wallFrieze, 0, 0, 0, F_PZ | F_NZ | F_NY);

    // 3. Window band piers & intermediate posts (y = 7.80..8.95) -> 4 wide open bays
    const winH = WIN_TOP_Y - WAIN_TOP_Y;
    const winCy = WAIN_TOP_Y + winH * 0.5;
    addBox(parts, 0.76, winH, WALL_THICK, -5.40, winCy, sz * WALL_MID_Z, wallBase, 0, 0, 0, F_PZ | F_NZ | F_PX);
    addBox(parts, 0.76, winH, WALL_THICK, 5.40, winCy, sz * WALL_MID_Z, wallBase, 0, 0, 0, F_PZ | F_NZ | F_NX);

    for (const px of postXs) {
      addBox(parts, 0.38, winH, WALL_THICK, px, winCy, sz * WALL_MID_Z, wallLight, 0, 0, 0, F_PZ | F_NZ | F_PX | F_NX);
      // Cream vertical trim pilaster on outer face of each post
      addBox(parts, 0.22, winH + 0.04, 0.06, px, winCy, sz * (WALL_OUT_Z + 0.03), trimMain, 0, 0, 0, outerZMask | F_PX | F_NX);
    }

    // 4. 3D Window sill ledge & header trim (strip X ends embedded in corner posts)
    addBox(parts, TRIM_INNER_LEN, 0.12, WALL_THICK + 0.14, 0, WAIN_TOP_Y - 0.02, sz * (WALL_MID_Z + 0.02), trimMain, 0, 0, 0, F_PZ | F_NZ | F_PY | F_NY);
    addBox(parts, TRIM_INNER_LEN, 0.11, 0.08, 0, WIN_TOP_Y + 0.02, sz * (WALL_OUT_Z + 0.03), trimMain, 0, 0, 0, outerZMask | F_PY | F_NY);

    // 5. Charming dark-wood window flower boxes with greenery & low-poly blossoms on all 4 bays
    const bayCenters = [-3.91, -1.30, 1.30, 3.91];
    for (let b = 0; b < bayCenters.length; b++) {
      const bx = bayCenters[b];
      const boxW = 1.24;
      const boxTopW = 1.32;
      const yBot = 7.52;
      const yTop = 7.76;
      const zBack = sz * 1.92;
      const zBotOut = sz * 2.09;
      const zTopOut = sz * 2.13;

      const zBotA = Math.min(zBack, zBotOut);
      const zBotB = Math.max(zBack, zBotOut);
      const zTopA = Math.min(zBack, zTopOut);
      const zTopB = Math.max(zBack, zTopOut);
      const troughVerts = [
        [bx - boxW * 0.5, yBot, zBotA],
        [bx + boxW * 0.5, yBot, zBotA],
        [bx + boxTopW * 0.5, yTop, zTopA],
        [bx - boxTopW * 0.5, yTop, zTopA],
        [bx - boxW * 0.5, yBot, zBotB],
        [bx + boxW * 0.5, yBot, zBotB],
        [bx + boxTopW * 0.5, yTop, zTopB],
        [bx - boxTopW * 0.5, yTop, zTopB],
      ];
      // Strip back (inner-z) and top (covered by greenery cushion)
      parts.push(finalizePart(makeHexahedron(troughVerts, F_ALL & ~(innerZMask | F_PY)), woodDark));

      // Low-poly greenery cushion (4-face tent ridge sitting on top of the trough = 6 tris)
      const gHalfW = 0.60;
      const gY0 = yTop;
      const gY1 = yTop + 0.13;
      const gZIn = sz * 1.94;
      const gZOut = sz * 2.12;
      const gZMid = sz * 2.04;
      const pLIn = [bx - gHalfW, gY0, gZIn];
      const pRIn = [bx + gHalfW, gY0, gZIn];
      const pLOut = [bx - gHalfW, gY0, gZOut];
      const pROut = [bx + gHalfW, gY0, gZOut];
      const pLMid = [bx - gHalfW * 0.82, gY1, gZMid];
      const pRMid = [bx + gHalfW * 0.82, gY1, gZMid];
      const gTris = sz > 0
        ? [
            [pLOut, pROut, pRMid], [pLOut, pRMid, pLMid], // outer slope
            [pRIn, pLIn, pLMid], [pRIn, pLMid, pRMid],   // inner slope
            [pLIn, pLOut, pLMid],                         // -x end
            [pROut, pRIn, pRMid],                         // +x end
          ]
        : [
            [pROut, pLOut, pLMid], [pROut, pLMid, pRMid],
            [pLIn, pRIn, pRMid], [pLIn, pRMid, pLMid],
            [pLOut, pLIn, pLMid],
            [pRIn, pROut, pRMid],
          ];
      parts.push(finalizePart(makeTriGeo(gTris), foliageCol));

      // Two cheerful low-poly flower tufts per box (open-ended 3-sided pyramids = 3 tris each)
      for (const fIdx of [0, 1]) {
        const fx = bx + (fIdx === 0 ? -0.26 : 0.26);
        const fz = sz * 2.045;
        const fy = gY1 + 0.03;
        const fCone = new THREE.ConeGeometry(0.085, 0.11, 3, 1, true);
        fCone.rotateY((b + fIdx) * 0.7);
        fCone.translate(fx, fy, fz);
        parts.push(finalizePart(fCone, (b + fIdx) % 2 === 0 ? flowerA : flowerB));
      }
    }
  }

  // 6. Four full-height chamfered corner trim posts (x = +-5.78, z = +-1.90, strip top/bottom)
  const cornerH = WALL_TOP_Y - DECK_Y;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        parts,
        0.24,
        cornerH,
        0.24,
        sx * (BODY_HALF_X - 0.04),
        DECK_Y + cornerH * 0.5,
        sz * (WALL_OUT_Z - 0.04),
        trimMain,
        0,
        0,
        0,
        F_PX | F_NX | F_PZ | F_NZ
      );
    }
  }

  // 7. Interior timber overhead tie-beams & high knee braces aligned behind window posts
  for (const px of postXs) {
    addBox(parts, 0.24, 0.22, WALL_IN_Z * 2, px, 9.28, 0, woodMain, 0, 0, 0, F_PX | F_NX | F_PY | F_NY);
    for (const sz of [-1, 1]) {
      addBeamBetween(
        parts,
        [px, 8.92, sz * (WALL_IN_Z - 0.04)],
        [px, 9.26, sz * 1.15],
        0.14,
        0.16,
        woodDark,
        F_PY | F_NY | F_PZ | F_NZ
      );
    }
  }

  // 8. End Gable Walls with charming 5-segment CURVED ARCHED PORTALS at x = +-5.82
  const PORTAL_HALF_Z = 1.40; // 2.80m wide opening
  const PORTAL_SPRING_Y = 8.40;
  const PORTAL_ARCH_RY = 0.90; // Crown at y = 9.30m
  const PORTAL_SEGS = 5;
  const END_WALL_THICK = 0.24;

  const GABLE_OUT_Z = WALL_OUT_Z - 0.015; // Inset strictly inside side walls & corner posts to prevent coplanar Z slivers
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-GABLE_OUT_Z, DECK_Y);
  gableShape.lineTo(-PORTAL_HALF_Z, DECK_Y);
  gableShape.lineTo(-PORTAL_HALF_Z, PORTAL_SPRING_Y);
  for (let i = 1; i < PORTAL_SEGS; i++) {
    const t = Math.PI - (i / PORTAL_SEGS) * Math.PI;
    gableShape.lineTo(Math.cos(t) * PORTAL_HALF_Z, PORTAL_SPRING_Y + Math.sin(t) * PORTAL_ARCH_RY);
  }
  gableShape.lineTo(PORTAL_HALF_Z, PORTAL_SPRING_Y);
  gableShape.lineTo(PORTAL_HALF_Z, DECK_Y);
  gableShape.lineTo(GABLE_OUT_Z, DECK_Y);
  gableShape.lineTo(GABLE_OUT_Z, WALL_TOP_Y);
  gableShape.lineTo(0, PEAK_Y);
  gableShape.lineTo(-GABLE_OUT_Z, WALL_TOP_Y);
  gableShape.closePath();

  for (const sx of [-1, 1]) {
    const innerXMask = sx > 0 ? F_NX : F_PX;
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: END_WALL_THICK,
      bevelEnabled: false,
      curveSegments: 1,
      steps: 1,
    });
    gableGeo.rotateY(Math.PI / 2);
    const xPos = sx > 0 ? BODY_HALF_X - END_WALL_THICK : -BODY_HALF_X;
    gableGeo.translate(xPos, 0, 0);
    parts.push(finalizePart(gableGeo, wallBase));

    // Crisp cream portal vertical jambs (y = 6.30..8.42, proud on outer gable face)
    const xTrimIn = sx * (BODY_HALF_X - 0.01);
    const xTrimOut = sx * (BODY_HALF_X + 0.11);
    const jambH = PORTAL_SPRING_Y - DECK_Y + 0.02;
    for (const sz of [-1, 1]) {
      addBox(
        parts,
        0.12,
        jambH,
        0.20,
        sx * (BODY_HALF_X + 0.05),
        DECK_Y + jambH * 0.5,
        sz * (PORTAL_HALF_Z + 0.08),
        trimMain,
        0,
        0,
        0,
        F_ALL & ~(innerXMask | F_NY | F_PY)
      );
    }

    // 5-segment curved cream arch-trim surround + proud center keystone medallion!
    const trimThickZ = 0.20;
    const trimThickY = 0.20;
    for (let i = 0; i < PORTAL_SEGS; i++) {
      const isKey = i === 2;
      const t0 = Math.PI - (i / PORTAL_SEGS) * Math.PI;
      const t1 = Math.PI - ((i + 1) / PORTAL_SEGS) * Math.PI;
      const extraR = isKey ? 0.10 : 0;

      const iz0 = Math.cos(t0) * (PORTAL_HALF_Z - 0.02);
      const iy0 = PORTAL_SPRING_Y + Math.sin(t0) * (PORTAL_ARCH_RY - 0.02);
      const iz1 = Math.cos(t1) * (PORTAL_HALF_Z - 0.02);
      const iy1 = PORTAL_SPRING_Y + Math.sin(t1) * (PORTAL_ARCH_RY - 0.02);

      const oz0 = Math.cos(t0) * (PORTAL_HALF_Z + trimThickZ + extraR);
      const oy0 = PORTAL_SPRING_Y + Math.sin(t0) * (PORTAL_ARCH_RY + trimThickY + extraR);
      const oz1 = Math.cos(t1) * (PORTAL_HALF_Z + trimThickZ + extraR);
      const oy1 = PORTAL_SPRING_Y + Math.sin(t1) * (PORTAL_ARCH_RY + trimThickY + extraR);

      const xOut = isKey ? sx * (BODY_HALF_X + 0.15) : xTrimOut;
      const xMin = Math.min(xTrimIn, xOut);
      const xMax = Math.max(xTrimIn, xOut);

      // Build hexahedron where xMin..xMax is along X, (z, y) forms the arch wedge:
      // 0:(xMin, iy0, iz0), 1:(xMax, iy0, iz0), 2:(xMax, oy0, oz0), 3:(xMin, oy0, oz0)
      // 4:(xMin, iy1, iz1), 5:(xMax, iy1, iz1), 6:(xMax, oy1, oz1), 7:(xMin, oy1, oz1)
      // Wait: verify outward normals!
      // F_PX [5,1,2],[5,2,6]: (1-5)=(0, iy0-iy1, iz0-iz1), (2-5)=(0, oy0-iy1, oz0-iz1) -> let's check cross product!
      // As i goes 0->4, t goes pi->0, so cos(t) goes -1 -> +1 (iz1 > iz0!).
      // At top (t=pi/2), iz1-iz0 > 0, oy-iy > 0.
      // So (1-5) = (0, 0, -dz), (2-5) = (0, +dy, -dz) -> cross = (0,0,-dz)x(0,+dy,-dz) = (+dz*dy, 0, 0) = +X! Outward!
      const verts = [
        [xMin, iy0, iz0],
        [xMax, iy0, iz0],
        [xMax, oy0, oz0],
        [xMin, oy0, oz0],
        [xMin, iy1, iz1],
        [xMax, iy1, iz1],
        [xMax, oy1, oz1],
        [xMin, oy1, oz1],
      ];
      let aMask = F_ALL & ~innerXMask;
      if (!isKey) {
        // Strip radial seams touching jambs or neighbors
        aMask &= ~(F_NZ | F_PZ);
      }
      parts.push(finalizePart(makeHexahedron(verts, aMask), isKey ? trimMain : trimShade));
    }

    // Gable apex diamond attic louver (positioned cleanly above curved portal & lantern)
    addBox(parts, 0.06, 0.42, 0.42, sx * (BODY_HALF_X + 0.025), 10.62, 0, trimMain, Math.PI / 4, 0, 0, F_ALL & ~innerXMask);
    addBox(parts, 0.06, 0.25, 0.25, sx * (BODY_HALF_X + 0.045), 10.62, 0, ventDark, Math.PI / 4, 0, 0, F_ALL & ~innerXMask);
  }
}

function buildPitchedRoof(parts, palette) {
  const roofBase = new THREE.Color(palette.roof);
  const roofLight = shadeHex(palette.roof, 0.055, 0);
  const roofMid = shadeHex(palette.roof, 0.015, 0);
  const roofDark = shadeHex(palette.roof, -0.045, 0);
  const ridgeColor = shadeHex(palette.roof, 0.09, 0);
  const trimMain = new THREE.Color(palette.trim);
  const trimShade = shadeHex(palette.trim, -0.06, 0);
  const woodDark = new THREE.Color(palette.woodDark);
  const ironDark = new THREE.Color('#211f1d');

  // Roof courses stop cleanly at x = +-5.90 so cream bargeboards occupy x = +-[5.90, 6.00]
  const HALF_ROOF_X = 5.90;
  const ROOF_SLOPE_LEN = HALF_ROOF_X * 2;
  const EAVE_Z = 2.13; // Keeps total roof/bargeboard width strictly <= 4.54m (<= 4.60m contract)
  const EAVE_Y = 9.18;
  const RIDGE_Y = 11.46;

  const dz = EAVE_Z;
  const dy = RIDGE_Y - EAVE_Y;
  const slopeLen = Math.hypot(dz, dy);
  const slopeAngle = Math.atan2(dy, dz);

  // 1. Chunky scalloped / beaver-tail roof tile courses (3 overlapping staggered courses per side)
  // Using 5-triangle watertight sculpted scalloped tiles over an outward-facing dark roof underlay so zero daylight leaks!
  const N_COURSES = 3;
  const coursePalette = [
    [roofDark, roofBase, roofMid, roofDark],
    [roofBase, roofMid, roofLight, roofBase],
    [roofMid, roofLight, roofBase, roofLight],
  ];

  for (const sz of [-1, 1]) {
    // Unit vectors in (y, z) plane:
    // Down-slope vector: dY = -dy/slopeLen, dZ = sz * dz/slopeLen
    // Outward normal: nY = dz/slopeLen, nZ = sz * dy/slopeLen
    const dY = -dy / slopeLen;
    const dZ = (sz * dz) / slopeLen;
    const nY = dz / slopeLen;
    const nZ = (sz * dy) / slopeLen;

    const pt = (x, s, h) => [
      x,
      RIDGE_Y + dY * s + nY * h,
      dZ * s + nZ * h,
    ];

    // Underside dark roof sheathing (downward-facing) + outward-facing dark underlay (seals all gaps between scalloped tiles!)
    const sTop = 0.02;
    const sBot = slopeLen - 0.01;
    const hSoffit = 0.02;
    const uTL = pt(-HALF_ROOF_X, sTop, hSoffit);
    const uTR = pt( HALF_ROOF_X, sTop, hSoffit);
    const uBL = pt(-HALF_ROOF_X, sBot, hSoffit);
    const uBR = pt( HALF_ROOF_X, sBot, hSoffit);
    const soffitTris = sz > 0
      ? [[uTL, uTR, uBR], [uTL, uBR, uBL]]
      : [[uTR, uTL, uBL], [uTR, uBL, uBR]];
    parts.push(finalizePart(makeTriGeo(soffitTris), roofDark));

    const hUnder = 0.032;
    const oTL = pt(-HALF_ROOF_X, sTop, hUnder);
    const oTR = pt( HALF_ROOF_X, sTop, hUnder);
    const oBL = pt(-HALF_ROOF_X, sBot, hUnder);
    const oBR = pt( HALF_ROOF_X, sBot, hUnder);
    const underlayTris = sz > 0
      ? [[oTL, oBL, oBR], [oTL, oBR, oTR]]
      : [[oTR, oBR, oBL], [oTR, oBL, oTL]];
    parts.push(finalizePart(makeTriGeo(underlayTris), roofDark));

    // 3 overlapping scalloped tile courses (course 0 = top near ridge, course 2 = bottom at eave)
    const courseStep = slopeLen / N_COURSES;
    for (let c = 0; c < N_COURSES; c++) {
      // Stagger middle course by half a tile width for authentic brick-bond scalloped tiles
      const isStaggered = c === 1;
      const baseCols = 8;
      const tileW = ROOF_SLOPE_LEN / baseCols;
      const sStart = c * courseStep - (c > 0 ? 0.14 : 0.0);
      const sShoulder = (c + 1) * courseStep - 0.16;
      const sTip = (c + 1) * courseStep + (c === N_COURSES - 1 ? 0.06 : 0.05);

      // Step height increases slightly on upper courses so each course visibly overlaps the one below
      const hBase = 0.052 + (N_COURSES - 1 - c) * 0.032;
      const hTop = hBase + 0.025;
      const hTip = hBase + 0.068;

      const xRanges = [];
      if (!isStaggered) {
        for (let t = 0; t < baseCols; t++) {
          xRanges.push([-HALF_ROOF_X + t * tileW, -HALF_ROOF_X + (t + 1) * tileW]);
        }
      } else {
        xRanges.push([-HALF_ROOF_X, -HALF_ROOF_X + tileW * 0.5]);
        for (let t = 0; t < baseCols - 1; t++) {
          xRanges.push([-HALF_ROOF_X + (t + 0.5) * tileW, -HALF_ROOF_X + (t + 1.5) * tileW]);
        }
        xRanges.push([HALF_ROOF_X - tileW * 0.5, HALF_ROOF_X]);
      }

      const pal = coursePalette[N_COURSES - 1 - c];
      for (let t = 0; t < xRanges.length; t++) {
        const [x0, x1] = xRanges[t];
        const xm = (x0 + x1) * 0.5;

        const pTL = pt(x0, sStart, hTop);
        const pTR = pt(x1, sStart, hTop);
        const pSL = pt(x0, sShoulder, hBase);
        const pSR = pt(x1, sShoulder, hBase);
        const pTipT = pt(xm, sTip, hTip);
        const pTipB = pt(xm, sTip, hBase - 0.016);

        // Winding order so top faces point outward (+n) and beveled scallop lip faces down-slope
        const tileTris = sz > 0
          ? [
              [pTL, pSL, pTipT],
              [pTL, pTipT, pTR],
              [pTR, pTipT, pSR],
              [pSL, pTipB, pTipT],
              [pTipT, pTipB, pSR],
            ]
          : [
              [pSL, pTL, pTipT],
              [pTipT, pTL, pTR],
              [pTipT, pTR, pSR],
              [pTipB, pSL, pTipT],
              [pTipB, pTipT, pSR],
            ];

        const col = pal[(t + c) % pal.length];
        parts.push(finalizePart(makeTriGeo(tileTris), col));
      }
    }

    // 2. Eave fascia trim along z = +-EAVE_Z (stops cleanly at bargeboards)
    addBox(parts, ROOF_SLOPE_LEN, 0.16, 0.09, 0, EAVE_Y - 0.02, sz * (EAVE_Z - 0.02), trimShade, 0, 0, 0, F_ALL & ~(F_PX | F_NX));

    // 3. Exposed eave rafter tails tucked cleanly UNDER roof soffit (aligned with window posts)
    const innerZMask = sz > 0 ? F_NZ : F_PZ;
    for (const rx of [-2.6, 0, 2.6]) {
      addBox(parts, 0.16, 0.11, 0.22, rx, EAVE_Y - 0.08, sz * 2.02, woodDark, 0, 0, 0, F_ALL & ~(F_PY | innerZMask));
    }
  }

  // 4. Crisp ridge cap running full 12.0m cleanly above the bargeboards
  for (const sz of [-1, 1]) {
    const rotX = sz * slopeAngle;
    addBox(parts, 12.0, 0.10, 0.26, 0, RIDGE_Y + 0.18, sz * 0.08, ridgeColor, rotX, 0, 0, F_ALL & ~F_NY);
  }

  // 5. Cute small ridge finials at both gable peaks (x = +-5.92, dark iron spire + cream collar)
  for (const sx of [-1, 1]) {
    const fx = sx * 5.92;
    addBox(parts, 0.14, 0.10, 0.14, fx, RIDGE_Y + 0.27, 0, trimMain, 0, 0, 0, F_ALL & ~F_NY);
    const spire = new THREE.ConeGeometry(0.08, 0.34, 4, 1, true);
    spire.rotateY(Math.PI / 4);
    spire.translate(fx, RIDGE_Y + 0.49, 0);
    parts.push(finalizePart(spire, ironDark));
  }

  // 6. Cream gable bargeboards cleanly outside the roof courses (x in +-[5.90, 6.00])
  for (const sx of [-1, 1]) {
    const innerXMask = sx > 0 ? F_NX : F_PX;
    for (const sz of [-1, 1]) {
      const rotX = sz * slopeAngle;
      const nY = dz / slopeLen;
      const nZ = (sz * dy) / slopeLen;
      addBox(
        parts,
        0.10,
        0.22,
        slopeLen + 0.08,
        sx * 5.95,
        (EAVE_Y + RIDGE_Y) * 0.5 + nY * 0.05,
        sz * (EAVE_Z * 0.5) + nZ * 0.05,
        trimMain,
        rotX,
        0,
        0,
        F_ALL & ~innerXMask
      );
    }
  }
}

function buildLanterns(parts) {
  const ironDark = new THREE.Color('#211f1d');
  const ironMid = new THREE.Color('#33312f');
  const glowWarm = new THREE.Color('#f7d560');

  for (const sx of [-1, 1]) {
    const innerXMask = sx > 0 ? F_NX : F_PX;
    const wallX = sx * 5.84;
    const armOutX = sx * 5.91;

    // Bracketed warm carriage lantern neatly tucked right above the curved portal keystone
    // Wall backplate
    addBox(parts, 0.04, 0.22, 0.14, wallX, 9.96, 0, ironDark, 0, 0, 0, F_ALL & ~innerXMask);
    // Horizontal bracket arm
    addBox(parts, 0.16, 0.045, 0.045, sx * 5.88, 10.04, 0, ironDark, 0, 0, 0, F_ALL & ~innerXMask);
    // Lantern cap (4-sided pyramid, open bottom, max x = 5.91 + 0.12*0.707 = 5.995 <= 6.00)
    const cap = new THREE.ConeGeometry(0.12, 0.12, 4, 1, true);
    cap.rotateY(Math.PI / 4);
    cap.translate(armOutX, 9.96, 0);
    parts.push(finalizePart(cap, ironMid));
    // Glowing glass housing (tapered 4-sided frustum, open top/bottom)
    const glass = new THREE.CylinderGeometry(0.095, 0.075, 0.21, 4, 1, true);
    glass.rotateY(Math.PI / 4);
    glass.translate(armOutX, 9.805, 0);
    parts.push(finalizePart(glass, glowWarm));
    // Lantern bottom base cap
    addBox(parts, 0.12, 0.045, 0.12, armOutX, 9.68, 0, ironDark, 0, 0, 0, F_ALL & ~F_PY);
  }
}

export function createAsset(opts = {}) {
  const cwKey = opts.colorway && COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwKey];

  const palette = {
    walls: opts.walls || cw.walls,
    trim: opts.trim || cw.trim,
    roof: opts.roof || cw.roof,
    arch: opts.arch || cw.arch,
    wood: cw.wood,
    woodDark: cw.woodDark,
    foliage: cw.foliage,
    flowerA: cw.flowerA,
    flowerB: cw.flowerB,
  };
  const showLanterns = opts.lanterns !== undefined ? Boolean(opts.lanterns) : params.lanterns.default;

  const parts = [];
  buildStoneArchAndAbutments(parts, palette.arch);
  buildDeck(parts, palette.wood);
  buildBridgeBody(parts, palette);
  buildPitchedRoof(parts, palette);
  if (showLanterns) {
    buildLanterns(parts);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'covered-bridge-mesh';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'covered-bridge';
  group.add(mesh);
  return group;
}

export default createAsset;
