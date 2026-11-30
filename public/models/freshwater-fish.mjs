import * as THREE from 'three';

const COLORWAYS = {
  perch: {
    body: '#637847',
    belly: '#ebe2c5',
    fin: '#cf6b36',
    patternColor: '#334029',
  },
  trout: {
    body: '#6b7e6b',
    belly: '#eae6dc',
    fin: '#8d7c63',
    patternColor: '#b85d52',
  },
  carp: {
    body: '#b88842',
    belly: '#f0e2c0',
    fin: '#a86432',
    patternColor: '#7d5424',
  },
  catfish: {
    body: '#5d645b',
    belly: '#dfd8c8',
    fin: '#4b5049',
    patternColor: '#353a35',
  },
  minnow: {
    body: '#69859c',
    belly: '#f2efe8',
    fin: '#8fa3b3',
    patternColor: '#3b536b',
  },
  eel: {
    body: '#4d5c43',
    belly: '#c9c49e',
    fin: '#3c4934',
    patternColor: '#2b3426',
  },
};

export const rig = {
  tail: { axis: 'y', range: [-20, 20] },
};

export const params = {
  kind: {
    type: 'choice',
    default: 'perch',
    options: ['perch', 'trout', 'carp', 'catfish', 'minnow', 'eel'],
  },
  pattern: {
    type: 'choice',
    default: 'bars',
    options: ['plain', 'bars', 'spots', 'stripe', 'scales'],
  },
  size: {
    type: 'number',
    default: 0.3,
    min: 0,
    max: 1,
  },
  seed: {
    type: 'number',
    default: 0,
    min: 0,
    max: 99,
    step: 1,
  },
  patternStrength: {
    type: 'number',
    default: 0.85,
    min: 0,
    max: 1,
    step: 0.05,
  },
  colorway: {
    type: 'choice',
    default: 'perch',
    options: ['perch', 'trout', 'carp', 'catfish', 'minnow', 'eel'],
  },
  body: { type: 'color', default: COLORWAYS.perch.body },
  belly: { type: 'color', default: COLORWAYS.perch.belly },
  fin: { type: 'color', default: COLORWAYS.perch.fin },
  patternColor: { type: 'color', default: COLORWAYS.perch.patternColor },
};

const EYE_DARK = new THREE.Color('#211f1d');
const EYE_HIGHLIGHT = new THREE.Color('#f9f5ec');
const MOUTH_CAVITY = new THREE.Color('#2c1e1d');

// ---------------------------------------------------------------------------
// Low-poly geometry builder (100% outward-wound, non-indexed, flat vertex colors)
// ---------------------------------------------------------------------------

class MeshBuilder {
  constructor() {
    this.positions = [];
    this.colors = [];
  }

  addTri(a, b, c, color) {
    this.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.colors.push(
      color.r, color.g, color.b,
      color.r, color.g, color.b,
      color.r, color.g, color.b,
    );
  }

  addQuad(a, b, c, d, color, color2 = color) {
    this.addTri(a, b, c, color);
    this.addTri(a, c, d, color2);
  }

  toGeometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    return geo;
  }
}

// ---------------------------------------------------------------------------
// Palette & pattern shading
// ---------------------------------------------------------------------------

function resolvePalette(opts, kind) {
  const cwKey = opts?.colorway && COLORWAYS[opts.colorway]
    ? opts.colorway
    : (COLORWAYS[kind] ? kind : 'perch');
  const cw = COLORWAYS[cwKey];

  const body = new THREE.Color(opts?.body || cw.body);
  const belly = new THREE.Color(opts?.belly || cw.belly);
  const fin = new THREE.Color(opts?.fin || cw.fin);
  const patternColor = new THREE.Color(opts?.patternColor || cw.patternColor);

  const darkAnchor = new THREE.Color('#211f1d');
  const lightAnchor = new THREE.Color('#f9f5ec');
  // 4-band smooth countershading from dark dorsal spine -> flank -> pale belly
  const bodyDark = body.clone().lerp(darkAnchor, 0.28);
  const bodyUpper = body.clone().lerp(darkAnchor, 0.07);
  const bodyMid = body.clone().lerp(belly, 0.16);
  const bodyBelly = body.clone().lerp(belly, 0.58);
  const finDark = fin.clone().lerp(darkAnchor, 0.22);
  const eyeSocket = body.clone().lerp(darkAnchor, 0.34);
  const haloTint = belly.clone().lerp(lightAnchor, 0.35);

  return {
    body,
    bodyDark,
    bodyUpper,
    bodyMid,
    bodyBelly,
    belly,
    fin,
    finDark,
    eyeSocket,
    patternColor,
    haloTint,
  };
}

// ---------------------------------------------------------------------------
// Seeded PRNG & Organic Pattern Engine (countershading + natural markings)
// ---------------------------------------------------------------------------

function mulberry32(seedInt) {
  let a = (seedInt >>> 0) + 0x6D2B79F5;
  return function () {
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(seedInt, x, y) {
  let h = (seedInt * 374761393 + Math.floor(x * 1000) * 668265263 + Math.floor(y * 1000) * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Smoothly subdivides trunk stations (between tail peduncle and gill) so organic
// patterns (wobbly saddles, scattered spots, broken lateral line, scale rows)
// have fine enough facets while keeping every kind strictly < 900 tris.
function subdivideTrunkStations(stations, extraMidSegs) {
  if (!extraMidSegs || extraMidSegs <= 0) return stations;
  // Insert midpoints in the main trunk span [1 .. stations.length - 4]
  const startIdx = 1;
  const endIdx = Math.max(startIdx + 1, stations.length - 4);
  const spanCount = endIdx - startIdx;
  const step = spanCount / extraMidSegs;
  const insertAt = new Set();
  for (let k = 0; k < extraMidSegs; k++) {
    const idx = Math.min(endIdx - 1, startIdx + Math.floor(k * step));
    insertAt.add(idx);
  }
  const out = [];
  for (let i = 0; i < stations.length; i++) {
    out.push(stations[i]);
    if (insertAt.has(i) && i + 1 < stations.length) {
      const a = stations[i];
      const b = stations[i + 1];
      out.push({
        z: (a.z + b.z) * 0.5,
        yTop: (a.yTop + b.yTop) * 0.5,
        yBot: (a.yBot + b.yBot) * 0.5,
        w: (a.w + b.w) * 0.5,
        flatTop: ((a.flatTop || 0) + (b.flatTop || 0)) * 0.5,
        wideLow: ((a.wideLow || 0) + (b.wideLow || 0)) * 0.5,
        xOff: ((a.xOff || 0) + (b.xOff || 0)) * 0.5,
        yOff: ((a.yOff || 0) + (b.yOff || 0)) * 0.5,
      });
    }
  }
  return out;
}

function createPatternContext(pattern, kind, seed, patternStrength, pal) {
  const seedInt = Math.floor(Number.isFinite(seed) ? seed : 0) & 0x7fffffff;
  const kindHash = kind.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const rng = mulberry32(seedInt * 1013 + kindHash);
  const strength = Math.max(0, Math.min(1, Number.isFinite(patternStrength) ? patternStrength : 0.85));
  // How hard a mark's middle takes the pattern colour: at 1 it reaches the full colour (pass 3, 2026-11-24).
  const gain = strength > 0.001 ? 0.5 + strength : 0;

  // Pre-generate organic bars (5..7 uneven saddles widest at back, tapering toward belly)
  const barCount = kind === 'eel' ? 7 : (5 + Math.floor(rng() * 3)); // 5, 6, or 7
  const bars = [];
  for (let b = 0; b < barCount; b++) {
    const baseU = 0.08 + (b + 0.5) * (0.80 / barCount);
    const jitter = (rng() - 0.5) * (0.38 / barCount);
    const u = Math.max(0.05, Math.min(0.90, baseU + jitter));
    const halfW = (0.026 + rng() * 0.026) * (b === 0 || b === barCount - 1 ? 0.82 : 1.0);
    const reachV = 0.22 + rng() * 0.24; // how low toward belly this bar reaches
    const wobbleAmp = (rng() - 0.5) * 0.055;
    const wobblePhase = rng() * Math.PI * 2;
    const slant = (rng() - 0.5) * 0.06;
    const fade = (b === 0 || b === barCount - 1) ? (0.52 + rng() * 0.18) : (0.82 + rng() * 0.18);
    bars.push({ u, halfW, reachV, wobbleAmp, wobblePhase, slant, fade });
  }

  // Pre-generate organic spots (mixed sizes, denser on back/upper flank, occasional pale char halo)
  const spotCount = kind === 'eel' ? 9 : 11 + Math.floor(rng() * 4);
  const spots = [];
  for (let s = 0; s < spotCount; s++) {
    const u = 0.05 + rng() * 0.85;
    // Bias v toward back & upper flank (0.36..1.0), leaving belly clear
    const v = 0.34 + Math.pow(rng(), 0.72) * 0.66;
    const side = rng() < 0.5 ? 1 : -1;
    const r = 0.055 + Math.pow(rng(), 1.3) * 0.05;
    const hasHalo = rng() < 0.36 && r > 0.075; // char-like pale ring around some larger spots
    const intensity = 0.68 + rng() * 0.32;
    spots.push({ u, v, side, r, hasHalo, intensity });
  }

  // Pre-generate lateral-line stripe breaks & gentle body-curve wave
  const breakCount = 1 + Math.floor(rng() * 3); // 1..3 organic breaks/dots
  const stripeBreaks = [];
  for (let k = 0; k < breakCount; k++) {
    stripeBreaks.push({
      u: 0.16 + rng() * 0.56,
      w: 0.022 + rng() * 0.032,
    });
  }
  const stripePhase = rng() * Math.PI * 2;
  const stripeFreq = 4.5 + rng() * 2.5;

  // Scale row jitter parameters
  const scalePhase = rng() * 10.0;

  function sampleCountershade(v, u, side) {
    // 4-band smooth countershading from dark back (v=1) through flank to pale belly (v=0)
    const c = new THREE.Color();
    if (v >= 0.78) {
      c.copy(pal.bodyDark).lerp(pal.bodyUpper, smoothstep(0.98, 0.78, v));
    } else if (v >= 0.52) {
      c.copy(pal.bodyUpper).lerp(pal.bodyMid, smoothstep(0.78, 0.52, v));
    } else if (v >= 0.25) {
      c.copy(pal.bodyMid).lerp(pal.bodyBelly, smoothstep(0.52, 0.25, v));
    } else {
      c.copy(pal.bodyBelly).lerp(pal.belly, smoothstep(0.25, 0.06, v));
    }
    // Subtle organic micro-variation so even plain fish feel natural
    const micro = (hash2D(seedInt + 19, u * 7 + side * 3, v * 7) - 0.5) * 0.06;
    if (micro > 0) c.lerp(pal.belly, micro);
    else if (micro < 0) c.lerp(pal.bodyDark, -micro);
    return c;
  }

  function evaluateBodyTri(u, v, side, isHead, pu = u, pv = v) {
    const base = sampleCountershade(v, u, side);
    if (pattern === 'plain' || strength <= 0.001) return base;
    // A stripe and scales are read at the middle of the quad the face is half of, so both halves agree and the
    // band runs clean; bars and spots stay face by face, so their edges stay ragged and round (pass 3).
    if (pattern === 'stripe' || pattern === 'scales') {
      u = pu;
      v = pv;
    }

    // Smooth belly fade: patterns fade away cleanly before reaching pale belly
    const bellyFade = smoothstep(0.16, 0.44, v);
    // Gentle head fade: markings soften across the gill/cheek onto the snout
    const headFade = isHead ? smoothstep(0.96, 0.80, u) : 1.0;
    const mask = bellyFade * headFade * gain;
    if (mask <= 0.005) return base;

    if (pattern === 'bars') {
      let barWeight = 0;
      for (let b = 0; b < bars.length; b++) {
        const bar = bars[b];
        if (v < bar.reachV - 0.08) continue;
        // Saddle width widest at back (v=1), tapering smoothly toward bar.reachV
        const vTaper = smoothstep(bar.reachV - 0.05, 0.92, v);
        const localHalfW = bar.halfW * (0.28 + 0.95 * vTaper);
        // Wobble + slant along flank height
        const uCenter = bar.u + (1 - v) * bar.slant + Math.sin(v * 7.5 + bar.wobblePhase) * bar.wobbleAmp;
        const dist = Math.abs(u - uCenter);
        if (dist < localHalfW * 1.35) {
          const w = (1 - smoothstep(localHalfW * 0.35, localHalfW * 1.35, dist)) * vTaper * bar.fade;
          if (w > barWeight) barWeight = w;
        }
      }
      if (barWeight > 0.02) {
        return base.lerp(pal.patternColor, Math.min(1, barWeight * mask * 1.15));
      }
      return base;
    }

    if (pattern === 'spots') {
      let spotW = 0;
      let haloW = 0;
      for (let s = 0; s < spots.length; s++) {
        const sp = spots[s];
        // Mirror slightly asymmetrically so both sides look natural & balanced
        const sideMatch = sp.side === side ? 1.0 : 0.0;
        const du = (u - sp.u) * (sideMatch ? 1.0 : 1.05);
        const dv = (v - sp.v) * 0.85;
        // Evaluate primary side spots + slight offset mirror spots on opposite side
        const dist = sideMatch
          ? Math.hypot(du, dv)
          : Math.hypot((u - ((sp.u * 0.88 + 0.06) % 0.92)) * 1.0, (v - Math.min(0.98, sp.v + 0.04)) * 0.85);
        if (dist < sp.r) {
          const w = (1 - smoothstep(sp.r * 0.45, sp.r, dist)) * sp.intensity;
          if (w > spotW) spotW = w;
        } else if (sp.hasHalo && dist < sp.r * 1.55) {
          const hw = (1 - smoothstep(sp.r, sp.r * 1.55, dist)) * 0.55;
          if (hw > haloW) haloW = hw;
        }
      }
      if (spotW > 0.05) {
        return base.lerp(pal.patternColor, Math.min(1, spotW * mask * 1.25));
      }
      if (haloW > 0.05) {
        return base.lerp(pal.haloTint, Math.min(0.55, haloW * mask));
      }
      return base;
    }

    if (pattern === 'stripe') {
      // Curved lateral line starting just behind gill (u≈0.84), narrowing & fading toward tail
      if (u < 0.04 || u > 0.86) return base;
      const vCurve = 0.50 + 0.07 * Math.sin(u * Math.PI * 1.15 - 0.25) + 0.025 * Math.sin(u * stripeFreq + stripePhase);
      const tailTaper = smoothstep(0.04, 0.42, u);
      const gillFade = smoothstep(0.86, 0.76, u);
      const halfBand = 0.055 + 0.065 * tailTaper;
      const distV = Math.abs(v - vCurve);
      if (distV < halfBand * 1.3) {
        let w = (1 - smoothstep(halfBand * 0.35, halfBand * 1.3, distV)) * (0.45 + 0.55 * tailTaper) * gillFade;
        // Natural breaks / dotted dashes along the lateral line
        for (let k = 0; k < stripeBreaks.length; k++) {
          const br = stripeBreaks[k];
          const db = Math.abs(u - br.u);
          if (db < br.w) {
            w *= smoothstep(br.w * 0.2, br.w, db) * 0.25;
          }
        }
        if (w > 0.04) {
          return base.lerp(pal.patternColor, Math.min(1, w * gain * bellyFade * 1.18));
        }
      }
      return base;
    }

    if (pattern === 'scales') {
      // Organic scale rows following the body curve — NO checkerboard!
      // Each scale gets a unique seeded shade, darker along its rear/upper rim, fading toward belly
      const rowPos = v * 5.2;
      const rowIdx = Math.floor(rowPos);
      const rowFrac = rowPos - rowIdx; // 0..1 within row
      const colPos = u * 11.5 + (rowIdx % 2) * 0.46 + Math.sin(v * 4.0 + scalePhase) * 0.18;
      const colIdx = Math.floor(colPos);
      const colFrac = colPos - colIdx;

      const cellRand = hash2D(seedInt + 71, colIdx + side * 13, rowIdx * 7 + 3);
      // Darker toward each scale's rear edge & upper rim, lighter toward its center
      const rimDark = smoothstep(0.45, 0.96, 1 - colFrac) * 0.55 + smoothstep(0.55, 0.98, rowFrac) * 0.35;
      const dorsalBoost = 0.35 + 0.65 * smoothstep(0.28, 0.92, v);
      const darkAmt = (rimDark * 0.65 + (cellRand - 0.35) * 0.55) * dorsalBoost * mask;
      if (darkAmt > 0.02) {
        return base.lerp(pal.patternColor, Math.min(0.85, darkAmt));
      }
      if (darkAmt < -0.02) {
        return base.lerp(pal.haloTint, Math.min(0.26, -darkAmt * 0.65));
      }
      return base;
    }

    return base;
  }

  // Subtle organic fin markings for patterned fish
  function evaluateFinColor(finKind, segIdx, nSegs, isTip, defaultColor) {
    if (pattern === 'plain' || strength <= 0.05) return defaultColor;
    const t = nSegs > 1 ? segIdx / (nSegs - 1) : 0.5;
    const h = hash2D(seedInt + 137, segIdx * 3.1 + (isTip ? 11 : 2), finKind.length * 5.3);

    if (pattern === 'bars') {
      // Darker edges on perch spiny dorsal & faint bars on catfish/eel long tails
      if (finKind === 'dorsal' && isTip) {
        return defaultColor.clone().lerp(pal.patternColor, Math.min(0.72, (0.45 + 0.3 * h) * strength));
      }
      if (finKind === 'tail' && (segIdx % 2 === 0 || h > 0.55)) {
        return defaultColor.clone().lerp(pal.patternColor, Math.min(0.55, 0.38 * strength));
      }
    } else if (pattern === 'spots') {
      // Small scattered spots on trout/char dorsal & tail fins
      if ((finKind === 'dorsal' || finKind === 'tail') && h > 0.48) {
        return defaultColor.clone().lerp(pal.patternColor, Math.min(0.85, (0.55 + 0.35 * h) * strength));
      }
    } else if (pattern === 'stripe') {
      if (finKind === 'tail' && Math.abs(t - 0.5) < 0.25) {
        return defaultColor.clone().lerp(pal.patternColor, Math.min(0.55, 0.42 * strength));
      }
    } else if (pattern === 'scales') {
      if ((finKind === 'dorsal' || finKind === 'tail') && !isTip) {
        return defaultColor.clone().lerp(pal.patternColor, Math.min(0.45, (0.25 + 0.2 * h) * strength));
      }
    }
    return defaultColor;
  }

  return {
    seedInt,
    strength,
    evaluateBodyTri,
    evaluateFinColor,
    flipDiag: (i, j) => hash2D(seedInt + 29, i * 1.7, j * 2.3) > 0.5,
  };
}

// 10-vertex cross-section ring:
// 0: top center (0, yTop)
// 1: upper-right (+x, +y)
// 2: mid-upper-right (+x, +ySmall)
// 3: mid-lower-right (+x, -ySmall)
// 4: lower-right (+x, -y)
// 5: bottom center (0, yBot)
// 6: lower-left (-x, -y)
// 7: mid-lower-left (-x, -ySmall)
// 8: mid-upper-left (-x, +ySmall)
// 9: upper-left (-x, +y)
function makeRingPoints(station, fatX, fatY) {
  const z = station.z;
  const xOff = station.xOff || 0;
  const yOff = station.yOff || 0;
  const yTop = station.yTop * fatY + yOff;
  const yBot = station.yBot * fatY + yOff;
  const w = station.w * fatX;
  const flatTop = station.flatTop || 0; // 0..1 flattens top crown (catfish)
  const wideLow = station.wideLow || 0; // shifts max width slightly lower

  const yMid = (yTop + yBot) * 0.5;
  const halfH = Math.max(0.004, (yTop - yBot) * 0.5);

  const y1 = yMid + halfH * (0.72 + flatTop * 0.18);
  const w1 = w * (0.58 + flatTop * 0.24);

  const y2 = yMid + halfH * (0.24 - wideLow * 0.08);
  const w2 = w * (0.98 - wideLow * 0.04);

  const y3 = yMid - halfH * (0.24 + wideLow * 0.06);
  const w3 = w * (0.96 + wideLow * 0.04);

  const y4 = yMid - halfH * 0.74;
  const w4 = w * (0.56 + wideLow * 0.14);

  return [
    [xOff, yTop, z],
    [xOff + w1, y1, z],
    [xOff + w2, y2, z],
    [xOff + w3, y3, z],
    [xOff + w4, y4, z],
    [xOff, yBot, z],
    [xOff - w4, y4, z],
    [xOff - w3, y3, z],
    [xOff - w2, y2, z],
    [xOff - w1, y1, z],
  ];
}

function getBaseBandColor(j, pal) {
  if (j === 0 || j === 9) return pal.bodyDark;
  if (j === 1 || j === 8) return pal.bodyUpper;
  if (j === 2 || j === 7) return pal.bodyMid;
  if (j === 3 || j === 6) return pal.bodyBelly;
  return pal.belly; // j === 4 || j === 5
}

// Radial height v in [0..1] (0 = belly center, 1 = dorsal spine) for each of the 10 ring vertices
const RING_V = [1.0, 0.84, 0.60, 0.36, 0.14, 0.0, 0.14, 0.36, 0.60, 0.84];

// Builds the main lofted body with an open mouth recess at the nose
function buildBodyLoft(builder, stations, fatX, fatY, patCtx, pal, mouthCfg) {
  const rings = stations.map((s) => makeRingPoints(s, fatX, fatY));
  const nRings = rings.length;
  const nSegs = nRings - 1;
  const zMin = stations[0].z;
  const zMax = stations[nRings - 1].z;
  const zSpan = Math.max(1e-5, zMax - zMin);

  // Loft outer skin (outward-wound) with organic per-triangle continuous (u, v) pattern evaluation
  // and seeded diagonal variation to eliminate any geometric grid/checkerboard feel!
  for (let i = 0; i < nSegs; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const u0 = (stations[i].z - zMin) / zSpan;
    const u1 = (stations[i + 1].z - zMin) / zSpan;
    const isHead = u0 > 0.72;
    for (let j = 0; j < 10; j++) {
      const jn = (j + 1) % 10;
      const side = j < 5 ? 1 : -1;
      if (i === nSegs - 1 && (j === 4 || j === 5)) {
        builder.addQuad(r0[j], r1[j], r1[jn], r0[jn], MOUTH_CAVITY, MOUTH_CAVITY);
      } else {
        const v0 = RING_V[j];
        const v1 = RING_V[jn];
        if (patCtx.flipDiag(i, j)) {
          // Alternate diagonal (r0[j]-r1[j]-r0[jn] & r1[j]-r1[jn]-r0[jn])
          const uA = (u0 + u1 + u0) / 3;
          const vA = (v0 + v0 + v1) / 3;
          const uB = (u1 + u1 + u0) / 3;
          const vB = (v0 + v1 + v1) / 3;
          const cA = patCtx.evaluateBodyTri(uA, vA, side, isHead, (u0 + u1) / 2, (v0 + v1) / 2);
          const cB = patCtx.evaluateBodyTri(uB, vB, side, isHead, (u0 + u1) / 2, (v0 + v1) / 2);
          builder.addTri(r0[j], r1[j], r0[jn], cA);
          builder.addTri(r1[j], r1[jn], r0[jn], cB);
        } else {
          // Standard diagonal (r0[j]-r1[j]-r1[jn] & r0[j]-r1[jn]-r0[jn])
          const uA = (u0 + u1 + u1) / 3;
          const vA = (v0 + v0 + v1) / 3;
          const uB = (u0 + u1 + u0) / 3;
          const vB = (v0 + v1 + v1) / 3;
          const cA = patCtx.evaluateBodyTri(uA, vA, side, isHead, (u0 + u1) / 2, (v0 + v1) / 2);
          const cB = patCtx.evaluateBodyTri(uB, vB, side, isHead, (u0 + u1) / 2, (v0 + v1) / 2);
          builder.addTri(r0[j], r1[j], r1[jn], cA);
          builder.addTri(r0[j], r1[jn], r0[jn], cB);
        }
      }
    }
  }

  // Rear cap at i = 0 (facing -z, tucked inside tail overlap)
  const rBack = rings[0];
  const backCenter = [
    stations[0].xOff || 0,
    ((stations[0].yTop + stations[0].yBot) * 0.5) * fatY + (stations[0].yOff || 0),
    stations[0].z,
  ];
  for (let j = 0; j < 10; j++) {
    const jn = (j + 1) % 10;
    builder.addTri(backCenter, rBack[j], rBack[jn], pal.bodyDark);
  }

  // Front cap at i = last (facing +z) with smooth rounded upper snout lip
  // and clean dark recessed mouth cavity tucked behind the integrated lower jaw
  const rFront = rings[nRings - 1];
  const sFront = stations[nRings - 1];
  const noseX = sFront.xOff || 0;
  const noseY = ((sFront.yTop + sFront.yBot) * 0.5) * fatY + (sFront.yOff || 0);
  const noseZ = sFront.z;
  const frontH = Math.max(0.01, (sFront.yTop - sFront.yBot) * fatY);

  const mouthDepth = mouthCfg?.depth || 0.038;
  const mouthYShift = (mouthCfg?.yShift || -0.006) * fatY;
  const lipDrop = (mouthCfg?.lipDrop || 0.08) * frontH;
  const cavityPoint = [noseX, noseY + mouthYShift, noseZ - mouthDepth];

  // Smooth rounded upper snout tip (slightly curved forward & gently down into upper lip)
  const noseTip = [noseX, noseY + frontH * 0.14 - lipDrop, noseZ + (mouthCfg?.noseProtrude || 0.013)];
  for (const j of [8, 9, 0, 1]) {
    const jn = (j + 1) % 10;
    builder.addTri(noseTip, rFront[jn], rFront[j], j === 9 || j === 0 ? pal.bodyDark : pal.body);
  }
  // Upper mouth roof sloping cleanly back from upper lip corners into dark cavity
  // (100% +z outward-wound & overlapping upward into noseTip so zero background slit leaks in front view)
  const roofAnchor = [noseX, noseTip[1] + frontH * 0.08, noseZ + (mouthCfg?.noseProtrude || 0.013) * 0.55];
  builder.addTri(roofAnchor, cavityPoint, rFront[2], MOUTH_CAVITY);
  builder.addTri(roofAnchor, rFront[8], cavityPoint, MOUTH_CAVITY);
  builder.addTri(noseTip, rFront[2], roofAnchor, MOUTH_CAVITY);
  builder.addTri(noseTip, roofAnchor, rFront[8], MOUTH_CAVITY);

  // Lower mouth cavity funnel (j = 2..7) recessed inward to cavityPoint
  for (const j of [2, 3, 4, 5, 6, 7]) {
    const jn = (j + 1) % 10;
    builder.addTri(cavityPoint, rFront[jn], rFront[j], MOUTH_CAVITY);
  }
}

// Builds a seamless, organic 5-vertex U-trough lower jaw inside the 'jaw' group
// whose cross-section matches the lower half of the 10-vertex body loft so it
// flows naturally out of the throat/chin with zero protruding block or hinge gap.
function buildLowerJaw(jawBuilder, jawCfg, fatX, fatY, pal) {
  const {
    wBase,
    wMid,
    wFront,
    zBack = -0.014,
    zMid,
    zFront,
    yRimBase = 0.003,
    yRimMid,
    yRimFront,
    yChinBase,
    yChinMid,
    yChinFront,
    zCurve = 0.008,
    tipOffsetX = 0,
    tipOffsetY = 0,
  } = jawCfg;

  const makeJawRing = (w, yRim, yChin, z, curve, t) => {
    const wx = w * fatX;
    const yr = yRim * fatY + tipOffsetY * t;
    const yc = yChin * fatY + tipOffsetY * t;
    const xo = tipOffsetX * t;
    const yCheek = yc + (yr - yc) * 0.36;
    const wCheek = wx * 0.68;
    return [
      [xo + wx, yr, z - curve],             // 0: right lip rim
      [xo + wCheek, yCheek, z - curve * 0.4], // 1: right lower cheek
      [xo, yc, z],                          // 2: bottom chin center
      [xo - wCheek, yCheek, z - curve * 0.4], // 3: left lower cheek
      [xo - wx, yr, z - curve],             // 4: left lip rim
    ];
  };

  const rings = [
    makeJawRing(wBase, yRimBase, yChinBase, zBack, 0, 0),
    makeJawRing(wMid, yRimMid, yChinMid, zMid, zCurve * 0.45, 0.55),
    makeJawRing(wFront, yRimFront, yChinFront, zFront, zCurve, 1.0),
  ];

  // Inner mouth floor center spine (slightly below lip rim for a cozy trough)
  const floorPts = [
    [0, (yRimBase - 0.004) * fatY, zBack],
    [tipOffsetX * 0.55, (yRimMid - 0.003) * fatY + tipOffsetY * 0.55, zMid - zCurve * 0.3],
    [tipOffsetX, (yRimFront - 0.002) * fatY + tipOffsetY, zFront - zCurve * 0.45],
  ];

  // Outer U-trough skin: 100% outward-wound, matching body lower flank + belly shading
  for (let k = 0; k < 2; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    // j=0 (right cheek) & j=3 (left cheek) -> bodyBelly; j=1,2 (underside chin) -> belly
    for (let j = 0; j < 4; j++) {
      const col = (j === 0 || j === 3) ? pal.bodyBelly : pal.belly;
      jawBuilder.addQuad(r0[j], r1[j], r1[j + 1], r0[j + 1], col);
    }
  }

  // Dark inner mouth floor (+y outward normal)
  for (let k = 0; k < 2; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    const f0 = floorPts[k];
    const f1 = floorPts[k + 1];
    jawBuilder.addQuad(r0[0], f0, f1, r1[0], MOUTH_CAVITY);
    jawBuilder.addQuad(f0, r0[4], r1[4], f1, MOUTH_CAVITY);
  }

  // Rounded chamfered front lower lip cap (+z outward normal)
  const rFront = rings[2];
  const fFront = floorPts[2];
  for (let j = 0; j < 4; j++) {
    const col = (j === 0 || j === 3) ? pal.bodyBelly : pal.belly;
    jawBuilder.addTri(fFront, rFront[j + 1], rFront[j], col);
  }

  // Rear cap tucked cleanly inside throat (-z outward normal)
  const rBack = rings[0];
  const fBack = floorPts[0];
  for (let j = 0; j < 4; j++) {
    jawBuilder.addTri(fBack, rBack[j], rBack[j + 1], MOUTH_CAVITY);
  }
}

// ---------------------------------------------------------------------------
// 3D Closed Outward-Wound Fins
// ---------------------------------------------------------------------------

function buildMedianFin(builder, rootPts, tipPts, baseThick, tipThick, color, rootColor = color, xOffs = null, patCtx = null, finKind = '') {
  const n = rootPts.length;
  const rR = [];
  const rL = [];
  const tR = [];
  const tL = [];

  for (let i = 0; i < n; i++) {
    const xo = xOffs ? xOffs[i] : 0;
    rR.push([xo + baseThick, rootPts[i][1], rootPts[i][0]]);
    rL.push([xo - baseThick, rootPts[i][1], rootPts[i][0]]);
    tR.push([xo + tipThick, tipPts[i][1], tipPts[i][0]]);
    tL.push([xo - tipThick, tipPts[i][1], tipPts[i][0]]);
  }

  let flip = false;
  for (let i = 0; i < n - 1; i++) {
    const dz1 = rootPts[i + 1][0] - rootPts[i][0];
    const dy1 = rootPts[i + 1][1] - rootPts[i][1];
    const dz2 = tipPts[i][0] - rootPts[i][0];
    const dy2 = tipPts[i][1] - rootPts[i][1];
    const nx = dy1 * dz2 - dz1 * dy2;
    if (Math.abs(nx) > 1e-7) {
      flip = nx < 0;
      break;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const baseC = (i % 2 === 0) ? color : rootColor;
    const cRoot = patCtx && finKind ? patCtx.evaluateFinColor(finKind, i, n - 1, false, baseC) : baseC;
    const cTip = patCtx && finKind ? patCtx.evaluateFinColor(finKind, i, n - 1, true, color) : color;
    if (!flip) {
      builder.addQuad(rR[i], rR[i + 1], tR[i + 1], tR[i], cRoot, cTip);
      builder.addQuad(rL[i], tL[i], tL[i + 1], rL[i + 1], cTip, cRoot);
      builder.addQuad(tR[i], tR[i + 1], tL[i + 1], tL[i], cTip);
      builder.addQuad(rR[i], rL[i], rL[i + 1], rR[i + 1], rootColor);
    } else {
      builder.addQuad(rR[i], tR[i], tR[i + 1], rR[i + 1], cTip, cRoot);
      builder.addQuad(rL[i], rL[i + 1], tL[i + 1], tL[i], cRoot, cTip);
      builder.addQuad(tR[i], tL[i], tL[i + 1], tR[i + 1], cTip);
      builder.addQuad(rR[i], rR[i + 1], rL[i + 1], rL[i], rootColor);
    }
  }

  if (!flip) {
    builder.addQuad(rR[0], tR[0], tL[0], rL[0], color);
    builder.addQuad(rR[n - 1], rL[n - 1], tL[n - 1], tR[n - 1], color);
  } else {
    builder.addQuad(rR[0], rL[0], tL[0], tR[0], color);
    builder.addQuad(rR[n - 1], tR[n - 1], tL[n - 1], rL[n - 1], color);
  }
}

// Paired lateral fin (pectoral or pelvic), mirrored cleanly on +x and -x
function buildPairedFin(builder, cfg, fatX, fatY, color) {
  const { z, y, xBase, lenZ, spanX, dropY, thick = 0.008, xOff = 0 } = cfg;
  const rx = xBase * fatX;
  const ry = y * fatY;

  for (const side of [1, -1]) {
    const rootFront = [xOff + side * (rx - 0.008), ry + 0.004, z + lenZ * 0.25];
    const rootBack = [xOff + side * (rx - 0.008), ry - 0.004, z - lenZ * 0.45];
    const outerMid = [xOff + side * (rx + spanX), ry - dropY * 0.45, z - lenZ * 0.25];
    const outerTip = [xOff + side * (rx + spanX * 0.85), ry - dropY, z - lenZ];

    const topPeak = [
      xOff + side * (rx + spanX * 0.35),
      ry - dropY * 0.25 + thick,
      z - lenZ * 0.28,
    ];
    const botPeak = [
      xOff + side * (rx + spanX * 0.35),
      ry - dropY * 0.25 - thick,
      z - lenZ * 0.28,
    ];

    const ring = side === 1
      ? [rootFront, rootBack, outerTip, outerMid]
      : [rootFront, outerMid, outerTip, rootBack];

    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      builder.addTri(topPeak, ring[k], ring[kn], color);
      builder.addTri(botPeak, ring[kn], ring[k], color);
    }
  }
}

// ---------------------------------------------------------------------------
// Polyfork-Grade Faceted Eyes — plump low-poly octagonal dome seated flush on
// the cheek surface + crisp embedded warm-cream catchlight gem!
// ---------------------------------------------------------------------------

function sampleCheekHalfWidth(stations, z, worldY, fatX, fatY) {
  let i0 = 0;
  for (let i = 0; i < stations.length - 1; i++) {
    if (z >= stations[i].z && z <= stations[i + 1].z) {
      i0 = i;
      break;
    }
    if (z > stations[i + 1].z) i0 = i;
  }
  const s0 = stations[i0];
  const s1 = stations[Math.min(i0 + 1, stations.length - 1)];
  const dz = s1.z - s0.z;
  const t = dz > 1e-6 ? Math.max(0, Math.min(1, (z - s0.z) / dz)) : 0;

  const r0 = makeRingPoints(s0, fatX, fatY);
  const r1 = makeRingPoints(s1, fatX, fatY);
  // Right-side profile from top (0) down to bottom (5)
  const prof = [];
  for (let j = 0; j <= 5; j++) {
    const x = r0[j][0] + (r1[j][0] - r0[j][0]) * t;
    const y = r0[j][1] + (r1[j][1] - r0[j][1]) * t;
    prof.push([x, y]);
  }
  const xCenter = (s0.xOff || 0) + ((s1.xOff || 0) - (s0.xOff || 0)) * t;
  // Find x at worldY along the descending right profile
  for (let j = 0; j < 5; j++) {
    const [xA, yA] = prof[j];
    const [xB, yB] = prof[j + 1];
    if ((worldY <= yA && worldY >= yB) || j === 4) {
      const dy = yA - yB;
      const u = dy > 1e-6 ? Math.max(0, Math.min(1, (yA - worldY) / dy)) : 0;
      const xSurf = xA + (xB - xA) * u;
      return { halfW: Math.max(0.008, xSurf - xCenter), xCenter };
    }
  }
  return { halfW: Math.max(0.008, prof[2][0] - xCenter), xCenter };
}

function buildFriendlyEyes(builder, eyeCfg, fatX, fatY, stations) {
  const { z, y, radius, yaw = 0.26, pitch = 0.08, xInset = 0.003, domeDepth = 1.0 } = eyeCfg;
  const ey = y * fatY;
  const { halfW, xCenter } = sampleCheekHalfWidth(stations, z, ey, fatX, fatY);
  const ex = Math.max(0.006, halfW - xInset);
  const segs = 8;

  // Plump octagonal hemisphere dome embedded cleanly into the cheek (zero floating edge!)
  const d = domeDepth;
  const domeLevels = [
    { r: radius * 0.96, n: -radius * 0.45 },        // deeply embedded base inside head
    { r: radius * 0.94, n: radius * 0.14 * d },     // plump equatorial shoulder
    { r: radius * 0.60, n: radius * 0.44 * d },     // smooth front shoulder
  ];
  const apexN = radius * 0.56 * d;

  for (const side of [1, -1]) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const N = new THREE.Vector3(side * cy * cp, sp, sy * cp).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const F = new THREE.Vector3().crossVectors(worldUp, N).multiplyScalar(side).normalize();
    const U = new THREE.Vector3().crossVectors(N, F).multiplyScalar(side).normalize();
    if (U.y < 0) U.negate();
    const crossFU = new THREE.Vector3().crossVectors(F, U);
    const flip = crossFU.dot(N) < 0;

    const origin = new THREE.Vector3(xCenter + side * ex, ey, z);
    const pt = (f, u, n) => [
      origin.x + F.x * f + U.x * u + N.x * n,
      origin.y + F.y * f + U.y * u + N.y * n,
      origin.z + F.z * f + U.z * u + N.z * n,
    ];

    const rings = domeLevels.map(({ r, n }) => {
      const ring = [];
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        ring.push(pt(Math.cos(a) * r, Math.sin(a) * r, n));
      }
      return ring;
    });
    const apex = pt(0, 0, apexN);

    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      if (!flip) {
        builder.addQuad(rings[0][k], rings[0][kn], rings[1][kn], rings[1][k], EYE_DARK);
        builder.addQuad(rings[1][k], rings[1][kn], rings[2][kn], rings[2][k], EYE_DARK);
        builder.addTri(apex, rings[2][k], rings[2][kn], EYE_DARK);
      } else {
        builder.addQuad(rings[0][kn], rings[0][k], rings[1][k], rings[1][kn], EYE_DARK);
        builder.addQuad(rings[1][kn], rings[1][k], rings[2][k], rings[2][kn], EYE_DARK);
        builder.addTri(apex, rings[2][kn], rings[2][k], EYE_DARK);
      }
    }

    // Crisp, readable 3D faceted warm-cream catchlight nestled on the upper-front shoulder
    // (~35% larger than Pass 1 so every species has an unmistakable Polyfork sparkle at hero scale)
    const cf = radius * 0.27;
    const cu = radius * 0.27;
    const cn = apexN * 0.76;
    const cr = radius * 0.32;
    const cd = radius * 0.16 * Math.max(0.75, d);
    const cTip = pt(cf, cu, cn + cd);
    const cBack = pt(cf, cu, cn - cd * 0.75);
    const cRing = [
      pt(cf + cr, cu, cn),
      pt(cf, cu + cr, cn),
      pt(cf - cr, cu, cn),
      pt(cf, cu - cr, cn),
    ];
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      if (!flip) {
        builder.addTri(cTip, cRing[k], cRing[kn], EYE_HIGHLIGHT);
        builder.addTri(cBack, cRing[kn], cRing[k], EYE_HIGHLIGHT);
      } else {
        builder.addTri(cTip, cRing[kn], cRing[k], EYE_HIGHLIGHT);
        builder.addTri(cBack, cRing[k], cRing[kn], EYE_HIGHLIGHT);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Sweeping Barbels / Whiskers (Catfish & Carp) — 4-sided tapered closed tubes
// ---------------------------------------------------------------------------

function buildBarbel(builder, points, radii, color) {
  const n = points.length;
  const rings = [];
  const up = new THREE.Vector3(0, 1, 0);
  const altUp = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < n; i++) {
    const p = new THREE.Vector3(...points[i]);
    const prev = i > 0 ? new THREE.Vector3(...points[i - 1]) : p;
    const next = i < n - 1 ? new THREE.Vector3(...points[i + 1]) : p;
    const tang = next.clone().sub(prev).normalize();
    const ref = Math.abs(tang.dot(up)) > 0.9 ? altUp : up;
    const u = new THREE.Vector3().crossVectors(tang, ref).normalize();
    const v = new THREE.Vector3().crossVectors(tang, u).normalize();
    const r = radii[i];

    const ring = [
      p.clone().addScaledVector(u, r).toArray(),
      p.clone().addScaledVector(v, -r).toArray(),
      p.clone().addScaledVector(u, -r).toArray(),
      p.clone().addScaledVector(v, r).toArray(),
    ];
    rings.push(ring);
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < 4; j++) {
      const jn = (j + 1) % 4;
      builder.addQuad(rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn], color);
    }
  }

  const tip = points[n - 1];
  const rLast = rings[n - 1];
  for (let j = 0; j < 4; j++) {
    const jn = (j + 1) % 4;
    builder.addTri(tip, rLast[jn], rLast[j], color);
  }
}

// ---------------------------------------------------------------------------
// Tail Fin Builder (local to 'tail' group, overlapping peduncle for gap-free ±20° flick)
// ---------------------------------------------------------------------------

function buildTailGroup(tailSpec, fatX, fatY, patCtx, pal) {
  const tb = new MeshBuilder();
  const { pivotZ, overlapZ, peduncleH, peduncleW, lobes } = tailSpec;

  const pH = peduncleH * fatY;
  const pW = peduncleW * fatX;
  const plugStations = [
    { z: -0.042, yTop: pH * 0.90, yBot: -pH * 0.90, w: pW * 0.82 },
    { z: 0.0, yTop: pH * 0.96, yBot: -pH * 0.96, w: pW * 0.94 },
    { z: overlapZ + 0.014, yTop: pH * 0.84, yBot: -pH * 0.84, w: pW * 0.86 },
  ];
  const plugRings = plugStations.map((s) => makeRingPoints(s, 1, 1));
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 10; j++) {
      const jn = (j + 1) % 10;
      const c = getBaseBandColor(j, pal);
      tb.addQuad(plugRings[i][j], plugRings[i + 1][j], plugRings[i + 1][jn], plugRings[i][jn], c);
    }
  }
  const frontCenter = [0, 0, overlapZ + 0.014];
  for (let j = 0; j < 10; j++) {
    const jn = (j + 1) % 10;
    tb.addTri(frontCenter, plugRings[2][jn], plugRings[2][j], pal.bodyDark);
  }
  const backCenter = [0, 0, -0.042];
  for (let j = 0; j < 10; j++) {
    const jn = (j + 1) % 10;
    tb.addTri(backCenter, plugRings[0][j], plugRings[0][jn], pal.finDark);
  }

  buildMedianFin(
    tb,
    lobes.root.map(([z, y]) => [z - pivotZ, y * fatY]),
    lobes.tip.map(([z, y]) => [z - pivotZ, y]),
    0.011 * fatX,
    0.003,
    pal.fin,
    pal.finDark,
    null,
    patCtx,
    'tail',
  );

  return tb;
}

// ---------------------------------------------------------------------------
// 6 Distinct Freshwater Fish Species Blueprints
// ---------------------------------------------------------------------------

function buildPerch(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal) {
  // Deep arched back, spiky spiny dorsal + soft second dorsal, crisp forked tail
  const stations = subdivideTrunkStations([
    { z: -0.34, yTop: 0.044, yBot: -0.042, w: 0.024 },
    { z: -0.27, yTop: 0.068, yBot: -0.060, w: 0.038 },
    { z: -0.20, yTop: 0.106, yBot: -0.088, w: 0.056 },
    { z: -0.13, yTop: 0.144, yBot: -0.112, w: 0.074 },
    { z: -0.06, yTop: 0.174, yBot: -0.128, w: 0.086 },
    { z: 0.01, yTop: 0.190, yBot: -0.136, w: 0.094 },
    { z: 0.08, yTop: 0.194, yBot: -0.138, w: 0.096 },
    { z: 0.15, yTop: 0.182, yBot: -0.130, w: 0.094 },
    { z: 0.22, yTop: 0.158, yBot: -0.116, w: 0.088 },
    { z: 0.29, yTop: 0.128, yBot: -0.096, w: 0.078 },
    { z: 0.36, yTop: 0.090, yBot: -0.068, w: 0.064 },
    { z: 0.42, yTop: 0.054, yBot: -0.040, w: 0.046 },
    { z: 0.47, yTop: 0.026, yBot: -0.008, w: 0.026 },
  ], 6);

  buildBodyLoft(bodyBuilder, stations, fatX, fatY, patCtx, pal, { depth: 0.038, yShift: -0.005, noseProtrude: 0.013 });

  // Spiky first dorsal fin (unmistakable jagged perch crest!)
  buildMedianFin(
    bodyBuilder,
    [
      [-0.06, 0.168 * fatY],
      [-0.01, 0.184 * fatY],
      [0.04, 0.189 * fatY],
      [0.09, 0.190 * fatY],
      [0.14, 0.182 * fatY],
      [0.19, 0.166 * fatY],
      [0.24, 0.142 * fatY],
    ],
    [
      [-0.07, 0.168 * fatY + 0.058],
      [-0.02, 0.184 * fatY + 0.098],
      [0.03, 0.189 * fatY + 0.068],
      [0.08, 0.190 * fatY + 0.120],
      [0.13, 0.182 * fatY + 0.074],
      [0.18, 0.166 * fatY + 0.114],
      [0.23, 0.142 * fatY + 0.054],
    ],
    0.009, 0.0025, pal.fin, pal.finDark, null, patCtx, 'dorsal',
  );

  // Soft second dorsal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.24, 0.078 * fatY],
      [-0.17, 0.118 * fatY],
      [-0.10, 0.154 * fatY],
    ],
    [
      [-0.27, 0.078 * fatY + 0.058],
      [-0.19, 0.118 * fatY + 0.082],
      [-0.11, 0.154 * fatY + 0.066],
    ],
    0.008, 0.0025, pal.fin, pal.finDark,
  );

  // Anal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.24, -0.066 * fatY],
      [-0.16, -0.098 * fatY],
      [-0.09, -0.118 * fatY],
    ],
    [
      [-0.27, -0.066 * fatY - 0.062],
      [-0.18, -0.098 * fatY - 0.076],
      [-0.11, -0.118 * fatY - 0.048],
    ],
    0.008, 0.0025, pal.fin, pal.finDark,
  );

  // Pectoral & pelvic fins
  buildPairedFin(bodyBuilder, { z: 0.22, y: -0.048, xBase: 0.086, lenZ: 0.12, spanX: 0.088, dropY: 0.036 }, fatX, fatY, pal.fin);
  buildPairedFin(bodyBuilder, { z: 0.14, y: -0.122, xBase: 0.042, lenZ: 0.10, spanX: 0.056, dropY: 0.055 }, fatX, fatY, pal.fin);

  // Polyfork faceted eyes seated flush on the cheek
  buildFriendlyEyes(bodyBuilder, { z: 0.345, y: 0.032, radius: 0.030, yaw: 0.28, pitch: 0.08, xInset: 0.003 }, fatX, fatY, stations);

  // Seamless U-trough lower jaw flowing naturally out of the throat contour
  buildLowerJaw(jawBuilder, {
    wBase: 0.036, wMid: 0.028, wFront: 0.017,
    zBack: -0.014, zMid: 0.024, zFront: 0.054,
    yRimBase: 0.002, yRimMid: 0.000, yRimFront: 0.002,
    yChinBase: -0.021, yChinMid: -0.017, yChinFront: -0.008,
    zCurve: 0.008,
  }, fatX, fatY, pal);

  // Crisp forked tail
  const tailBuilder = buildTailGroup({
    pivotZ: -0.32,
    overlapZ: 0.036,
    peduncleH: 0.046,
    peduncleW: 0.026,
    lobes: {
      root: [
        [-0.35, -0.038],
        [-0.35, 0.0],
        [-0.35, 0.038],
      ],
      tip: [
        [-0.53, -0.155],
        [-0.43, 0.0],
        [-0.53, 0.155],
      ],
    },
  }, fatX, fatY, patCtx, pal);

  return {
    tailPivot: [0, 0, -0.32],
    jawPivot: [0, -0.020 * fatY, 0.422],
    tailBuilder,
  };
}

function buildTrout(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal) {
  // Long streamlined torpedo, prominent small adipose fin, crisp square/truncate tail
  const stations = subdivideTrunkStations([
    { z: -0.34, yTop: 0.038, yBot: -0.036, w: 0.024 },
    { z: -0.27, yTop: 0.056, yBot: -0.052, w: 0.038 },
    { z: -0.20, yTop: 0.078, yBot: -0.072, w: 0.054 },
    { z: -0.13, yTop: 0.096, yBot: -0.088, w: 0.068 },
    { z: -0.05, yTop: 0.110, yBot: -0.100, w: 0.079 },
    { z: 0.03, yTop: 0.118, yBot: -0.108, w: 0.084 },
    { z: 0.11, yTop: 0.117, yBot: -0.107, w: 0.084 },
    { z: 0.19, yTop: 0.108, yBot: -0.098, w: 0.080 },
    { z: 0.27, yTop: 0.092, yBot: -0.082, w: 0.072 },
    { z: 0.34, yTop: 0.074, yBot: -0.064, w: 0.060 },
    { z: 0.41, yTop: 0.048, yBot: -0.038, w: 0.044 },
    { z: 0.46, yTop: 0.026, yBot: -0.008, w: 0.028 },
  ], 6);

  buildBodyLoft(bodyBuilder, stations, fatX, fatY, patCtx, pal, { depth: 0.040, yShift: -0.004, noseProtrude: 0.013 });

  // Clean single dorsal fin at mid-back
  buildMedianFin(
    bodyBuilder,
    [
      [-0.08, 0.104 * fatY],
      [0.01, 0.112 * fatY],
      [0.09, 0.112 * fatY],
    ],
    [
      [-0.11, 0.104 * fatY + 0.058],
      [-0.02, 0.112 * fatY + 0.088],
      [0.06, 0.112 * fatY + 0.066],
    ],
    0.008, 0.0025, pal.fin, pal.finDark, null, patCtx, 'dorsal',
  );

  // Distinct chunky fleshy adipose fin behind dorsal — pops cleanly at 60px!
  buildMedianFin(
    bodyBuilder,
    [
      [-0.28, 0.050 * fatY],
      [-0.24, 0.064 * fatY],
      [-0.20, 0.074 * fatY],
    ],
    [
      [-0.31, 0.050 * fatY + 0.048],
      [-0.26, 0.064 * fatY + 0.056],
      [-0.22, 0.074 * fatY + 0.040],
    ],
    0.009, 0.0035, pal.bodyDark, pal.finDark,
  );

  // Anal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.25, -0.054 * fatY],
      [-0.18, -0.074 * fatY],
      [-0.12, -0.086 * fatY],
    ],
    [
      [-0.27, -0.054 * fatY - 0.048],
      [-0.20, -0.074 * fatY - 0.058],
      [-0.14, -0.086 * fatY - 0.038],
    ],
    0.007, 0.0025, pal.fin, pal.finDark,
  );

  // Pectoral & pelvic fins
  buildPairedFin(bodyBuilder, { z: 0.24, y: -0.056, xBase: 0.072, lenZ: 0.12, spanX: 0.082, dropY: 0.032 }, fatX, fatY, pal.fin);
  buildPairedFin(bodyBuilder, { z: 0.02, y: -0.098, xBase: 0.042, lenZ: 0.095, spanX: 0.052, dropY: 0.045 }, fatX, fatY, pal.fin);

  // Polyfork faceted eyes seated flush on streamlined cheek
  buildFriendlyEyes(bodyBuilder, { z: 0.355, y: 0.022, radius: 0.026, yaw: 0.26, pitch: 0.08, xInset: 0.003 }, fatX, fatY, stations);

  // Seamless U-trough lower jaw flowing naturally out of streamlined chin
  buildLowerJaw(jawBuilder, {
    wBase: 0.035, wMid: 0.028, wFront: 0.018,
    zBack: -0.014, zMid: 0.024, zFront: 0.054,
    yRimBase: 0.002, yRimMid: 0.000, yRimFront: 0.002,
    yChinBase: -0.020, yChinMid: -0.016, yChinFront: -0.007,
    zCurve: 0.008,
  }, fatX, fatY, pal);

  // Crisp square / truncate tail (straight vertical trailing edge!)
  const tailBuilder = buildTailGroup({
    pivotZ: -0.32,
    overlapZ: 0.036,
    peduncleH: 0.040,
    peduncleW: 0.026,
    lobes: {
      root: [
        [-0.35, -0.036],
        [-0.35, 0.0],
        [-0.35, 0.036],
      ],
      tip: [
        [-0.52, -0.128],
        [-0.515, 0.0],
        [-0.52, 0.128],
      ],
    },
  }, fatX, fatY, patCtx, pal);

  return {
    tailPivot: [0, 0, -0.32],
    jawPivot: [0, -0.018 * fatY, 0.412],
    tailBuilder,
  };
}

function buildCarp(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal) {
  // Deep round plump high-backed body, downward mouth with short barbels, long dorsal fin, broad rounded-fork tail
  const stations = subdivideTrunkStations([
    { z: -0.32, yTop: 0.052, yBot: -0.048, w: 0.030 },
    { z: -0.25, yTop: 0.086, yBot: -0.076, w: 0.052 },
    { z: -0.18, yTop: 0.132, yBot: -0.112, w: 0.076 },
    { z: -0.10, yTop: 0.180, yBot: -0.148, w: 0.098 },
    { z: -0.02, yTop: 0.214, yBot: -0.174, w: 0.116 },
    { z: 0.06, yTop: 0.226, yBot: -0.184, w: 0.122 },
    { z: 0.14, yTop: 0.216, yBot: -0.176, w: 0.118 },
    { z: 0.22, yTop: 0.186, yBot: -0.154, w: 0.108 },
    { z: 0.30, yTop: 0.142, yBot: -0.122, w: 0.092 },
    { z: 0.37, yTop: 0.090, yBot: -0.088, w: 0.070 },
    { z: 0.42, yTop: 0.046, yBot: -0.062, w: 0.050 },
    { z: 0.46, yTop: 0.014, yBot: -0.034, w: 0.034 },
  ], 6);

  buildBodyLoft(bodyBuilder, stations, fatX, fatY, patCtx, pal, { depth: 0.036, yShift: -0.012, lipDrop: 0.14, noseProtrude: 0.013 });

  // Long sweeping continuous carp dorsal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.22, 0.102 * fatY],
      [-0.13, 0.158 * fatY],
      [-0.04, 0.202 * fatY],
      [0.05, 0.220 * fatY],
      [0.14, 0.210 * fatY],
    ],
    [
      [-0.25, 0.102 * fatY + 0.064],
      [-0.15, 0.158 * fatY + 0.072],
      [-0.05, 0.202 * fatY + 0.078],
      [0.05, 0.220 * fatY + 0.088],
      [0.12, 0.210 * fatY + 0.098],
    ],
    0.010, 0.003, pal.fin, pal.finDark, null, patCtx, 'dorsal',
  );

  // Broad rounded anal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.22, -0.088 * fatY],
      [-0.14, -0.128 * fatY],
      [-0.07, -0.154 * fatY],
    ],
    [
      [-0.25, -0.088 * fatY - 0.066],
      [-0.16, -0.128 * fatY - 0.082],
      [-0.09, -0.154 * fatY - 0.056],
    ],
    0.009, 0.003, pal.fin, pal.finDark,
  );

  // Broad rounded pectoral & pelvic fins
  buildPairedFin(bodyBuilder, { z: 0.24, y: -0.078, xBase: 0.100, lenZ: 0.13, spanX: 0.095, dropY: 0.044 }, fatX, fatY, pal.fin);
  buildPairedFin(bodyBuilder, { z: 0.06, y: -0.168, xBase: 0.056, lenZ: 0.11, spanX: 0.066, dropY: 0.058 }, fatX, fatY, pal.fin);

  // Cute short carp barbels at mouth corners
  for (const side of [1, -1]) {
    buildBarbel(
      bodyBuilder,
      [
        [side * 0.032 * fatX, -0.036 * fatY, 0.435],
        [side * 0.056 * fatX, -0.072 * fatY, 0.456],
        [side * 0.064 * fatX, -0.110 * fatY, 0.445],
      ],
      [0.010, 0.007, 0.003],
      pal.finDark,
    );
  }

  // Polyfork faceted eyes seated flush on plump cheek
  buildFriendlyEyes(bodyBuilder, { z: 0.345, y: 0.022, radius: 0.030, yaw: 0.32, pitch: 0.10, xInset: 0.003 }, fatX, fatY, stations);

  // Cute slightly-downturned seamless carp lower jaw tucked under overhanging snout
  buildLowerJaw(jawBuilder, {
    wBase: 0.040, wMid: 0.032, wFront: 0.020,
    zBack: -0.014, zMid: 0.020, zFront: 0.046,
    yRimBase: 0.002, yRimMid: -0.002, yRimFront: -0.003,
    yChinBase: -0.019, yChinMid: -0.018, yChinFront: -0.013,
    zCurve: 0.008,
  }, fatX, fatY, pal);

  // Broad rounded-fork tail
  const tailBuilder = buildTailGroup({
    pivotZ: -0.30,
    overlapZ: 0.038,
    peduncleH: 0.054,
    peduncleW: 0.032,
    lobes: {
      root: [
        [-0.33, -0.044],
        [-0.33, -0.018],
        [-0.33, 0.018],
        [-0.33, 0.044],
      ],
      tip: [
        [-0.50, -0.165],
        [-0.45, -0.068],
        [-0.45, 0.068],
        [-0.50, 0.165],
      ],
    },
  }, fatX, fatY, patCtx, pal);

  return {
    tailPivot: [0, 0, -0.30],
    jawPivot: [0, -0.044 * fatY, 0.418],
    tailBuilder,
  };
}

function buildCatfish(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal) {
  // Flat broad low-slung depressed head, BOLD long sweeping whiskers/barbels (2 upper + 2 lower),
  // neat dorsal + adipose fin, LONG ROUNDED PADDLE TAIL FIN!
  const stations = subdivideTrunkStations([
    { z: -0.28, yTop: 0.036, yBot: -0.034, w: 0.024 },
    { z: -0.20, yTop: 0.058, yBot: -0.054, w: 0.042 },
    { z: -0.12, yTop: 0.080, yBot: -0.074, w: 0.064 },
    { z: -0.03, yTop: 0.098, yBot: -0.090, w: 0.090, wideLow: 0.25 },
    { z: 0.06, yTop: 0.104, yBot: -0.098, w: 0.118, wideLow: 0.35, flatTop: 0.40 },
    { z: 0.15, yTop: 0.096, yBot: -0.096, w: 0.142, wideLow: 0.45, flatTop: 0.72 },
    { z: 0.24, yTop: 0.078, yBot: -0.088, w: 0.156, wideLow: 0.55, flatTop: 0.90 },
    { z: 0.32, yTop: 0.058, yBot: -0.074, w: 0.152, wideLow: 0.58, flatTop: 0.94 },
    { z: 0.39, yTop: 0.038, yBot: -0.056, w: 0.132, wideLow: 0.55, flatTop: 0.92 },
    { z: 0.45, yTop: 0.018, yBot: -0.028, w: 0.094, wideLow: 0.50, flatTop: 0.88 },
  ], 5);

  buildBodyLoft(bodyBuilder, stations, fatX, fatY, patCtx, pal, { depth: 0.036, yShift: -0.008, noseProtrude: 0.012 });

  // Neat upright forward dorsal fin
  buildMedianFin(
    bodyBuilder,
    [
      [0.01, 0.096 * fatY],
      [0.07, 0.100 * fatY],
      [0.13, 0.094 * fatY],
    ],
    [
      [-0.02, 0.096 * fatY + 0.052],
      [0.04, 0.100 * fatY + 0.094],
      [0.10, 0.094 * fatY + 0.084],
    ],
    0.008, 0.0025, pal.fin, pal.finDark, null, patCtx, 'dorsal',
  );

  // Distinct longish low adipose fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.24, 0.046 * fatY],
      [-0.17, 0.064 * fatY],
      [-0.10, 0.078 * fatY],
    ],
    [
      [-0.26, 0.046 * fatY + 0.038],
      [-0.19, 0.064 * fatY + 0.042],
      [-0.13, 0.078 * fatY + 0.028],
    ],
    0.008, 0.003, pal.bodyDark, pal.finDark,
  );

  // Long catfish anal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.24, -0.042 * fatY],
      [-0.15, -0.064 * fatY],
      [-0.06, -0.082 * fatY],
      [0.03, -0.092 * fatY],
    ],
    [
      [-0.26, -0.042 * fatY - 0.050],
      [-0.17, -0.064 * fatY - 0.060],
      [-0.08, -0.082 * fatY - 0.056],
      [0.01, -0.092 * fatY - 0.036],
    ],
    0.007, 0.0025, pal.fin, pal.finDark,
  );

  // Wide-set horizontal pectoral fins & pelvic fins
  buildPairedFin(bodyBuilder, { z: 0.21, y: -0.052, xBase: 0.136, lenZ: 0.13, spanX: 0.098, dropY: 0.016 }, fatX, fatY, pal.fin);
  buildPairedFin(bodyBuilder, { z: 0.01, y: -0.088, xBase: 0.056, lenZ: 0.09, spanX: 0.055, dropY: 0.036 }, fatX, fatY, pal.fin);

  // 2 BOLD long sweeping upper maxillary whiskers/barbels + 2 bold lower chin barbels (readable at 60px!)
  for (const side of [1, -1]) {
    buildBarbel(
      bodyBuilder,
      [
        [side * 0.102 * fatX, -0.012 * fatY, 0.425],
        [side * 0.180 * fatX, -0.042 * fatY, 0.462],
        [side * 0.235 * fatX, -0.108 * fatY, 0.395],
        [side * 0.210 * fatX, -0.168 * fatY, 0.265],
      ],
      [0.016, 0.0125, 0.0085, 0.004],
      pal.patternColor,
    );
    buildBarbel(
      bodyBuilder,
      [
        [side * 0.055 * fatX, -0.046 * fatY, 0.422],
        [side * 0.086 * fatX, -0.098 * fatY, 0.452],
        [side * 0.092 * fatX, -0.148 * fatY, 0.402],
      ],
      [0.011, 0.008, 0.0038],
      pal.finDark,
    );
  }

  // Wide-set Polyfork faceted eyes seated cleanly on the broad flat catfish brow
  buildFriendlyEyes(bodyBuilder, { z: 0.335, y: 0.024, radius: 0.027, yaw: 0.28, pitch: 0.16, xInset: 0.002 }, fatX, fatY, stations);

  // Broad, flat-cheeked seamless catfish lower jaw
  buildLowerJaw(jawBuilder, {
    wBase: 0.092, wMid: 0.078, wFront: 0.054,
    zBack: -0.014, zMid: 0.022, zFront: 0.052,
    yRimBase: 0.002, yRimMid: 0.000, yRimFront: -0.001,
    yChinBase: -0.020, yChinMid: -0.016, yChinFront: -0.010,
    zCurve: 0.014,
  }, fatX, fatY, pal);

  // LONG ROUNDED / SWEEPING PADDLE TAIL FIN (distinct from forked & square tails!)
  const tailBuilder = buildTailGroup({
    pivotZ: -0.26,
    overlapZ: 0.038,
    peduncleH: 0.038,
    peduncleW: 0.026,
    lobes: {
      root: [
        [-0.29, -0.034],
        [-0.29, -0.014],
        [-0.29, 0.014],
        [-0.29, 0.034],
      ],
      tip: [
        [-0.49, -0.108],
        [-0.55, -0.056],
        [-0.55, 0.056],
        [-0.49, 0.108],
      ],
    },
  }, fatX, fatY, patCtx, pal);

  return {
    tailPivot: [0, 0, -0.26],
    jawPivot: [0, -0.036 * fatY, 0.400],
    tailBuilder,
  };
}

function buildMinnow(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal) {
  // Small, slim, delicate body with cute friendly Polyfork eyes, crisp forked tail & tidy fins
  const stations = subdivideTrunkStations([
    { z: -0.34, yTop: 0.028, yBot: -0.026, w: 0.018 },
    { z: -0.27, yTop: 0.040, yBot: -0.036, w: 0.027 },
    { z: -0.19, yTop: 0.056, yBot: -0.050, w: 0.038 },
    { z: -0.10, yTop: 0.072, yBot: -0.064, w: 0.050 },
    { z: -0.01, yTop: 0.084, yBot: -0.076, w: 0.058 },
    { z: 0.08, yTop: 0.091, yBot: -0.082, w: 0.062 },
    { z: 0.17, yTop: 0.092, yBot: -0.082, w: 0.064 },
    { z: 0.26, yTop: 0.086, yBot: -0.072, w: 0.061 },
    { z: 0.34, yTop: 0.072, yBot: -0.056, w: 0.053 },
    { z: 0.41, yTop: 0.050, yBot: -0.032, w: 0.040 },
    { z: 0.46, yTop: 0.028, yBot: -0.006, w: 0.026 },
  ], 6);

  buildBodyLoft(bodyBuilder, stations, fatX, fatY, patCtx, pal, { depth: 0.034, yShift: -0.002, noseProtrude: 0.012 });

  // Tidy delicate dorsal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.07, 0.076 * fatY],
      [0.01, 0.085 * fatY],
      [0.08, 0.088 * fatY],
    ],
    [
      [-0.10, 0.076 * fatY + 0.044],
      [-0.02, 0.085 * fatY + 0.072],
      [0.06, 0.088 * fatY + 0.058],
    ],
    0.006, 0.002, pal.fin, pal.finDark, null, patCtx, 'dorsal',
  );

  // Tidy anal fin
  buildMedianFin(
    bodyBuilder,
    [
      [-0.22, -0.042 * fatY],
      [-0.14, -0.056 * fatY],
    ],
    [
      [-0.24, -0.042 * fatY - 0.042],
      [-0.16, -0.056 * fatY - 0.046],
    ],
    0.006, 0.002, pal.fin, pal.finDark,
  );

  // Cute small pectoral & pelvic fins
  buildPairedFin(bodyBuilder, { z: 0.22, y: -0.048, xBase: 0.058, lenZ: 0.10, spanX: 0.064, dropY: 0.026 }, fatX, fatY, pal.fin);
  buildPairedFin(bodyBuilder, { z: 0.04, y: -0.074, xBase: 0.032, lenZ: 0.08, spanX: 0.040, dropY: 0.036 }, fatX, fatY, pal.fin);

  // Big cute friendly Polyfork eyes seated smoothly into slim minnow head (no lateral knob bulge)
  buildFriendlyEyes(bodyBuilder, { z: 0.345, y: 0.014, radius: 0.026, yaw: 0.24, pitch: 0.06, xInset: 0.006, domeDepth: 0.70 }, fatX, fatY, stations);

  // Seamless dainty U-trough lower jaw flowing cleanly out of chin
  buildLowerJaw(jawBuilder, {
    wBase: 0.031, wMid: 0.024, wFront: 0.015,
    zBack: -0.012, zMid: 0.022, zFront: 0.050,
    yRimBase: 0.002, yRimMid: 0.001, yRimFront: 0.002,
    yChinBase: -0.017, yChinMid: -0.014, yChinFront: -0.006,
    zCurve: 0.007,
  }, fatX, fatY, pal);

  // Crisp dainty forked tail
  const tailBuilder = buildTailGroup({
    pivotZ: -0.32,
    overlapZ: 0.034,
    peduncleH: 0.030,
    peduncleW: 0.020,
    lobes: {
      root: [
        [-0.35, -0.028],
        [-0.35, 0.0],
        [-0.35, 0.028],
      ],
      tip: [
        [-0.51, -0.112],
        [-0.42, 0.0],
        [-0.51, 0.112],
      ],
    },
  }, fatX, fatY, patCtx, pal);

  return {
    tailPivot: [0, 0, -0.32],
    jawPivot: [0, -0.015 * fatY, 0.414],
    tailBuilder,
  };
}

function buildEel(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal) {
  // Long, slender, unmistakably wavy S-curve body (total z length = 1.0)
  // with tall continuous ribbon fin along BOTH back and belly wrapping around the tail tip!
  const stations = [];
  const nBody = 15; // z from -0.24 to +0.47 (+2 rings = +40 tris, stays ~812 < 900)
  const zStart = -0.24;
  const zEnd = 0.47;

  const waveX = (z) => Math.sin((z + 0.10) * 6.4) * 0.044;
  const waveY = (z) => Math.sin((z - 0.06) * 6.2) * 0.036;

  for (let i = 0; i < nBody; i++) {
    const t = i / (nBody - 1);
    const z = zStart + t * (zEnd - zStart);
    const taperFront = t > 0.78 ? Math.cos(((t - 0.78) / 0.22) * Math.PI * 0.42) : 1.0;
    const taperRear = t < 0.25 ? 0.65 + 0.35 * (t / 0.25) : 1.0;
    const r = 0.050 * taperFront * taperRear;
    const yOff = waveY(z);
    const xOff = waveX(z);
    stations.push({
      z,
      yTop: r,
      yBot: i === nBody - 1 ? -r * 0.60 : -r * 0.94,
      w: r * 0.88,
      xOff,
      yOff,
    });
  }

  buildBodyLoft(bodyBuilder, stations, fatX, fatY, patCtx, pal, { depth: 0.032, yShift: -0.003, noseProtrude: 0.011 });

  // Tall continuous dorsal ribbon fin along body (reads cleanly at 60px!)
  const dorsalRoot = [];
  const dorsalTip = [];
  const dorsalX = [];
  for (let i = 0; i <= 11; i++) {
    const s = stations[i];
    const h = i === 11 ? 0.016 : (i === 10 ? 0.042 : 0.056);
    dorsalRoot.push([s.z, s.yTop * fatY + s.yOff - 0.004]);
    dorsalTip.push([s.z, s.yTop * fatY + s.yOff + h]);
    dorsalX.push(s.xOff);
  }
  buildMedianFin(bodyBuilder, dorsalRoot, dorsalTip, 0.006, 0.002, pal.fin, pal.finDark, dorsalX, patCtx, 'dorsal');

  // Tall continuous ventral/anal ribbon fin along belly
  const bellyRoot = [];
  const bellyTip = [];
  const bellyX = [];
  for (let i = 0; i <= 8; i++) {
    const s = stations[i];
    const h = i === 8 ? 0.014 : (i === 7 ? 0.038 : 0.052);
    bellyRoot.push([s.z, s.yBot * fatY + s.yOff + 0.004]);
    bellyTip.push([s.z, s.yBot * fatY + s.yOff - h]);
    bellyX.push(s.xOff);
  }
  buildMedianFin(bodyBuilder, bellyRoot, bellyTip, 0.006, 0.002, pal.fin, pal.finDark, bellyX);

  // Small rounded pectoral fins just behind head (centered on wavy body)
  const pecZ = 0.28;
  const pecY = waveY(pecZ) - 0.018;
  buildPairedFin(bodyBuilder, { z: pecZ, y: pecY / fatY, xBase: 0.044, xOff: waveX(pecZ), lenZ: 0.068, spanX: 0.046, dropY: 0.018 }, fatX, fatY, pal.fin);

  // Polyfork faceted eyes seated cleanly inside the slender wavy eel brow silhouette
  const eyeZ = 0.395;
  const eyeYOff = waveY(eyeZ);
  buildFriendlyEyes(
    bodyBuilder,
    { z: eyeZ, y: (eyeYOff + 0.004) / fatY, radius: 0.017, yaw: 0.24, pitch: 0.04, xInset: 0.0045, domeDepth: 0.62 },
    fatX,
    fatY,
    stations,
  );

  // Sleek rounded seamless lower jaw tracking the wavy eel head centerline
  const jawZ = 0.422;
  const jawTipZ = 0.468;
  buildLowerJaw(jawBuilder, {
    wBase: 0.024, wMid: 0.018, wFront: 0.011,
    zBack: -0.012, zMid: 0.020, zFront: jawTipZ - jawZ,
    yRimBase: 0.002, yRimMid: 0.001, yRimFront: 0.002,
    yChinBase: -0.015, yChinMid: -0.012, yChinFront: -0.005,
    zCurve: 0.006,
    tipOffsetX: waveX(jawTipZ) - waveX(jawZ),
    tipOffsetY: waveY(jawTipZ) - waveY(jawZ),
  }, fatX, fatY, pal);

  // Eel tail group: rear serpentine body + tall continuous ribbon fin wrapping around tail tip!
  const pivotZ = -0.22;
  const pivotX = waveX(pivotZ);
  const pivotY = waveY(pivotZ);
  const tailBuilder = new MeshBuilder();

  const tailStations = [];
  const nTail = 6;
  for (let i = 0; i < nTail; i++) {
    const t = i / (nTail - 1);
    const zAbs = -0.48 + t * (-0.19 - (-0.48));
    const r = (0.010 + 0.024 * Math.pow(t, 0.85));
    tailStations.push({
      z: zAbs - pivotZ,
      yTop: r,
      yBot: -r * 0.94,
      w: r * 0.82,
      xOff: waveX(zAbs) - pivotX,
      yOff: waveY(zAbs) - pivotY,
    });
  }

  const tRings = tailStations.map((s) => makeRingPoints(s, fatX, fatY));
  for (let i = 0; i < nTail - 1; i++) {
    const u0 = (i / (nTail - 1)) * 0.25;
    const u1 = ((i + 1) / (nTail - 1)) * 0.25;
    for (let j = 0; j < 10; j++) {
      const jn = (j + 1) % 10;
      const side = j < 5 ? 1 : -1;
      const v0 = RING_V[j];
      const v1 = RING_V[jn];
      const cA = patCtx.evaluateBodyTri((u0 + u1 + u1) / 3, (v0 + v0 + v1) / 3, side, false, (u0 + u1) / 2, (v0 + v1) / 2);
      const cB = patCtx.evaluateBodyTri((u0 + u1 + u0) / 3, (v0 + v1 + v1) / 3, side, false, (u0 + u1) / 2, (v0 + v1) / 2);
      tailBuilder.addQuad(tRings[i][j], tRings[i + 1][j], tRings[i + 1][jn], tRings[i][jn], cA, cB);
    }
  }
  const tFront = tailStations[nTail - 1];
  const tFrontC = [tFront.xOff, tFront.yOff, tFront.z];
  for (let j = 0; j < 10; j++) {
    const jn = (j + 1) % 10;
    tailBuilder.addTri(tFrontC, tRings[nTail - 1][jn], tRings[nTail - 1][j], pal.bodyDark);
  }
  const tBack = tailStations[0];
  const tBackC = [tBack.xOff, tBack.yOff, tBack.z];
  for (let j = 0; j < 10; j++) {
    const jn = (j + 1) % 10;
    tailBuilder.addTri(tBackC, tRings[0][j], tRings[0][jn], pal.finDark);
  }

  const tDorsalRoot = [];
  const tDorsalTip = [];
  const tDorsalX = [];
  const tBellyRoot = [];
  const tBellyTip = [];
  const tBellyX = [];

  for (let i = 0; i < nTail; i++) {
    const s = tailStations[i];
    const hD = 0.030 + 0.026 * (i / (nTail - 1));
    const hB = 0.028 + 0.024 * (i / (nTail - 1));
    tDorsalRoot.push([s.z, s.yTop * fatY + s.yOff - 0.003]);
    tDorsalTip.push([s.z - (i === 0 ? 0.028 : 0), s.yTop * fatY + s.yOff + hD]);
    tDorsalX.push(s.xOff);

    tBellyRoot.push([s.z, s.yBot * fatY + s.yOff + 0.003]);
    tBellyTip.push([s.z - (i === 0 ? 0.028 : 0), s.yBot * fatY + s.yOff - hB]);
    tBellyX.push(s.xOff);
  }
  buildMedianFin(tailBuilder, tDorsalRoot, tDorsalTip, 0.006, 0.002, pal.fin, pal.finDark, tDorsalX, patCtx, 'tail');
  buildMedianFin(tailBuilder, tBellyRoot, tBellyTip, 0.006, 0.002, pal.fin, pal.finDark, tBellyX, patCtx, 'tail');

  const tipS = tailStations[0];
  buildMedianFin(
    tailBuilder,
    [
      [tipS.z + 0.004, tipS.yBot * fatY + tipS.yOff - 0.028],
      [tipS.z + 0.004, tipS.yOff],
      [tipS.z + 0.004, tipS.yTop * fatY + tipS.yOff + 0.030],
    ],
    [
      [tipS.z - 0.028, tipS.yBot * fatY + tipS.yOff - 0.028],
      [tipS.z - 0.054, tipS.yOff],
      [tipS.z - 0.028, tipS.yTop * fatY + tipS.yOff + 0.030],
    ],
    0.006, 0.002, pal.fin, pal.finDark, [tipS.xOff, tipS.xOff, tipS.xOff],
  );

  return {
    tailPivot: [pivotX, pivotY, pivotZ],
    jawPivot: [waveX(jawZ), waveY(jawZ) - 0.011 * fatY, jawZ],
    tailBuilder,
  };
}

// ---------------------------------------------------------------------------
// Normalization helper: guarantees exact z-length = 1.000 & center = (0,0,0)
// ---------------------------------------------------------------------------

function normalizeFish(bodyGeo, tailGeo, jawGeo, tailPivot, jawPivot) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  const includeGeo = (geo, offset) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i) + offset[0], pos.getY(i) + offset[1], pos.getZ(i) + offset[2]);
      box.expandByPoint(v);
    }
  };

  includeGeo(bodyGeo, [0, 0, 0]);
  includeGeo(tailGeo, tailPivot);
  includeGeo(jawGeo, jawPivot);

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.z > 1e-6 ? 1.0 / size.z : 1.0;

  bodyGeo.translate(-center.x, -center.y, -center.z);
  bodyGeo.scale(scale, scale, scale);

  tailGeo.scale(scale, scale, scale);
  jawGeo.scale(scale, scale, scale);

  const normTailPivot = [
    (tailPivot[0] - center.x) * scale,
    (tailPivot[1] - center.y) * scale,
    (tailPivot[2] - center.z) * scale,
  ];
  const normJawPivot = [
    (jawPivot[0] - center.x) * scale,
    (jawPivot[1] - center.y) * scale,
    (jawPivot[2] - center.z) * scale,
  ];

  return { normTailPivot, normJawPivot };
}

// ---------------------------------------------------------------------------
// Main Asset Factory
// ---------------------------------------------------------------------------

export function createAsset(opts = {}) {
  const kind = params.kind.options.includes(opts?.kind) ? opts.kind : params.kind.default;
  const pattern = params.pattern.options.includes(opts?.pattern) ? opts.pattern : params.pattern.default;
  const rawSize = typeof opts?.size === 'number' && Number.isFinite(opts.size) ? opts.size : params.size.default;
  const sizeVal = Math.max(0, Math.min(1, rawSize));
  const rawSeed = typeof opts?.seed === 'number' && Number.isFinite(opts.seed) ? opts.seed : params.seed.default;
  const rawStrength = typeof opts?.patternStrength === 'number' && Number.isFinite(opts.patternStrength)
    ? opts.patternStrength
    : params.patternStrength.default;

  const fatX = 0.82 + 0.42 * sizeVal;
  const fatY = 0.86 + 0.34 * sizeVal;

  const pal = resolvePalette(opts, kind);
  const patCtx = createPatternContext(pattern, kind, rawSeed, rawStrength, pal);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0,
  });

  const bodyBuilder = new MeshBuilder();
  const jawBuilder = new MeshBuilder();

  let built;
  switch (kind) {
    case 'trout':
      built = buildTrout(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal);
      break;
    case 'carp':
      built = buildCarp(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal);
      break;
    case 'catfish':
      built = buildCatfish(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal);
      break;
    case 'minnow':
      built = buildMinnow(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal);
      break;
    case 'eel':
      built = buildEel(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal);
      break;
    case 'perch':
    default:
      built = buildPerch(bodyBuilder, jawBuilder, fatX, fatY, patCtx, pal);
      break;
  }

  const bodyGeo = bodyBuilder.toGeometry();
  const tailGeo = built.tailBuilder.toGeometry();
  const jawGeo = jawBuilder.toGeometry();

  const { normTailPivot, normJawPivot } = normalizeFish(
    bodyGeo,
    tailGeo,
    jawGeo,
    built.tailPivot,
    built.jawPivot,
  );

  const root = new THREE.Group();
  root.name = `freshwater-fish-${kind}`;

  const bodyMesh = new THREE.Mesh(bodyGeo, material);
  bodyMesh.name = 'body';
  root.add(bodyMesh);

  const tailGroup = new THREE.Group();
  tailGroup.name = 'tail';
  tailGroup.position.set(normTailPivot[0], normTailPivot[1], normTailPivot[2]);
  const tailMesh = new THREE.Mesh(tailGeo, material);
  tailMesh.name = 'tail-mesh';
  tailGroup.add(tailMesh);
  root.add(tailGroup);

  const jawGroup = new THREE.Group();
  jawGroup.name = 'jaw';
  jawGroup.position.set(normJawPivot[0], normJawPivot[1], normJawPivot[2]);
  const jawMesh = new THREE.Mesh(jawGeo, material);
  jawMesh.name = 'jaw-mesh';
  jawGroup.add(jawMesh);
  root.add(jawGroup);

  return root;
}

export default createAsset;
