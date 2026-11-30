// How alike two looks are, by eye (docs/economy.md, section 11.4): CIELAB distance on the colour and the glow together.
// A look is too alike another when both colours and both glows are close, or when the colours are near-identical and the
// glows not clearly different. The pattern does not count: the shelf's swatches are flat.

function lab(hex) {
  const h = String(hex || "#000000").replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

export function colourDistance(a, b) {
  const p = lab(a);
  const q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

// Too alike another shop piece.
export function looksAlike(a, b) {
  const c = colourDistance(a.color, b.color);
  const g = colourDistance(a.emissive || a.color, b.emissive || b.color);
  return (c < 8 && g < 8) || (c < 4 && g < 20);
}

// Too alike something won or earned: a wider margin, so a bought piece never passes for a championship ball.
export function looksLikeWon(piece, won) {
  const c = colourDistance(piece.color, won.color);
  const g = colourDistance(piece.emissive || piece.color, won.emissive || won.color);
  return (c < 12 && g < 12) || (c < 6 && g < 30);
}
