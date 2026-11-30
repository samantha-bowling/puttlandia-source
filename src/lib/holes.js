import { rateHole } from "@/game/caddie";
import { HOLE_FINGERPRINT, LAYOUT_IDS, generateHole } from "@/game/generator";
import { createSeededRng, hashString } from "@/game/rng";
import { dayIndex } from "@/lib/clock";
import { fromLinkCode, toLinkCode } from "@/lib/link-code";
import { REMIX_MODES, SEASONAL_THEMES, getDeterministicCalendar, mondayOfWeek } from "@/lib/game-data/calendar";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { FAIR_LOOKS, FRONTIER_LOOKS } from "@/lib/game-data/province-looks";
import { stripEmoji } from "@/dialogue/voice";
import { TURNABLE, checkCourse, cleanCourse, cleanCourseObstacles, courseHole, facingOf, isTurn } from "@/lib/built-course";
import { builtExtras, cleanGround, cleanHero } from "@/lib/built-hero";

// Which hole each way of playing serves up. Everything here is derived from the date or from a seed, so
// every player gets the same hole; nothing is random at call time.

export const DRAFT_STORAGE_KEY = "puttlandia_draft_hole_v1";

// The fixed lane every citizen-built hole uses.
export const CUSTOM_LANE = { width: 7.5, length: 18, tee: { x: 0, z: 6.8 }, cup: { x: 0, z: -6.8 } };
export const MAX_CUSTOM_OBSTACLES = 12;
// A shared hole travels inside its link; twelve obstacles fit in well under this.
export const MAX_HOLE_LINK_CHARS = 2000;
const OBSTACLE_TYPES = new Set(OBSTACLE_CATALOG.map((entry) => entry.id));

export function themeById(id) {
  return SEASONAL_THEMES.find((theme) => theme.id === id) || SEASONAL_THEMES[0];
}

// Every look a built hole may wear (owner, 2026-11-16): the founding four, then each later province's
// (src/lib/game-data/province-looks.js), the builder offering each once its province is open. Only built holes use
// these; the day's holes and the world's keep themeById. An id nobody knows is the first founding look, as before.
export const LATER_LOOKS = [
  ...Object.entries(FAIR_LOOKS).map(([season, look]) => ({ id: `${season}-fair`, ...look })),
  ...Object.entries(FRONTIER_LOOKS).map(([id, look]) => ({ id, ...look })),
];
export function lookById(id) {
  return LATER_LOOKS.find((look) => look.id === id) || themeById(id);
}

// The daily rota. Layouts are dealt like a shuffled pack: every layout comes up once before any comes up
// again, and the pack is reshuffled (from the date, so everyone gets the same shuffle) when it runs out.
// Two days running never share a layout, and nor do the same day of two weeks running, so Gnome Monday is not
// the same hole shape two Mondays in a row.
function shuffledLayouts(pack) {
  const rng = createSeededRng(`ROTA-${pack}`);
  const order = [...LAYOUT_IDS];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// Packs are settled one after another from this one (the pack holding 2026-11-01), because each pack's
// order depends on the days just before it. Earlier packs are only ever seen in preview.
const ROTA_EPOCH = Math.floor(dayIndex("2026-11-01") / LAYOUT_IDS.length);
const settledPacks = new Map();

function settledPack(pack) {
  if (pack < ROTA_EPOCH) return shuffledLayouts(pack);
  if (settledPacks.has(pack)) return settledPacks.get(pack);
  // Settle any earlier packs first, oldest first, so this never recurses deeply.
  for (let p = ROTA_EPOCH; p < pack; p++) if (!settledPacks.has(p)) settledPack(p);
  const size = LAYOUT_IDS.length;
  const before = (offset) => {
    // The layout `offset` days before card 0 of this pack (offset 1 is yesterday).
    const prev = settledPack(pack - Math.ceil(offset / size));
    return prev[(((-offset) % size) + size) % size];
  };
  const order = shuffledLayouts(pack);
  const at = (i, offset) => (i - offset >= 0 ? order[i - offset] : before(offset - i));
  for (let i = 0; i < size; i++) {
    const clashes = (id) => id === at(i, 1) || id === at(i, 7);
    if (!clashes(order[i])) continue;
    // Swap in the first later card that suits this day.
    for (let j = i + 1; j < size; j++) {
      if (!clashes(order[j])) {
        [order[i], order[j]] = [order[j], order[i]];
        break;
      }
    }
  }
  settledPacks.set(pack, order);
  return order;
}

export function layoutForDate(dateKey) {
  const dayNumber = dayIndex(dateKey);
  const size = LAYOUT_IDS.length;
  const pack = Math.floor(dayNumber / size);
  if (pack < ROTA_EPOCH) {
    const order = shuffledLayouts(pack);
    if (order[0] === shuffledLayouts(pack - 1)[size - 1]) [order[0], order[1]] = [order[1], order[0]];
    return order[dayNumber % size];
  }
  return settledPack(pack)[dayNumber % size];
}

// Shaped holes (src/game/composer.js) join the daily rota from SHAPED_FROM: every other day is shaped, its
// band going steady, testing, steady, testing, feature, so most are a par 3 or 4 and one in five a par 5. The
// day's event still keeps its promise: the composer puts the promised obstacle on the hole.
// Days before keep the holes they always had, so an old challenge link still rebuilds its hole.
export const SHAPED_FROM = "2026-11-09";
const DAILY_BANDS = ["steady", "testing", "steady", "testing", "feature"];
export function shapeForDate(dateKey) {
  const since = dayIndex(dateKey) - dayIndex(SHAPED_FROM);
  if (since < 0 || since % 2 === 1) return null;
  return DAILY_BANDS[(since / 2) % DAILY_BANDS.length];
}

function dailyOptions(calendar) {
  const band = shapeForDate(calendar.dateKey);
  return { theme: calendar.activeTheme, modifier: calendar.specialEvent.modifier, ...(band ? { layout: "route", band } : { layout: layoutForDate(calendar.dateKey) }) };
}

export function getDailyHole(calendar = getDeterministicCalendar()) {
  return generateHoleFromSeed(calendar.dailySeed, dailyOptions(calendar));
}

export function getWeeklyHoles(calendar = getDeterministicCalendar()) {
  return generateWeeklyTourHoles(calendar.weeklySeed, calendar.activeTheme);
}

// This week's three seeds, in order, without generating the holes (the menu only needs to count what is done).
export function weeklyHoleSeeds(calendar = getDeterministicCalendar()) {
  return [1, 2, 3].map((n) => `${calendar.weeklySeed}-HOLE-${n}`);
}

export function remixById(id) {
  return REMIX_MODES.find((mode) => mode.id === id) || null;
}

// Today's remix is today's hole, changed the way the remix says, with its own seed for score-keeping.
export function getRemixHole(calendar = getDeterministicCalendar(), remix = calendar.activeRemix) {
  // A remix that crowds or bounces is made on the day's straight layout (its changes are for those); the
  // looking-glass mirrors the day's own hole, shaped or not.
  const mirrorOnly = Object.keys(remix.options || {}).every((key) => key === "mirror");
  const straight = mirrorOnly ? {} : { layout: layoutForDate(calendar.dateKey), band: undefined };
  return generateHoleFromSeed(calendar.dailySeed, {
    ...dailyOptions(calendar),
    ...straight,
    seedLabel: `${calendar.dailySeed}-REMIX-${remix.id}`,
    ...remix.options,
  });
}

// Quick play: a fresh hole whenever the player just wants to putt. Each player has their own endless run of
// them (`QUICK-<device>-<n>`), numbered from 1; the screen keeps the next number (src/lib/quick-play.js). It is
// an ordinary seed, so a challenge link to one rebuilds the very same hole for anyone.
export function quickSeed(device, number) {
  const who = String(device || "citizen").replace(/[^A-Za-z0-9]/g, "").slice(0, 10) || "citizen";
  const n = Math.max(1, Math.floor(Number(number)) || 1);
  return `QUICK-${who}-${n}`;
}

export function getQuickHole(seed) {
  const clean = String(seed || "").slice(0, 100);
  return generateHole(clean, { theme: SEASONAL_THEMES[hashString(clean) % SEASONAL_THEMES.length] });
}

// The tester pack: the same holes for every tester, in the same order, so their rounds can be set against the
// robot's hole by hole. Three of every straight layout and three of every shaped band (src/game/composer.js), a
// shaped hole after every second straight one; the first round is one of each, so a tester who stops early has
// still seen every layout and every band. Telemetry for it is filed per hole (`testPackKey`), first finished
// round only.
export const TEST_PACK_BANDS = ["steady", "testing", "feature"];
const TEST_PACK = (() => {
  const pack = [];
  for (let round = 1; round <= 3; round++) {
    let shaped = 0;
    LAYOUT_IDS.forEach((layout, i) => {
      pack.push({ layout, round });
      if (i % 2 === 1 && shaped < TEST_PACK_BANDS.length) pack.push({ band: TEST_PACK_BANDS[shaped++], round });
    });
    while (shaped < TEST_PACK_BANDS.length) pack.push({ band: TEST_PACK_BANDS[shaped++], round });
  }
  return pack;
})();
export const TEST_PACK_SIZE = TEST_PACK.length;

const TEST_PACK_SEEDS = 4;

export function getTestPackHole(number) {
  const n = Math.max(1, Math.min(TEST_PACK_SIZE, Math.floor(Number(number)) || 1));
  const entry = TEST_PACK[n - 1];
  const theme = SEASONAL_THEMES[(n - 1) % SEASONAL_THEMES.length];
  let hole;
  if (entry.band) hole = generateHole(`TESTPACK-route-${entry.band}-${entry.round}`, { layout: "route", band: entry.band, theme });
  else {
    // The pack is one of every layout, so a hole that ended on the open lane after nine tries on its layout is made
    // again from the next seed, up to TEST_PACK_SEEDS, filed under its own seed all the same (version 4).
    const seed = `TESTPACK-${entry.layout}-${entry.round}`;
    for (let k = 1; k <= TEST_PACK_SEEDS; k++) {
      hole = generateHole(k === 1 ? seed : `${seed}~${k}`, { layout: entry.layout, theme, ...(k === 1 ? {} : { seedLabel: seed }) });
      if (hole.layout === entry.layout) break;
    }
  }
  // Numbered rather than retitled, so it reads the same in every language.
  const title = `${n}/${TEST_PACK_SIZE} ${hole.title}`;
  return { ...hole, title, name: title, testPack: n };
}

// Filed under the hole's seed, the version, and a short mark of the exact holes the code made at the time
// (from HOLE_FINGERPRINT), so rounds played before and after a pre-launch change to version 3 are never mixed.
// Those older holes can still be rebuilt for comparison from the commit whose fingerprint matches.
export const testPackKey = (hole, version) => `${hole.seed}@${version}.${hashString(HOLE_FINGERPRINT).toString(36).slice(0, 5)}`;

// A duel is any seed two people agree on, and a challenge link must rebuild the exact hole its sender
// played. Seeds of daily holes, remixes and weekly holes are recognised and rebuilt the way they were made
// on their day; any other text is simply a seed. With no seed at all, it is today's spare hole.
export function getDuelHole(seed, calendar = getDeterministicCalendar()) {
  const clean = String(seed || "").trim().slice(0, 100);

  const daily = /^(DAILY-(\d{4})-(\d{2})-(\d{2}))(?:-REMIX-([\w-]+))?$/.exec(clean);
  if (daily) {
    const then = getDeterministicCalendar(new Date(Date.UTC(Number(daily[2]), Number(daily[3]) - 1, Number(daily[4]))));
    const remix = daily[5] ? remixById(daily[5]) : null;
    if (then.dailySeed === daily[1] && (!daily[5] || remix)) return remix ? getRemixHole(then, remix) : getDailyHole(then);
  }

  const weekly = /^(WEEKLY-(\d{4})-W(\d{2}))-HOLE-([123])$/.exec(clean);
  if (weekly) {
    // The week's Monday; a week number that year never had (a W53 in a year of 52) names another week, and is refused.
    const then = getDeterministicCalendar(mondayOfWeek(Number(weekly[2]), Number(weekly[3])));
    if (then.weeklySeed === weekly[1]) return getWeeklyHoles(then)[Number(weekly[4]) - 1];
  }

  const finalSeed = clean || `${calendar.dailySeed}-RIVAL`;
  // The province comes from the seed too, so the hole looks the same whenever the link is opened.
  return generateHoleFromSeed(finalSeed, { theme: SEASONAL_THEMES[hashString(finalSeed) % SEASONAL_THEMES.length] });
}

// The entry hole: the first hole every new citizen plays, before they have a name or a face. One straight,
// friendly lane with a little of everything Puttlandia is known for: the windmill behind the cup, framing the
// flag and catching putts hit too hard, two angled boards funnelling the ball into the cup, two flamingos
// standing as gateposts halfway down, and a gnome by the tee with a personal vendetta (re-cut by the owner's
// decision of 2026-11-28; the windmill used to stand in the middle of the lane). Hand-drawn, the same for
// everyone, but its par is the robot's like every other hole's: `rateHole` plays it on first use
// (tests/holes.test.js checks it stays a gentle par 2).
export const ENTRY_HOLE_SEED = "ENTRY-GRAND-OLD-HOLE";
const ENTRY_LAYOUT = {
  width: 7.5,
  length: 16,
  tee: { x: 0, z: 6 },
  cup: { x: 0, z: -4.9 },
  walls: [
    { x1: -3.2, z1: -2.3, x2: -0.95, z2: -4.55, t: 0.3 },
    { x1: 3.2, z1: -2.3, x2: 0.95, z2: -4.55, t: 0.3 },
  ],
  blocks: [],
  water: [],
  obstacles: [
    // The sails at six tenths of the usual speed (owner, 2026-11-17: at full speed the first hole anyone plays was fast
    // and fairly hard): the shutters stay up about half a second, and come round every second and a quarter.
    { id: "obs-0", type: "windmill", x: 0, z: -6.9, rotation: 0, speed: 0.6 },
    { id: "obs-1", type: "gnome", x: 2.4, z: 3, rotation: 0, speed: 1 },
    { id: "obs-2", type: "flamingo", x: -2.6, z: 0.2, rotation: 0, speed: 1 },
    { id: "obs-3", type: "flamingo", x: 2.6, z: 0.2, rotation: 0, speed: 1 },
  ],
};
let entryHole = null;

export function getEntryHole() {
  if (!entryHole) {
    // The verdict's own fields, as they were when the entry hole was pinned (tests/golden-holes.test.js); the
    // robot's newer measures (water, par margin, sections) belong to shaped holes.
    const { ok, par, pro, scores, average, luck, legs, reason } = rateHole(ENTRY_LAYOUT);
    const rating = ok ? { ok, par, pro, scores, average, luck, legs } : { ok, reason };
    entryHole = { ...ENTRY_LAYOUT, seed: ENTRY_HOLE_SEED, par: rating.ok ? rating.par : 2, rating, theme: themeById("clockwork-windmills") };
  }
  // A fresh copy each time, as the generator does: the engine restarts whenever it is handed a new hole.
  return { ...entryHole, obstacles: entryHole.obstacles.map((obs) => ({ ...obs })) };
}

function cleanObstacles(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((obs) => obs && OBSTACLE_TYPES.has(obs.type) && Number.isFinite(obs.x) && Number.isFinite(obs.z))
    .slice(0, MAX_CUSTOM_OBSTACLES)
    .map((obs, i) => ({
      id: `obs-${i}`,
      type: obs.type,
      x: Math.round(Math.max(-2.8, Math.min(2.8, obs.x)) * 100) / 100,
      z: Math.round(Math.max(-5.5, Math.min(5.5, obs.z)) * 100) / 100,
      rotation: Math.max(-7, Math.min(7, Number(obs.rotation) || 0)),
      speed: Math.max(0.2, Math.min(4, Number(obs.speed) || 1.2)),
      // Turned a quarter turn or more (owner, 2026-11-17). Left out when it points up the lane, as every obstacle did
      // before, so a hole that turns nothing cleans exactly as it always has (same seed, same link).
      ...(TURNABLE.has(obs.type) && isTurn(obs.turn) && obs.turn !== 0 ? { turn: obs.turn } : {}),
    }));
}

// A hole a citizen built, as it is shared: { title, par, themeId, obstacles }. It travels inside its own link
// (`holeToLinkCode`), never through a database, so sharing a hole needs no account and shows nobody's
// details. Whatever arrives in a link is untrusted: this keeps only what the builder could have made.
export const UNTITLED_HOLE = "Untitled hole";
export function cleanBuiltHole(raw) {
  if (!raw || typeof raw !== "object") return null;
  // No emoji anywhere in the game, a typed title included (it is shown to whoever opens the link). In this order:
  //   1. everything that is not a character to read goes in one pass: controls (a tab or a new line becomes a space),
  //      invisible and direction-changing marks, and half characters (a link can carry two halves with a control
  //      between them, which would join into an emoji if the control went first);
  //   2. emoji, and angle brackets;
  //   3. spaces tidied, then cut to forty whole characters.
  // Cleaning a cleaned title changes nothing, so a hole keeps one seed however many times it is read.
  const typed = typeof raw.title === "string" || typeof raw.title === "number" ? String(raw.title) : "";
  const title = [
    ...stripEmoji(typed.replace(/\p{C}/gu, (ch) => (/\p{Cc}/u.test(ch) ? " " : "")).normalize("NFC"))
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .slice(0, 40)
    .join("")
    .trim();
  // Course mode (src/lib/built-course.js): pieces on a grid. Kept only if it passes the builder's checks;
  // its obstacles are kept only where they stand on its turf. A hole without a course is the one fixed lane, and
  // cleans exactly as it always has (so its seed, and every link already sent, are unchanged).
  const course = raw.course && typeof raw.course === "object" ? cleanCourse(raw.course) : null;
  // A course that cannot be finished (no way from the tee to the cup) never reaches the engine: a player could
  // only be stuck on it.
  const playable = course && checkCourse(course).ok && courseHole(course, []);
  const obstacles = playable ? cleanCourseObstacles(raw.obstacles, course, OBSTACLE_TYPES, MAX_CUSTOM_OBSTACLES) : cleanObstacles(raw.obstacles);
  // A hero and ground pieces (version 4's builder, src/lib/built-hero.js): kept only where the builder's own checks
  // pass them, and left out when there are none, so a hole without them cleans exactly as it always has.
  const hero = cleanHero(raw.hero, playable ? course : null, obstacles);
  const ground = cleanGround(raw.ground, playable ? course : null, obstacles, hero);
  return {
    title: title || UNTITLED_HOLE,
    par: Math.max(1, Math.min(7, Math.round(Number(raw.par) || 3))),
    themeId: lookById(raw.themeId).id,
    obstacles,
    ...(playable ? { course } : {}),
    ...(hero ? { hero } : {}),
    ...(ground.length ? { ground } : {}),
  };
}

export function holeToLinkCode(raw) {
  const hole = cleanBuiltHole(raw);
  return hole ? toLinkCode(hole, MAX_HOLE_LINK_CHARS) : Promise.resolve(null);
}

export async function holeFromLinkCode(code) {
  return cleanBuiltHole(await fromLinkCode(code, MAX_HOLE_LINK_CHARS));
}

// A shared hole, as something the engine can play. Its seed comes from what it is, so the same hole has the
// same seed (and so one result) however it arrived.
export function builtHoleToHole(raw) {
  const hole = cleanBuiltHole(raw) || cleanBuiltHole({});
  return {
    ...laneOf(hole),
    seed: `BUILT-${hashString(JSON.stringify(hole)).toString(36).toUpperCase()}`,
    name: hole.title,
    title: hole.title,
    par: hole.par,
    theme: lookById(hole.themeId),
  };
}

// A hole still on the drawing board (the builder's "Test play").
export function draftToHole(draft) {
  const clean = cleanBuiltHole({ ...draft, title: draft.title || UNTITLED_HOLE });
  return {
    ...laneOf(clean),
    seed: "DRAFT",
    name: draft.title || "Untitled hole",
    title: draft.title || "Untitled hole",
    par: Math.max(1, Math.min(7, Number(draft.par) || 3)),
    theme: lookById(draft.themeId),
  };
}

// A built hole with a hero, as it arrived in a link, once the caddie has played it (`ask`: src/lib/caddie-check.js
// askCaddie). The builder shares a hero only after the caddie has finished the hole with it; a link made by hand that
// the caddie cannot finish plays without its hero, never as a hole a player could be stuck on (adversarial review,
// 2026-11-26). The caddie is the same for everyone, so everyone who opens the link gets the same hole.
export async function heroChecked(built, ask) {
  if (!built || !built.hero) return built;
  const verdict = await ask(laneOf(built));
  if (verdict && verdict.ok) return built;
  const { hero, ...rest } = built;
  return rest;
}

// The hole the engine (and the caddie) plays for a builder's draft, as it will be shared: cleaned, then laid out.
export function builtLane(draft) {
  return laneOf(cleanBuiltHole({ ...draft, title: draft.title || UNTITLED_HOLE }));
}

// Where a built hole is played: the fixed lane with its obstacles, or its course's pads, pipes and water.
function laneOf(hole) {
  let lane;
  if (hole.course) {
    const { offset, ...shaped } = courseHole(hole.course, hole.obstacles);
    lane = shaped;
  } else {
    lane = { ...CUSTOM_LANE, obstacles: hole.obstacles.map((obs) => (obs.turn ? { ...obs, ...facingOf(obs, obs.turn) } : obs)) };
  }
  return hole.hero || hole.ground ? withExtras(lane, builtExtras(hole)) : lane;
}

// A hero's parts and the ground's mechanisms added to the hole the engine plays (src/lib/built-hero.js).
export function withExtras(lane, extras) {
  const out = { ...lane };
  for (const key of ["walls", "blocks", "water", "pipes", "mechanisms", "hazards"]) {
    if (extras[key].length) out[key] = [...(lane[key] || []), ...extras[key]];
  }
  if (extras.obstacles.length) out.obstacles = [...lane.obstacles, ...extras.obstacles];
  if (extras.hero) out.hero = extras.hero;
  return out;
}

export function saveDraft(draft) {
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Without storage the draft simply does not survive leaving the builder.
  }
}

export function loadDraft() {
  try {
    return JSON.parse(window.sessionStorage.getItem(DRAFT_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

// "6 h 12 min" until the next daily hole (midnight UTC).
export function timeUntilNextDaily(now = new Date()) {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const minutes = Math.max(1, Math.round((next - now.getTime()) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

// How a finished hole is announced: the golfing term, and which wry line goes under it. `ace` and `appeal` are the
// card's (src/lib/round.js): an Ace on Appeal is announced as such, never as an ace.
export function resultKind(strokes, par, { ace = strokes === 1, appeal = false } = {}) {
  if (appeal) return "Appeal";
  if (ace) return "Ace";
  const diff = strokes - par;
  if (diff <= -2) return "Eagle";
  if (diff === -1) return "Birdie";
  if (diff === 0) return "Par";
  if (diff === 1) return "Bogey";
  if (diff === 2) return "Double";
  return "Scenic";
}

// A hole from any seed. The work is done by the generator (src/game/generator.js): the seed picks a layout,
// places the obstacles, and a robot plays the result to make sure it can be finished and to set its par.
// This wrapper only supplies the province when none is given.
export function generateHoleFromSeed(seedStr, options = {}) {
  return generateHole(seedStr, { ...options, theme: options.theme || getDeterministicCalendar().activeTheme });
}

// The Weekly Gazette Tour: three holes from the weekly seed, three different layouts, easiest first.
// The week shaped holes arrive in (its seed): the week of SHAPED_FROM, Monday 9 November 2026.
const SHAPED_FROM_WEEK = "WEEKLY-2026-W46";
export function generateWeeklyTourHoles(weeklySeed, theme = getDeterministicCalendar().activeTheme) {
  // Each act is titled from its own hole (owner, 2026-11-14): fixed act names promised a gnome, a windmill and a
  // flamingo the holes mostly did not have. The generator's title is hole data, like every other hole's title.
  const acts = ["I", "II", "III"];
  const used = [];
  // From the week shaped holes arrive, the middle draft is a feature hole: a long shaped par 5.
  const feature = String(weeklySeed) >= SHAPED_FROM_WEEK;
  const drafts = ["A", "B", "C"].map((letter) => {
    const options = feature && letter === "B" ? { theme, layout: "route", band: "feature" } : { theme, avoid: [...used], dense: letter === "C" };
    const hole = generateHole(`${weeklySeed}-TOUR-${letter}`, options);
    used.push(hole.layout);
    return hole;
  });
  const total = (hole) => hole.rating.scores.reduce((sum, score) => sum + score, 0);
  drafts.sort((a, b) => a.par - b.par || total(a) - total(b));
  return drafts.map((hole, idx) => {
    const title = `Act ${acts[idx]}: ${hole.title}`;
    return { ...hole, seed: `${weeklySeed}-HOLE-${idx + 1}`, name: title, title };
  });
}
