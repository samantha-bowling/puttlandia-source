import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  disc: { axis: 'y', range: [0, 360], type: 'spin' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'fairground',
    options: ['fairground', 'seaside', 'garden'],
  },
  wedgeA: { type: 'color', default: '#b63735' },
  wedgeB: { type: 'color', default: '#f9f5ec' },
  hub: { type: 'color', default: '#e1af0f' },
  rim: { type: 'color', default: '#33312f' },
};

const COLORWAYS = {
  fairground: {
    wedgeA: '#b63735',
    wedgeB: '#f9f5ec',
    hub: '#e1af0f',
    rim: '#33312f',
  },
  seaside: {
    wedgeA: '#7fb0cf',
    wedgeB: '#f9f5ec',
    hub: '#e1af0f',
    rim: '#33312f',
  },
  garden: {
    wedgeA: '#5f8a4a',
    wedgeB: '#f9f5ec',
    hub: '#e1af0f',
    rim: '#574836',
  },
};

function makeTriBuilder() {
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

function addRingStrip(builder, segs, r0, y0, r1, y1, colorFn) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const p00 = new THREE.Vector3(r0 * c0, y0, r0 * s0);
    const p01 = new THREE.Vector3(r0 * c1, y0, r0 * s1);
    const p11 = new THREE.Vector3(r1 * c1, y1, r1 * s1);
    const p10 = new THREE.Vector3(r1 * c0, y1, r1 * s0);

    // Outward / upward normal when r0 > r1 on top or y1 > y0 on outer bevel
    builder.pushQuad(p00, p10, p11, p01, colorFn(i));
  }
}

function addHexBoltHead(builder, cx, cz, baseY, radius, height, color) {
  const segs = 6;
  const topY = baseY + height;
  const topCenter = new THREE.Vector3(cx, topY, cz);

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const b0 = new THREE.Vector3(cx + Math.cos(a0) * radius, baseY, cz + Math.sin(a0) * radius);
    const b1 = new THREE.Vector3(cx + Math.cos(a1) * radius, baseY, cz + Math.sin(a1) * radius);
    const t0 = new THREE.Vector3(cx + Math.cos(a0) * radius, topY, cz + Math.sin(a0) * radius);
    const t1 = new THREE.Vector3(cx + Math.cos(a1) * radius, topY, cz + Math.sin(a1) * radius);

    // Side face (outward normal)
    builder.pushQuad(b0, t0, t1, b1, color);
    // Top cap (upward normal)
    builder.pushTri(topCenter, t1, t0, color);
  }
}

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const basePalette = COLORWAYS[cwKey];
  const colors = {
    wedgeA: opts.wedgeA ?? basePalette.wedgeA,
    wedgeB: opts.wedgeB ?? basePalette.wedgeB,
    hub: opts.hub ?? basePalette.hub,
    rim: opts.rim ?? basePalette.rim,
  };

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const colWedgeA = new THREE.Color(colors.wedgeA);
  const colWedgeB = new THREE.Color(colors.wedgeB);
  const colHub = new THREE.Color(colors.hub);
  const colRim = new THREE.Color(colors.rim);
  const colBandTrim = colHub.clone().lerp(new THREE.Color('#c9a24a'), 0.35);
  const colHubShade = colHub.clone().lerp(new THREE.Color('#211f1d'), 0.14);

  const root = new THREE.Group();
  root.name = 'turntable';

  // 24 segments = 3 segments per 45-degree wedge (8 bold radial wedges)
  const SEGS = 24;

  // 1. Fixed outer rim ring (NOT inside the spinning 'disc' group)
  // Outer diameter 4.2 (radius 2.10), flush at y=0, rising gently to y=0.04
  const rimBuilder = makeTriBuilder();
  addRingStrip(rimBuilder, SEGS, 2.1, 0.0, 2.02, 0.04, () => colRim); // outer bevel
  addRingStrip(rimBuilder, SEGS, 2.02, 0.04, 1.93, 0.04, () => colRim); // top lip
  addRingStrip(rimBuilder, SEGS, 1.93, 0.04, 1.92, 0.0, () => colRim); // inner recess wall

  const rimMesh = new THREE.Mesh(rimBuilder.toGeometry(), material);
  rimMesh.name = 'turntable-rim';
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  root.add(rimMesh);

  // 2. Spinning disc group (pivot at 0,0,0)
  const discGroup = new THREE.Group();
  discGroup.name = 'disc';

  const discBuilder = makeTriBuilder();

  // Bevelled outer edge of spinning disc (r=1.91 at y=0 up to r=1.87 at y=0.04)
  addRingStrip(discBuilder, SEGS, 1.91, 0.0, 1.87, 0.04, () => colBandTrim);

  // Contrasting outer band (r=1.87 to r=1.68 at y=0.04)
  addRingStrip(discBuilder, SEGS, 1.87, 0.04, 1.68, 0.04, () => colBandTrim);

  // 8 bold radial wedges (r=1.68 to r=0.28 at y=0.04)
  addRingStrip(discBuilder, SEGS, 1.68, 0.04, 0.28, 0.04, (i) => {
    const wedgeIdx = Math.floor(i / 3);
    return wedgeIdx % 2 === 0 ? colWedgeA : colWedgeB;
  });

  // Stepped collar around hub cap (r=0.28 to r=0.25, y=0.04 to 0.05)
  const HUB_SEGS = 12;
  addRingStrip(discBuilder, HUB_SEGS, 0.28, 0.04, 0.25, 0.05, () => colRim);

  // Brass hub cap (0.5 across -> radius 0.25, height up to 0.12 with bolts)
  addRingStrip(discBuilder, HUB_SEGS, 0.25, 0.05, 0.25, 0.088, () => colHubShade); // side wall
  addRingStrip(discBuilder, HUB_SEGS, 0.25, 0.088, 0.19, 0.105, () => colHub); // top chamfer

  // Hub top cap disc at y = 0.105
  const hubTopCenter = new THREE.Vector3(0, 0.105, 0);
  for (let i = 0; i < HUB_SEGS; i++) {
    const a0 = (i / HUB_SEGS) * Math.PI * 2;
    const a1 = ((i + 1) / HUB_SEGS) * Math.PI * 2;
    const p0 = new THREE.Vector3(0.19 * Math.cos(a0), 0.105, 0.19 * Math.sin(a0));
    const p1 = new THREE.Vector3(0.19 * Math.cos(a1), 0.105, 0.19 * Math.sin(a1));
    discBuilder.pushTri(hubTopCenter, p1, p0, colHub);
  }

  // Four bolt heads on the hub cap (top at y = 0.12)
  const boltOrbit = 0.125;
  for (let b = 0; b < 4; b++) {
    const angle = (b / 4) * Math.PI * 2 + Math.PI / 4;
    addHexBoltHead(
      discBuilder,
      Math.cos(angle) * boltOrbit,
      Math.sin(angle) * boltOrbit,
      0.105,
      0.026,
      0.015,
      colRim
    );
  }

  const discGeo = mergeGeometries([discBuilder.toGeometry()], false);
  const discMesh = new THREE.Mesh(discGeo, material);
  discMesh.name = 'turntable-disc';
  discMesh.castShadow = true;
  discMesh.receiveShadow = true;
  discGroup.add(discMesh);

  root.add(discGroup);
  return root;
}

export default createAsset;
