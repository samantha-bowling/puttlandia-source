import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  sign: { axis: 'x', range: [0, 8] },
};

const COLORWAYS = {
  garden: {
    frame: '#7c6a4e',
    canopy: '#5f8a4a',
    scallop: '#f9f5ec',
    packetA: '#e8a825',
    packetB: '#e98aa6',
    packetC: '#f9f5ec',
  },
  ministry: {
    frame: '#2a3f8f',
    canopy: '#f9f5ec',
    scallop: '#e8e4de',
    packetA: '#c9a24a',
    packetB: '#b63735',
    packetC: '#e8e4de',
  },
  market: {
    frame: '#574836',
    canopy: '#b63735',
    scallop: '#f9f5ec',
    packetA: '#e8a825',
    packetB: '#5f8a4a',
    packetC: '#f9f5ec',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'garden',
    options: ['garden', 'ministry', 'market'],
  },
  frame: { type: 'color', default: '#7c6a4e' },
  canopy: { type: 'color', default: '#5f8a4a' },
  packetA: { type: 'color', default: '#e8a825' },
  packetB: { type: 'color', default: '#e98aa6' },
  packetC: { type: 'color', default: '#f9f5ec' },
};

const DARK_BASE = '#33312f';
const BRASS = '#e1af0f';
const CREAM = '#f9f5ec';

function colorize(geo, hexOrColor) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  const col = hexOrColor instanceof THREE.Color ? hexOrColor : new THREE.Color(hexOrColor);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function makeQuad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)
  );
  return g;
}

/**
 * Low-poly box with selective face inclusion to stay lean under 400 tris.
 */
function makeBox(w, h, d, faces = {}) {
  const { px = true, nx = true, py = true, ny = true, pz = true, nz = true } = faces;
  const x0 = -w / 2, x1 = w / 2;
  const y0 = -h / 2, y1 = h / 2;
  const z0 = -d / 2, z1 = d / 2;
  const pos = [];
  const pushQuad = (a, b, c, dPt) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...dPt);
  };
  if (pz) pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  if (nz) pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  if (px) pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
  if (nx) pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  if (py) pushQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
  if (ny) pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * Extrudes a 2D convex polygon in XZ along Y from y0 to y1.
 */
function makePrismY(pts, y0, y1, { capTop = true, capBottom = false } = {}) {
  const pos = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % n];
    pos.push(
      ax, y0, az, bx, y0, bz, bx, y1, bz,
      ax, y0, az, bx, y1, bz, ax, y1, az
    );
  }
  if (capTop) {
    for (let i = 1; i < n - 1; i++) {
      const [x0, z0] = pts[0];
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      pos.push(x0, y1, z0, x1, y1, z1, x2, y1, z2);
    }
  }
  if (capBottom) {
    for (let i = 1; i < n - 1; i++) {
      const [x0, z0] = pts[0];
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      pos.push(x0, y0, z0, x2, y0, z2, x1, y0, z1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * Extrudes a 2D convex polygon in YZ along X from x0 to x1.
 * ptsZY: CCW when viewed from +X. skipEdges: array of edge indices to omit.
 */
function makePrismX(ptsZY, x0, x1, { skipEdges = [], capEnds = true } = {}) {
  const pos = [];
  const n = ptsZY.length;
  if (capEnds) {
    for (let i = 1; i < n - 1; i++) {
      const [z0, y0] = ptsZY[0];
      const [z1, y1] = ptsZY[i];
      const [z2, y2] = ptsZY[i + 1];
      pos.push(x1, y0, z0, x1, y1, z1, x1, y2, z2);
      pos.push(x0, y0, z0, x0, y2, z2, x0, y1, z1);
    }
  }
  for (let i = 0; i < n; i++) {
    if (skipEdges.includes(i)) continue;
    const [az, ay] = ptsZY[i];
    const [bz, by] = ptsZY[(i + 1) % n];
    pos.push(
      x0, ay, az, x0, by, bz, x1, by, bz,
      x0, ay, az, x1, by, bz, x1, ay, az
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * Extrudes a 2D convex polygon in XY along Z from z0 to z1.
 * ptsXY: CCW when viewed from +Z.
 */
function makePrismZ(ptsXY, z0, z1, { capFront = true, capBack = true, skipEdge = -1 } = {}) {
  const pos = [];
  const n = ptsXY.length;
  if (capFront) {
    for (let i = 1; i < n - 1; i++) {
      const [x0, y0] = ptsXY[0];
      const [x1, y1] = ptsXY[i];
      const [x2, y2] = ptsXY[i + 1];
      pos.push(x0, y0, z1, x1, y1, z1, x2, y2, z1);
    }
  }
  if (capBack) {
    for (let i = 1; i < n - 1; i++) {
      const [x0, y0] = ptsXY[0];
      const [x1, y1] = ptsXY[i];
      const [x2, y2] = ptsXY[i + 1];
      pos.push(x0, y0, z0, x2, y2, z0, x1, y1, z0);
    }
  }
  for (let i = 0; i < n; i++) {
    if (i === skipEdge) continue;
    const [ax, ay] = ptsXY[i];
    const [bx, by] = ptsXY[(i + 1) % n];
    pos.push(
      ax, ay, z0, bx, by, z0, bx, by, z1,
      ax, ay, z0, bx, by, z1, ax, ay, z1
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * 3-sided tapered brass ferrule/eyelet (flat face forward +z, watertight around rod, 6 tris).
 */
function makeTaperedTriCollar(cx, cz, yBot, rBot, yTop, rTop) {
  const ring = (r) => [
    [cx - r * 0.866, cz + r * 0.5],
    [cx + r * 0.866, cz + r * 0.5],
    [cx, cz - r],
  ];
  const bot = ring(rBot);
  const top = ring(rTop);
  const pos = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    const [ax, az] = bot[i];
    const [bx, bz] = bot[j];
    const [cxTop, czTop] = top[j];
    const [dxTop, dzTop] = top[i];
    pos.push(
      ax, yBot, az, bx, yBot, bz, cxTop, yTop, czTop,
      ax, yBot, az, cxTop, yTop, czTop, dxTop, yTop, dzTop
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * 4-sided faceted brass pyramid stud facing +z (4 tris).
 */
function makeFacetedStudZ(cx, cy, zBase, r, depth) {
  const apex = [cx, cy, zBase + depth];
  const pts = [
    [cx, cy - r, zBase],
    [cx + r, cy, zBase],
    [cx, cy + r, zBase],
    [cx - r, cy, zBase],
  ];
  const pos = [];
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    pos.push(...a, ...b, ...apex);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function chamferedFrontRectXZ(w, zBack, zFront, chamfer) {
  const hw = w / 2;
  const c = chamfer;
  return [
    [-hw + c, zFront],
    [hw - c, zFront],
    [hw, zFront - c],
    [hw, zBack],
    [-hw, zBack],
    [-hw, zFront - c],
  ];
}

function luminance(hex) {
  const c = new THREE.Color(hex);
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

export function createAsset(opts = {}) {
  const cwKey = opts.colorway && COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwKey];

  const frameHex = opts.frame || cw.frame;
  const canopyHex = opts.canopy || cw.canopy;
  const scallopHex = cw.scallop;
  const packetColors = [
    opts.packetA || cw.packetA,
    opts.packetB || cw.packetB,
    opts.packetC || cw.packetC,
  ];

  const frameDark = new THREE.Color(frameHex).multiplyScalar(0.68);
  const pocketShadow = new THREE.Color(frameHex).multiplyScalar(0.44);
  const canopyDark = new THREE.Color(canopyHex).multiplyScalar(0.76);
  const lightPacketAccent = luminance(canopyHex) < 0.72 ? canopyHex : frameHex;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'seed-rack';

  const staticParts = [];
  const addStatic = (geo, col) => staticParts.push(colorize(geo, col));

  // 1. Stepped Plinth at y = 0 (chamfered front corners, flat back at z = -0.225)
  const zBackWall = -0.20;
  const lowerPlinth = makePrismY(
    chamferedFrontRectXZ(0.75, -0.225, 0.225, 0.04),
    0.0,
    0.055,
    { capTop: true, capBottom: false }
  );
  addStatic(lowerPlinth, DARK_BASE);

  const upperPlinth = makePrismY(
    chamferedFrontRectXZ(0.70, -0.212, 0.195, 0.03),
    0.055,
    0.09,
    { capTop: true, capBottom: false }
  );
  addStatic(upperPlinth, frameDark);

  // 2. Raked Wooden Stand Body with sloped top matching canopy underside (zero gap!)
  const yBase = 0.09;
  const zFrontBot = 0.18;
  const zFrontTop = 0.02;

  const yCanopyBack = 1.155;
  const canopyZFront = 0.205;
  const yCanopyFront = 1.035;
  const canopySlope = (yCanopyBack - yCanopyFront) / (canopyZFront - zBackWall);
  const yCanopyAt = (z) => yCanopyBack - canopySlope * (z - zBackWall);

  const yCheekFrontTop = yCanopyAt(zFrontTop);
  const zFrontAt = (y) => zFrontBot + (zFrontTop - zFrontBot) * ((y - yBase) / (yCheekFrontTop - yBase));
  const rakeAngle = Math.atan2(zFrontBot - zFrontTop, yCheekFrontTop - yBase);

  // Side cheeks: bottom (edge 0) and top buried under canopy (edge 2) omitted
  const cheekPtsZY = [
    [zFrontBot, yBase],
    [zBackWall, yBase],
    [zBackWall, yCanopyBack],
    [zFrontTop, yCheekFrontTop],
  ];
  addStatic(makePrismX(cheekPtsZY, -0.33, -0.29, { skipEdges: [0, 2] }), frameHex);
  addStatic(makePrismX(cheekPtsZY, 0.29, 0.33, { skipEdges: [0, 2] }), frameHex);

  // Flat simple back panel flush with zBackWall up to yCanopyBack (only rear face visible)
  const backPanel = makeBox(0.58, yCanopyBack - yBase, 0.025, {
    px: false, nx: false, ny: false, py: false, pz: false, nz: true,
  });
  backPanel.translate(0, (yBase + yCanopyBack) / 2, zBackWall + 0.0125);
  addStatic(backPanel, frameHex);

  // Lower front apron (only front sloped face visible; back/top/bottom sealed)
  const yTier0 = 0.21;
  const yApronTop = yTier0 - 0.014;
  const apronFront = makeQuad(
    [-0.29, yBase, zFrontAt(yBase)],
    [0.29, yBase, zFrontAt(yBase)],
    [0.29, yApronTop, zFrontAt(yApronTop)],
    [-0.29, yApronTop, zFrontAt(yApronTop)]
  );
  addStatic(apronFront, frameHex);

  // Deep shadow-recessed raked inner backer board behind the 3 tiers of pockets
  const pocketDepth = 0.088;
  const yBackerTop = yCheekFrontTop - 0.01;
  const backerHeight = yBackerTop - yTier0;
  const backerLen = backerHeight / Math.cos(rakeAngle);
  const backerGeo = makeBox(0.58, backerLen, 0.016, {
    px: false, nx: false, py: false, ny: false, nz: false, pz: true,
  });
  backerGeo.rotateX(-rakeAngle);
  const yBackerMid = (yTier0 + yBackerTop) / 2;
  backerGeo.translate(0, yBackerMid, zFrontAt(yBackerMid) - pocketDepth - 0.008);
  addStatic(backerGeo, pocketShadow);

  // 3. Three Tiers of Shallow Pockets + Center Wooden Divider Ribs + 4 Two-Tone Seed Packets per Tier
  const tierFloors = [0.21, 0.49, 0.77];
  const packetXs = [-0.214, -0.082, 0.082, 0.214];
  const packetW = 0.098;
  const packetH = 0.186;
  const packetD = 0.015;
  const headerH = 0.038;
  const lipH = 0.052;
  const lipD = 0.020;

  const heightOffsets = [
    [-0.008, 0.007, -0.004, 0.009],
    [0.006, -0.007, 0.009, -0.005],
    [-0.005, 0.008, -0.006, 0.005],
  ];
  const rollOffsets = [
    [0.022, -0.018, 0.015, -0.024],
    [-0.020, 0.016, -0.022, 0.018],
    [0.014, -0.020, 0.022, -0.016],
  ];

  for (let t = 0; t < tierFloors.length; t++) {
    const yf = tierFloors[t];
    const zf = zFrontAt(yf);

    // Shelf floor (top surface visible inside pocket)
    const floorGeo = makeBox(0.58, 0.016, pocketDepth, {
      px: false, nx: false, pz: false, nz: false, py: true, ny: false,
    });
    floorGeo.translate(0, yf - 0.008, zf - pocketDepth / 2);
    addStatic(floorGeo, frameDark);

    // Front retaining lip along exact front rake (bottom edge 0 omitted)
    const yLipBot = yf - 0.014;
    const yLipTop = yf + lipH;
    const lipPtsZY = [
      [zFrontAt(yLipBot), yLipBot],
      [zFrontAt(yLipBot) - lipD, yLipBot],
      [zFrontAt(yLipTop) - lipD, yLipTop],
      [zFrontAt(yLipTop), yLipTop],
    ];
    addStatic(makePrismX(lipPtsZY, -0.29, 0.29, { skipEdges: [0], capEnds: false }), frameDark);

    // Center wooden pocket divider rib splitting each tier into two 2-packet bays (6 tris)
    const yDivTop = yf + lipH + 0.032;
    const divPtsZY = [
      [zFrontAt(yf) - lipD + 0.001, yf],
      [zFrontAt(yf) - pocketDepth, yf],
      [zFrontAt(yDivTop) - pocketDepth, yDivTop],
      [zFrontAt(yDivTop) - lipD + 0.001, yDivTop],
    ];
    addStatic(makePrismX(divPtsZY, -0.006, 0.006, { skipEdges: [0, 1, 3], capEnds: true }), frameDark);

    // 4 Two-Tone Seed Packets per tier with varied heights & playful slight lean
    for (let i = 0; i < packetXs.length; i++) {
      const ph = packetH + heightOffsets[t][i];
      const bodyH = ph - headerH;
      const tilt = rakeAngle + 0.055 + ((t + i) % 2 === 0 ? -0.012 : 0.012);
      const roll = rollOffsets[t][i];

      const bodyCol = packetColors[(t + i) % 3];
      const headerCol = luminance(bodyCol) > 0.72 ? lightPacketAccent : CREAM;

      const x0 = -packetW / 2, x1 = packetW / 2;
      const z0 = -packetD / 2, z1 = packetD / 2;
      const zSeat = zf - lipD - packetD * 0.5 - 0.018;

      const placePacketGeo = (g) => {
        g.rotateZ(roll);
        g.rotateX(-tilt);
        g.translate(packetXs[i], yf + 0.008, zSeat);
        return g;
      };

      // Body: lower front face + left & right thin edges (6 tris)
      const bodyPos = [];
      const pushQ = (a, b, c, dPt) => bodyPos.push(...a, ...b, ...c, ...a, ...c, ...dPt);
      // Front lower body
      pushQ([x0, 0, z1], [x1, 0, z1], [x1, bodyH, z1], [x0, bodyH, z1]);
      // Right edge
      pushQ([x1, 0, z1], [x1, 0, z0], [x1, ph, z0], [x1, ph, z1]);
      // Left edge
      pushQ([x0, 0, z0], [x0, 0, z1], [x0, ph, z1], [x0, ph, z0]);
      const bodyGeo = new THREE.BufferGeometry();
      bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(bodyPos, 3));
      addStatic(placePacketGeo(bodyGeo), bodyCol);

      // Contrasting top crimp/header band: front header strip (+ top edge on tiers 0 & 1)
      const headPos = [];
      const pushHQ = (a, b, c, dPt) => headPos.push(...a, ...b, ...c, ...a, ...c, ...dPt);
      pushHQ([x0, bodyH, z1], [x1, bodyH, z1], [x1, ph, z1], [x0, ph, z1]);
      if (t < 2) {
        pushHQ([x0, ph, z1], [x1, ph, z1], [x1, ph, z0], [x0, ph, z0]);
      }
      const headGeo = new THREE.BufferGeometry();
      headGeo.setAttribute('position', new THREE.Float32BufferAttribute(headPos, 3));
      addStatic(placePacketGeo(headGeo), headerCol);
    }
  }

  // 4. Striped Market Awning Canopy (5 alternating stripes matching the 5 scallops)
  const canopyThick = 0.032;
  const scallopCount = 5;
  const scallopSpan = 0.72;
  const sw = scallopSpan / scallopCount;
  const xMinC = -scallopSpan / 2;
  const xMaxC = scallopSpan / 2;

  for (let i = 0; i < scallopCount; i++) {
    const sx0 = xMinC + sw * i;
    const sx1 = sx0 + sw;
    const stripeCol = i % 2 === 0 ? canopyHex : scallopHex;

    // Sloped awning roof stripe
    addStatic(
      makeQuad(
        [sx0, yCanopyFront + canopyThick, canopyZFront],
        [sx1, yCanopyFront + canopyThick, canopyZFront],
        [sx1, yCanopyBack + canopyThick, zBackWall],
        [sx0, yCanopyBack + canopyThick, zBackWall]
      ),
      stripeCol
    );
    // Matching front fascia strip
    addStatic(
      makeQuad(
        [sx0, yCanopyFront, canopyZFront],
        [sx1, yCanopyFront, canopyZFront],
        [sx1, yCanopyFront + canopyThick, canopyZFront],
        [sx0, yCanopyFront + canopyThick, canopyZFront]
      ),
      stripeCol
    );
  }

  // Canopy left & right end caps, rear fascia, and shaded underside
  addStatic(
    makeQuad(
      [xMinC, yCanopyBack, zBackWall],
      [xMinC, yCanopyFront, canopyZFront],
      [xMinC, yCanopyFront + canopyThick, canopyZFront],
      [xMinC, yCanopyBack + canopyThick, zBackWall]
    ),
    canopyHex
  );
  addStatic(
    makeQuad(
      [xMaxC, yCanopyFront, canopyZFront],
      [xMaxC, yCanopyBack, zBackWall],
      [xMaxC, yCanopyBack + canopyThick, zBackWall],
      [xMaxC, yCanopyFront + canopyThick, canopyZFront]
    ),
    canopyHex
  );
  addStatic(
    makeQuad(
      [xMaxC, yCanopyBack, zBackWall],
      [xMinC, yCanopyBack, zBackWall],
      [xMinC, yCanopyBack + canopyThick, zBackWall],
      [xMaxC, yCanopyBack + canopyThick, zBackWall]
    ),
    canopyHex
  );
  addStatic(
    makeQuad(
      [xMinC, yCanopyBack, zBackWall],
      [xMaxC, yCanopyBack, zBackWall],
      [xMaxC, yCanopyFront, canopyZFront],
      [xMinC, yCanopyFront, canopyZFront]
    ),
    canopyDark
  );

  // 5 Chunky Alternating Scalloped Valance Lobes matching awning stripes
  const sh = 0.058;
  const sd = 0.025;
  const chamferS = 0.027;
  const scallopPtsXY = [
    [-sw / 2 + 0.003, 0],
    [-sw / 2 + chamferS, -sh],
    [sw / 2 - chamferS, -sh],
    [sw / 2 - 0.003, 0],
  ];
  for (let i = 0; i < scallopCount; i++) {
    const sx = xMinC + sw * (i + 0.5);
    const sGeo = makePrismZ(scallopPtsXY, canopyZFront - sd, canopyZFront, {
      capFront: true,
      capBack: i === 0 || i === scallopCount - 1,
      skipEdge: 3,
    });
    sGeo.translate(sx, yCanopyFront + 0.002, 0);
    addStatic(sGeo, i % 2 === 0 ? canopyHex : scallopHex);
  }

  // 5. Header Gallows Posts, Crossbar, Hanging Rods & Upper Brass Eyelets
  const postZ = -0.03;
  const postY0 = yCanopyAt(postZ);
  const postY1 = 1.46;
  for (const px of [-0.332, 0.332]) {
    const post = makeBox(0.036, postY1 - postY0, 0.038, {
      py: false, ny: false, px: true, nx: true, pz: true, nz: true,
    });
    post.translate(px, (postY0 + postY1) / 2, postZ);
    addStatic(post, frameHex);
  }

  // Top horizontal timber crossbar (y: 1.46..1.50, total height = 1.50m)
  const crossbar = makeBox(0.74, 0.04, 0.05);
  crossbar.translate(0, 1.48, postZ);
  addStatic(crossbar, frameDark);

  // Two short dark iron hanging rods + upper tapered brass hanging eyelets at crossbar
  const signPivotY = 1.41;
  const signPivotZ = postZ;
  for (const rx of [-0.20, 0.20]) {
    // 3-sided rod (6 tris)
    addStatic(
      makeTaperedTriCollar(rx, signPivotZ, signPivotY - 0.002, 0.0085, postY1 + 0.002, 0.0085),
      DARK_BASE
    );
    // Upper brass eyelet collar where rod meets crossbar underside (6 tris)
    addStatic(
      makeTaperedTriCollar(rx, signPivotZ, postY1 - 0.015, 0.0095, postY1 + 0.001, 0.017),
      BRASS
    );
  }

  // Merge all static geometry into one mesh
  const staticGeo = mergeGeometries(staticParts, false);
  const staticMesh = new THREE.Mesh(staticGeo, material);
  staticMesh.name = 'stand-body';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // 6. Moving Part: `sign` (hinge on X, range [0, 8], pivot at header board's top edge)
  const signGroup = new THREE.Group();
  signGroup.name = 'sign';
  signGroup.position.set(0, signPivotY, signPivotZ);

  const signParts = [];
  const addSign = (geo, col) => signParts.push(colorize(geo, col));

  const boardW = 0.58;
  const boardH = 0.175;
  const boardD = 0.022;
  const faceW = 0.54;
  const faceH = 0.135; // exact 4:1 ratio
  const barW = (boardW - faceW) / 2;
  const barH = (boardH - faceH) / 2;
  const bezelD = 0.014;

  // Backing board (pz hidden behind bezel + header-face)
  const boardGeo = makeBox(boardW, boardH, boardD, { pz: false });
  boardGeo.translate(0, -boardH / 2, 0);
  addSign(boardGeo, frameHex);

  // Real 4-bar recessed bezel around `header-face`
  const zBezelCenter = boardD / 2 + bezelD / 2;
  const topBar = makeBox(boardW, barH, bezelD, { nz: false });
  topBar.translate(0, -barH / 2, zBezelCenter);
  addSign(topBar, frameDark);

  const botBar = makeBox(boardW, barH, bezelD, { nz: false });
  botBar.translate(0, -boardH + barH / 2, zBezelCenter);
  addSign(botBar, frameDark);

  const leftBar = makeBox(barW, faceH, bezelD, { nz: false, py: false, ny: false });
  leftBar.translate(-boardW / 2 + barW / 2, -boardH / 2, zBezelCenter);
  addSign(leftBar, frameDark);

  const rightBar = makeBox(barW, faceH, bezelD, { nz: false, py: false, ny: false });
  rightBar.translate(boardW / 2 - barW / 2, -boardH / 2, zBezelCenter);
  addSign(rightBar, frameDark);

  // Lower brass hanging eyelets where rods meet header board top edge (swing with sign!)
  for (const rx of [-0.20, 0.20]) {
    addSign(
      makeTaperedTriCollar(rx, 0, -0.001, 0.017, 0.015, 0.0095),
      BRASS
    );
  }

  // Tactile accent: two faceted brass corner studs at header's upper bezel corners
  for (const bx of [-boardW / 2 + 0.020, boardW / 2 - 0.020]) {
    addSign(
      makeFacetedStudZ(bx, -0.016, boardD / 2 + bezelD, 0.013, 0.009),
      BRASS
    );
  }

  const signGeo = mergeGeometries(signParts, false);
  const signMesh = new THREE.Mesh(signGeo, material);
  signMesh.name = 'sign-frame';
  signMesh.castShadow = true;
  signMesh.receiveShadow = true;
  signGroup.add(signMesh);

  // Named face: `header-face` (0.54 x 0.135m, 4:1, +z, 2-tri quad, UV [0..1])
  const headerFaceGeo = new THREE.PlaneGeometry(faceW, faceH);
  const hfCount = headerFaceGeo.attributes.position.count;
  const hfCol = new THREE.Color(CREAM);
  const hfColors = new Float32Array(hfCount * 3);
  for (let i = 0; i < hfCount; i++) {
    hfColors[i * 3] = hfCol.r;
    hfColors[i * 3 + 1] = hfCol.g;
    hfColors[i * 3 + 2] = hfCol.b;
  }
  headerFaceGeo.setAttribute('color', new THREE.BufferAttribute(hfColors, 3));
  const headerFaceMesh = new THREE.Mesh(headerFaceGeo, material);
  headerFaceMesh.name = 'header-face';
  headerFaceMesh.position.set(0, -boardH / 2, boardD / 2 + 0.0015);
  signGroup.add(headerFaceMesh);

  root.add(signGroup);

  return root;
}

export default createAsset;
