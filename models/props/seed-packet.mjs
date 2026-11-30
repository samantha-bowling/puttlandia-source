import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rig = {
  flap: { axis: 'x', range: [0, -160] },
  tab: { axis: 'x', range: [0, 0.02], type: 'slide' },
};

export const params = {
  style: {
    type: 'choice',
    default: 'plain',
    options: ['plain', 'odd', 'surprise', 'champion'],
  },
  colorway: {
    type: 'choice',
    default: 'kraft',
    options: ['kraft', 'ministry', 'festival', 'night'],
  },
  paper: { type: 'color', default: '#c9a97a' },
  band: { type: 'color', default: '#5f8a4a' },
  accent: { type: 'color', default: '#f9f5ec' },
  seal: { type: 'color', default: '#b63735' },
};

const COLORWAYS = {
  kraft: {
    paper: '#c9a97a',
    band: '#5f8a4a',
    accent: '#f9f5ec',
    seal: '#b63735',
  },
  ministry: {
    paper: '#f9f5ec',
    band: '#2a3f8f',
    accent: '#c9a24a',
    seal: '#b63735',
  },
  festival: {
    paper: '#e8e4de',
    band: '#e8a825',
    accent: '#e98aa6',
    seal: '#b63735',
  },
  night: {
    paper: '#1f1b4d',
    band: '#2a3f8f',
    accent: '#e1af0f',
    seal: '#b63735',
  },
};

const DARK_INK = '#211f1d';
const CREAM = '#f9f5ec';
const NIGHT_NAVY = '#1f1b4d';

function shadeHex(hex, amount) {
  const c = new THREE.Color(hex);
  const target = new THREE.Color(amount < 0 ? DARK_INK : CREAM);
  c.lerp(target, Math.min(1, Math.abs(amount)));
  return '#' + c.getHexString();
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

function addBox(list, w, h, d, x, y, z, colorHex, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

function addRawGeometry(list, positions, colorHex) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

/**
 * Adds a 2-triangle flat quad facing +z (dirZ > 0) or -z (dirZ < 0).
 */
function addFlatQuad(list, w, h, cx, cy, z, colorHex, dirZ = 1) {
  const hw = w / 2;
  const hh = h / 2;
  const bl = [cx - hw, cy - hh, z];
  const br = [cx + hw, cy - hh, z];
  const tr = [cx + hw, cy + hh, z];
  const tl = [cx - hw, cy + hh, z];
  const pos =
    dirZ >= 0
      ? [...bl, ...br, ...tr, ...bl, ...tr, ...tl]
      : [...br, ...bl, ...tl, ...br, ...tl, ...tr];
  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a crisp 4-triangle faceted pyramidal corner pin/rivet facing +z or -z.
 */
function addPyramidPin(list, halfW, height, cx, cy, zBase, colorHex, dirZ = 1) {
  const bl = [cx - halfW, cy - halfW, zBase];
  const br = [cx + halfW, cy - halfW, zBase];
  const tr = [cx + halfW, cy + halfW, zBase];
  const tl = [cx - halfW, cy + halfW, zBase];
  const ap = [cx, cy, zBase + dirZ * height];
  const pos =
    dirZ >= 0
      ? [...bl, ...br, ...ap, ...br, ...tr, ...ap, ...tr, ...tl, ...ap, ...tl, ...bl, ...ap]
      : [...br, ...bl, ...ap, ...tr, ...br, ...ap, ...tl, ...tr, ...ap, ...bl, ...tl, ...ap];
  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds a crisp 6-triangle embossed triangular-prism rib (2 angled slopes + 2 end caps).
 */
function addTriPrismRib(list, len, halfW, height, cx, cy, zBase, colorHex, vertical = false, dirZ = 1) {
  const hl = len / 2;
  const lBot = [-hl, -halfW, 0];
  const rBot = [hl, -halfW, 0];
  const lTop = [-hl, halfW, 0];
  const rTop = [hl, halfW, 0];
  const lPeak = [-hl, 0, dirZ * height];
  const rPeak = [hl, 0, dirZ * height];

  const pos = [];
  const pushTri = (a, b, c) => {
    if (dirZ >= 0) pos.push(...a, ...b, ...c);
    else pos.push(...a, ...c, ...b);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  pushQuad(lBot, rBot, rPeak, lPeak);
  pushQuad(lPeak, rPeak, rTop, lTop);
  pushTri(lBot, lPeak, lTop);
  pushTri(rBot, rTop, rPeak);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (vertical) g.rotateZ(Math.PI / 2);
  g.translate(cx, cy, zBase);
  list.push(paintGeometry(g, colorHex));
  g.dispose();
}

/**
 * Adds a crisp 7-triangle raised right-triangular paper fold tuck (front/back tri + 3 side quads).
 */
function addCornerTuck(list, xCorner, yCorner, dx, dy, zBase, depth, colorHex, dirZ = 1) {
  const p0 = [xCorner, yCorner];
  let p1 = [xCorner + dx, yCorner];
  let p2 = [xCorner, yCorner + dy];
  if (dx * dy < 0) {
    const tmp = p1;
    p1 = p2;
    p2 = tmp;
  }
  const zOut = zBase + dirZ * depth;
  const aB = [p0[0], p0[1], zBase];
  const bB = [p1[0], p1[1], zBase];
  const cB = [p2[0], p2[1], zBase];
  const aO = [p0[0], p0[1], zOut];
  const bO = [p1[0], p1[1], zOut];
  const cO = [p2[0], p2[1], zOut];

  const pos = [];
  const pushQuad = (u, v, w, t) => {
    pos.push(...u, ...v, ...w, ...u, ...w, ...t);
  };
  if (dirZ >= 0) {
    pos.push(...aO, ...bO, ...cO);
    pushQuad(aB, bB, bO, aO);
    pushQuad(bB, cB, cO, bO);
    pushQuad(cB, aB, aO, cO);
  } else {
    pos.push(...aO, ...cO, ...bO);
    pushQuad(bB, aB, aO, bO);
    pushQuad(cB, bB, bO, cO);
    pushQuad(aB, cB, cO, aO);
  }
  addRawGeometry(list, pos, colorHex);
}

/**
 * Adds an 8-triangle mitered 45-degree inner bezel bevel framing a front-facing named face.
 */
function addMiteredBevelFrame(list, cx, cy, innerW, innerH, bevelW, zInner, zOuter, colorHex) {
  const ix0 = cx - innerW / 2;
  const ix1 = cx + innerW / 2;
  const iy0 = cy - innerH / 2;
  const iy1 = cy + innerH / 2;
  const ox0 = ix0 - bevelW;
  const ox1 = ix1 + bevelW;
  const oy0 = iy0 - bevelW;
  const oy1 = iy1 + bevelW;

  const pos = [];
  const pushQuad = (a, b, c, d) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  // Bottom bevel
  pushQuad([ox0, oy0, zOuter], [ox1, oy0, zOuter], [ix1, iy0, zInner], [ix0, iy0, zInner]);
  // Top bevel
  pushQuad([ix0, iy1, zInner], [ix1, iy1, zInner], [ox1, oy1, zOuter], [ox0, oy1, zOuter]);
  // Left bevel
  pushQuad([ox0, oy1, zOuter], [ox0, oy0, zOuter], [ix0, iy0, zInner], [ix0, iy1, zInner]);
  // Right bevel
  pushQuad([ix1, iy1, zInner], [ix1, iy0, zInner], [ox1, oy0, zOuter], [ox1, oy1, zOuter]);

  addRawGeometry(list, pos, colorHex);
}

/**
 * Clips a 2D convex polygon (array of [x, y]) against a half-plane a*x + b*y <= c.
 */
function clipPolyHalfPlane(poly, a, b, c) {
  if (poly.length === 0) return [];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const d1 = a * p1[0] + b * p1[1] - c;
    const d2 = a * p2[0] + b * p2[1] - c;
    const in1 = d1 <= 1e-7;
    const in2 = d2 <= 1e-7;
    if (in1 && in2) {
      out.push(p2);
    } else if (in1 && !in2) {
      const t = d1 / (d1 - d2);
      out.push([p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])]);
    } else if (!in1 && in2) {
      const t = d1 / (d1 - d2);
      out.push([p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])]);
      out.push(p2);
    }
  }
  return out;
}

function extrudePoly(poly, z0, z1, colorHex) {
  const shape = new THREE.Shape();
  shape.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], poly[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: z1 - z0,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, z0);
  const painted = paintGeometry(geo, colorHex);
  geo.dispose();
  return painted;
}

/**
 * Builds a distinctly plump, closed, low-poly pillowed paper pouch between y0 and y1.
 * Pinched cleanly at bottom/top folds and side seams while swelling to a generous
 * ~19.4mm belly at mid-height so the side silhouette reads unmistakably as a paper pouch.
 */
function buildPillowPouch(y0, y1, colorHex) {
  const xs = [-0.0405, -0.0325, 0.0, 0.0325, 0.0405];
  const midY = (y0 + y1) * 0.5;
  const ys = [y0, y0 + 0.022, midY, y1 - 0.024, y1];

  // Half-depth z(iy, ix): strong tapered pillow profile from pinched seams to plump belly
  const zGrid = [
    [0.0018, 0.0034, 0.0036, 0.0034, 0.0018], // y0 (pinched bottom fold crease)
    [0.0028, 0.0074, 0.0080, 0.0074, 0.0028], // lower curved shoulder
    [0.0032, 0.0090, 0.0097, 0.0090, 0.0032], // plump center belly (~19.4mm total)
    [0.0026, 0.0072, 0.0078, 0.0072, 0.0026], // upper curved shoulder
    [0.0016, 0.0024, 0.0026, 0.0024, 0.0016], // y1 (pinched top fold edge)
  ];

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  const ptF = (iy, ix) => [xs[ix], ys[iy], zGrid[iy][ix]];
  const ptB = (iy, ix) => [xs[ix], ys[iy], -zGrid[iy][ix]];

  const nx = xs.length - 1;
  const ny = ys.length - 1;

  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      pushQuad(ptF(iy, ix), ptF(iy, ix + 1), ptF(iy + 1, ix + 1), ptF(iy + 1, ix));
      pushQuad(ptB(iy, ix + 1), ptB(iy, ix), ptB(iy + 1, ix), ptB(iy + 1, ix + 1));
    }
  }

  for (let iy = 0; iy < ny; iy++) {
    pushQuad(ptB(iy, 0), ptF(iy, 0), ptF(iy + 1, 0), ptB(iy + 1, 0));
    pushQuad(ptF(iy, nx), ptB(iy, nx), ptB(iy + 1, nx), ptF(iy + 1, nx));
  }

  for (let ix = 0; ix < nx; ix++) {
    pushQuad(ptF(ny, ix), ptF(ny, ix + 1), ptB(ny, ix + 1), ptB(ny, ix));
    pushQuad(ptB(0, ix), ptB(0, ix + 1), ptF(0, ix + 1), ptF(0, ix));
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const painted = paintGeometry(g, colorHex);
  g.dispose();
  return painted;
}

/**
 * Builds the folded bottom base/gusset that grounds the packet solidly at y = 0,
 * with a crisp pinched fold crease, embossed horizontal crimp ribs, and triangular
 * bottom corner fold tucks front & back.
 */
function buildBottomFold(yTop, colorHex, creaseHex) {
  const parts = [];
  const halfW = 0.045;
  const halfWBot = 0.0435;
  const zBot = 0.0048;
  const zTop = 0.0036;

  const p = [
    [-halfWBot, 0, zBot],
    [halfWBot, 0, zBot],
    [halfW, yTop, zTop],
    [-halfW, yTop, zTop],
    [-halfWBot, 0, -zBot],
    [halfWBot, 0, -zBot],
    [halfW, yTop, -zTop],
    [-halfW, yTop, -zTop],
  ];
  const positions = [];
  const q = (a, b, c, d) => {
    positions.push(...p[a], ...p[b], ...p[c], ...p[a], ...p[c], ...p[d]);
  };
  q(0, 1, 2, 3);
  q(5, 4, 7, 6);
  q(4, 0, 3, 7);
  q(1, 5, 6, 2);
  q(3, 2, 6, 7);
  q(4, 5, 1, 0);

  addRawGeometry(parts, positions, colorHex);

  // Crisp embossed horizontal crimp ribs along the folded bottom gusset seam (front & back)
  const ribHex = shadeHex(creaseHex, -0.06);
  addTriPrismRib(parts, 0.086, 0.0011, 0.0010, 0, yTop - 0.0007, zTop + 0.0001, creaseHex, false, 1);
  addTriPrismRib(parts, 0.086, 0.0011, 0.0010, 0, yTop - 0.0007, -(zTop + 0.0001), creaseHex, false, -1);

  const midRibY = yTop * 0.46;
  const midRibZ = zBot + (zTop - zBot) * 0.46;
  // Notched trio of horizontal crimp ribs across the front gusset + twin ribs on back
  for (const rx of [-0.022, 0, 0.022]) {
    addTriPrismRib(parts, 0.017, 0.0009, 0.0008, rx, midRibY, midRibZ - 0.0001, ribHex, false, 1);
  }
  for (const rx of [-0.016, 0.016]) {
    addTriPrismRib(parts, 0.024, 0.0009, 0.0008, rx, midRibY, -(midRibZ - 0.0001), ribHex, false, -1);
  }

  // Subtle triangular bottom corner fold tucks (front & back, strictly above y = 0.0006)
  const tuckHex = shadeHex(colorHex, -0.10);
  const tuckW = 0.0105;
  const tuckH = Math.min(0.0068, yTop - 0.0018);
  const tuckZ = zBot - 0.0004;
  addCornerTuck(parts, -halfWBot + 0.0008, 0.0006, tuckW, tuckH, tuckZ, 0.0011, tuckHex, 1);
  addCornerTuck(parts, halfWBot - 0.0008, 0.0006, -tuckW, tuckH, tuckZ, 0.0011, tuckHex, 1);
  addCornerTuck(parts, -halfWBot + 0.0008, 0.0006, tuckW, tuckH, -tuckZ, 0.0011, tuckHex, -1);
  addCornerTuck(parts, halfWBot - 0.0008, 0.0006, -tuckW, tuckH, -tuckZ, 0.0011, tuckHex, -1);

  return parts;
}

/**
 * Builds chamfered raised side seams down both left and right edges.
 */
function buildSideSeams(y0, y1, seamHex) {
  const parts = [];
  const h = y1 - y0;
  const midY = (y0 + y1) / 2;

  for (const side of [-1, 1]) {
    addBox(parts, 0.0046, h, 0.0056, side * 0.0414, midY, 0, seamHex);
    addBox(parts, 0.0024, h - 0.002, 0.0034, side * 0.0439, midY, 0, shadeHex(seamHex, -0.07));
  }
  return parts;
}

/**
 * Builds the chunky crimped zigzag top edge (7 bold teeth) at y = yBase..yTop.
 * Seated along the rear wall of the top seam so the front-hinged flap clears
 * it cleanly across its entire [0, -160] deg swing.
 */
function buildTopCrimp(yBase, yTop, crimpHex) {
  const teeth = 7;
  const totalW = 0.090;
  const startX = -totalW / 2;
  const toothW = totalW / teeth;
  const valleyY = yBase + (yTop - yBase) * 0.30;
  const zBack = -0.0024;
  const zFront = 0.0002;

  const shape = new THREE.Shape();
  shape.moveTo(startX, yBase);
  shape.lineTo(startX + totalW, yBase);
  shape.lineTo(startX + totalW, valleyY);

  for (let i = teeth - 1; i >= 0; i--) {
    const xMid = startX + (i + 0.5) * toothW;
    const xLeft = startX + i * toothW;
    shape.lineTo(xMid, yTop);
    shape.lineTo(xLeft, valleyY);
  }
  shape.lineTo(startX, yBase);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: zFront - zBack,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, zBack);
  const painted = paintGeometry(geo, crimpHex);
  geo.dispose();
  return painted;
}

/**
 * Builds a sleek, deeply seated 4-bar recessed bezel contoured to the pillow pouch
 * (zero air gap from side/3/4 views) with a recessed backing quad, optional stepped
 * mitered inner bevel, and faceted corner pin accents.
 */
function addSeatedBezel(
  parts,
  cx,
  cy,
  zInner,
  zOuter,
  zBackplate,
  innerW,
  innerH,
  barW,
  frameHex,
  backHex,
  detailOpts = null
) {
  const dirZ = zOuter >= zInner ? 1 : -1;
  const bevelW = detailOpts?.bevelW ?? 0;
  const openW = innerW + bevelW * 2;
  const openH = innerH + bevelW * 2;
  const outerBarW = Math.max(0.0018, barW - bevelW);
  const outerW = openW + outerBarW * 2;
  const barD = Math.abs(zOuter - zInner);
  const zMid = (zInner + zOuter) / 2;

  addBox(parts, outerW, outerBarW, barD, cx, cy + openH / 2 + outerBarW / 2, zMid, frameHex);
  addBox(parts, outerW, outerBarW, barD, cx, cy - openH / 2 - outerBarW / 2, zMid, frameHex);
  addBox(parts, outerBarW, openH, barD, cx - openW / 2 - outerBarW / 2, cy, zMid, frameHex);
  addBox(parts, outerBarW, openH, barD, cx + openW / 2 + outerBarW / 2, cy, zMid, frameHex);

  // Lean 2-tri backing quad seated behind the named face
  addFlatQuad(parts, openW + 0.0012, openH + 0.0012, cx, cy, zBackplate, backHex, dirZ);

  // Optional 8-tri stepped mitered inner bevel framing the window
  if (bevelW > 0 && dirZ > 0) {
    addMiteredBevelFrame(
      parts,
      cx,
      cy,
      innerW + 0.0002,
      innerH + 0.0002,
      bevelW,
      zBackplate + 0.0002,
      zOuter - 0.0001,
      detailOpts.bevelHex
    );
  }

  // Optional 4 faceted pyramidal corner pins on the outer bezel corners
  if (detailOpts?.pinHex) {
    const px = openW / 2 + outerBarW * 0.5;
    const py = openH / 2 + outerBarW * 0.5;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        if (detailOpts.skipTopLeftPin && sx === -1 && sy === 1) continue;
        addPyramidPin(parts, 0.0016, 0.0014, cx + sx * px, cy + sy * py, zOuter - 0.0001, detailOpts.pinHex, dirZ);
      }
    }
  }
}

/**
 * Builds a full 360° contour-matched horizontal band below the window
 * hugging the tapered lower pillow slope seamlessly front, sides, and back.
 * When `pipingHex` is provided (`plain` style), adds thin contrasting accent
 * piping strips along both top & bottom edges all the way around 360°.
 */
function buildLowerBand(y0, y1, bandHex, pipingHex = null) {
  const parts = [];
  const h = y1 - y0;
  const midY = (y0 + y1) / 2;
  const sideHex = shadeHex(bandHex, -0.08);

  // Front & back band panels pitched gently to follow the lower pillow taper
  addBox(parts, 0.070, h, 0.0036, 0, midY, 0.0046, bandHex, -0.16, 0, 0);
  addBox(parts, 0.070, h, 0.0036, 0, midY, -0.0046, bandHex, 0.16, 0, 0);

  // Tapered shoulder wraps front & back
  addBox(parts, 0.0072, h, 0.0026, -0.0378, midY, 0.0038, sideHex, 0, -0.48, 0);
  addBox(parts, 0.0072, h, 0.0026, 0.0378, midY, 0.0038, sideHex, 0, 0.48, 0);
  addBox(parts, 0.0072, h, 0.0026, -0.0378, midY, -0.0038, sideHex, 0, 0.48, 0);
  addBox(parts, 0.0072, h, 0.0026, 0.0378, midY, -0.0038, sideHex, 0, -0.48, 0);

  // Side seam wraps (connecting front & back seamlessly)
  addBox(parts, 0.0064, h, 0.0064, -0.0422, midY, 0, sideHex);
  addBox(parts, 0.0064, h, 0.0064, 0.0422, midY, 0, sideHex);

  if (pipingHex) {
    const pipeSideHex = shadeHex(pipingHex, -0.08);
    const pipeH = 0.0017;
    const rows = [
      { y: y1 - pipeH * 0.45, fz: 0.0063, sz: 0.0043 },
      { y: y0 + pipeH * 0.45, fz: 0.0068, sz: 0.0045 },
    ];
    for (const row of rows) {
      // Front & back contrasting piping strips strictly proud of both tilted band & pillow bulge
      addBox(parts, 0.0704, pipeH, 0.0024, 0, row.y, row.fz, pipingHex, -0.16, 0, 0);
      addBox(parts, 0.0704, pipeH, 0.0024, 0, row.y, -row.fz, pipingHex, 0.16, 0, 0);
      // Tapered shoulder piping wraps
      addBox(parts, 0.0072, pipeH, 0.0028, -0.0378, row.y, row.sz, pipeSideHex, 0, -0.48, 0);
      addBox(parts, 0.0072, pipeH, 0.0028, 0.0378, row.y, row.sz, pipeSideHex, 0, 0.48, 0);
      addBox(parts, 0.0072, pipeH, 0.0028, -0.0378, row.y, -row.sz, pipeSideHex, 0, 0.48, 0);
      addBox(parts, 0.0072, pipeH, 0.0028, 0.0378, row.y, -row.sz, pipeSideHex, 0, -0.48, 0);
      // Side seam piping wraps
      addBox(parts, 0.0068, pipeH, 0.0070, -0.0422, row.y, 0, pipeSideHex);
      addBox(parts, 0.0068, pipeH, 0.0070, 0.0422, row.y, 0, pipeSideHex);
    }
  }

  return parts;
}

/**
 * Builds the hinged top flap seated dead-flush against the upper front fold at 0 deg.
 * Pivot is at (0, pouchY1, +0.0032); pitched smoothly along the upper pillow slope
 * so there is zero wedge gap at rest and zero clipping through -160 deg.
 */
function buildFlapGeometry(flapW, flapH, flapHex, creaseHex) {
  const parts = [];
  const chamfer = 0.007;
  const halfW = flapW / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, -(flapH - chamfer));
  shape.lineTo(halfW - chamfer, -flapH);
  shape.lineTo(-(halfW - chamfer), -flapH);
  shape.lineTo(-halfW, -(flapH - chamfer));
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0020,
    bevelEnabled: false,
    curveSegments: 1,
  });
  // Follows the upper pillow slope smoothly from z=0.0032 at fold to z=0.0076 at tip
  geo.rotateX(-0.22);
  geo.translate(0, 0, -0.0004);
  parts.push(paintGeometry(geo, flapHex));
  geo.dispose();

  // Crisp hinge fold bead seated flush at the fold line
  addBox(parts, flapW + 0.001, 0.0020, 0.0022, 0, -0.0010, 0.0005, creaseHex);

  // Crisp embossed horizontal crimp ribs/notches along the top flap fold
  const notchHex = shadeHex(creaseHex, -0.07);
  for (const rx of [-0.028, -0.0095, 0.0095, 0.028]) {
    addTriPrismRib(parts, 0.0135, 0.0009, 0.0009, rx, -0.0044, 0.0024, notchHex, false, 1);
  }

  // Subtle embossed bottom fold lip on the flap
  addTriPrismRib(parts, flapW - chamfer * 2.1, 0.0009, 0.0009, 0, -flapH + 0.0018, 0.0056, creaseHex, false, 1);

  return parts;
}

/**
 * Builds the round wax seal disc with an organic scalloped/wavy melted-wax outer rim,
 * raised wavy lip, and domed inner plateau mounted on the flap for `surprise`
 * (keeping `seal-face` cleanly centered inside).
 */
function buildWaxSeal(yCenter, zSurface, sealHex) {
  const parts = [];
  const rimHex = shadeHex(sealHex, -0.10);
  const domeHex = shadeHex(sealHex, 0.06);

  // 1. Organic 14-point scalloped/wavy melted-wax outer puddle base
  const puddlePts = 14;
  const puddleShape = new THREE.Shape();
  for (let i = 0; i < puddlePts; i++) {
    const a = (i / puddlePts) * Math.PI * 2;
    const scallop = (i % 2 === 0 ? 0.0013 : -0.0009) + 0.0005 * Math.sin(a * 3 + 0.6);
    const r = 0.0186 + scallop;
    const px = Math.cos(a) * r;
    const py = yCenter + Math.sin(a) * r;
    if (i === 0) puddleShape.moveTo(px, py);
    else puddleShape.lineTo(px, py);
  }
  puddleShape.closePath();

  const puddleGeo = new THREE.ExtrudeGeometry(puddleShape, {
    depth: 0.0022,
    bevelEnabled: false,
    curveSegments: 1,
  });
  puddleGeo.translate(0, 0, zSurface);
  parts.push(paintGeometry(puddleGeo, rimHex));
  puddleGeo.dispose();

  // 2. Raised wavy melted-wax lip ring cleanly framing `seal-face` (corners at r=0.01485 < 0.0158)
  const lipOuterPts = 12;
  const lipShape = new THREE.Shape();
  for (let i = 0; i < lipOuterPts; i++) {
    const a = (i / lipOuterPts) * Math.PI * 2 + 0.15;
    const r = 0.0176 + (i % 2 === 0 ? 0.0007 : -0.0004);
    const px = Math.cos(a) * r;
    const py = yCenter + Math.sin(a) * r;
    if (i === 0) lipShape.moveTo(px, py);
    else lipShape.lineTo(px, py);
  }
  lipShape.closePath();

  const lipHole = new THREE.Path();
  const holePts = 8;
  for (let i = 0; i < holePts; i++) {
    // Vertices at 0, 45, 90... deg so widest radii sit cleanly outside square `seal-face` corners
    const a = (i / holePts) * Math.PI * 2;
    const r = 0.0158;
    const px = Math.cos(a) * r;
    const py = yCenter + Math.sin(a) * r;
    if (i === 0) lipHole.moveTo(px, py);
    else lipHole.lineTo(px, py);
  }
  lipHole.closePath();
  lipShape.holes.push(lipHole);

  const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
    depth: 0.0014,
    bevelEnabled: false,
    curveSegments: 1,
  });
  lipGeo.translate(0, 0, zSurface + 0.0020);
  parts.push(paintGeometry(lipGeo, sealHex));
  lipGeo.dispose();

  // 3. Slightly domed inner wax bed supporting `seal-face` cleanly at zSurface + 0.0036
  const domeGeo = new THREE.CylinderGeometry(0.0142, 0.0154, 0.0010, 8);
  domeGeo.rotateX(Math.PI / 2);
  domeGeo.translate(0, yCenter, zSurface + 0.0026);
  parts.push(paintGeometry(domeGeo, domeHex));
  domeGeo.dispose();

  return parts;
}

/**
 * Builds the `odd` style diagonal striped ribbon band across the upper front,
 * mathematically clipped to the packet's exact left/right edges (zero boxy wings),
 * with raised contrasting edge piping along both borders so it pops crisply in 3D.
 */
function buildOddRibbon(bandHex, accentHex, ribbonY, material) {
  const parts = [];
  const angle = -0.28;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const numStripes = 7;
  const totalLen = 0.098;
  const stripeW = totalLen / numStripes;
  const ribbonH = 0.020;
  const zBack = 0.0076;
  const zFront = 0.0118;
  const maxX = 0.0454;

  const toWorld = (lx, ly) => [
    lx * cosA - ly * sinA,
    ribbonY + lx * sinA + ly * cosA,
  ];

  for (let i = 0; i < numStripes; i++) {
    const color = i % 2 === 0 ? bandHex : accentHex;
    const x0 = -totalLen / 2 + i * stripeW;
    const x1 = x0 + stripeW + 0.0002;
    let poly = [
      toWorld(x0, -ribbonH / 2),
      toWorld(x1, -ribbonH / 2),
      toWorld(x1, ribbonH / 2),
      toWorld(x0, ribbonH / 2),
    ];
    poly = clipPolyHalfPlane(poly, 1, 0, maxX);
    poly = clipPolyHalfPlane(poly, -1, 0, maxX);
    if (poly.length >= 3) {
      parts.push(extrudePoly(poly, zBack, zFront, color));
    }
  }

  // Thin raised contrasting edge piping along both top & bottom borders of the diagonal ribbon
  const pipeHex = shadeHex(bandHex, -0.26);
  const pipeHalfH = 0.0011;
  for (const edgeSign of [-1, 1]) {
    const lyCenter = edgeSign * (ribbonH / 2 + 0.0003);
    let pipePoly = [
      toWorld(-totalLen / 2, lyCenter - pipeHalfH),
      toWorld(totalLen / 2, lyCenter - pipeHalfH),
      toWorld(totalLen / 2, lyCenter + pipeHalfH),
      toWorld(-totalLen / 2, lyCenter + pipeHalfH),
    ];
    pipePoly = clipPolyHalfPlane(pipePoly, 1, 0, maxX);
    pipePoly = clipPolyHalfPlane(pipePoly, -1, 0, maxX);
    if (pipePoly.length >= 3) {
      parts.push(extrudePoly(pipePoly, zFront - 0.0014, zFront + 0.0007, pipeHex));
    }
  }

  // Tight contour-matched side wrap clips at both ends + matching piping cuffs
  const wrapYLeft = ribbonY - Math.tan(angle) * 0.045;
  const wrapYRight = ribbonY + Math.tan(angle) * 0.045;
  const wrapH = ribbonH / cosA;
  addBox(parts, 0.0026, wrapH, 0.0148, -0.0448, wrapYLeft, 0.0044, shadeHex(bandHex, -0.09));
  addBox(parts, 0.0026, wrapH, 0.0148, 0.0448, wrapYRight, 0.0044, shadeHex(bandHex, -0.09));

  const cuffOffY = wrapH / 2 + 0.0004;
  for (const sy of [-1, 1]) {
    addBox(parts, 0.0030, 0.0020, 0.0156, -0.0449, wrapYLeft + sy * cuffOffY, 0.0046, pipeHex);
    addBox(parts, 0.0030, 0.0020, 0.0156, 0.0449, wrapYRight + sy * cuffOffY, 0.0046, pipeHex);
  }

  // 6:1 ribbon-face cleanly offset in front of stripes (+0.0009m)
  const ribbonFace = makeNamedFaceQuad('ribbon-face', 0.060, 0.010, CREAM, material);
  ribbonFace.position.set(0, ribbonY, zFront + 0.0009);
  ribbonFace.rotation.z = angle;

  return { parts, ribbonFace };
}

/**
 * Builds a forked (swallowtail) ribbon tail hanging downward.
 */
function buildForkedTail(w, len, depth, colorHex) {
  const halfW = w / 2;
  const notchY = -len + w * 0.56;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, -len);
  shape.lineTo(0, notchY);
  shape.lineTo(-halfW, -len);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  const painted = paintGeometry(geo, colorHex);
  geo.dispose();
  return painted;
}

/**
 * Builds the `champion` style parallel-sided diagonal sash wrapped cleanly around
 * the lower-right corner, with piped edge borders, a rich layered keeper knot/pin
 * fold, `ribbon-face` strictly centered inside the sash, and forked tails clear
 * of `ribbon-face` while staying strictly y >= 0.
 */
function buildChampionSash(accentHex, baseLift, material) {
  const parts = [];
  const darkAccent = shadeHex(accentHex, -0.10);
  const pipeHex = shadeHex(accentHex, -0.24);
  const brightAccent = shadeHex(accentHex, 0.14);
  const zBack = 0.0066;
  const zFront = 0.0120;
  const maxX = 0.0454;

  const angle = THREE.MathUtils.degToRad(38);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const halfLen = 0.060;
  const halfW = 0.0102; // 20.4mm broad parallel sash

  // Center of the clipped diagonal segment inside the lower-right corner
  const cx = 0.0195;
  const cy = baseLift + 0.0205;

  const toWorld = (lx, ly) => [
    cx + lx * cosA - ly * sinA,
    cy + lx * sinA + ly * cosA,
  ];

  // Build exact parallel-sided diagonal band and clip flush to x <= maxX and y >= baseLift
  let poly = [
    toWorld(-halfLen, -halfW),
    toWorld(halfLen, -halfW),
    toWorld(halfLen, halfW),
    toWorld(-halfLen, halfW),
  ];
  poly = clipPolyHalfPlane(poly, 1, 0, maxX);
  poly = clipPolyHalfPlane(poly, 0, -1, -baseLift);
  parts.push(extrudePoly(poly, zBack, zFront, accentHex));

  // Subtle piped edge borders along both edges of the sash (clipped to exact same bounds)
  const pipeHalf = 0.0010;
  for (const edgeSign of [-1, 1]) {
    const lyCenter = edgeSign * (halfW + 0.0002);
    let pipePoly = [
      toWorld(-halfLen, lyCenter - pipeHalf),
      toWorld(halfLen, lyCenter - pipeHalf),
      toWorld(halfLen, lyCenter + pipeHalf),
      toWorld(-halfLen, lyCenter + pipeHalf),
    ];
    pipePoly = clipPolyHalfPlane(pipePoly, 1, 0, maxX);
    pipePoly = clipPolyHalfPlane(pipePoly, 0, -1, -baseLift);
    if (pipePoly.length >= 3) {
      parts.push(extrudePoly(pipePoly, zFront - 0.0012, zFront + 0.0006, pipeHex));
    }
  }

  // Clean right-side wrap matching the exact right edge of the clipped sash + piping cuffs
  const rightMidY = cy + (maxX - cx) * Math.tan(angle);
  const rightSpan = (halfW * 2) / cosA;
  addBox(parts, 0.0026, rightSpan, 0.0154, 0.0448, rightMidY, 0.0044, darkAccent);
  for (const sy of [-1, 1]) {
    addBox(parts, 0.0030, 0.0020, 0.0160, 0.0449, rightMidY + sy * (rightSpan / 2 + 0.0003), 0.0045, pipeHex);
  }

  // Clean bottom-edge wrap matching the exact bottom edge of the clipped sash
  const botMidX = cx - (cy - baseLift) / Math.tan(angle);
  const botSpan = (halfW * 2) / sinA;
  addBox(parts, botSpan, 0.0032, 0.0170, botMidX, baseLift + 0.0010, 0.0034, darkAccent);

  // Subtle rear corner return tucked cleanly outside back-face (on the right margin)
  addBox(parts, 0.0052, rightSpan * 0.85, 0.0024, 0.0422, rightMidY, -0.0034, darkAccent);

  // Richer layered keeper knot & pin fold placed cleanly below ribbon-face near lower-right corner
  const knotX = 0.030;
  const knotY = baseLift + 0.0125;
  // Base folded keeper backing band
  addBox(parts, 0.0114, 0.0074, 0.0028, knotX, knotY, zFront + 0.0010, darkAccent, 0, 0, 0.14);
  // Layered raised central keeper cushion
  addBox(parts, 0.0086, 0.0086, 0.0034, knotX, knotY + 0.0002, zFront + 0.0022, brightAccent, 0, 0, 0.14);
  // Diagonal pinched cross-fold wrap strip hugging the keeper knot
  addBox(parts, 0.0122, 0.0026, 0.0042, knotX, knotY + 0.0002, zFront + 0.0024, pipeHex, 0, 0, -0.45);
  // Faceted pyramidal brass pin stud at center of keeper knot
  addPyramidPin(parts, 0.0022, 0.0018, knotX, knotY + 0.0003, zFront + 0.0042, brightAccent, 1);

  // Two forked swallowtail tails draping cleanly below baseLift while staying strictly y >= 0.0005
  const tail1 = buildForkedTail(0.0095, 0.0225, 0.0020, accentHex);
  tail1.rotateZ(-0.14);
  tail1.translate(knotX - 0.0032, knotY - 0.001, zFront + 0.0016);
  parts.push(tail1);

  const tail2 = buildForkedTail(0.0090, 0.0205, 0.0018, darkAccent);
  tail2.rotateZ(0.22);
  tail2.translate(knotX + 0.0036, knotY - 0.0015, zFront + 0.0004);
  parts.push(tail2);

  // Crisp raised central pleat ridges down both tails so they catch directional light
  const pleat1 = new THREE.BufferGeometry();
  {
    const tmp = [];
    addTriPrismRib(tmp, 0.0135, 0.0010, 0.0008, 0, -0.0085, 0.0010, brightAccent, true, 1);
    const g = tmp[0];
    g.rotateZ(-0.14);
    g.translate(knotX - 0.0032, knotY - 0.001, zFront + 0.0016);
    parts.push(g);
  }
  {
    const tmp = [];
    addTriPrismRib(tmp, 0.0120, 0.0009, 0.0007, 0, -0.0080, 0.0009, accentHex, true, 1);
    const g = tmp[0];
    g.rotateZ(0.22);
    g.translate(knotX + 0.0036, knotY - 0.0015, zFront + 0.0004);
    parts.push(g);
  }
  pleat1.dispose();

  // 6:1 ribbon-face strictly inscribed inside the parallel sash with >6mm brass border all around
  const ribbonFace = makeNamedFaceQuad('ribbon-face', 0.045, 0.0075, CREAM, material);
  ribbonFace.position.set(cx, cy, zFront + 0.0009);
  ribbonFace.rotation.z = angle;

  return { parts, ribbonFace };
}

/**
 * Adds classic 360-degree back-of-packet paper craft:
 * - Vertical overlapping centre paper seam strip above/below the rear border frame
 *   (strictly outside `back-face`)
 * - Crisp triangular rear corner tuck accents at the 4 corners of the rear border frame
 */
function buildBackPaperCraft(
  backCY,
  backW,
  backH,
  backBorderBar,
  backOuterZ,
  pouchY0,
  pouchY1,
  hasLowerBand,
  paperHex
) {
  const parts = [];
  const seamHex = shadeHex(paperHex, -0.10);
  const lipHex = shadeHex(paperHex, -0.22);
  const tuckHex = shadeHex(paperHex, -0.16);

  const frameTop = backCY + backH / 2 + backBorderBar;
  const frameBot = backCY - backH / 2 - backBorderBar;

  // Top vertical overlapping centre paper seam strip (above rear border frame up to pouchY1)
  const topH = pouchY1 - frameTop;
  if (topH > 0.002) {
    const topMidY = (frameTop + pouchY1) / 2;
    addBox(parts, 0.0092, topH - 0.0006, 0.0016, 0, topMidY, -0.0052, seamHex, -0.32, 0, 0);
    // Crisp overlap shadow edge along the right side of the centre seam
    addTriPrismRib(parts, topH - 0.0012, 0.0008, 0.0009, 0.0044, topMidY, -0.0059, lipHex, true, -1);
  }

  // Bottom vertical overlapping centre paper seam strip (below rear border frame;
  // on plain/surprise where the lower band wraps the lower pouch, anchor on bottom gusset)
  if (!hasLowerBand) {
    const botH = frameBot - pouchY0;
    if (botH > 0.002) {
      const botMidY = (pouchY0 + frameBot) / 2;
      addBox(parts, 0.0092, botH - 0.0006, 0.0016, 0, botMidY, -0.0056, seamHex, 0.28, 0, 0);
      addTriPrismRib(parts, botH - 0.0012, 0.0008, 0.0009, 0.0044, botMidY, -0.0063, lipHex, true, -1);
    }
  } else {
    // Neat vertical overlap seam tab on the rear bottom gusset below the lower band
    const gussetH = pouchY0 - 0.0012;
    const gussetMidY = 0.0006 + gussetH / 2;
    addBox(parts, 0.0092, gussetH, 0.0014, 0, gussetMidY, -0.0046, seamHex);
    addTriPrismRib(parts, gussetH - 0.0008, 0.0008, 0.0009, 0.0044, gussetMidY, -0.0052, lipHex, true, -1);
  }

  // Crisp triangular rear corner tuck accents seated on the 4 outer corners of the rear border frame
  // (strictly outside `back-face` so `back-face` remains completely unobstructed)
  const outerHalfW = backW / 2 + backBorderBar;
  const outerHalfH = backH / 2 + backBorderBar;
  const tuckLen = 0.0056; // stays strictly outside `back-face` (0.0056 < 2 * backBorderBar = 0.0060)
  addCornerTuck(parts, -outerHalfW, backCY + outerHalfH, tuckLen, -tuckLen, backOuterZ + 0.0001, 0.0009, tuckHex, -1);
  addCornerTuck(parts, outerHalfW, backCY + outerHalfH, -tuckLen, -tuckLen, backOuterZ + 0.0001, 0.0009, tuckHex, -1);
  addCornerTuck(parts, -outerHalfW, backCY - outerHalfH, tuckLen, tuckLen, backOuterZ + 0.0001, 0.0009, tuckHex, -1);
  addCornerTuck(parts, outerHalfW, backCY - outerHalfH, -tuckLen, tuckLen, backOuterZ + 0.0001, 0.0009, tuckHex, -1);

  return parts;
}

export function createAsset(opts = {}) {
  const style = params.style.options.includes(opts.style)
    ? opts.style
    : params.style.default;
  const colorwayKey = COLORWAYS[opts.colorway]
    ? opts.colorway
    : params.colorway.default;
  const preset = COLORWAYS[colorwayKey];

  const paperColor = opts.paper ?? preset.paper;
  const bandColor =
    opts.band ??
    (style === 'surprise' && !opts.colorway ? NIGHT_NAVY : preset.band);
  const accentColor = opts.accent ?? preset.accent;
  const sealColor = opts.seal ?? preset.seal;

  const seamColor = shadeHex(paperColor, -0.11);
  const creaseColor = shadeHex(paperColor, -0.20);
  const bezelColor = shadeHex(paperColor, -0.22);
  const backplateColor = shadeHex(paperColor, -0.06);
  const flapColor = shadeHex(paperColor, 0.03);
  const crimpColor = shadeHex(paperColor, -0.06);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const root = new THREE.Group();
  root.name = 'seed-packet';

  // On champion, give the folded bottom gusset a slightly taller base fold so
  // the forked ribbon tails hang below the pouch bottom crease while keeping minY = 0
  const foldH = style === 'champion' ? 0.0135 : 0.009;
  const pouchY0 = foldH;
  const pouchY1 = 0.132;
  const crimpY1 = 0.139;

  const bodyParts = [];

  // 1. Folded bottom base/gusset (sits solidly at y = 0)
  bodyParts.push(...buildBottomFold(pouchY0, seamColor, creaseColor));

  // 2. Distinctly plump pillowed main pouch
  bodyParts.push(buildPillowPouch(pouchY0, pouchY1, paperColor));

  // 3. Chamfered raised side seams
  bodyParts.push(...buildSideSeams(pouchY0, pouchY1, seamColor));

  // 4. Chunky crimped zigzag top edge (7 bold teeth)
  bodyParts.push(buildTopCrimp(pouchY1, crimpY1, crimpColor));

  // 5. Front sleekly contoured 4-bar recessed bezel around `front-face` (0.065 x 0.078 m, exact 5:6)
  //    with stepped mitered inner bevel + 4 faceted corner pin accents
  const frontW = 0.065;
  const frontH = 0.078;
  const frontCY = style === 'champion' ? 0.070 : 0.067;
  const frontBezelBar = 0.0044;
  const frontInnerZ = 0.0056; // deeply seated inside the pillow (zero gap)
  const frontBackplateZ = 0.0095;
  const frontOuterZ = 0.0114; // sleek ~1.9mm real 3D recess preserving side pillow curve

  const frontBevelHex = shadeHex(paperColor, -0.10);
  const frontPinHex = shadeHex(bezelColor, -0.22);

  addSeatedBezel(
    bodyParts,
    0,
    frontCY,
    frontInnerZ,
    frontOuterZ,
    frontBackplateZ,
    frontW,
    frontH,
    frontBezelBar,
    bezelColor,
    backplateColor,
    {
      bevelW: 0.0017,
      bevelHex: frontBevelHex,
      pinHex: frontPinHex,
      skipTopLeftPin: style === 'odd',
    }
  );

  const frontFace = makeNamedFaceQuad('front-face', frontW, frontH, CREAM, material);
  frontFace.position.set(0, frontCY, frontBackplateZ + 0.0004);
  root.add(frontFace);

  // 6. Back sleek seated border strip around `back-face` (0.064 x 0.096 m, exact 2:3, facing -z)
  const backW = 0.064;
  const backH = 0.096;
  const backCY = style === 'plain' || style === 'surprise' ? 0.0745 : (pouchY0 + pouchY1) / 2;
  const backBorderBar = 0.0030;
  const backInnerZ = -0.0052; // deeply seated inside rear pillow (zero floating gap)
  const backBackplateZ = -0.0094;
  const backOuterZ = -0.0105; // sleek 1.1mm border letting top/bottom pillow tapers show in side view

  addSeatedBezel(
    bodyParts,
    0,
    backCY,
    backInnerZ,
    backOuterZ,
    backBackplateZ,
    backW,
    backH,
    backBorderBar,
    bezelColor,
    backplateColor
  );

  // Classic 360-degree back paper craft: vertical overlapping centre seam + corner tuck accents
  bodyParts.push(
    ...buildBackPaperCraft(
      backCY,
      backW,
      backH,
      backBorderBar,
      backOuterZ,
      pouchY0,
      pouchY1,
      style === 'plain' || style === 'surprise',
      paperColor
    )
  );

  const backFace = makeNamedFaceQuad('back-face', backW, backH, CREAM, material);
  backFace.position.set(0, backCY, backBackplateZ - 0.0004);
  backFace.rotation.y = Math.PI;
  root.add(backFace);

  // 7. Style-specific body features
  if (style === 'plain' || style === 'surprise') {
    const bandY1 = frontCY - frontH / 2 - frontBezelBar - 0.0008;
    const bandY0 = pouchY0 + 0.0004;
    const pipingHex = style === 'plain' ? shadeHex(accentColor, -0.04) : null;
    bodyParts.push(...buildLowerBand(bandY0, bandY1, bandColor, pipingHex));
  } else if (style === 'odd') {
    const { parts: oddParts, ribbonFace } = buildOddRibbon(
      bandColor,
      accentColor,
      0.095,
      material
    );
    bodyParts.push(...oddParts);
    root.add(ribbonFace);
  } else if (style === 'champion') {
    const { parts: champParts, ribbonFace } = buildChampionSash(
      accentColor,
      foldH,
      material
    );
    bodyParts.push(...champParts);
    root.add(ribbonFace);
  }

  // Merge all static body geometry into a single mesh
  const bodyGeo = mergeGeometries(bodyParts, false);
  for (const g of bodyParts) g.dispose();
  const bodyMesh = new THREE.Mesh(bodyGeo, material);
  bodyMesh.name = 'packet-body';
  root.add(bodyMesh);

  // 8. Hinged top flap (`rig.flap`: axis x, range [0, -160])
  // Pivot seated flush at top front fold line (z = +0.0032); clears top crimp through -160 deg
  const flapGroup = new THREE.Group();
  flapGroup.name = 'flap';
  flapGroup.position.set(0, pouchY1, 0.0032);

  const flapH = 0.020;
  const flapParts = buildFlapGeometry(0.088, flapH, flapColor, creaseColor);

  if (style === 'surprise') {
    const sealY = -flapH - 0.002;
    const sealZ = 0.0056;
    flapParts.push(...buildWaxSeal(sealY, sealZ, sealColor));

    // `seal-face` (~0.021m square, +z, mounted on the wax seal dome on the flap)
    const sealFace = makeNamedFaceQuad('seal-face', 0.021, 0.021, CREAM, material);
    sealFace.position.set(0, sealY, sealZ + 0.0036);
    flapGroup.add(sealFace);
  }

  const flapGeo = mergeGeometries(flapParts, false);
  for (const g of flapParts) g.dispose();
  const flapMesh = new THREE.Mesh(flapGeo, material);
  flapMesh.name = 'flap-mesh';
  flapGroup.add(flapMesh);
  root.add(flapGroup);

  // 9. Slide pull-tab (`rig.tab`: axis x, range [0, 0.02], present on EVERY style; empty except `surprise`)
  const tabGroup = new THREE.Group();
  tabGroup.name = 'tab';

  if (style === 'surprise') {
    const tabParts = [];
    const tabY = 0.118;
    const tabColor = accentColor;
    const tabEdge = shadeHex(accentColor, -0.14);
    const tabBead = shadeHex(accentColor, 0.12);

    // Inner sliding tongue + main pull handle
    addBox(tabParts, 0.022, 0.011, 0.0022, 0.034, tabY, 0.0002, tabEdge);
    addBox(tabParts, 0.0086, 0.013, 0.0034, 0.0488, tabY, 0.0002, tabColor);

    // Textured vertical grip ridges on front & back of the pull handle
    for (const gx of [0.0472, 0.0500]) {
      addTriPrismRib(tabParts, 0.0094, 0.0007, 0.0008, gx, tabY, 0.0019, tabEdge, true, 1);
      addTriPrismRib(tabParts, 0.0094, 0.0007, 0.0008, gx, tabY, -0.0015, tabEdge, true, -1);
    }

    // Crisp 6-sided vertical tip bead capping the outer pull edge
    const beadGeo = new THREE.CylinderGeometry(0.0021, 0.0021, 0.0136, 6);
    beadGeo.translate(0.0532, tabY, 0.0002);
    tabParts.push(paintGeometry(beadGeo, tabBead));
    beadGeo.dispose();

    const tabGeo = mergeGeometries(tabParts, false);
    for (const g of tabParts) g.dispose();
    const tabMesh = new THREE.Mesh(tabGeo, material);
    tabMesh.name = 'tab-mesh';
    tabGroup.add(tabMesh);
  }
  root.add(tabGroup);

  return root;
}

export default createAsset;
