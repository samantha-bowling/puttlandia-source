import {
  Bird,
  Candy,
  CircleDot,
  Cog,
  Crown,
  Droplet,
  Droplets,
  Fan,
  Flag,
  Flame,
  FlipHorizontal2,
  Hammer,
  Leaf,
  Layers,
  Moon,
  Newspaper,
  Route,
  Search,
  Snowflake,
  Sparkles,
  Sun,
  Tent,
  Triangle,
  Wind,
  Zap,
} from "lucide-react";

// Game data (src/lib/game-data/) names its icons; this is where a name becomes a drawing.
// One stroke-icon family everywhere, never emoji.
const ICONS = {
  bird: Bird,
  candy: Candy,
  "circle-dot": CircleDot,
  cog: Cog,
  crown: Crown,
  droplet: Droplet,
  droplets: Droplets,
  leaf: Leaf,
  search: Search,
  snowflake: Snowflake,
  sun: Sun,
  wind: Wind,
  fan: Fan,
  flag: Flag,
  flame: Flame,
  flip: FlipHorizontal2,
  hammer: Hammer,
  layers: Layers,
  moon: Moon,
  newspaper: Newspaper,
  route: Route,
  sparkles: Sparkles,
  tent: Tent,
  triangle: Triangle,
  zap: Zap,
};

export const ICON_NAMES = Object.keys(ICONS);

export function GameIcon({ name, size = 24, strokeWidth = 2.4, ...props }) {
  const Icon = ICONS[name] || Sparkles;
  return <Icon aria-hidden="true" width={size} height={size} strokeWidth={strokeWidth} {...props} />;
}

// The shape that stands for each obstacle type. The 3D scene wears the same shapes when "Shape labels" is
// on (badgeSprite in src/game/engine.js), so type never depends on colour alone.
export function ShapeGlyph({ shape, size = 20, color = "currentColor" }) {
  const stroke = { fill: "none", stroke: color, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" };
  let body;
  if (shape === "cross") body = <path d="M6 6l12 12M18 6L6 18" {...stroke} />;
  else if (shape === "triangle") body = <path d="M12 4l8.5 15h-17z" fill={color} />;
  // The boost pad: four chevrons pointing out, as it speeds the ball up whichever way it goes (owner, 2026-11-27).
  else if (shape === "chevron") body = <path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" {...stroke} />;
  else if (shape === "hex") body = <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" fill={color} />;
  else if (shape === "square") body = <rect x="5" y="5" width="14" height="14" rx="1.5" fill={color} />;
  else if (shape === "arch") body = <path d="M4 18a8 8 0 0 1 16 0" {...stroke} />;
  else body = <circle cx="12" cy="12" r="8" fill={color} />;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      {body}
    </svg>
  );
}
