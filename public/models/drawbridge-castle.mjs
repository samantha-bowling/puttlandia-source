import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  bridge: { axis: 'x', range: [0, 90] },
  portcullis: { axis: 'y', range: [0, 1.3], type: 'slide' },
  'flag-left': { axis: 'y', range: [0, 360] },
  'flag-right': { axis: 'y', range: [0, 360] },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'storybook',
    options: ['storybook', 'sandcastle', 'candy'],
  },
  walls: { type: 'color', default: '#bdb4a6' },
  trim: { type: 'color', default: '#e8e4de' },
  caps: { type: 'color', default: '#b63735' },
  bridge: { type: 'color', default: '#7c6a4e' },
};

const COLORWAYS = {
  storybook: {
    walls: '#bdb4a6',
    trim: '#e8e4de',
    caps: '#b63735',
    bridge: '#7c6a4e',
  },
  sandcastle: {
    walls: '#e8a825',
    trim: '#f9f5ec',
    caps: '#c9a24a',
    bridge: '#7c6a4e',
  },
  candy: {
    walls: '#e98aa6',
    trim: '#f9f5ec',
    caps: '#9a8cc4',
    bridge: '#e8e4de',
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

function addBezelFrame(addFn, cx, cy, zBack, outerW, outerH, barW, depth, colorHex) {
  const zCenter = zBack + depth / 2;
  const innerH = outerH - barW * 2;

  const top = new THREE.BoxGeometry(outerW, barW, depth);
  top.translate(cx, cy + outerH / 2 - barW / 2, zCenter);
  addFn(top, colorHex);

  const bottom = new THREE.BoxGeometry(outerW, barW, depth);
  bottom.translate(cx, cy - outerH / 2 + barW / 2, zCenter);
  addFn(bottom, colorHex);

  const left = new THREE.BoxGeometry(barW, innerH, depth);
  left.translate(cx - outerW / 2 + barW / 2, cy, zCenter);
  addFn(left, colorHex);

  const right = new THREE.BoxGeometry(barW, innerH, depth);
  right.translate(cx + outerW / 2 - barW / 2, cy, zCenter);
  addFn(right, colorHex);
}

// Builds the gatehouse central wall with a 1.5 wide x 1.3 tall arched opening
function makeArchWallGeometry(totalW, totalH, depth, archW, archSpringY, archCrownY, segs = 4) {
  const halfW = totalW / 2;
  const halfArch = archW / 2;
  const archRise = archCrownY - archSpringY;

  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfArch, 0);
  shape.lineTo(-halfArch, archSpringY);

  for (let i = 1; i <= segs; i++) {
    const a = Math.PI - (Math.PI * i) / segs;
    const x = Math.cos(a) * halfArch;
    const y = archSpringY + Math.sin(a) * archRise;
    shape.lineTo(x, y);
  }

  shape.lineTo(halfArch, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, totalH);
  shape.lineTo(-halfW, totalH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// Builds a dark tunnel liner shell strictly lining the inside of the 1.5 x 1.3 arch
function makeTunnelLinerGeometry(archW, archSpringY, archCrownY, length, wallThick = 0.04, segs = 4) {
  const halfArch = archW / 2;
  const archRise = archCrownY - archSpringY;

  const shape = new THREE.Shape();
  shape.moveTo(-(halfArch + wallThick), 0);
  shape.lineTo(-(halfArch + wallThick), archSpringY);
  for (let i = 1; i <= segs; i++) {
    const a = Math.PI - (Math.PI * i) / segs;
    shape.lineTo(
      Math.cos(a) * (halfArch + wallThick),
      archSpringY + Math.sin(a) * (archRise + wallThick)
    );
  }
  shape.lineTo(halfArch + wallThick, 0);

  shape.lineTo(halfArch, 0);
  shape.lineTo(halfArch, archSpringY);
  for (let i = 1; i <= segs; i++) {
    const a = (Math.PI * i) / segs;
    shape.lineTo(Math.cos(a) * halfArch, archSpringY + Math.sin(a) * archRise);
  }
  shape.lineTo(-halfArch, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -length / 2);
  return geo;
}

// Builds a double-bevelled drawbridge deck in local bridge coords:
// y_local in [0, totalLen]; z_local in [zTop, zBot] where zTop = -0.04 (top at y=0.08 when flat)
// and zBot = +0.032 (underside when flat; iron straps sit flush at +0.032..+0.040 -> y=0 when flat).
// Both inner end (y_local = 0..innerBevel) and outer end (y_local = totalLen-outerBevel..totalLen)
// slope smoothly down to y = 0 (z_local = +0.04) so a rolling ball meets zero step at either end!
function makeDoubleBevelDeck(width, totalLen, innerBevel, outerBevel, zTop, zBot) {
  const shape = new THREE.Shape();
  shape.moveTo(0, zBot);
  shape.lineTo(totalLen, zBot);
  shape.lineTo(totalLen - outerBevel, zTop);
  shape.lineTo(innerBevel, zTop);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    steps: 1,
  });
  // Map shape X -> local Y, shape Y -> local Z, extrude Z -> local X
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i) - width / 2;
    pos.setXYZ(i, sz, sx, sy);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// Builds a crisp triangular pennant cloth extending along +x from a flagpole at x = 0
function makePennantCloth(len, height, thickness) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -height / 2);
  shape.lineTo(len, 0);
  shape.lineTo(0, height / 2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const wallsColor = opts.walls ?? preset.walls;
  const trimColor = opts.trim ?? preset.trim;
  const capsColor = opts.caps ?? preset.caps;
  const bridgeColor = opts.bridge ?? preset.bridge;

  const tunnelDark = '#33312f';
  const ironDark = '#211f1d';
  const brassAccent = '#e1af0f';
  const bannerCream = '#f9f5ec';
  const bridgePlankDark =
    bridgeColor.toLowerCase() === '#7c6a4e' ? '#574836' : trimColor;

  // Alternating warm flagstone tones for the overhead stone wall-walk (never dark!)
  const flagstoneA = trimColor;
  const flagstoneB =
    trimColor.toLowerCase() === '#f9f5ec' ? '#e8e4de' : '#d6cfc2';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'drawbridge-castle';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Key layout constants (course units: y = 0 turf, +z front)
  const frontZ = 0.80;
  const backZ = -0.80;
  const recessFrontZ = 0.62; // Recessed central gatehouse face behind closed drawbridge
  const gatehouseW = 2.40;
  const gatehouseH = 2.24; // Gatehouse wall-walk top; crenellations rise to ~2.44
  const archW = 1.50;
  const archSpringY = 0.86;
  const archCrownY = 1.30;

  // --- 1. Gatehouse Main Arched Block ---
  const mainDepth = recessFrontZ - backZ; // 1.42
  const mainCenterZ = (recessFrontZ + backZ) / 2; // -0.09
  const archWallGeo = makeArchWallGeometry(
    gatehouseW,
    gatehouseH,
    mainDepth,
    archW + 0.06,
    archSpringY,
    archCrownY + 0.03,
    4
  );
  archWallGeo.translate(0, 0, mainCenterZ);
  addStatic(archWallGeo, wallsColor);

  // Dark tunnel interior liner (#33312f), exact 1.50 wide x 1.30 tall opening
  const linerGeo = makeTunnelLinerGeometry(
    archW,
    archSpringY,
    archCrownY,
    mainDepth + 0.01,
    0.04,
    4
  );
  linerGeo.translate(0, 0, mainCenterZ);
  addStatic(linerGeo, tunnelDark);

  // Flanking front portal piers extending from recessFrontZ (0.62) to frontZ (0.80)
  // Positioned strictly outside |x| >= 0.78 so the 1.50-wide bridge clears cleanly
  const pierW = 0.42;
  const pierD = frontZ - recessFrontZ; // 0.18
  const pierCenterZ = (frontZ + recessFrontZ) / 2; // 0.71
  for (const side of [-1, 1]) {
    const pierGeo = new THREE.BoxGeometry(pierW, gatehouseH, pierD);
    pierGeo.translate(side * (0.78 + pierW / 2), gatehouseH / 2, pierCenterZ);
    addStatic(pierGeo, wallsColor);
  }

  // --- 2. Grounded Stepped Stone Plinth Rim at y = 0 ---
  const plinthH = 0.14;
  for (const side of [-1, 1]) {
    const gPlinth = new THREE.BoxGeometry(0.50, plinthH, frontZ - backZ + 0.16);
    gPlinth.translate(side * 1.02, plinthH / 2, 0);
    addStatic(gPlinth, trimColor);
  }

  // --- 3. Stone Wall-Walk Roof (Flagstone Seams) & 4-Sided Crenellations (NEVER dark!) ---
  const cornice = new THREE.BoxGeometry(gatehouseW + 0.10, 0.08, frontZ - backZ + 0.08);
  cornice.translate(0, gatehouseH + 0.02, 0);
  addStatic(cornice, trimColor);

  // Alternating stone flagstone tiles on the wall-walk (3 columns x 2 rows)
  const tileCols = 3;
  const tileRows = 2;
  const walkW = gatehouseW - 0.24;
  const walkD = mainDepth - 0.16;
  const tileW = walkW / tileCols;
  const tileD = walkD / tileRows;
  for (let c = 0; c < tileCols; c++) {
    for (let r = 0; r < tileRows; r++) {
      const tx = -walkW / 2 + (c + 0.5) * tileW;
      const tz = mainCenterZ - walkD / 2 + (r + 0.5) * tileD;
      const tile = new THREE.BoxGeometry(tileW - 0.02, 0.04, tileD - 0.02);
      tile.translate(tx, gatehouseH + 0.06, tz);
      addStatic(tile, (c + r) % 2 === 0 ? flagstoneA : flagstoneB);
    }
  }

  // Crenellations on ALL FOUR sides in a regular rhythm (topping out at y = 2.44)
  const merlonY = gatehouseH + 0.14; // 2.38 center, top at 2.48
  const merlonH = 0.18;
  // Front & rear merlons (3 each)
  for (const mx of [-0.82, 0.0, 0.82]) {
    const fm = new THREE.BoxGeometry(0.42, merlonH, 0.16);
    fm.translate(mx, merlonY, recessFrontZ - 0.04);
    addStatic(fm, wallsColor);

    const bm = new THREE.BoxGeometry(0.42, merlonH, 0.16);
    bm.translate(mx, merlonY, backZ + 0.08);
    addStatic(bm, wallsColor);
  }
  // Left & right side merlons (2 each, completing all four sides!)
  for (const side of [-1, 1]) {
    for (const mz of [-0.36, 0.22]) {
      const sm = new THREE.BoxGeometry(0.16, merlonH, 0.36);
      sm.translate(side * (gatehouseW / 2 - 0.08), merlonY, mz);
      addStatic(sm, wallsColor);
    }
  }

  // --- 4. Two Tall Flanking Round Towers (Cap Tips at 3.60!) ---
  const towerX = 1.44;
  const towerR = 0.45;
  const towerShaftTop = 2.66;
  const corbelY = 2.70;
  const capBaseY = 2.74; // Seated 0.03 inside corbel top (2.77) for zero air gap
  const capTipY = 3.60;
  const capH = capTipY - capBaseY; // 0.86

  for (const side of [-1, 1]) {
    const tx = side * towerX;

    // Stepped tower plinth at y = 0 (6-sided, rotated 30 deg so flat face faces +z)
    const tPlinth = new THREE.CylinderGeometry(0.52, 0.55, plinthH, 6);
    tPlinth.rotateY(Math.PI / 6);
    tPlinth.translate(tx, plinthH / 2, 0);
    addStatic(tPlinth, trimColor);

    // Tall 6-sided tower shaft (open-ended, rotated 30 deg so flat face faces +z cleanly!)
    const shaft = new THREE.CylinderGeometry(towerR, towerR + 0.02, towerShaftTop - plinthH, 6, 1, true);
    shaft.rotateY(Math.PI / 6);
    shaft.translate(tx, plinthH + (towerShaftTop - plinthH) / 2, 0);
    addStatic(shaft, wallsColor);

    // Upper corbel trim ring (6-sided, matched 30 deg rotation)
    const corbel = new THREE.CylinderGeometry(0.52, 0.47, 0.14, 6);
    corbel.rotateY(Math.PI / 6);
    corbel.translate(tx, corbelY, 0);
    addStatic(corbel, trimColor);

    // Crenellated ring of 4 chunky merlons under each cap
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      const tm = new THREE.BoxGeometry(0.22, 0.16, 0.16);
      tm.rotateY(-a);
      tm.translate(tx + Math.cos(a) * 0.43, corbelY + 0.14, Math.sin(a) * 0.43);
      addStatic(tm, wallsColor);
    }

    // Tall conical cap seated cleanly into corbel rim, rising to y = 3.60 (6-sided, matched 30 deg)
    const cone = new THREE.ConeGeometry(0.54, capH, 6);
    cone.rotateY(Math.PI / 6);
    cone.translate(tx, capBaseY + capH / 2, 0);
    addStatic(cone, capsColor);

    // Two arrow slits centered cleanly on the flat +z face (z_face ~ 0.395, zero ridge split!)
    const slit1 = new THREE.BoxGeometry(0.09, 0.34, 0.05);
    slit1.translate(tx, 1.96, 0.398);
    addStatic(slit1, ironDark);

    const slit2 = new THREE.BoxGeometry(0.09, 0.34, 0.05);
    slit2.translate(tx, 1.12, 0.404);
    addStatic(slit2, ironDark);
  }

  // --- 5. Gateway: Voussoirs, Rope-Winch Drums & Rear Polish ---
  const halfArch = archW / 2;
  const archRise = archCrownY - archSpringY;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI - (Math.PI * (i + 0.5)) / 5;
    const vx = Math.cos(a) * (halfArch + 0.07);
    const vy = archSpringY + Math.sin(a) * (archRise + 0.07);
    const rotZ = a - Math.PI / 2;

    const fv = new THREE.BoxGeometry(0.26, 0.14, 0.05);
    fv.rotateZ(rotZ);
    fv.translate(vx, vy, recessFrontZ + 0.015);
    addStatic(fv, trimColor);
  }

  // Rear keystone + side voussoirs (3 stones) & rear trim plaque
  for (let i = 0; i < 3; i++) {
    const a = Math.PI - (Math.PI * (i + 0.5)) / 3;
    const vx = Math.cos(a) * (halfArch + 0.07);
    const vy = archSpringY + Math.sin(a) * (archRise + 0.07);
    const rotZ = a - Math.PI / 2;

    const bv = new THREE.BoxGeometry(0.32, 0.14, 0.05);
    bv.rotateZ(rotZ);
    bv.translate(vx, vy, backZ - 0.015);
    addStatic(bv, trimColor);
  }

  const backPlaque = new THREE.BoxGeometry(1.06, 0.50, 0.05);
  backPlaque.translate(0, 1.78, backZ - 0.015);
  addStatic(backPlaque, trimColor);

  const backSlot = new THREE.BoxGeometry(0.64, 0.12, 0.04);
  backSlot.translate(0, 1.78, backZ - 0.035);
  addStatic(backSlot, tunnelDark);

  // Two decorative rope-winch drums above & flanking the arch (no chains!)
  for (const side of [-1, 1]) {
    const wx = side * 0.56;
    const wy = 1.56;
    const drum = new THREE.BoxGeometry(0.22, 0.13, 0.11);
    drum.rotateX(Math.PI / 4);
    drum.translate(wx, wy, recessFrontZ + 0.015);
    addStatic(drum, bridgePlankDark);
  }

  // --- 6. Recessed 3D Banner Bezel & Hanging Rod Above Front Arch ---
  const bannerY = 1.78;
  const bannerW = 0.60;
  const bannerH = 0.90;
  const bezelBar = 0.04;
  addBezelFrame(
    addStatic,
    0,
    bannerY,
    recessFrontZ - 0.005,
    bannerW + bezelBar * 2,
    bannerH + bezelBar * 2,
    bezelBar,
    0.032,
    trimColor
  );

  const bannerRod = new THREE.BoxGeometry(bannerW + 0.20, 0.04, 0.04);
  bannerRod.translate(0, bannerY + bannerH / 2 + bezelBar + 0.005, recessFrontZ + 0.015);
  addStatic(bannerRod, brassAccent);

  // Merge static castle geometry into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'castle-body';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- Named Face: banner-face (0.60 x 0.90, 2-tri quad, UV 0..1) ---
  const bannerFace = makeNamedFaceQuad(
    'banner-face',
    bannerW,
    bannerH,
    bannerCream,
    material
  );
  bannerFace.position.set(0, bannerY, recessFrontZ + 0.016);
  root.add(bannerFace);

  // --- Moving Parts: flag-left & flag-right (hinge on y, range [0, 360]) ---
  // Pivoted at each tower cap tip (±towerX, capTipY, 0)
  for (const [flagName, side] of [['flag-left', -1], ['flag-right', 1]]) {
    const flagGroup = new THREE.Group();
    flagGroup.name = flagName;
    flagGroup.position.set(side * towerX, capTipY, 0);

    const fParts = [];
    const addFlag = (geo, colorHex) => {
      fParts.push(paintGeometry(geo, colorHex));
      geo.dispose();
    };

    // Short brass flagpole embedded 0.16 solidly inside the pointed cone tip
    const pole = new THREE.BoxGeometry(0.035, 0.52, 0.035);
    pole.translate(0, 0.10, 0);
    addFlag(pole, brassAccent);

    // Small triangular pennant cloth waving along +x
    const cloth = makePennantCloth(0.38, 0.20, 0.025);
    cloth.translate(0.018, 0.25, 0);
    addFlag(cloth, capsColor);

    const mergedFlag = mergeGeometries(fParts, false);
    fParts.forEach((g) => g.dispose());
    const flagMesh = new THREE.Mesh(mergedFlag, material);
    flagMesh.name = `${flagName}-mesh`;
    flagMesh.castShadow = true;
    flagMesh.receiveShadow = true;
    flagGroup.add(flagMesh);
    root.add(flagGroup);
  }

  // --- Moving Part: bridge (hinge on x, range [0, 90] deg) ---
  // Pivot at (0, 0.04, frontZ).
  // At 90 deg: deck top is y = 0.08 (<= 0.10!), inner end bevelled flush to y = 0,
  // outer end bevelled flush to y = 0, side kerbs strictly outside x = ±0.65 (at ±0.68..±0.75).
  // At 0 deg: upright closing gateway, outside face shows iron straps & top pull-ring!
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'bridge';
  bridgeGroup.position.set(0, 0.04, frontZ);

  const bridgeParts = [];
  const addBridge = (geo, colorHex) => {
    bridgeParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  const deckW = 1.54;
  const bridgeLen = 2.20;
  const zTop = -0.04;   // y_world = 0.08 when flat at 90 deg
  const zBot = 0.032;   // leaves 0.008 flush pocket for iron straps so max z_local === 0.040 (y_world = 0.00)

  // Double-bevelled plank deck (inner bevel 0.16 at hinge, outer bevel 0.18 at far tip)
  const deckGeo = makeDoubleBevelDeck(deckW, bridgeLen, 0.16, 0.18, zTop, zBot);
  addBridge(deckGeo, bridgeColor);

  // Low side kerbs strictly outside x = ±0.71 (x = ±0.71..±0.77, height 0.045 above deck top)
  // Guarantees 0.56 ball at x = ±0.45 clears kerbs & knobs by > 0.30 at every z!
  for (const side of [-1, 1]) {
    const kerb = new THREE.BoxGeometry(0.06, bridgeLen - 0.36, 0.045);
    kerb.translate(side * 0.74, 0.16 + (bridgeLen - 0.36) / 2, zTop - 0.0225);
    addBridge(kerb, bridgePlankDark);

    // Iron bolt on each kerb (strictly outside x = ±0.72)
    const bolt = new THREE.BoxGeometry(0.04, 0.04, 0.016);
    bolt.translate(side * 0.74, 1.00, zTop - 0.052);
    addBridge(bolt, ironDark);

    // Brass chain-ring knob on outer end of kerb (strictly outside x = ±0.72)
    const knob = new THREE.BoxGeometry(0.05, 0.06, 0.04);
    knob.translate(side * 0.745, bridgeLen - 0.24, zTop - 0.055);
    addBridge(knob, brassAccent);

    // Hinge axle pin at pivot corners
    const pin = new THREE.BoxGeometry(0.08, 0.06, 0.06);
    pin.translate(side * (deckW / 2 + 0.02), 0.01, 0);
    addBridge(pin, ironDark);
  }

  // Outside face of raised bridge (z_local = +0.032..+0.040 -> flush at y=0 when flat!):
  // 3 horizontal iron straps + bold brass pull-ring at top
  for (const sy of [0.42, 1.12, 1.82]) {
    const hStrap = new THREE.BoxGeometry(deckW - 0.06, 0.11, 0.008);
    hStrap.translate(0, sy, 0.036);
    addBridge(hStrap, ironDark);
  }
  // Bold iron pull-ring at the top of the outside face (4-bar square ring frame)
  const ringY = 1.50;
  const ringR = 0.14;
  const ringBar = 0.04;
  const rTop = new THREE.BoxGeometry(ringR * 2, ringBar, 0.008);
  rTop.translate(0, ringY + ringR - ringBar / 2, 0.036);
  addBridge(rTop, brassAccent);
  const rBot = new THREE.BoxGeometry(ringR * 2, ringBar, 0.008);
  rBot.translate(0, ringY - ringR + ringBar / 2, 0.036);
  addBridge(rBot, brassAccent);
  for (const side of [-1, 1]) {
    const rSide = new THREE.BoxGeometry(ringBar, ringR * 2 - ringBar * 2, 0.008);
    rSide.translate(side * (ringR - ringBar / 2), ringY, 0.036);
    addBridge(rSide, brassAccent);
  }

  const mergedBridge = mergeGeometries(bridgeParts, false);
  bridgeParts.forEach((g) => g.dispose());
  const bridgeMesh = new THREE.Mesh(mergedBridge, material);
  bridgeMesh.name = 'bridge-mesh';
  bridgeMesh.castShadow = true;
  bridgeMesh.receiveShadow = true;
  bridgeGroup.add(bridgeMesh);
  root.add(bridgeGroup);

  // --- Moving Part: portcullis (slide on y, range [0, 1.3]) ---
  // Origin at (0, 0, 0). Set 0.25 inside front of tunnel (z = 0.55).
  // Height 0.94: at 0 touches floor y=0; at 1.3 sits at y=1.30..2.24 (hidden below 2.26 wall-walk).
  const portcullisGroup = new THREE.Group();
  portcullisGroup.name = 'portcullis';

  const portParts = [];
  const addPort = (geo, colorHex) => {
    portParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  const portZ = frontZ - 0.25; // 0.55
  const portH = 0.94;
  const barThick = 0.07;

  for (const bx of [-0.46, 0, 0.46]) {
    const vBar = new THREE.BoxGeometry(barThick, portH, barThick);
    vBar.translate(bx, portH / 2, portZ);
    addPort(vBar, ironDark);
  }

  for (const by of [0.24, 0.68]) {
    const hBar = new THREE.BoxGeometry(1.42, barThick, barThick);
    hBar.translate(0, by, portZ);
    addPort(hBar, ironDark);
  }

  const mergedPort = mergeGeometries(portParts, false);
  portParts.forEach((g) => g.dispose());
  const portMesh = new THREE.Mesh(mergedPort, material);
  portMesh.name = 'portcullis-mesh';
  portMesh.castShadow = true;
  portMesh.receiveShadow = true;
  portcullisGroup.add(portMesh);
  root.add(portcullisGroup);

  // --- Anchors (empty Object3Ds, unchanged) ---
  const anchorIn = new THREE.Object3D();
  anchorIn.name = 'anchor-in';
  anchorIn.position.set(0, 0.28, frontZ);
  root.add(anchorIn);

  const anchorOut = new THREE.Object3D();
  anchorOut.name = 'anchor-out';
  anchorOut.position.set(0, 0.28, backZ);
  root.add(anchorOut);

  return root;
}

export default createAsset;
