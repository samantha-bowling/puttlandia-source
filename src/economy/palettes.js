// The shop's palettes (docs/economy.md, section 13.3): colour and glow pairs by theme. APPEND-ONLY once the shop opens.
// Every pair is checked by tests/economy-shop.test.js against every cosmetic, every future championship colour and
// every other pair.

export const THEME_PALETTES = Object.freeze({
  general: Object.freeze([
    ["#F8FAFC", "#64748B"],
    ["#FDE68A", "#B45309"],
    ["#C7D2FE", "#4338CA"],
    ["#FECACA", "#B91C1C"],
  ]),
  seaside: Object.freeze([
    ["#67E8F9", "#0E7490"],
    ["#FEF3C7", "#D97706"],
    ["#FDA4AF", "#BE123C"],
    ["#1E3A8A", "#93C5FD"],
  ]),
  woodland: Object.freeze([
    ["#C2410C", "#FED7AA"],
    ["#92400E", "#FCD34D"],
    ["#DC2626", "#FEF3C7"],
    ["#78716C", "#FAFAF9"],
  ]),
  sweets: Object.freeze([
    ["#E879F9", "#86198F"],
    ["#C4B5FD", "#6D28D9"],
    ["#FDE68A", "#F472B6"],
    ["#A7F3D0", "#DB2777"],
  ]),
  farm: Object.freeze([
    ["#FBBF24", "#92400E"],
    ["#B91C1C", "#FEF2F2"],
    ["#FDE68A", "#65A30D"],
    ["#FEF3C7", "#78350F"],
  ]),
  frost: Object.freeze([
    ["#E0F2FE", "#0369A1"],
    ["#F1F5F9", "#DC2626"],
    ["#312E81", "#E0E7FF"],
    ["#CCFBF1", "#0F766E"],
  ]),
  desert: Object.freeze([
    ["#FB923C", "#7C2D12"],
    ["#FDE68A", "#A16207"],
    ["#BE123C", "#FED7AA"],
    ["#0D9488", "#FDE68A"],
  ]),
  night: Object.freeze([
    ["#1E1B4B", "#F0ABFC"],
    ["#4C1D95", "#C4B5FD"],
    ["#0F172A", "#38BDF8"],
    ["#FEF9C3", "#1E1B4B"],
  ]),
  city: Object.freeze([
    ["#FACC15", "#111827"],
    ["#E11D48", "#FDE68A"],
    ["#22D3EE", "#0F172A"],
    ["#9CA3AF", "#FBBF24"],
  ]),
  sky: Object.freeze([
    ["#60A5FA", "#FFFFFF"],
    ["#FCA5A5", "#1D4ED8"],
    ["#FDE047", "#0284C7"],
    ["#DDD6FE", "#7C3AED"],
  ]),
  sport: Object.freeze([
    ["#EF4444", "#FFFFFF"],
    ["#2563EB", "#FACC15"],
    ["#7C3AED", "#FFFFFF"],
    ["#F97316", "#1E293B"],
  ]),
  volcano: Object.freeze([
    ["#DC2626", "#FBBF24"],
    ["#9A3412", "#FDE047"],
    ["#FDE047", "#B91C1C"],
    ["#292524", "#F97316"],
  ]),
  garden: Object.freeze([
    ["#F472B6", "#166534"],
    ["#FDE047", "#7C2D12"],
    ["#FB7185", "#FEF9C3"],
    ["#C084FC", "#FACC15"],
  ]),
  space: Object.freeze([
    ["#312E81", "#F0ABFC"],
    ["#E2E8F0", "#6366F1"],
    ["#0F172A", "#A5F3FC"],
    ["#FDA4AF", "#4C1D95"],
  ]),
  castle: Object.freeze([
    ["#7C3AED", "#FDE047"],
    ["#B91C1C", "#FEF3C7"],
    ["#1D4ED8", "#E5E7EB"],
    ["#FEF3C7", "#7C3AED"],
  ]),
  "windmill-canton": Object.freeze([
    ["#F97316", "#FFFFFF"],
    ["#FDE047", "#1D4ED8"],
    ["#DC2626", "#1D4ED8"],
    ["#BFDBFE", "#F97316"],
  ]),
  "pink-beak-atoll": Object.freeze([
    ["#5EEAD4", "#0E7490"],
    ["#FB7185", "#0F766E"],
    ["#FEF3C7", "#EC4899"],
    ["#0891B2", "#FBCFE8"],
  ]),
  "lunar-dairy": Object.freeze([
    ["#A5B4FC", "#1F1B4D"],
    ["#FEF9C3", "#475569"],
    ["#1E1B4B", "#FFF8E7"],
    ["#F5F5F4", "#FBBF24"],
  ]),
  harvest: Object.freeze([
    ["#F59E0B", "#7C2D12"],
    ["#EA580C", "#FDE68A"],
    ["#B91C1C", "#FBBF24"],
    ["#A16207", "#FDE68A"],
  ]),
  "frost-season": Object.freeze([
    ["#E0F2FE", "#38BDF8"],
    ["#DC2626", "#7F1D1D"],
    ["#1F2937", "#F8FAFC"],
    ["#FFFFFF", "#EF4444"],
  ]),
  blossom: Object.freeze([
    ["#FDA4AF", "#9D174D"],
    ["#FACC15", "#16A34A"],
    ["#7DD3FC", "#1D4ED8"],
    ["#FAFAF9", "#F9A8D4"],
  ]),
  summer: Object.freeze([
    ["#FDE68A", "#0EA5E9"],
    ["#EF4444", "#991B1B"],
    ["#FEF08A", "#CA8A04"],
    ["#06B6D4", "#F0ABFC"],
  ]),
  opening: Object.freeze([
    ["#FFC533", "#CC2A5C"],
    ["#F0527A", "#FFE9A8"],
    ["#7DD3FC", "#FFFFFF"],
    ["#E5DCFF", "#1F1B4D"],
  ]),
  penny: Object.freeze([
    ["#BDF0DC", "#8AD9BB"],
    ["#FFE9A8", "#D99700"],
    ["#CFE6FF", "#4C7FD1"],
    ["#FFD0DB", "#F0527A"],
    ["#E5DCFF", "#8B7FD1"],
    ["#F3EDDC", "#CFC6AE"],
  ]),
  "fondant-hills": Object.freeze([
    ["#E879F9", "#86198F"],
    ["#C4B5FD", "#6D28D9"],
    ["#FDE68A", "#F472B6"],
    ["#A7F3D0", "#DB2777"],
  ]),
});
