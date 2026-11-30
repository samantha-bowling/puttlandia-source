import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  sails: { axis: 'z', range: [0, 360], type: 'spin' },
};

const PAINTED_COLORS = {
  duck: { a: '#e8a825', b: '#b63735' },
  flamingo: { a: '#e98aa6', b: '#33312f' },
  star: { a: '#e8a825', b: '#b63735' },
  rocket: { a: '#f9f5ec', b: '#b63735' },
  windmill: { a: '#f9f5ec', b: '#7c6a4e' },
  cow: { a: '#f9f5ec', b: '#33312f' },
  cupcake: { a: '#e98aa6', b: '#b63735' },
};

const COLORWAYS = {
  classic: { a: '#e1af0f', b: '#f9f5ec', base: '#c9ced8' },
  chrome: { a: '#c9ced8', b: '#33312f', base: '#c9ced8' },
  painted: { a: '#e8a825', b: '#b63735', base: '#c9ced8' },
};

export const params = {
  kind: {
    type: 'choice',
    default: 'duck',
    options: Object.keys(PAINTED_COLORS),
  },
  colorway: {
    type: 'choice',
    default: 'classic',
    options: Object.keys(COLORWAYS),
  },
  a: { type: 'color', default: COLORWAYS.classic.a },
  b: { type: 'color', default: COLORWAYS.classic.b },
  base: { type: 'color', default: COLORWAYS.classic.base },
};

function shadeHex(hexColor, factor) {
  const c = new THREE.Color(hexColor);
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

function pushPart(parts, geo, colorHex) {
  parts.push(paintGeometry(geo, colorHex));
  geo.dispose();
}

/**
 * Vertical N-sided frustum/cone with optional caps. Supports rBot=0 or rTop=0 apexes.
 */
function makeFrustum(rBot, rTop, yBot, yTop, segs = 8, capBot = false, capTop = false) {
  const positions = [];
  const step = (Math.PI * 2) / segs;

  const ringPoint = (r, y, i) => {
    const a = i * step + step * 0.5;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    if (rTop <= 0) {
      const b0 = ringPoint(rBot, yBot, i);
      const b1 = ringPoint(rBot, yBot, j);
      positions.push(...b0, 0, yTop, 0, ...b1);
    } else if (rBot <= 0) {
      const t0 = ringPoint(rTop, yTop, i);
      const t1 = ringPoint(rTop, yTop, j);
      positions.push(0, yBot, 0, ...t0, ...t1);
    } else {
      const b0 = ringPoint(rBot, yBot, i);
      const b1 = ringPoint(rBot, yBot, j);
      const t0 = ringPoint(rTop, yTop, i);
      const t1 = ringPoint(rTop, yTop, j);
      positions.push(...b0, ...t1, ...b1);
      positions.push(...b0, ...t0, ...t1);
    }
  }

  if (capBot && rBot > 0) {
    const p0 = ringPoint(rBot, yBot, 0);
    for (let i = 1; i < segs - 1; i++) {
      const p1 = ringPoint(rBot, yBot, i);
      const p2 = ringPoint(rBot, yBot, i + 1);
      positions.push(...p0, ...p1, ...p2);
    }
  }

  if (capTop && rTop > 0) {
    const p0 = ringPoint(rTop, yTop, 0);
    for (let i = 1; i < segs - 1; i++) {
      const p1 = ringPoint(rTop, yTop, i);
      const p2 = ringPoint(rTop, yTop, i + 1);
      positions.push(...p0, ...p2, ...p1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Multi-ring vertical sculptural loft along +Y.
 * Each ring: { y, rx, rz?, cx?, cz?, rotY? }. Supports apex rings (rx=0, rz=0).
 */
function makeLoftY(rings, segs = 8, capBot = false, capTop = false) {
  const positions = [];
  const step = (Math.PI * 2) / segs;

  const evalRing = (ring) => {
    const rx = ring.rx;
    const rz = ring.rz ?? rx;
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;
    const rot = ring.rotY ?? 0;
    if (rx <= 0 && rz <= 0) {
      return { apex: [cx, ring.y, cz], pts: null };
    }
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = i * step + step * 0.5 + rot;
      pts.push([cx + Math.cos(a) * rx, ring.y, cz + Math.sin(a) * rz]);
    }
    return { apex: null, pts };
  };

  const evals = rings.map(evalRing);

  for (let k = 0; k < evals.length - 1; k++) {
    const r0 = evals[k];
    const r1 = evals[k + 1];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      if (r1.apex && r0.pts) {
        positions.push(...r0.pts[i], ...r1.apex, ...r0.pts[j]);
      } else if (r0.apex && r1.pts) {
        positions.push(...r0.apex, ...r1.pts[i], ...r1.pts[j]);
      } else if (r0.pts && r1.pts) {
        positions.push(...r0.pts[i], ...r1.pts[j], ...r0.pts[j]);
        positions.push(...r0.pts[i], ...r1.pts[i], ...r1.pts[j]);
      }
    }
  }

  if (capBot && evals[0].pts) {
    const pts = evals[0].pts;
    for (let i = 1; i < segs - 1; i++) {
      positions.push(...pts[0], ...pts[i], ...pts[i + 1]);
    }
  }

  if (capTop && evals[evals.length - 1].pts) {
    const pts = evals[evals.length - 1].pts;
    for (let i = 1; i < segs - 1; i++) {
      positions.push(...pts[0], ...pts[i + 1], ...pts[i]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Multi-ring horizontal sculptural loft along +Z (back to front).
 * Each ring: { z, rx, ry?, cx?, cy? }. Supports apex rings (rx=0, ry=0).
 */
function makeLoftZ(rings, segs = 8, capBack = false, capFront = false) {
  const positions = [];
  const step = (Math.PI * 2) / segs;

  const evalRing = (ring) => {
    const rx = ring.rx;
    const ry = ring.ry ?? rx;
    const cx = ring.cx ?? 0;
    const cy = ring.cy ?? 0;
    if (rx <= 0 && ry <= 0) {
      return { apex: [cx, cy, ring.z], pts: null };
    }
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = i * step + step * 0.5;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, ring.z]);
    }
    return { apex: null, pts };
  };

  const evals = rings.map(evalRing);

  for (let k = 0; k < evals.length - 1; k++) {
    const r0 = evals[k];
    const r1 = evals[k + 1];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      if (r1.apex && r0.pts) {
        positions.push(...r0.pts[i], ...r0.pts[j], ...r1.apex);
      } else if (r0.apex && r1.pts) {
        positions.push(...r0.apex, ...r1.pts[j], ...r1.pts[i]);
      } else if (r0.pts && r1.pts) {
        positions.push(...r0.pts[i], ...r0.pts[j], ...r1.pts[j]);
        positions.push(...r0.pts[i], ...r1.pts[j], ...r1.pts[i]);
      }
    }
  }

  if (capBack && evals[0].pts) {
    const pts = evals[0].pts;
    for (let i = 1; i < segs - 1; i++) {
      positions.push(...pts[0], ...pts[i + 1], ...pts[i]);
    }
  }

  if (capFront && evals[evals.length - 1].pts) {
    const pts = evals[evals.length - 1].pts;
    for (let i = 1; i < segs - 1; i++) {
      positions.push(...pts[0], ...pts[i], ...pts[i + 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Fluted frustum alternating outer/inner radii (ideal for cupcake paper liners).
 */
function makeFlutedFrustum(rBotO, rBotI, rTopO, rTopI, yBot, yTop, flutes = 10, capBot = false, capTop = false) {
  const segs = flutes * 2;
  const positions = [];
  const step = (Math.PI * 2) / segs;

  const ringPoint = (rO, rI, y, i) => {
    const a = i * step;
    const r = i % 2 === 0 ? rO : rI;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };

  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const b0 = ringPoint(rBotO, rBotI, yBot, i);
    const b1 = ringPoint(rBotO, rBotI, yBot, j);
    const t0 = ringPoint(rTopO, rTopI, yTop, i);
    const t1 = ringPoint(rTopO, rTopI, yTop, j);
    positions.push(...b0, ...t1, ...b1);
    positions.push(...b0, ...t0, ...t1);
  }

  if (capBot) {
    const center = [0, yBot, 0];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const p0 = ringPoint(rBotO, rBotI, yBot, i);
      const p1 = ringPoint(rBotO, rBotI, yBot, j);
      positions.push(...center, ...p0, ...p1);
    }
  }

  if (capTop) {
    const center = [0, yTop, 0];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const p0 = ringPoint(rTopO, rTopI, yTop, i);
      const p1 = ringPoint(rTopO, rTopI, yTop, j);
      positions.push(...center, ...p1, ...p0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Sweeps a low-poly N-sided tube along any 3D polyline with parallel-transport framing.
 */
function makeTube3D(points, radii, segs = 6, capStart = false, capEnd = false) {
  const positions = [];
  const step = (Math.PI * 2) / segs;
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const tangents = [];

  for (let k = 0; k < vecs.length; k++) {
    const prev = vecs[Math.max(0, k - 1)];
    const next = vecs[Math.min(vecs.length - 1, k + 1)];
    tangents.push(new THREE.Vector3().subVectors(next, prev).normalize());
  }

  // Initial normal perpendicular to first tangent
  const ref = Math.abs(tangents[0].x) < 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  let normal = new THREE.Vector3().crossVectors(tangents[0], ref).normalize();
  let binormal = new THREE.Vector3().crossVectors(tangents[0], normal).normalize();

  const rings = [];
  for (let k = 0; k < vecs.length; k++) {
    if (k > 0) {
      const q = new THREE.Quaternion().setFromUnitVectors(tangents[k - 1], tangents[k]);
      normal = normal.clone().applyQuaternion(q).normalize();
      binormal = new THREE.Vector3().crossVectors(tangents[k], normal).normalize();
    }
    const r = radii[k];
    const c = vecs[k];
    if (r <= 0) {
      rings.push({ apex: [c.x, c.y, c.z], pts: null });
    } else {
      const pts = [];
      for (let i = 0; i < segs; i++) {
        const a = i * step + step * 0.5;
        const ca = Math.cos(a) * r;
        const sa = Math.sin(a) * r;
        pts.push([
          c.x + normal.x * ca + binormal.x * sa,
          c.y + normal.y * ca + binormal.y * sa,
          c.z + normal.z * ca + binormal.z * sa,
        ]);
      }
      rings.push({ apex: null, pts });
    }
  }

  for (let k = 0; k < rings.length - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      if (r1.apex && r0.pts) {
        positions.push(...r0.pts[i], ...r0.pts[j], ...r1.apex);
      } else if (r0.apex && r1.pts) {
        positions.push(...r0.apex, ...r1.pts[j], ...r1.pts[i]);
      } else if (r0.pts && r1.pts) {
        positions.push(...r0.pts[i], ...r0.pts[j], ...r1.pts[j]);
        positions.push(...r0.pts[i], ...r1.pts[j], ...r1.pts[i]);
      }
    }
  }

  if (capStart && rings[0].pts) {
    const r0 = rings[0].pts;
    for (let i = 1; i < segs - 1; i++) {
      positions.push(...r0[0], ...r0[i + 1], ...r0[i]);
    }
  }

  if (capEnd && rings[rings.length - 1].pts) {
    const rN = rings[rings.length - 1].pts;
    for (let i = 1; i < segs - 1; i++) {
      positions.push(...rN[0], ...rN[i], ...rN[i + 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Clean 1-segment bevelled extrusion centered on Z.
 */
function makeExtruded(pts2D, depth, bevel = 0.0018) {
  const shape = new THREE.Shape();
  shape.moveTo(pts2D[0][0], pts2D[0][1]);
  for (let i = 1; i < pts2D.length; i++) {
    shape.lineTo(pts2D[i][0], pts2D[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Chunky bevelled 3D 5-point star with crisp raised center ridge, facing +z/-z.
 */
function makeStar3D(outerR, innerR, zRim, zApex, includeRim = true) {
  const positions = [];
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const angle = Math.PI / 2 + (k * Math.PI * 2) / 10;
    const r = k % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }

  const frontApex = [0, 0, zApex];
  const backApex = [0, 0, -zApex];

  for (let k = 0; k < 10; k++) {
    const n = (k + 1) % 10;
    const f0 = [pts[k][0], pts[k][1], zRim];
    const f1 = [pts[n][0], pts[n][1], zRim];
    const b0 = [pts[k][0], pts[k][1], -zRim];
    const b1 = [pts[n][0], pts[n][1], -zRim];

    positions.push(...frontApex, ...f0, ...f1);
    positions.push(...backApex, ...b1, ...b0);
    if (includeRim) {
      positions.push(...f0, ...b0, ...b1);
      positions.push(...f0, ...b1, ...f1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Refined art-deco chrome base shared by all 7 kinds:
 * 8-sided aligned stepped plinth (0.060 m across x 0.025 m tall),
 * recessed bezel groove, bevelled collar, and sleek tapered mounting stem.
 * Underside flat at y = 0. (108 tris)
 */
function buildBase(parts, baseColor, stemTop = 0.0385) {
  const grooveColor = shadeHex(baseColor, 0.68);
  const brightChrome = shadeHex(baseColor, 1.05);

  // Lower stepped plinth rim (0.060 m across, flat at y = 0)
  pushPart(parts, makeFrustum(0.030, 0.0292, 0.000, 0.0085, 8, true, false), baseColor);
  // Crisp 45-deg plinth chamfer shoulder
  pushPart(parts, makeFrustum(0.0292, 0.0245, 0.0085, 0.0130, 8), brightChrome);
  // Upper plinth deck
  pushPart(parts, makeFrustum(0.0245, 0.0230, 0.0130, 0.0195, 8), baseColor);
  // Recessed dark bezel groove
  pushPart(parts, makeFrustum(0.0185, 0.0185, 0.0195, 0.0225, 8), grooveColor);
  // Bevelled collar crowning the plinth (y = 0.0225 .. 0.0275)
  pushPart(parts, makeFrustum(0.0210, 0.0155, 0.0225, 0.0275, 8, false, true), brightChrome);
  // Sleek tapered mounting stem (y = 0.0275 .. stemTop)
  if (stemTop > 0.028) {
    pushPart(parts, makeFrustum(0.0118, 0.0096, 0.0275, stemTop, 8), baseColor);
  }
}

const STEM_TOP_BY_KIND = {
  duck: 0.032,
  flamingo: 0.0315,
  star: 0.051,
  rocket: 0.0315,
  windmill: 0.0385,
  cow: 0.0315,
  cupcake: 0.0315,
};

const BUILDERS = {
  // 1. Art-deco plump duck, cozy compact neck & proud chest forward (+z)
  duck(parts, a, b) {
    const wingShade = shadeHex(a, 0.92);
    const eyeColor = shadeHex(b, 0.72);

    // Sculpted continuous body seated snugly onto the collar/stem
    const body = makeLoftZ(
      [
        { z: -0.050, rx: 0, ry: 0, cy: 0.079 },
        { z: -0.035, rx: 0.015, ry: 0.013, cy: 0.062 },
        { z: -0.014, rx: 0.028, ry: 0.024, cy: 0.053 },
        { z: 0.010, rx: 0.029, ry: 0.025, cy: 0.054 },
        { z: 0.030, rx: 0.022, ry: 0.022, cy: 0.059 },
        { z: 0.041, rx: 0, ry: 0, cy: 0.062 },
      ],
      8
    );
    pushPart(parts, body, a);

    // Swept art-deco sculpted wings hugging both flanks
    for (const side of [-1, 1]) {
      const wing = makeLoftZ(
        [
          { z: -0.043, rx: 0, ry: 0, cy: 0.071 },
          { z: -0.021, rx: 0.0068, ry: 0.0145, cy: 0.061 },
          { z: 0.004, rx: 0.0082, ry: 0.0160, cy: 0.059 },
          { z: 0.022, rx: 0, ry: 0, cy: 0.060 },
        ],
        6
      );
      wing.rotateY(side * -0.08);
      wing.translate(side * 0.026, 0, 0);
      pushPart(parts, wing, wingShade);
    }

    // Short cozy neck flowing seamlessly into plump rounded head
    const neckHead = makeLoftY(
      [
        { y: 0.062, rx: 0.0185, rz: 0.0195, cz: 0.016 },
        { y: 0.077, rx: 0.0148, rz: 0.0155, cz: 0.019 },
        { y: 0.088, rx: 0.0178, rz: 0.0190, cz: 0.020 },
        { y: 0.100, rx: 0.0220, rz: 0.0235, cz: 0.020 },
        { y: 0.113, rx: 0.0195, rz: 0.0205, cz: 0.019 },
        { y: 0.122, rx: 0.0105, rz: 0.0115, cz: 0.017 },
        { y: 0.126, rx: 0, rz: 0, cz: 0.016 },
      ],
      8
    );
    pushPart(parts, neckHead, a);

    // Swept-back art-deco head crest
    const crest = makeExtruded(
      [
        [-0.002, 0.000],
        [0.014, 0.002],
        [0.008, 0.008],
        [-0.006, 0.005],
      ],
      0.0042,
      0.0012
    );
    crest.rotateY(-Math.PI / 2);
    crest.translate(0, 0.120, 0.017);
    pushPart(parts, crest, a);

    // Contoured two-piece friendly duck bill (+z)
    const upperBill = makeLoftZ(
      [
        { z: 0.036, rx: 0.0128, ry: 0.0055, cy: 0.104 },
        { z: 0.049, rx: 0.0138, ry: 0.0046, cy: 0.102 },
        { z: 0.059, rx: 0.0095, ry: 0.0030, cy: 0.101 },
        { z: 0.063, rx: 0, ry: 0, cy: 0.101 },
      ],
      6
    );
    pushPart(parts, upperBill, b);

    const lowerBill = makeLoftZ(
      [
        { z: 0.035, rx: 0.0102, ry: 0.0035, cy: 0.097 },
        { z: 0.051, rx: 0.0092, ry: 0.0028, cy: 0.096 },
        { z: 0.057, rx: 0, ry: 0, cy: 0.097 },
      ],
      6
    );
    pushPart(parts, lowerBill, shadeHex(b, 0.90));

    // Crisp faceted eyes inset neatly into the head
    for (const side of [-1, 1]) {
      const eye = makeLoftY(
        [
          { y: -0.0036, rx: 0, rz: 0 },
          { y: 0, rx: 0.0038, rz: 0.0038 },
          { y: 0.0036, rx: 0, rz: 0 },
        ],
        6
      );
      eye.translate(side * 0.0172, 0.108, 0.0315);
      pushPart(parts, eye, eyeColor);
    }
  },

  // 2. Graceful art-deco flamingo on one leg, S-neck, crest & folded wings
  flamingo(parts, a, b) {
    const wingShade = shadeHex(a, 0.91);
    const beakTipColor = shadeHex(b, 0.72);

    // Webbed foot pad resting cleanly on the short mounting stem
    pushPart(parts, makeFrustum(0.010, 0.0055, 0.030, 0.035, 6, true, false), b);

    // Standing leg with neat knee joint bead
    const standLeg = makeFrustum(0.0038, 0.0035, 0.034, 0.070, 6);
    standLeg.translate(-0.002, 0, 0.001);
    pushPart(parts, standLeg, b);

    const knee = makeLoftY(
      [
        { y: 0.048, rx: 0.0036, rz: 0.0036 },
        { y: 0.052, rx: 0.0056, rz: 0.0056 },
        { y: 0.056, rx: 0.0036, rz: 0.0036 },
      ],
      6
    );
    knee.translate(-0.002, 0, 0.001);
    pushPart(parts, knee, b);

    // Gracefully tucked second leg folded beneath the belly
    const tuckedLeg = makeTube3D(
      [
        [0.006, 0.070, -0.001],
        [0.006, 0.055, -0.014],
        [0.005, 0.059, 0.004],
      ],
      [0.0042, 0.0038, 0.0028],
      6,
      false,
      true
    );
    pushPart(parts, tuckedLeg, b);

    // Sleek sculpted teardrop body + drooping tail feathers
    const body = makeLoftZ(
      [
        { z: -0.052, rx: 0, ry: 0, cy: 0.062 },
        { z: -0.036, rx: 0.010, ry: 0.010, cy: 0.072 },
        { z: -0.018, rx: 0.020, ry: 0.018, cy: 0.080 },
        { z: 0.004, rx: 0.021, ry: 0.019, cy: 0.081 },
        { z: 0.022, rx: 0.015, ry: 0.015, cy: 0.085 },
        { z: 0.030, rx: 0, ry: 0, cy: 0.088 },
      ],
      8
    );
    pushPart(parts, body, a);

    // Sculpted folded teardrop wings hugging the flanks
    for (const side of [-1, 1]) {
      const wing = makeLoftZ(
        [
          { z: -0.040, rx: 0, ry: 0, cy: 0.072 },
          { z: -0.018, rx: 0.0055, ry: 0.0125, cy: 0.082 },
          { z: 0.006, rx: 0.0060, ry: 0.0120, cy: 0.083 },
          { z: 0.018, rx: 0, ry: 0, cy: 0.084 },
        ],
        6
      );
      wing.translate(side * 0.018, 0, 0);
      pushPart(parts, wing, wingShade);
    }

    // Graceful S-curved neck sweeping forward, back, then arching forward to head
    const neckPts = [
      [0, 0.085, 0.017],
      [0, 0.096, 0.027],
      [0, 0.109, 0.025],
      [0, 0.122, 0.015],
      [0, 0.132, 0.018],
      [0, 0.136, 0.027],
      [0, 0.132, 0.033],
    ];
    const neckRadii = [0.0085, 0.0066, 0.0058, 0.0056, 0.0058, 0.0064, 0.0072];
    pushPart(parts, makeTube3D(neckPts, neckRadii, 6, false, false), a);

    // Sculpted sleek head + tiny crown crest
    const head = makeLoftZ(
      [
        { z: 0.022, rx: 0, ry: 0, cy: 0.136 },
        { z: 0.028, rx: 0.0095, ry: 0.0105, cy: 0.133 },
        { z: 0.039, rx: 0.0090, ry: 0.0095, cy: 0.131 },
        { z: 0.045, rx: 0, ry: 0, cy: 0.130 },
      ],
      6
    );
    pushPart(parts, head, a);

    // Classic hooked downward flamingo beak
    const beakPts = [
      [0, 0.130, 0.040],
      [0, 0.127, 0.049],
      [0, 0.120, 0.052],
      [0, 0.113, 0.048],
    ];
    pushPart(parts, makeTube3D(beakPts, [0.0058, 0.0050, 0.0036, 0], 6, false, false), beakTipColor);

    // Tiny faceted eyes
    for (const side of [-1, 1]) {
      const eye = makeLoftY(
        [
          { y: -0.0025, rx: 0, rz: 0 },
          { y: 0, rx: 0.0027, rz: 0.0027 },
          { y: 0.0025, rx: 0, rz: 0 },
        ],
        6
      );
      eye.translate(side * 0.0076, 0.133, 0.0355);
      pushPart(parts, eye, b);
    }
  },

  // 3. Crisp art-deco bevelled 5-point star mounted cleanly and directly on the simple stem
  star(parts, a, b) {
    // Main chunky bevelled 5-point star seated directly on the standard mounting stem
    const tilt = 0.12;
    const starY = 0.071;
    const mainStar = makeStar3D(0.051, 0.022, 0.0065, 0.0200, true);
    mainStar.rotateX(tilt);
    mainStar.translate(0, starY, 0);
    pushPart(parts, mainStar, a);

    // Crisp raised center ridge inner star medallion (front & back, sitting cleanly proud)
    const innerStar = makeStar3D(0.032, 0.0138, 0.0122, 0.0238, false);
    innerStar.rotateX(tilt);
    innerStar.translate(0, starY, 0);
    pushPart(parts, innerStar, b);

    // Central art-deco rivet boss on both faces
    for (const zSide of [-1, 1]) {
      const boss = makeFrustum(0.0058, 0.0036, 0, 0.0034, 6, false, true);
      boss.rotateX((zSide * Math.PI) / 2);
      boss.translate(0, 0, zSide * 0.0224);
      boss.rotateX(tilt);
      boss.translate(0, starY, 0);
      pushPart(parts, boss, a);
    }
  },

  // 4. Sleek retro art-deco rocket pointing up and forward (+z) on a short punchy stand
  rocket(parts, a, b) {
    const darkAccent = shadeHex(b, 0.58);
    const flameColor = shadeHex(b, 1.12);

    // Short, stout pylon strut mounting rocket belly cleanly onto the short stem
    const strut = makeExtruded(
      [
        [-0.007, 0.030],
        [0.007, 0.030],
        [0.0085, 0.050],
        [-0.0045, 0.052],
      ],
      0.0072,
      0.0014
    );
    strut.rotateY(Math.PI / 2);
    pushPart(parts, strut, b);

    // Build rocket in local +Y axis, then tilt up & forward (+z)
    const tilt = 0.54;
    const ox = 0;
    const oy = 0.045;
    const oz = -0.020;
    const place = (geo) => {
      geo.rotateX(tilt);
      geo.translate(ox, oy, oz);
      return geo;
    };

    // Sculpted exhaust plume emerging from bell
    const flame = makeLoftY(
      [
        { y: -0.021, rx: 0, rz: 0 },
        { y: -0.010, rx: 0.0085, rz: 0.0085 },
        { y: 0.001, rx: 0.0105, rz: 0.0105 },
      ],
      6
    );
    pushPart(parts, place(flame), flameColor);

    // Flared exhaust bell nozzle
    const nozzle = makeLoftY(
      [
        { y: -0.002, rx: 0.0135, rz: 0.0135 },
        { y: 0.006, rx: 0.0110, rz: 0.0110 },
        { y: 0.013, rx: 0.0145, rz: 0.0145 },
      ],
      8,
      true,
      false
    );
    pushPart(parts, place(nozzle), darkAccent);

    // Sleek punchy ogive fuselage hull
    const hull = makeLoftY(
      [
        { y: 0.013, rx: 0.0145, rz: 0.0145 },
        { y: 0.033, rx: 0.0238, rz: 0.0238 },
        { y: 0.055, rx: 0.0244, rz: 0.0244 },
        { y: 0.071, rx: 0.0205, rz: 0.0205 },
      ],
      8
    );
    pushPart(parts, place(hull), a);

    // Contour-matched collar ring + sleek ogive nose cone
    pushPart(parts, place(makeFrustum(0.0212, 0.0185, 0.071, 0.077, 8)), b);
    const nose = makeLoftY(
      [
        { y: 0.077, rx: 0.0185, rz: 0.0185 },
        { y: 0.092, rx: 0.0115, rz: 0.0115 },
        { y: 0.106, rx: 0, rz: 0 },
      ],
      8
    );
    pushPart(parts, place(nose), b);

    // Recessed porthole windows on +/-X (bezel ring + recessed dark glass)
    for (const side of [-1, 1]) {
      const bezel = makeFrustum(0.0092, 0.0082, 0, 0.0055, 8, false, true);
      bezel.rotateZ(side * -Math.PI / 2);
      bezel.translate(side * 0.020, 0.051, 0);
      pushPart(parts, place(bezel), b);

      const glass = makeFrustum(0.0058, 0.0056, 0, 0.0018, 6, false, true);
      glass.rotateZ(side * -Math.PI / 2);
      glass.translate(side * 0.0242, 0.051, 0);
      pushPart(parts, place(glass), darkAccent);
    }

    // 3 contoured retro swept tail fins spaced 120 deg around hull
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const fin = makeExtruded(
        [
          [0.012, 0.041],
          [0.027, 0.024],
          [0.035, 0.005],
          [0.025, -0.002],
          [0.012, 0.013],
        ],
        0.0036,
        0.0012
      );
      fin.rotateY(-Math.PI / 2);
      fin.rotateY(angle);
      pushPart(parts, place(fin), b);
    }
  },

  // 5. Tapered octagonal windmill tower with pitched cap, door/window & crisp angled sails
  windmill(parts, a, b, root, material) {
    const darkRecess = shadeHex(b, 0.62);
    const capHighlight = shadeHex(b, 1.06);

    // Grounded octagonal stone plinth skirt at tower base
    pushPart(parts, makeFrustum(0.0275, 0.0255, 0.037, 0.046, 8, true, false), b);

    // Tapered octagonal windmill tower body
    pushPart(parts, makeFrustum(0.0255, 0.0175, 0.046, 0.110, 8), a);

    // Overhanging cornice collar ring below pitched cap
    pushPart(parts, makeFrustum(0.0195, 0.0220, 0.107, 0.113, 8, true, false), b);

    // Pitched octagonal cap roof with finial crown
    const cap = makeLoftY(
      [
        { y: 0.113, rx: 0.0220, rz: 0.0220 },
        { y: 0.125, rx: 0.0140, rz: 0.0140 },
        { y: 0.135, rx: 0.0045, rz: 0.0045 },
        { y: 0.140, rx: 0, rz: 0 },
      ],
      8
    );
    pushPart(parts, cap, capHighlight);

    // Recessed front doorway (+z): chamfered frame + recessed door panel
    const doorFrame = new THREE.BoxGeometry(0.0155, 0.025, 0.005);
    doorFrame.translate(0, 0.056, 0.022);
    pushPart(parts, doorFrame, b);

    const doorPanel = new THREE.BoxGeometry(0.0105, 0.021, 0.002);
    doorPanel.translate(0, 0.055, 0.0245);
    pushPart(parts, doorPanel, darkRecess);

    // Rear & side windows for 360-degree polish
    const backFrame = new THREE.BoxGeometry(0.012, 0.012, 0.004);
    backFrame.translate(0, 0.084, -0.0195);
    pushPart(parts, backFrame, b);

    const backGlass = new THREE.BoxGeometry(0.008, 0.008, 0.002);
    backGlass.translate(0, 0.084, -0.0215);
    pushPart(parts, backGlass, darkRecess);

    // Horizontal axle nacelle protruding forward at the hub height
    const hubY = 0.113;
    const hubZ = 0.031;
    const axle = makeFrustum(0.0062, 0.0052, 0, 0.017, 6);
    axle.rotateX(Math.PI / 2);
    axle.translate(0, hubY, 0.014);
    pushPart(parts, axle, b);

    // Moving rig group: 'sails' spinning around z at the sail hub pivot
    const sailsGroup = new THREE.Group();
    sailsGroup.name = 'sails';
    sailsGroup.position.set(0, hubY, hubZ);

    const sailParts = [];

    // Chamfered central sail hub boss + nose cone
    const boss = makeLoftZ(
      [
        { z: -0.005, rx: 0.0072, ry: 0.0072 },
        { z: 0.003, rx: 0.0068, ry: 0.0068 },
        { z: 0.008, rx: 0, ry: 0 },
      ],
      6,
      true,
      false
    );
    pushPart(sailParts, boss, b);

    // 4 crisp angled windmill sails in classic X-pose (clears tower & base at all 360 degrees)
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;

      // Tapered radial spar
      const spar = new THREE.BoxGeometry(0.0040, 0.047, 0.0038);
      spar.translate(0, 0.024, 0);
      spar.rotateZ(angle);
      pushPart(sailParts, spar, b);

      // Angled sail vane panel offset to trailing side of spar
      const vane = new THREE.BoxGeometry(0.0125, 0.035, 0.0022);
      vane.rotateY(0.22);
      vane.translate(0.0072, 0.029, 0.0012);
      vane.rotateZ(angle);
      pushPart(sailParts, vane, a);

      // Outer lattice end-bar accent flush with vane
      const bar = new THREE.BoxGeometry(0.0125, 0.0026, 0.0028);
      bar.rotateY(0.22);
      bar.translate(0.0072, 0.0455, 0.0012);
      bar.rotateZ(angle);
      pushPart(sailParts, bar, b);
    }

    const mergedSails = mergeGeometries(sailParts, false);
    sailParts.forEach((g) => g.dispose());
    const sailsMesh = new THREE.Mesh(mergedSails, material);
    sailsMesh.name = 'sails-mesh';
    sailsMesh.castShadow = true;
    sailsMesh.receiveShadow = true;
    sailsGroup.add(sailsMesh);
    root.add(sailsGroup);
  },

  // 6. Cute, chubby, rounder cow head & compact shoulders, plump muzzle, soft horns & bell collar
  cow(parts, a, b) {
    const darkDetail = shadeHex(b, 0.68);
    const earInner = shadeHex(a, 0.90);

    // Compact rounded shoulders / bust sitting snugly on the short stem
    const shoulders = makeLoftY(
      [
        { y: 0.030, rx: 0.014, rz: 0.013 },
        { y: 0.042, rx: 0.030, rz: 0.026, cz: -0.002 },
        { y: 0.056, rx: 0.031, rz: 0.027, cz: -0.002 },
        { y: 0.065, rx: 0.023, rz: 0.021, cz: 0.001 },
      ],
      8
    );
    pushPart(parts, shoulders, a);

    // Contoured collar band + charming cowbell hanging at front (+z)
    pushPart(parts, makeFrustum(0.0245, 0.0230, 0.062, 0.070, 8), b);

    const bell = makeLoftY(
      [
        { y: 0.051, rx: 0.0076, rz: 0.0062, cz: 0.025 },
        { y: 0.063, rx: 0.0046, rz: 0.0042, cz: 0.024 },
      ],
      6,
      true,
      true
    );
    pushPart(parts, bell, b);

    // Chubby, rounder head with full cheeks & soft dome brow
    const head = makeLoftY(
      [
        { y: 0.068, rx: 0.021, rz: 0.021, cz: 0.004 },
        { y: 0.082, rx: 0.030, rz: 0.028, cz: 0.007 },
        { y: 0.098, rx: 0.029, rz: 0.027, cz: 0.006 },
        { y: 0.111, rx: 0.022, rz: 0.021, cz: 0.005 },
        { y: 0.118, rx: 0.011, rz: 0.011, cz: 0.004 },
        { y: 0.121, rx: 0, rz: 0, cz: 0.004 },
      ],
      8
    );
    pushPart(parts, head, a);

    // Plump, rounder cheerful muzzle / snout jutting forward (+z)
    const snout = makeLoftZ(
      [
        { z: 0.018, rx: 0.023, ry: 0.0155, cy: 0.082 },
        { z: 0.032, rx: 0.0275, ry: 0.0170, cy: 0.081 },
        { z: 0.044, rx: 0.023, ry: 0.0145, cy: 0.081 },
        { z: 0.050, rx: 0.012, ry: 0.0085, cy: 0.081 },
        { z: 0.052, rx: 0, ry: 0, cy: 0.081 },
      ],
      8
    );
    pushPart(parts, snout, b);

    // Cute nostrils on the front of the muzzle
    for (const side of [-1, 1]) {
      const nostril = makeLoftZ(
        [
          { z: 0.047, rx: 0.0036, ry: 0.0030, cx: side * 0.0105, cy: 0.084 },
          { z: 0.0515, rx: 0, ry: 0, cx: side * 0.0105, cy: 0.084 },
        ],
        6
      );
      pushPart(parts, nostril, darkDetail);
    }

    // Soft plump floppy ears
    for (const side of [-1, 1]) {
      const ear = makeLoftZ(
        [
          { z: 0, rx: 0.0060, ry: 0.0046 },
          { z: 0.012, rx: 0.0092, ry: 0.0064 },
          { z: 0.022, rx: 0, ry: 0 },
        ],
        4
      );
      ear.rotateY(side * Math.PI / 2);
      ear.rotateZ(side * -0.34);
      ear.rotateY(side * -0.18);
      ear.translate(side * 0.026, 0.104, 0.005);
      pushPart(parts, ear, earInner);
    }

    // Soft, short, stubby curved horns rising gently to ~0.130 m
    for (const side of [-1, 1]) {
      const hornPts = [
        [side * 0.013, 0.113, 0.006],
        [side * 0.021, 0.119, 0.007],
        [side * 0.023, 0.126, 0.008],
        [side * 0.020, 0.130, 0.009],
      ];
      pushPart(parts, makeTube3D(hornPts, [0.0062, 0.0052, 0.0038, 0.0018], 6, false, true), b);
    }

    // Cheerful little forehead hair tuft between the horns
    const tuft = makeLoftZ(
      [
        { z: 0.002, rx: 0.0065, ry: 0.0045, cy: 0.119 },
        { z: 0.014, rx: 0.0052, ry: 0.0038, cy: 0.118 },
        { z: 0.021, rx: 0, ry: 0, cy: 0.116 },
      ],
      4
    );
    pushPart(parts, tuft, b);

    // Bigger, cuter button eyes inset neatly into the chubby cheeks/brow
    for (const side of [-1, 1]) {
      const eye = makeLoftY(
        [
          { y: -0.0044, rx: 0, rz: 0 },
          { y: 0, rx: 0.0046, rz: 0.0046 },
          { y: 0.0044, rx: 0, rz: 0 },
        ],
        6
      );
      eye.translate(side * 0.0165, 0.098, 0.0285);
      pushPart(parts, eye, darkDetail);
    }
  },

  // 7. Cute plump squat cupcake with fluted liner, fuller round frosting dome & round cherry
  cupcake(parts, a, b) {
    const linerLipColor = shadeHex(a, 1.06);
    const cherryColor = shadeHex(b, 0.80);

    // Plump squat 10-flute crinkled paper cupcake liner sitting snugly on the short stem
    pushPart(parts, makeFlutedFrustum(0.025, 0.022, 0.039, 0.0345, 0.030, 0.061, 10, true, false), a);
    // Crisp scalloped rim collar crowning the liner
    pushPart(parts, makeFlutedFrustum(0.0395, 0.0350, 0.0385, 0.0350, 0.061, 0.065, 10, false, true), linerLipColor);

    // Rounder, fuller dome of piped buttercream frosting swirls (3 plump overlapping coils)
    const coil1 = makeLoftY(
      [
        { y: 0.063, rx: 0.0380, rz: 0.0380 },
        { y: 0.072, rx: 0.0435, rz: 0.0430, cx: 0.001, cz: 0.001 },
        { y: 0.082, rx: 0.0365, rz: 0.0365 },
      ],
      8
    );
    pushPart(parts, coil1, b);

    const coil2 = makeLoftY(
      [
        { y: 0.079, rx: 0.0360, rz: 0.0360, rotY: 0.28 },
        { y: 0.088, rx: 0.0375, rz: 0.0370, cx: -0.0015, cz: 0.0018, rotY: 0.28 },
        { y: 0.097, rx: 0.0265, rz: 0.0265, cx: -0.001, cz: 0.001, rotY: 0.28 },
      ],
      8
    );
    pushPart(parts, coil2, b);

    const coil3 = makeLoftY(
      [
        { y: 0.094, rx: 0.0260, rz: 0.0260, cx: -0.001, cz: 0.001, rotY: 0.56 },
        { y: 0.102, rx: 0.0225, rz: 0.0220, cx: 0.001, cz: 0.0015, rotY: 0.56 },
        { y: 0.109, rx: 0.0110, rz: 0.0110, cx: 0, cz: 0.001, rotY: 0.56 },
      ],
      8,
      false,
      true
    );
    pushPart(parts, coil3, b);

    // Cute plump round cherry perched atop the frosting dome
    const cherry = makeLoftY(
      [
        { y: 0.106, rx: 0.0060, rz: 0.0060, cz: 0.001 },
        { y: 0.113, rx: 0.0128, rz: 0.0128, cz: 0.001 },
        { y: 0.121, rx: 0.0122, rz: 0.0122, cz: 0.001 },
        { y: 0.126, rx: 0.0055, rz: 0.0055, cz: 0.001 },
        { y: 0.128, rx: 0, rz: 0, cz: 0.001 },
      ],
      8
    );
    pushPart(parts, cherry, cherryColor);

    // Cute short curved cherry stem arching gently to ~0.135 m
    const stemPts = [
      [0, 0.125, 0.001],
      [0, 0.131, 0.004],
      [0.001, 0.135, 0.010],
      [0.002, 0.133, 0.015],
    ];
    pushPart(parts, makeTube3D(stemPts, [0.0019, 0.0016, 0.0014, 0.0012], 5, false, true), a);
  },
};

export function createAsset(opts = {}) {
  const kind = BUILDERS[opts.kind] ? opts.kind : params.kind.default;
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;

  let defaultA = COLORWAYS[cwKey].a;
  let defaultB = COLORWAYS[cwKey].b;
  const defaultBase = COLORWAYS[cwKey].base;

  if (cwKey === 'painted') {
    defaultA = PAINTED_COLORS[kind].a;
    defaultB = PAINTED_COLORS[kind].b;
  }

  const colorA = opts.a ?? defaultA;
  const colorB = opts.b ?? defaultB;
  const colorBase = opts.base ?? defaultBase;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `bonnet-mascot-${kind}`;

  const parts = [];
  buildBase(parts, colorBase, STEM_TOP_BY_KIND[kind] ?? 0.0385);
  BUILDERS[kind](parts, colorA, colorB, root, material);

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  // Base sits flat at y = 0 and centered on x/z; adjust y only if needed
  const dy = -merged.boundingBox.min.y;
  if (Math.abs(dy) > 1e-6) {
    merged.translate(0, dy, 0);
    for (const child of root.children) {
      child.position.y += dy;
    }
  }

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = kind;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
