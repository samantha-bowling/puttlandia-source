// Drawn decal art (owner, 2026-12-01: the drawn-art review's redesigns, approved from the "Garage decals: draft
// redesigns" board): the figurative designs as vector art, each a list of parts in its own box, painted onto the same
// canvas as every other decal (src/lib/decal-art.js), so the Garage's transfer sheet and the car still match. The look
// follows the decals kept as they were (the daisies, the bandstand, the marshal): flat colour, a light and a shade tone,
// a bold ink outline. The front of the car is at the left, as for every decal. Pure data and one painter; no DOM.
//
// A part: { d: an SVG path, fill, line, width, alpha, at: [x, y], turn: [degrees, cx, cy], scale: [sx, sy], dash }.
// A colour may be a hex or, in a motif, "a" (the main colour), "b" (the second) or "o" (the outline, outlineFor(a)).

const INK = "#1F1B4D";

const circle = (cx, cy, r) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
const ellipse = (cx, cy, rx, ry) => `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
function rect(x, y, w, h, r = 0) {
  if (!r) return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
  return `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;
}
function star(x, y, r) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
  });
  return `M${points.join(" L")} Z`;
}
// A four-pointed twinkle.
const twinkle = (x, y, r) => `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;

const NECK = "M78 92 C62 80 58 62 70 50 C80 40 84 30 76 22 C68 14 54 16 50 26";
const SEVEN = "M62 52 H142 L146 70 L104 152 H74 L114 78 H82 L78 88 H60 Z";
const SAIL = [
  { d: rect(96, 6, 8, 94), fill: "#6B4A2B", line: INK, width: 3 },
  { d: rect(104, 12, 30, 74), fill: "#F2EBDD", line: INK, width: 3 },
  { d: "M104 30 H134 M104 48 H134 M104 66 H134 M119 12 V86", line: "#1B2F5E", width: 2.2 },
  { d: "M104 12 H134 V52 C124 46 112 50 104 56 Z", fill: "#FFFFFF", alpha: 0.8 },
];
const HEART = "M100 166 C40 124 12 92 12 58 C12 30 34 12 58 12 C78 12 92 24 100 40 C108 24 122 12 142 12 C166 12 188 30 188 58 C188 92 160 124 100 166 Z";
const DOTS = [
  [60, 70, 40, "a"],
  [150, 120, 30, "b"],
  [230, 60, 34, "a"],
  [320, 115, 42, "b"],
  [410, 65, 32, "a"],
  [470, 135, 20, "b"],
  [110, 150, 16, "a"],
];

// The hand-made designs redrawn (FINISH_DESIGNS in src/economy/finish.js; each box has its design's aspect).
export const DESIGN_ART = Object.freeze({
  flamingo: {
    box: [200, 220],
    parts: [
      { d: "M112 132 L108 196 M108 196 l-16 6 M108 196 l14 4", line: "#E2558A", width: 4 },
      { d: "M120 132 L126 160 L100 156", line: "#E2558A", width: 5 },
      { d: "M150 96 C172 92 186 80 190 66 C176 74 166 76 152 76 Z", fill: "#E2558A", line: INK, width: 4 },
      { d: "M70 100 C70 76 96 66 124 70 C150 74 164 86 158 108 C152 130 120 140 96 132 C80 126 70 116 70 100 Z", fill: "#F7A1BE", line: INK, width: 4 },
      { d: "M96 88 C118 78 146 82 156 96 C150 104 142 106 136 104 C134 112 124 114 118 110 C114 118 102 118 98 110 C88 104 88 94 96 88 Z", fill: "#F06A98", line: INK, width: 4 },
      { d: NECK, line: INK, width: 20 },
      { d: NECK, line: "#F7A1BE", width: 12 },
      { d: ellipse(54, 26, 14, 12), fill: "#F7A1BE", line: INK, width: 4 },
      { d: "M42 22 C32 22 24 28 22 40 C28 36 34 34 42 34 Z", fill: "#FFF3E0", line: INK, width: 4 },
      { d: "M26 33 C24 37 22 40 22 40 C27 38 30 37 32 37 Z", fill: INK, line: INK, width: 4 },
      { d: circle(56, 22, 3), fill: INK },
      { d: "M100 80 C112 74 128 74 140 80", line: "#FFFFFF", width: 3, alpha: 0.6 },
    ],
  },
  "duck-pond": {
    box: [250, 200],
    parts: [
      { d: ellipse(125, 132, 116, 58), fill: "#9CC9E8", line: INK, width: 4 },
      { d: ellipse(125, 138, 96, 40), fill: "#BFE0F2" },
      { d: "M206 132 C204 100 208 76 214 58 M220 136 C220 106 224 88 230 74 M194 136 C190 112 186 94 178 82", line: "#2E6B4F", width: 4 },
      { d: rect(208, 52, 11, 26, 5.5), fill: "#8A5A3C", line: INK, width: 4 },
      { d: rect(224, 68, 10, 22, 5), fill: "#8A5A3C", line: INK, width: 4 },
      { d: `${ellipse(62, 138, 22, 11)} M62 138 l14 -8`, fill: "#5FA36B", line: INK, width: 4 },
      { d: "M54 124 l8 -10 l8 10 l-8 6 Z", fill: "#F7A1BE", line: INK, width: 4 },
      { d: "M96 118 C90 98 104 86 122 90 C132 70 160 70 168 90 C176 100 170 118 154 124 C140 130 108 130 96 118 Z", fill: "#FFD43B", line: INK, width: 4 },
      { d: "M118 104 C130 98 146 100 152 112 C140 116 126 114 118 104 Z", fill: "#F2B90F", line: INK, width: 4 },
      { d: circle(156, 82, 13), fill: "#FFD43B", line: INK, width: 4 },
      { d: "M164 80 L184 84 L164 90 Z", fill: "#F2622E", line: INK, width: 4 },
      { d: circle(158, 78, 2.6), fill: INK },
      { d: "M78 156 q14 -6 28 0 M136 160 q14 -6 28 0 M108 172 q10 -4 20 0", line: "#FFFFFF", width: 3, alpha: 0.85 },
    ],
  },
  "windmill-sails": {
    box: [200, 200],
    parts: [
      ...[45, 135, 225, 315].flatMap((deg) => SAIL.map((part) => ({ ...part, turn: [deg, 100, 100] }))),
      { d: circle(100, 100, 15), fill: "#1B2F5E", line: INK, width: 3 },
      { d: circle(100, 100, 6), fill: "#FFC533", line: INK, width: 2 },
    ],
  },
  seven: {
    box: [200, 200],
    parts: [
      { d: circle(100, 100, 92), fill: "#FFFFFF", line: INK, width: 8 },
      { d: circle(100, 100, 78), line: "#CC2A5C", width: 4 },
      { d: SEVEN, fill: "#CC2A5C", at: [7, 6] },
      { d: SEVEN, fill: INK, line: INK, width: 3 },
      { d: "M68 58 H136", line: "#FFFFFF", width: 3, alpha: 0.35 },
    ],
  },
});

// The generator's motifs redrawn (MOTIFS in src/economy/finish.js), in the month's two colours and the outline.
export const MOTIF_ART = Object.freeze({
  heart: {
    box: [200, 180],
    parts: [
      { d: HEART, fill: "a", line: "o", width: 9 },
      { d: HEART, fill: "b", at: [50, 42], scale: [0.5, 0.5] },
      { d: "M40 50 C42 36 52 30 62 30", line: "#FFFFFF", width: 8, alpha: 0.75 },
    ],
  },
  crown: {
    box: [200, 150],
    parts: [
      { d: "M22 118 L14 40 L60 78 L100 22 L140 78 L186 40 L178 118 Z", fill: "a", line: "o", width: 8 },
      { d: rect(20, 110, 160, 28, 5), fill: "a", line: "o", width: 8 },
      ...[
        [14, 40],
        [100, 22],
        [186, 40],
      ].map(([x, y]) => ({ d: circle(x, y, 10), fill: "b", line: "o", width: 5 })),
      ...[56, 100, 144].map((x) => ({ d: `M${x} 115 L${x + 9} 124 L${x} 133 L${x - 9} 124 Z`, fill: "b", line: "o", width: 3 })),
      { d: "M40 104 L36 66", line: "#FFFFFF", width: 6, alpha: 0.6 },
    ],
  },
  stars: {
    box: [500, 180],
    parts: [
      { d: star(90, 96, 62), fill: "a", line: "o", width: 7 },
      { d: star(230, 70, 44), fill: "b", line: "o", width: 7 },
      { d: star(330, 110, 54), fill: "a", line: "o", width: 7 },
      { d: twinkle(420, 60, 30), fill: "b", line: "o", width: 4 },
      { d: twinkle(170, 150, 18), fill: "b", line: "o", width: 4 },
      { d: star(450, 140, 24), fill: "b", line: "o", width: 7 },
    ],
  },
  "polka-dots": {
    box: [500, 180],
    parts: DOTS.flatMap(([x, y, r, fill]) => [
      { d: circle(x, y, r), fill, line: "o", width: 7 },
      { d: `M${x - r * 0.55} ${y - r * 0.15} A${r * 0.6} ${r * 0.6} 0 0 1 ${x - r * 0.05} ${y - r * 0.6}`, line: "#FFFFFF", width: Math.max(3, r * 0.14), alpha: 0.7 },
    ]),
  },
});

// Paints `art` to fill a w by h canvas, keeping its shape and centred. `colours` maps "a", "b" and "o". Where there is
// no Path2D (Node's stand-in canvas in the engine tests), there is nothing to paint on and it reports success, as a
// canvas that draws nothing would.
export function paintArt(ctx, art, w, h, colours = {}) {
  if (typeof Path2D === "undefined") return true;
  const [bw, bh] = art.box;
  const s = Math.min(w / bw, h / bh);
  const colour = (c) => (Object.hasOwn(colours, c) ? colours[c] : c);
  ctx.save();
  ctx.translate((w - bw * s) / 2, (h - bh * s) / 2);
  ctx.scale(s, s);
  for (const part of art.parts) {
    ctx.save();
    if (part.at) ctx.translate(part.at[0], part.at[1]);
    if (part.turn) {
      const [deg, cx, cy] = part.turn;
      ctx.translate(cx, cy);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }
    if (part.scale) ctx.scale(part.scale[0], part.scale[1]);
    ctx.globalAlpha = part.alpha ?? 1;
    const path = new Path2D(part.d);
    if (part.fill) {
      ctx.fillStyle = colour(part.fill);
      ctx.fill(path);
    }
    if (part.line) {
      ctx.strokeStyle = colour(part.line);
      ctx.lineWidth = part.width || 1;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.setLineDash(part.dash || []);
      ctx.stroke(path);
    }
    ctx.restore();
  }
  ctx.restore();
  return true;
}
