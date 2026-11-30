import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  lever: { axis: 'x', range: [0, 70] },
  head: { axis: 'y', range: [0, -0.03], type: 'slide' },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'post-red',
    options: ['post-red', 'navy', 'cream'],
  },
  body: { type: 'color', default: '#b63735' },
  trim: { type: 'color', default: '#e1af0f' },
  base: { type: 'color', default: '#e8e4de' },
  knob: { type: 'color', default: '#211f1d' },
};

const COLORWAYS = {
  'post-red': {
    body: '#b63735',
    trim: '#e1af0f',
    base: '#e8e4de',
    knob: '#211f1d',
  },
  navy: {
    body: '#2a3f8f',
    trim: '#e1af0f',
    base: '#e8e4de',
    knob: '#211f1d',
  },
  cream: {
    body: '#f9f5ec',
    trim: '#b63735',
    base: '#33312f',
    knob: '#211f1d',
  },
};

function makeRoundedRectShape(width, height, radius, cornerSteps = 2) {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w - 0.0005, h - 0.0005);
  const shape = new THREE.Shape();

  const corners = [
    [w - r, -h + r, -Math.PI / 2, 0],
    [w - r, h - r, 0, Math.PI / 2],
    [-w + r, h - r, Math.PI / 2, Math.PI],
    [-w + r, -h + r, Math.PI, (3 * Math.PI) / 2],
  ];

  let first = true;
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= cornerSteps; i++) {
      const a = a0 + ((a1 - a0) * i) / cornerSteps;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (first) {
        shape.moveTo(x, y);
        first = false;
      } else {
        shape.lineTo(x, y);
      }
    }
  }
  shape.closePath();
  return shape;
}

function makeChamferedExtrude(width, height, depth, cornerRadius, bevel, cornerSteps = 1) {
  const innerW = Math.max(0.002, width - bevel * 2);
  const innerH = Math.max(0.002, height - bevel * 2);
  const innerD = Math.max(0.002, depth - bevel * 2);
  const r = Math.max(0.001, cornerRadius - bevel);
  const shape = makeRoundedRectShape(innerW, innerH, r, cornerSteps);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -innerD / 2);
  return geo;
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

function makeNamedFaceQuad(name, width, height, hexColor, material) {
  const geo = new THREE.PlaneGeometry(width, height, 1, 1);
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

function addBezelFrame(addFn, cx, cy, zBack, outerW, outerH, barW, depth, colorHex) {
  const zCenter = zBack + depth / 2;
  const innerH = outerH - barW * 2;

  const top = new THREE.BoxGeometry(outerW, barW, depth);
  top.translate(cx, cy + outerH / 2 - barW / 2, zCenter);
  addFn(top, colorHex);

  const bottom = new THREE.BoxGeometry(outerW, barW, depth);
  bottom.translate(cx, cy - outerH / 2 + barW / 2, zCenter);
  addFn(bottom, colorHex);

  const left = new THREE.BoxGeometry(barW, innerH, depth);
  left.translate(cx - outerW / 2 + barW / 2, cy, zCenter);
  addFn(left, colorHex);

  const right = new THREE.BoxGeometry(barW, innerH, depth);
  right.translate(cx + outerW / 2 - barW / 2, cy, zCenter);
  addFn(right, colorHex);
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const bodyColor = opts.body ?? preset.body;
  const trimColor = opts.trim ?? preset.trim;
  const baseColor = opts.base ?? preset.base;
  const knobColor = opts.knob ?? preset.knob;

  const trimSecondary =
    trimColor.toLowerCase() === '#e1af0f' ? '#c9a24a' : trimColor;
  const darkDetail = '#33312f';
  const darkDeep = '#211f1d';
  const plateTopColor = '#f9f5ec';
  const nameplateColor = '#f9f5ec';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'postmark-machine';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // --- 1. Grounded Stepped Counter Base (bottom sits exactly on y = 0) ---
  // Dark rubberized lower plinth rim at y = 0..0.012 (clean, grounded like house-style.png)
  const plinthH = 0.012;
  const plinthGeo = makeChamferedExtrude(0.354, 0.326, plinthH, 0.032, 0, 1);
  plinthGeo.rotateX(Math.PI / 2);
  plinthGeo.translate(0, plinthH / 2, 0);
  addStatic(plinthGeo, darkDeep);

  // Main wide chamfered counter base sitting on the dark plinth: y = 0.010..0.056
  const baseH = 0.046;
  const baseTopY = 0.056;
  const baseGeo = makeChamferedExtrude(0.378, 0.350, baseH, 0.036, 0.010, 1);
  baseGeo.rotateX(Math.PI / 2);
  baseGeo.translate(0, baseTopY - baseH / 2, 0);
  addStatic(baseGeo, baseColor);

  // Front accent strip on base apron
  const apronGeo = new THREE.BoxGeometry(0.22, 0.012, 0.005);
  apronGeo.translate(0, 0.033, 0.175);
  addStatic(apronGeo, darkDetail);

  // Flat empty postcard plate on the front of the base: 0.18 m x 0.12 m, top at y = 0.064 m
  const plateTopY = 0.064;
  const plateZ = 0.098;
  const plateH = 0.008;

  // Dark recessed border bed under the postcard plate
  const plateBedGeo = new THREE.BoxGeometry(0.204, 0.005, 0.138);
  plateBedGeo.translate(0, baseTopY + 0.0025, plateZ);
  addStatic(plateBedGeo, darkDetail);

  // Flat postcard stamping plate (empty; game places postcard here)
  const platePadGeo = new THREE.BoxGeometry(0.18, plateH, 0.12);
  platePadGeo.translate(0, plateTopY - plateH / 2, plateZ);
  addStatic(platePadGeo, plateTopColor);

  // Brass postcard alignment rails along the left & rear edges of the plate
  const leftGuide = new THREE.BoxGeometry(0.008, 0.006, 0.126);
  leftGuide.translate(-0.096, plateTopY + 0.001, plateZ);
  addStatic(leftGuide, trimSecondary);

  const rearGuide = new THREE.BoxGeometry(0.196, 0.006, 0.008);
  rearGuide.translate(0, plateTopY + 0.001, plateZ - 0.064);
  addStatic(rearGuide, trimSecondary);

  // --- 2. Sculpted Vintage Cast-Iron Upright Body ---
  // Sits on rear portion of base, y = 0.054 to 0.426 (0.372 m tall)
  const bodyW = 0.304;
  const bodyH = 0.372;
  const bodyD = 0.192;
  const bodyCenterY = 0.054 + bodyH / 2; // 0.240
  const bodyCenterZ = -0.062;
  const bodyFrontZ = bodyCenterZ + bodyD / 2; // +0.034

  const bodyGeo = makeChamferedExtrude(bodyW, bodyH, bodyD, 0.050, 0.018, 2);
  bodyGeo.translate(0, bodyCenterY, bodyCenterZ);
  addStatic(bodyGeo, bodyColor);

  // Contour-matched brass base skirt collar (rotates around Y to match body X/Z footprint cleanly)
  const skirtGeo = makeChamferedExtrude(bodyW + 0.012, bodyD + 0.012, 0.022, 0.024, 0, 1);
  skirtGeo.rotateX(Math.PI / 2);
  skirtGeo.translate(0, 0.065, bodyCenterZ);
  addStatic(skirtGeo, trimSecondary);

  // Contour-matched wrap-around brass waist belt (hugs body X/Z footprint cleanly with chamfered corners!)
  const beltGeo = makeChamferedExtrude(bodyW + 0.010, bodyD + 0.010, 0.014, 0.022, 0, 1);
  beltGeo.rotateX(Math.PI / 2);
  beltGeo.translate(0, 0.298, bodyCenterZ);
  addStatic(beltGeo, trimColor);

  // Crowned top brass cap with stepped dark finial & brass oil-cap pin
  const crownGeo = makeChamferedExtrude(0.196, 0.120, 0.018, 0.020, 0, 1);
  crownGeo.rotateX(Math.PI / 2);
  crownGeo.translate(0, 0.432, bodyCenterZ);
  addStatic(crownGeo, trimColor);

  const capFinial = new THREE.CylinderGeometry(0.018, 0.024, 0.014, 6);
  capFinial.translate(0, 0.448, bodyCenterZ);
  addStatic(capFinial, darkDetail);

  // Recessed dark service plate + vent rib on the back (-z) for 360° polish
  const backPanel = new THREE.BoxGeometry(0.184, 0.156, 0.008);
  backPanel.translate(0, 0.182, bodyCenterZ - bodyD / 2 - 0.002);
  addStatic(backPanel, darkDetail);

  const backTrim = new THREE.BoxGeometry(0.140, 0.010, 0.006);
  backTrim.translate(0, 0.236, bodyCenterZ - bodyD / 2 - 0.006);
  addStatic(backTrim, trimSecondary);

  // --- 3. Cantilevered Press Throat & Plunger Housing ---
  // Upper sloped/stepped casting arm overhanging the postcard plate
  const throatUpper = makeChamferedExtrude(0.132, 0.062, 0.114, 0.016, 0.007, 1);
  throatUpper.translate(0, 0.244, 0.068);
  addStatic(throatUpper, bodyColor);

  // Brass front cap plate on the press throat for vintage mechanical character
  const throatCap = new THREE.BoxGeometry(0.088, 0.026, 0.008);
  throatCap.translate(0, 0.246, 0.124);
  addStatic(throatCap, trimSecondary);

  // Dark underside mechanical housing plate + brass plunger guide bushing
  const throatUnder = new THREE.BoxGeometry(0.108, 0.014, 0.094);
  throatUnder.translate(0, 0.208, 0.072);
  addStatic(throatUnder, darkDetail);

  const guideCollarGeo = new THREE.CylinderGeometry(0.024, 0.030, 0.024, 6);
  guideCollarGeo.translate(0, 0.194, plateZ);
  addStatic(guideCollarGeo, trimColor);

  // --- 4. Recessed Brass Nameplate Frame (high on front of body) ---
  const npY = 0.356;
  const npOuterW = 0.196;
  const npOuterH = 0.060;
  const npBar = 0.011;
  addBezelFrame(addStatic, 0, npY, bodyFrontZ - 0.001, npOuterW, npOuterH, npBar, 0.012, trimColor);

  // --- 5. Mechanical Side Hardware (Hinge Escutcheon on +x, Ink Dial on -x) ---
  const hingeY = 0.228;
  const hingeZ = bodyCenterZ + 0.010; // -0.052
  const bodyRightX = bodyW / 2; // 0.152

  // Escutcheon backing plate on right wall
  const escutcheon = new THREE.BoxGeometry(0.010, 0.096, 0.076);
  escutcheon.translate(bodyRightX + 0.002, hingeY, hingeZ);
  addStatic(escutcheon, darkDetail);

  // Brass bearing boss protruding from escutcheon
  const bossGeo = new THREE.CylinderGeometry(0.028, 0.034, 0.026, 6);
  bossGeo.rotateZ(-Math.PI / 2);
  bossGeo.translate(bodyRightX + 0.018, hingeY, hingeZ);
  addStatic(bossGeo, trimSecondary);

  // Left-side (-x) mechanical ink-pad adjustment dial
  const leftDialBase = new THREE.CylinderGeometry(0.026, 0.030, 0.014, 6);
  leftDialBase.rotateZ(Math.PI / 2);
  leftDialBase.translate(-bodyRightX - 0.004, hingeY, hingeZ);
  addStatic(leftDialBase, trimSecondary);

  const leftDialKnob = new THREE.CylinderGeometry(0.016, 0.018, 0.014, 6);
  leftDialKnob.rotateZ(Math.PI / 2);
  leftDialKnob.translate(-bodyRightX - 0.016, hingeY, hingeZ);
  addStatic(leftDialKnob, darkDetail);

  // Merge all static geometry into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'body';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- Named face: nameplate-face (single flat quad recessed inside brass bezel, UVs 0..1) ---
  const nameplateFace = makeNamedFaceQuad(
    'nameplate-face',
    npOuterW - npBar * 2,
    npOuterH - npBar * 2,
    nameplateColor,
    material
  );
  nameplateFace.position.set(0, npY, bodyFrontZ + 0.003);
  root.add(nameplateFace);

  // --- Moving part 1: lever ---
  // Hinge on right side (+x) about halfway up. Axis x, range [0, 70] deg.
  // At 0 upright; at +70 pulled forward and down toward +z.
  const leverGroup = new THREE.Group();
  leverGroup.name = 'lever';
  const hingeX = bodyRightX + 0.044; // 0.196
  leverGroup.position.set(hingeX, hingeY, hingeZ);

  const leverParts = [];
  const addLever = (geo, colorHex) => {
    leverParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Rotating dark pivot hub + brass end-cap bolt
  const hubGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.028, 6);
  hubGeo.rotateZ(Math.PI / 2);
  hubGeo.translate(-0.002, 0, 0);
  addLever(hubGeo, darkDetail);

  const hubCap = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 6);
  hubCap.rotateZ(Math.PI / 2);
  hubCap.translate(0.014, 0, 0);
  addLever(hubCap, trimColor);

  // Tapered brass lever shaft standing straight up (+y)
  const armLen = 0.222;
  const armGeo = new THREE.CylinderGeometry(0.010, 0.015, armLen, 6);
  armGeo.translate(0.004, armLen / 2, 0);
  addLever(armGeo, trimColor);

  // Stepped ferrule collar right beneath the knob
  const knobCollarGeo = new THREE.CylinderGeometry(0.020, 0.013, 0.016, 6);
  knobCollarGeo.translate(0.004, armLen - 0.002, 0);
  addLever(knobCollarGeo, trimSecondary);

  // Generous chunky low-poly dark ball knob on top (octahedron detail=1 -> 32 tris)
  // Top of knob sits at hingeY + 0.241 + 0.034 = 0.503 m
  const knobRadius = 0.034;
  const knobGeo = new THREE.OctahedronGeometry(knobRadius, 1);
  knobGeo.translate(0.004, armLen + knobRadius * 0.56, 0);
  addLever(knobGeo, knobColor);

  const mergedLever = mergeGeometries(leverParts, false);
  leverParts.forEach((g) => g.dispose());
  const leverMesh = new THREE.Mesh(mergedLever, material);
  leverMesh.name = 'lever-mesh';
  leverMesh.castShadow = true;
  leverMesh.receiveShadow = true;
  leverGroup.add(leverMesh);
  root.add(leverGroup);

  // --- Moving part 2: head (slide along y, range [0, -0.03] m) ---
  // Origin at (0, 0, 0) so setting head.position.y directly in [0, -0.03] moves it cleanly.
  // At rest (y = 0), bottom of stamp head is at plateTopY + 0.03 = 0.094 m.
  // At y = -0.03, bottom meets plateTopY = 0.064 m flush without passing through.
  const headGroup = new THREE.Group();
  headGroup.name = 'head';

  const headParts = [];
  const addHead = (geo, colorHex) => {
    headParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  const headBottomY = plateTopY + 0.03; // 0.094 m

  // Rubber/dark stamp die pad at bottom of head
  const stampPadH = 0.010;
  const stampPadGeo = new THREE.BoxGeometry(0.098, stampPadH, 0.072);
  stampPadGeo.translate(0, headBottomY + stampPadH / 2, plateZ);
  addHead(stampPadGeo, knobColor);

  // Stepped brass die-holder rim right above the rubber pad
  const dieRim = new THREE.BoxGeometry(0.112, 0.008, 0.084);
  dieRim.translate(0, headBottomY + stampPadH + 0.004, plateZ);
  addHead(dieRim, trimSecondary);

  // Chunky main stamp head housing block
  const stampBlockH = 0.048;
  const stampBlockGeo = makeChamferedExtrude(0.118, stampBlockH, 0.090, 0.016, 0.007, 1);
  stampBlockGeo.translate(0, headBottomY + stampPadH + 0.006 + stampBlockH / 2, plateZ);
  addHead(stampBlockGeo, darkDetail);

  // Brass accent band near top of the stamp head
  const headBandGeo = new THREE.BoxGeometry(0.122, 0.009, 0.094);
  headBandGeo.translate(0, headBottomY + stampPadH + 0.042, plateZ);
  addHead(headBandGeo, trimColor);

  // Vertical plunger shaft with a return-spring collar extending up into the overhanging throat
  const shaftGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.095, 6);
  shaftGeo.translate(0, 0.200, plateZ);
  addHead(shaftGeo, trimSecondary);

  const springRing = new THREE.CylinderGeometry(0.021, 0.021, 0.009, 6);
  springRing.translate(0, 0.168, plateZ);
  addHead(springRing, darkDetail);

  const mergedHead = mergeGeometries(headParts, false);
  headParts.forEach((g) => g.dispose());
  const headMesh = new THREE.Mesh(mergedHead, material);
  headMesh.name = 'head-mesh';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);
  root.add(headGroup);

  return root;
}

export default createAsset;
