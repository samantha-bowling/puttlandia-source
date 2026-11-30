// How each province after the founding four looks: its name, its icon and the colours its holes are drawn in (the
// founding four's are SEASONAL_THEMES in calendar.js). The world (src/lib/world.js) builds its provinces from these,
// and the hole builder offers each one as a look once its province is open (owner, 2026-11-16), so a hole built in
// one and shared in a link is drawn the same for whoever opens it. A frontier province's look is keyed by its id; a
// seasonal fair's by its season (its hole look's id is "<season>-fair"). Never rename a key: a shared hole names it.

// The frontier's, in the order it opens. APPEND ONLY, as the frontier is.
export const FRONTIER_LOOKS = {
  "cinder-parish": { name: "Cinder County", shortName: "Cinder County", icon: "flame", turfColor: "#65a30d", wallColor: "#b91c1c", floorColor: "#e7d5c4", accentColor: "#f97316" },
  "marshmallow-lakes": { name: "Marshmallow Lakes", shortName: "Marshmallow Lakes", icon: "tent", turfColor: "#22c55e", wallColor: "#92400e", floorColor: "#fef3c7", accentColor: "#38bdf8" },
  "soggy-bottom": { name: "The Soggy Bottom", shortName: "Soggy Bottom", icon: "droplet", turfColor: "#2dd4bf", wallColor: "#fb7185", floorColor: "#cffafe", accentColor: "#f59e0b" },
  "tumbleweed-territory": { name: "Tumbleweed Territory", shortName: "Tumbleweed", icon: "route", turfColor: "#84cc16", wallColor: "#9a3412", floorColor: "#fde9c8", accentColor: "#ea580c" },
  "far-shore": { name: "The Far Shore", shortName: "Far Shore", icon: "flag", turfColor: "#4ade80", wallColor: "#475569", floorColor: "#f1f5d8", accentColor: "#0ea5e9" },
  "midnight-shire": { name: "The Midnight Shire", shortName: "Midnight Shire", icon: "moon", turfColor: "#4d7c0f", wallColor: "#7e22ce", floorColor: "#e9d5ff", accentColor: "#f97316" },
  "blossom-prefecture": { name: "Blossom Prefecture", shortName: "Blossom", icon: "sparkles", turfColor: "#34d399", wallColor: "#be123c", floorColor: "#fff1f2", accentColor: "#f472b6" },
  "tall-timbers": { name: "The Tall Timbers", shortName: "Tall Timbers", icon: "triangle", turfColor: "#16a34a", wallColor: "#78350f", floorColor: "#ecfccb", accentColor: "#eab308" },
  "upper-air": { name: "The Upper Air", shortName: "Upper Air", icon: "cog", turfColor: "#4ade80", wallColor: "#b45309", floorColor: "#fef9c3", accentColor: "#06b6d4" },
  "grand-bleachers": { name: "The Grand Bleachers", shortName: "Grand Bleachers", icon: "crown", turfColor: "#22c55e", wallColor: "#1d4ed8", floorColor: "#f1f5f9", accentColor: "#facc15" },
  "chrome-commons": { name: "Chrome Commons", shortName: "Chrome Commons", icon: "zap", turfColor: "#2dd4bf", wallColor: "#6366f1", floorColor: "#eef2ff", accentColor: "#f0abfc" },
};

// The seasonal fairs'.
export const FAIR_LOOKS = {
  harvest: { name: "The Autumnal Festival", shortName: "Autumnal Festival", icon: "sparkles", turfColor: "#65a30d", wallColor: "#c2410c", floorColor: "#fdecc8", accentColor: "#f59e0b" },
  frost: { name: "The Winter Revels", shortName: "Winter Revels", icon: "sparkles", turfColor: "#5eead4", wallColor: "#1d4ed8", floorColor: "#f8fafc", accentColor: "#93c5fd" },
  blossom: { name: "The Spring Faire", shortName: "Spring Faire", icon: "sparkles", turfColor: "#4ade80", wallColor: "#db2777", floorColor: "#fdf2f8", accentColor: "#facc15" },
  summer: { name: "The Summer Fete", shortName: "Summer Fete", icon: "sparkles", turfColor: "#2dd4bf", wallColor: "#f97316", floorColor: "#fef3c7", accentColor: "#38bdf8" },
};
