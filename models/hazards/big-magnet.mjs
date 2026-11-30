import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  magnet: { axis: 'y', range: [0, 360], type: 'spin' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'classic',
    options: ['classic', 'chrome', 'candy'],
  },
  horseshoe: { type: 'color', default: '#b63735' },
  tips: { type: 'color', default: '#f9f5ec' },
  pedestal: { type: 'color', default: '#33312f' },
};

const COLORWAYS = {
  classic: {
    horseshoe: '#b63735',
    tips: '#f9f5ec',
    pedestal: '#33312f',
  },
  chrome: {
    horseshoe: '#2a3f8f',
    tips: '#f9f5ec',
    pedestal: '#e1af0f',
  },
  candy: {
    horseshoe: '#e98aa6',
    tips: '#f9f5ec',
    pedestal: '#9a8cc4',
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

function makeHorseshoeArchGeometry(outerR, innerR, legTopY, centerY, depth, bevel) {
  const shape = new THREE.Shape();
  const outerSteps = 6;
  const innerSteps = 4;

  // Start at top-right outer corner, go down right leg, around bottom semicircle, up left leg
  shape.moveTo(outerR, legTopY);
  shape.lineTo(outerR, centerY);

  for (let i = 1; i <= outerSteps; i++) {
    const a = -((Math.PI * i) / outerSteps);
    shape.lineTo(Math.cos(a) * outerR, centerY + Math.sin(a) * outerR);
  }

  shape.lineTo(-outerR, legTopY);
  shape.lineTo(-innerR, legTopY);
  shape.lineTo(-innerR, centerY);

  for (let i = 1; i <= innerSteps; i++) {
    const a = -Math.PI + (Math.PI * i) / innerSteps;
    shape.lineTo(Math.cos(a) * innerR, centerY + Math.sin(a) * innerR);
  }

  shape.lineTo(innerR, legTopY);
  shape.closePath();

  const innerDepth = Math.max(0.02, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -innerDepth / 2);
  return geo;
}

function makeChamferedBlock(w, h, d, topInset) {
  // Stepped chamfered block: lower rectangular prism + tapered top cap
  const parts = [];
  const lowerH = Math.max(0.02, h - topInset);

  const body = new THREE.BoxGeometry(w, lowerH, d);
  body.translate(0, lowerH / 2, 0);
  parts.push(body);

  // Tapered 4-sided frustum stretched to match w x d
  const topW = Math.max(0.02, w - topInset * 2);
  const topD = Math.max(0.02, d - topInset * 2);
  const cap = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, topInset, 4);
  cap.rotateY(Math.PI / 4);
  const pos = cap.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const sx = y > 0 ? topW : w;
    const sz = y > 0 ? topD : d;
    pos.setX(i, pos.getX(i) * sx);
    pos.setZ(i, pos.getZ(i) * sz);
  }
  cap.translate(0, lowerH + topInset / 2, 0);
  parts.push(cap);

  return parts;
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const horseshoeColor = opts.horseshoe ?? preset.horseshoe;
  const tipsColor = opts.tips ?? preset.tips;
  const pedestalColor = opts.pedestal ?? preset.pedestal;

  const darkDeep = '#211f1d';
  const darkDetail = '#33312f';
  const brass = '#e1af0f';
  const brassTrim = '#c9a24a';
  const bandColor = pedestalColor.toLowerCase() === '#33312f' ? brassTrim : darkDetail;
  const rivetColor = pedestalColor.toLowerCase() === '#e1af0f' ? darkDetail : brass;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'big-magnet';

  // --- Static Pedestal (1.0 across x 0.5 tall, nothing overhangs past r = 0.50 below y = 0.6) ---
  const staticParts = [];
  const addStatic = (geo, hex) => {
    staticParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  // Grounded dark plinth rim at y = 0..0.06, radius 0.50
  const plinth = new THREE.CylinderGeometry(0.495, 0.50, 0.06, 10);
  plinth.translate(0, 0.03, 0);
  addStatic(plinth, darkDeep);

  // Main round pedestal drum y = 0.06..0.44, radius 0.465
  const drum = new THREE.CylinderGeometry(0.465, 0.475, 0.38, 10);
  drum.translate(0, 0.25, 0);
  addStatic(drum, pedestalColor);

  // Chamfered pedestal top cap y = 0.44..0.50
  const pedTop = new THREE.CylinderGeometry(0.41, 0.465, 0.06, 10);
  pedTop.translate(0, 0.47, 0);
  addStatic(pedTop, pedestalColor);

  // Contour-matched riveted band around the pedestal at y = 0.22..0.33 (radius 0.482)
  const band = new THREE.CylinderGeometry(0.482, 0.482, 0.11, 10);
  band.translate(0, 0.275, 0);
  addStatic(band, bandColor);

  // 6 tactile rivets around the band (outer face sits at r <= 0.50)
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const rivet = new THREE.BoxGeometry(0.065, 0.055, 0.045);
    rivet.rotateY(-angle + Math.PI / 2);
    rivet.translate(Math.cos(angle) * 0.475, 0.275, Math.sin(angle) * 0.475);
    addStatic(rivet, rivetColor);
  }

  // Static swivel bearing collar on top of pedestal y = 0.50..0.58 (well inside r = 0.50)
  const bearing = new THREE.CylinderGeometry(0.28, 0.32, 0.08, 8);
  bearing.translate(0, 0.54, 0);
  addStatic(bearing, darkDetail);

  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const pedMesh = new THREE.Mesh(mergedStatic, material);
  pedMesh.name = 'pedestal';
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;
  root.add(pedMesh);

  // --- Moving Part: magnet (spin on Y axis, [0, 360]) ---
  const magnetGroup = new THREE.Group();
  magnetGroup.name = 'magnet';

  const magParts = [];
  const addMag = (geo, hex) => {
    magParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  // Rotating mounting boss connecting bearing (y = 0.58) to underside of U-bend (y = 0.68)
  const boss = new THREE.CylinderGeometry(0.22, 0.24, 0.14, 8);
  boss.translate(0, 0.65, 0);
  addMag(boss, rivetColor);

  // Classic U-shaped horseshoe magnet standing points-up
  // Center of semicircle at y = 1.32, outerR = 0.67 (+0.03 bevel = 0.70 -> 1.40 wide)
  // Bottom of outer arch sits at y = 1.32 - 0.67 - 0.03 = 0.62 (> 0.60 clearance!)
  const archCenterY = 1.32;
  const outerR = 0.67;
  const innerR = 0.35;
  const legTopY = 1.63;
  const archDepth = 0.42;
  const archBevel = 0.03;

  const archGeo = makeHorseshoeArchGeometry(outerR, innerR, legTopY, archCenterY, archDepth, archBevel);
  addMag(archGeo, horseshoeColor);

  // Retaining clamp strap & front/back axle bolts on the bottom of the U-bend
  const clamp = new THREE.BoxGeometry(0.30, 0.14, archDepth + 0.06);
  clamp.translate(0, 0.78, 0);
  addMag(clamp, darkDetail);

  for (const sz of [-1, 1]) {
    const bolt = new THREE.BoxGeometry(0.10, 0.09, 0.04);
    bolt.translate(0, 0.78, sz * (archDepth / 2 + 0.04));
    addMag(bolt, brass);
  }

  // Contrasting chamfered pole tips on left & right arms (y = 1.66..2.00)
  const legCenterX = (outerR + innerR) / 2; // 0.51
  const legWidth = outerR - innerR + archBevel * 2; // 0.38

  for (const sx of [-1, 1]) {
    const cx = sx * legCenterX;

    // Dark seam collar between horseshoe body and pole tip (y = 1.63..1.68)
    const seam = new THREE.BoxGeometry(legWidth + 0.015, 0.05, archDepth + 0.015);
    seam.translate(cx, 1.655, 0);
    addMag(seam, darkDetail);

    // Chamfered pole tip block (y = 1.68..2.00)
    const tipParts = makeChamferedBlock(legWidth, 0.32, archDepth, 0.045);
    for (const part of tipParts) {
      part.translate(cx, 1.68, 0);
      addMag(part, tipsColor);
    }
  }

  const mergedMag = mergeGeometries(magParts, false);
  magParts.forEach((g) => g.dispose());
  const magMesh = new THREE.Mesh(mergedMag, material);
  magMesh.name = 'magnet-mesh';
  magMesh.castShadow = true;
  magMesh.receiveShadow = true;
  magnetGroup.add(magMesh);
  root.add(magnetGroup);

  return root;
}

export default createAsset;
