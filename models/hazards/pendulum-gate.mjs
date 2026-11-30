import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  pendulum: { axis: 'z', range: [-40, 40] },
  hour: { axis: 'z', range: [0, 360] },
  minute: { axis: 'z', range: [0, 360] },
  cuckoo: { axis: 'z', range: [0, 0.35], type: 'slide' },
  'cuckoo-door': { axis: 'y', range: [0, -100] },
};

export const params = {
  span: { type: 'number', default: 6.4, min: 5.4, max: 7.2 },
  colorway: {
    type: 'choice',
    default: 'town-hall',
    options: ['town-hall', 'clockwork', 'haunted'],
  },
  posts: { type: 'color', default: '#574836' },
  housing: { type: 'color', default: '#574836' },
  dial: { type: 'color', default: '#f9f5ec' },
  bob: { type: 'color', default: '#e1af0f' },
  cap: { type: 'color', default: '#b63735' },
};

const COLORWAYS = {
  'town-hall': {
    posts: '#574836',
    housing: '#574836',
    dial: '#f9f5ec',
    bob: '#e1af0f',
    cap: '#b63735',
  },
  clockwork: {
    posts: '#2a3f8f',
    housing: '#e1af0f',
    dial: '#f9f5ec',
    bob: '#e1af0f',
    cap: '#f9f5ec',
  },
  haunted: {
    posts: '#9a8cc4',
    housing: '#33312f',
    dial: '#e8e4de',
    bob: '#f9f5ec',
    cap: '#211f1d',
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

function makeRingBezelGeo(innerR, outerR, depth, segments = 10) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
}

function makeOpenBackBox(w, h, d) {
  // 5-face box (front + 4 sides, omitting hidden -z back face) = 10 triangles
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const verts = [
    // Front (+z)
    -hw, -hh, hd,  hw, -hh, hd,  hw, hh, hd,
    -hw, -hh, hd,  hw, hh, hd,  -hw, hh, hd,
    // Top (+y)
    -hw, hh, hd,  hw, hh, hd,  hw, hh, -hd,
    -hw, hh, hd,  hw, hh, -hd,  -hw, hh, -hd,
    // Bottom (-y)
    -hw, -hh, -hd,  hw, -hh, -hd,  hw, -hh, hd,
    -hw, -hh, -hd,  hw, -hh, hd,  -hw, -hh, hd,
    // Right (+x)
    hw, -hh, hd,  hw, -hh, -hd,  hw, hh, -hd,
    hw, -hh, hd,  hw, hh, -hd,  hw, hh, hd,
    // Left (-x)
    -hw, -hh, -hd,  -hw, -hh, hd,  -hw, hh, hd,
    -hw, -hh, -hd,  -hw, hh, hd,  -hw, hh, -hd,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

function addFlushInnerBox(addFn, side, halfSpan, w, h, d, yCenter, colorHex) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const cx = side * (halfSpan + w / 2);
  geo.translate(cx, yCenter, 0);
  addFn(geo, colorHex);
}

export function createAsset(opts = {}) {
  const rawSpan = opts.span ?? params.span.default;
  const span = Math.min(params.span.max, Math.max(params.span.min, Number(rawSpan) || params.span.default));

  const preset = COLORWAYS[opts.colorway] || COLORWAYS[params.colorway.default];
  const postsColor = opts.posts ?? preset.posts;
  const housingColor = opts.housing ?? preset.housing;
  const dialColor = opts.dial ?? preset.dial;
  const bobColor = opts.bob ?? preset.bob;
  const capColor = opts.cap ?? preset.cap;

  const darkDeep = '#211f1d';
  const darkDetail = '#33312f';
  const brassPrimary = '#e1af0f';
  const brassTrim = '#c9a24a';
  const birdBodyColor = '#7fb0cf';
  const birdBeakColor = '#e8a825';

  const postsLight = new THREE.Color(postsColor).lerp(new THREE.Color('#7c6a4e'), 0.32).getStyle();
  const postsShade = new THREE.Color(postsColor).multiplyScalar(0.78).getStyle();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'pendulum-gate';

  const staticParts = [];
  const addStatic = (geo, colorHex) => {
    staticParts.push(paintGeometry(geo, colorHex));
    geo.dispose();
  };

  const halfSpan = span / 2;
  const postW = 0.60;
  const postD = 0.60;
  const beamBottomY = 3.60;
  const beamH = 0.40;
  const beamTopY = beamBottomY + beamH; // 4.00
  const beamD = 0.68;

  // --- 1. Two Grandfather Clock-Case Columns (0.6 x 0.6, inner faces exactly span apart) ---
  for (const side of [-1, 1]) {
    const postCx = side * (halfSpan + postW / 2);

    // Grounded stepped plinth at y = 0..0.14 (dark rim) + 0.14..0.44 (walnut plinth)
    addFlushInnerBox(addStatic, side, halfSpan, 0.72, 0.14, 0.76, 0.07, darkDetail);
    addFlushInnerBox(addStatic, side, halfSpan, 0.66, 0.30, 0.68, 0.29, postsShade);

    // Main column shaft (y = 0.44..3.32) slightly inset by 0.03 on the lane-facing side
    // so front/back stiles frame a hollow-looking dark inset panel facing the lane
    const shaftH = 2.88;
    const shaftY = 0.44 + shaftH / 2;
    const shaftMain = new THREE.BoxGeometry(postW - 0.03, shaftH, postD);
    shaftMain.translate(side * (halfSpan + 0.03 + (postW - 0.03) / 2), shaftY, 0);
    addStatic(shaftMain, postsColor);

    // Front & rear lane-facing vertical stiles flush at ±halfSpan
    for (const sz of [postD / 2 - 0.06, -postD / 2 + 0.06]) {
      const stile = new THREE.BoxGeometry(0.03, shaftH, 0.12);
      stile.translate(side * (halfSpan + 0.015), shaftY, sz);
      addStatic(stile, postsColor);
    }

    // Hollow-looking dark inset panel on the lane-facing side
    const insetPanel = new THREE.BoxGeometry(0.02, shaftH - 0.28, postD - 0.26);
    insetPanel.translate(side * (halfSpan + 0.025), shaftY, 0);
    addStatic(insetPanel, darkDeep);

    // Raised clock-case panel on front (+z) and matching rear panel (-z)
    const frontPanel = makeOpenBackBox(0.38, 2.30, 0.045);
    frontPanel.translate(postCx, shaftY, postD / 2 + 0.02);
    addStatic(frontPanel, postsLight);

    const rearPanel = new THREE.BoxGeometry(0.38, 2.30, 0.04);
    rearPanel.translate(postCx, shaftY, -postD / 2 - 0.015);
    addStatic(rearPanel, postsShade);

    // Brass trim bands & carved stepped capital (y = 3.32..3.60)
    addFlushInnerBox(addStatic, side, halfSpan, 0.65, 0.08, 0.66, 3.36, brassTrim);
    addFlushInnerBox(addStatic, side, halfSpan, 0.70, 0.20, 0.72, 3.50, postsShade);
  }

  // --- 2. Arched Lintel Beam with Scalloped Fretwork Underside ---
  const beamTotalW = span + postW * 2 + 0.20;

  // Main upper lintel beam (y = 3.68..4.00)
  const mainBeam = new THREE.BoxGeometry(beamTotalW, 0.32, beamD);
  mainBeam.translate(0, 3.84, 0);
  addStatic(mainBeam, postsColor);

  // Molded cornice cap along top of beam (y = 4.00..4.08)
  const cornice = new THREE.BoxGeometry(beamTotalW + 0.12, 0.08, beamD + 0.08);
  cornice.translate(0, beamTopY + 0.04, 0);
  addStatic(cornice, brassTrim);

  // Arched fretwork apron along the underside of the lintel (y = 3.60..3.68, keeps y < 3.60 open)
  // Built as a single scalloped ExtrudeGeometry profile spanning left & right of center
  const scallopSpan = span - 0.08;
  const scallopCount = 6;
  const scallopW = scallopSpan / scallopCount;
  const fretShape = new THREE.Shape();
  fretShape.moveTo(-scallopSpan / 2, 3.69);
  fretShape.lineTo(scallopSpan / 2, 3.69);
  fretShape.lineTo(scallopSpan / 2, 3.60);
  for (let i = scallopCount - 1; i >= 0; i--) {
    const x1 = -scallopSpan / 2 + (i + 1) * scallopW;
    const x0 = -scallopSpan / 2 + i * scallopW;
    const xm = (x0 + x1) / 2;
    fretShape.lineTo(xm, 3.655);
    fretShape.lineTo(x0, 3.60);
  }
  fretShape.closePath();

  const fretGeo = new THREE.ExtrudeGeometry(fretShape, {
    depth: 0.12,
    bevelEnabled: false,
    steps: 1,
  });
  fretGeo.translate(0, 0, beamD / 2 - 0.11);
  addStatic(fretGeo, brassPrimary);

  // --- 3. Central Grandfather Clock Hood (~1.8 wide x 1.4 tall x 0.9 deep) ---
  const houseW = 1.80;
  const houseH = 1.32;
  const houseD = 0.90;
  const houseBottomY = 3.62;
  const houseTopY = houseBottomY + houseH; // 4.94
  const houseFrontZ = houseD / 2; // +0.45
  const houseBackZ = -houseD / 2; // -0.45

  const hoodBox = new THREE.BoxGeometry(houseW, houseH, houseD);
  hoodBox.translate(0, houseBottomY + houseH / 2, 0);
  addStatic(hoodBox, housingColor);

  // Hood base molding & upper cornice trim
  const hoodBaseTrim = new THREE.BoxGeometry(houseW + 0.10, 0.07, houseD + 0.08);
  hoodBaseTrim.translate(0, houseBottomY + 0.035, 0);
  addStatic(hoodBaseTrim, brassTrim);

  const hoodTopTrim = new THREE.BoxGeometry(houseW + 0.14, 0.07, houseD + 0.10);
  hoodTopTrim.translate(0, houseTopY - 0.02, 0);
  addStatic(hoodTopTrim, brassTrim);

  // Rear service inspection plate on back of hood (-z) for 360° polish
  const rearPlate = new THREE.BoxGeometry(1.10, 0.86, 0.04);
  rearPlate.translate(0, houseBottomY + houseH / 2, houseBackZ - 0.02);
  addStatic(rearPlate, darkDetail);

  const rearBar = new THREE.BoxGeometry(1.16, 0.08, 0.055);
  rearBar.translate(0, houseBottomY + houseH / 2, houseBackZ - 0.03);
  addStatic(rearBar, brassTrim);

  // --- 4. Broken-Pediment Top with Two Scrolls & Brass Finial ---
  // Two symmetric sloped pediment wings rising toward center gap [-0.28, +0.28]
  for (const side of [-1, 1]) {
    const pedShape = new THREE.Shape();
    pedShape.moveTo(side * 0.98, 0);
    pedShape.lineTo(side * 0.28, 0.34);
    pedShape.lineTo(side * 0.28, 0.22);
    pedShape.lineTo(side * 0.98, -0.06);
    pedShape.closePath();

    const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
      depth: houseD + 0.06,
      bevelEnabled: false,
      steps: 1,
    });
    pedGeo.translate(0, houseTopY + 0.02, -(houseD + 0.06) / 2);
    addStatic(pedGeo, capColor);

    // Scroll curl perched at the inner top of each broken pediment wing
    const scroll = new THREE.CylinderGeometry(0.11, 0.11, houseD + 0.04, 6);
    scroll.rotateX(Math.PI / 2);
    scroll.translate(side * 0.30, houseTopY + 0.30, 0);
    addStatic(scroll, brassTrim);
  }

  // Central brass finial standing in the broken-pediment gap (reaches ~5.42)
  const finialBase = new THREE.BoxGeometry(0.24, 0.14, 0.24);
  finialBase.translate(0, houseTopY + 0.08, 0);
  addStatic(finialBase, capColor);

  const finialSpire = new THREE.CylinderGeometry(0.02, 0.09, 0.30, 4);
  finialSpire.rotateY(Math.PI / 4);
  finialSpire.translate(0, houseTopY + 0.30, 0);
  addStatic(finialSpire, brassPrimary);

  // --- 5. Round 1.1-Dia Clock Dial, Brass Bezel & 12 Raised Hour Blocks ---
  const dialCenterY = 4.20;
  const dialR = 0.55; // 1.10 diameter

  // 3D recessed round brass bezel (innerR = 0.52 masks corners of 1.10x1.10 quad into a clean circle)
  const dialBezel = makeRingBezelGeo(0.52, 0.61, 0.065, 10);
  dialBezel.translate(0, dialCenterY, houseFrontZ + 0.008);
  addStatic(dialBezel, brassPrimary);

  // 12 raised hour blocks (no numbers) around dial face
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const isCardinal = i % 3 === 0;
    const bw = isCardinal ? 0.048 : 0.032;
    const bh = isCardinal ? 0.095 : 0.065;
    const dist = 0.43;
    const block = makeOpenBackBox(bw, bh, 0.022);
    block.rotateZ(-angle);
    block.translate(
      Math.sin(angle) * dist,
      dialCenterY + Math.cos(angle) * dist,
      houseFrontZ + 0.017
    );
    addStatic(block, isCardinal ? darkDeep : brassTrim);
  }

  // --- 6. Cuckoo Birdhouse Cavity Above Dial (y = 4.82..5.08) ---
  const cuckooY = 4.94;
  const cuckooW = 0.26;
  const cuckooH = 0.24;

  // Small pediment dormer box housing the cuckoo cavity
  const cuckooBox = new THREE.BoxGeometry(cuckooW + 0.10, cuckooH + 0.08, 0.16);
  cuckooBox.translate(0, cuckooY, houseFrontZ - 0.04);
  addStatic(cuckooBox, housingColor);

  // Dark recessed doorway interior backing (visible when cuckoo-door opens)
  const cuckooCavity = new THREE.BoxGeometry(cuckooW - 0.02, cuckooH - 0.02, 0.04);
  cuckooCavity.translate(0, cuckooY, houseFrontZ + 0.022);
  addStatic(cuckooCavity, darkDeep);

  // --- 7. Two Static Brass Pine-Cone Weights on Short Chains (outside x = ±0.5, z = -0.22) ---
  // Positioned at x = ±0.84, y = 3.08..3.62, z = -0.22 so the swinging pendulum never touches them
  // in either X-Y or Z across the entire [-40, 40] swing!
  for (const side of [-1, 1]) {
    const wx = side * 0.84;
    const wz = -0.22;

    const chain = new THREE.BoxGeometry(0.035, 0.26, 0.035);
    chain.translate(wx, 3.49, wz);
    addStatic(chain, brassTrim);

    const coneTop = new THREE.CylinderGeometry(0.045, 0.085, 0.13, 4);
    coneTop.rotateY(Math.PI / 4);
    coneTop.translate(wx, 3.30, wz);
    addStatic(coneTop, brassPrimary);

    const coneBot = new THREE.ConeGeometry(0.085, 0.16, 4);
    coneBot.rotateX(Math.PI);
    coneBot.rotateY(Math.PI / 4);
    coneBot.translate(wx, 3.16, wz);
    addStatic(coneBot, brassTrim);
  }

  // Merge all static geometry into one mesh
  const mergedStatic = mergeGeometries(staticParts, false);
  staticParts.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(mergedStatic, material);
  staticMesh.name = 'body';
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // --- Named Face: clock-face (1.1 x 1.1 square quad, UVs 0..1, behind hands & round bezel) ---
  const clockFace = makeNamedFaceQuad('clock-face', dialR * 2, dialR * 2, dialColor, material);
  clockFace.position.set(0, dialCenterY, houseFrontZ + 0.006);
  root.add(clockFace);

  // --- Moving Part 1: hour hand (hinge z [0, 360], pivot at dial centre) ---
  const hourGroup = new THREE.Group();
  hourGroup.name = 'hour';
  hourGroup.position.set(0, dialCenterY, houseFrontZ + 0.032);

  const hourParts = [];
  const addHour = (geo, hex) => {
    hourParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };
  const hourBlade = new THREE.BoxGeometry(0.055, 0.30, 0.016);
  hourBlade.translate(0, 0.13, 0);
  addHour(hourBlade, darkDeep);

  const hourHub = new THREE.BoxGeometry(0.09, 0.09, 0.022);
  addHour(hourHub, brassPrimary);

  const hourMesh = new THREE.Mesh(mergeGeometries(hourParts, false), material);
  hourParts.forEach((g) => g.dispose());
  hourMesh.name = 'hour-mesh';
  hourMesh.castShadow = true;
  hourGroup.add(hourMesh);
  root.add(hourGroup);

  // --- Moving Part 2: minute hand (hinge z [0, 360], pivot at dial centre, clear of hour hand) ---
  const minuteGroup = new THREE.Group();
  minuteGroup.name = 'minute';
  minuteGroup.position.set(0, dialCenterY, houseFrontZ + 0.050);

  const minBlade = new THREE.BoxGeometry(0.038, 0.42, 0.014);
  minBlade.translate(0, 0.19, 0);
  const minGeo = paintGeometry(minBlade, darkDeep);
  minBlade.dispose();

  const minuteMesh = new THREE.Mesh(minGeo, material);
  minuteMesh.name = 'minute-mesh';
  minuteMesh.castShadow = true;
  minuteGroup.add(minuteMesh);
  root.add(minuteGroup);

  // --- Moving Part 3: cuckoo-door (hinge y [0, -100], pivot on left edge) ---
  const doorGroup = new THREE.Group();
  doorGroup.name = 'cuckoo-door';
  doorGroup.position.set(-cuckooW / 2, cuckooY, houseFrontZ + 0.044);

  const doorGeoRaw = new THREE.BoxGeometry(cuckooW, cuckooH, 0.024);
  doorGeoRaw.translate(cuckooW / 2, 0, 0.012);
  const doorMesh = new THREE.Mesh(paintGeometry(doorGeoRaw, capColor), material);
  doorGeoRaw.dispose();
  doorMesh.name = 'cuckoo-door-mesh';
  doorMesh.castShadow = true;
  doorGroup.add(doorMesh);
  root.add(doorGroup);

  // --- Moving Part 4: cuckoo bird (slide z [0, 0.35], rest origin (0,0,0)) ---
  const cuckooGroup = new THREE.Group();
  cuckooGroup.name = 'cuckoo';

  const cuckooParts = [];
  const addCuckoo = (geo, hex) => {
    cuckooParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  const birdZ = houseFrontZ - 0.14;
  const birdBody = new THREE.BoxGeometry(0.11, 0.10, 0.16);
  birdBody.translate(0, cuckooY - 0.03, birdZ);
  addCuckoo(birdBody, birdBodyColor);

  const birdHead = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  birdHead.translate(0, cuckooY + 0.04, birdZ + 0.07);
  addCuckoo(birdHead, birdBodyColor);

  const birdBeak = new THREE.ConeGeometry(0.028, 0.07, 4);
  birdBeak.rotateX(Math.PI / 2);
  birdBeak.translate(0, cuckooY + 0.035, birdZ + 0.14);
  addCuckoo(birdBeak, birdBeakColor);

  for (const side of [-1, 1]) {
    const wing = new THREE.BoxGeometry(0.03, 0.07, 0.11);
    wing.translate(side * 0.07, cuckooY - 0.02, birdZ);
    addCuckoo(wing, dialColor);
  }

  const cuckooMesh = new THREE.Mesh(mergeGeometries(cuckooParts, false), material);
  cuckooParts.forEach((g) => g.dispose());
  cuckooMesh.name = 'cuckoo-mesh';
  cuckooMesh.castShadow = true;
  cuckooGroup.add(cuckooMesh);
  root.add(cuckooGroup);

  // --- Moving Part 5: pendulum (hinge z [-40, 40], pivot (0, 3.55, 0)) ---
  // Ornamental brass lyre rod (2 rods 0.06 thick + fretwork ring, ~0.30 wide)
  // Sunburst brass disc bob: 1.30 across (R = 0.65) x 0.22 thick, standing in x-y plane.
  // Exact lowest point at 0 deg: pivotY (3.55) + bobCenterY (-2.84) - 0.65 = 0.06.
  const pendulumGroup = new THREE.Group();
  pendulumGroup.name = 'pendulum';
  pendulumGroup.position.set(0, 3.55, 0);

  const pendParts = [];
  const addPend = (geo, hex) => {
    pendParts.push(paintGeometry(geo, hex));
    geo.dispose();
  };

  // Pivot axle hub at (0, 0, 0)
  const pivotHub = new THREE.BoxGeometry(0.18, 0.14, 0.22);
  addPend(pivotHub, darkDetail);

  // Upper lyre yoke bar
  const topYoke = new THREE.BoxGeometry(0.32, 0.07, 0.09);
  topYoke.translate(0, -0.18, 0);
  addPend(topYoke, brassTrim);

  // Two parallel brass lyre rods (0.06 thick, outer span 0.30 wide)
  const bobCenterY = -2.84;
  const rodTopY = -0.18;
  const rodBotY = -2.38;
  const rodLen = rodTopY - rodBotY; // 2.20
  for (const side of [-1, 1]) {
    const rod = new THREE.BoxGeometry(0.06, rodLen, 0.06);
    rod.translate(side * 0.12, (rodTopY + rodBotY) / 2, 0);
    addPend(rod, brassPrimary);
  }

  // Ornamental fretwork ring halfway down the lyre
  const fretRing = makeRingBezelGeo(0.11, 0.19, 0.07, 6);
  fretRing.translate(0, -1.26, -0.035);
  addPend(fretRing, brassTrim);

  // Lower lyre yoke collar above sunburst bob
  const botYoke = new THREE.BoxGeometry(0.32, 0.07, 0.10);
  botYoke.translate(0, rodBotY, 0);
  addPend(botYoke, brassTrim);

  // Sunburst bob main disc (0.22 thick, radius 0.48)
  const bobDisc = new THREE.CylinderGeometry(0.48, 0.48, 0.22, 12);
  bobDisc.rotateX(Math.PI / 2);
  bobDisc.translate(0, bobCenterY, 0);
  addPend(bobDisc, bobColor);

  // Raised outer rim ring front/back impression via slightly proud dark/trim recess + inner brass disc
  const bobMidRing = new THREE.CylinderGeometry(0.38, 0.38, 0.235, 8);
  bobMidRing.rotateX(Math.PI / 2);
  bobMidRing.translate(0, bobCenterY, 0);
  addPend(bobMidRing, brassTrim);

  const bobInnerDisc = new THREE.CylinderGeometry(0.26, 0.28, 0.255, 6);
  bobInnerDisc.rotateX(Math.PI / 2);
  bobInnerDisc.translate(0, bobCenterY, 0);
  addPend(bobInnerDisc, bobColor);

  // 12 short sunburst rays reaching exact outer radius R = 0.65 (1.30 diameter)
  // Ray at i = 6 points straight down (-y) to local y = -2.84 - 0.65 = -3.49 -> world y = 0.06
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const ray = new THREE.ConeGeometry(0.068, 0.22, 4);
    ray.translate(0, 0.43 + 0.11, 0); // tip sits at exact r = 0.65
    ray.rotateZ(angle);
    ray.translate(0, bobCenterY, 0);
    addPend(ray, i % 2 === 0 ? bobColor : brassTrim);
  }

  const mergedPend = mergeGeometries(pendParts, false);
  pendParts.forEach((g) => g.dispose());
  const pendMesh = new THREE.Mesh(mergedPend, material);
  pendMesh.name = 'pendulum-mesh';
  pendMesh.castShadow = true;
  pendMesh.receiveShadow = true;
  pendulumGroup.add(pendMesh);
  root.add(pendulumGroup);

  return root;
}

export default createAsset;
