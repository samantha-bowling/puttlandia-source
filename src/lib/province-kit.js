// The province kit: what a new province brings besides its terrain. Its championship's name and its
// championship ball, dealt when the owner approves the terrain in the surveyor's office, from the vetted
// lists below, the way player names are dealt (src/lib/names.js). PURE: no storage, no three.js.
//
//   theme         what the province is like (seaside, woodland, sweets...), suggested from the terrain's title
//                 and confirmed by the owner. The RPG layer's province pack is generated from the same theme.
//   championship  "The <theme word> <proceeding>": The High Tide Inquiry, The Toffee Audit
//   ball          "The <theme word> <office>", in a pattern the theme suits and the province's own colours
//
// A kit is dealt ONCE, at approval, and the result is stored in the approved line as positions in these
// lists (src/lib/approved-terrain.js), never dealt again from the seed: dealing by seed gives a different
// answer when a list grows, and would rename a championship players have won.
//
// APPEND ONLY. Every list here: a stored kit points into them by position. Never reorder, remove or insert
// in the middle; add at the end. Fit and tone (AGENTS.md): ordinary things only, nothing sacred, no
// weapons, nothing a child should not read; the joke is the paperwork, never a people or a place.
import { createSeededRng } from "@/game/rng";
import { cleanMonth, hasArrived, monthKey, nextMonth } from "@/lib/clock";

// The colours a province approved after launch is drawn in, by its place in the approved list; its
// championship ball wears them too.
export const EXTRA_PALETTES = [
  { turfColor: "#22c55e", wallColor: "#0f766e", floorColor: "#ecfdf5", accentColor: "#f59e0b" },
  { turfColor: "#4ade80", wallColor: "#9333ea", floorColor: "#faf5ff", accentColor: "#f472b6" },
  { turfColor: "#2dd4bf", wallColor: "#c2410c", floorColor: "#fff7ed", accentColor: "#38bdf8" },
  { turfColor: "#84cc16", wallColor: "#be185d", floorColor: "#fefce8", accentColor: "#06b6d4" },
];

// What a championship is called after its theme word: Ministry business.
export const PROCEEDINGS = ["Hearing", "Inquiry", "Audit", "Review", "Inspection", "Assessment", "Appeal", "Recount", "Survey", "Committee", "Tribunal", "Session"];
// What a championship ball is called after its theme word: an office-holder.
export const OFFICES = ["Envoy", "Commissioner", "Registrar", "Delegate", "Magistrate", "Undersecretary", "Clerk", "Inspector", "Notary", "Ombudsman", "Secretary", "Assessor"];
// How a ball is painted (src/game/engine.js draws each).
export const PATTERNS = ["stripe", "dots", "checkered", "swirl", "sails", "chevron", "moon", "metallic"];

// The themes, in order. `match` suggests a theme from a terrain's title; the owner can choose another.
// `words` are what the theme's championships and balls are named with; `patterns` the ball patterns it
// suits (positions in PATTERNS).
export const KIT_THEMES = [
  { id: "general", match: null, words: ["Quarterly", "Annual", "Extraordinary", "Grand", "Final", "Long", "Standing", "Provisional"], patterns: [0, 1, 2] },
  { id: "seaside", match: /\b(beach|cove|reef|lagoon|harbou?r|island|coast|bay|sea|pier|shore|port)\b/i, words: ["High Tide", "Low Tide", "Driftwood", "Barnacle", "Salt Water", "Lighthouse", "Tide Pool", "Shipshape"], patterns: [4, 0, 1] },
  { id: "woodland", match: /\b(forest|wood|woods|timber|grove|glade|pine|nature|camp|campground)\b/i, words: ["Acorn", "Pine Cone", "Toadstool", "Leaf Litter", "Woodpile", "Birdsong", "Mossy", "Bark"], patterns: [3, 1, 6] },
  { id: "sweets", match: /\b(candy|sweet|sugar|cake|gingerbread|dessert|chocolate|lolly)\b/i, words: ["Toffee", "Sprinkle", "Gumdrop", "Sugar Rush", "Icing", "Marzipan", "Fudge", "Jelly Bean"], patterns: [3, 1, 0] },
  { id: "farm", match: /\b(farm|barn|field|orchard|ranch|meadow|countryside|harvest)\b/i, words: ["Haystack", "Turnip", "Pumpkin", "Muddy Boots", "Weathervane", "Hen House", "Tractor", "Blue Ribbon"], patterns: [2, 0, 5] },
  { id: "frost", match: /\b(snow|ice|frost|winter|arctic|glacier|tundra|frozen)\b/i, words: ["Snowdrift", "Icicle", "Mitten", "Frostbitten", "Snowplough", "Hot Cocoa", "Slush", "Earmuff"], patterns: [1, 5, 7] },
  { id: "desert", match: /\b(desert|dune|canyon|mesa|oasis|frontier|western|cactus)\b/i, words: ["Dust Devil", "Cactus", "Dry Spell", "Tumbleweed", "Sandstone", "Heatwave", "Mirage", "Sunbaked"], patterns: [0, 5, 3] },
  { id: "night", match: /\b(night|moon|midnight|halloween|haunted|spooky|lantern|star)\b/i, words: ["Midnight", "Lantern", "Owl", "Night Shift", "Moonbeam", "Candle", "Pyjama", "Stargazer"], patterns: [1, 6, 3] },
  { id: "city", match: /\b(city|town|street|metro|transit|arcology|neon|downtown|station)\b/i, words: ["Rush Hour", "Timetable", "Neon", "Traffic Cone", "Lamp Post", "Parking", "Express", "Turnstile"], patterns: [7, 2, 0] },
  { id: "sky", match: /\b(sky|cloud|air|airship|balloon|steampunk|float|floating)\b/i, words: ["Hot Air", "Cloudburst", "Tailwind", "Altitude", "Weather Balloon", "Updraft", "Kite String", "Drizzle"], patterns: [3, 4, 1] },
  { id: "sport", match: /\b(stadium|arena|sport|track|court|pitch|race|bleachers)\b/i, words: ["Season Ticket", "Instant Replay", "Half Time", "Photo Finish", "Scoreboard", "Kick Off", "Mascot", "Overtime"], patterns: [0, 2, 4] },
  { id: "volcano", match: /\b(volcano|lava|magma|dragon|ember|cinder|fire|lair)\b/i, words: ["Hot Coals", "Ember", "Smoke Alarm", "Hot Spring", "Toasty", "Sizzle", "Kettle", "Simmer"], patterns: [3, 5, 0] },
  { id: "garden", match: /\b(garden|park|blossom|flower|bloom|hedge|greenhouse|picnic)\b/i, words: ["Petal", "Hedge Trimming", "Watering Can", "Best in Bloom", "Picnic Blanket", "Pollen", "Seed Packet", "Greenhouse"], patterns: [1, 3, 5] },
  { id: "space", match: /\b(space|moon base|rocket|planet|lunar|orbit|galaxy|station)\b/i, words: ["Countdown", "Zero Gravity", "Launch Pad", "Moon Dust", "Orbit", "Satellite", "Space Suit", "Lift Off"], patterns: [6, 7, 1] },
  { id: "castle", match: /\b(castle|village|medieval|kingdom|tower|keep|fort|manor)\b/i, words: ["Drawbridge", "Turret", "Banquet", "Moat", "Tapestry", "Portcullis", "Courtyard", "Battlement"], patterns: [2, 4, 0] },
];

export const THEME_IDS = KIT_THEMES.map((theme) => theme.id);
const themeOf = (id) => KIT_THEMES.find((theme) => theme.id === id) || KIT_THEMES[0];

// The theme a terrain's title suggests: the first that matches, or general.
export function suggestTheme(title) {
  const text = String(title || "");
  return (KIT_THEMES.find((theme) => theme.match && theme.match.test(text)) || KIT_THEMES[0]).id;
}

// A deal: the same terrain, theme and round always deal the same kit. `round` is how many times the owner
// has asked to deal again. Returned as positions, which is what is stored.
//   { theme, championship: [word, proceeding], ball: [word, office, pattern] }
export function dealKit(assetId, themeId = "general", round = 0) {
  const theme = themeOf(themeId);
  const rng = createSeededRng(`KIT|${assetId}|${theme.id}|${Math.max(0, Math.floor(round) || 0)}`);
  const pick = (n) => Math.floor(rng() * n);
  const bossWord = pick(theme.words.length);
  // The ball takes a different word from the championship, so the two are not the same joke twice.
  let ballWord = pick(theme.words.length - 1);
  if (ballWord >= bossWord) ballWord += 1;
  return {
    theme: theme.id,
    championship: [bossWord, pick(PROCEEDINGS.length)],
    ball: [ballWord, pick(OFFICES.length), theme.patterns[pick(theme.patterns.length)]],
  };
}

// A kit as read from code or a record: anything malformed is null (the province then gets general names).
export function cleanKit(raw) {
  if (!raw || typeof raw !== "object") return null;
  const theme = KIT_THEMES.find((entry) => entry.id === raw.theme);
  const index = (value, length) => Number.isInteger(value) && value >= 0 && value < length;
  const [cw, cp] = Array.isArray(raw.championship) ? raw.championship : [];
  const [bw, bo, bp] = Array.isArray(raw.ball) ? raw.ball : [];
  if (!theme || !index(cw, theme.words.length) || !index(cp, PROCEEDINGS.length)) return null;
  if (!index(bw, theme.words.length) || !index(bo, OFFICES.length) || !index(bp, PATTERNS.length)) return null;
  return { theme: theme.id, championship: [cw, cp], ball: [bw, bo, bp] };
}

export function kitChampionshipName(kit) {
  const clean = cleanKit(kit);
  if (!clean) return null;
  const theme = themeOf(clean.theme);
  return `The ${theme.words[clean.championship[0]]} ${PROCEEDINGS[clean.championship[1]]}`;
}

export function kitBallName(kit) {
  const clean = cleanKit(kit);
  if (!clean) return null;
  const theme = themeOf(clean.theme);
  return `The ${theme.words[clean.ball[0]]} ${OFFICES[clean.ball[1]]}`;
}

export function kitBallPattern(kit) {
  const clean = cleanKit(kit);
  return clean ? PATTERNS[clean.ball[2]] : "dimple";
}

// The month a release arrives, as "YYYY-MM", or null.
export { cleanMonth };

// The month after "YYYY-MM", and whether a month has arrived (src/lib/clock.js).
export { hasArrived, nextMonth };

// The month an approval goes into: the first one from next month on that nobody arrives in (so a province never
// arrives the day it is approved, and a gap in the calendar is filled before the end of the queue; the province
// calendar, owner 2026-11-20). `taken` is the months already given: the built-ins' and every approved line's
// (src/lib/surveyor.js `takenMonths`).
export function nextFreeMonth(taken, now = new Date()) {
  const used = new Set(taken.map(cleanMonth).filter(Boolean));
  let month = nextMonth(monthKey(now));
  while (used.has(month)) month = nextMonth(month);
  return month;
}

// Whether a release has arrived: from 00:00 UTC on the 1st of its month. A line with no month (approved
// before the release queue) is already here.

