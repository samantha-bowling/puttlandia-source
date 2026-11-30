// The car show (docs/design/m5-pastimes.md 7; the canvas "Ministry Permits: the town's pastimes", row "The car show, on
// milestone 3's rosette"). PURE: no React, no three.js, no storage.
//
// On the last weekend of each month Puttington Green is a car show. Three townsfolk judge, each by their temperament's
// fixed taste (7.4), and every exhibitor gets a rosette: the player is the competitor, the judging is someone else's
// (reconciliation C12). A presentation is judged afresh each time; the month's best rosette counts and is kept in
// `save.ministry.show` (shipped with the record: `{ <month>: { best, at } }`). Pay is four day claims filed under the
// show's Saturday, one per rosette up to the best, so a better rosette pays only the difference and two devices pay once.
//
// An agreed rival enters too (owner, 2026-11-18): a placed car beside yours with its own rosette, judged by the same three
// from their own seeded finish, never compared on screen. A presentation on a show day is that day's match with each of
// them (`rival.played`, kind "show"), as the duel or the race is on other days.
import { createSeededRng } from "@/game/rng";
import { dayIndex, showWeekend } from "@/lib/clock";
import { pickPeople } from "@/lib/places";
import { townPeople } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";
import { designById, motifById } from "@/economy/finish";
import { SHOW_PAY } from "@/economy/sources";

// Rosettes, by the month's best: 0 Highly Commended, 1 Second Prize, 2 First Prize, 3 Best in Show.
export const ROSETTES = Object.freeze(["hc", "second", "first", "best"]);
// The claims, one per rosette, filed under the show's Saturday (src/economy/sources.js).
export const SHOW_CLAIMS = Object.freeze(["show_0", "show_1", "show_2", "show_3"]);
// First Prize or better, once a month: the month's prize decal (if it has one) and two Spare Parts.
export const PRIZE_FROM = 2;
export const PRIZE_PARTS = 2;
// Exhibitors' numbers on the entry card: 11 to 48, the same all weekend for a player, never 13.
const NUMBERS = Array.from({ length: 38 }, (_, i) => i + 11).filter((n) => n !== 13);

// --- When ---

// The show's weekend in a month ("YYYY-MM"): the last Saturday whose Sunday is in the month too (src/lib/clock.js).
export { showWeekend };

// The show that `day` is in, or null.
export function showOn(day) {
  const show = showWeekend(String(day).slice(0, 7));
  return show && (day === show.sat || day === show.sun) ? show : null;
}

// The show this month's notice is about, from the Monday before (the Gazette, the judges' lines in town).
export function noticeOn(day) {
  const show = showWeekend(String(day).slice(0, 7));
  if (!show) return null;
  const from = dayIndex(show.sat) - 5;
  const at = dayIndex(day);
  return at >= from && at <= dayIndex(show.sun) ? show : null;
}

// Where each of the row's five places stands ([side, back, turn in degrees]), a fan round the judging table (owner,
// 2026-11-23: two cars on each side of the bandstand path and one across it, evenly fanned, none touching): 0 your car,
// across the path facing the table; then the two inner places, then the two outer. Rivals entering take the inner
// places first, the townsfolk's cars the rest. Checked as 4.7 by 2.0 m footprints: every pair at least 0.9 m apart.
export const ROW_SLOTS = Object.freeze([
  [0, 4.0, 0],
  [3.3, 5.6, -10],
  [-3.3, 5.6, 10],
  [7.0, 6.4, -24],
  [-7.0, 6.4, 24],
]);

// The Green's playground, cleared away for the weekend so the row and its bunting have the room (owner, 2026-11-23):
// the swings and the slide stand where the row parks, the roundabout, the seesaw and the picnic tables under the
// bunting and its lamps. The bandstand stays.
export const GREEN_CLEARS = Object.freeze(["park-swings", "park-slide", "park-roundabout", "park-seesaw", "park-picnic-1", "park-picnic-2"]);

// The rosette a townsfolk car in the row wears that month (`i`, its place in the row): seeded, the same for everyone,
// Highly Commended to First Prize, Best in Show left for the exhibitors.
export function rowRosette(month, i) {
  const rng = createSeededRng(`rpg|show|${month}|row-rosette|${i}`);
  return [0, 1, 1, 2][Math.floor(rng() * 4) % 4];
}

// The next show from `day` (this month's, if it has not finished).
export function nextShow(day) {
  const here = showWeekend(String(day).slice(0, 7));
  if (here && day <= here.sun) return here;
  const [y, m] = String(day).slice(0, 7).split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return showWeekend(next);
}

// --- Who ---

// Puttington's keepers and walkers: the people who can judge (the households and residents do not).
const townFolk = () => townPeople().filter((p) => p.kind === "keeper" || p.kind === "walker").map((p) => ({ key: p.key, kind: p.kind }));

// The month's three judges: townsfolk of three different temperaments where the town allows, the same for everyone.
// A rival dealt as a judge judges that month rather than entering.
export function judgesOf(month) {
  return pickPeople(`rpg|show|${month}`, { from: townFolk(), distinct: true, count: 3 }).map((person) => ({ person, temperament: temperamentOf(person) }));
}

// The player's entry number for the month.
export function entryNumber(month, device = "") {
  const rng = createSeededRng(`rpg|show|${month}|number|${device}`);
  return NUMBERS[Math.floor(rng() * NUMBERS.length) % NUMBERS.length];
}

// --- What a finish is, for the judges ---

// A colour's tone ("loud", "bright", "quiet") and family ("ink", "white", "chrome", "warm", "yellow", "garden",
// "canton", "pink"), read from the colour itself, so every paint, generated decal and trim has one without a list.
export function colourOf(hex) {
  const m = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/i.exec(String(hex || ""));
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  let family;
  if (l < 0.22) family = "ink";
  else if (l > 0.93 || (l > 0.88 && s < 0.5)) family = "white";
  else if (s < 0.16) family = "chrome";
  else if (h < 40 || h >= 345) family = "warm";
  else if (h < 70) family = "yellow";
  else if (h < 170) family = "garden";
  else if (h < 255) family = "canton";
  else family = "pink";
  // Quiet: greyish, dark or very pale. Loud: strong and deep (a postbox, a pumpkin). Bright: clear and light (a
  // raincoat yellow, a new-mown green), and soft mids. Checked against every paint in the shop (tests/show.test.js).
  const tone = s < 0.3 || l < 0.3 || l > 0.86 ? "quiet" : s >= 0.6 && l <= 0.56 ? "loud" : "bright";
  return { tone, family };
}

// The thirteen hand-made designs' tones and families (7.10's table), and the show prizes'.
const DESIGN_TASTE = Object.freeze({
  pinstripe: { tone: "quiet", family: "ink" },
  seven: { tone: "loud", family: "white" },
  "racing-stripe": { tone: "loud", family: "white" },
  flames: { tone: "loud", family: "warm" },
  daisies: { tone: "quiet", family: "garden" },
  chequers: { tone: "loud", family: "ink" },
  "windmill-sails": { tone: "quiet", family: "canton" },
  flamingo: { tone: "loud", family: "pink" },
  whitewalls: { tone: "quiet", family: "white" },
  "chrome-strip": { tone: "bright", family: "chrome" },
  "bonnet-duck": { tone: "loud", family: "yellow" },
  "mud-flaps": { tone: "quiet", family: "ink" },
  spotlamps: { tone: "bright", family: "chrome" },
  bandstand: { tone: "bright", family: "yellow" },
  "duck-pond": { tone: "quiet", family: "canton" },
});
// Generated motifs: the shouty ones are loud whatever their colours; the rest take their colours' tone.
const LOUD_MOTIFS = new Set(["flames", "bolt", "stars", "chequers", "roundel", "crown"]);
const QUIET_MOTIFS = new Set(["pinstripe", "polka-dots", "scallops"]);
const METAL_FAMILY = Object.freeze({ chrome: "chrome", brass: "yellow", copper: "warm" });

// A shop piece (paint, decal or trim) as the judges see it: { tone, family }, or null for none.
export function tasteOf(piece) {
  if (!piece) return null;
  if (piece.design) return DESIGN_TASTE[piece.design] || colourOf(designById(piece.design)?.color || piece.color) || null;
  if (piece.kind === "decal" && piece.motif) {
    const own = colourOf(piece.colors?.[0] || piece.color) || { tone: "bright", family: "chrome" };
    const motif = motifById(piece.motif)?.id || piece.motif;
    return { tone: LOUD_MOTIFS.has(motif) ? "loud" : QUIET_MOTIFS.has(motif) ? "quiet" : own.tone, family: own.family };
  }
  if (piece.kind === "trim" && piece.part) {
    const family = METAL_FAMILY[piece.finish] || colourOf(piece.colors?.[0] || piece.color)?.family || "chrome";
    const tone = piece.part === "mascot" ? "loud" : piece.finish ? "bright" : piece.part === "flaps" || piece.part === "rings" ? "quiet" : colourOf(piece.colors?.[0])?.tone || "bright";
    return { tone, family };
  }
  return colourOf(piece.color);
}

// The entry as judged: { car, paint, decal, trim (each { tone, family } or null), waxed, companion, open: { paint,
// finish } } (whether the paint counter and decals and trims are open today: the judges never ask for what nobody can buy).
// Each car's factory colourway as a colour family, checked by eye on the Polyfork models (2026-11-18, review T-03), for
// the special award when a car wears no paint: null for a two-tone, which never wins on its factory colours.
export const FACTORY_FAMILY = Object.freeze({ hatchback: "white", "kei-van": "white", camper: null, convertible: "pink", wedge: null, rover: "white", "school-bus": "yellow", "golf-cart": "white" });
export function entryOf({ car, paint = null, decal = null, trim = null, waxed = false, companion = false, open = {} }) {
  const id = String(car || "");
  const family = Object.hasOwn(FACTORY_FAMILY, id) ? FACTORY_FAMILY[id] : null;
  return { car: id, paint: tasteOf(paint), decal: tasteOf(decal), trim: tasteOf(trim), waxed: Boolean(waxed), companion: Boolean(companion), open: { paint: Boolean(open.paint), finish: Boolean(open.finish) }, factory: family ? { family } : null };
}

// --- The judging ---

// One judge's mark, 0 to 2 (Commended, Very Good, Excellent), by their temperament's taste (7.4) and nothing else.
export function markOf(temperament, entry) {
  const e = entry || {};
  const tone = (piece, want) => Boolean(piece && piece.tone === want);
  let mark;
  if (!e.open?.paint) {
    // Before the paint counter: the judges look at the wax and the companion, and nothing else.
    mark = (e.waxed ? 1 : 0) + (e.companion ? 1 : 0);
  } else if (!e.open?.finish) {
    // Before decals and trims are on sale: 7.4's "before" column.
    if (temperament === "proper") mark = (e.waxed ? 1 : 0) + (!e.paint || tone(e.paint, "quiet") ? 1 : 0);
    else if (temperament === "mischief") mark = (tone(e.paint, "loud") ? 1 : 0) + (e.paint ? 1 : 0);
    else if (temperament === "sunny") mark = (e.companion ? 1 : 0) + (tone(e.paint, "bright") ? 1 : 0);
    else if (temperament === "shy") mark = (tone(e.paint, "quiet") ? 1 : 0) + (e.waxed ? 1 : 0);
    else if (temperament === "prickly") mark = !e.paint && e.waxed ? 2 : 0;
    else mark = e.waxed ? 1 : 0;
  } else if (temperament === "proper") mark = (e.waxed ? 1 : 0) + (e.trim ? 1 : 0);
  else if (temperament === "mischief") mark = (tone(e.paint, "loud") ? 1 : 0) + (tone(e.decal, "loud") ? 1 : 0);
  else if (temperament === "sunny") mark = (e.companion ? 1 : 0) + (tone(e.paint, "bright") ? 1 : 0);
  else if (temperament === "shy") mark = (tone(e.paint, "quiet") ? 1 : 0) + (!e.decal || tone(e.decal, "quiet") ? 1 : 0);
  else if (temperament === "prickly") {
    const families = [e.paint, e.decal, e.trim].map((p) => p?.family);
    mark = e.waxed && families.every((f) => f && f === families[0]) ? 2 : 0;
  } else mark = e.waxed ? 1 : 0;
  // The convertible's finish counts double (its trait, src/rpg/car/stats.js), to at most 2.
  if (e.car === "convertible") mark *= 2;
  return Math.max(0, Math.min(2, mark));
}

// The rosette for a sum of marks (0 to 6): 0-1 Highly Commended, 2-3 Second, 4-5 First, 6 Best in Show.
export function rosetteFor(sum) {
  const n = Math.max(0, Math.min(6, Math.round(Number(sum) || 0)));
  return n >= 6 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0;
}

// A presentation: { marks: [{ person, temperament, mark }], sum, rosette }.
export function judge(judges, entry) {
  const marks = (judges || []).map((j) => ({ person: j.person, temperament: j.temperament, mark: markOf(j.temperament, entry) }));
  const sum = marks.reduce((n, m) => n + m.mark, 0);
  return { marks, sum, rosette: rosetteFor(sum) };
}

// --- The pay and the record ---

// The day claims to write for a rosette: one per rosette up to it, each paying the step up, under the show's Saturday
// ([[source, day, coins]], for withDayClaims). The ones already claimed are skipped by the save.
export function claimsFor(show, rosette) {
  const out = [];
  for (let r = 0; r <= Math.max(0, Math.min(3, rosette)); r += 1) out.push([SHOW_CLAIMS[r], show.sat, SHOW_PAY[r] - (r ? SHOW_PAY[r - 1] : 0)]);
  return out;
}

// The month's best on the record, or null.
export function bestOf(state, month) {
  const entry = state?.show?.[month];
  return entry && Number.isInteger(entry.best) ? entry : null;
}

// The record with a presentation's rosette joined in: the better rosette, and the day it was first won.
export function withShown(state, { show, day, rosette }) {
  const had = bestOf(state, show.month);
  if (had && had.best >= rosette) return state;
  return { ...state, show: { ...(state?.show || {}), [show.month]: { best: rosette, at: day } } };
}

// --- The rivals ---

// The rival's own entry, the same for everyone that month: a car and paint from milestone 3's, waxed or not, the
// companion or not, judged by the same three as the player (src/lib/garage.js's cars; never the bus or the rover, too
// big for the row). { car, colour,
// result: judge(...) }.
const RIVAL_CARS = Object.freeze(["hatchback", "kei-van", "camper", "convertible", "wedge"]);
const RIVAL_COLOURS = Object.freeze(["#CC2A5C", "#2A3F8F", "#12B886", "#FFC533", "#F2622E", "#1F1B4D", "#E5DCFF", "#F7F5EF"]);
// `open`: what is on sale that day, the same as the player's entry is judged by (review S-01): before the paint counter
// they come in factory colours, and before decals and trims without either; after, perhaps a hand-made decal and trim.
const RIVAL_DECALS = Object.freeze(["pinstripe", "seven", "racing-stripe", "flames", "daisies", "chequers"]);
const RIVAL_TRIMS = Object.freeze(["whitewalls", "chrome-strip", "bonnet-duck", "mud-flaps", "spotlamps"]);
export function rivalEntry(person, show, judges, open = {}) {
  const rng = createSeededRng(`rpg|show|${show.month}|rival|${person}`);
  const pick = (list) => list[Math.floor(rng() * list.length) % list.length];
  const car = pick(RIVAL_CARS);
  const colour = pick(RIVAL_COLOURS);
  const waxed = rng() < 0.6;
  const companion = rng() < 0.3;
  const decal = rng() < 0.6 ? { kind: "decal", design: pick(RIVAL_DECALS) } : null;
  const trim = rng() < 0.6 ? { kind: "trim", design: pick(RIVAL_TRIMS) } : null;
  const paint = open.paint ? { color: colour } : null;
  const entry = entryOf({ car, paint, decal: open.finish ? decal : null, trim: open.finish ? trim : null, waxed, companion, open });
  return { person, car, colour: paint ? colour : null, decal: open.finish ? decal : null, trim: open.finish ? trim : null, result: judge(judges, entry) };
}

// The match with a rival from a presentation: "won", "halved" or "lost" by rosette. Kept in the Ledger only; the show
// never puts the two cards side by side.
export function rivalResult(mine, theirs) {
  return mine === theirs ? "halved" : mine > theirs ? "won" : "lost";
}

// --- What the screens say ---

// A judge's remark key for their mark and how they stand with the player (warm, neutral, cool): the same mark either
// way; only the words change (rpg-design 13.1). The sunny judge's 0 is warm whatever.
export function remarkKey(temperament, mark, band) {
  const t = ["proper", "mischief", "sunny", "shy", "prickly"].includes(temperament) ? temperament : "proper";
  const b = t === "sunny" && mark === 0 ? "warm" : ["warm", "neutral", "cool"].includes(band) ? band : "neutral";
  return `showSays_${t}_${Math.max(0, Math.min(2, mark))}_${b}`;
}

// What each temperament looks for, for the programme: a string key by what is open.
export function tasteKey(temperament, open = {}) {
  const t = ["proper", "mischief", "sunny", "shy", "prickly"].includes(temperament) ? temperament : "proper";
  const when = !open.paint ? "early" : !open.finish ? "paint" : "all";
  return when === "early" ? "showTaste_early" : `showTaste_${t}_${when}`;
}

// --- The judges' sheets, the special award and the plaques (the canvas row "The car show, as a real show", owner
// 2026-11-18: the walk-round, a dash plaque each month, a monthly special award, Enter again) ---

// What a judge's sheet says: the lines they looked for, what they found, and a tick or a cross, read from the same
// entry as `markOf` (the mark itself always comes from `markOf`). `names`: { paint, decal, trim, companion } as words,
// or null for none. Each line: { look (a string key), found: { key, name? } (a string key, and a name to put in it),
// ok }.
const toneWord = (piece) => (piece ? `showTone_${piece.tone}` : null);
export function sheetOf(temperament, entry, names = {}) {
  const lines = sheetLines(temperament, entry, names);
  // The convertible's finish counts double: said on the sheet, so a tick and a cross under Excellent read true (T-02).
  if (entry?.car === "convertible" && lines.some((l) => l.ok) && markOf(temperament, entry) === 2) lines.push({ look: "showLook_convertible", found: { key: "showFound_twice" }, ok: true });
  return lines;
}
function sheetLines(temperament, entry, names) {
  const e = entry || {};
  const col = !e.open?.paint ? "early" : !e.open?.finish ? "paint" : "all";
  const waxed = { look: "showLook_waxed", found: { key: e.waxed ? "showFound_waxed" : "showFound_dull" }, ok: e.waxed };
  const seat = { look: "showLook_companion", found: e.companion ? { key: "showFound_name", name: names.companion || "" } : { key: "showFound_emptySeat" }, ok: e.companion };
  const paint = (want, look) => ({
    look,
    found: e.paint ? { key: "showFound_toned", name: names.paint || "", tone: toneWord(e.paint) } : { key: "showFound_factory" },
    ok: Boolean(e.paint && e.paint.tone === want),
  });
  const decal = (look, ok) => ({ look, found: e.decal ? { key: "showFound_toned", name: names.decal || "", tone: toneWord(e.decal) } : { key: "showFound_none" }, ok });
  if (col === "early") return [waxed, seat];
  if (temperament === "proper") {
    if (col === "paint") return [waxed, { look: "showLook_factoryOrQuiet", found: e.paint ? { key: "showFound_toned", name: names.paint || "", tone: toneWord(e.paint) } : { key: "showFound_factory" }, ok: !e.paint || e.paint.tone === "quiet" }];
    return [waxed, { look: "showLook_trim", found: e.trim ? { key: "showFound_name", name: names.trim || "" } : { key: "showFound_none" }, ok: Boolean(e.trim) }];
  }
  if (temperament === "mischief") {
    if (col === "paint") return [paint("loud", "showLook_loudPaint"), { look: "showLook_anyPaint", found: e.paint ? { key: "showFound_name", name: names.paint || "" } : { key: "showFound_factory" }, ok: Boolean(e.paint) }];
    return [paint("loud", "showLook_loudPaint"), decal("showLook_loudDecal", Boolean(e.decal && e.decal.tone === "loud"))];
  }
  if (temperament === "sunny") return [seat, paint("bright", "showLook_brightPaint")];
  if (temperament === "shy") {
    if (col === "paint") return [paint("quiet", "showLook_quietPaint"), waxed];
    return [paint("quiet", "showLook_quietPaint"), decal("showLook_quietDecal", !e.decal || e.decal.tone === "quiet")];
  }
  if (temperament === "prickly") {
    if (col === "paint") return [{ look: "showLook_factory", found: e.paint ? { key: "showFound_name", name: names.paint || "" } : { key: "showFound_factory" }, ok: !e.paint }, waxed];
    const families = [e.paint, e.decal, e.trim].map((p) => p?.family || null);
    const one = families.every((f) => f && f === families[0]);
    // Factory colours have a colour of their own the judge does not count: they read as such, not as "none".
    const words = families.map((f, i) => (f ? `showFamily_${f}` : i === 0 ? "showFound_factory" : "showFamily_none"));
    return [{ look: "showLook_oneColour", found: { families: words }, ok: one }, waxed];
  }
  return [waxed];
}

// What would turn a judge's mark next time, as a string key: their taste in the column on sale.
export function tipKey(temperament, open = {}) {
  const t = ["proper", "mischief", "sunny", "shy", "prickly"].includes(temperament) ? temperament : "proper";
  const col = !open.paint ? "early" : !open.finish ? "paint" : "all";
  return col === "early" ? "showTip_early" : `showTip_${t}_${col}`;
}

// The month's special award, beside the class's rosettes (owner, 2026-11-18): "Best Blue Motorcar" and the like, a
// colour family dealt from the month, the same for everyone. A ribbon, never pay. A car wins it when its paint (or,
// with none, its factory colour) is of that family and it was waxed.
export const SPECIAL_FAMILIES = Object.freeze(["warm", "yellow", "garden", "canton", "pink", "white", "ink", "chrome"]);
export function specialOf(month) {
  const rng = createSeededRng(`rpg|show|${month}|special`);
  return SPECIAL_FAMILIES[Math.floor(rng() * SPECIAL_FAMILIES.length) % SPECIAL_FAMILIES.length];
}
// Only once the paint counter is open: the programme announces it from then (review T-10).
export function specialWon(month, entry) {
  const family = (entry?.paint || entry?.factory)?.family;
  return Boolean(entry?.open?.paint && entry?.waxed && family && family === specialOf(month));
}

// The dash plaques: one for every month the player entered, from the shipped `show` record (no field of its own):
// [{ month, best }], newest first.
export function plaquesOf(state) {
  return Object.entries(state?.show || {})
    .filter(([month, entry]) => /^\d{4}-\d{2}$/.test(month) && Number.isInteger(entry?.best))
    .sort(([a], [b]) => (a > b ? -1 : 1))
    .map(([month, entry]) => ({ month, best: entry.best }));
}

// The judges' one ask of the owner during the walk-round, dealt per presentation: it changes nothing; it is the done
// thing. A string key and the paper sound it makes.
export const OWNER_ASKS = Object.freeze([
  { key: "showAsk_bonnet", sound: "creak" },
  { key: "showAsk_boot", sound: "creak" },
  { key: "showAsk_lights", sound: "ting" },
  { key: "showAsk_door", sound: "creak" },
]);
export function askOf(month, n) {
  const rng = createSeededRng(`rpg|show|${month}|ask|${n}`);
  const judge = Math.floor(rng() * 3) % 3;
  return { judge, ...OWNER_ASKS[Math.floor(rng() * OWNER_ASKS.length) % OWNER_ASKS.length] };
}
