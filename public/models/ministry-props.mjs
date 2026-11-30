import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  stamp: { axis: 'y', range: [0, -0.03], type: 'slide' },
  'pad-lid': { axis: 'x', range: [0, -100] },
};

const COLORWAYS = {
  ministry: {
    main: '#7c6a4e',
    trim: '#e1af0f',
    paper: '#f9f5ec',
    ink: '#b63735',
    sashMain: '#2a3f8f',
    bootMain: '#574836',
  },
  post: {
    main: '#2a3f8f',
    trim: '#b63735',
    paper: '#f9f5ec',
    ink: '#2a3f8f',
    sashMain: '#b63735',
    bootMain: '#2a3f8f',
  },
  plain: {
    main: '#574836',
    trim: '#c9a24a',
    paper: '#e8e4de',
    ink: '#33312f',
    sashMain: '#574836',
    bootMain: '#7c6a4e',
  },
};

export const params = {
  kind: {
    type: 'choice',
    default: 'rubber-stamp',
    options: ['rubber-stamp', 'ink-pad', 'stamp-set', 'envelope', 'postcard', 'sash', 'plaque-post', 'old-boot'],
  },
  colorway: {
    type: 'choice',
    default: 'ministry',
    options: ['ministry', 'post', 'plain'],
  },
  main: { type: 'color', default: '#7c6a4e' },
  trim: { type: 'color', default: '#e1af0f' },
  paper: { type: 'color', default: '#f9f5ec' },
};

const DARK = '#211f1d';
const CHARCOAL = '#33312f';
const CREAM = '#f9f5ec';
const WARM_CREAM = '#e8e4de';
const WOOD_DARK = '#574836';
const WOOD_LIGHT = '#7c6a4e';
const CHROME = '#c9ced8';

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

function makeRoundedRectShape(width, height, radius, cornerSteps = 1) {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w - 0.0005, h - 0.0005);
  const shape = new THREE.Shape();
  const corners = [
    [w - r, -h + r, -Math.PI / 2, 0],
    [w - r, h - r, 0, Math.PI / 2],
    [-w + r, h - r, Math.PI / 2, Math.PI],
    [-w + r, -h + r, Math.PI, (3 * Math.PI) / 2],
  ];
  let first = true;
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= cornerSteps; i++) {
      const a = a0 + ((a1 - a0) * i) / cornerSteps;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (first) {
        shape.moveTo(x, y);
        first = false;
      } else {
        shape.lineTo(x, y);
      }
    }
  }
  shape.closePath();
  return shape;
}

function makeChamferedBoxY(width, height, depth, radius, cornerSteps = 1) {
  const shape = makeRoundedRectShape(width, depth, radius, cornerSteps);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height / 2, 0);
  return geo;
}

function makeChamferedBoxZ(width, height, depth, radius, cornerSteps = 1) {
  const shape = makeRoundedRectShape(width, height, radius, cornerSteps);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function makeLatheSolid(profile, segs, defaultHex) {
  const positions = [];
  const colors = [];
  const cDef = new THREE.Color(defaultHex);

  for (let j = 0; j < profile.length - 1; j++) {
    const [r0, y0, hexOverride] = profile[j];
    const [r1, y1] = profile[j + 1];
    const c = hexOverride ? new THREE.Color(hexOverride) : cDef;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const s0 = Math.sin(a0), c0 = Math.cos(a0);
      const s1 = Math.sin(a1), c1 = Math.cos(a1);

      if (r0 < 1e-5 && r1 > 1e-5) {
        pushTri(positions, colors, [0, y0, 0], [s1 * r1, y1, c1 * r1], [s0 * r1, y1, c0 * r1], c);
      } else if (r1 < 1e-5 && r0 > 1e-5) {
        pushTri(positions, colors, [s0 * r0, y0, c0 * r0], [s1 * r0, y0, c1 * r0], [0, y1, 0], c);
      } else if (r0 > 1e-5 && r1 > 1e-5) {
        pushQuad(
          positions,
          colors,
          [s0 * r0, y0, c0 * r0],
          [s1 * r0, y0, c1 * r0],
          [s1 * r1, y1, c1 * r1],
          [s0 * r1, y1, c0 * r1],
          c,
        );
      }
    }
  }
  return makeRawGeo(positions, colors);
}

function makeLoftedMesh(rings, capStart, capEnd, colorFn) {
  const positions = [];
  const colors = [];
  const n = rings[0].length;

  for (let j = 0; j < rings.length - 1; j++) {
    const r0 = rings[j];
    const r1 = rings[j + 1];
    for (let i = 0; i < n; i++) {
      const inext = (i + 1) % n;
      pushQuad(positions, colors, r0[i], r0[inext], r1[inext], r1[i], colorFn(j, i));
    }
  }

  if (capStart) {
    const r0 = rings[0];
    const center = [
      r0.reduce((s, p) => s + p[0], 0) / n,
      r0.reduce((s, p) => s + p[1], 0) / n,
      r0.reduce((s, p) => s + p[2], 0) / n,
    ];
    for (let i = 0; i < n; i++) {
      pushTri(positions, colors, center, r0[(i + 1) % n], r0[i], colorFn(0, i));
    }
  }

  if (capEnd) {
    const rL = rings[rings.length - 1];
    const center = [
      rL.reduce((s, p) => s + p[0], 0) / n,
      rL.reduce((s, p) => s + p[1], 0) / n,
      rL.reduce((s, p) => s + p[2], 0) / n,
    ];
    for (let i = 0; i < n; i++) {
      pushTri(positions, colors, center, rL[i], rL[(i + 1) % n], colorFn(rings.length - 1, i));
    }
  }

  return makeRawGeo(positions, colors);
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

// The ink pad and the stamp are separate kinds (owner, 2026-11-20), so each can stand, move and animate on its own;
// `stamp-set` builds both side by side. `x` shifts a piece sideways within the model.
const PAD_W = 0.126;
const STAMP_W = 0.084;
const SET_GAP = 0.02;

function buildInkPad(root, material, trimColor, inkColor, x = 0) {
  // Static hinged metal ink-pad tin (0.12 x 0.08 m footprint, y = 0..0.032)
  const baseParts = [];

  // Grounded stepped dark plinth rim at y = 0 (28 tris)
  const plinth = makeChamferedBoxY(0.126, 0.005, 0.086, 0.008, 1);
  plinth.translate(0, 0.0025, 0);
  pushPart(baseParts, plinth, DARK);

  // Tin tray floor (12 tris, top at y = 0.010)
  const floor = new THREE.BoxGeometry(0.118, 0.005, 0.078);
  floor.translate(0, 0.0075, 0);
  pushPart(baseParts, floor, CHARCOAL);

  // Tin tray 4 walls around recessed ink cushion (y = 0.010..0.029, 48 tris)
  const wallH = 0.019;
  const wallT = 0.007;
  const frontWall = new THREE.BoxGeometry(0.120, wallH, wallT);
  frontWall.translate(0, 0.0195, 0.040 - wallT / 2);
  pushPart(baseParts, frontWall, CHARCOAL);

  const backWall = new THREE.BoxGeometry(0.120, wallH, wallT);
  backWall.translate(0, 0.0195, -0.040 + wallT / 2);
  pushPart(baseParts, backWall, CHARCOAL);

  const leftWall = new THREE.BoxGeometry(wallT, wallH, 0.080 - wallT * 2);
  leftWall.translate(-0.060 + wallT / 2, 0.0195, 0);
  pushPart(baseParts, leftWall, CHARCOAL);

  const rightWall = new THREE.BoxGeometry(wallT, wallH, 0.080 - wallT * 2);
  rightWall.translate(0.060 - wallT / 2, 0.0195, 0);
  pushPart(baseParts, rightWall, CHARCOAL);

  // Rolled upper lip rim on front & sides of tin (12 tris)
  const rolledLip = new THREE.BoxGeometry(0.124, 0.003, 0.084);
  rolledLip.translate(0, 0.0295, 0);
  // Keep hollow center: use 4 thin rolled lip rails? Or subtle brass front clasp + twin rear hinge knuckles
  // Instead of blocking the recessed well, add crisp front clasp catch (12 tris)
  rolledLip.dispose();

  // Recessed red ink cushion pillow inside tray (y = 0.010..0.022, 12 tris)
  const cushion = new THREE.BoxGeometry(0.100, 0.012, 0.060);
  cushion.translate(0, 0.016, 0);
  pushPart(baseParts, cushion, inkColor);

  // Front brass clasp catch plate (12 tris)
  const clasp = new THREE.BoxGeometry(0.024, 0.010, 0.005);
  clasp.translate(0, 0.021, 0.0415);
  pushPart(baseParts, clasp, trimColor);

  // Clean twin rear hinge knuckles on base (2 x 12 = 24 tris)
  for (const hx of [-0.030, 0.030]) {
    const knuckle = new THREE.CylinderGeometry(0.0038, 0.0038, 0.018, 6, 1, true);
    knuckle.rotateZ(Math.PI / 2);
    knuckle.translate(hx, 0.031, -0.0405);
    pushPart(baseParts, knuckle, trimColor);
  }

  const mergedBase = mergeGeometries(baseParts, false);
  for (const p of baseParts) p.dispose();
  mergedBase.translate(x, 0, 0);
  const baseMesh = new THREE.Mesh(mergedBase, material);
  baseMesh.name = 'ink-pad-base';
  root.add(baseMesh);

  // Moving part: pad-lid (hinge on x, range [0, -100], pivot at rear edge (0, 0.031, -0.0405))
  const lidGroup = new THREE.Group();
  lidGroup.name = 'pad-lid';
  lidGroup.position.set(x, 0.031, -0.0405);

  const lidParts = [];
  // Rolled-lip chamfered metal lid shell (28 tris)
  const lidShell = makeChamferedBoxY(0.124, 0.006, 0.084, 0.008, 1);
  lidShell.translate(0, 0.003, 0.0405);
  pushPart(lidParts, lidShell, CHARCOAL);

  // Raised stepped top lid panel (12 tris)
  const lidCrown = new THREE.BoxGeometry(0.108, 0.003, 0.068);
  lidCrown.translate(0, 0.007, 0.0405);
  pushPart(lidParts, lidCrown, DARK);

  // Brass lid inlay trim frame (12 tris)
  const lidTrim = new THREE.BoxGeometry(0.096, 0.002, 0.056);
  lidTrim.translate(0, 0.0082, 0.0405);
  pushPart(lidParts, lidTrim, trimColor);

  // Front thumb clasp tab (12 tris)
  const thumbTab = new THREE.BoxGeometry(0.026, 0.004, 0.007);
  thumbTab.translate(0, 0.002, 0.084);
  pushPart(lidParts, thumbTab, trimColor);

  // Center lid hinge knuckle meshing between the two base knuckles (12 tris)
  const lidKnuckle = new THREE.CylinderGeometry(0.0040, 0.0040, 0.036, 6, 1, true);
  lidKnuckle.rotateZ(Math.PI / 2);
  lidKnuckle.translate(0, 0, 0);
  pushPart(lidParts, lidKnuckle, CHROME);

  const mergedLid = mergeGeometries(lidParts, false);
  for (const p of lidParts) p.dispose();
  const lidMesh = new THREE.Mesh(mergedLid, material);
  lidMesh.name = 'ink-pad-lid';
  lidGroup.add(lidMesh);
  root.add(lidGroup);

  // Where a stamp is pressed into the ink: the top of the cushion, at its centre.
  const ink = new THREE.Object3D();
  ink.name = 'ink-spot';
  ink.position.set(x, 0.022, 0);
  root.add(ink);
}

function buildStamp(root, material, mainColor, trimColor, x = 0) {
  // Moving part: stamp (slide on y, range [0, -0.03]). It stands on its own rubber die at y = 0, 0.110 m tall.
  // The press is relative: the game lifts the stamp over what it stamps (the ink pad's `ink-spot`, a card) and
  // presses it down by the slide.
  const stampGroup = new THREE.Group();
  stampGroup.name = 'stamp';

  const stampParts = [];
  // Visible rubber die pad at bottom (y = 0.040..0.046, 12 tris)
  const rubberDie = new THREE.BoxGeometry(0.074, 0.006, 0.040);
  rubberDie.translate(0, 0.043, 0);
  pushPart(stampParts, rubberDie, DARK);

  // Rubber cushion backing strip (y = 0.046..0.049, 12 tris)
  const rubberBack = new THREE.BoxGeometry(0.080, 0.003, 0.046);
  rubberBack.translate(0, 0.0475, 0);
  pushPart(stampParts, rubberBack, CHARCOAL);

  // Bevelled wooden stamp base (y = 0.049..0.063, 28 tris)
  const woodBase = makeChamferedBoxY(0.084, 0.014, 0.050, 0.007, 1);
  woodBase.translate(0, 0.056, 0);
  pushPart(stampParts, woodBase, mainColor);

  // Upper bevelled wooden shoulder (y = 0.063..0.069, 12 tris)
  const shoulder = new THREE.BoxGeometry(0.070, 0.006, 0.038);
  shoulder.translate(0, 0.066, 0);
  pushPart(stampParts, shoulder, WOOD_DARK);

  // Turned ergonomic wooden handle with integrated brass ferrule ring (8-sided lathe = 104 tris)
  const handleProfile = [
    [0.0165, 0.069, trimColor],
    [0.0160, 0.075, trimColor],
    [0.0125, 0.077, mainColor],
    [0.0088, 0.095, mainColor],
    [0.0110, 0.110, mainColor],
    [0.0205, 0.123, mainColor],
    [0.0220, 0.134, mainColor],
    [0.0155, 0.145, mainColor],
    [0, 0.150, mainColor],
  ];
  stampParts.push(makeLatheSolid(handleProfile, 8, mainColor));

  const mergedStamp = mergeGeometries(stampParts, false);
  for (const p of stampParts) p.dispose();
  // Built with the die's bottom at y = 0.040 (where it once stood on the closed tin); set it on the ground.
  mergedStamp.translate(x, -0.040, 0);
  const stampMesh = new THREE.Mesh(mergedStamp, material);
  stampMesh.name = 'stamp-body';
  stampGroup.add(stampMesh);
  root.add(stampGroup);
}

function buildEnvelope(root, material, paperColor, inkColor) {
  const parts = [];
  const cPaper = new THREE.Color(paperColor);
  const cWarm = new THREE.Color(WARM_CREAM);

  // 1. Main envelope body (0.16 x 0.006 x 0.11, lying flat on y = 0, 12 tris)
  const body = new THREE.BoxGeometry(0.160, 0.006, 0.110);
  body.translate(0, 0.003, 0);
  pushPart(parts, body, paperColor);

  // 2. Layered bottom & side folded paper flaps + crisp bevelled top flap seam (22 tris)
  const fPos = [];
  const fCol = [];
  const yBase = 0.0062;
  const yMid = 0.0078;
  const yFlap = 0.0102;

  // Bottom layered fold triangle rising slightly toward center
  pushTri(fPos, fCol, [-0.078, yBase, 0.054], [0.078, yBase, 0.054], [0, yMid, -0.008], cWarm);
  // Left & right side fold triangles
  pushTri(fPos, fCol, [-0.079, yBase, -0.054], [-0.079, yBase, 0.054], [-0.012, yMid, 0.004], cPaper);
  pushTri(fPos, fCol, [0.079, yBase, 0.054], [0.079, yBase, -0.054], [0.012, yMid, 0.004], cPaper);

  // Crisp bevelled top triangular flap (z = -0.055 to tip at z = +0.015)
  const flL = [-0.079, yFlap, -0.054];
  const flR = [0.079, yFlap, -0.054];
  const flTip = [0, yFlap, 0.016];
  const flLB = [-0.079, yMid, -0.054];
  const flRB = [0.079, yMid, -0.054];
  const flTipB = [0, yMid, 0.018];

  // Top face of flap (1 tri) + crisp bevelled side seams (2 quads = 4 tris) + back edge (2 tris)
  pushTri(fPos, fCol, flL, flTip, flR, cWarm);
  pushQuad(fPos, fCol, flL, flLB, flTipB, flTip, cPaper);
  pushQuad(fPos, fCol, flTip, flTipB, flRB, flR, cPaper);
  pushQuad(fPos, fCol, flR, flRB, flLB, flL, cWarm);
  parts.push(makeRawGeo(fPos, fCol));

  // 3. Scalloped molded wax seal framing seal-face (10-sided scalloped disc with raised outer rim = 50 tris)
  const sPos = [];
  const sCol = [];
  const cWax = new THREE.Color(inkColor);
  const segs = 10;
  const cx = 0;
  const cz = 0.012;
  const y0 = 0.010;
  const yRim = 0.0156;
  const yInner = 0.0146;

  const rOuter = (i) => (i % 2 === 0 ? 0.0255 : 0.0225);
  const rInner = 0.0185;

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const ro0 = rOuter(i);
    const ro1 = rOuter((i + 1) % segs);

    const b0 = [cx + Math.sin(a0) * ro0, y0, cz + Math.cos(a0) * ro0];
    const b1 = [cx + Math.sin(a1) * ro1, y0, cz + Math.cos(a1) * ro1];
    const t0 = [cx + Math.sin(a0) * (ro0 * 0.94), yRim, cz + Math.cos(a0) * (ro0 * 0.94)];
    const t1 = [cx + Math.sin(a1) * (ro1 * 0.94), yRim, cz + Math.cos(a1) * (ro1 * 0.94)];
    const m0 = [cx + Math.sin(a0) * rInner, yInner, cz + Math.cos(a0) * rInner];
    const m1 = [cx + Math.sin(a1) * rInner, yInner, cz + Math.cos(a1) * rInner];

    // Outer scalloped wax side wall
    pushQuad(sPos, sCol, b0, b1, t1, t0, cWax);
    // Raised bevelled wax rim sloping down into inner seal bed
    pushQuad(sPos, sCol, t0, t1, m1, m0, cWax);
    // Inner seal bed fan
    pushTri(sPos, sCol, [cx, yInner, cz], m0, m1, cWax);
  }
  parts.push(makeRawGeo(sPos, sCol));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'envelope';
  root.add(mesh);

  // Named face: seal-face (0.03 x 0.03, facing +y on top of wax seal)
  const sealFace = makeNamedFaceQuad('seal-face', 0.03, 0.03, CREAM, material);
  sealFace.rotation.x = -Math.PI / 2;
  sealFace.position.set(0, 0.0159, 0.012);
  root.add(sealFace);
}

function buildPostcard(root, material, paperColor, _trimColor) {
  const parts = [];
  // Standing postcard 0.15 x 0.10 m, softly rounded corners + gentle organic corner curl at top-right (<60 tris)
  const cardBody = makeChamferedBoxZ(0.152, 0.102, 0.0032, 0.007, 1);
  cardBody.translate(0, 0.051, 0);

  // Gently curve the top-right chamfered corner vertices forward (+z) for a subtle organic paper curl
  const pos = cardBody.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (x > 0.055 && y > 0.082) {
      const curlAmt = ((x - 0.055) / 0.021) * ((y - 0.082) / 0.020);
      pos.setZ(i, pos.getZ(i) + curlAmt * 0.0085);
      pos.setX(i, x - curlAmt * 0.0022);
      pos.setY(i, y - curlAmt * 0.0018);
    }
  }
  cardBody.computeVertexNormals();
  pushPart(parts, cardBody, paperColor);

  // Subtle folded curl lip accent tucked smoothly along the curled top-right corner in warm cream (12 tris)
  const cPos = [];
  const cCol = [];
  const cWarm = new THREE.Color(WARM_CREAM);
  const p0 = [0.060, 0.101, 0.0024];
  const p1 = [0.074, 0.095, 0.0098];
  const p2 = [0.075, 0.084, 0.0024];
  const p0b = [0.060, 0.101, 0.0006];
  const p1b = [0.074, 0.095, 0.0078];
  const p2b = [0.075, 0.084, 0.0006];
  pushTri(cPos, cCol, p0, p2, p1, cWarm);
  pushTri(cPos, cCol, p0b, p1b, p2b, cWarm);
  pushQuad(cPos, cCol, p0, p1, p1b, p0b, cWarm);
  pushQuad(cPos, cCol, p1, p2, p2b, p1b, cWarm);
  parts.push(makeRawGeo(cPos, cCol));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'postcard';
  root.add(mesh);

  // Named face: front-face (0.15 x 0.10, facing +z)
  const frontFace = makeNamedFaceQuad('front-face', 0.15, 0.10, CREAM, material);
  frontFace.position.set(0, 0.051, 0.0021);
  root.add(frontFace);

  // Named face: back-face (0.15 x 0.10, facing -z)
  const backFace = makeNamedFaceQuad('back-face', 0.15, 0.10, WARM_CREAM, material);
  backFace.rotation.y = Math.PI;
  backFace.position.set(0, 0.051, -0.0021);
  root.add(backFace);
}

function buildSash(root, material, sashColor, trimColor, standColor) {
  const parts = [];
  // Short turned/bevelled wooden stand 0.50 m tall with grounded stepped plinth at y = 0

  // 1. Stepped chamfered plinth base (28 + 28 = 56 tris)
  const baseDark = makeChamferedBoxY(0.22, 0.016, 0.16, 0.014, 1);
  baseDark.translate(0, 0.008, 0);
  pushPart(parts, baseDark, DARK);

  const baseWood = makeChamferedBoxY(0.175, 0.020, 0.12, 0.012, 1);
  baseWood.translate(0, 0.026, 0);
  pushPart(parts, baseWood, standColor);

  // 2. Turned wooden upright post with base collar & upper neck ring (6-sided lathe = 48 tris)
  const postProfile = [
    [0.024, 0.036, standColor],
    [0.015, 0.080, standColor],
    [0.014, 0.440, standColor],
    [0.020, 0.458, trimColor],
    [0.016, 0.478, standColor],
  ];
  parts.push(makeLatheSolid(postProfile, 6, standColor));

  // 3. Rounded wooden crossbar + turned brass finial caps (12 + 36 = 48 tris)
  const crossbar = new THREE.CylinderGeometry(0.015, 0.015, 0.23, 6, 1, true);
  crossbar.rotateZ(Math.PI / 2);
  crossbar.translate(0, 0.484, 0);
  pushPart(parts, crossbar, standColor);

  for (const dir of [-1, 1]) {
    const finProfile = [
      [0.015, 0, trimColor],
      [0.021, 0.012, trimColor],
      [0, 0.024, trimColor],
    ];
    const fin = makeLatheSolid(finProfile, 6, trimColor);
    fin.rotateZ(dir === 1 ? -Math.PI / 2 : Math.PI / 2);
    fin.translate(dir * 0.115, 0.484, 0);
    parts.push(fin);
  }

  // 4. Gracefully draped ceremonial sash with curved shoulder arch over the crossbar (40 tris)
  const cSash = new THREE.Color(sashColor);
  const cTrim = new THREE.Color(trimColor);
  const sPos = [];
  const sCol = [];
  const halfW = 0.054;
  const th = 0.008;

  // Spine points (y, z) from front bottom -> curved shoulder arch -> back bottom (5 segments)
  const spine = [
    [0.125, 0.025],
    [0.445, 0.022],
    [0.496, 0.013],
    [0.506, 0.000],
    [0.494, -0.016],
    [0.155, -0.025],
  ];

  const outerPts = [];
  const innerPts = [];
  for (let i = 0; i < spine.length; i++) {
    const [y, z] = spine[i];
    // Compute outward normal in Y-Z plane
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(spine.length - 1, i + 1)];
    const dy = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dy, dz) || 1;
    // Tangent along spine (dy, dz); outward normal is (-dz, dy)
    const ny = -dz / len;
    const nz = dy / len;
    outerPts.push([y + ny * (th * 0.5), z + nz * (th * 0.5)]);
    innerPts.push([y - ny * (th * 0.5), z - nz * (th * 0.5)]);
  }

  for (let i = 0; i < spine.length - 1; i++) {
    const o0L = [-halfW, outerPts[i][0], outerPts[i][1]];
    const o0R = [halfW, outerPts[i][0], outerPts[i][1]];
    const o1L = [-halfW, outerPts[i + 1][0], outerPts[i + 1][1]];
    const o1R = [halfW, outerPts[i + 1][0], outerPts[i + 1][1]];

    const i0L = [-halfW, innerPts[i][0], innerPts[i][1]];
    const i0R = [halfW, innerPts[i][0], innerPts[i][1]];
    const i1L = [-halfW, innerPts[i + 1][0], innerPts[i + 1][1]];
    const i1R = [halfW, innerPts[i + 1][0], innerPts[i + 1][1]];

    // Outer & inner cloth faces
    pushQuad(sPos, sCol, o0L, o0R, o1R, o1L, cSash);
    pushQuad(sPos, sCol, i0R, i0L, i1L, i1R, cSash);
    // Gold edge piping along both left & right sash edges!
    pushQuad(sPos, sCol, i0L, o0L, o1L, i1L, cTrim);
    pushQuad(sPos, sCol, o0R, i0R, i1R, o1R, cTrim);
  }
  parts.push(makeRawGeo(sPos, sCol));

  // 5. Gold recessed 4-bar bezel framing sash-face (0.08 x 0.25 at y = 0.295, z = 0.0285, 48 tris)
  const bzZ = 0.0285;
  const bzD = 0.0045;
  const topBar = new THREE.BoxGeometry(0.100, 0.008, bzD);
  topBar.translate(0, 0.295 + 0.125 + 0.004, bzZ);
  pushPart(parts, topBar, trimColor);

  const botBar = new THREE.BoxGeometry(0.100, 0.008, bzD);
  botBar.translate(0, 0.295 - 0.125 - 0.004, bzZ);
  pushPart(parts, botBar, trimColor);

  const leftBar = new THREE.BoxGeometry(0.010, 0.250, bzD);
  leftBar.translate(-0.045, 0.295, bzZ);
  pushPart(parts, leftBar, trimColor);

  const rightBar = new THREE.BoxGeometry(0.010, 0.250, bzD);
  rightBar.translate(0.045, 0.295, bzZ);
  pushPart(parts, rightBar, trimColor);

  // 6. Rich tapered gold fringe tassels at front & back ends (4 x 8 + 12 = 44 tris)
  for (let i = 0; i < 4; i++) {
    const tx = -0.039 + i * 0.026;
    const tassel = new THREE.CylinderGeometry(0.0055, 0.0095, 0.042, 4, 1, true);
    tassel.rotateY(Math.PI / 4);
    tassel.translate(tx, 0.104, 0.025);
    pushPart(parts, tassel, trimColor);
  }

  const backFringe = new THREE.BoxGeometry(0.104, 0.036, 0.009);
  backFringe.translate(0, 0.137, -0.026);
  pushPart(parts, backFringe, trimColor);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'sash';
  root.add(mesh);

  // Named face: sash-face (0.08 x 0.25, facing +z inside bezel)
  const sashFace = makeNamedFaceQuad('sash-face', 0.08, 0.25, CREAM, material);
  sashFace.position.set(0, 0.295, 0.0282);
  root.add(sashFace);
}

function buildPlaquePost(root, material, mainColor, trimColor) {
  const parts = [];
  // Chamfered wooden post with stepped plinth base & top cap, bevelled bronze plaque (0.4 x 0.3 m), ~1.0 m tall

  // 1. Stepped chamfered plinth base at y = 0 (28 + 28 = 56 tris)
  const plinthBot = makeChamferedBoxY(0.24, 0.040, 0.24, 0.018, 1);
  plinthBot.translate(0, 0.020, 0);
  pushPart(parts, plinthBot, DARK);

  const plinthTop = makeChamferedBoxY(0.18, 0.050, 0.18, 0.014, 1);
  plinthTop.translate(0, 0.065, 0);
  pushPart(parts, plinthTop, mainColor);

  // 2. Chamfered wooden post (y = 0.09..0.72, 28 tris)
  const post = makeChamferedBoxY(0.112, 0.630, 0.112, 0.014, 1);
  post.translate(0, 0.405, 0);
  pushPart(parts, post, mainColor);

  // 3. Bevelled wooden top cap / collar under sloped plaque (y = 0.72..0.765, 28 tris)
  const topCap = makeChamferedBoxY(0.142, 0.045, 0.142, 0.016, 1);
  topCap.translate(0, 0.7425, 0);
  pushPart(parts, topCap, WOOD_DARK);

  // 4. Sloped bronze plaque assembly tilted -35 deg around X (facing +z and upward)
  const tilt = (-35 * Math.PI) / 180;
  const plaqueCenter = new THREE.Vector3(0, 0.885, 0.020);

  const plaqueParts = [];
  // Bevelled chamfered bronze backing plate (0.40 x 0.30 x 0.024, 28 tris)
  const plate = makeChamferedBoxZ(0.40, 0.30, 0.024, 0.014, 1);
  pushPart(plaqueParts, plate, WOOD_DARK);

  // Clean rear mounting strut entirely behind plate (local z in [-0.044, -0.012] -> zero poke-through!, 12 tris)
  const strut = new THREE.BoxGeometry(0.105, 0.210, 0.032);
  strut.translate(0, -0.025, -0.028);
  pushPart(plaqueParts, strut, WOOD_DARK);

  // Real 3D recessed 4-bar brass bezel framing 0.36 x 0.26 opening (48 tris)
  const bzZ = 0.016;
  const bzD = 0.010;
  const topBz = new THREE.BoxGeometry(0.394, 0.020, bzD);
  topBz.translate(0, 0.140, bzZ);
  pushPart(plaqueParts, topBz, trimColor);

  const botBz = new THREE.BoxGeometry(0.394, 0.020, bzD);
  botBz.translate(0, -0.140, bzZ);
  pushPart(plaqueParts, botBz, trimColor);

  const leftBz = new THREE.BoxGeometry(0.020, 0.260, bzD);
  leftBz.translate(-0.187, 0, bzZ);
  pushPart(plaqueParts, leftBz, trimColor);

  const rightBz = new THREE.BoxGeometry(0.020, 0.260, bzD);
  rightBz.translate(0.187, 0, bzZ);
  pushPart(plaqueParts, rightBz, trimColor);

  // 4 raised dome rivets on the plaque corners (4 x 12 = 48 tris)
  const domeProfile = [
    [0.0095, 0, CHROME],
    [0.0072, 0.0045, CHROME],
    [0, 0.0072, CHROME],
  ];
  for (const rx of [-0.182, 0.182]) {
    for (const ry of [-0.135, 0.135]) {
      const rivet = makeLatheSolid(domeProfile, 6, CHROME);
      rivet.rotateX(Math.PI / 2);
      rivet.translate(rx, ry, bzZ + 0.0045);
      plaqueParts.push(rivet);
    }
  }

  for (const p of plaqueParts) {
    p.rotateX(tilt);
    p.translate(plaqueCenter.x, plaqueCenter.y, plaqueCenter.z);
    parts.push(p);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'plaque-post';
  root.add(mesh);

  // Named face: plaque-face (0.36 x 0.26, recessed cleanly inside the 4-bar brass bezel)
  const plaqueFace = makeNamedFaceQuad('plaque-face', 0.36, 0.26, CHARCOAL, material);
  const localFaceOffset = new THREE.Vector3(0, 0, 0.0135).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt);
  plaqueFace.rotation.x = tilt;
  plaqueFace.position.copy(plaqueCenter).add(localFaceOffset);
  root.add(plaqueFace);
}

function buildOldBoot(root, material, bootColor, trimColor, laceColor) {
  const parts = [];
  const cBoot = new THREE.Color(bootColor);
  const cLight = new THREE.Color(WOOD_LIGHT);
  const cDark = new THREE.Color(DARK);
  const cLace = new THREE.Color(laceColor);
  const cTrim = new THREE.Color(trimColor);

  // 1. Chunky heel & separating front sole (12 + 12 + 12 + 12 = 48 tris)
  const heel = new THREE.BoxGeometry(0.092, 0.026, 0.090);
  heel.translate(0, 0.013, -0.070);
  pushPart(parts, heel, DARK);

  const midSole = new THREE.BoxGeometry(0.098, 0.016, 0.118);
  midSole.translate(0, 0.008, 0.018);
  pushPart(parts, midSole, DARK);

  // Slightly separating front toe sole flopping forward/down
  const toeSole = new THREE.BoxGeometry(0.096, 0.011, 0.068);
  toeSole.rotateX(0.09);
  toeSole.translate(0, 0.008, 0.104);
  pushPart(parts, toeSole, DARK);

  // Dark comical "gaping mouth" interior between separating sole and curling toe
  const soleGap = new THREE.BoxGeometry(0.080, 0.016, 0.044);
  soleGap.translate(0, 0.022, 0.094);
  pushPart(parts, soleGap, CHARCOAL);

  // 2. Sculpted upturned, squashed, curling toe & rounded vamp (6-sided arch loft = 42 tris)
  // Ordered CCW looking along +z (right -> top -> left) so outward normals face UP and OUT
  const archRing = (z, yBase, wHalf, hArch) => [
    [wHalf, yBase, z],
    [wHalf * 0.85, yBase + hArch * 0.72, z],
    [wHalf * 0.35, yBase + hArch, z],
    [-wHalf * 0.35, yBase + hArch, z],
    [-wHalf * 0.85, yBase + hArch * 0.72, z],
    [-wHalf, yBase, z],
  ];
  const vampRings = [
    archRing(-0.020, 0.016, 0.049, 0.074), // Instep
    archRing(0.042, 0.017, 0.052, 0.052), // Squashed mid-vamp
    archRing(0.096, 0.026, 0.053, 0.046), // Plump toe bulb lifting up
    archRing(0.136, 0.046, 0.036, 0.030), // Comical upturned curling toe tip!
  ];
  parts.push(
    makeLoftedMesh(vampRings, false, true, (j) => (j >= 2 ? cLight : cBoot)),
  );

  // 3. Rounded heel counter & lower ankle body (12 tris)
  const ankle = new THREE.BoxGeometry(0.096, 0.076, 0.096);
  ankle.translate(0, 0.062, -0.064);
  pushPart(parts, ankle, bootColor);

  // 4. Slouching rounded C-shaped upper boot shaft with dark inner hollow (58 + 12 = 70 tris)
  const sPos = [];
  const sCol = [];
  const makeCRing = (y, zShift, radX, radZ, flare) => {
    // 5 points wrapping 285 deg from front-right (+0.65) around back (PI) to front-left (-0.65)
    const angles = [0.65, 1.55, Math.PI, -1.55, -0.65];
    const outer = [];
    const inner = [];
    const wallT = 0.014;
    for (const a of angles) {
      const ox = Math.sin(a) * radX * flare;
      const oz = zShift + Math.cos(a) * radZ * flare;
      const ix = Math.sin(a) * (radX * flare - wallT);
      const iz = zShift + Math.cos(a) * (radZ * flare - wallT);
      outer.push([ox, y, oz]);
      inner.push([ix, y, iz]);
    }
    return { outer, inner };
  };

  const c0 = makeCRing(0.088, -0.062, 0.051, 0.052, 1.00);
  const c1 = makeCRing(0.155, -0.072, 0.053, 0.054, 1.04);
  const c2 = makeCRing(0.215, -0.086, 0.057, 0.058, 1.10); // Slouchy flared cuff!

  const cLevels = [c0, c1, c2];
  for (let lv = 0; lv < 2; lv++) {
    const a = cLevels[lv];
    const b = cLevels[lv + 1];
    for (let i = 0; i < 4; i++) {
      // Outer shaft wall faces OUT; inner shaft wall faces IN
      pushQuad(sPos, sCol, a.outer[i], a.outer[i + 1], b.outer[i + 1], b.outer[i], cBoot);
      pushQuad(sPos, sCol, a.inner[i + 1], a.inner[i], b.inner[i], b.inner[i + 1], cDark);
    }
    // Front vertical eyelet edges
    pushQuad(sPos, sCol, a.inner[0], a.outer[0], b.outer[0], b.inner[0], cBoot);
    pushQuad(sPos, sCol, a.outer[4], a.inner[4], b.inner[4], b.outer[4], cBoot);
  }
  // Top cuff rim (facing +y)
  for (let i = 0; i < 4; i++) {
    pushQuad(sPos, sCol, c2.outer[i], c2.outer[i + 1], c2.inner[i + 1], c2.inner[i], cLight);
  }
  parts.push(makeRawGeo(sPos, sCol));

  // Dark inner void plug so boot looks hollow from above
  const innerPlug = new THREE.BoxGeometry(0.066, 0.040, 0.068);
  innerPlug.translate(0, 0.105, -0.068);
  pushPart(parts, innerPlug, DARK);

  // Brass eyelet strips flush on left and right edges of the open front (24 tris)
  for (const dir of [-1, 1]) {
    const eyeletBar = new THREE.BoxGeometry(0.009, 0.082, 0.014);
    eyeletBar.rotateX(-0.18);
    eyeletBar.translate(dir * 0.036, 0.158, -0.028);
    pushPart(parts, eyeletBar, trimColor);
  }

  // 5. Comical drooping curved tongue flopping forward out of the boot (28 tris)
  const tPos = [];
  const tCol = [];
  const tSpine = [
    [0.105, -0.028, 0.028],
    [0.168, -0.012, 0.031],
    [0.184, 0.022, 0.030],
    [0.158, 0.052, 0.024],
  ];
  const tTh = 0.010;
  for (let i = 0; i < tSpine.length - 1; i++) {
    const [y0, z0, w0] = tSpine[i];
    const [y1, z1, w1] = tSpine[i + 1];
    const f0L = [-w0, y0, z0], f0R = [w0, y0, z0];
    const f1L = [-w1, y1, z1], f1R = [w1, y1, z1];
    const b0L = [-w0, y0 - tTh, z0 - tTh * 0.5], b0R = [w0, y0 - tTh, z0 - tTh * 0.5];
    const b1L = [-w1, y1 - tTh, z1 - tTh * 0.5], b1R = [w1, y1 - tTh, z1 - tTh * 0.5];

    pushQuad(tPos, tCol, f0L, f0R, f1R, f1L, cLight);
    pushQuad(tPos, tCol, b0R, b0L, b1L, b1R, cBoot);
    pushQuad(tPos, tCol, b0L, f0L, f1L, b1L, cLight);
    pushQuad(tPos, tCol, f0R, b0R, b1R, f1R, cLight);
    if (i === tSpine.length - 2) {
      pushQuad(tPos, tCol, f1L, f1R, b1R, b1L, cLight);
    }
  }
  parts.push(makeRawGeo(tPos, tCol));

  // 6. Lively connected S-curve trailing lace emerging directly from right eyelet onto ground (44 tris)
  const lacePath = [
    new THREE.Vector3(0.038, 0.188, -0.026),
    new THREE.Vector3(0.066, 0.132, -0.006),
    new THREE.Vector3(0.078, 0.052, 0.014),
    new THREE.Vector3(0.098, 0.0055, 0.032),
    new THREE.Vector3(0.145, 0.0055, 0.048),
    new THREE.Vector3(0.186, 0.0055, 0.022),
  ];
  const laceR = 0.0052;
  const laceRings = lacePath.map((pt, idx) => {
    const prev = lacePath[Math.max(0, idx - 1)];
    const next = lacePath[Math.min(lacePath.length - 1, idx + 1)];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const up = Math.abs(tangent.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const orthoUp = new THREE.Vector3().crossVectors(right, tangent).normalize();
    return [
      pt.clone().addScaledVector(right, laceR).toArray(),
      pt.clone().addScaledVector(orthoUp, laceR).toArray(),
      pt.clone().addScaledVector(right, -laceR).toArray(),
      pt.clone().addScaledVector(orthoUp, -laceR).toArray(),
    ];
  });
  parts.push(
    makeLoftedMesh(laceRings, false, true, (j) => (j >= lacePath.length - 2 ? cTrim : cLace)),
  );

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();

  merged.computeBoundingBox();
  if (merged.boundingBox && Math.abs(merged.boundingBox.min.y) > 1e-6) {
    merged.translate(0, -merged.boundingBox.min.y, 0);
  }

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'old-boot';
  root.add(mesh);
}

export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts.kind) ? opts.kind : params.kind.default;
  const cwName = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwName];

  const mainColor = opts.main ?? cw.main;
  const trimColor = opts.trim ?? cw.trim;
  const paperColor = opts.paper ?? cw.paper;
  const inkColor = cw.ink;
  const sealColor = opts.trim ?? cw.ink;
  const sashColor = opts.main ?? cw.sashMain;
  const bootColor = opts.main ?? cw.bootMain;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `ministry-props-${kind}`;

  if (kind === 'rubber-stamp') {
    buildStamp(root, material, mainColor, trimColor);
  } else if (kind === 'ink-pad') {
    buildInkPad(root, material, trimColor, inkColor);
  } else if (kind === 'stamp-set') {
    const span = PAD_W + SET_GAP + STAMP_W;
    buildInkPad(root, material, trimColor, inkColor, -span / 2 + PAD_W / 2);
    buildStamp(root, material, mainColor, trimColor, span / 2 - STAMP_W / 2);
  } else if (kind === 'envelope') {
    buildEnvelope(root, material, paperColor, sealColor);
  } else if (kind === 'postcard') {
    buildPostcard(root, material, paperColor, trimColor);
  } else if (kind === 'sash') {
    buildSash(root, material, sashColor, trimColor, cwName === 'post' ? mainColor : WOOD_LIGHT);
  } else if (kind === 'plaque-post') {
    buildPlaquePost(root, material, mainColor, trimColor);
  } else if (kind === 'old-boot') {
    buildOldBoot(root, material, bootColor, trimColor, paperColor);
  }

  return root;
}

export default createAsset;
