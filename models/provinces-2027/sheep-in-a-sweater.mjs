import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  head: { axis: 'x', range: [0, 25] },
};

export const params = {
  hat: {
    type: 'choice',
    default: 'off',
    options: ['off', 'on'],
  },
  colorway: {
    type: 'choice',
    default: 'pumpkin',
    options: ['pumpkin', 'cranberry', 'moss', 'oatmeal'],
  },
  jumper: { type: 'color', default: '#d9652b' },
  stripes: { type: 'color', default: '#efe2c6' },
  ribs: { type: 'color', default: '#9e2f45' },
  fleece: { type: 'color', default: '#f2ead8' },
  face: { type: 'color', default: '#33312f' },
};

const COLORWAYS = {
  pumpkin: {
    jumper: '#d9652b',
    stripes: '#efe2c6',
    ribs: '#9e2f45',
    fleece: '#f2ead8',
    face: '#33312f',
  },
  cranberry: {
    jumper: '#9e2f45',
    stripes: '#d9b25f',
    ribs: '#6d7d3a',
    fleece: '#f2ead8',
    face: '#33312f',
  },
  moss: {
    jumper: '#6d7d3a',
    stripes: '#efe2c6',
    ribs: '#d9652b',
    fleece: '#f2ead8',
    face: '#211f1d',
  },
  oatmeal: {
    jumper: '#efe2c6',
    stripes: '#2a3f8f',
    ribs: '#2a3f8f',
    fleece: '#e8e4de',
    face: '#33312f',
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

/**
 * Builds a ribbed knit tube along Y with optional multi-ring plush barrel profile.
 * `rings` is an array of `{ y, r, depth }` from bottom to top.
 */
function makePlushRibbedTube(rings, ribs) {
  const segs = ribs * 2;
  const positions = [];

  const ringPoint = (i, y, baseR, depth) => {
    const angle = (i / segs) * Math.PI * 2;
    const r = i % 2 === 0 ? baseR + depth : baseR - depth * 0.45;
    return [Math.cos(angle) * r, y, Math.sin(angle) * r];
  };

  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const rb = rings[rIdx];
    const rt = rings[rIdx + 1];
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      const b0 = ringPoint(i, rb.y, rb.r, rb.depth);
      const b1 = ringPoint(next, rb.y, rb.r, rb.depth);
      const t0 = ringPoint(i, rt.y, rt.r, rt.depth);
      const t1 = ringPoint(next, rt.y, rt.r, rt.depth);

      positions.push(...b0, ...t0, ...b1);
      positions.push(...b1, ...t0, ...t1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a multi-ring faceted oval loft along Z (for plump rounded jumper bands and tapered snout).
 * `rings` is an array of `{ z, rx, ry, yOff }`. Optional rounded nose apex cap at the front,
 * flat closing cap at the back (`capBack`), and flat closing cap at the front (`capFront`).
 */
function makeOvalLoftZ(rings, radialSegs, frontApex = null, capBack = false, capFront = false) {
  const positions = [];
  const pt = (i, ring) => {
    const a = (i / radialSegs) * Math.PI * 2 + Math.PI / radialSegs;
    return [Math.cos(a) * ring.rx, Math.sin(a) * ring.ry + (ring.yOff || 0), ring.z];
  };

  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const r0 = rings[rIdx];
    const r1 = rings[rIdx + 1];
    for (let i = 0; i < radialSegs; i++) {
      const next = (i + 1) % radialSegs;
      const p00 = pt(i, r0);
      const p01 = pt(next, r0);
      const p10 = pt(i, r1);
      const p11 = pt(next, r1);

      positions.push(...p00, ...p01, ...p10);
      positions.push(...p01, ...p11, ...p10);
    }
  }

  if (capBack) {
    const first = rings[0];
    const center = [0, first.yOff || 0, first.z];
    for (let i = 0; i < radialSegs; i++) {
      const next = (i + 1) % radialSegs;
      const p0 = pt(i, first);
      const p1 = pt(next, first);
      positions.push(...center, ...p1, ...p0);
    }
  }

  if (capFront) {
    const last = rings[rings.length - 1];
    const center = [0, last.yOff || 0, last.z];
    for (let i = 0; i < radialSegs; i++) {
      const next = (i + 1) % radialSegs;
      const p0 = pt(i, last);
      const p1 = pt(next, last);
      positions.push(...center, ...p0, ...p1);
    }
  }

  if (frontApex) {
    const last = rings[rings.length - 1];
    for (let i = 0; i < radialSegs; i++) {
      const next = (i + 1) % radialSegs;
      const p0 = pt(i, last);
      const p1 = pt(next, last);
      positions.push(...frontApex, ...p0, ...p1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a gently curved, soft rounded paddle sheep ear (plump mid-paddle + blunt rounded tip).
 * 12 triangles per ear.
 */
function makeCurvedDroopyEar(side) {
  const positions = [];
  // Cross-section points around local ear spine (top, front, bottom, back)
  const r0 = [
    [side * 0.096, 0.056, 0.062],
    [side * 0.104, 0.042, 0.086],
    [side * 0.096, 0.028, 0.062],
    [side * 0.098, 0.042, 0.040],
  ];
  const r1 = [
    [side * 0.176, 0.028, 0.070],
    [side * 0.182, 0.010, 0.110],
    [side * 0.170, -0.008, 0.072],
    [side * 0.174, 0.010, 0.034],
  ];
  // Close blunt rounded paddle tip (not a thin spiky sliver)
  const tip = [side * 0.204, -0.016, 0.072];

  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    if (side > 0) {
      positions.push(...r0[i], ...r0[next], ...r1[i]);
      positions.push(...r0[next], ...r1[next], ...r1[i]);
      positions.push(...r1[i], ...r1[next], ...tip);
    } else {
      positions.push(...r0[i], ...r1[i], ...r0[next]);
      positions.push(...r0[next], ...r1[i], ...r1[next]);
      positions.push(...r1[i], ...tip, ...r1[next]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a tapered leg along Y grounded at y = 0 (open bottom at floor level to save tris).
 */
function makeLegGeo(rBot, rTop, height, sides = 4) {
  const positions = [];
  const pt = (i, y, r) => {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const b0 = pt(i, 0, rBot);
    const b1 = pt(next, 0, rBot);
    const t0 = pt(i, height, rTop);
    const t1 = pt(next, height, rTop);

    positions.push(...b0, ...t0, ...b1);
    positions.push(...b1, ...t0, ...t1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a softly rounded 2-tier beanie crown along Y (open top nestled into pompom).
 */
function makeBeanieDome(rBot, rMid, rTop, yMid, yTop, sides = 5) {
  const positions = [];
  const pt = (i, y, r) => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const rings = [
    [0, rBot],
    [yMid, rMid],
    [yTop, rTop],
  ];
  for (let k = 0; k < 2; k++) {
    const [y0, rad0] = rings[k];
    const [y1, rad1] = rings[k + 1];
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const b0 = pt(i, y0, rad0);
      const b1 = pt(next, y0, rad0);
      const t0 = pt(i, y1, rad1);
      const t1 = pt(next, y1, rad1);
      positions.push(...b0, ...t0, ...b1);
      positions.push(...b1, ...t0, ...t1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

export function createAsset(opts = {}) {
  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];
  const colors = {
    jumper: opts.jumper || preset.jumper,
    stripes: opts.stripes || preset.stripes,
    ribs: opts.ribs || preset.ribs,
    fleece: opts.fleece || preset.fleece,
    face: opts.face || preset.face,
  };
  const showHat = (opts.hat || params.hat.default) === 'on';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'sheep-in-a-jumper';

  const bodyParts = [];

  // --- 1. Plump, Round Striped Knitted Jumper Torso (10-sided smooth barrel, solidly capped BOTH ends) ---
  const torsoY = 0.465;
  const baseRx = 0.330;
  const baseRy = 0.300;

  const bandSpecs = [
    {
      cKey: 'jumper',
      capBack: true,
      rings: [
        { z: -0.34, s: 0.72 },
        { z: -0.22, s: 0.91 },
      ],
    },
    {
      cKey: 'stripes',
      rings: [
        { z: -0.22, s: 0.91 },
        { z: -0.095, s: 1.02 },
      ],
    },
    {
      cKey: 'jumper',
      rings: [
        { z: -0.095, s: 1.02 },
        { z: 0.005, s: 1.06 },
        { z: 0.105, s: 1.01 },
      ],
    },
    {
      cKey: 'stripes',
      rings: [
        { z: 0.105, s: 1.01 },
        { z: 0.22, s: 0.90 },
      ],
    },
    {
      cKey: 'jumper',
      capFront: true,
      rings: [
        { z: 0.22, s: 0.90 },
        { z: 0.32, s: 0.74 },
      ],
    },
  ];

  for (const band of bandSpecs) {
    const loftRings = band.rings.map((r) => ({
      z: r.z,
      rx: baseRx * r.s,
      ry: baseRy * r.s,
    }));
    const seg = makeOvalLoftZ(loftRings, 10, null, !!band.capBack, !!band.capFront);
    seg.translate(0, torsoY, 0);
    bodyParts.push(paintGeometry(seg, colors[band.cKey]));
  }

  // --- 2. Plush Turned-Up Roll-Neck Collar (hugs front jumper neckline snugly, zero gap) ---
  const neckGeo = makePlushRibbedTube(
    [
      { y: -0.072, r: 0.212, depth: 0.006 },
      { y: 0.002, r: 0.238, depth: 0.008 },
      { y: 0.068, r: 0.172, depth: 0.005 },
    ],
    6
  );
  neckGeo.rotateX(Math.PI * 0.23);
  neckGeo.translate(0, 0.520, 0.324);
  bodyParts.push(paintGeometry(neckGeo, colors.ribs));

  // --- 3. Four Cute Short Chunky Legs (grounded at y = 0) & Four Ribbed Leg Cuffs ---
  const legCoords = [
    [-0.155, 0.195],
    [0.155, 0.195],
    [-0.155, -0.195],
    [0.155, -0.195],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = makeLegGeo(0.036, 0.046, 0.275, 5);
    leg.translate(lx, 0, lz);
    bodyParts.push(paintGeometry(leg, colors.face));

    // Soft chunky ribbed knit cuff tucked snugly onto lower jumper hem
    const cuff = makePlushRibbedTube(
      [
        { y: -0.042, r: 0.056, depth: 0.005 },
        { y: 0.044, r: 0.066, depth: 0.005 },
      ],
      4
    );
    cuff.translate(lx, 0.228, lz);
    bodyParts.push(paintGeometry(cuff, colors.ribs));
  }

  // --- 4. Generous Cloud-Like Faceted Fleece Puffs (plump, fluffy & 100% gap-free) ---
  // Big fluffy rear rump cloud seated deeply over the closed rear jumper hem
  const rumpPuff = new THREE.IcosahedronGeometry(0.268, 0);
  rumpPuff.scale(1.04, 0.96, 0.90);
  rumpPuff.rotateY(0.32);
  rumpPuff.translate(0, 0.470, -0.365);
  bodyParts.push(paintGeometry(rumpPuff, colors.fleece));

  // Fluffy bobtail puff
  const tailPuff = new THREE.IcosahedronGeometry(0.138, 0);
  tailPuff.scale(1.00, 1.02, 1.12);
  tailPuff.rotateX(0.22);
  tailPuff.translate(0, 0.465, -0.565);
  bodyParts.push(paintGeometry(tailPuff, colors.fleece));

  // Lush plump underbelly wool cloud tucked softly below the mid-belly hem
  const bellyPuff = new THREE.IcosahedronGeometry(0.222, 0);
  bellyPuff.scale(0.86, 0.56, 1.18);
  bellyPuff.rotateY(0.15);
  bellyPuff.translate(0, 0.216, -0.01);
  bodyParts.push(paintGeometry(bellyPuff, colors.fleece));

  // Plump rounded fleece chest core bridging deeply from inside the front jumper right into the collar
  const chestPuff = new THREE.IcosahedronGeometry(0.228, 0);
  chestPuff.scale(1.05, 0.96, 0.92);
  chestPuff.rotateY(0.35);
  chestPuff.translate(0, 0.478, 0.312);
  bodyParts.push(paintGeometry(chestPuff, colors.fleece));

  // Cozy fleece neck ruff filling the upper roll-neck collar and cradling the head pivot
  const neckPuff = new THREE.IcosahedronGeometry(0.162, 0);
  neckPuff.scale(1.04, 0.94, 0.92);
  neckPuff.rotateY(0.22);
  neckPuff.translate(0, 0.568, 0.382);
  bodyParts.push(paintGeometry(neckPuff, colors.fleece));

  const bodyMesh = new THREE.Mesh(mergeGeometries(bodyParts, false), material);
  bodyMesh.name = 'body';
  root.add(bodyMesh);

  // --- 5. Adorable Expressive Head Group (rig.head: hinge on +x, range [0, 25]) ---
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  headGroup.position.set(0, 0.585, 0.402);

  const headParts = [];

  // Softly tapered dark sheep face with gentle rounded snout dome
  const faceGeo = makeOvalLoftZ(
    [
      { z: -0.02, rx: 0.114, ry: 0.110, yOff: 0.004 },
      { z: 0.112, rx: 0.088, ry: 0.084, yOff: -0.004 },
      { z: 0.218, rx: 0.060, ry: 0.055, yOff: -0.012 },
    ],
    6,
    [0, -0.016, 0.248]
  );
  faceGeo.rotateX(0.22);
  faceGeo.translate(0, -0.008, 0.018);
  headParts.push(paintGeometry(faceGeo, colors.face));

  // Fluffy wool ruff framing the back/sides of the head (seamless joint at 0° and 25°)
  const cheekPuff = new THREE.IcosahedronGeometry(0.136, 0);
  cheekPuff.scale(1.14, 0.95, 0.88);
  cheekPuff.rotateY(0.42);
  cheekPuff.translate(0, 0.022, -0.018);
  headParts.push(paintGeometry(cheekPuff, colors.fleece));

  // Main fluffy crown cloud puff on top of the head
  const crownPuff = new THREE.IcosahedronGeometry(0.158, 0);
  crownPuff.scale(1.16, 0.92, 1.08);
  crownPuff.rotateY(0.25);
  crownPuff.translate(0, 0.118, 0.042);
  headParts.push(paintGeometry(crownPuff, colors.fleece));

  // Adorable fluffy forehead wool forelock framing the brow
  const browPuff = new THREE.IcosahedronGeometry(0.088, 0);
  browPuff.scale(1.24, 0.80, 0.92);
  browPuff.rotateY(0.5);
  browPuff.translate(0, 0.086, 0.134);
  headParts.push(paintGeometry(browPuff, colors.fleece));

  // Two sweet curved droopy ears
  for (const side of [-1, 1]) {
    headParts.push(paintGeometry(makeCurvedDroopyEar(side), colors.face));
  }

  // Two crisp dark eyes tucked on the cheeks with warm cream catchlights
  for (const side of [-1, 1]) {
    const eye = new THREE.OctahedronGeometry(0.021, 0);
    eye.scale(0.62, 1.05, 0.92);
    eye.translate(side * 0.084, 0.006, 0.136);
    headParts.push(paintGeometry(eye, '#161413'));

    const catchlight = new THREE.TetrahedronGeometry(0.009, 0);
    catchlight.translate(side * 0.091, 0.014, 0.148);
    headParts.push(paintGeometry(catchlight, '#f9f5ec'));
  }

  // Optional cozy rounded ribbed bobble hat with faceted wool pompom
  if (showHat) {
    // Soft chunky ribbed hat brim hugging cleanly around the upper crown fleece
    const hatBrim = makePlushRibbedTube(
      [
        { y: -0.028, r: 0.136, depth: 0.006 },
        { y: 0.028, r: 0.126, depth: 0.005 },
      ],
      5
    );
    hatBrim.rotateX(-0.14);
    hatBrim.translate(0, 0.212, 0.036);
    headParts.push(paintGeometry(hatBrim, colors.ribs));

    // Cozy rounded 2-tier knitted beanie dome tucked cleanly into brim and pompom
    const hatCrown = makeBeanieDome(0.126, 0.102, 0.046, 0.072, 0.128, 5);
    hatCrown.rotateX(-0.14);
    hatCrown.translate(0, 0.232, 0.033);
    headParts.push(paintGeometry(hatCrown, colors.jumper));

    // Plump faceted wool pompom
    const pompom = new THREE.IcosahedronGeometry(0.060, 0);
    pompom.translate(0, 0.370, 0.012);
    headParts.push(paintGeometry(pompom, colors.stripes));
  }

  const headMesh = new THREE.Mesh(mergeGeometries(headParts, false), material);
  headMesh.name = 'head-mesh';
  headGroup.add(headMesh);
  root.add(headGroup);

  // Recenter on X and Z (keep Y grounded exactly at 0)
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  bodyMesh.position.x -= cx;
  bodyMesh.position.z -= cz;
  headGroup.position.x -= cx;
  headGroup.position.z -= cz;

  return root;
}

export default createAsset;
