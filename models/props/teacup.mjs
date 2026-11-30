import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

const COLORWAYS = {
  lilac: {
    china: '#f9f5ec',
    gilt: '#e1af0f',
    band: '#9a8cc4',
  },
  rose: {
    china: '#f9f5ec',
    gilt: '#e1af0f',
    band: '#e98aa6',
  },
  willow: {
    china: '#f9f5ec',
    gilt: '#e1af0f',
    band: '#2a3f8f',
  },
};

export const params = {
  colorway: { type: 'choice', default: 'lilac', options: ['lilac', 'rose', 'willow'] },
  china: { type: 'color', default: COLORWAYS.lilac.china },
  gilt: { type: 'color', default: COLORWAYS.lilac.gilt },
  band: { type: 'color', default: COLORWAYS.lilac.band },
};

function makeShade(hex, factor) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function paintGeometry(geometry, hexColor) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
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

function paintBySegment(geometry, segCount, colorForSeg) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const faceCount = Math.floor(count / 3);
  for (let f = 0; f < faceCount; f++) {
    const q = Math.floor(f / 2);
    const seg = q % segCount;
    const c = new THREE.Color(colorForSeg(seg));
    for (let v = 0; v < 3; v++) {
      const i = (f * 3 + v) * 3;
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

export function createAsset(opts = {}) {
  const cwName = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwName];
  const chinaColor = opts.china || cw.china;
  const chinaShade = makeShade(chinaColor, 0.91);
  const giltColor = opts.gilt || cw.gilt;
  const giltTrim = makeShade(giltColor, 0.88);
  const bandColor = opts.band || cw.band;

  const root = new THREE.Group();
  root.name = 'teacup';

  const sharedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const parts = [];

  // 1. Contoured matching saucer (0.34 m across -> r = 0.170 m, minY = 0, raised cup-well ring)
  // 12-sided LatheGeometry, 9 profile segments = 216 tris
  const saucerProfile = [
    new THREE.Vector2(0.000, 0.000),
    new THREE.Vector2(0.088, 0.000),
    new THREE.Vector2(0.148, 0.018),
    new THREE.Vector2(0.170, 0.036),
    new THREE.Vector2(0.162, 0.037),
    new THREE.Vector2(0.134, 0.024),
    new THREE.Vector2(0.088, 0.016),
    new THREE.Vector2(0.081, 0.023),
    new THREE.Vector2(0.074, 0.016),
    new THREE.Vector2(0.000, 0.015),
  ];
  const saucerGeo = new THREE.LatheGeometry(saucerProfile, 12);
  parts.push(
    paintBySegment(saucerGeo, 9, (s) => {
      if (s <= 1) return chinaShade;
      if (s === 3) return giltColor;
      if (s === 4) return bandColor;
      if (s === 6 || s === 7) return giltTrim;
      return chinaColor;
    }),
  );
  saucerGeo.dispose();

  // 2. Graceful flared hollow china cup (0.24 m rim across -> r = 0.121 m, 0.15 m tall y=0.015..0.165)
  // Flat inner floor 0.16 m across (r = 0.080 m) at exact y = 0.040
  // 12-sided LatheGeometry, 12 profile segments = 288 tris
  const cupProfile = [
    new THREE.Vector2(0.000, 0.015),
    new THREE.Vector2(0.066, 0.015),
    new THREE.Vector2(0.070, 0.024),
    new THREE.Vector2(0.064, 0.031),
    new THREE.Vector2(0.094, 0.062),
    new THREE.Vector2(0.107, 0.128),
    new THREE.Vector2(0.116, 0.156),
    new THREE.Vector2(0.121, 0.165),
    new THREE.Vector2(0.114, 0.165),
    new THREE.Vector2(0.111, 0.157),
    new THREE.Vector2(0.097, 0.088),
    new THREE.Vector2(0.080, 0.040),
    new THREE.Vector2(0.000, 0.040),
  ];
  const cupGeo = new THREE.LatheGeometry(cupProfile, 12);
  parts.push(
    paintBySegment(cupGeo, 12, (s) => {
      if (s === 0 || s === 2) return chinaShade;
      if (s === 1) return giltTrim;
      if (s === 5) return bandColor;
      if (s >= 6 && s <= 8) return giltColor;
      return chinaColor;
    }),
  );
  cupGeo.dispose();

  // 3. Sculpted curved loop handle on +x with gilt thumb-rest crest (80 + 8 = 88 tris)
  // Both ends anchor cleanly inside the outer cup wall without penetrating the hollow interior
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.110, 0.146, 0),
    new THREE.Vector3(0.136, 0.164, 0),
    new THREE.Vector3(0.162, 0.146, 0),
    new THREE.Vector3(0.160, 0.106, 0),
    new THREE.Vector3(0.134, 0.072, 0),
    new THREE.Vector3(0.096, 0.068, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(handleCurve, 8, 0.0115, 5, false);
  parts.push(paintGeometry(handleGeo, chinaColor));
  handleGeo.dispose();

  // Sculpted gilt thumb-rest crest perched on top arch of handle (8 tris)
  const thumbRest = new THREE.OctahedronGeometry(0.011, 0);
  thumbRest.scale(1.35, 0.65, 0.85);
  thumbRest.rotateZ(-0.22);
  thumbRest.translate(0.142, 0.171, 0);
  parts.push(paintGeometry(thumbRest, giltColor));
  thumbRest.dispose();

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, sharedMat);
  mesh.name = 'teacup-mesh';
  root.add(mesh);

  // Anchor: `seat` at the centre of the cup's inner floor (y = 0.04)
  const seat = new THREE.Object3D();
  seat.name = 'seat';
  seat.position.set(0, 0.04, 0);
  root.add(seat);

  return root;
}

export default createAsset;
