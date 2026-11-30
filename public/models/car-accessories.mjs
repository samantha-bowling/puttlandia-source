import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

const COLORWAYS = {
  chrome: {
    main: '#c9ced8',
    detail: '#33312f',
  },
  black: {
    main: '#211f1d',
    detail: '#c9ced8',
  },
  brass: {
    main: '#e1af0f',
    detail: '#33312f',
  },
};

export const params = {
  kind: {
    type: 'choice',
    default: 'roof-rack',
    options: ['roof-rack', 'spotlamp', 'mud-flap', 'bonnet-scoop'],
  },
  width: {
    type: 'number',
    default: 1.2,
    min: 0.9,
    max: 1.6,
  },
  colorway: {
    type: 'choice',
    default: 'chrome',
    options: ['chrome', 'black', 'brass'],
  },
  main: { type: 'color', default: COLORWAYS.chrome.main },
  detail: { type: 'color', default: COLORWAYS.chrome.detail },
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

function makeRevolvedZ(profile, segments, angleStart = 0, angleLen = Math.PI * 2) {
  const positions = [];
  for (let i = 0; i < segments; i++) {
    const a0 = angleStart + (i / segments) * angleLen;
    const a1 = angleStart + ((i + 1) / segments) * angleLen;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, z0] = profile[j];
      const [r1, z1] = profile[j + 1];
      const p00 = [r0 * c0, r0 * s0, z0];
      const p01 = [r0 * c1, r0 * s1, z0];
      const p10 = [r1 * c0, r1 * s0, z1];
      const p11 = [r1 * c1, r1 * s1, z1];
      positions.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function addPostBetween(parts, p0, p1, radius, colorHex, sides = 4) {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const dir = v1.clone().sub(v0);
  const len = dir.length();
  const cyl = new THREE.CylinderGeometry(radius, radius, len, sides, 1, true);
  const mid = v0.clone().add(v1).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  cyl.applyMatrix4(mat);
  pushPart(parts, cyl, colorHex);
}

function makeChamferedRectShape(w, h, cut) {
  const hw = w / 2;
  const hh = h / 2;
  const c = Math.min(cut, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hh);
  s.lineTo(hw - c, -hh);
  s.lineTo(hw, -hh + c);
  s.lineTo(hw, hh - c);
  s.lineTo(hw - c, hh);
  s.lineTo(-hw + c, hh);
  s.lineTo(-hw, hh - c);
  s.lineTo(-hw, -hh + c);
  s.closePath();
  return s;
}

function buildRoofRack(parts, width, mainColor, detailColor) {
  const w = Math.min(params.width.max, Math.max(params.width.min, width));
  const length = 1.10;
  const halfW = w / 2;
  const halfL = length / 2;
  const barZ = 0.35;
  const footX = halfW - 0.06;

  // 4 sculpted rubber roof-gutter foot pads at y = 0 + tapered clamping towers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.BoxGeometry(0.082, 0.018, 0.105);
      foot.translate(sx * footX, 0.009, sz * barZ);
      pushPart(parts, foot, detailColor);

      const tower = new THREE.CylinderGeometry(0.022, 0.034, 0.068, 4, 1, true);
      tower.rotateY(Math.PI / 4);
      tower.translate(sx * footX, 0.052, sz * barZ);
      pushPart(parts, tower, mainColor);
    }
  }

  // Two contoured crossbars spanning the width at y = 0.092
  for (const sz of [-1, 1]) {
    const crossbar = new THREE.BoxGeometry(w - 0.02, 0.028, 0.044);
    crossbar.translate(0, 0.092, sz * barZ);
    pushPart(parts, crossbar, mainColor);
  }

  // Three neat luggage deck slats cleanly bounded inside the rack length
  const slatSpan = Math.max(0.24, halfW - 0.22);
  for (const sx of [-slatSpan, 0, slatSpan]) {
    const slat = new THREE.BoxGeometry(0.055, 0.016, length - 0.14);
    slat.translate(sx, 0.112, 0);
    pushPart(parts, slat, detailColor);
  }

  // 4 angled corner stanchions supporting the raised perimeter rail frame
  const railW = w - 0.04;
  const railL = length - 0.04;
  const railHalfW = railW / 2;
  const railHalfL = railL / 2;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPostBetween(
        parts,
        [sx * footX, 0.098, sz * barZ],
        [sx * (railHalfW - 0.015), 0.172, sz * (railHalfL - 0.12)],
        0.013,
        mainColor,
        4
      );

      // Subtle corner tie-down lug on upper rail
      const lug = new THREE.BoxGeometry(0.028, 0.022, 0.028);
      lug.translate(sx * (railHalfW - 0.02), 0.190, sz * (railHalfL - 0.02));
      pushPart(parts, lug, detailColor);
    }
  }

  // Raised perimeter rail frame at y = 0.174
  const railT = 0.024;
  const frontRail = new THREE.BoxGeometry(railW, railT, railT);
  frontRail.translate(0, 0.174, railHalfL);
  pushPart(parts, frontRail, mainColor);

  const backRail = new THREE.BoxGeometry(railW, railT, railT);
  backRail.translate(0, 0.174, -railHalfL);
  pushPart(parts, backRail, mainColor);

  for (const sx of [-1, 1]) {
    const sideRail = new THREE.BoxGeometry(railT, railT, railL - railT);
    sideRail.translate(sx * railHalfW, 0.174, 0);
    pushPart(parts, sideRail, mainColor);
  }

  // Aerodynamic sloped front wind-fairing across the front rail
  const fairing = new THREE.BoxGeometry(railW - 0.10, 0.072, 0.012);
  fairing.rotateX(-0.52);
  fairing.translate(0, 0.138, railHalfL + 0.018);
  pushPart(parts, fairing, detailColor);
}

function buildSpotlamp(parts, mainColor, detailColor) {
  const lensCream = '#f9f5ec';
  const lensCore = '#e8e4de';

  // Grounded stepped mounting foot plate at y = 0
  const foot = new THREE.BoxGeometry(0.078, 0.014, 0.062);
  foot.translate(0, 0.007, -0.01);
  pushPart(parts, foot, detailColor);

  // Tapered swivel pedestal stem
  const stem = new THREE.CylinderGeometry(0.015, 0.022, 0.032, 6, 1, true);
  stem.translate(0, 0.030, -0.01);
  pushPart(parts, stem, detailColor);

  // U-yoke swivel cradle + knurled hex side pivot bolts
  const yokeBase = new THREE.BoxGeometry(0.186, 0.016, 0.024);
  yokeBase.translate(0, 0.046, -0.01);
  pushPart(parts, yokeBase, detailColor);

  for (const sx of [-1, 1]) {
    const arm = new THREE.BoxGeometry(0.015, 0.086, 0.024);
    arm.translate(sx * 0.086, 0.090, -0.01);
    pushPart(parts, arm, detailColor);

    const bolt = new THREE.CylinderGeometry(0.015, 0.015, 0.018, 6);
    bolt.rotateZ(Math.PI / 2);
    bolt.translate(sx * 0.098, 0.118, -0.01);
    pushPart(parts, bolt, mainColor);
  }

  // Classic parabolic bullet lamp housing (0.16 across -> R = 0.080), centered at y = 0.118
  const housing = makeRevolvedZ(
    [
      [0.062, 0.032], // deep inner bezel lip
      [0.064, 0.046], // inner bezel front
      [0.080, 0.046], // outer bezel front (0.16 diameter)
      [0.080, 0.018], // bezel collar
      [0.062, -0.038], // parabolic taper
      [0.026, -0.066], // domed rear crown
      [0.0, -0.070], // closed rear center
    ],
    8
  );
  housing.translate(0, 0.118, 0);
  pushPart(parts, housing, mainColor);

  // Subtle rear finial cap accent for 360-degree polish
  const rearCap = new THREE.CylinderGeometry(0.016, 0.020, 0.012, 6);
  rearCap.rotateX(Math.PI / 2);
  rearCap.translate(0, 0.118, -0.073);
  pushPart(parts, rearCap, detailColor);

  // Upper rally visor brow hood over the top half of the bezel (double-sided thick hood)
  const visor = makeRevolvedZ(
    [
      [0.076, 0.034],
      [0.083, 0.062],
      [0.078, 0.062],
      [0.072, 0.034],
    ],
    4,
    Math.PI * 0.12,
    Math.PI * 0.76
  );
  visor.translate(0, 0.118, 0);
  pushPart(parts, visor, mainColor);

  // Deep recessed bright cream lens + central faceted bulb-reflector boss
  const lens = new THREE.CircleGeometry(0.063, 8);
  lens.translate(0, 0.118, 0.033);
  pushPart(parts, lens, lensCream);

  const bulbBoss = new THREE.CylinderGeometry(0.016, 0.024, 0.010, 6);
  bulbBoss.rotateX(Math.PI / 2);
  bulbBoss.translate(0, 0.118, 0.037);
  pushPart(parts, bulbBoss, lensCore);
}

function buildMudFlap(parts, mainColor, detailColor) {
  // Exception origin: bracket centre at (0, 0, 0), flap hangs down to y = -0.32
  // Contoured bolted top clamp bar
  const clampFront = new THREE.BoxGeometry(0.28, 0.038, 0.024);
  clampFront.translate(0, 0, 0.004);
  pushPart(parts, clampFront, mainColor);

  const clampRear = new THREE.BoxGeometry(0.25, 0.028, 0.022);
  clampRear.translate(0, 0.004, -0.018);
  pushPart(parts, clampRear, detailColor);

  // Three hex mounting bolts along front clamp
  for (const bx of [-0.095, 0, 0.095]) {
    const bolt = new THREE.CylinderGeometry(0.010, 0.010, 0.014, 6);
    bolt.rotateX(Math.PI / 2);
    bolt.translate(bx, 0, 0.019);
    pushPart(parts, bolt, detailColor);
  }

  // Flared rubber flap with bevelled bottom corners (0.28 wide at bottom, hanging to y = -0.32)
  const shape = new THREE.Shape();
  shape.moveTo(-0.124, -0.014);
  shape.lineTo(0.124, -0.014);
  shape.lineTo(0.140, -0.292);
  shape.lineTo(0.118, -0.320);
  shape.lineTo(-0.118, -0.320);
  shape.lineTo(-0.140, -0.292);
  shape.closePath();

  const flapGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  flapGeo.translate(0, 0, -0.007);
  pushPart(parts, flapGeo, detailColor);

  // Three vertical molded stiffening ribs on front & rear of rubber flap
  for (const rx of [-0.072, 0, 0.072]) {
    const rib = new THREE.BoxGeometry(0.016, 0.21, 0.022);
    rib.translate(rx, -0.142, 0);
    pushPart(parts, rib, '#211f1d');
  }

  // Weighted bevelled lower anti-sail trim plate + corner rivets
  const lowerBar = new THREE.BoxGeometry(0.242, 0.032, 0.022);
  lowerBar.translate(0, -0.276, 0);
  pushPart(parts, lowerBar, mainColor);

  for (const rx of [-0.092, 0.092]) {
    const rivet = new THREE.CylinderGeometry(0.008, 0.008, 0.028, 6);
    rivet.rotateX(Math.PI / 2);
    rivet.translate(rx, -0.276, 0);
    pushPart(parts, rivet, detailColor);
  }
}

function buildBonnetScoop(parts, mainColor, detailColor) {
  // 0.50 wide x 0.12 tall x 0.60 long, dark mouth facing +z, flat underside at y = 0
  const mouthDark = '#211f1d';

  // Contour-matched chamfered mounting flange at y = 0 (0.50 wide x 0.60 long)
  const flangeShape = makeChamferedRectShape(0.50, 0.60, 0.045);
  const flange = new THREE.ExtrudeGeometry(flangeShape, {
    depth: 0.014,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  flange.rotateX(-Math.PI / 2);
  pushPart(parts, flange, detailColor);

  // Sleek aerodynamic tapered hood cowl extruded along x
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.285, 0.014);
  sideShape.lineTo(0.265, 0.014);
  sideShape.lineTo(0.285, 0.106);
  sideShape.lineTo(0.242, 0.118);
  sideShape.lineTo(0.030, 0.112);
  sideShape.lineTo(-0.175, 0.066);
  sideShape.lineTo(-0.285, 0.024);
  sideShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.010,
    bevelSegments: 1,
    curveSegments: 1,
    steps: 1,
  });
  bodyGeo.translate(0, 0, -0.21);
  bodyGeo.rotateY(-Math.PI / 2);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.010) pos.setY(i, 0.010);
    if (pos.getY(i) > 0.120) pos.setY(i, 0.120);
  }
  pushPart(parts, bodyGeo, mainColor);

  // Subtle sculpted central spine ridge hugging the upper crown
  const spine = new THREE.BoxGeometry(0.052, 0.012, 0.24);
  spine.rotateX(-0.04);
  spine.translate(0, 0.114, 0.12);
  pushPart(parts, spine, mainColor);

  // Flared front intake surround bezel framing the recessed dark mouth
  const bezelTop = new THREE.BoxGeometry(0.42, 0.016, 0.036);
  bezelTop.translate(0, 0.104, 0.280);
  pushPart(parts, bezelTop, mainColor);

  const bezelBot = new THREE.BoxGeometry(0.42, 0.014, 0.036);
  bezelBot.translate(0, 0.022, 0.280);
  pushPart(parts, bezelBot, mainColor);

  for (const sx of [-1, 1]) {
    const bezelSide = new THREE.BoxGeometry(0.026, 0.090, 0.036);
    bezelSide.translate(sx * 0.197, 0.063, 0.280);
    pushPart(parts, bezelSide, mainColor);
  }

  // Deep recessed dark intake mouth
  const mouth = new THREE.BoxGeometry(0.368, 0.068, 0.026);
  mouth.translate(0, 0.063, 0.272);
  pushPart(parts, mouth, mouthDark);

  // Twin horizontal slatted intake vanes + vertical central divider strut
  for (const vy of [0.048, 0.078]) {
    const vane = new THREE.BoxGeometry(0.364, 0.010, 0.026);
    vane.translate(0, vy, 0.282);
    pushPart(parts, vane, detailColor);
  }
  const strut = new THREE.BoxGeometry(0.016, 0.068, 0.028);
  strut.translate(0, 0.063, 0.282);
  pushPart(parts, strut, mainColor);

  // 4 tactile mounting bolts on flange corners
  for (const sx of [-1, 1]) {
    for (const sz of [-0.22, 0.22]) {
      const bolt = new THREE.BoxGeometry(0.018, 0.010, 0.018);
      bolt.translate(sx * 0.232, 0.019, sz);
      pushPart(parts, bolt, mainColor);
    }
  }
}

export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts.kind) ? opts.kind : params.kind.default;
  const cwKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const cw = COLORWAYS[cwKey];

  const mainColor = opts.main ?? cw.main;
  const detailColor = opts.detail ?? cw.detail;
  const width = typeof opts.width === 'number' ? opts.width : params.width.default;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = `car-accessory-${kind}`;

  const parts = [];
  if (kind === 'roof-rack') {
    buildRoofRack(parts, width, mainColor, detailColor);
  } else if (kind === 'spotlamp') {
    buildSpotlamp(parts, mainColor, detailColor);
  } else if (kind === 'mud-flap') {
    buildMudFlap(parts, mainColor, detailColor);
  } else if (kind === 'bonnet-scoop') {
    buildBonnetScoop(parts, mainColor, detailColor);
  }

  const mesh = new THREE.Mesh(mergeGeometries(parts, false), material);
  mesh.name = kind;
  root.add(mesh);

  return root;
}

export default createAsset;
