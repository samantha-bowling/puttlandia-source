// The shop on the owner's desk (docs/economy.md, section 11.7; docs/economy-build.md, phase 7), as data. Pure: the
// desk's panel (src/components/game/desk/Shop.jsx) and its device store (src/lib/desk-shop-store.js) use it, and the
// Outbox (src/lib/desk.js) turns approved months into SHOP lines.
//
// - Each month that needs a collection shows about six weeks ahead, dealt with everything already taken reserved, and
//   kept as first dealt ("frozen") on the owner's device, so nothing pasted or published meanwhile changes it.
// - Approve, Deal again (the month or one piece), Change theme, Hold. Every word comes from a vetted list.
// - Approving writes one entry for MONTHS in src/economy/collections.js to the Outbox; nothing else. A month never
//   approved gets its season's fallback (src/economy/shop.js).
// - Nothing stored on the device is trusted when the Outbox line is written: each piece is checked against the recipe,
//   the lists and the shapes the shop reads (`entryProblems`).

import { FINISH_METALS, finishLook, mascotById, motifById, trimPartById } from "@/economy/finish";
import { ALL_COSMETICS } from "@/lib/cosmetics";
import { EXTRA_PALETTES } from "@/lib/province-kit";
import { SHOP_OPENS } from "@/economy/config";
import { FIXED, HOME_FIXED, HOME_MONTHS, HOME_SEASONS, MONTHS, VAN_MONTHS } from "@/economy/collections";
import { BALL_PRIZES } from "@/economy/prizes";
import { addMonths, dealCollection, dealPieceAgain, deskRecipeFor, finishKey, finishPairs, homeRecipeFor, partyFor, recipeFor, returnsFor, slotId, slotOf, themeColours } from "@/economy/dealer";
import { suitsMonth, ACCESSORY_BASES, TINTS, colourwaysByTheme, homeBase, homeKey, homeName, inSeason, isHomeKind, isOdd, surfaceInSeason, surfaceNoun, tintFits } from "@/economy/home-garden";
import { partyProblem } from "@/economy/party";
import { SHOP_WORDS, THEME_WORDS } from "@/economy/words";
import { priceFor } from "@/economy/counter";
import { colourDistance, looksAlike, looksLikeWon } from "@/economy/looks";

// How far ahead a month shows on the desk, in days before its 1st.
export const SHOW_AHEAD_DAYS = 45;

// The last month the desk deals for ahead of time, whatever SHOW_AHEAD_DAYS says (owner, 2026-11-22): every month
// through it can be dealt and approved in one sitting while the Builder plan lasts (until 2026-12-05), so the shop has
// fresh collections without a paid month. Months after it show SHOW_AHEAD_DAYS ahead, as before.
export const DEAL_THROUGH = "2028-04";

// Themes the desk suggests, in turn by month: the general ones, not a province's or a season's (those have their own
// collections), so a suggested month never reads like its fallback.
export const SUGGESTED_THEMES = Object.freeze(["seaside", "woodland", "sweets", "farm", "desert", "night", "city", "sky", "sport", "volcano", "garden", "space", "castle"]);

// Themes the owner may choose from: every theme with shop words, less the fixed collections' own.
export const DESK_THEMES = Object.freeze(Object.keys(THEME_WORDS).filter((theme) => !["opening", "harvest", "frost-season", "blossom", "summer"].includes(theme)));

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const HEX = /^#[0-9A-F]{6}$/;
const PATTERNS = ["stripe", "dots", "checkered", "swirl", "chevron", "metallic"];
const SHAPES = ["circle", "square", "star"];

const monthIndex = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

export function suggestedTheme(month) {
  return SUGGESTED_THEMES[monthIndex(month) % SUGGESTED_THEMES.length];
}

// Everything won or earned, and every future province's championship colours: no shop piece may look like them.
export const WON_LOOKS = Object.freeze([...ALL_COSMETICS.filter((c) => c.color), ...EXTRA_PALETTES.map((p) => ({ color: p.accentColor, emissive: p.wallColor }))]);

// Every name and look already taken: the fixed collections (golf's and the Home & Garden counter's), the months in the code, and the other months waiting on the
// desk (`waiting`: { [month]: { items } }, less `except`).
export function reservedFor({ months = MONTHS, homeMonths = HOME_MONTHS, waiting = {}, except = null } = {}) {
  // The Home & Garden counter's standing stock too, so a month never deals a season's piece or its name again.
  const homePieces = [...Object.values(HOME_FIXED.seasons).flat(), ...HOME_FIXED.rack, ...(HOME_FIXED.packets || []), ...HOME_SEASONS.flatMap((row) => row.items)];
  // A Surprise's own plants grow only from it: no month deals them (src/economy/home-seasons.js).
  const surpriseOnly = [...Object.values(HOME_FIXED.surprises || {}), ...HOME_SEASONS.map((row) => row.surprise)].flatMap((sp) => sp?.only || []).map((pair) => ({ kind: "seed", home: `seed:${pair.plant}:${pair.colorway}`, surprise: true }));
  // The lost balls' prizes too (src/economy/prizes.js): the shop never sells their names or looks.
  const pieces = [...Object.values(FIXED).flat(), ...BALL_PRIZES, ...homePieces, ...months.flatMap((row) => row.items), ...homeMonths.flatMap((row) => row.items), ...VAN_MONTHS.flatMap((row) => row.items), ...Object.entries(waiting).filter(([month]) => month !== except).flatMap(([, entry]) => entry.items || [])];
  return {
    names: pieces.map((p) => p.name),
    // Every piece with a colour: a trail or a paint has no glow, so its colour stands for both.
    // A decal or a trim carries its combination (`finishKey`), and a Home & Garden piece its own (`homeKey`), so each
    // is dealt once (src/economy/dealer.js).
    looks: [
      ...surpriseOnly,
      ...pieces
        .filter((p) => typeof p.color === "string")
        .map((p) => ({ color: p.color, emissive: p.emissive ?? p.color, kind: p.kind, ...(p.kind === "decal" || p.kind === "trim" ? { finish: finishKey(p) } : {}), ...(isHomeKind(p.kind) ? { home: homeKey(p) } : {}) })),
    ],
    won: WON_LOOKS,
  };
}

// The months the desk deals for on `today`: from the month after the opening month, each whose 1st is no more than
// SHOW_AHEAD_DAYS away, or that is no later than `through` (the desk passes DEAL_THROUGH), that the code does not hold
// yet. The opening month is the Grand Opening's.
export function monthsToDeal(today, { months = MONTHS, opens = SHOP_OPENS, through = null } = {}) {
  if (typeof opens !== "string") return [];
  const out = [];
  const first = addMonths(opens.slice(0, 7), 1);
  let month = addMonths(today.slice(0, 7), 1) > first ? addMonths(today.slice(0, 7), 1) : first;
  const most = through ? 60 : 3;
  for (let i = 0; i < most; i++, month = addMonths(month, 1)) {
    const days = (Date.parse(`${month}-01T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000;
    if (days > SHOW_AHEAD_DAYS && !(through && month <= through)) break;
    if (!months.some((row) => row.month === month)) out.push(month);
  }
  return out;
}

// A fresh deal for a month: { month, theme, round, again: {}, items, short, status: "waiting" }.
export function freshDeal(month, { theme = suggestedTheme(month), round = 0, reserved }) {
  const deal = dealCollection({ month, theme, round, reserved });
  return { month, theme: deal.theme, round: deal.round, again: {}, items: deal.items, short: deal.short, status: "waiting" };
}

// A month dealt and kept on the desk before parties had blocks (2026-11-10): its Cheers and Ace Parties gain the blocks
// the dealer gives them now, from their own seed, so nothing else in the month moves.
export function withPartyBlocks(entry) {
  if (!entry?.items?.some((p) => (p.kind === "celebration" || p.kind === "ace_party") && !p.party)) return entry;
  return {
    ...entry,
    items: entry.items.map((p) => {
      if ((p.kind !== "celebration" && p.kind !== "ace_party") || p.party) return p;
      const slot = Number(String(p.id).split("-").pop());
      // The theme as the dealer reads it (an unknown one deals as "general").
      const words = THEME_WORDS[entry.theme] ? entry.theme : "general";
      return { ...p, party: partyFor(entry.month, words, slot, p.kind, entry.again?.[slot] || entry.round * 100) };
    }),
  };
}

// The same month dealt again with one piece replaced; unchanged if nothing is left to deal for it.
export function withPieceAgain(entry, slot, reserved) {
  const again = { ...entry.again, [slot]: (entry.again?.[slot] || 0) + 1 };
  const piece = dealPieceAgain({ month: entry.month, theme: entry.theme, slot, again: again[slot], items: entry.items, reserved });
  if (!piece) return entry;
  // Replaced where it stands, or (for a slot that had nothing) put in its place in the recipe's order.
  const items = [...entry.items.filter((p) => p.id !== piece.id), piece].sort((a, b) => slotOf(entry.month, a.id) - slotOf(entry.month, b.id));
  return { ...entry, again, items, short: (entry.short || []).filter((n) => n !== slot) };
}

// A month dealt and kept on the desk before its recipe had a slot it has now (the Home & Garden counter's, from
// 2027-02, added 2026-11-22): each slot with no piece is dealt from its own seed, so nothing already dealt moves. A month
// already approved goes back to waiting, so the owner sees the new pieces before anything reaches the Outbox.
export function withNewSlots(entry, reserved) {
  if (!entry?.month || !Array.isArray(entry.items)) return entry;
  const missing = deskRecipeFor(entry.month)
    .map((_, i) => i + 1)
    .filter((slot) => !entry.items.some((p) => p?.id === slotId(entry.month, slot)) && !(entry.short || []).includes(slot));
  if (!missing.length) return entry;
  let next = entry;
  for (const slot of missing) {
    const dealt = withPieceAgain(next, slot, reserved);
    next = dealt === next ? { ...next, short: [...new Set([...(next.short || []), slot])].sort((a, b) => a - b) } : dealt;
  }
  return entry.status === "approved" ? { ...next, status: "waiting" } : next;
}

// Names this theme and kind may make, for the check below.
function nameAllowed(name, theme, kind, tier) {
  const base = tier === "grand" ? name.replace(/^The Grand /, "") : name;
  if (tier === "grand" && base === name) return false;
  return (THEME_WORDS[theme] || []).some((word) => base.startsWith(`${word} `) && SHOP_WORDS[kind].includes(base.slice(word.length + 1)));
}

// Why a stored month cannot go to the Outbox, as a list (empty when it can). Everything is checked: the device's store
// could hold anything.
export function entryProblems(entry, { months = MONTHS, homeMonths = HOME_MONTHS, reserved = reservedFor({ months, homeMonths }) } = {}) {
  const problems = [];
  if (!entry || !MONTH.test(String(entry.month))) return ["month"];
  if (!DESK_THEMES.includes(entry.theme)) problems.push("theme");
  if (months.some((row) => row.month === entry.month) || (homeRecipeFor(entry.month).length && homeMonths.some((row) => row.month === entry.month))) problems.push("already in the code");
  const items = Array.isArray(entry.items) ? entry.items : [];
  const names = new Set(reserved.names);
  const hex = (value) => typeof value === "string" && HEX.test(value);
  const checked = [];
  const recipe = deskRecipeFor(entry.month);
  recipe.forEach((row, i) => {
    const slot = i + 1;
    const p = items.find((item) => item?.id === slotId(entry.month, slot));
    if (!p) return problems.push(`piece ${slot} missing`);
    const party = row.kind === "celebration" || row.kind === "ace_party";
    if (row.kind === "decal" || row.kind === "trim") {
      const problem = finishProblem(p, row, entry.theme, names);
      if (problem) return problems.push(`piece ${slot}`);
      const key = finishKey(p);
      if (reserved.looks.some((other) => other.finish === key) || checked.some((other) => other.finish === key)) problems.push(`piece ${slot} look`);
      checked.push({ finish: key, kind: row.kind });
      return undefined;
    }
    if (isHomeKind(row.kind)) {
      if (homeProblem(p, row, entry.month, slot, entry.theme, names)) return problems.push(`piece ${slot}`);
      // At most one Odd Seed a month, and at most one finished piece (owner, 2026-11-23).
      if (row.kind === "seed" && isOdd(p.base) && checked.some((other) => other.odd)) problems.push(`piece ${slot} odd`);
      if (p.surface && checked.some((other) => other.surface)) problems.push(`piece ${slot} surface`);
      const key = homeKey(p);
      if (reserved.looks.some((other) => other.home === key) || checked.some((other) => other.home === key)) problems.push(`piece ${slot} look`);
      checked.push({ home: key, kind: row.kind, odd: row.kind === "seed" && isOdd(p.base), surface: Boolean(p.surface) });
      return undefined;
    }
    const glows = row.kind === "ball_skin" || party;
    // Exactly the fields its kind has, each of the right shape: nothing else is ever written to the Outbox.
    const fields = ["id", "kind", "tier", "name", "color", "stage", "returns", ...(glows ? ["emissive"] : []), ...(row.kind === "ball_skin" ? ["pattern"] : []), ...(row.kind === "trail" ? ["particleShape"] : []), ...(party ? ["party"] : [])];
    const look = { color: p.color, emissive: glows ? p.emissive : p.color, kind: row.kind };
    const ok =
      Object.keys(p).every((key) => fields.includes(key)) &&
      p.kind === row.kind &&
      p.tier === row.tier &&
      p.stage === row.stage &&
      typeof p.name === "string" &&
      nameAllowed(p.name, entry.theme, row.kind, row.tier) &&
      !names.has(p.name) &&
      hex(p.color) &&
      (!glows || hex(p.emissive)) &&
      (row.kind !== "ball_skin" || (row.tier === "grand" ? p.pattern === "metallic" : PATTERNS.includes(p.pattern) && p.pattern !== "metallic")) &&
      (row.kind !== "trail" || SHAPES.includes(p.particleShape)) &&
      // A dealt party: known blocks inside its tier, and never an extra on a Cheer.
      (!party || (!partyProblem(p.party, row.kind) && (row.kind !== "celebration" || p.party.extra === undefined))) &&
      JSON.stringify(p.returns) === JSON.stringify(returnsFor(entry.month, slot)) &&
      Number.isFinite(priceFor(p));
    if (!ok) return problems.push(`piece ${slot}`);
    // Its look: unlike everything taken of its kind, every other piece this month of its kind, and anything won.
    const clash = [...reserved.looks, ...checked].some((other) => (other.kind === undefined || other.kind === row.kind) && looksAlike(look, other));
    if (clash || reserved.won.some((won) => looksLikeWon(look, won))) problems.push(`piece ${slot} look`);
    checked.push(look);
  });
  if (items.length !== recipe.length) problems.push("pieces");
  if (new Set(items.map((p) => p?.name)).size !== items.length) problems.push("repeated name");
  return problems;
}

// Why a dealt decal or trim cannot go, or null: exactly its kind's fields, a known motif or part, colours from the
// month's own pairs that can be told apart, its name from the theme's words and the motif's or part's noun, and a name
// nobody has. (Its combination's being new is checked by the caller.)
function finishProblem(p, row, theme, names) {
  if (p.kind !== row.kind || p.tier !== row.tier || p.stage !== row.stage) return "row";
  const fields = row.kind === "decal" ? ["id", "kind", "tier", "name", "motif", "colors", "number", "color", "stage", "returns"] : ["id", "kind", "tier", "name", "part", "finish", "colors", "mascot", "color", "stage", "returns"];
  if (!Object.keys(p).every((key) => fields.includes(key))) return "fields";
  if (p.design || !finishLook(p)) return "look";
  const pairs = finishPairs(theme);
  const known = new Set(pairs.flat());
  const colors = p.colors || [];
  if (!colors.every((c) => known.has(c))) return "colours";
  if (colors.length === 2 && !pairs.some(([a, b]) => a === colors[0] && b === colors[1])) return "pair";
  const words = THEME_WORDS[theme] || [];
  let noun;
  if (row.kind === "decal") {
    const motif = motifById(p.motif);
    if (Boolean(motif.numbered) !== (p.number !== undefined)) return "number";
    if (motif.numbered && !(Number.isInteger(p.number) && p.number >= 1 && p.number <= 99)) return "number";
    noun = motif.numbered ? `${motif.noun} ${p.number}` : motif.noun;
    if (p.color !== colors[0]) return "colour";
  } else {
    const part = trimPartById(p.part);
    // A mascot only on the mascot part, and a finish only on a part that takes one: a field the part does not use would
    // ride into the Outbox unchecked (review of 2026-11-25, E7).
    if (part.id !== "mascot" && p.mascot !== undefined) return "fields";
    if (p.finish !== undefined && !part.finishes) return "fields";
    noun = part.id === "mascot" ? mascotById(p.mascot).noun : p.finish ? `${FINISH_METALS[p.finish].word} ${part.noun}` : part.noun;
    if (p.color !== (p.finish ? FINISH_METALS[p.finish].color : colors[0])) return "colour";
  }
  if (!words.some((word) => p.name === `${word} ${noun}`)) return "name";
  if (names.has(p.name)) return "taken";
  if (JSON.stringify(p.returns) !== JSON.stringify(returnsFor(p.id.split("-").slice(1, 3).join("-"), Number(p.id.split("-").pop())))) return "returns";
  if (!Number.isFinite(priceFor(p))) return "price";
  return null;
}

// Why a dealt Home & Garden piece cannot go, or null: exactly its kind's fields, a vetted base (a festive one only in its
// season), a colourway of that base other than its own (and the colour that stands for it in this theme), or a recolour
// (its part, one of the theme's colours that stands apart, the rest as the Ministry's copy), or for an accessory two of
// the theme's colours that can be told apart, a name from the theme's words and the base's noun, and a name nobody has. (Its combination's
// being new is checked by the caller.)
function homeProblem(p, row, month, slot, theme, names) {
  if (p.kind !== row.kind || p.tier !== row.tier || p.stage !== row.stage) return "row";
  const accessory = row.kind === "accessory";
  const tinted = row.kind === "furnishing" && Object.hasOwn(p, "tint");
  // A finished piece (owner, 2026-11-23): the month's one, in a surface on sale that month, named for it.
  const finished = !accessory && Object.hasOwn(p, "surface");
  const fields = ["id", "kind", "tier", "name", "base", accessory ? "colors" : "colorway", ...(tinted ? ["tint"] : []), ...(finished ? ["surface"] : []), "color", "stage", "returns"];
  if (Object.keys(p).length !== fields.length || !fields.every((key) => Object.hasOwn(p, key))) return "fields";
  const base = typeof p.base === "string" ? homeBase(row.kind, p.base) : null;
  if (!base) return "base";
  if (!inSeason(base.id, month) || (row.kind === "furnishing" && !suitsMonth(base.id, month))) return "season";
  if (accessory) {
    const colors = Array.isArray(p.colors) ? p.colors : [];
    if (colors.length !== 2 || !finishPairs(theme).some(([a, b]) => a === colors[0] && b === colors[1])) return "pair";
    if (p.color !== colors[0]) return "colour";
    if (!ACCESSORY_BASES.includes(base)) return "base";
  } else if (tinted) {
    // A recolour: the piece's own part, one of the theme's colours that stands apart, the rest as its Ministry copy.
    const tint = TINTS[base.id];
    if (!tint || p.tint !== tint.zone || p.colorway !== tint.rest) return "tint";
    if (!themeColours(THEME_WORDS[theme] ? theme : "general").includes(p.color) || !tintFits(base.id, p.color, colourDistance)) return "colour";
  } else {
    if (typeof p.colorway !== "string" || !Object.hasOwn(base.colorways, p.colorway)) return "colourway";
    const look = colourwaysByTheme(base, themeColours(THEME_WORDS[theme] ? theme : "general"), colourDistance).find((l) => l.colorway === p.colorway);
    if (!look || p.color !== look.color) return "colour";
  }
  if (finished && !surfaceInSeason(p.surface, month)) return "surface";
  const noun = finished ? surfaceNoun(p.surface, base.noun) : base.noun;
  if (typeof p.name !== "string" || !(THEME_WORDS[theme] || []).some((word) => homeName(word, noun) === p.name)) return "name";
  if (names.has(p.name)) return "taken";
  if (JSON.stringify(p.returns) !== JSON.stringify(returnsFor(month, slot))) return "returns";
  if (!Number.isFinite(priceFor(p))) return "price";
  return null;
}

// A piece written out as the line collections.js holds, every field in a fixed order and every value quoted by
// JSON.stringify, so nothing stored can become code.
function pieceLine(p) {
  const fields = ["id", "kind", "tier", "name", "design", "motif", "part", "finish", "base", "colorway", "tint", "surface", "colors", "number", "mascot", "color", "emissive", "pattern", "particleShape", "party", "stage", "returns"].filter((key) => p[key] !== undefined);
  // A party is written with its fields in a fixed order, so the line is the same whatever order the device kept them in.
  const value = (key) => (key === "party" ? { shapes: p.party.shapes, motion: p.party.motion, ...(p.party.extra ? { extra: p.party.extra } : {}) } : p[key]);
  return `      { ${fields.map((key) => `${key}: ${JSON.stringify(value(key))}`).join(", ")} },`;
}

// The Outbox lines for an approved month (heading SHOP), or null when it cannot go.
export function shopOutboxLines(entry, options) {
  if (entryProblems(entry, options).length) return null;
  const golf = recipeFor(entry.month).length;
  const items = deskRecipeFor(entry.month).map((_, i) => entry.items.find((p) => p.id === slotId(entry.month, i + 1))).filter(Boolean);
  const head = `{ month: ${JSON.stringify(entry.month)}, theme: ${JSON.stringify(entry.theme)}, round: ${Number(entry.round) || 0}, ready: "<today, YYYY-MM-DD>", items: [`;
  const lines = [
    `- Shop collection for ${entry.month}: add this entry at the end of MONTHS in src/economy/collections.js, with \`ready\` set to today's date (UTC) as you add it. That list is append only: if an entry for ${entry.month} is already there, leave it exactly as it is (for this line, that comes before replacing a change already in the code).`,
    `  ${head}`,
    ...items.slice(0, golf).map(pieceLine),
    "  ] },",
  ];
  // The Home & Garden counter's pieces go in their own list (src/economy/dealer.js, HOME_FROM), on the same day.
  if (homeRecipeFor(entry.month).length)
    lines.push(
      `- The Home & Garden counter's ${entry.month}: add this entry at the end of HOME_MONTHS in the same file, with the same \`ready\` date. Append only, as MONTHS: if an entry for ${entry.month} is already there, leave it as it is.`,
      `  ${head}`,
      ...items.slice(golf).map(pieceLine),
      "  ] },",
    );
  return lines;
}

// The desk's SHOP decisions for the Outbox: every approved month that checks out, landed once the code holds it.
// A month whose 1st has come (by `today`) and is not in the code missed its slot: its season's fallback went up, and it
// never goes to the Outbox.
// `reservedOf(month)`, when given, is what else is taken for that month (the desk adds the Home & Garden seasons waiting
// on it, src/lib/desk-home-seasons.js); by default, everything in the code and the other months in `store`.
export function shopDecisions(store, { months = MONTHS, today = null, reservedOf = null } = {}) {
  const out = [];
  for (const entry of Object.values(store || {})) {
    if (entry?.status !== "approved") continue;
    if (today && entry.month <= today.slice(0, 7) && !months.some((row) => row.month === entry.month)) continue;
    const landed = months.some((row) => row.month === entry.month);
    const reserved = reservedOf ? reservedOf(entry.month) : reservedFor({ months, waiting: store, except: entry.month });
    const lines = landed ? [] : shopOutboxLines(entry, { months, reserved });
    if (!landed && !lines) continue;
    out.push({ id: `shop:${entry.month}`, heading: "SHOP", label: entry.month, month: entry.month, landed, lines });
  }
  return out.sort((a, b) => (a.month < b.month ? -1 : 1));
}
