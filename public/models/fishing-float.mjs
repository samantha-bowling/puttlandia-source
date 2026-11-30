import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

const COLORWAYS = {
  classic: { body: '#f9f5ec', tip: '#b63735', band: '#211f1d' },
  night: { body: '#f9f5ec', tip: '#e8a825', band: '#211f1d' },
  fancy: { body: '#2a3f8f', tip: '#b63735', band: '#211f1d' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'classic',
    options: Object.keys(COLORWAYS),
  },
  body: { type: 'color', default: COLORWAYS.classic.body },
  tip: { type: 'color', default: COLORWAYS.classic.tip },
  band: { type: 'color', default: COLORWAYS.classic.band },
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

function pushPart(parts, geo, colorHex) {
  parts.push(paintGeometry(geo, colorHex));
  geo.dispose();
}

/**
 * Builds an N-sided vertical frustum ring from yBot to yTop with optional caps.
 * Aligns facet seams consistently so multi-ring profiles stay razor-crisp.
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
      const apex = [0, yTop, 0];
      positions.push(...b0, ...apex, ...b1);
    } else if (rBot <= 0) {
      const t0 = ringPoint(rTop, yTop, i);
      const t1 = ringPoint(rTop, yTop, j);
      const apex = [0, yBot, 0];
      positions.push(...apex, ...t0, ...t1);
    } else {
      const b0 = ringPoint(rBot, yBot, i);
      const b1 = ringPoint(rBot, yBot, j);
      const t0 = ringPoint(rTop, yTop, i);
      const t1 = ringPoint(rTop, yTop, j);
      // Side quad (two CCW outward-facing triangles)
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

export function createAsset(opts = {}) {
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwKey];

  const bodyColor = opts.body ?? cw.body;
  const tipColor = opts.tip ?? cw.tip;
  const bandColor = opts.band ?? cw.band;
  const brassColor = '#c9a24a';
  const brassCapColor = '#e1af0f';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'fishing-float';

  const parts = [];

  // Neat 6-sided brass lower eyelet ring (flat horizontal facets top & bottom, sits at y = 0)
  const eyelet = new THREE.TorusGeometry(0.0044, 0.0017, 3, 6);
  eyelet.rotateZ(Math.PI / 6);
  eyelet.translate(0, 0.0061, 0);
  pushPart(parts, eyelet, brassColor);

  // Tapered brass lower ferrule joining eyelet cleanly into the 8-sided quill stem
  pushPart(parts, makeFrustum(0.0036, 0.0062, 0.0105, 0.0195, 8, true, false), brassColor);

  // 8-sided crisp quill body profile (0.050 m max diameter, 0.220 m total height)
  // Graceful curved lower taper & belly swell
  pushPart(parts, makeFrustum(0.0062, 0.0176, 0.0195, 0.0430, 8), bodyColor);
  pushPart(parts, makeFrustum(0.0176, 0.0244, 0.0430, 0.0670, 8), bodyColor);

  // Lower crisp painted collar ring framing the dark waterline band
  pushPart(parts, makeFrustum(0.0244, 0.0252, 0.0670, 0.0715, 8), tipColor);

  // Thin dark waterline band (centered at y = 0.077 => 35% of 0.220 m)
  const waterlineY = 0.077;
  pushPart(parts, makeFrustum(0.0252, 0.0252, 0.0715, 0.0825, 8), bandColor);

  // Upper crisp painted collar ring framing the dark waterline band
  pushPart(parts, makeFrustum(0.0252, 0.0244, 0.0825, 0.0870, 8), tipColor);

  // Graceful upper shoulder & tapered quill neck
  pushPart(parts, makeFrustum(0.0244, 0.0168, 0.0870, 0.1180, 8), bodyColor);
  pushPart(parts, makeFrustum(0.0168, 0.0086, 0.1180, 0.1520, 8), bodyColor);

  // Slim painted indicator tip
  pushPart(parts, makeFrustum(0.0086, 0.0044, 0.1520, 0.2090, 8), tipColor);

  // Neat brass finial tip cap crowning the float at y = 0.220 m
  pushPart(parts, makeFrustum(0.0046, 0, 0.2090, 0.2200, 8, false, false), brassCapColor);

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  const bb = merged.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  const dy = -bb.min.y;
  merged.translate(-cx, dy, -cz);

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'float-body';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  // Waterline anchor at the center of the dark band (~35% height)
  const waterline = new THREE.Object3D();
  waterline.name = 'waterline';
  waterline.position.set(0, waterlineY + dy, 0);
  root.add(waterline);

  return root;
}

export default createAsset;
