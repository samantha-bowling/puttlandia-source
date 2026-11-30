// Which twist the day's weather puts on the day's holes (owner, 2026-11-22; docs/generator-v4.md). PURE and tiny,
// so the town's pages can name the twist without loading the generator: src/game/weather-twist.js places it, and
// the menu, the Starter's Booth, the hole and the Gazette say what it is (strings `twist_<id>`, `gazetteTwist_<id>`).
export const TWISTS = ["gust", "puddle", "puddles", "ice", "fastGreen", "leaves", "noWindmill"];

export function twistOf(kind, event) {
  if (event === "lostWindmill") return "noWindmill";
  if (event === "leafParade") return "leaves";
  if (event === "bubbleBreeze" || kind === "breezy") return "gust";
  if (kind === "showers") return "puddle";
  if (kind === "downpour") return "puddles";
  if (kind === "snow") return "ice";
  if (kind === "heat") return "fastGreen";
  return null;
}

// Each twist's icon (lucide names, drawn by GameIcon).
export const TWIST_ICONS = { gust: "wind", puddle: "droplet", puddles: "droplets", ice: "snowflake", fastGreen: "sun", leaves: "leaf", noWindmill: "search" };
