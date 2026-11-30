import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  'door-left': { axis: 'y', range: [0, -100] },
  'door-right': { axis: 'y', range: [0, 100] },
};

export const params = {
  colorway: {
    type: 'choice',
    default: 'walnut',
    options: ['walnut', 'painted-cream', 'navy'],
  },
  case: { type: 'color', default: '#574836' },
  shelves: { type: 'color', default: '#7c6a4e' },
  trim: { type: 'color', default: '#e1af0f' },
};

const COLORWAYS = {
  walnut: {
    case: '#574836',
    shelves: '#7c6a4e',
    trim: '#e1af0f',
  },
  'painted-cream': {
    case: '#f9f5ec',
    shelves: '#7c6a4e',
    trim: '#e1af0f',
  },
  navy: {
    case: '#2a3f8f',
    shelves: '#7c6a4e',
    trim: '#e1af0f',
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

function addBox(list, w, h, d, x, y, z, colorHex) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

function addBezelFrame(list, cx, cy, zBack, outerW, outerH, barW, depth, colorHex) {
  const zCenter = zBack + depth / 2;
  const innerH = outerH - barW * 2;
  addBox(list, outerW, barW, depth, cx, cy + outerH / 2 - barW / 2, zCenter, colorHex);
  addBox(list, outerW, barW, depth, cx, cy - outerH / 2 + barW / 2, zCenter, colorHex);
  addBox(list, barW, innerH, depth, cx - outerW / 2 + barW / 2, cy, zCenter, colorHex);
  addBox(list, barW, innerH, depth, cx + outerW / 2 - barW / 2, cy, zCenter, colorHex);
}

export function createAsset(opts = {}) {
  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const caseColor = opts.case ?? preset.case;
  const shelvesColor = opts.shelves ?? preset.shelves;
  const trimColor = opts.trim ?? preset.trim;

  const trimSecondary =
    trimColor.toLowerCase() === '#e1af0f' ? '#c9a24a' : trimColor;
  const darkFoot = '#211f1d';
  const backInterior = '#33312f';
  const paperCream = '#f9f5ec';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: '#dfeef5',
    transparent: true,
    opacity: 0.25,
    roughness: 0.1,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const root = new THREE.Group();
  root.name = 'curio-cabinet';

  const staticParts = [];

  // --- 1. Four sturdy tapered wooden feet (bottom sits exactly on y = 0) ---
  const footH = 0.095;
  for (const fx of [-0.355, 0.355]) {
    for (const fz of [-0.135, 0.135]) {
      // Dark rubberized pad at y = 0..0.012
      const pad = new THREE.BoxGeometry(0.060, 0.012, 0.060);
      pad.translate(fx, 0.006, fz);
      staticParts.push(paintGeometry(pad, darkFoot));
      pad.dispose();

      // Chunky tapered wooden foot y = 0.012..0.095
      const foot = new THREE.CylinderGeometry(0.036, 0.026, footH - 0.012, 4);
      foot.rotateY(Math.PI / 4);
      foot.translate(fx, 0.012 + (footH - 0.012) / 2, fz);
      staticParts.push(paintGeometry(foot, caseColor));
      foot.dispose();
    }
  }

  // --- 2. Stepped Base Plinth (y = 0.095..0.185) ---
  // Lower base apron
  addBox(staticParts, 0.86, 0.058, 0.40, 0, 0.095 + 0.029, 0, caseColor);
  // Subtle recessed dark shadow trim under the upper plinth ledge
  addBox(staticParts, 0.84, 0.012, 0.388, 0, 0.159, 0, darkFoot);
  // Upper plinth molding ledge
  addBox(staticParts, 0.87, 0.022, 0.406, 0, 0.174, 0, caseColor);

  // --- 3. Main Wooden Case Shell (y = 0.185..1.455) ---
  const caseW = 0.84;
  const caseD = 0.38;
  const wallT = 0.036;
  const bodyBottomY = 0.185;
  const bodyTopY = 1.455;
  const bodyH = bodyTopY - bodyBottomY; // 1.270
  const bodyMidY = (bodyBottomY + bodyTopY) / 2; // 0.820

  // Floor of the interior case (y = 0.185..0.220)
  addBox(staticParts, caseW - wallT * 2, 0.035, caseD - 0.02, 0, 0.2025, -0.005, shelvesColor);
  // Ceiling of the interior case (y = 1.420..1.455)
  addBox(staticParts, caseW - wallT * 2, 0.035, caseD - 0.02, 0, 1.4375, -0.005, caseColor);

  // Left & right side walls
  addBox(staticParts, wallT, bodyH, caseD, -caseW / 2 + wallT / 2, bodyMidY, 0, caseColor);
  addBox(staticParts, wallT, bodyH, caseD, caseW / 2 - wallT / 2, bodyMidY, 0, caseColor);

  // Subtle decorative side frame pilasters for Polyfork-style chamfered depth
  for (const sx of [-1, 1]) {
    addBox(staticParts, 0.010, bodyH - 0.06, 0.044, sx * (caseW / 2 + 0.003), bodyMidY, 0.145, caseColor);
    addBox(staticParts, 0.010, bodyH - 0.06, 0.044, sx * (caseW / 2 + 0.003), bodyMidY, -0.145, caseColor);
  }

  // Back panel (wooden exterior + slightly darker recessed interior liner so curios pop!)
  addBox(staticParts, caseW - wallT * 2, bodyH, 0.024, 0, bodyMidY, -caseD / 2 + 0.012, caseColor);
  addBox(staticParts, caseW - wallT * 2 - 0.012, bodyH - 0.07, 0.008, 0, bodyMidY, -caseD / 2 + 0.028, backInterior);

  // Center vertical mullion / door stop behind where doors meet
  addBox(staticParts, 0.022, bodyH - 0.07, 0.016, 0, bodyMidY, 0.158, caseColor);

  // --- 4. Three Interior Shelves (evenly spaced, lowest above case floor) ---
  // Top shelf surface y = 1.08, Mid shelf y = 0.72, Bottom shelf y = 0.36
  const shelfYs = [1.08, 0.72, 0.36];
  const shelfThick = 0.026;
  const shelfW = caseW - wallT * 2; // 0.768
  const shelfD = 0.305;
  const shelfZ = -0.008; // front edge at +0.1445

  for (const sy of shelfYs) {
    // Main shelf plank
    addBox(staticParts, shelfW, shelfThick, shelfD, 0, sy - shelfThick / 2, shelfZ, shelvesColor);
    // Slightly proud front bullnose/edge strip
    addBox(staticParts, shelfW, shelfThick + 0.004, 0.014, 0, sy - shelfThick / 2, shelfZ + shelfD / 2 + 0.004, shelvesColor);
  }

  // --- 5. Overhanging Classical Cornice on Top (y = 1.455..1.600) ---
  // Lower stepped frieze (holds the brass plate)
  addBox(staticParts, 0.868, 0.088, 0.402, 0, 1.455 + 0.044, 0.004, caseColor);
  // Subtle brass accent fillet band
  addBox(staticParts, 0.876, 0.010, 0.408, 0, 1.546, 0.004, trimSecondary);
  // Wide overhanging top cornice cap (top sits at y = 1.600 m)
  addBox(staticParts, 0.904, 0.049, 0.424, 0, 1.5755, 0.006, caseColor);

  // Brass plate bezel centered on the cornice frieze
  const plateY = 1.500;
  const plateZ = 0.205;
  const plateOuterW = 0.220;
  const plateOuterH = 0.056;
  const plateBar = 0.009;
  addBezelFrame(staticParts, 0, plateY, plateZ - 0.002, plateOuterW, plateOuterH, plateBar, 0.012, trimColor);

  // Tiny brass hinge barrels on the outer front edges of the cabinet
  for (const sx of [-1, 1]) {
    for (const hy of [0.36, 1.28]) {
      const hingeBarrel = new THREE.CylinderGeometry(0.008, 0.008, 0.036, 6);
      hingeBarrel.translate(sx * 0.394, hy, 0.184);
      staticParts.push(paintGeometry(hingeBarrel, trimSecondary));
      hingeBarrel.dispose();
    }
  }

  // Small brass tacks on shelf fronts above each hanging paper tag
  const slotXs = [-0.27, -0.09, 0.09, 0.27];
  const tagFrontZ = shelfZ + shelfD / 2 + 0.013; // +0.1575
  for (const sy of shelfYs) {
    for (const sx of slotXs) {
      addBox(staticParts, 0.010, 0.008, 0.006, sx, sy - 0.006, tagFrontZ, trimSecondary);
    }
  }

  // Merge all static cabinet geometry into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'cabinet-body';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- Named Face: plate-face (on the cornice brass plate) ---
  const plateFace = makeNamedFaceQuad(
    'plate-face',
    plateOuterW - plateBar * 2,
    plateOuterH - plateBar * 2,
    paperCream,
    material
  );
  plateFace.position.set(0, plateY, plateZ + 0.003);
  root.add(plateFace);

  // --- Named Anchors (slot-0..slot-11) & Named Faces (tag-face-0..tag-face-11) ---
  // Top shelf first, left to right
  let slotIdx = 0;
  for (const sy of shelfYs) {
    for (const sx of slotXs) {
      const anchor = new THREE.Group();
      anchor.name = `slot-${slotIdx}`;
      anchor.position.set(sx, sy, shelfZ);
      root.add(anchor);

      const tag = makeNamedFaceQuad(`tag-face-${slotIdx}`, 0.06, 0.03, paperCream, material);
      tag.position.set(sx, sy - 0.025, tagFrontZ + 0.003);
      // Alternate subtle tilt left and right (~4.5 deg)
      tag.rotation.z = (slotIdx % 2 === 0 ? 1 : -1) * THREE.MathUtils.degToRad(4.5);
      root.add(tag);

      slotIdx++;
    }
  }

  // --- Moving Parts: door-left & door-right (glass doors with brass knobs) ---
  const doorH = bodyH - 0.072; // 1.198
  const doorW = (caseW - wallT * 2) / 2 - 0.004; // 0.380
  const doorThick = 0.024;
  const stileW = 0.040;
  const railH = 0.044;
  const doorBottomY = 0.221;
  const doorMidLocalY = doorH / 2;
  const doorHingeZ = 0.178;

  function buildDoor(name, sideSign) {
    // sideSign = -1 for left door (hinge on left edge, door extends +x)
    // sideSign = +1 for right door (hinge on right edge, door extends -x)
    const dir = -sideSign; // +1 for left door, -1 for right door
    const doorGroup = new THREE.Group();
    doorGroup.name = name;
    doorGroup.position.set(sideSign * (caseW / 2 - wallT + 0.002), doorBottomY, doorHingeZ);

    const parts = [];
    const cx = dir * (doorW / 2);

    // Outer stile (at hinge)
    addBox(parts, stileW, doorH, doorThick, dir * (stileW / 2), doorMidLocalY, 0, caseColor);
    // Inner meeting stile
    addBox(parts, stileW, doorH, doorThick, dir * (doorW - stileW / 2), doorMidLocalY, 0, caseColor);
    // Top rail
    addBox(parts, doorW - stileW * 2, railH, doorThick, cx, doorH - railH / 2, 0, caseColor);
    // Bottom rail
    addBox(parts, doorW - stileW * 2, railH, doorThick, cx, railH / 2, 0, caseColor);

    // Small brass knob where the doors meet
    const knobX = dir * (doorW - stileW * 0.52);
    const knobY = doorMidLocalY;
    const stem = new THREE.CylinderGeometry(0.006, 0.007, 0.016, 6);
    stem.rotateX(Math.PI / 2);
    stem.translate(knobX, knobY, doorThick / 2 + 0.007);
    parts.push(paintGeometry(stem, trimSecondary));
    stem.dispose();

    const knob = new THREE.OctahedronGeometry(0.015, 0);
    knob.translate(knobX, knobY, doorThick / 2 + 0.022);
    parts.push(paintGeometry(knob, trimColor));
    knob.dispose();

    const mergedDoor = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    const doorMesh = new THREE.Mesh(mergedDoor, material);
    doorMesh.name = `${name}-frame`;
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;
    doorGroup.add(doorMesh);

    // Translucent glass pane mesh named 'glass' using the second material
    const paneW = doorW - stileW * 2 + 0.006;
    const paneH = doorH - railH * 2 + 0.006;
    const glassGeo = new THREE.PlaneGeometry(paneW, paneH, 1, 1);
    const glassMesh = new THREE.Mesh(glassGeo, glassMaterial);
    glassMesh.name = 'glass';
    glassMesh.position.set(cx, doorMidLocalY, 0);
    doorGroup.add(glassMesh);

    return doorGroup;
  }

  root.add(buildDoor('door-left', -1));
  root.add(buildDoor('door-right', 1));

  return root;
}

export default createAsset;
