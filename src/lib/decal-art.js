// How each decal design is drawn (src/economy/finish.js), on a 2D canvas: once for the transfer sheet on the Garage's
// shelf and once as the texture on the car (src/game/car-finish.js), so the two always match. The front of the car is
// at the canvas's left. Pure drawing: no DOM lookups, no three.js.
//
//   drawDecal(ctx, id, w, h)   draws hand-made design `id` filling a w by h canvas (transparent where the car shows)
//   decalSize(id)              the canvas size to draw it at: { w, h }, from the design's aspect
//   drawLook(ctx, look, w, h)  draws a decal look (`finishLook` in src/economy/finish.js): a design, or a generated
//                              motif in its two colours with its outline
//   lookSize(look)             the canvas size for a look

import { designById, motifById } from "@/economy/finish";

const INK = "#1F1B4D";

export function decalSize(id, long = 512) {
  const design = designById(id);
  const aspect = design?.aspect || 0.5;
  return { w: long, h: Math.max(16, Math.round(long * aspect)) };
}

function daisy(ctx, x, y, r) {
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "rgba(31,27,77,0.25)";
  ctx.lineWidth = Math.max(1, r * 0.08);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.24, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#FFC533";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

const DRAW = {
  pinstripe(ctx, w, h) {
    ctx.fillStyle = INK;
    ctx.fillRect(0, h * 0.12, w, h * 0.26);
    ctx.fillRect(0, h * 0.62, w, h * 0.26);
  },
  seven(ctx, w, h) {
    const r = Math.min(w, h) * 0.46;
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = INK;
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `800 ${Math.round(r * 1.35)}px Newsreader, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("7", w / 2, h / 2 + r * 0.08);
  },
  "racing-stripe"(ctx, w, h) {
    // Two stripes running front to back (along the canvas), side by side across the bonnet.
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = INK;
    ctx.lineWidth = h * 0.03;
    for (const y0 of [0.16, 0.56]) {
      ctx.fillRect(0, h * y0, w, h * 0.28);
      ctx.strokeRect(0, h * y0, w, h * 0.28);
    }
  },
  flames(ctx, w, h) {
    // Rooted at the left (the front), tongues trailing right towards the back, three colours one inside the other.
    const tongues = [
      [0.92, 0.16],
      [0.66, 0.38],
      [1.0, 0.58],
      [0.72, 0.8],
    ];
    const flame = (colour, scale, inset) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      const nose = w * (0.03 + inset * 0.2);
      ctx.moveTo(nose * 2.4, h * (0.06 + inset));
      for (const [length, y] of tongues) {
        const tip = w * length * scale;
        ctx.quadraticCurveTo(tip * 0.55, h * (y - 0.13), tip, h * y);
        ctx.quadraticCurveTo(tip * 0.5, h * (y + 0.05), w * 0.12 * scale, h * (y + 0.1));
      }
      ctx.lineTo(nose * 2.4, h * (0.98 - inset));
      // A rounded nose at the front, never a cut edge.
      ctx.bezierCurveTo(nose * 0.4, h * (0.9 - inset), 0, h * 0.62, nose * 0.3, h * 0.45);
      ctx.bezierCurveTo(0, h * 0.3, nose * 0.4, h * (0.12 + inset), nose * 2.4, h * (0.06 + inset));
      ctx.closePath();
      ctx.fill();
    };
    flame("#C8322B", 1, 0);
    flame("#F2622E", 0.8, 0.08);
    flame("#FFC533", 0.55, 0.16);
  },
  daisies(ctx, w, h) {
    const r = h * 0.3;
    daisy(ctx, w * 0.18, h * 0.6, r);
    daisy(ctx, w * 0.42, h * 0.38, r * 0.8);
    daisy(ctx, w * 0.62, h * 0.66, r * 1.05);
    daisy(ctx, w * 0.84, h * 0.42, r * 0.75);
  },
  chequers(ctx, w, h) {
    const n = Math.max(2, Math.round(w / (h / 2)));
    const s = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? INK : "#FFFFFF";
        ctx.fillRect(i * s, j * (h / 2), s + 0.5, h / 2 + 0.5);
      }
    }
  },
  "windmill-sails"(ctx, w, h) {
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) * 0.48;
    ctx.lineWidth = r * 0.06;
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 6 + (k * Math.PI) / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = "#E8F1FF";
      ctx.strokeStyle = "#1B2F5E";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.22, -r);
      ctx.lineTo(-r * 0.2, -r * 1.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#1B2F5E";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  },
  flamingo(ctx, w, h) {
    // Facing the front (left), on one leg.
    const s = Math.min(w, h / 1.1);
    const x = w / 2;
    ctx.strokeStyle = "#C13B6F";
    ctx.lineWidth = s * 0.035;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + s * 0.02, h * 0.55);
    ctx.lineTo(x + s * 0.02, h * 0.98);
    ctx.moveTo(x + s * 0.02, h * 0.74);
    ctx.lineTo(x + s * 0.14, h * 0.66);
    ctx.stroke();
    ctx.fillStyle = "#F48FB1";
    ctx.beginPath();
    ctx.ellipse(x + s * 0.06, h * 0.48, s * 0.26, s * 0.14, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#F48FB1";
    ctx.lineWidth = s * 0.08;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.14, h * 0.44);
    ctx.bezierCurveTo(x - s * 0.3, h * 0.3, x - s * 0.22, h * 0.08, x - s * 0.12, h * 0.1);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.13, h * 0.1);
    ctx.lineTo(x - s * 0.22, h * 0.16);
    ctx.stroke();
  },
  // The car show's prizes (docs/design/m5-pastimes.md 7.10): a Puttington sight, one a month, never sold.
  bandstand(ctx, w, h) {
    // A round bandstand: a sun roof with a pink pennant, white posts, a step, outlined in ink.
    const s = Math.min(w, h);
    const x = w / 2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.05;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x - s * 0.36, h * 0.82, s * 0.72, h * 0.1);
    ctx.strokeRect(x - s * 0.36, h * 0.82, s * 0.72, h * 0.1);
    for (const dx of [-0.28, -0.1, 0.1, 0.28]) {
      ctx.fillRect(x + s * dx - s * 0.03, h * 0.42, s * 0.06, h * 0.4);
      ctx.strokeRect(x + s * dx - s * 0.03, h * 0.42, s * 0.06, h * 0.4);
    }
    ctx.fillStyle = "#FFC533";
    ctx.beginPath();
    ctx.moveTo(x - s * 0.44, h * 0.44);
    ctx.lineTo(x, h * 0.16);
    ctx.lineTo(x + s * 0.44, h * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, h * 0.16);
    ctx.lineTo(x, h * 0.04);
    ctx.stroke();
    ctx.fillStyle = "#CC2A5C";
    ctx.beginPath();
    ctx.moveTo(x, h * 0.04);
    ctx.lineTo(x + s * 0.16, h * 0.08);
    ctx.lineTo(x, h * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  "duck-pond"(ctx, w, h) {
    // An oval of pond with a little duck on it, reeds at one end.
    const s = Math.min(w, h);
    const x = w / 2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.045;
    ctx.fillStyle = "#9CC9E8";
    ctx.beginPath();
    ctx.ellipse(x, h * 0.72, w * 0.44, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#3E7D4F";
    ctx.lineCap = "round";
    for (const dx of [0.3, 0.36, 0.42]) {
      ctx.beginPath();
      ctx.moveTo(x + w * dx, h * 0.72);
      ctx.lineTo(x + w * dx - w * 0.02, h * 0.36);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.fillStyle = "#FFD43B";
    ctx.beginPath();
    ctx.ellipse(x - w * 0.06, h * 0.6, s * 0.2, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - w * 0.06 - s * 0.16, h * 0.44, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F2622E";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.06 - s * 0.24, h * 0.42);
    ctx.lineTo(x - w * 0.06 - s * 0.34, h * 0.46);
    ctx.lineTo(x - w * 0.06 - s * 0.24, h * 0.48);
    ctx.closePath();
    ctx.fill();
  },
  // Volume Two's race day (docs/design/m8-volume-two.md 6.3): a checkered flag crossed with a duck's silhouette, in ink
  // and gold, on a gold roundel. Earned, never sold.
  marshal(ctx, w, h) {
    const s = Math.min(w, h);
    const x = w / 2;
    const y = h / 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // The roundel.
    ctx.fillStyle = "#FFC533";
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // The flag: a pole leaning back to the left, a checkered cloth flying from it.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.045;
    ctx.beginPath();
    ctx.moveTo(-s * 0.02, s * 0.34);
    ctx.lineTo(-s * 0.02, -s * 0.34);
    ctx.stroke();
    const cell = s * 0.075;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 ? "#FFFDF6" : INK;
        ctx.fillRect(c * cell, -s * 0.34 + r * cell, cell, cell);
      }
    }
    ctx.lineWidth = s * 0.02;
    ctx.strokeRect(0, -s * 0.34, cell * 4, cell * 4);
    ctx.restore();
    // The duck's silhouette, crossing it the other way: a body, a head and a bill, in ink.
    ctx.save();
    ctx.translate(x, y + s * 0.06);
    ctx.rotate(0.35);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(-s * 0.04, s * 0.06, s * 0.2, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.13, -s * 0.08, s * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.1);
    ctx.lineTo(s * 0.3, -s * 0.07);
    ctx.lineTo(s * 0.2, -s * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.22, s * 0.02);
    ctx.lineTo(-s * 0.3, -s * 0.04);
    ctx.lineTo(-s * 0.2, s * 0.08);
    ctx.closePath();
    ctx.fill();
    // Its eye, in gold.
    ctx.fillStyle = "#FFC533";
    ctx.beginPath();
    ctx.arc(s * 0.15, -s * 0.1, s * 0.018, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
};

export function hasDecalArt(id) {
  return Object.hasOwn(DRAW, id);
}

export function drawDecal(ctx, id, w, h) {
  ctx.clearRect(0, 0, w, h);
  const draw = Object.hasOwn(DRAW, id) ? DRAW[id] : null;
  if (!draw) return false;
  ctx.save();
  draw(ctx, w, h);
  ctx.restore();
  return true;
}

// ---- The generator's motifs (owner, 2026-11-14) ------------------------------------------------------------------------
// Each returns a list of [path, fill] steps over the inner box; the outline is stroked round every path first, in ink
// round a light main colour and white round a dark one, so the decal reads on any paint.

function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((part) => {
      const c = parseInt(part, 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// The contrast ratio of two colours (WCAG), for the dealer's and the desk's check that a pair is not too alike.
export function contrastOf(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function outlineFor(main) {
  return luminance(main) > 0.35 ? INK : "#FFFFFF";
}

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

const MOTIF = {
  flames(ctx, w, h, a, b) {
    const tongues = [
      [0.92, 0.16],
      [0.66, 0.38],
      [1.0, 0.58],
      [0.72, 0.8],
    ];
    const flame = (scale, inset) => () => {
      const nose = w * (0.03 + inset * 0.2);
      ctx.beginPath();
      ctx.moveTo(nose * 2.4, h * (0.06 + inset));
      for (const [length, y] of tongues) {
        const tip = w * length * scale;
        ctx.quadraticCurveTo(tip * 0.55, h * (y - 0.13), tip, h * y);
        ctx.quadraticCurveTo(tip * 0.5, h * (y + 0.05), w * 0.12 * scale, h * (y + 0.1));
      }
      ctx.lineTo(nose * 2.4, h * (0.98 - inset));
      ctx.bezierCurveTo(nose * 0.4, h * (0.9 - inset), 0, h * 0.62, nose * 0.3, h * 0.45);
      ctx.bezierCurveTo(0, h * 0.3, nose * 0.4, h * (0.12 + inset), nose * 2.4, h * (0.06 + inset));
      ctx.closePath();
    };
    return [
      [flame(1, 0), a],
      [flame(0.62, 0.12), b],
    ];
  },
  bolt(ctx, w, h, a, b) {
    const bolt = () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.02, h * 0.42);
      for (const [x, y] of [
        [0.5, 0.3],
        [0.46, 0.05],
        [0.98, 0.55],
        [0.5, 0.62],
        [0.55, 0.95],
      ])
        ctx.lineTo(w * x, h * y);
      ctx.closePath();
    };
    const core = () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.43);
      for (const [x, y] of [
        [0.56, 0.36],
        [0.54, 0.22],
        [0.84, 0.53],
        [0.46, 0.56],
        [0.5, 0.78],
      ])
        ctx.lineTo(w * x, h * y);
      ctx.closePath();
    };
    return [
      [bolt, a],
      [core, b],
    ];
  },
  stars(ctx, w, h, a, b) {
    return [
      [0.12, 0.55, 0.32, a],
      [0.34, 0.35, 0.22, b],
      [0.55, 0.6, 0.36, a],
      [0.78, 0.38, 0.24, b],
      [0.92, 0.66, 0.16, a],
    ].map(([x, y, r, c]) => [() => starPath(ctx, w * x, h * y, h * r), c]);
  },
  scallops(ctx, w, h, a, b) {
    const band = () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      const n = 7;
      for (let i = n; i >= 0; i--) ctx.quadraticCurveTo(w * ((i + 0.5) / n), h * 1.15, w * (i / n), h * 0.55);
      ctx.closePath();
    };
    const line = () => {
      ctx.beginPath();
      ctx.rect(0, 0, w, h * 0.16);
    };
    return [
      [band, a],
      [line, b],
    ];
  },
  roundel(ctx, w, h, a, b, number) {
    const r = Math.min(w, h) * 0.48;
    const text = String(number || 7);
    return [
      [
        () => {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        },
        b,
      ],
      [
        () => {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, r * 0.8, 0, Math.PI * 2);
        },
        a,
      ],
      [
        () => {
          ctx.font = `800 ${Math.round(r * (text.length > 1 ? 0.95 : 1.25))}px Newsreader, Georgia, serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = b;
          ctx.fillText(text, w / 2, h / 2 + r * 0.08);
          return "drawn";
        },
        null,
      ],
    ];
  },
  pinstripe(ctx, w, h, a, b) {
    return [
      [
        () => {
          ctx.beginPath();
          ctx.rect(0, h * 0.05, w, h * 0.38);
        },
        a,
      ],
      [
        () => {
          ctx.beginPath();
          ctx.rect(0, h * 0.57, w, h * 0.38);
        },
        b,
      ],
    ];
  },
  chequers(ctx, w, h, a, b) {
    const n = Math.max(2, Math.round(w / (h / 2)));
    const s = w / n;
    const squares = (parity) => () => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === parity) ctx.rect(i * s, j * (h / 2), s + 0.5, h / 2 + 0.5);
    };
    return [
      [squares(0), a],
      [squares(1), b],
    ];
  },
  "polka-dots"(ctx, w, h, a, b) {
    const dots = [
      [0.1, 0.35, 0.2],
      [0.28, 0.7, 0.24],
      [0.44, 0.3, 0.18],
      [0.6, 0.65, 0.26],
      [0.76, 0.32, 0.2],
      [0.91, 0.68, 0.18],
    ];
    return dots.map(([x, y, r], i) => [
      () => {
        ctx.beginPath();
        ctx.arc(w * x, h * y, h * r, 0, Math.PI * 2);
      },
      i % 2 ? b : a,
    ]);
  },
  heart(ctx, w, h, a, b) {
    const heart = (s) => () => {
      const cx = w / 2;
      const top = h * (0.5 - 0.32 * s);
      ctx.beginPath();
      ctx.moveTo(cx, h * (0.5 + 0.45 * s));
      ctx.bezierCurveTo(cx - w * 0.55 * s, h * (0.5 + 0.05 * s), cx - w * 0.42 * s, top - h * 0.12 * s, cx, top + h * 0.12 * s);
      ctx.bezierCurveTo(cx + w * 0.42 * s, top - h * 0.12 * s, cx + w * 0.55 * s, h * (0.5 + 0.05 * s), cx, h * (0.5 + 0.45 * s));
      ctx.closePath();
    };
    return [
      [heart(1), a],
      [heart(0.45), b],
    ];
  },
  crown(ctx, w, h, a, b) {
    const crown = () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.92);
      ctx.lineTo(w * 0.04, h * 0.2);
      ctx.lineTo(w * 0.3, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.06);
      ctx.lineTo(w * 0.7, h * 0.5);
      ctx.lineTo(w * 0.96, h * 0.2);
      ctx.lineTo(w * 0.92, h * 0.92);
      ctx.closePath();
    };
    const band = () => {
      ctx.beginPath();
      ctx.rect(w * 0.1, h * 0.72, w * 0.8, h * 0.16);
    };
    return [
      [crown, a],
      [band, b],
    ];
  },
};

export function hasMotifArt(id) {
  return Object.hasOwn(MOTIF, id);
}

export function lookSize(look, long = 512) {
  const aspect = look?.shape?.aspect || 0.5;
  return { w: long, h: Math.max(24, Math.round(long * aspect)) };
}

export function drawLook(ctx, look, w, h) {
  if (!look || look.kind !== "decal") return false;
  if (look.design) return drawDecal(ctx, look.design, w, h);
  const motif = motifById(look.motif);
  if (!motif || !Object.hasOwn(MOTIF, motif.id)) return false;
  ctx.clearRect(0, 0, w, h);
  const [a, b] = look.colors;
  const pad = Math.max(3, Math.min(w, h) * 0.06);
  ctx.save();
  ctx.translate(pad, pad);
  const steps = MOTIF[motif.id](ctx, w - pad * 2, h - pad * 2, a, b, look.number);
  ctx.lineJoin = "round";
  ctx.lineWidth = pad * 1.6;
  ctx.strokeStyle = outlineFor(a);
  for (const [path] of steps) {
    if (path() === "drawn") continue;
    ctx.stroke();
  }
  for (const [path, fill] of steps) {
    if (path() === "drawn") continue;
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.restore();
  return true;
}
