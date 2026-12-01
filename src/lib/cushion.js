// The velvet cushion on the shop's pedestal (owner, 2026-12-01): the shade nearest the complement of the prize's
// strongest colour, so each prize stands out on its own. Only from a few velvets, so it never lands on a muddy
// in-between, and never a shade close in hue to any of the prize's own colours. A prize with no strong colour (cream,
// white, grey) sits on the house pink. No mustard: it ran into the pedestal's gold trim (owner, 2026-12-01).
// PURE: the same prize always gets the same cushion.
export const HOUSE_VELVET = Object.freeze({ id: "pink", hex: "#CC2A5C" });
export const VELVETS = Object.freeze([
  HOUSE_VELVET,
  Object.freeze({ id: "teal", hex: "#14807D" }),
  Object.freeze({ id: "royal", hex: "#3346B8" }),
  Object.freeze({ id: "forest", hex: "#2F6B3A" }),
  Object.freeze({ id: "plum", hex: "#7A2E73" }),
]);
// How far round the wheel a velvet must be from each of the prize's strong colours.
const CLEAR_OF = 40;

const HEX = /^#[0-9a-f]{6}$/i;
export function hsl(hex) {
  if (!HEX.test(String(hex))) return null;
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}
const apart = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};
// Strong enough to count: saturated, and neither near black nor pale (cream reads as neutral, not as yellow).
const strong = (c) => c && c.s > 0.3 && c.l > 0.12 && c.l < 0.78;
// How much a colour leads: its saturation, most when it is mid-light.
const weight = (c) => c.s * (1 - Math.abs(c.l - 0.5));

export function cushionFor(colors = []) {
  const ours = (Array.isArray(colors) ? colors : []).map(hsl).filter(strong);
  if (!ours.length) return HOUSE_VELVET;
  const lead = ours.reduce((a, c) => (weight(c) > weight(a) ? c : a));
  const want = (lead.h + 180) % 360;
  const clear = VELVETS.filter((v) => ours.every((c) => apart(hsl(v.hex).h, c.h) >= CLEAR_OF));
  const pool = clear.length ? clear : VELVETS;
  return pool.reduce((a, v) => (apart(hsl(v.hex).h, want) < apart(hsl(a.hex).h, want) ? v : a));
}
