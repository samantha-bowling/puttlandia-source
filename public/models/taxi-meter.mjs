import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  flag: { axis: 'z', range: [0, -90] },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'cab-yellow',
    options: ['cab-yellow', 'black', 'cream'],
  },
  case: { type: 'color', default: '#e8a825' },
  trim: { type: 'color', default: '#211f1d' },
  flag: { type: 'color', default: '#f9f5ec' },
  bracket: { type: 'color', default: '#33312f' },
};

const COLORWAYS = {
  'cab-yellow': {
    case: '#e8a825',
    trim: '#211f1d',
    flag: '#f9f5ec',
    bracket: '#33312f',
  },
  black: {
    case: '#211f1d',
    trim: '#e8e4de',
    flag: '#b63735',
    bracket: '#33312f',
  },
  cream: {
    case: '#f9f5ec',
    trim: '#33312f',
    flag: '#b63735',
    bracket: '#33312f',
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
  const caseColor = opts.case ?? preset.case;
  const trimColor = opts.trim ?? preset.trim;
  const flagColor = opts.flag ?? preset.flag;
  const bracketColor = opts.bracket ?? preset.bracket;

  const armColor = '#33312f';
  const brassAccent = '#c9a24a';
  const buttonRed = '#b63735';
  const windowFaceColor = '#f9f5ec';
  const drumFaceColor = '#e8e4de';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'taxi-meter';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // --- 1. Stepped Cast Mounting Bracket (bottom sits exactly on y = 0) ---
  const footH = 0.010;
  const footGeo = makeChamferedExtrude(0.114, 0.084, footH, 0.014, 0.002, 1);
  footGeo.rotateX(Math.PI / 2);
  footGeo.translate(0, footH / 2, 0);
  addStatic(footGeo, bracketColor);

  // Two brass mounting bolts on the foot flange
  for (const bx of [-0.044, 0.044]) {
    const bolt = new THREE.CylinderGeometry(0.006, 0.006, 0.005, 6);
    bolt.translate(bx, footH + 0.002, 0);
    addStatic(bolt, brassAccent);
  }

  // Tapered pedestal neck + brass locking ring + upper mounting collar
  const neckH = 0.022;
  const neckGeo = new THREE.CylinderGeometry(0.030, 0.036, neckH, 6);
  neckGeo.translate(0, footH + neckH / 2 - 0.001, 0);
  addStatic(neckGeo, bracketColor);

  const neckRing = new THREE.CylinderGeometry(0.037, 0.037, 0.005, 6);
  neckRing.translate(0, 0.020, 0);
  addStatic(neckRing, brassAccent);

  const upperCollar = new THREE.BoxGeometry(0.088, 0.008, 0.068);
  upperCollar.translate(0, 0.031, 0);
  addStatic(upperCollar, trimColor);

  // --- 2. Sculpted Two-Tone Mechanical Meter Case ---
  // Spans y = 0.032 to 0.196 (height 0.164), width 0.216, depth 0.132
  const caseW = 0.216;
  const caseH = 0.164;
  const caseD = 0.132;
  const caseBottomY = 0.032;
  const caseCenterY = caseBottomY + caseH / 2; // 0.114
  const caseTopY = caseBottomY + caseH; // 0.196
  const caseFrontZ = caseD / 2; // +0.066

  // Main front cast shell (front two-thirds, cornerSteps = 2)
  const frontShellD = 0.094;
  const frontShellZ = caseFrontZ - frontShellD / 2; // +0.019
  const caseGeo = makeChamferedExtrude(caseW, caseH, frontShellD, 0.026, 0.012, 2);
  caseGeo.translate(0, caseCenterY, frontShellZ);
  addStatic(caseGeo, caseColor);

  // Contour-matched contrasting stepped rear housing clamshell (cornerSteps = 2)
  const rearShellD = 0.044;
  const rearShellZ = -caseFrontZ + rearShellD / 2; // -0.044
  const rearGeo = makeChamferedExtrude(caseW - 0.012, caseH - 0.012, rearShellD, 0.024, 0.008, 2);
  rearGeo.translate(0, caseCenterY, rearShellZ);
  addStatic(rearGeo, bracketColor);

  // Contour-matched wrap-around trim seam (bevel = 0, cornerSteps = 2 -> crisp machined joint!)
  const seamGeo = makeChamferedExtrude(caseW - 0.006, caseH - 0.006, 0.008, 0.025, 0, 2);
  seamGeo.translate(0, caseCenterY, -0.025);
  addStatic(seamGeo, trimColor);

  // Subtle rear louver ribs on the back (-z) for 360° polish
  for (const ly of [0.094, 0.114, 0.134]) {
    const rib = new THREE.BoxGeometry(0.112, 0.007, 0.005);
    rib.translate(0, ly, -caseFrontZ - 0.002);
    addStatic(rib, trimColor);
  }

  // --- 3. Deeply Recessed Front Bezels, Flush Sun Visor & Tactile Buttons ---
  // Upper status window bezel (FOR HIRE / HIRED / OFF DUTY)
  const winY = 0.150;
  const winOuterW = 0.172;
  const winOuterH = 0.050;
  const winBar = 0.008;
  addBezelFrame(addStatic, 0, winY, caseFrontZ - 0.001, winOuterW, winOuterH, winBar, 0.011, trimColor);

  // Clean flush sun-visor hood integrated cleanly across the top of the status window bezel
  const visorGeo = new THREE.BoxGeometry(winOuterW, 0.007, 0.015);
  visorGeo.translate(0, winY + winOuterH / 2 - 0.001, caseFrontZ + 0.007);
  addStatic(visorGeo, trimColor);

  // Crisp brass horizontal divider strip between window and drum recess
  const dividerGeo = new THREE.BoxGeometry(0.162, 0.005, 0.006);
  dividerGeo.translate(0, 0.119, caseFrontZ + 0.002);
  addStatic(dividerGeo, brassAccent);

  // Lower drum recess bezel
  const drumY = 0.092;
  const drumOuterW = 0.160;
  const drumOuterH = 0.038;
  const drumBar = 0.008;
  addBezelFrame(addStatic, 0, drumY, caseFrontZ - 0.001, drumOuterW, drumOuterH, drumBar, 0.010, trimColor);

  // Mechanical control strip cleanly positioned above the bottom chamfer with 2 tactile buttons
  const btnStrip = new THREE.BoxGeometry(0.116, 0.015, 0.007);
  btnStrip.translate(0, 0.058, caseFrontZ + 0.002);
  addStatic(btnStrip, trimColor);

  const btnLeft = new THREE.BoxGeometry(0.030, 0.009, 0.009);
  btnLeft.translate(-0.025, 0.058, caseFrontZ + 0.006);
  addStatic(btnLeft, buttonRed);

  const btnRight = new THREE.BoxGeometry(0.030, 0.009, 0.009);
  btnRight.translate(0.025, 0.058, caseFrontZ + 0.006);
  addStatic(btnRight, brassAccent);

  // --- 4. Right-Side (+x) Knurled Mechanical Reset Knob ---
  const sideBoss = new THREE.CylinderGeometry(0.015, 0.018, 0.010, 6);
  sideBoss.rotateZ(-Math.PI / 2);
  sideBoss.translate(caseW / 2 + 0.003, 0.112, 0.014);
  addStatic(sideBoss, bracketColor);

  const sideKnob = new THREE.CylinderGeometry(0.012, 0.012, 0.014, 6);
  sideKnob.rotateZ(-Math.PI / 2);
  sideKnob.translate(caseW / 2 + 0.013, 0.112, 0.014);
  addStatic(sideKnob, brassAccent);

  // --- 5. Top-Left Flag Mount Pedestal & Right-Side Rest Bumper ---
  const hingeX = -0.072;
  const hingeY = 0.210;

  // Sculpted mounting pedestal below the pivot barrel
  const mountBase = new THREE.BoxGeometry(0.030, 0.008, 0.032);
  mountBase.translate(hingeX, caseTopY + 0.002, 0.010);
  addStatic(mountBase, bracketColor);

  const mountCradle = new THREE.BoxGeometry(0.022, 0.010, 0.024);
  mountCradle.translate(hingeX, caseTopY + 0.009, 0.010);
  addStatic(mountCradle, trimColor);

  // Small rubber bumper stop on the right side of the case top where the flag rests
  const stopGeo = new THREE.BoxGeometry(0.020, 0.005, 0.020);
  stopGeo.translate(0.046, caseTopY + 0.002, 0.010);
  addStatic(stopGeo, bracketColor);

  // Merge all static geometry into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'case';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- Named faces (each its own flat quad mesh, UVs 0..1, shared material) ---
  const windowFace = makeNamedFaceQuad(
    'window-face',
    winOuterW - winBar * 2,
    winOuterH - winBar * 2,
    windowFaceColor,
    material
  );
  windowFace.position.set(0, winY, caseFrontZ + 0.002);
  root.add(windowFace);

  const drumFace = makeNamedFaceQuad(
    'drum-face',
    drumOuterW - drumBar * 2,
    drumOuterH - drumBar * 2,
    drumFaceColor,
    material
  );
  drumFace.position.set(0, drumY, caseFrontZ + 0.002);
  root.add(drumFace);

  // --- Moving part: flag ---
  // Rises from top-left (-x). Hinge at base, just above case top.
  // Axis z, range [0, -90] deg. At 0 upright; at -90 flat pointing +x.
  // Flag plate is on the outer (-x) side of the arm near its top, so at -90
  // it ends up on top of the horizontal arm, clear of the case.
  const flagGroup = new THREE.Group();
  flagGroup.name = 'flag';
  flagGroup.position.set(hingeX, hingeY, 0.010);

  const flagParts = [];
  const addFlag = (geo, colorHex) => {
    flagParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  // Hinge pivot barrel along Z with a brass axle pin
  const pivotGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.024, 6);
  pivotGeo.rotateX(Math.PI / 2);
  addFlag(pivotGeo, trimColor);

  const axlePin = new THREE.CylinderGeometry(0.005, 0.005, 0.030, 6);
  axlePin.rotateX(Math.PI / 2);
  addFlag(axlePin, brassAccent);

  // Vertical flag arm: y = 0 to 0.090 (world y = 0.210 to 0.300)
  // Thickness in x is 0.012 (-0.006..+0.006), so at -90 deg its bottom is at y = 0.204 > caseTopY (0.196)
  const armH = 0.090;
  const armGeo = new THREE.BoxGeometry(0.012, armH, 0.014);
  armGeo.translate(0, armH / 2, 0);
  addFlag(armGeo, armColor);

  // Brass collar cuff just above the pivot + brass finial tip on top of the arm
  const armCuff = new THREE.BoxGeometry(0.016, 0.010, 0.017);
  armCuff.translate(0, 0.017, 0);
  addFlag(armCuff, brassAccent);

  const armTip = new THREE.BoxGeometry(0.014, 0.006, 0.016);
  armTip.translate(0, armH - 0.001, 0);
  addFlag(armTip, brassAccent);

  // Flag plate fixed to the outer (-x) side of the arm near its top, facing front (+z)
  const plateW = 0.048;
  const plateH = 0.046;
  const plateD = 0.010;
  const plateGeo = makeChamferedExtrude(plateW, plateH, plateD, 0.007, 0.002, 1);
  plateGeo.translate(-0.006 - plateW / 2 + 0.002, armH - plateH / 2 - 0.004, 0);
  addFlag(plateGeo, flagColor);

  // Dark clamp strip attaching the flag plate to the arm
  const clampGeo = new THREE.BoxGeometry(0.006, plateH - 0.010, 0.013);
  clampGeo.translate(-0.007, armH - plateH / 2 - 0.004, 0);
  addFlag(clampGeo, trimColor);

  const mergedFlag = mergeGeometries(flagParts, false);
  flagParts.forEach((g) => g.dispose());
  const flagMesh = new THREE.Mesh(mergedFlag, material);
  flagMesh.name = 'flag-mesh';
  flagMesh.castShadow = true;
  flagMesh.receiveShadow = true;
  flagGroup.add(flagMesh);
  root.add(flagGroup);

  return root;
}

export default createAsset;
