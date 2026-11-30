import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  lid: { axis: 'x', range: [0, -110] },
};

const COLORWAYS = {
  shop: {
    lid: '#b63735',
    label: '#f9f5ec',
    trim: '#c9a24a',
    sprinkles: ['#b63735', '#e8a825', '#5f8a4a', '#7fb0cf', '#e98aa6', '#9a8cc4'],
  },
  mint: {
    lid: '#5f8a4a',
    label: '#f9f5ec',
    trim: '#7fb0cf',
    sprinkles: ['#e98aa6', '#7fb0cf', '#9a8cc4', '#f9f5ec', '#e8c468', '#89b87a'],
  },
  party: {
    lid: '#2a3f8f',
    label: '#f9f5ec',
    trim: '#e1af0f',
    sprinkles: ['#e8a825', '#e98aa6', '#f9f5ec', '#e1af0f', '#d96c91', '#f0be4a'],
  },
};

export const params = {
  fill: { type: 'number', default: 0.8, min: 0.2, max: 1.0 },
  colorway: { type: 'choice', default: 'shop', options: ['shop', 'mint', 'party'] },
  lid: { type: 'color', default: COLORWAYS.shop.lid },
  label: { type: 'color', default: COLORWAYS.shop.label },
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

function paintByHeight(geometry, colorForY) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const faceCount = Math.floor(count / 3);
  for (let f = 0; f < faceCount; f++) {
    const i0 = f * 3;
    const avgY = (pos.getY(i0) + pos.getY(i0 + 1) + pos.getY(i0 + 2)) / 3;
    const c = new THREE.Color(colorForY(avgY));
    for (let v = 0; v < 3; v++) {
      const idx = (i0 + v) * 3;
      colors[idx] = c.r;
      colors[idx + 1] = c.g;
      colors[idx + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function paintFacesPalette(geometry, paletteHex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const palette = paletteHex.map((hex) => new THREE.Color(hex));
  const colors = new Float32Array(count * 3);
  const faceCount = Math.floor(count / 3);
  let prevIdx = -1;
  for (let f = 0; f < faceCount; f++) {
    let idx = (((f * 1103515245 + 12345) >>> 16) + f * 3) % palette.length;
    if (idx === prevIdx) idx = (idx + 1) % palette.length;
    prevIdx = idx;
    const c = palette[idx];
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

function pushPart(parts, geo, hexColor) {
  parts.push(paintGeometry(geo, hexColor));
  geo.dispose();
}

// Continuous chunky fluted knurl band (nFlutes peaks, 6 * nFlutes tris total)
function makeKnurlBand(nFlutes, rInner, rOuter, y0, y1, cz, hexA, hexB) {
  const positions = [];
  const colors = [];
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  const totalVerts = nFlutes * 2;
  const ringPts = [];
  for (let i = 0; i < totalVerts; i++) {
    const a = (i / totalVerts) * Math.PI * 2 + Math.PI / nFlutes;
    const r = i % 2 === 0 ? rOuter : rInner;
    ringPts.push([Math.sin(a) * r, cz + Math.cos(a) * r]);
  }

  function pushTri(ax, ay, az, bx, by, bz, cx, cy, czp, col) {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, czp);
    for (let k = 0; k < 3; k++) {
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let i = 0; i < totalVerts; i++) {
    const next = (i + 1) % totalVerts;
    const [x0, z0] = ringPts[i];
    const [x1, z1] = ringPts[next];
    const col = i % 2 === 0 ? cA : cB;
    // Outward side quad (CCW from outside)
    pushTri(x0, y0, z0, x1, y0, z1, x1, y1, z1, col);
    pushTri(x0, y0, z0, x1, y1, z1, x0, y1, z0, col);
  }

  // Cap the protruding flute wedges on top and bottom (1 tri per flute each)
  for (let f = 0; f < nFlutes; f++) {
    const prevIdx = (f * 2 + totalVerts - 1) % totalVerts;
    const peakIdx = f * 2;
    const nextIdx = (f * 2 + 1) % totalVerts;
    const [px, pz] = ringPts[prevIdx];
    const [kx, kz] = ringPts[peakIdx];
    const [nx, nz] = ringPts[nextIdx];
    // Top cap (+y normal)
    pushTri(px, y1, pz, nx, y1, nz, kx, y1, kz, cA);
    // Bottom cap (-y normal)
    pushTri(px, y0, pz, kx, y0, kz, nx, y0, nz, cB);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function jarOuterRadiusAt(y) {
  if (y <= 0.026) return 0.078 + (y / 0.026) * 0.022;
  if (y <= 0.188) return 0.100 + Math.sin(((y - 0.026) / 0.162) * Math.PI) * 0.003;
  if (y <= 0.228) {
    const t = (y - 0.188) / 0.040;
    return 0.100 - t * 0.013;
  }
  if (y <= 0.252) {
    const t = (y - 0.228) / 0.024;
    return 0.087 - t * 0.020;
  }
  return 0.067;
}

export function createAsset(opts = {}) {
  const cwName = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwName];
  const lidColor = opts.lid || cw.lid;
  const lidDark = makeShade(lidColor, 0.76);
  const lidLight = makeShade(lidColor, 1.14);
  const labelColor = opts.label || cw.label;
  const labelShade = makeShade(labelColor, 0.90);
  const trimColor = cw.trim;
  const darkMetal = '#33312f';

  const rawFill = typeof opts.fill === 'number' && !Number.isNaN(opts.fill) ? opts.fill : params.fill.default;
  const fill = Math.min(params.fill.max, Math.max(params.fill.min, rawFill));

  const root = new THREE.Group();
  root.name = 'sweet-jar';

  const sharedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#dfeef5',
    transparent: true,
    opacity: 0.3,
    roughness: 0.1,
    metalness: 0,
  });

  // 1. Glass jar shell (10-sided rounded vintage sweetshop silhouette, 120 tris)
  const jarProfile = [
    new THREE.Vector2(0.000, 0.000),
    new THREE.Vector2(0.078, 0.000),
    new THREE.Vector2(0.100, 0.026),
    new THREE.Vector2(0.102, 0.188),
    new THREE.Vector2(0.087, 0.228),
    new THREE.Vector2(0.067, 0.252),
    new THREE.Vector2(0.072, 0.270),
  ];
  const glassGeo = new THREE.LatheGeometry(jarProfile, 10);
  glassGeo.rotateY(Math.PI / 10);
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.name = 'glass';
  root.add(glassMesh);

  // 2. Static opaque parts: sprinkles, label band, integrated bezel, rear seam, hinge lug
  const staticParts = [];

  // 2a. Vibrant faceted sprinkle dome inside jar (8-sided, 80 tris)
  const fillMinY = 0.014;
  const fillMaxY = 0.224;
  const fillTopY = fillMinY + fill * (fillMaxY - fillMinY);
  const fillSteps = 2;
  const sprinkleProfile = [new THREE.Vector2(0.000, fillMinY)];
  for (let s = 0; s <= fillSteps; s++) {
    const t = s / fillSteps;
    const y = fillMinY + t * (fillTopY - fillMinY);
    const maxR = jarOuterRadiusAt(y) - 0.011;
    const r = Math.max(0.030, maxR - (s === 0 ? 0.005 : 0));
    sprinkleProfile.push(new THREE.Vector2(r, y));
  }
  const topR = Math.max(0.024, jarOuterRadiusAt(fillTopY) - 0.013);
  sprinkleProfile.push(new THREE.Vector2(topR * 0.56, fillTopY + 0.010));
  sprinkleProfile.push(new THREE.Vector2(0.000, fillTopY + 0.016));

  const sprinkleGeo = new THREE.LatheGeometry(sprinkleProfile, 8);
  staticParts.push(paintFacesPalette(sprinkleGeo, cw.sprinkles));
  sprinkleGeo.dispose();

  // 2b. Solid bevelled paper label band with integrated top & bottom gold trim (10-sided lathe, 3 segs = 60 tris)
  // Tucks cleanly into the glass wall at r=0.1005 so zero hollow edges or slivers ever protrude!
  const labelY = 0.126;
  const faceW = 0.12;
  const faceH = 0.06;
  const bezelFrameT = 0.0045;
  const labelBandH = faceH + bezelFrameT * 2; // 0.069 — exact flush height match with front saddle!
  const labelBandR = 0.1045;
  const bandProfile = [
    new THREE.Vector2(0.1005, labelY - labelBandH / 2),
    new THREE.Vector2(labelBandR, labelY - labelBandH / 2 + 0.0045),
    new THREE.Vector2(labelBandR, labelY + labelBandH / 2 - 0.0045),
    new THREE.Vector2(0.1005, labelY + labelBandH / 2),
  ];
  const bandGeo = new THREE.LatheGeometry(bandProfile, 10);
  bandGeo.rotateY(Math.PI / 10);
  staticParts.push(
    paintBySegment(bandGeo, 3, (s) => (s === 1 ? labelColor : trimColor)),
  );
  bandGeo.dispose();

  // Rear paper seam overlap on -z for 360° polish
  const bandApothem = labelBandR * Math.cos(Math.PI / 10);
  const rearSeam = new THREE.BoxGeometry(0.016, labelBandH - 0.008, 0.003);
  rearSeam.translate(0, labelY, -(bandApothem + 0.001));
  pushPart(staticParts, rearSeam, labelShade);

  // Contour-integrated trapezoidal front label saddle + 4-bar 3D bezel around `label-face` (0.12 x 0.06)
  // Saddle back tucks inside the cylinder at z = 0.074 so zero corners ever overhang or float!
  const bezelDepth = 0.0038;
  const backingFrontZ = 0.1065;
  const faceZ = 0.1078;
  const bezelMidZ = backingFrontZ + 0.0004 + bezelDepth / 2;

  const saddleH = labelBandH;
  const halfFrontW = faceW / 2 + bezelFrameT;
  const halfBackW = 0.048;
  const saddleShape = new THREE.Shape();
  saddleShape.moveTo(-halfFrontW, backingFrontZ);
  saddleShape.lineTo(halfFrontW, backingFrontZ);
  saddleShape.lineTo(halfBackW, 0.074);
  saddleShape.lineTo(-halfBackW, 0.074);
  saddleShape.closePath();
  const saddleGeo = new THREE.ExtrudeGeometry(saddleShape, {
    depth: saddleH,
    bevelEnabled: false,
  });
  // ExtrudeGeometry extrudes along +z in shape space; rotate so shape (x, y) -> world (x, z) and depth -> y
  saddleGeo.rotateX(Math.PI / 2);
  saddleGeo.translate(0, labelY + saddleH / 2, 0);
  pushPart(staticParts, saddleGeo, labelShade);

  const topBar = new THREE.BoxGeometry(faceW + bezelFrameT * 2, bezelFrameT, bezelDepth);
  topBar.translate(0, labelY + faceH / 2 + bezelFrameT / 2, bezelMidZ);
  pushPart(staticParts, topBar, trimColor);

  const botBar = new THREE.BoxGeometry(faceW + bezelFrameT * 2, bezelFrameT, bezelDepth);
  botBar.translate(0, labelY - faceH / 2 - bezelFrameT / 2, bezelMidZ);
  pushPart(staticParts, botBar, trimColor);

  const leftBar = new THREE.BoxGeometry(bezelFrameT, faceH, bezelDepth);
  leftBar.translate(-(faceW / 2 + bezelFrameT / 2), labelY, bezelMidZ);
  pushPart(staticParts, leftBar, trimColor);

  const rightBar = new THREE.BoxGeometry(bezelFrameT, faceH, bezelDepth);
  rightBar.translate(faceW / 2 + bezelFrameT / 2, labelY, bezelMidZ);
  pushPart(staticParts, rightBar, trimColor);

  // Rear hinge lug mounted to the back of the neck
  const hingeY = 0.270;
  const hingeZ = -0.078;
  const hingeBase = new THREE.BoxGeometry(0.030, 0.012, 0.014);
  hingeBase.translate(0, hingeY - 0.006, hingeZ + 0.007);
  pushPart(staticParts, hingeBase, darkMetal);

  const hingePin = new THREE.BoxGeometry(0.036, 0.007, 0.007);
  hingePin.translate(0, hingeY, hingeZ);
  pushPart(staticParts, hingePin, '#e1af0f');

  const staticGeo = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(staticGeo, sharedMat);
  staticMesh.name = 'body';
  root.add(staticMesh);

  // 3. Named face: `label-face` (standalone 2-tri quad, 0.12 x 0.06, UVs [0..1], facing +z)
  const labelFaceGeo = new THREE.PlaneGeometry(faceW, faceH);
  const lfCount = labelFaceGeo.attributes.position.count;
  const lfColor = new THREE.Color(labelColor);
  const lfColors = new Float32Array(lfCount * 3);
  for (let i = 0; i < lfCount; i++) {
    lfColors[i * 3] = lfColor.r;
    lfColors[i * 3 + 1] = lfColor.g;
    lfColors[i * 3 + 2] = lfColor.b;
  }
  labelFaceGeo.setAttribute('color', new THREE.BufferAttribute(lfColors, 3));
  const labelFaceMesh = new THREE.Mesh(labelFaceGeo, sharedMat);
  labelFaceMesh.name = 'label-face';
  labelFaceMesh.position.set(0, labelY, faceZ);
  root.add(labelFaceMesh);

  // 4. Moving part: `lid` hinged on x [0, -110] at back edge of neck (0, hingeY, hingeZ)
  const lidGroup = new THREE.Group();
  lidGroup.name = 'lid';
  lidGroup.position.set(0, hingeY, hingeZ);

  const lidParts = [];
  const cz = -hingeZ;

  // Stepped vintage screw lid body (10-sided lathe, 120 tris)
  const lidProfile = [
    new THREE.Vector2(0.000, -0.002),
    new THREE.Vector2(0.080, -0.002),
    new THREE.Vector2(0.080, 0.009),
    new THREE.Vector2(0.077, 0.032),
    new THREE.Vector2(0.064, 0.040),
    new THREE.Vector2(0.056, 0.046),
    new THREE.Vector2(0.000, 0.048),
  ];
  const lidBodyGeo = new THREE.LatheGeometry(lidProfile, 10);
  lidBodyGeo.rotateY(Math.PI / 10);
  lidBodyGeo.translate(0, 0, cz);
  lidParts.push(
    paintByHeight(lidBodyGeo, (y) => {
      if (y < 0.009) return lidDark;
      if (y > 0.040 && y < 0.0465) return trimColor;
      if (y >= 0.0465) return lidLight;
      if (y > 0.032) return lidLight;
      return lidColor;
    }),
  );
  lidBodyGeo.dispose();

  // Continuous 10-flute chunky ribbed/knurled grip band seated cleanly within the lid rim height (60 tris)
  lidParts.push(makeKnurlBand(10, 0.0755, 0.0798, 0.0095, 0.0285, cz, lidLight, lidDark));

  // Chunky brass top knob finial (6-sided lathe, 30 tris)
  const knobProfile = [
    new THREE.Vector2(0.018, 0.046),
    new THREE.Vector2(0.013, 0.051),
    new THREE.Vector2(0.022, 0.057),
    new THREE.Vector2(0.000, 0.061),
  ];
  const knobGeo = new THREE.LatheGeometry(knobProfile, 6);
  knobGeo.translate(0, 0, cz);
  lidParts.push(paintByHeight(knobGeo, (y) => (y < 0.052 ? '#c9a24a' : '#e1af0f')));
  knobGeo.dispose();

  // Lid hinge knuckle arm connecting lid collar to pivot at (0, 0, 0)
  const lidKnuckle = new THREE.BoxGeometry(0.020, 0.010, 0.014);
  lidKnuckle.translate(0, 0.004, 0.005);
  pushPart(lidParts, lidKnuckle, darkMetal);

  const lidGeo = mergeGeometries(lidParts, false);
  lidParts.forEach((g) => g.dispose());
  const lidMesh = new THREE.Mesh(lidGeo, sharedMat);
  lidMesh.name = 'lid-mesh';
  lidGroup.add(lidMesh);

  root.add(lidGroup);
  return root;
}

export default createAsset;
