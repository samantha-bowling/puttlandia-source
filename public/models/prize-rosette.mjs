import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {};

export const params = {
  form: {
    type: 'choice',
    default: 'pinned',
    options: ['stake', 'pinned', 'board'],
  },
  count: {
    type: 'number',
    default: 3,
    min: 1,
    max: 5,
  },
  colorway: {
    type: 'choice',
    default: 'first',
    options: ['first', 'second', 'third', 'commended', 'best-in-show'],
  },
  ring: { type: 'color', default: '#2a3f8f' },
  outer: { type: 'color', default: '#213170' },
  button: { type: 'color', default: '#e1af0f' },
  tails: { type: 'color', default: '#2a3f8f' },
  // The board form's two feet; off for a board hung flat on a wall or a fence.
  feet: { type: 'boolean', default: true },
};

const COLORWAYS = {
  first: {
    ring: '#2a3f8f',
    outer: '#213170',
    button: '#e1af0f',
    tails: '#2a3f8f',
  },
  second: {
    ring: '#b63735',
    outer: '#8f2927',
    button: '#e1af0f',
    tails: '#b63735',
  },
  third: {
    ring: '#e8a825',
    outer: '#c98c1c',
    button: '#f9f5ec',
    tails: '#e8a825',
  },
  commended: {
    ring: '#4f8f44',
    outer: '#3a6b31',
    button: '#e1af0f',
    tails: '#4f8f44',
  },
  'best-in-show': {
    ring: '#e1af0f',
    outer: '#f9f5ec',
    button: '#c9a24a',
    tails: '#e1af0f',
  },
};

const COLORWAY_ORDER = ['first', 'second', 'third', 'commended', 'best-in-show'];

const PALETTE = {
  cream: '#f9f5ec',
  creamShade: '#e8e4de',
  woodDark: '#574836',
  woodLight: '#7c6a4e',
  dark: '#33312f',
  brassTrim: '#c9a24a',
  brass: '#e1af0f',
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

function makeTrianglesGeo(positions, hexColor) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const count = geo.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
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

function darkenHex(hex, factor = 0.82) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

/**
 * Builds a pleated circular disc made of angled facets with subtle alternating
 * light/shade pleats for rich Polyfork sculptural readability.
 */
function addPleatedDisc(parts, {
  cx, cy, zBack, zFront, rOuter, rValley, zAmp, pleats, phase = 0, color, includeBack = true,
}) {
  const steps = pleats * 2;
  const rim = [];
  for (let i = 0; i < steps; i++) {
    const a = phase + (i / steps) * Math.PI * 2;
    const isPeak = i % 2 === 0;
    const r = isPeak ? rOuter : rValley;
    const z = isPeak ? zFront + zAmp : zFront - zAmp;
    rim.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]);
  }
  const centerFront = [cx, cy, zFront + zAmp * 0.35];
  const centerBack = [cx, cy, zBack];

  const posLight = [];
  const posShade = [];
  for (let i = 0; i < steps; i++) {
    const p0 = rim[i];
    const p1 = rim[(i + 1) % steps];
    const target = i % 2 === 0 ? posLight : posShade;
    pushTri(target, centerFront, p0, p1);
    if (includeBack) {
      pushTri(posShade, centerBack, p1, p0);
    }
  }
  if (posLight.length) parts.push(makeTrianglesGeo(posLight, color));
  if (posShade.length) parts.push(makeTrianglesGeo(posShade, darkenHex(color, 0.86)));
}

/**
 * Builds a round 3D recessed circular bezel medallion so a 0.07x0.07 square
 * named face (half-diagonal = 0.0495m) fits completely INSIDE the circular well
 * with a crisp visible circular rim around all 4 corners.
 */
function addRoundRecessedButton(parts, {
  cx, cy, zBack, zFloor, zRim, rBase, rOuter, rInner, segs, bezelColor, floorColor,
}) {
  const ringBase = [];
  const ringOuter = [];
  const ringInnerRim = [];
  const ringInnerFloor = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ringBase.push([cx + ca * rBase, cy + sa * rBase, zBack]);
    ringOuter.push([cx + ca * rOuter, cy + sa * rOuter, zRim]);
    ringInnerRim.push([cx + ca * rInner, cy + sa * rInner, zRim]);
    ringInnerFloor.push([cx + ca * rInner, cy + sa * rInner, zFloor]);
  }

  const bezelPos = [];
  const bezelShadePos = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    // Outer chamfered wall
    pushQuad(bezelShadePos, ringBase[i], ringBase[j], ringOuter[j], ringOuter[i]);
    // Front circular bezel rim
    pushQuad(bezelPos, ringOuter[i], ringOuter[j], ringInnerRim[j], ringInnerRim[i]);
    // Inner recessed wall
    pushQuad(bezelShadePos, ringInnerRim[i], ringInnerRim[j], ringInnerFloor[j], ringInnerFloor[i]);
  }
  parts.push(makeTrianglesGeo(bezelPos, bezelColor));
  parts.push(makeTrianglesGeo(bezelShadePos, darkenHex(bezelColor, 0.88)));

  // Flat circular cream floor inside the recessed well (triangle fan: segs - 2 tris)
  const floorPos = [];
  for (let i = 1; i < segs - 1; i++) {
    pushTri(floorPos, ringInnerFloor[0], ringInnerFloor[i], ringInnerFloor[i + 1]);
  }
  parts.push(makeTrianglesGeo(floorPos, floorColor));
}

/**
 * Builds one crisp fishtail-notched ribbon tail.
 */
function addNotchedTail(parts, {
  topX, topY, botX, botY, halfWTop, halfWBot, notchDepth, zBack, zFront, color, includeBack = true,
}) {
  const dx = botX - topX;
  const dy = botY - topY;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const pxTop = -uy * halfWTop;
  const pyTop = ux * halfWTop;
  const pxBot = -uy * halfWBot;
  const pyBot = ux * halfWBot;

  const tl = [topX - pxTop, topY - pyTop];
  const tr = [topX + pxTop, topY + pyTop];
  const bl = [botX - pxBot, botY - pyBot];
  const br = [botX + pxBot, botY + pyBot];
  const nm = [botX - ux * notchDepth, botY - uy * notchDepth];

  const f = (p) => [p[0], p[1], zFront];
  const b = (p) => [p[0], p[1], zBack];

  const frontPos = [];
  pushTri(frontPos, f(tl), f(bl), f(nm));
  pushTri(frontPos, f(tl), f(nm), f(tr));
  pushTri(frontPos, f(tr), f(nm), f(br));
  parts.push(makeTrianglesGeo(frontPos, color));

  if (includeBack) {
    const backPos = [];
    pushTri(backPos, b(tl), b(nm), b(bl));
    pushTri(backPos, b(tl), b(tr), b(nm));
    pushTri(backPos, b(tr), b(br), b(nm));

    pushQuad(backPos, b(tl), b(bl), f(bl), f(tl));
    pushQuad(backPos, f(tr), f(br), b(br), b(tr));
    pushQuad(backPos, b(bl), b(nm), f(nm), f(bl));
    pushQuad(backPos, b(nm), b(br), f(br), f(nm));
    parts.push(makeTrianglesGeo(backPos, darkenHex(color, 0.82)));
  }
}

/**
 * Adds a full rosette with dual pleated ribbon rings, round bezelled centre button
 * (radius >= 0.056m so the 0.07x0.07 centre-face sits cleanly INSIDE the circle),
 * and two fishtail-notched ribbon tails.
 */
function addRosette(parts, root, material, {
  cx, cy, zBack, compact = false,
  faceName = 'centre-face',
  ringColor, outerColor, buttonColor, tailsColor,
}) {
  const rOuter = compact ? 0.075 : 0.098;
  const rInner = compact ? 0.065 : 0.079;
  const tailDrop = compact ? 0.158 : 0.214;
  const tailHalfWTop = compact ? 0.014 : 0.020;
  const tailHalfWBot = compact ? 0.019 : 0.026;
  const tailSpread = compact ? 0.026 : 0.042;
  const notchDepth = compact ? 0.022 : 0.030;

  const tailZBack = zBack;
  const tailZFront = zBack + (compact ? 0.004 : 0.007);

  // Two flared fishtail ribbon tails
  addNotchedTail(parts, {
    topX: cx - (compact ? 0.012 : 0.018),
    topY: cy - (compact ? 0.010 : 0.015),
    botX: cx - tailSpread,
    botY: cy - tailDrop,
    halfWTop: tailHalfWTop,
    halfWBot: tailHalfWBot,
    notchDepth,
    zBack: tailZBack,
    zFront: tailZFront,
    color: tailsColor,
    includeBack: !compact,
  });
  addNotchedTail(parts, {
    topX: cx + (compact ? 0.012 : 0.018),
    topY: cy - (compact ? 0.010 : 0.015),
    botX: cx + tailSpread,
    botY: cy - tailDrop,
    halfWTop: tailHalfWTop,
    halfWBot: tailHalfWBot,
    notchDepth,
    zBack: tailZBack,
    zFront: tailZFront,
    color: tailsColor,
    includeBack: !compact,
  });

  // Outer pleated ribbon ring
  const pleats = compact ? 7 : 11;
  addPleatedDisc(parts, {
    cx,
    cy,
    zBack,
    zFront: zBack + (compact ? 0.008 : 0.013),
    rOuter,
    rValley: rOuter * 0.87,
    zAmp: compact ? 0.003 : 0.0055,
    pleats,
    phase: 0,
    color: outerColor,
    includeBack: !compact,
  });

  // Inner pleated ribbon ring (phase-shifted by half a pleat, layered proud)
  addPleatedDisc(parts, {
    cx,
    cy,
    zBack: zBack + 0.008,
    zFront: zBack + (compact ? 0.014 : 0.023),
    rOuter: rInner,
    rValley: rInner * 0.87,
    zAmp: compact ? 0.0025 : 0.0045,
    pleats,
    phase: Math.PI / pleats,
    color: ringColor,
    includeBack: false,
  });

  // Round bezelled centre button: radius >= 0.056m (0.058m compact, 0.060m full)
  // 0.07x0.07 square half-diagonal = 0.0495m -> fits cleanly inside rInner >= 0.0525m!
  const btnZBack = zBack + (compact ? 0.014 : 0.022);
  const btnZFloor = btnZBack + 0.005;
  const btnZRim = btnZFloor + (compact ? 0.005 : 0.007);
  addRoundRecessedButton(parts, {
    cx,
    cy,
    zBack: btnZBack,
    zFloor: btnZFloor,
    zRim: btnZRim,
    rBase: compact ? 0.058 : 0.062,
    rOuter: compact ? 0.0565 : 0.0595,
    rInner: compact ? 0.0528 : 0.0530,
    segs: compact ? 8 : 12,
    bezelColor: buttonColor,
    floorColor: PALETTE.cream,
  });

  // Standalone 2-tri named face (0.07 x 0.07, UVs 0..1, facing +z) cleanly inside circular bezel
  const face = makeNamedFaceQuad(faceName, 0.07, 0.07, PALETTE.cream, material);
  face.position.set(cx, cy, btnZFloor + 0.0012);
  root.add(face);
}

export function createAsset(opts = {}) {
  const form = params.form.options.includes(opts.form) ? opts.form : params.form.default;
  const colorwayKey = COLORWAYS[opts.colorway] ? opts.colorway : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];

  const ringColor = opts.ring ?? preset.ring;
  const outerColor = opts.outer ?? preset.outer;
  const buttonColor = opts.button ?? preset.button;
  const tailsColor = opts.tails ?? preset.tails;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'prize-rosette';
  const parts = [];

  if (form === 'pinned') {
    const zBack = -0.016;
    addRosette(parts, root, material, {
      cx: 0,
      cy: 0.22,
      zBack,
      compact: false,
      faceName: 'centre-face',
      ringColor,
      outerColor,
      buttonColor,
      tailsColor,
    });
  } else if (form === 'stake') {
    const stakeH = 0.60;
    const stakeZ = -0.022;

    // Grounded tapered dark wood ferrule at y = 0
    const footGeo = new THREE.CylinderGeometry(0.014, 0.011, 0.032, 6);
    footGeo.translate(0, 0.016, stakeZ);
    parts.push(paintGeometry(footGeo, PALETTE.woodDark));
    footGeo.dispose();

    // Main wooden stake shaft (open-ended)
    const shaftH = stakeH - 0.056;
    const stakeGeo = new THREE.CylinderGeometry(0.012, 0.014, shaftH, 6, 1, true);
    stakeGeo.translate(0, 0.032 + shaftH / 2, stakeZ);
    parts.push(paintGeometry(stakeGeo, PALETTE.woodLight));
    stakeGeo.dispose();

    // Neat brass collar + turned finial cap at top of stake
    const collarGeo = new THREE.CylinderGeometry(0.017, 0.014, 0.016, 6, 1, true);
    collarGeo.translate(0, stakeH - 0.020, stakeZ);
    parts.push(paintGeometry(collarGeo, PALETTE.woodDark));
    collarGeo.dispose();

    const finialGeo = new THREE.OctahedronGeometry(0.018, 0);
    finialGeo.scale(1, 1.15, 1);
    finialGeo.translate(0, stakeH - 0.002, stakeZ);
    parts.push(paintGeometry(finialGeo, PALETTE.brass));
    finialGeo.dispose();

    addRosette(parts, root, material, {
      cx: 0,
      cy: stakeH - 0.115,
      zBack: -0.010,
      compact: false,
      faceName: 'centre-face',
      ringColor,
      outerColor,
      buttonColor,
      tailsColor,
    });
  } else if (form === 'board') {
    const rawCount = typeof opts.count === 'number' && !Number.isNaN(opts.count)
      ? opts.count
      : params.count.default;
    const count = Math.max(1, Math.min(5, Math.round(rawCount)));

    const boardW = 0.62;
    const boardH = 0.365; // panel from y = 0.075 to y = 0.440, crown up to 0.455
    const boardD = 0.022;
    const boardBotY = 0.075;
    const boardMidY = boardBotY + boardH / 2;

    const addBox = (w, h, d, x, y, z, col) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      parts.push(paintGeometry(g, col));
      g.dispose();
    };

    // Main wooden display backboard
    addBox(boardW - 0.024, boardH - 0.024, boardD, 0, boardMidY, 0, PALETTE.woodLight);

    // Outer wooden frame (4 bars) + stepped top crown trim
    const frameW = 0.020;
    const frameD = 0.032;
    addBox(boardW, frameW, frameD, 0, boardBotY + boardH - frameW / 2, 0.002, PALETTE.woodDark);
    addBox(boardW, frameW, frameD, 0, boardBotY + frameW / 2, 0.002, PALETTE.woodDark);
    addBox(frameW, boardH - frameW * 2, frameD, -boardW / 2 + frameW / 2, boardMidY, 0.002, PALETTE.woodDark);
    addBox(frameW, boardH - frameW * 2, frameD, boardW / 2 - frameW / 2, boardMidY, 0.002, PALETTE.woodDark);
    // Stepped top crown molding
    addBox(boardW + 0.024, 0.015, frameD + 0.012, 0, boardBotY + boardH + 0.0075, 0.002, PALETTE.woodDark);

    // Subtle brass hanging rail across upper board
    addBox(boardW - 0.056, 0.009, 0.009, 0, 0.388, boardD / 2 + 0.004, PALETTE.brassTrim);

    // Two sturdy grounded feet at y = 0 with dark plinth pads
    for (const sx of opts.feet === false ? [] : [-0.21, 0.21]) {
      addBox(0.062, 0.022, 0.145, sx, 0.011, 0, PALETTE.dark);
      addBox(0.044, 0.055, 0.038, sx, 0.0495, 0, PALETTE.woodDark);
    }

    // 5 evenly spaced rosette slots across the board
    const slotXs = [-0.232, -0.116, 0, 0.116, 0.232];
    const slotY = 0.295;
    const boardFrontZ = boardD / 2 + 0.002;
    const startIdx = Math.max(0, COLORWAY_ORDER.indexOf(colorwayKey));

    for (let i = 0; i < 5; i++) {
      const anchor = new THREE.Object3D();
      anchor.name = `slot-${i}`;
      anchor.position.set(slotXs[i], slotY, boardFrontZ);
      root.add(anchor);

      if (i < count) {
        let rRing;
        let rOuter;
        let rButton;
        let rTails;

        if (Array.isArray(opts.colors) && opts.colors[i]) {
          rRing = opts.colors[i];
          rOuter = darkenHex(opts.colors[i], 0.78);
          rButton = opts.button ?? PALETTE.brassTrim;
          rTails = opts.tails ?? opts.colors[i];
        } else {
          const cwKey = COLORWAY_ORDER[(startIdx + i) % COLORWAY_ORDER.length];
          const cw = COLORWAYS[cwKey];
          rRing = opts.ring ?? cw.ring;
          rOuter = opts.outer ?? cw.outer;
          rButton = opts.button ?? cw.button;
          rTails = opts.tails ?? cw.tails;
        }

        addRosette(parts, root, material, {
          cx: slotXs[i],
          cy: slotY,
          zBack: boardFrontZ + (i % 2) * 0.008,
          compact: true,
          faceName: `centre-face-${i}`,
          ringColor: rRing,
          outerColor: rOuter,
          buttonColor: rButton,
          tailsColor: rTails,
        });
      }
    }
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  const minY = merged.boundingBox.min.y;
  const centerZ = form === 'pinned'
    ? (merged.boundingBox.min.z + merged.boundingBox.max.z) / 2
    : 0;
  if (Math.abs(minY) > 1e-6 || Math.abs(centerZ) > 1e-6) {
    merged.translate(0, -minY, -centerZ);
    for (const child of root.children) {
      child.position.y -= minY;
      child.position.z -= centerZ;
    }
  }

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'body';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);

  return root;
}

export default createAsset;
