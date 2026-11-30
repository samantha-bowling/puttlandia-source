import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  colorway: {
    type: 'choice',
    default: 'candy-stripe',
    options: ['candy-stripe', 'chrome', 'flume'],
  },
  track: { type: 'color', default: '#b63735' },
  stripe: { type: 'color', default: '#f9f5ec' },
  caps: { type: 'color', default: '#f9f5ec' },
  legs: { type: 'color', default: '#7c6a4e' },
};

const COLORWAYS = {
  'candy-stripe': {
    track: '#b63735',
    stripe: '#f9f5ec',
    caps: '#f9f5ec',
    legs: '#7c6a4e',
  },
  chrome: {
    track: '#2a3f8f',
    stripe: '#7fb0cf',
    caps: '#e1af0f',
    legs: '#e8e4de',
  },
  flume: {
    track: '#7c6a4e',
    stripe: '#574836',
    caps: '#f9f5ec',
    legs: '#574836',
  },
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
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

function makeQuadBuilder() {
  const positions = [];
  const colors = [];

  function pushTri(a, b, c, color) {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) {
      colors.push(color.r, color.g, color.b);
    }
  }

  function pushQuad(a, b, c, d, color) {
    pushTri(a, b, c, color);
    pushTri(a, c, d, color);
  }

  function toGeometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  return { pushTri, pushQuad, toGeometry };
}

function makeHexBolt(radius, height, hexColor) {
  const qb = makeQuadBuilder();
  const col = new THREE.Color(hexColor);
  const segs = 6;
  const topCenter = new THREE.Vector3(0, height, 0);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const b0 = new THREE.Vector3(Math.cos(a0) * radius, 0, Math.sin(a0) * radius);
    const b1 = new THREE.Vector3(Math.cos(a1) * radius, 0, Math.sin(a1) * radius);
    const t0 = new THREE.Vector3(Math.cos(a0) * radius, height, Math.sin(a0) * radius);
    const t1 = new THREE.Vector3(Math.cos(a1) * radius, height, Math.sin(a1) * radius);
    qb.pushQuad(b0, t0, t1, b1, col);
    qb.pushTri(topCenter, t1, t0, col);
  }
  return qb.toGeometry();
}

function makeStrutBox(pA, pB, widthX, thicknessYZ, hexColor) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
  const geo = new THREE.BoxGeometry(widthX, len, thicknessYZ);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return paintGeometry(geo, hexColor);
}

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const basePalette = COLORWAYS[cwKey];
  const colors = {
    track: opts.track ?? basePalette.track,
    stripe: opts.stripe ?? basePalette.stripe,
    caps: opts.caps ?? basePalette.caps,
    legs: opts.legs ?? basePalette.legs,
    plate: '#33312f',
    bolt: '#e1af0f',
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'loop-de-loop';

  // Track dimensions (course units)
  const FLOOR_HALF_W = 0.6; // 1.2 wide floor
  const RAIL_W = 0.09; // outer half-width = 0.69 (clear of x=0 between -0.7 and +0.7)
  const OUTER_HALF_W = FLOOR_HALF_W + RAIL_W;
  const RAIL_H = 0.25;
  const FLOOR_Y0 = 0.02;
  const LOOP_SEGS = 20;
  const R_FLOOR = 1.3; // 2.6 diameter at floor
  // Circumscribed polygon radius so chord midpoints stay >= R_FLOOR from centre
  const R_POLY = R_FLOOR / Math.cos(Math.PI / LOOP_SEGS);
  const LOOP_YC = FLOOR_Y0 + R_POLY;
  const RUN_END_Z = 2.2;
  const BEVEL_LEN = 0.12;
  const FLAT_SEGS = 4;

  function loopX(u) {
    return -0.7 + 1.4 * smoothstep(0.1, 0.9, u);
  }

  function loopThickness(theta) {
    // 0.02 at ground contact (theta = 0, 2*PI), thickening to 0.11 at top; always y_outer >= 0
    return FLOOR_Y0 + 0.09 * 0.5 * (1 - Math.cos(theta));
  }

  // Build ordered track frames: { pos, normal, right, thick, railH, isBevelEnd }
  const frames = [];

  // 1. Run-in: z from +RUN_END_Z down to 0 at x = -0.7
  // Start bevel toe at z = +2.20, y = 0
  frames.push({
    pos: new THREE.Vector3(-0.7, 0, RUN_END_Z),
    normal: new THREE.Vector3(0, 1, 0),
    thick: 0.0,
    railH: 0.04,
  });
  // End of bevel / start of flat run-in at z = +2.08, y = FLOOR_Y0
  const runInFlatStartZ = RUN_END_Z - BEVEL_LEN;
  for (let i = 0; i < FLAT_SEGS; i++) {
    const z = runInFlatStartZ * (1 - i / FLAT_SEGS);
    frames.push({
      pos: new THREE.Vector3(-0.7, FLOOR_Y0, z),
      normal: new THREE.Vector3(0, 1, 0),
      thick: FLOOR_Y0,
      railH: RAIL_H,
    });
  }

  // 2. Vertical loop: theta from 0 to 2*PI
  for (let i = 0; i <= LOOP_SEGS; i++) {
    const u = i / LOOP_SEGS;
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    frames.push({
      pos: new THREE.Vector3(loopX(u), LOOP_YC - R_POLY * cosT, -R_POLY * sinT),
      normal: new THREE.Vector3(0, cosT, sinT),
      thick: loopThickness(theta),
      railH: RAIL_H,
    });
  }

  // 3. Run-out: z from 0 down to -RUN_END_Z at x = +0.7
  const runOutFlatEndZ = -(RUN_END_Z - BEVEL_LEN);
  for (let i = 1; i <= FLAT_SEGS; i++) {
    const z = runOutFlatEndZ * (i / FLAT_SEGS);
    frames.push({
      pos: new THREE.Vector3(0.7, FLOOR_Y0, z),
      normal: new THREE.Vector3(0, 1, 0),
      thick: FLOOR_Y0,
      railH: RAIL_H,
    });
  }
  // End bevel toe at z = -2.20, y = 0
  frames.push({
    pos: new THREE.Vector3(0.7, 0, -RUN_END_Z),
    normal: new THREE.Vector3(0, 1, 0),
    thick: 0.0,
    railH: 0.04,
  });

  // Compute 8-point cross-section ring for each frame
  // Ordering around cross-section (CCW when looking in -tangent / toward +z on run-in):
  // 0: inner floor left  (-FLOOR_HALF_W, 0)
  // 1: inner floor right (+FLOOR_HALF_W, 0)
  // 2: inner rail top right (+FLOOR_HALF_W, railH)
  // 3: outer rail top right (+OUTER_HALF_W, railH)
  // 4: outer bottom right (+OUTER_HALF_W, -thick)
  // 5: outer bottom left  (-OUTER_HALF_W, -thick)
  // 6: outer rail top left (-OUTER_HALF_W, railH)
  // 7: inner rail top left (-FLOOR_HALF_W, railH)
  function frameRing(f) {
    const n = f.normal;
    const p = f.pos;
    const rh = f.railH;
    const th = f.thick;
    const pt = (lx, ly) =>
      new THREE.Vector3(p.x + lx, p.y + n.y * ly, p.z + n.z * ly);

    return [
      pt(-FLOOR_HALF_W, 0),
      pt(FLOOR_HALF_W, 0),
      pt(FLOOR_HALF_W, rh),
      pt(OUTER_HALF_W, rh),
      pt(OUTER_HALF_W, -th),
      pt(-OUTER_HALF_W, -th),
      pt(-OUTER_HALF_W, rh),
      pt(-FLOOR_HALF_W, rh),
    ];
  }

  const rings = frames.map(frameRing);
  const qb = makeQuadBuilder();

  const colTrack = new THREE.Color(colors.track);
  const colStripe = new THREE.Color(colors.stripe);
  const colCaps = new THREE.Color(colors.caps);
  // Slightly shaded floor tone from track color so the trough reads clearly from overhead
  const colFloor = colTrack.clone().lerp(new THREE.Color('#211f1d'), 0.14);

  // Build trough strip quads
  // Going from ring[i] -> ring[i+1] moves in -z on the run-in.
  // For outward normals:
  // Face (k -> k+1) along ring[i] -> ring[i+1]:
  // On floor (0 -> 1): v0->v1 is +x, i->i+1 is -z, (+x) x (-z) = +y (upward, inward normal!).
  // So quad(r0[k], r0[kNext], r1[kNext], r1[k]) has outward normal on all 8 faces!
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const outerSideColor = i % 2 === 0 ? colTrack : colStripe;

    const faceColors = [
      colFloor, // 0->1: inner floor
      colTrack, // 1->2: inner right rail wall
      colCaps, // 2->3: right rail cap band
      outerSideColor, // 3->4: outer right rail wall (striped)
      colTrack, // 4->5: outer underside
      outerSideColor, // 5->6: outer left rail wall (striped)
      colCaps, // 6->7: left rail cap band
      colTrack, // 7->0: inner left rail wall
    ];

    for (let k = 0; k < 8; k++) {
      const kn = (k + 1) % 8;
      qb.pushQuad(r0[k], r0[kn], r1[kn], r1[k], faceColors[k]);
    }
  }

  // Close the tiny front and back bevelled rail-end caps (ring 0 and last ring)
  const rFirst = rings[0];
  qb.pushQuad(rFirst[1], rFirst[4], rFirst[3], rFirst[2], colCaps);
  qb.pushQuad(rFirst[7], rFirst[6], rFirst[5], rFirst[0], colCaps);
  const rLast = rings[rings.length - 1];
  qb.pushQuad(rLast[1], rLast[2], rLast[3], rLast[4], colCaps);
  qb.pushQuad(rLast[7], rLast[0], rLast[5], rLast[6], colCaps);

  const parts = [qb.toGeometry()];

  // Two sturdy A-frame legs either side of the loop, bolted to ground plates
  const plateH = 0.06;
  const plateW = 0.3;
  const plateD = 0.42;
  const legSpreadZ = 1.25;
  const apexY = 2.7;

  for (const side of [-1, 1]) {
    const legX = side * 1.56;

    // Ground plates at front and back feet (inner edge at 1.41, cleanly outside 1.39 rail)
    for (const zSign of [-1, 1]) {
      const pz = zSign * legSpreadZ;
      const plate = new THREE.BoxGeometry(plateW, plateH, plateD);
      plate.translate(legX, plateH / 2, pz);
      parts.push(paintGeometry(plate, colors.plate));

      // Two hex bolt heads per ground plate
      for (const bz of [-0.12, 0.12]) {
        const bolt = makeHexBolt(0.035, 0.03, colors.bolt);
        bolt.translate(legX + side * 0.08, plateH, pz + bz);
        parts.push(bolt);
      }
    }

    // Front and back angled A-frame legs
    const footFront = new THREE.Vector3(legX, plateH, legSpreadZ);
    const footBack = new THREE.Vector3(legX, plateH, -legSpreadZ);
    const apex = new THREE.Vector3(legX, apexY, 0);

    parts.push(makeStrutBox(footFront, apex, 0.14, 0.14, colors.legs));
    parts.push(makeStrutBox(footBack, apex, 0.14, 0.14, colors.legs));

    // Horizontal cross-bar across the A-frame
    const crossY = 1.33;
    const crossT = (crossY - plateH) / (apexY - plateH);
    const crossZ = legSpreadZ * (1 - crossT);
    const crossBar = new THREE.BoxGeometry(0.11, 0.12, crossZ * 2 + 0.08);
    crossBar.translate(legX, crossY, 0);
    parts.push(paintGeometry(crossBar, colors.legs));

    // Top apex bracket reaching inward to the outer side of the loop's crown (never inside loop)
    const crownConnectX = side * (OUTER_HALF_W - 0.02);
    const topBracket = new THREE.BoxGeometry(Math.abs(legX - crownConnectX) + 0.14, 0.14, 0.22);
    topBracket.translate((legX + crownConnectX) / 2, apexY - 0.04, 0);
    parts.push(paintGeometry(topBracket, colors.plate));

    // Apex decorative axle bolt on outside face
    const apexBolt = makeHexBolt(0.055, 0.05, colors.bolt);
    apexBolt.rotateZ(-side * Math.PI / 2);
    apexBolt.translate(legX + side * 0.07, apexY - 0.04, 0);
    parts.push(apexBolt);

    // Mid-height lateral strut tucked cleanly into the outer rail wall (never protruding or intruding)
    const midU = side < 0 ? 0.25 : 0.75;
    const midLoopWallX = loopX(midU) + side * (OUTER_HALF_W - 0.04);
    const midLoopZ = side * (R_POLY - 0.14);
    const pLegMid = new THREE.Vector3(legX, crossY, side * crossZ);
    const pLoopMid = new THREE.Vector3(midLoopWallX, LOOP_YC, midLoopZ);
    parts.push(makeStrutBox(pLegMid, pLoopMid, 0.09, 0.09, colors.legs));
  }

  const merged = mergeGeometries(parts, false);
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'loop-de-loop-mesh';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  // Build 32 evenly-spaced-by-distance ball-centre anchors (track-00..track-31)
  // Plus anchor-in at track-00 and anchor-out at track-31.
  const BALL_R = 0.28;
  const densePts = [];

  // Run-in centreline: z from +RUN_END_Z to 0
  const RUN_SAMPLES = 120;
  for (let i = 0; i < RUN_SAMPLES; i++) {
    const t = i / RUN_SAMPLES;
    const z = RUN_END_Z * (1 - t);
    const floorY = z > runInFlatStartZ ? FLOOR_Y0 * ((RUN_END_Z - z) / BEVEL_LEN) : FLOOR_Y0;
    densePts.push(new THREE.Vector3(-0.7, floorY + BALL_R, z));
  }

  // Loop centreline: theta from 0 to 2*PI, sitting BALL_R inward from floor along normal
  const LOOP_SAMPLES = 480;
  const rBall = R_FLOOR - BALL_R;
  for (let i = 0; i <= LOOP_SAMPLES; i++) {
    const u = i / LOOP_SAMPLES;
    const theta = u * Math.PI * 2;
    const x = loopX(u);
    const y = FLOOR_Y0 + R_FLOOR - rBall * Math.cos(theta);
    const z = -rBall * Math.sin(theta);
    densePts.push(new THREE.Vector3(x, y, z));
  }

  // Run-out centreline: z from 0 to -RUN_END_Z
  for (let i = 1; i <= RUN_SAMPLES; i++) {
    const t = i / RUN_SAMPLES;
    const z = -RUN_END_Z * t;
    const floorY = z < runOutFlatEndZ ? FLOOR_Y0 * ((RUN_END_Z + z) / BEVEL_LEN) : FLOOR_Y0;
    densePts.push(new THREE.Vector3(0.7, floorY + BALL_R, z));
  }

  // Cumulative arc-length table
  const cumLen = new Float64Array(densePts.length);
  for (let i = 1; i < densePts.length; i++) {
    cumLen[i] = cumLen[i - 1] + densePts[i].distanceTo(densePts[i - 1]);
  }
  const totalLen = cumLen[cumLen.length - 1];

  function sampleAtDist(dist) {
    if (dist <= 0) return densePts[0].clone();
    if (dist >= totalLen) return densePts[densePts.length - 1].clone();
    let lo = 0;
    let hi = cumLen.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (cumLen[mid] <= dist) lo = mid;
      else hi = mid;
    }
    const segLen = cumLen[hi] - cumLen[lo];
    const alpha = segLen > 1e-9 ? (dist - cumLen[lo]) / segLen : 0;
    return new THREE.Vector3().lerpVectors(densePts[lo], densePts[hi], alpha);
  }

  const ANCHOR_COUNT = 32;
  let firstPos = null;
  let lastPos = null;

  for (let i = 0; i < ANCHOR_COUNT; i++) {
    const dist = (i / (ANCHOR_COUNT - 1)) * totalLen;
    const pos = sampleAtDist(dist);
    const anchor = new THREE.Object3D();
    anchor.name = `track-${String(i).padStart(2, '0')}`;
    anchor.position.copy(pos);
    root.add(anchor);
    if (i === 0) firstPos = pos;
    if (i === ANCHOR_COUNT - 1) lastPos = pos;
  }

  const anchorIn = new THREE.Object3D();
  anchorIn.name = 'anchor-in';
  anchorIn.position.copy(firstPos);
  root.add(anchorIn);

  const anchorOut = new THREE.Object3D();
  anchorOut.name = 'anchor-out';
  anchorOut.position.copy(lastPos);
  root.add(anchorOut);

  return root;
}

export default createAsset;
