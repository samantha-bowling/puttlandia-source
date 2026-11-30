import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  arms: { axis: 'y', range: [0, 360], type: 'spin' },
};

export const params = {
  style: {
    type: 'choice',
    default: 'maypole',
    options: ['maypole', 'gear'],
  },
  arm: { type: 'number', default: 2.5, min: 1.6, max: 3.0 },
  colorway: {
    type: 'choice',
    default: 'spring',
    options: ['spring', 'canton', 'festival'],
  },
  post: { type: 'color', default: '#f9f5ec' },
  bar: { type: 'color', default: '#f9f5ec' },
  accentA: { type: 'color', default: '#b63735' },
  accentB: { type: 'color', default: '#e8a825' },
};

const COLORWAYS = {
  spring: {
    post: '#f9f5ec',
    bar: '#f9f5ec',
    accentA: '#b63735',
    accentB: '#e8a825',
  },
  canton: {
    post: '#574836',
    bar: '#7c6a4e',
    accentA: '#e1af0f',
    accentB: '#c9a24a',
  },
  festival: {
    post: '#2a3f8f',
    bar: '#f9f5ec',
    accentA: '#e1af0f',
    accentB: '#b63735',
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

function makeRibbonSegment(p0, p1, width, thickness) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const geo = new THREE.BoxGeometry(thickness, len, width);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

export function createAsset(opts = {}) {
  const style = opts.style === 'gear' ? 'gear' : 'maypole';
  const rawArm = typeof opts.arm === 'number' && !Number.isNaN(opts.arm) ? opts.arm : params.arm.default;
  const armLen = Math.min(params.arm.max, Math.max(params.arm.min, rawArm));

  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];
  const postColor = opts.post ?? preset.post;
  const barColor = opts.bar ?? preset.bar;
  const accentA = opts.accentA ?? preset.accentA;
  const accentB = opts.accentB ?? preset.accentB;

  const darkDeep = '#211f1d';
  const darkDetail = '#33312f';
  const pondGreen = '#5f8a4a';
  const seasideBlue = '#7fb0cf';
  const candyPink = '#e98aa6';
  const brass = '#e1af0f';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'turnstile';

  const staticParts = [];
  const addStatic = (geo, hex) => {
    staticParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  const armsGroup = new THREE.Group();
  armsGroup.name = 'arms';

  const armParts = [];
  const addArm = (geo, hex) => {
    armParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  // --- Shared Static Pole Base (grounded at y = 0, radius <= 0.24 so post stays ~0.4 across) ---
  const plinth = new THREE.CylinderGeometry(0.22, 0.24, 0.04, 8);
  plinth.translate(0, 0.02, 0);
  addStatic(plinth, darkDeep);

  const baseCollar = new THREE.CylinderGeometry(0.20, 0.22, 0.04, 8);
  baseCollar.translate(0, 0.06, 0);
  addStatic(baseCollar, darkDetail);

  if (style === 'maypole') {
    // --- MAYPOLE STYLE (~3.4 tall) ---
    // Static striped center pole (diameter 0.40 -> radius 0.20) from y = 0.08 to y = 3.16
    const stripeCount = 6;
    const poleBottom = 0.08;
    const poleTop = 3.16;
    const bandH = (poleTop - poleBottom) / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const seg = new THREE.CylinderGeometry(0.195, 0.195, bandH + 0.002, 8, 1, true);
      seg.translate(0, poleBottom + bandH * (i + 0.5), 0);
      addStatic(seg, i % 2 === 0 ? postColor : accentA);
    }

    // Finial top cap on pole (y = 3.16..3.40)
    const capCollar = new THREE.CylinderGeometry(0.14, 0.20, 0.08, 8);
    capCollar.translate(0, 3.20, 0);
    addStatic(capCollar, brass);

    const finial = new THREE.OctahedronGeometry(0.13, 0);
    finial.translate(0, 3.31, 0);
    addStatic(finial, brass);

    // --- Moving Arms Group (bar + sleeve + wreath + sagging ribbons) ---
    // Rotating hub sleeve around the pole at bar height (y = 0.08..0.30)
    const hubSleeve = new THREE.CylinderGeometry(0.225, 0.225, 0.22, 8);
    hubSleeve.translate(0, 0.19, 0);
    addArm(hubSleeve, accentA);

    // Ribbon-wrapped sweeping bar: y = 0.08..0.30 (exact 0.22 tall), x = -armLen..+armLen
    const barDepth = 0.16;
    const endCapLen = 0.12;
    const innerSpan = armLen - 0.20 - endCapLen;
    const segCount = 3;
    const segLen = innerSpan / segCount;

    for (const sx of [-1, 1]) {
      for (let i = 0; i < segCount; i++) {
        const cx = sx * (0.20 + segLen * (i + 0.5));
        const barSeg = new THREE.BoxGeometry(segLen + 0.002, 0.22, barDepth);
        barSeg.translate(cx, 0.19, 0);
        const segColor = i % 2 === 0 ? barColor : accentA;
        addArm(barSeg, segColor);
      }

      // Rounded/chamfered bar end cap at x = ±armLen (y = 0.08..0.30)
      const capX = sx * (armLen - endCapLen / 2);
      const endCap = new THREE.BoxGeometry(endCapLen, 0.22, barDepth + 0.02);
      endCap.translate(capX, 0.19, 0);
      addArm(endCap, brass);
    }

    // Flower wreath at top (y = 3.00, spins with ribbons)
    const wreathY = 3.00;
    const wreathR = 0.42;
    const wreathSegs = 6;
    const ribbonPalette =
      colorwayKey === 'spring' && !opts.accentA && !opts.accentB
        ? [accentA, accentB, seasideBlue, candyPink]
        : [accentA, accentB, barColor, accentA];

    for (let i = 0; i < wreathSegs; i++) {
      const a0 = (i * Math.PI * 2) / wreathSegs;
      const a1 = ((i + 1) * Math.PI * 2) / wreathSegs;
      const midA = (a0 + a1) / 2;
      const segW = 2 * wreathR * Math.sin(Math.PI / wreathSegs) + 0.05;
      const ringSeg = new THREE.BoxGeometry(segW, 0.12, 0.13);
      ringSeg.rotateY(-midA + Math.PI / 2);
      ringSeg.translate(Math.cos(midA) * wreathR, wreathY, Math.sin(midA) * wreathR);
      addArm(ringSeg, pondGreen);

      // Chunky low-poly flower bud on wreath
      const bud = new THREE.OctahedronGeometry(0.085, 0);
      bud.rotateY(-a0);
      bud.translate(Math.cos(a0) * (wreathR + 0.05), wreathY + 0.07, Math.sin(a0) * (wreathR + 0.05));
      addArm(bud, ribbonPalette[i % ribbonPalette.length]);
    }

    // 4 slightly sagging ribbons (2 per arm) from under wreath (y = 2.94) to bar ends (y = 0.30)
    const ribbonConfigs = [
      { sx: 1, zTop: 0.12, zEnd: 0.05, color: ribbonPalette[0] },
      { sx: 1, zTop: -0.12, zEnd: -0.05, color: ribbonPalette[1] },
      { sx: -1, zTop: 0.12, zEnd: 0.05, color: ribbonPalette[2] },
      { sx: -1, zTop: -0.12, zEnd: -0.05, color: ribbonPalette[3] },
    ];

    for (const rc of ribbonConfigs) {
      const pTop = new THREE.Vector3(rc.sx * 0.34, wreathY - 0.06, rc.zTop);
      const pEnd = new THREE.Vector3(rc.sx * (armLen - 0.10), 0.30, rc.zEnd);
      const pMid = new THREE.Vector3()
        .addVectors(pTop, pEnd)
        .multiplyScalar(0.5);
      // Slight graceful sag while staying well above y = 0.80 at midpoint
      pMid.y -= 0.18;

      addArm(makeRibbonSegment(pTop, pMid, 0.08, 0.025), rc.color);
      addArm(makeRibbonSegment(pMid, pEnd, 0.08, 0.025), rc.color);
    }
  } else {
    // --- GEAR STYLE (~1.2 tall) ---
    // Static inner center post core (diameter 0.38 -> radius 0.19) y = 0.08..0.82
    const postCore = new THREE.CylinderGeometry(0.18, 0.19, 0.74, 8, 1, true);
    postCore.translate(0, 0.45, 0);
    addStatic(postCore, postColor);

    // --- Moving Arms Group (bar + vertical drive sleeve + big 1.2-wide cog at y >= 0.82) ---
    // Rotating collar holding the timber beam (y = 0.08..0.30)
    const lowerHub = new THREE.CylinderGeometry(0.22, 0.22, 0.22, 8);
    lowerHub.translate(0, 0.19, 0);
    addArm(lowerHub, darkDetail);

    // Slim rotating sleeve connecting lower hub up to cog (radius 0.20, stays within 0.4 post width)
    const driveSleeve = new THREE.CylinderGeometry(0.20, 0.20, 0.52, 8, 1, true);
    driveSleeve.translate(0, 0.56, 0);
    addArm(driveSleeve, postColor);

    // Sweeping timber beam: y = 0.08..0.30 (0.22 tall), x = -armLen..+armLen
    const barDepth = 0.18;
    const capLen = 0.16;
    const beamSpan = (armLen - capLen) * 2;

    const beam = new THREE.BoxGeometry(beamSpan, 0.22, barDepth);
    beam.translate(0, 0.19, 0);
    addArm(beam, barColor);

    // Brass end caps and tactile bolts on both bar ends
    for (const sx of [-1, 1]) {
      const cap = new THREE.BoxGeometry(capLen, 0.22, barDepth + 0.02);
      cap.translate(sx * (armLen - capLen / 2), 0.19, 0);
      addArm(cap, accentA);

      // Bolt heads on top of brass cap (still <= y = 0.30? Keep flush on front/back of cap!)
      for (const sz of [-1, 1]) {
        const bolt = new THREE.BoxGeometry(0.05, 0.05, 0.025);
        bolt.translate(sx * (armLen - capLen * 0.55), 0.19, sz * (barDepth / 2 + 0.015));
        addArm(bolt, darkDetail);
      }
    }

    // Big cog hub at y = 0.82..1.04 (above y = 0.80 clearance!), 1.2 across (radius 0.60 at tooth tips)
    const cogY = 0.93;
    const cogH = 0.22;
    const cogWheel = new THREE.CylinderGeometry(0.46, 0.46, cogH, 10);
    cogWheel.translate(0, cogY, 0);
    addArm(cogWheel, accentA);

    // Recessed inner face ring on cog top for Polyfork depth
    const cogRing = new THREE.CylinderGeometry(0.30, 0.32, 0.05, 8);
    cogRing.translate(0, 1.065, 0);
    addArm(cogRing, accentB);

    // 8 chunky cog teeth reaching r = 0.60 (total diameter = 1.20)
    const toothCount = 8;
    for (let i = 0; i < toothCount; i++) {
      const angle = (i * Math.PI * 2) / toothCount;
      const tooth = new THREE.BoxGeometry(0.18, cogH - 0.02, 0.17);
      tooth.rotateY(-angle);
      tooth.translate(Math.cos(angle) * 0.51, cogY, Math.sin(angle) * 0.51);
      addArm(tooth, accentA);
    }

    // Top stepped axle cap + hex bolt (y = 1.09..1.20)
    const capNut = new THREE.CylinderGeometry(0.16, 0.18, 0.07, 6);
    capNut.translate(0, 1.125, 0);
    addArm(capNut, darkDetail);

    const axlePin = new THREE.CylinderGeometry(0.08, 0.08, 0.04, 6);
    axlePin.translate(0, 1.18, 0);
    addArm(axlePin, accentB);
  }

  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'pole-base';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  const mergedArms = mergeGeometries(armParts, false);
  armParts.forEach((g) => g.dispose());
  const armsMesh = new THREE.Mesh(mergedArms, material);
  armsMesh.name = 'arms-mesh';
  armsMesh.castShadow = true;
  armsMesh.receiveShadow = true;
  armsGroup.add(armsMesh);
  root.add(armsGroup);

  return root;
}

export default createAsset;
