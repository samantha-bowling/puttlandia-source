import * as THREE from 'three';

const COLORWAYS = {
  russet: {
    coat: '#b5481f',
    dark: '#2b1a14',
    face: '#f6eee2',
    ring: '#d98a55',
    eye: '#211f1d',
    nose: '#33312f',
  },
  blossom: {
    coat: '#c0623a',
    dark: '#3a221c',
    face: '#f9f5ec',
    ring: '#e9a07e',
    eye: '#211f1d',
    nose: '#33312f',
  },
  snow: {
    coat: '#e8dccb',
    dark: '#6b5a4e',
    face: '#f9f5ec',
    ring: '#f4ece0',
    eye: '#211f1d',
    nose: '#33312f',
  },
  ember: {
    coat: '#8f3416',
    dark: '#211f1d',
    face: '#efe2cf',
    ring: '#b8653a',
    eye: '#211f1d',
    nose: '#33312f',
  },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'russet',
    options: ['russet', 'blossom', 'snow', 'ember'],
  },
  coat: { type: 'color', default: COLORWAYS.russet.coat },
  dark: { type: 'color', default: COLORWAYS.russet.dark },
  face: { type: 'color', default: COLORWAYS.russet.face },
  ring: { type: 'color', default: COLORWAYS.russet.ring },
  eye: { type: 'color', default: COLORWAYS.russet.eye },
  nose: { type: 'color', default: COLORWAYS.russet.nose },
};

export const rig = {
  Head: { axis: 'y', range: [0, 28] },
  Neck: { axis: 'x', range: [0, 15] },
  LeftEar: { axis: 'x', range: [0, -30] },
  RightEar: { axis: 'x', range: [0, -30] },
  Tail: { axis: 'y', range: [0, 24] },
  TailMid: { axis: 'x', range: [0, 16] },
  TailTip: { axis: 'x', range: [0, 16] },
  LeftFrontUpLeg: { axis: 'x', range: [0, -28] },
  LeftFrontElbow: { axis: 'x', range: [0, 30] },
  LeftFrontLeg: { axis: 'x', range: [0, 18] },
  LeftFrontFoot: { axis: 'x', range: [0, 15] },
  RightFrontUpLeg: { axis: 'x', range: [0, -28] },
  RightFrontElbow: { axis: 'x', range: [0, 30] },
  RightFrontLeg: { axis: 'x', range: [0, 18] },
  RightFrontFoot: { axis: 'x', range: [0, 15] },
  LeftHindUpLeg: { axis: 'x', range: [0, -25] },
  LeftHindLeg: { axis: 'x', range: [0, 30] },
  LeftHindHock: { axis: 'x', range: [0, -25] },
  LeftHindFoot: { axis: 'x', range: [0, 15] },
  RightHindUpLeg: { axis: 'x', range: [0, -25] },
  RightHindLeg: { axis: 'x', range: [0, 30] },
  RightHindHock: { axis: 'x', range: [0, -25] },
  RightHindFoot: { axis: 'x', range: [0, 15] },
};

// 26 exact zero-rest-rotation bones aligned to living quadruped skeletal joints
const BONE_DEFS = [
  ['Hips', null, [0, 0.104, -0.078]],
  ['Spine', 'Hips', [0, 0.128, -0.002]],
  ['Chest', 'Spine', [0, 0.126, 0.076]],
  ['Neck', 'Chest', [0, 0.156, 0.128]],
  ['Head', 'Neck', [0, 0.186, 0.172]],
  ['LeftEar', 'Head', [0.056, 0.232, 0.164]],
  ['RightEar', 'Head', [-0.056, 0.232, 0.164]],

  ['Tail', 'Hips', [0, 0.104, -0.146]],
  ['TailMid', 'Tail', [0, 0.090, -0.252]],
  ['TailTip', 'TailMid', [0, 0.084, -0.360]],

  ['LeftFrontUpLeg', 'Chest', [0.058, 0.088, 0.084]],
  ['LeftFrontElbow', 'LeftFrontUpLeg', [0.058, 0.056, 0.071]],
  ['LeftFrontLeg', 'LeftFrontElbow', [0.058, 0.029, 0.081]],
  ['LeftFrontFoot', 'LeftFrontLeg', [0.058, 0.013, 0.091]],

  ['RightFrontUpLeg', 'Chest', [-0.058, 0.088, 0.084]],
  ['RightFrontElbow', 'RightFrontUpLeg', [-0.058, 0.056, 0.071]],
  ['RightFrontLeg', 'RightFrontElbow', [-0.058, 0.029, 0.081]],
  ['RightFrontFoot', 'RightFrontLeg', [-0.058, 0.013, 0.091]],

  ['LeftHindUpLeg', 'Hips', [0.062, 0.090, -0.084]],
  ['LeftHindLeg', 'LeftHindUpLeg', [0.062, 0.058, -0.066]],
  ['LeftHindHock', 'LeftHindLeg', [0.062, 0.030, -0.094]],
  ['LeftHindFoot', 'LeftHindHock', [0.062, 0.013, -0.079]],

  ['RightHindUpLeg', 'Hips', [-0.062, 0.090, -0.084]],
  ['RightHindLeg', 'RightHindUpLeg', [-0.062, 0.058, -0.066]],
  ['RightHindHock', 'RightHindLeg', [-0.062, 0.030, -0.094]],
  ['RightHindFoot', 'RightHindHock', [-0.062, 0.013, -0.079]],
];

function resolvePalette(opts) {
  const cw = COLORWAYS[opts?.colorway] || COLORWAYS.russet;
  const coat = new THREE.Color(opts?.coat || cw.coat);
  const dark = new THREE.Color(opts?.dark || cw.dark);
  return {
    coat,
    coatDeep: coat.clone().lerp(dark, 0.30),
    dark,
    face: new THREE.Color(opts?.face || cw.face),
    ring: new THREE.Color(opts?.ring || cw.ring),
    eye: new THREE.Color(opts?.eye || cw.eye),
    nose: new THREE.Color(opts?.nose || cw.nose),
    catchlight: new THREE.Color('#f9f5ec'),
  };
}

function normalizeWeights(pairs) {
  const filtered = pairs.filter((p) => p[1] > 1e-5);
  filtered.sort((a, b) => b[1] - a[1]);
  const top = filtered.slice(0, 4);
  let sum = 0;
  for (let i = 0; i < top.length; i++) sum += top[i][1];
  const idx = [0, 0, 0, 0];
  const w = [0, 0, 0, 0];
  if (sum <= 0) {
    w[0] = 1;
    return [idx, w];
  }
  for (let i = 0; i < top.length; i++) {
    idx[i] = top[i][0];
    w[i] = top[i][1] / sum;
  }
  return [idx, w];
}

class SkinnedMeshBuilder {
  constructor(boneIndex) {
    this.boneIndex = boneIndex;
    this.positions = [];
    this.colors = [];
    this.skinIndices = [];
    this.skinWeights = [];
  }

  idx(name) {
    return this.boneIndex.get(name);
  }

  addTri(v0, v1, v2, color) {
    const verts = [v0, v1, v2];
    for (let i = 0; i < 3; i++) {
      const v = verts[i];
      this.positions.push(v.p[0], v.p[1], v.p[2]);
      this.colors.push(color.r, color.g, color.b);
      this.skinIndices.push(v.si[0], v.si[1], v.si[2], v.si[3]);
      this.skinWeights.push(v.sw[0], v.sw[1], v.sw[2], v.sw[3]);
    }
  }

  addQuad(a, b, c, d, color) {
    this.addTri(a, b, c, color);
    this.addTri(a, c, d, color);
  }

  addLoft(rings, faceColorFn, { capStart = null, capEnd = null, flip = false } = {}) {
    const n = rings[0].length;
    for (let r = 0; r < rings.length - 1; r++) {
      const r0 = rings[r];
      const r1 = rings[r + 1];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const col = faceColorFn(r, i, r0[i], r0[j], r1[j], r1[i]);
        if (flip) {
          this.addQuad(r0[i], r1[i], r1[j], r0[j], col);
        } else {
          this.addQuad(r0[i], r0[j], r1[j], r1[i], col);
        }
      }
    }
    if (capStart) {
      const r0 = rings[0];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const col = typeof capStart.color === 'function' ? capStart.color(i) : capStart.color;
        if (flip) {
          this.addTri(capStart.center, r0[i], r0[j], col);
        } else {
          this.addTri(capStart.center, r0[j], r0[i], col);
        }
      }
    }
    if (capEnd) {
      const rLast = rings[rings.length - 1];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const col = typeof capEnd.color === 'function' ? capEnd.color(i) : capEnd.color;
        if (flip) {
          this.addTri(capEnd.center, rLast[j], rLast[i], col);
        } else {
          this.addTri(capEnd.center, rLast[i], rLast[j], col);
        }
      }
    }
  }

  addGeometry(geom, color, weightFn) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    const pos = g.getAttribute('position');
    const colIsFn = typeof color === 'function';
    for (let i = 0; i < pos.count; i += 3) {
      const p0 = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const p1 = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)];
      const p2 = [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)];
      const cx = (p0[0] + p1[0] + p2[0]) / 3;
      const cy = (p0[1] + p1[1] + p2[1]) / 3;
      const cz = (p0[2] + p1[2] + p2[2]) / 3;
      const c = colIsFn ? color(cx, cy, cz, p0, p1, p2) : color;
      const [si0, sw0] = normalizeWeights(weightFn(p0[0], p0[1], p0[2]));
      const [si1, sw1] = normalizeWeights(weightFn(p1[0], p1[1], p1[2]));
      const [si2, sw2] = normalizeWeights(weightFn(p2[0], p2[1], p2[2]));
      this.addTri(
        { p: p0, si: si0, sw: sw0 },
        { p: p1, si: si1, sw: sw1 },
        { p: p2, si: si2, sw: sw2 },
        c
      );
    }
    geom.dispose();
    if (g !== geom) g.dispose();
  }

  build() {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndices, 4));
    geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeights, 4));
    geom.computeVertexNormals();
    return geom;
  }
}

function makeVert(x, y, z, weightPairs) {
  const [si, sw] = normalizeWeights(weightPairs);
  return { p: [x, y, z], si, sw };
}

function buildTorsoAndNeck(builder, pal) {
  const iHips = builder.idx('Hips');
  const iSpine = builder.idx('Spine');
  const iChest = builder.idx('Chest');
  const iNeck = builder.idx('Neck');
  const iHead = builder.idx('Head');

  // Living arboreal quadruped torso: sculpted shoulder blades (withers),
  // gently arched lumbar back, deep ribcage with tucked flank/belly transition,
  // and smooth muscled croup flowing organically into the bushy tail base.
  // [z, cy, rxTop, rxBot, ryTop, ryBot, witherPeak, keelPinch, weights]
  const specs = [
    [-0.156, 0.105, 0.052, 0.044, 0.041, 0.036, 0.000, 0.04, [[iHips, 1.0]]],
    [-0.128, 0.114, 0.078, 0.068, 0.058, 0.049, 0.002, 0.08, [[iHips, 0.92], [iSpine, 0.08]]],
    [-0.088, 0.123, 0.090, 0.076, 0.068, 0.052, 0.003, 0.10, [[iHips, 0.78], [iSpine, 0.22]]], // muscled pelvic haunch
    [-0.048, 0.129, 0.082, 0.064, 0.071, 0.044, 0.004, 0.14, [[iSpine, 0.72], [iHips, 0.28]]], // tucked arboreal flank + arched lumbar
    [-0.008, 0.128, 0.086, 0.068, 0.072, 0.052, 0.003, 0.12, [[iSpine, 0.80], [iChest, 0.15], [iHips, 0.05]]], // mid-back arch
    [0.034, 0.123, 0.090, 0.074, 0.068, 0.060, 0.002, 0.12, [[iChest, 0.65], [iSpine, 0.35]]], // deep ribcage
    [0.076, 0.126, 0.088, 0.068, 0.070, 0.059, 0.007, 0.15, [[iChest, 0.90], [iSpine, 0.10]]], // sculpted shoulder blades / withers
    [0.106, 0.134, 0.072, 0.058, 0.059, 0.054, 0.004, 0.14, [[iChest, 0.58], [iNeck, 0.42]]], // fuller chest brisket
    [0.126, 0.147, 0.060, 0.050, 0.050, 0.045, 0.002, 0.10, [[iNeck, 0.85], [iChest, 0.15]]], // muscular neck base
    [0.144, 0.162, 0.053, 0.045, 0.045, 0.040, 0.001, 0.06, [[iNeck, 0.88], [iHead, 0.12]]], // mid neck
    [0.160, 0.174, 0.047, 0.041, 0.040, 0.035, 0.000, 0.05, [[iNeck, 0.55], [iHead, 0.45]]], // upper neck into skull
  ];

  const segs = 12;
  const rings = specs.map(([z, cy, rxTop, rxBot, ryTop, ryBot, witherPeak, keelPinch, weights]) => {
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const sx = Math.sin(a);
      const cyDir = Math.cos(a);
      const tTop = Math.max(0, cyDir);
      const tBot = Math.max(0, -cyDir);
      const rxBase = rxBot + (rxTop - rxBot) * (0.5 + 0.5 * cyDir);
      const x = sx * rxBase * (1.0 - keelPinch * tBot * tBot);
      const ry = cyDir >= 0 ? ryTop : ryBot;
      const spineRidge = Math.pow(tTop, 4) * witherPeak;
      const y = cy + cyDir * ry + spineRidge;
      ring.push(makeVert(x, y, z, weights));
    }
    return ring;
  });

  const rumpCap = makeVert(0, 0.104, -0.168, [[iHips, 1.0]]);
  const neckCap = makeVert(0, 0.178, 0.172, [[iNeck, 0.45], [iHead, 0.55]]);

  builder.addLoft(
    rings,
    (r, i, v0, v1, v2, v3) => {
      const ax = Math.abs((v0.p[0] + v1.p[0] + v2.p[0] + v3.p[0]) * 0.25);
      const ay = (v0.p[1] + v1.p[1] + v2.p[1] + v3.p[1]) * 0.25;
      const az = (v0.p[2] + v1.p[2] + v2.p[2] + v3.p[2]) * 0.25;
      const flankLift = Math.max(0, 1.0 - Math.abs(az + 0.045) * 9.0) * 0.012;
      const chestBib = az > 0.055 ? (az - 0.055) * 0.34 : 0;
      const sideWrap = ax > 0.058 ? -0.014 : 0;
      const bellyLine = 0.098 + flankLift + chestBib + sideWrap;
      if (ay < bellyLine) return pal.dark;
      return pal.coat;
    },
    {
      capStart: { center: rumpCap, color: pal.coat },
      capEnd: { center: neckCap, color: pal.coat },
      flip: true,
    }
  );

  // Subtle sculpted chest fur ruff at the brisket for a fuller living neck-to-chest transition
  const ruffSpecs = [
    [0.098, 0.102, 0.048, 0.022, [[iChest, 0.85], [iNeck, 0.15]]],
    [0.126, 0.109, 0.042, 0.020, [[iChest, 0.55], [iNeck, 0.45]]],
    [0.148, 0.126, 0.028, 0.014, [[iNeck, 0.82], [iChest, 0.18]]],
  ];
  const rSegs = 8;
  const ruffRings = ruffSpecs.map(([z, cy, rx, ry, w]) => {
    const ring = [];
    for (let i = 0; i < rSegs; i++) {
      const a = (i / rSegs) * Math.PI * 2;
      const sx = Math.sin(a);
      const cyDir = Math.cos(a);
      // Slight downward-pointing brisket fur keel at bottom center
      const keel = cyDir < -0.5 ? 0.008 * (-cyDir - 0.5) * 2.0 : 0;
      ring.push(makeVert(sx * rx, cy + cyDir * ry - keel, z + (cyDir < 0 ? 0.006 : 0), w));
    }
    return ring;
  });
  const ruffBack = makeVert(0, 0.100, 0.090, [[iChest, 0.90], [iNeck, 0.10]]);
  const ruffFront = makeVert(0, 0.128, 0.156, [[iNeck, 0.85], [iChest, 0.15]]);
  builder.addLoft(
    ruffRings,
    (r, i, v0, v1, v2, v3) => {
      const ay = (v0.p[1] + v1.p[1] + v2.p[1] + v3.p[1]) * 0.25;
      if (r === 1 && ay > 0.122) return pal.coatDeep;
      return pal.dark;
    },
    {
      capStart: { center: ruffBack, color: pal.dark },
      capEnd: { center: ruffFront, color: pal.dark },
      flip: true,
    }
  );
}

function buildHead(builder, pal) {
  const iHead = builder.idx('Head');
  const headW = () => [[iHead, 1.0]];

  // Sculpted anatomical red panda cranium (short broad muzzle — NOT a fox!):
  // 9 rings x 16 segs for crisp narrow russet tear-stripes, clean cream cheek/muzzle fur,
  // overhanging brow ridge, recessed eye sockets, and layered swept cheek ruffs.
  // [z, cy, rx, ryTop, ryBot, cheekFlare, browProj, socketIndent, jawTaper]
  const headSpecs = [
    [0.124, 0.186, 0.042, 0.036, 0.030, 0.000, 0.000, 0.000, 0.08], // occiput
    [0.146, 0.191, 0.066, 0.052, 0.043, 0.008, 0.000, 0.000, 0.12], // back cranium
    [0.168, 0.192, 0.078, 0.058, 0.048, 0.017, 0.002, 0.000, 0.14], // parietal + upper cheek ruff
    [0.190, 0.191, 0.077, 0.056, 0.048, 0.019, 0.004, 0.002, 0.15], // zygomatic arch + sculpted cheek ruff
    [0.208, 0.188, 0.067, 0.052, 0.045, 0.010, 0.007, 0.008, 0.17], // brow ridge + rear eye socket
    [0.222, 0.183, 0.054, 0.042, 0.039, 0.003, 0.005, 0.009, 0.19], // front eye socket + tear-stripe plane
    [0.234, 0.178, 0.042, 0.031, 0.031, 0.000, 0.001, 0.003, 0.22], // nasal stop + upper lip
    [0.247, 0.174, 0.032, 0.023, 0.023, 0.000, 0.000, 0.000, 0.25], // short broad muzzle + lower jaw
    [0.257, 0.173, 0.021, 0.015, 0.015, 0.000, 0.000, 0.000, 0.28], // muzzle front tip & chin
  ];

  const segs = 16;
  const headRings = headSpecs.map(
    ([z, cy, rx, ryTop, ryBot, cheekFlare, browProj, socketIndent, jawTaper]) => {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const sx = Math.sin(a);
        const cyDir = Math.cos(a);
        const absSx = Math.abs(sx);

        // Cheek ruff hugs the mid-to-lower cheek contour (no downward hanging triangle!)
        const cheekMask = Math.max(0, 1.0 - Math.abs(cyDir + 0.22) * 1.45) * Math.pow(absSx, 1.3);
        // Sculpted overhanging brow ridge above eye orbit
        const browMask =
          cyDir > 0.34 && cyDir < 0.88 && absSx > 0.22 && absSx < 0.84 ? 1.0 : 0.0;
        // Recessed eye socket cavity right below the brow ridge
        const socketMask =
          cyDir > -0.14 && cyDir < 0.46 && absSx > 0.56 && absSx < 0.96
            ? Math.sin(((cyDir + 0.14) / 0.60) * Math.PI)
            : 0.0;

        const chinNarrow = cyDir < -0.55 ? jawTaper * Math.pow(-cyDir, 2) : 0;
        const x =
          sx * (rx + cheekFlare * cheekMask - socketIndent * socketMask * 0.68) * (1 - chinNarrow);
        const ry = cyDir >= 0 ? ryTop : ryBot;
        const crownFlat = cyDir > 0.84 ? -0.0022 * (cyDir - 0.84) * 5.0 : 0;
        const y = cy + cyDir * ry + browProj * browMask * 0.50 + crownFlat;
        const zOff = browProj * browMask * 0.60 - socketIndent * socketMask * 0.72;

        ring.push(makeVert(x, y, z + zOff, headW()));
      }
      return ring;
    }
  );

  const skullBack = makeVert(0, 0.186, 0.114, headW());
  const muzzleFront = makeVert(0, 0.172, 0.262, headW());

  builder.addLoft(
    headRings,
    (r, i, v0, v1, v2, v3) => {
      const ax = Math.abs((v0.p[0] + v1.p[0] + v2.p[0] + v3.p[0]) * 0.25);
      const ay = (v0.p[1] + v1.p[1] + v2.p[1] + v3.p[1]) * 0.25;

      // Short broad cream muzzle with russet dorsal nose bridge
      if (r >= 6) {
        if (r === 6 && ay > 0.194 && ax < 0.017) return pal.coat;
        return pal.face;
      }

      // Eye socket & narrow warm-russet tear-stripe region (NO wide black raccoon patches!)
      // Cream fur frames the lower/outer eye so the alert dark eyes + catchlights pop crisply!
      if (r === 5) {
        // Russet forehead-to-nose bridge down the center
        if (ay > 0.196 && ax < 0.024) return pal.coat;
        // Narrow, refined warm-deep-russet tear-stripe running from below eye toward mouth corner
        if (ay > 0.162 && ay < 0.186 && ax > 0.020 && ax < 0.036) return pal.coatDeep;
        // Upper outer temple stays russet; lower/outer eye rim & muzzle stay crisp cream
        if (ay > 0.204) return pal.coat;
        return pal.face;
      }

      if (r === 4) {
        // Upper brow & crown are russet
        if (ay > 0.204) return pal.coat;
        // Narrow vertical warm-russet tear-stripe just below inner-mid eye
        if (ay > 0.166 && ay < 0.188 && ax > 0.028 && ax < 0.044) return pal.coatDeep;
        // Cream cheek & lower eye-socket surround so eyes pop cleanly
        if (ay <= 0.196) return pal.face;
        return pal.coat;
      }

      // Swept white cheek ruffs & chin wrapping cleanly along the lower-mid cheek
      if (r >= 2 && ay < 0.182) {
        return pal.face;
      }
      if ((r === 2 || r === 3) && ay >= 0.164 && ay <= 0.194 && ax >= 0.064) {
        return pal.face;
      }

      return pal.coat;
    },
    {
      capStart: { center: skullBack, color: pal.coat },
      capEnd: { center: muzzleFront, color: pal.face },
      flip: true,
    }
  );

  // Layered, fur-swept cheek tufts hugging the cheekbone/jawline contour cleanly
  // (replaces the isolated sharp flap — reads as natural swept Polyfork fur planes!)
  for (const side of [1, -1]) {
    // Upper-outer swept cheek tuft hugging zygomatic arch
    const tuftUpper = new THREE.OctahedronGeometry(0.017, 0);
    tuftUpper.scale(0.52, 0.72, 1.48);
    tuftUpper.rotateZ(side * 0.18);
    tuftUpper.rotateY(side * -0.26);
    tuftUpper.rotateX(-0.12);
    tuftUpper.translate(side * 0.074, 0.181, 0.184);
    builder.addGeometry(tuftUpper, pal.face, headW);

    // Lower-rear layered fur tuft tucked snugly along the jaw angle
    const tuftLower = new THREE.OctahedronGeometry(0.015, 0);
    tuftLower.scale(0.55, 0.62, 1.38);
    tuftLower.rotateZ(side * 0.34);
    tuftLower.rotateY(side * -0.18);
    tuftLower.rotateX(-0.18);
    tuftLower.translate(side * 0.064, 0.168, 0.175);
    builder.addGeometry(tuftLower, pal.face, headW);
  }

  // Enlarged, smoothly nestled cream-white eyebrow patches hugging the sculpted forehead planes
  for (const side of [1, -1]) {
    const brow = new THREE.OctahedronGeometry(0.0132, 1);
    brow.scale(1.38, 0.70, 0.22);
    brow.rotateZ(side * -0.32);
    brow.rotateY(side * 0.42);
    brow.rotateX(-0.34);
    brow.translate(side * 0.029, 0.216, 0.217);
    builder.addGeometry(brow, pal.face, headW);
  }

  // Refined short dark nose leather (faceted rhinarium with subtle taper)
  const nose = new THREE.OctahedronGeometry(0.0110, 1);
  nose.scale(1.18, 0.76, 0.74);
  nose.translate(0, 0.180, 0.259);
  builder.addGeometry(nose, pal.nose, headW);

  // Subtle dark philtrum / mouth-line accent beneath the nose
  const mouth = new THREE.BoxGeometry(0.020, 0.0038, 0.009);
  mouth.translate(0, 0.166, 0.253);
  builder.addGeometry(mouth, pal.dark, headW);

  // Alert dark eyes seated cleanly inside the recessed eye sockets, framed by cream fur & sleek upper lid
  for (const side of [1, -1]) {
    const eye = new THREE.OctahedronGeometry(0.0116, 1);
    eye.scale(0.92, 0.98, 0.80);
    eye.translate(side * 0.038, 0.194, 0.224);
    builder.addGeometry(eye, pal.eye, headW);

    // Sleek dark upper eyelid rim right along the top edge of the eye
    const lid = new THREE.OctahedronGeometry(0.0076, 0);
    lid.scale(1.22, 0.34, 0.70);
    lid.rotateZ(side * -0.24);
    lid.rotateY(side * 0.38);
    lid.translate(side * 0.039, 0.202, 0.225);
    builder.addGeometry(lid, pal.dark, headW);

    // Crisp warm-cream catchlight facet
    const glint = new THREE.OctahedronGeometry(0.0031, 0);
    glint.scale(0.88, 0.96, 0.65);
    glint.translate(side * 0.041, 0.198, 0.231);
    builder.addGeometry(glint, pal.catchlight, headW);
  }
}

function buildEars(builder, pal) {
  const iHead = builder.idx('Head');
  for (const [side, boneName] of [
    [1, 'LeftEar'],
    [-1, 'RightEar'],
  ]) {
    const iEar = builder.idx(boneName);
    const ex = side * 0.056;
    const ey = 0.232;
    const ez = 0.164;

    // Thinner cupped white-rimmed red panda ears with natural pointed-round cartilage taper
    // and real concave geometric dark ear hollows
    const earSpecs = [
      // [dy, dx, dz, rx, rz, cupDepth, weights]
      [-0.008, -side * 0.004, -0.002, 0.022, 0.010, 0.000, [[iHead, 0.55], [iEar, 0.45]]],
      [0.009, side * 0.007, 0.001, 0.027, 0.010, 0.005, [[iEar, 0.88], [iHead, 0.12]]],
      [0.026, side * 0.014, 0.003, 0.026, 0.009, 0.006, [[iEar, 1.0]]],
      [0.041, side * 0.016, 0.004, 0.020, 0.008, 0.004, [[iEar, 1.0]]],
      [0.052, side * 0.017, 0.004, 0.011, 0.005, 0.001, [[iEar, 1.0]]],
    ];

    const segs = 10;
    const earRings = earSpecs.map(([dy, dx, dz, rx, rz, cupDepth, w]) => {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const lx = Math.sin(a) * rx;
        let lz = Math.cos(a) * rz;
        if (i === 0) {
          lz -= cupDepth * 1.15;
        } else if (i === 1 || i === 9) {
          lz -= cupDepth * 0.35;
        }
        const yaw = side * 0.34;
        const rxp = lx * Math.cos(yaw) + lz * Math.sin(yaw);
        const rzp = -lx * Math.sin(yaw) + lz * Math.cos(yaw);
        ring.push(makeVert(ex + dx + rxp, ey + dy, ez + dz + rzp, w));
      }
      return ring;
    });

    const baseCap = makeVert(ex - side * 0.004, ey - 0.010, ez - 0.002, [[iHead, 0.65], [iEar, 0.35]]);
    const tipCap = makeVert(ex + side * 0.017, ey + 0.058, ez + 0.004, [[iEar, 1.0]]);

    builder.addLoft(
      earRings,
      (r, i) => {
        const isHollow = i === 0 || i === 9;
        const isRim = i === 1 || i === 8 || i === 2 || i === 7;
        if (r >= 3) return isHollow || isRim ? pal.face : pal.coat;
        if (isHollow && r <= 2) return pal.dark;
        if (i === 1 || i === 8) return pal.face;
        if ((i === 2 || i === 7) && r >= 1) return pal.face;
        return pal.coat;
      },
      {
        capStart: { center: baseCap, color: pal.coat },
        capEnd: { center: tipCap, color: pal.face },
        flip: false,
      }
    );
  }
}

function buildTail(builder, pal) {
  const iHips = builder.idx('Hips');
  const iTail = builder.idx('Tail');
  const iMid = builder.idx('TailMid');
  const iTip = builder.idx('TailTip');

  // Fuller (+12% mid-tail fluff), naturally tapering bushy tail with smooth rump-to-tail transition
  // and 6 crisp alternating russet/cinnamon geometry rings + dark bushy tip.
  // [z, cy, rx, ryTop, ryBot, bandColorKey, weights]
  const tailSpecs = [
    [-0.128, 0.108, 0.050, 0.044, 0.038, 'coat', [[iHips, 0.78], [iTail, 0.22]]], // smooth rump blend
    [-0.156, 0.105, 0.055, 0.050, 0.043, 'coat', [[iHips, 0.35], [iTail, 0.65]]], // tail root
    [-0.186, 0.101, 0.060, 0.056, 0.047, 'coat', [[iTail, 0.92], [iHips, 0.08]]], // Ring 1: russet
    [-0.220, 0.095, 0.066, 0.062, 0.052, 'ring', [[iTail, 0.72], [iMid, 0.28]]],  // Ring 2: cinnamon
    [-0.256, 0.090, 0.069, 0.064, 0.054, 'coat', [[iTail, 0.28], [iMid, 0.72]]],  // Ring 3: russet (fullest brush!)
    [-0.292, 0.086, 0.067, 0.062, 0.052, 'ring', [[iMid, 0.85], [iTip, 0.15]]],   // Ring 4: cinnamon
    [-0.328, 0.084, 0.063, 0.058, 0.049, 'coat', [[iMid, 0.42], [iTip, 0.58]]],   // Ring 5: russet
    [-0.364, 0.084, 0.056, 0.052, 0.044, 'ring', [[iTip, 0.88], [iMid, 0.12]]],   // Ring 6: cinnamon
    [-0.398, 0.087, 0.047, 0.043, 0.037, 'coat', [[iTip, 1.0]]],                  // Ring 7: russet
    [-0.430, 0.090, 0.035, 0.032, 0.028, 'dark', [[iTip, 1.0]]],                  // Dark bushy tip
    [-0.456, 0.093, 0.020, 0.019, 0.017, 'dark', [[iTip, 1.0]]],                  // Tapered tip
  ];

  const segs = 12;
  const rings = tailSpecs.map(([z, cy, rx, ryTop, ryBot, , weights], idx) => {
    const ring = [];
    const puff = idx > 1 && idx < tailSpecs.length - 2 ? (idx % 2 === 0 ? 1.035 : 0.985) : 1.0;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const sx = Math.sin(a);
      const cyDir = Math.cos(a);
      const ry = cyDir >= 0 ? ryTop : ryBot;
      const x = sx * rx * puff;
      const y = cy + cyDir * ry * puff;
      ring.push(makeVert(x, y, z, weights));
    }
    return ring;
  });

  const tailRootCenter = makeVert(0, 0.108, -0.118, [[iHips, 0.85], [iTail, 0.15]]);
  const tailTipCenter = makeVert(0, 0.094, -0.468, [[iTip, 1.0]]);

  builder.addLoft(
    rings,
    (r) => {
      const key = tailSpecs[r + 1][5];
      return pal[key];
    },
    {
      capStart: { center: tailRootCenter, color: pal.coat },
      capEnd: { center: tailTipCenter, color: pal.dark },
      flip: false,
    }
  );
}

// Sculpted front leg: shoulder blade tapered smoothly into the withers (zero shelf ledge!),
// humerus angling back to a real angled elbow, tapered forearm angling forward,
// and grounded articulated paw with clear 3-toe contours.
function buildFrontLeg(builder, pal, { side, prefix }) {
  const iParent = builder.idx('Chest');
  const iUp = builder.idx(`${prefix}FrontUpLeg`);
  const iElbow = builder.idx(`${prefix}FrontElbow`);
  const iLeg = builder.idx(`${prefix}FrontLeg`);
  const iFoot = builder.idx(`${prefix}FrontFoot`);

  const xBase = side * 0.058;

  // [y, xOff, zCenter, rx, rzFront, rzBack, inwardSlope, toeSculpt, weights]
  const legSpecs = [
    [0.124, -side * 0.015, 0.086, 0.025, 0.036, 0.032, 0.008, 0.0, [[iParent, 0.82], [iUp, 0.18]]], // blended upper shoulder blade
    [0.100, -side * 0.004, 0.084, 0.034, 0.041, 0.037, 0.005, 0.0, [[iParent, 0.45], [iUp, 0.55]]], // deltoid / shoulder swell
    [0.078, 0.000, 0.080, 0.033, 0.035, 0.035, 0.000, 0.0, [[iUp, 0.88], [iParent, 0.12]]],         // upper humerus
    [0.056, 0.000, 0.071, 0.027, 0.026, 0.034, 0.000, 0.0, [[iUp, 0.40], [iElbow, 0.60]]],          // angled elbow (projects back!)
    [0.035, 0.000, 0.079, 0.023, 0.024, 0.023, 0.000, 0.0, [[iElbow, 0.45], [iLeg, 0.55]]],         // tapered forearm
    [0.021, 0.000, 0.085, 0.022, 0.025, 0.021, 0.000, 0.0, [[iLeg, 0.50], [iFoot, 0.50]]],          // wrist / carpus
    [0.013, 0.000, 0.094, 0.031, 0.041, 0.025, 0.000, 1.0, [[iFoot, 1.0]]],                         // articulated paw knuckles
    [0.000, 0.000, 0.096, 0.030, 0.039, 0.023, 0.000, 1.15, [[iFoot, 1.0]]],                        // grounded 3-toe paw sole (y=0)
  ];

  const segs = 12;
  const rings = legSpecs.map(
    ([y, xOff, zc, rx, rzFront, rzBack, inwardSlope, toeSculpt, weights]) => {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const sx = Math.sin(a);
        const ca = Math.cos(a);
        const rz = ca >= 0 ? rzFront : rzBack;
        // Clear 3-toe anatomical contours along the front of the grounded paw
        let toeBump = 0;
        let toeWiden = 0;
        if (toeSculpt > 0 && ca > 0.25) {
          if (i === 0) toeBump = 0.0072 * toeSculpt; // center toe
          else if (i === 1 || i === 11) toeBump = -0.0036 * toeSculpt; // inter-toe cleft
          else if (i === 2 || i === 10) {
            toeBump = 0.0054 * toeSculpt; // outer/inner toes
            toeWiden = 0.0028 * toeSculpt;
          }
        }
        // Slope the inner shoulder vertices up into the withers to eliminate horizontal shelf ledges
        const isInner = sx * side < 0 ? Math.abs(sx) : 0;
        const vy = y + isInner * inwardSlope;
        const vx = xBase + xOff + sx * (rx + toeWiden);
        const vz = zc + ca * rz + toeBump;
        ring.push(makeVert(vx, vy, vz, weights));
      }
      return ring;
    }
  );

  const topCap = makeVert(xBase - side * 0.018, 0.128, 0.086, [[iParent, 0.88], [iUp, 0.12]]);
  const botCap = makeVert(xBase, 0.000, 0.096, [[iFoot, 1.0]]);

  builder.addLoft(
    rings,
    (r, i, v0, v1, v2, v3) => {
      const ay = (v0.p[1] + v1.p[1] + v2.p[1] + v3.p[1]) * 0.25;
      const ax = Math.abs((v0.p[0] + v1.p[0] + v2.p[0] + v3.p[0]) * 0.25);
      // Smooth diagonal coat transition: russet upper shoulder & outer deltoid, dark elbow down
      if (r <= 1 || (r === 2 && ay > 0.070 && ax > 0.056)) return pal.coat;
      return pal.dark;
    },
    {
      capStart: { center: topCap, color: pal.coat },
      capEnd: { center: botCap, color: pal.dark },
      flip: true,
    }
  );
}

// Sculpted hind leg: muscled haunch smoothly blended into the croup (zero shelf ledge!),
// thigh angling forward to a real knee, gaskin angling sharply back to a crisp hock,
// and forward-sloping pastern to a grounded 3-toe articulated paw.
function buildHindLeg(builder, pal, { side, prefix }) {
  const iParent = builder.idx('Hips');
  const iUp = builder.idx(`${prefix}HindUpLeg`);
  const iKnee = builder.idx(`${prefix}HindLeg`);
  const iHock = builder.idx(`${prefix}HindHock`);
  const iFoot = builder.idx(`${prefix}HindFoot`);

  const xBase = side * 0.062;

  // [y, xOff, zCenter, rx, rzFront, rzBack, inwardSlope, toeSculpt, weights]
  const legSpecs = [
    [0.126, -side * 0.016, -0.086, 0.028, 0.040, 0.042, 0.009, 0.0, [[iParent, 0.82], [iUp, 0.18]]], // blended upper haunch into croup
    [0.102, -side * 0.004, -0.082, 0.038, 0.046, 0.046, 0.005, 0.0, [[iParent, 0.45], [iUp, 0.55]]], // muscled upper thigh
    [0.080, 0.000, -0.075, 0.036, 0.043, 0.038, 0.000, 0.0, [[iUp, 0.85], [iParent, 0.15]]],         // lower thigh
    [0.058, 0.000, -0.066, 0.029, 0.034, 0.028, 0.000, 0.0, [[iUp, 0.40], [iKnee, 0.60]]],           // forward-angled knee / stifle
    [0.042, 0.000, -0.080, 0.025, 0.024, 0.027, 0.000, 0.0, [[iKnee, 0.55], [iHock, 0.45]]],         // angled gaskin / tibia
    [0.029, 0.000, -0.094, 0.023, 0.022, 0.030, 0.000, 0.0, [[iKnee, 0.20], [iHock, 0.80]]],         // crisp rear-angled hock point!
    [0.019, 0.000, -0.085, 0.022, 0.024, 0.021, 0.000, 0.0, [[iHock, 0.50], [iFoot, 0.50]]],         // forward-sloping metatarsus
    [0.012, 0.000, -0.075, 0.031, 0.041, 0.024, 0.000, 1.0, [[iFoot, 1.0]]],                         // articulated hind paw knuckles
    [0.000, 0.000, -0.073, 0.030, 0.039, 0.022, 0.000, 1.15, [[iFoot, 1.0]]],                        // grounded 3-toe hind paw sole (y=0)
  ];

  const segs = 12;
  const rings = legSpecs.map(
    ([y, xOff, zc, rx, rzFront, rzBack, inwardSlope, toeSculpt, weights]) => {
      const ring = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const sx = Math.sin(a);
        const ca = Math.cos(a);
        const rz = ca >= 0 ? rzFront : rzBack;
        let toeBump = 0;
        let toeWiden = 0;
        if (toeSculpt > 0 && ca > 0.25) {
          if (i === 0) toeBump = 0.0072 * toeSculpt;
          else if (i === 1 || i === 11) toeBump = -0.0036 * toeSculpt;
          else if (i === 2 || i === 10) {
            toeBump = 0.0054 * toeSculpt;
            toeWiden = 0.0028 * toeSculpt;
          }
        }
        const isInner = sx * side < 0 ? Math.abs(sx) : 0;
        const vy = y + isInner * inwardSlope;
        const vx = xBase + xOff + sx * (rx + toeWiden);
        const vz = zc + ca * rz + toeBump;
        ring.push(makeVert(vx, vy, vz, weights));
      }
      return ring;
    }
  );

  const topCap = makeVert(xBase - side * 0.019, 0.130, -0.086, [[iParent, 0.88], [iUp, 0.12]]);
  const botCap = makeVert(xBase, 0.000, -0.073, [[iFoot, 1.0]]);

  builder.addLoft(
    rings,
    (r, i, v0, v1, v2, v3) => {
      const ay = (v0.p[1] + v1.p[1] + v2.p[1] + v3.p[1]) * 0.25;
      const ax = Math.abs((v0.p[0] + v1.p[0] + v2.p[0] + v3.p[0]) * 0.25);
      // Russet over blended upper haunch & outer thigh, dark over lower gaskin, hock, and paw
      if (r <= 1 || (r === 2 && ay > 0.070 && ax > 0.058)) return pal.coat;
      return pal.dark;
    },
    {
      capStart: { center: topCap, color: pal.coat },
      capEnd: { center: botCap, color: pal.dark },
      flip: true,
    }
  );
}

export function createAsset(opts = {}) {
  const pal = resolvePalette(opts);

  // Create skeleton bones with ZERO rest rotation
  const bones = [];
  const boneMap = new Map();
  const boneIndex = new Map();
  const worldPosMap = new Map();

  for (let i = 0; i < BONE_DEFS.length; i++) {
    const [name, parentName, worldPos] = BONE_DEFS[i];
    const bone = new THREE.Bone();
    bone.name = name;
    bone.rotation.set(0, 0, 0);
    if (parentName) {
      const parent = boneMap.get(parentName);
      const pPos = worldPosMap.get(parentName);
      bone.position.set(
        worldPos[0] - pPos[0],
        worldPos[1] - pPos[1],
        worldPos[2] - pPos[2]
      );
      parent.add(bone);
    } else {
      bone.position.set(worldPos[0], worldPos[1], worldPos[2]);
    }
    bones.push(bone);
    boneMap.set(name, bone);
    boneIndex.set(name, i);
    worldPosMap.set(name, worldPos);
  }

  const builder = new SkinnedMeshBuilder(boneIndex);

  buildTorsoAndNeck(builder, pal);
  buildHead(builder, pal);
  buildEars(builder, pal);
  buildTail(builder, pal);

  // Front legs (blended shoulder -> angled elbow -> forearm -> 3-toe articulated paw)
  for (const [side, prefix] of [
    [1, 'Left'],
    [-1, 'Right'],
  ]) {
    buildFrontLeg(builder, pal, { side, prefix });
  }

  // Hind legs (blended haunch -> forward knee -> angled hock -> 3-toe articulated paw)
  for (const [side, prefix] of [
    [1, 'Left'],
    [-1, 'Right'],
  ]) {
    buildHindLeg(builder, pal, { side, prefix });
  }

  const geometry = builder.build();

  // Verify exact grounding at y = 0 in rest pose
  geometry.computeBoundingBox();
  const minY = geometry.boundingBox.min.y;
  if (Math.abs(minY) > 1e-6) {
    geometry.translate(0, -minY, 0);
    bones[0].position.y -= minY;
    geometry.computeBoundingBox();
  }

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const skinnedMesh = new THREE.SkinnedMesh(geometry, material);
  skinnedMesh.name = 'RedPandaMesh';
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;

  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.add(bones[0]);

  const group = new THREE.Group();
  group.name = 'RedPanda';
  group.add(skinnedMesh);

  group.updateMatrixWorld(true);
  skinnedMesh.bind(skeleton);

  return group;
}

export default createAsset;
