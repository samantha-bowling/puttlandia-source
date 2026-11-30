// The cosmetics catalogue: ball skins, trails and celebrations (src/lib/cosmetics.js adds the championship balls).
// No emoji in this file. Anything that needs a picture names an icon (see src/components/game/icons.jsx).

// Cosmetics Catalog — earned ONLY through play, streaks, and achievements. A cosmetic is issued on arrival
// (`defaultUnlocked`), by the stamp that names it as its reward (its hint is that stamp's, src/lib/cosmetics.js),
// or by its own `unlock` rule (src/lib/unlocks.js, judged on the stamps held), with its own `unlockHint`.
export const COSMETICS_CATALOG = [
  // Ball Skins
  { id: "skin-classic", category: "ball_skin", name: "Standard Issue Pearl", rarity: "common", color: "#ffffff", emissive: "#e2e8f0", pattern: "dimple", unlockHint: "Issued on arrival", defaultUnlocked: true },
  { id: "skin-melon", category: "ball_skin", name: "Watermelon Diplomat", rarity: "common", color: "#22c55e", emissive: "#f43f5e", pattern: "stripe" },
  { id: "skin-gold", category: "ball_skin", name: "Treasury Bullion", rarity: "royal", color: "#facc15", emissive: "#eab308", pattern: "metallic" },
  { id: "skin-flamingo", category: "ball_skin", name: "Flamingo After Dark", rarity: "eccentric", color: "#ec4899", emissive: "#f472b6", pattern: "dots" },
  { id: "skin-disco", category: "ball_skin", name: "Ministry Disco Ball", rarity: "royal", color: "#38bdf8", emissive: "#818cf8", pattern: "checkered" },
  // Championship balls: won at a province's championship (src/lib/world-progress.js, championFinishes), never
  // bought. Par wins the ball; a birdie or an eagle gives it a gold or holographic band. Ids are for good.
  { id: "ball-fondant-hills", category: "ball_skin", name: "The Bonbon Laureate", rarity: "champion", color: "#F9A8D4", emissive: "#FFF1D6", pattern: "swirl", unlockHint: "Win the championship in Fondant Hills", champion: true },
  { id: "ball-windmill-canton", category: "ball_skin", name: "Sail Cloth Supreme", rarity: "champion", color: "#FFFFFF", emissive: "#4C7FD1", pattern: "sails", unlockHint: "Win the championship in Windmill Canton", champion: true },
  { id: "ball-pink-beak-atoll", category: "ball_skin", name: "Flamingo Grand Marshal", rarity: "champion", color: "#EC4899", emissive: "#FFFFFF", pattern: "chevron", unlockHint: "Win the championship in Pink-Beak Atoll", champion: true },
  { id: "ball-lunar-dairy", category: "ball_skin", name: "Full Moon Moo", rarity: "champion", color: "#FFF8E7", emissive: "#1F1B4D", pattern: "moon", unlockHint: "Win the championship in Lunar Dairy", champion: true },
  { id: "ball-cinder-parish", category: "ball_skin", name: "The Ember Magistrate", rarity: "champion", color: "#F97316", emissive: "#7C2D12", pattern: "swirl", unlockHint: "Win the championship in Cinder County", champion: true },
  { id: "ball-marshmallow-lakes", category: "ball_skin", name: "The Toasted Delegate", rarity: "champion", color: "#FFF1D6", emissive: "#C2410C", pattern: "stripe", unlockHint: "Win the championship in Marshmallow Lakes", champion: true },
  { id: "ball-soggy-bottom", category: "ball_skin", name: "The Coral Undersecretary", rarity: "champion", color: "#2DD4BF", emissive: "#F472B6", pattern: "dots", unlockHint: "Win the championship in The Soggy Bottom", champion: true },
  { id: "ball-tumbleweed-territory", category: "ball_skin", name: "The Dust Commissioner", rarity: "champion", color: "#D9BE8C", emissive: "#9A3412", pattern: "stripe", unlockHint: "Win the championship in Tumbleweed Territory", champion: true },
  { id: "ball-far-shore", category: "ball_skin", name: "The Distant Envoy", rarity: "champion", color: "#A9B86A", emissive: "#1F1B4D", pattern: "chevron", unlockHint: "Win the championship in The Far Shore", champion: true },
  { id: "ball-midnight-shire", category: "ball_skin", name: "The Night Shift Supervisor", rarity: "champion", color: "#1F1B4D", emissive: "#FACC15", pattern: "dots", unlockHint: "Win the championship in The Midnight Shire", champion: true },
  { id: "ball-blossom-prefecture", category: "ball_skin", name: "The Petal Prefect", rarity: "champion", color: "#FBCFE8", emissive: "#DB2777", pattern: "dots", unlockHint: "Win the championship in Blossom Prefecture", champion: true },
  { id: "ball-tall-timbers", category: "ball_skin", name: "The Ring Count Registrar", rarity: "champion", color: "#B45309", emissive: "#FDE68A", pattern: "swirl", unlockHint: "Win the championship in The Tall Timbers", champion: true },
  { id: "ball-upper-air", category: "ball_skin", name: "The Cloud Clerk", rarity: "champion", color: "#BFDBFE", emissive: "#FFFFFF", pattern: "swirl", unlockHint: "Win the championship in The Upper Air", champion: true },
  { id: "ball-grand-bleachers", category: "ball_skin", name: "The Season Ticket Holder", rarity: "champion", color: "#F43F5E", emissive: "#FFFFFF", pattern: "stripe", unlockHint: "Win the championship in The Grand Bleachers", champion: true },
  { id: "ball-chrome-commons", category: "ball_skin", name: "The Express Auditor", rarity: "champion", color: "#CBD5E1", emissive: "#64748B", pattern: "metallic", unlockHint: "Win the championship in Chrome Commons", champion: true },
  { id: "ball-harvest-festival", category: "ball_skin", name: "The Prize Pumpkin", rarity: "champion", color: "#F59E0B", emissive: "#65A30D", pattern: "stripe", unlockHint: "Win the championship in the Autumnal Festival", champion: true },
  { id: "ball-frost-festival", category: "ball_skin", name: "The Snowball Ombudsman", rarity: "champion", color: "#F8FAFC", emissive: "#93C5FD", pattern: "dots", unlockHint: "Win the championship in the Winter Revels", champion: true },
  { id: "ball-blossom-festival", category: "ball_skin", name: "The Spring Clean", rarity: "champion", color: "#4ADE80", emissive: "#FACC15", pattern: "chevron", unlockHint: "Win the championship in the Spring Faire", champion: true },
  { id: "ball-summer-festival", category: "ball_skin", name: "The Beach Ball Bureau", rarity: "champion", color: "#38BDF8", emissive: "#F97316", pattern: "sails", unlockHint: "Win the championship in the Summer Fete", champion: true },
  // Ball Trails
  { id: "trail-mint", category: "trail", name: "Freshly Mowed Breeze", rarity: "common", color: "#34d399", particleShape: "circle", unlockHint: "Issued on arrival", defaultUnlocked: true },
  { id: "trail-confetti", category: "trail", name: "Parade Confetti Wake", rarity: "eccentric", color: "#f43f5e", particleShape: "square" },
  { id: "trail-starlight", category: "trail", name: "Stardust Decree", rarity: "royal", color: "#facc15", particleShape: "star", unlockHint: "Earn 3 passport stamps", unlock: { stamps: 3 } },
  // Hole-in Celebration Effects
  { id: "cel-fanfare", category: "celebration", name: "Royal Brass and Confetti", rarity: "common", color: "#f59e0b", colors: ["#f43f5e", "#f59e0b", "#10b981", "#38bdf8", "#a855f7", "#facc15"], party: { shapes: ["paper"], motion: "pop" }, unlockHint: "Issued on arrival", defaultUnlocked: true },
  { id: "cel-flamingo-burst", category: "celebration", name: "The Feather Boa Incident", rarity: "eccentric", color: "#ec4899", colors: ["#ec4899", "#f472b6", "#fbcfe8", "#ffffff", "#db2777"], party: { shapes: ["feather"], motion: "drift" } },
  { id: "cel-emerald-crown", category: "celebration", name: "The Emerald Jubilee", rarity: "royal", color: "#10b981", colors: ["#10b981", "#34d399", "#a7f3d0", "#facc15", "#ffffff"], party: { shapes: ["paper"], motion: "pop", extra: "beam" } },
];
