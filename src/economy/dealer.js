// The shop engine: deals a month's collection the way a province's kit is dealt (src/lib/province-kit.js), from vetted,
// append-only lists, seeded so the same inputs always deal the same collection (docs/economy.md, section 11). Pure.
//
//   dealCollection({ month, theme, round, reserved }) -> { month, theme, round, items, short }
//
// - `reserved`: every name and look already taken (stored months, fixed collections, deals waiting on the desk). An
//   input, never looked up, so a deal never changes because something else was pasted or published meanwhile.
// - The pieces are written out in full when approved (src/economy/collections.js), never re-dealt.
// - `short`: pieces the theme's colours could not make unlike everything taken; the desk says so.

import { createSeededRng } from "@/game/rng";
import { SHOP_WORDS, THEME_WORDS } from "@/economy/words";
import { THEME_PALETTES } from "@/economy/palettes";
import { colourDistance, looksAlike, looksLikeWon } from "@/economy/looks";
import { dealParty } from "@/economy/party";
import { MASCOTS, MOTIFS, TRIM_PARTS, FINISH_METALS } from "@/economy/finish";
import { contrastOf } from "@/lib/decal-art";
import { suitsMonth, ACCESSORY_BASES, FURNISHING_BASES, SEED_BASES, SURFACES, TINTS, colourwaysByTheme, homeKey, homeName, inSeason, isHomeKind, isOdd, surfaceInSeason, surfaceNoun, tintFits } from "@/economy/home-garden";
// The kits' patterns less the two that belong to championships (sails, moon).
const PATTERNS = ["stripe", "dots", "checkered", "swirl", "chevron"];

// What a month holds, by stage (section 11.1). The 16th's refresh comes from the fixed general pieces or returns.
// The first recipe; months from 2027-01 add an Ace Party (RECIPES below).
export const RECIPE = Object.freeze([
  Object.freeze({ kind: "ball_skin", tier: "grand", stage: 1 }),
  Object.freeze({ kind: "ball_skin", tier: "typical", stage: 1 }),
  Object.freeze({ kind: "ball_skin", tier: "typical", stage: 1 }),
  Object.freeze({ kind: "ball_skin", tier: "typical", stage: 1 }),
  Object.freeze({ kind: "trail", tier: "typical", stage: 1 }),
  Object.freeze({ kind: "celebration", tier: "typical", stage: 2 }),
  Object.freeze({ kind: "paint", tier: "typical", stage: 2 }),
  Object.freeze({ kind: "paint", tier: "typical", stage: 2 }),
]);

// Each recipe and the first month it is dealt for (docs/economy.md, section 15.5). APPEND-ONLY: a month is always
// dealt and checked against the recipe of its own month, so a month dealt or approved before a change never changes.
// Decals and trims (stage 3's car Finish, on sale from FINISH_OPENS): one of each a month from December 2026, the first
// month dealt after the Grand Opening (owner, 2026-11-14). Kept in month order: `recipeFor` takes the last row it reaches.
const FINISH_ROWS = Object.freeze([Object.freeze({ kind: "decal", tier: "typical", stage: 3 }), Object.freeze({ kind: "trim", tier: "typical", stage: 3 })]);
const HOME_ROWS = Object.freeze(
  [
    { kind: "furnishing", tier: "typical", stage: 3, layer: "ministry" },
    { kind: "accessory", tier: "typical", stage: 3, layer: "ministry" },
    { kind: "seed", tier: "typical", stage: 3, layer: "ministry" },
    { kind: "seed", tier: "typical", stage: 3, layer: "ministry" },
  ].map((row) => Object.freeze(row))
);
export const RECIPES = Object.freeze([
  Object.freeze({ from: "0000-01", recipe: RECIPE }),
  Object.freeze({ from: "2026-12", recipe: Object.freeze([...RECIPE, ...FINISH_ROWS]) }),
  Object.freeze({ from: "2027-01", recipe: Object.freeze([...RECIPE, Object.freeze({ kind: "ace_party", tier: "typical", stage: 2 }), ...FINISH_ROWS]) }),
]);

export function recipeFor(month) {
  let found = RECIPES[0].recipe;
  for (const row of RECIPES) if (String(month) >= row.from) found = row.recipe;
  return found;
}

// The Home & Garden counter's New this month (owner, 2026-11-22, decision 3): a furnishing, an accessory and two seed
// varieties from February 2027 on the desk, kept apart from golf's month (HOME_MONTHS in src/economy/collections.js), because golf's
// months to April 2028 were approved without them (main, #306) and an approved month never changes. The desk deals a
// month's two counters together: golf's recipe, then this one, its slots numbered on from golf's (`deskRecipeFor`), each
// Home & Garden piece's id "shop-home-<month>-<n>" (`slotId`). Dealt for everyone; shown only at the counter.
export const HOME_FROM = "2027-02";
// December 2026 and January 2027 were approved for golf before the counter had slots on the desk; their counter's sets
// were dealt on their own afterwards (owner, 2026-11-23), by `dealHomeMonth`, so the counter has a New this month from
// its first month.
export const HOME_EARLY_FROM = "2026-12";
// Fresh off the van (owner, 2026-11-25; review E5): three new balls each month from the 16th, dealt with the month's own
// theme and kept in their own list (VAN_MONTHS in src/economy/collections.js), because the months to April 2028 were
// approved without them and an approved month never changes. Before this the 16th brought the same three pieces every
// month (FIXED.refresh, now among the House Favourites). Each piece's id is "shop-van-<month>-<n>", from a seed of its
// own, with everything taken (the month's own pieces included) reserved, as the counter's were (`dealHomeMonth`).
export const VAN_FROM = "2026-12";
export const VAN_ROWS = Object.freeze([0, 1, 2].map(() => Object.freeze({ kind: "ball_skin", tier: "typical", stage: 1 })));
export const homeRecipeFor = (month) => (String(month) >= HOME_FROM ? HOME_ROWS : []);
export const deskRecipeFor = (month) => [...recipeFor(month), ...homeRecipeFor(month)];
export function slotId(month, slot) {
  const golf = recipeFor(month).length;
  return slot > golf ? `shop-home-${month}-${slot - golf}` : `shop-${month}-${slot}`;
}
// A dealt piece's slot on the desk (1 to deskRecipeFor's length), or NaN.
export function slotOf(month, id) {
  const home = /^shop-home-(\d{4}-\d{2})-(\d+)$/.exec(String(id));
  if (home) return home[1] === month ? recipeFor(month).length + Number(home[2]) : NaN;
  const golf = /^shop-(\d{4}-\d{2})-(\d+)$/.exec(String(id));
  return golf && golf[1] === month ? Number(golf[2]) : NaN;
}

const SHAPES = ["circle", "square", "star"];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function addMonths(month, n) {
  const [y, m] = month.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

// Every colour in a theme, paired every way: far more looks than its four vetted pairs, all from its own colours.
function looksFor(theme) {
  const pairs = THEME_PALETTES[theme] || THEME_PALETTES.general;
  const colours = [...new Set(pairs.flat())];
  const out = pairs.map(([color, emissive]) => ({ color, emissive }));
  for (const color of colours) for (const emissive of colours) if (color !== emissive && !out.some((p) => p.color === color && p.emissive === emissive)) out.push({ color, emissive });
  return out;
}

// When a piece returns: within six months, spread so no month gets more than two (section 11.5).
export function returnsFor(month, slot) {
  return [addMonths(month, 2 + (slot % 5))];
}

// One slot of a month: a name and a look not yet taken, from the theme's words and colours, drawn with `pick`. Null when
// none is left. `taken` = { names: Set, looks: [], won: [] }.
function dealSlot({ month, slot, row, words, pick, taken, again = 0 }) {
  if (row.kind === "decal" || row.kind === "trim") return dealFinish({ month, slot, row, words, pick, taken });
  if (isHomeKind(row.kind)) return dealHome({ month, slot, row, words, pick, taken });
  const kindWords = SHOP_WORDS[row.kind];
  const themeWords = THEME_WORDS[words];
  const palette = looksFor(words);
  let name = null;
  for (let tries = 0; tries < 60 && !name; tries++) {
    const base = `${themeWords[pick(themeWords.length)]} ${kindWords[pick(kindWords.length)]}`;
    const candidate = row.tier === "grand" ? `The Grand ${base}` : base;
    if (!taken.names.has(candidate)) name = candidate;
  }
  const start = pick(palette.length);
  let look = null;
  for (let k = 0; k < palette.length && !look; k++) {
    const candidate = palette[(start + k) % palette.length];
    const piece = row.kind === "paint" || row.kind === "trail" ? { color: candidate.color, emissive: candidate.color } : candidate;
    const clash = taken.looks.some((p) => (p.kind === undefined || p.kind === row.kind ? looksAlike(piece, p) : false));
    if (!clash && !taken.won.some((w) => looksLikeWon(piece, w))) look = piece;
  }
  if (!name || !look) return null;
  const piece = { id: `shop-${month}-${slot}`, kind: row.kind, tier: row.tier, name, color: look.color, stage: row.stage, returns: returnsFor(month, slot) };
  if (row.kind === "ball_skin" || row.kind === "celebration" || row.kind === "ace_party") piece.emissive = look.emissive;
  if (row.kind === "ball_skin") piece.pattern = row.tier === "grand" ? "metallic" : PATTERNS[pick(PATTERNS.length)];
  if (row.kind === "trail") piece.particleShape = SHAPES[pick(SHAPES.length)];
  if (row.kind === "celebration" || row.kind === "ace_party") piece.party = partyFor(month, words, slot, row.kind, again);
  return piece;
}

// A decal or a trim (owner, 2026-11-14; the mockups "Ministry Permits: second round", row 14): a motif in two of the
// theme's colours, or a part in a finish or the theme's colours, named from the theme's words as balls and trails are
// ("Snowglobe Flames", "Igloo Brass Strip", "Foam Finger No. 42"). A combination and a name are each dealt once
// (`finishKey`). Two colours of a pair are never too alike to tell apart (FINISH_PAIR_CONTRAST). Null when nothing new is
// left, which a theme's words and colours make all but impossible.
export const FINISH_PAIR_CONTRAST = 1.6;

export function finishKey(piece) {
  if (!piece) return "";
  if (piece.design) return `design:${piece.design}`;
  if (piece.kind === "decal") return `decal:${piece.motif}:${(piece.colors || []).join("+")}:${piece.number || ""}`;
  return `trim:${piece.part}:${piece.finish || ""}:${(piece.colors || []).join("+")}:${piece.mascot || ""}`;
}

// The theme's colours as ordered pairs that can be told apart, its vetted pairs first.
export function finishPairs(words) {
  return looksFor(words)
    .map(({ color, emissive }) => [color, emissive])
    .filter(([a, b]) => a !== b && contrastOf(a, b) >= FINISH_PAIR_CONTRAST);
}

function dealFinish({ month, slot, row, words, pick, taken }) {
  const themeWords = THEME_WORDS[words];
  const pairs = finishPairs(words);
  const used = new Set(taken.looks.map((piece) => piece.finish || (piece.kind === "decal" || piece.kind === "trim" ? finishKey(piece) : "")).filter(Boolean));
  for (let tries = 0; tries < 80; tries++) {
    const word = themeWords[pick(themeWords.length)];
    let piece;
    if (row.kind === "decal") {
      const motif = MOTIFS[pick(MOTIFS.length)];
      const colors = pairs[pick(pairs.length)];
      if (!colors) return null;
      const number = motif.numbered ? 1 + pick(99) : undefined;
      const name = motif.numbered ? `${word} ${motif.noun} ${number}` : `${word} ${motif.noun}`;
      piece = { motif: motif.id, colors: [...colors], ...(number ? { number } : {}), name, color: colors[0] };
    } else {
      const part = TRIM_PARTS[pick(TRIM_PARTS.length)];
      const colors = part.colors === 2 ? pairs[pick(pairs.length)] : part.colors === 1 ? [pairs[pick(pairs.length)]?.[0]] : [];
      if (part.colors && !colors?.every(Boolean)) return null;
      const finish = part.finishes ? part.finishes[pick(part.finishes.length)] : undefined;
      const mascot = part.id === "mascot" ? MASCOTS[pick(MASCOTS.length)] : null;
      const noun = mascot ? mascot.noun : finish ? `${FINISH_METALS[finish].word} ${part.noun}` : part.noun;
      piece = { part: part.id, ...(finish ? { finish } : {}), ...(part.colors ? { colors: [...colors] } : {}), ...(mascot ? { mascot: mascot.id } : {}), name: `${word} ${noun}`, color: finish ? FINISH_METALS[finish].color : colors[0] };
    }
    const full = { id: `shop-${month}-${slot}`, kind: row.kind, tier: row.tier, ...piece, stage: row.stage, returns: returnsFor(month, slot) };
    if (taken.names.has(full.name) || used.has(finishKey(full))) continue;
    return full;
  }
  return null;
}

// The theme's own colours, every one of its vetted pairs' (the dealer's looks are made from these).
export function themeColours(words) {
  return [...new Set((THEME_PALETTES[words] || THEME_PALETTES.general).flat())];
}

// A Home & Garden piece (owner, 2026-11-22; docs/design/home-garden-counter.md, phase 1), dealt like golf's pieces: a
// base from the vetted lists (src/economy/home-garden.js), the colourway of it nearest the theme's colours (an
// accessory: two of the theme's colours that can be told apart; a furnishing with a part to tint, one theme colour on
// it, `TINTS`), and a name from the theme's words. Each combination is dealt once (`homeKey`), across every month; a
// month's two seeds are two plants while plants are left; a festive piece only in its season. Null when nothing new is
// left.
// The month's one finished piece (owner, 2026-11-23): which of its furnishing and seed slots takes a surface, and which
// (frosted only in Frost), from a draw of the month's own, so dealing a piece again keeps it. Null before the counter.
export function surfaceFor(month) {
  const slots = deskRecipeFor(month)
    .map((row, i) => ({ row, slot: i + 1 }))
    .filter(({ row }) => row.kind === "furnishing" || row.kind === "seed");
  if (!slots.length) return null;
  const rng = createSeededRng(`SHOP|${month}|surface`);
  const surfaces = Object.keys(SURFACES).filter((id) => surfaceInSeason(id, month));
  const slot = slots[Math.floor(rng() * slots.length)].slot;
  return { slot, surface: surfaces[Math.floor(rng() * surfaces.length)] };
}

function dealHome({ month, slot, row, words, pick, taken }) {
  const themeWords = THEME_WORDS[words];
  const finished = surfaceFor(month);
  const surface = finished?.slot === slot ? finished.surface : null;
  const withSurface = (look) => (surface ? { ...look, surface } : look);
  const used = new Set(taken.looks.map((p) => p.home || homeKey(p)).filter(Boolean));
  const sameMonth = new Set(taken.looks.filter((p) => p.kind === row.kind && String(p.id || "").startsWith(`shop-home-${month}-`)).map((p) => p.base));
  const nameFor = (noun) => {
    for (let tries = 0; tries < 40; tries++) {
      const name = homeName(themeWords[pick(themeWords.length)], noun);
      if (name && !taken.names.has(name)) return name;
    }
    return null;
  };
  const piece = (base, look, name) => ({ id: slotId(month, slot), kind: row.kind, tier: row.tier, name, base: base.id, ...withSurface(look), stage: row.stage, returns: returnsFor(month, slot) });
  if (row.kind === "accessory") {
    const pairs = finishPairs(words);
    for (let tries = 0; tries < 80 && pairs.length; tries++) {
      const base = ACCESSORY_BASES[pick(ACCESSORY_BASES.length)];
      const colors = [...pairs[pick(pairs.length)]];
      if (used.has(homeKey({ kind: "accessory", base: base.id, colors }))) continue;
      const name = nameFor(base.noun);
      if (name) return piece(base, { colors, color: colors[0] }, name);
    }
    return null;
  }
  const bases = row.kind === "furnishing" ? FURNISHING_BASES : SEED_BASES;
  const colours = themeColours(words);
  for (let tries = 0; tries < 80; tries++) {
    const base = bases[pick(bases.length)];
    if (sameMonth.has(base.id) && tries < 40) continue;
    // A festive piece only in its own season (an Odd Seed only while its festival is in town), and one Odd Seed a month.
    if (!inSeason(base.id, month)) continue;
    // A month's furnishing suits its season (FURNISHING_FIT): no trampoline in Frost (owner, 2026-11-23).
    if (row.kind === "furnishing" && !suitsMonth(base.id, month)) continue;
    if (row.kind === "seed" && isOdd(base.id) && [...sameMonth].some(isOdd)) continue;
    // A furnishing with a part to tint takes one of the theme's colours on it (owner, 2026-11-23), the rest in its
    // Ministry copy's colourway; one that fits nowhere falls back to the colourway nearest the theme.
    const tint = row.kind === "furnishing" ? TINTS[base.id] : null;
    const tints = tint ? colours.filter((c) => tintFits(base.id, c, colourDistance) && !used.has(homeKey(withSurface({ kind: row.kind, base: base.id, colorway: tint.rest, tint: tint.zone, color: c })))) : [];
    const noun = surfaceNoun(surface, base.noun);
    if (tints.length) {
      const name = nameFor(noun);
      if (name) return piece(base, { colorway: tint.rest, tint: tint.zone, color: tints[pick(tints.length)] }, name);
      continue;
    }
    const look = colourwaysByTheme(base, colours, colourDistance).find((l) => !used.has(homeKey(withSurface({ kind: row.kind, base: base.id, colorway: l.colorway }))));
    if (!look) continue;
    const name = nameFor(noun);
    if (name) return piece(base, { colorway: look.colorway, color: look.color }, name);
  }
  return null;
}

const roundOf = (round) => Math.max(0, Math.floor(round) || 0);

// A party's blocks (src/economy/party.js), from a seed of their own, so adding them never moved any other draw. `again`
// is the piece's own deal-again count, or a month's round.
export function partyFor(month, words, slot, kind, again = 0) {
  const rng = createSeededRng(`SHOP|${month}|${words}|party|${slot}|${roundOf(again)}`);
  return dealParty(kind, (n) => Math.floor(rng() * n));
}

export function dealCollection({ month, theme = "general", round = 0, reserved = { names: [], looks: [], won: [] } }) {
  if (!MONTH.test(String(month))) throw new Error(`Not a month: ${month}`);
  const words = THEME_WORDS[theme] ? theme : "general";
  const rng = createSeededRng(`SHOP|${month}|${words}|${roundOf(round)}`);
  const pick = (n) => Math.floor(rng() * n);
  const items = [];
  const short = [];
  const taken = { names: new Set(reserved.names || []), looks: [...(reserved.looks || [])], won: reserved.won || [] };
  deskRecipeFor(month).forEach((row, i) => {
    const slot = i + 1;
    // Names and looks dealt earlier this month are taken too.
    const piece = dealSlot({ month, slot, row, words, pick, again: roundOf(round) * 100, taken: { names: new Set([...taken.names, ...items.map((p) => p.name)]), looks: [...taken.looks, ...items], won: taken.won } });
    if (piece) items.push(piece);
    else short.push(slot);
  });
  return { month, theme: words, round: roundOf(round), items, short };
}

// The Home & Garden counter's pieces alone for a month whose golf pieces are already in the code (February 2027 to April
// 2028 were approved before the counter's slots were added: main, #306): its slots after golf's, from a seed of their
// own, with everything taken (golf's month included) in `reserved`.
export function dealHomeMonth({ month, theme = "general", round = 0, reserved = { names: [], looks: [], won: [] } }) {
  if (!MONTH.test(String(month))) throw new Error(`Not a month: ${month}`);
  const words = THEME_WORDS[theme] ? theme : "general";
  const rng = createSeededRng(`SHOP-HOME|${month}|${words}|${roundOf(round)}`);
  const pick = (n) => Math.floor(rng() * n);
  const golf = recipeFor(month).length;
  const items = [];
  const short = [];
  const taken = { names: new Set(reserved.names || []), looks: [...(reserved.looks || [])], won: reserved.won || [] };
  (String(month) >= HOME_EARLY_FROM ? HOME_ROWS : []).forEach((row, i) => {
    const slot = golf + i + 1;
    const piece = dealSlot({ month, slot, row, words, pick, again: roundOf(round) * 100, taken: { names: new Set([...taken.names, ...items.map((p) => p.name)]), looks: [...taken.looks, ...items], won: taken.won } });
    if (piece) items.push(piece);
    else short.push(slot);
  });
  return { month, theme: words, round: roundOf(round), items, short };
}

// A month's Fresh off the van: VAN_ROWS from their own seed, numbered 1 to 3 ("shop-van-<month>-<n>"), each back within
// six months as every piece is (`returnsFor`, from slots of its own so they spread past the month's).
export function dealVanMonth({ month, theme = "general", round = 0, reserved = { names: [], looks: [], won: [] } }) {
  if (!MONTH.test(String(month))) throw new Error(`Not a month: ${month}`);
  const words = THEME_WORDS[theme] ? theme : "general";
  const rng = createSeededRng(`SHOP-VAN|${month}|${words}|${roundOf(round)}`);
  const pick = (n) => Math.floor(rng() * n);
  const items = [];
  const short = [];
  const taken = { names: new Set(reserved.names || []), looks: [...(reserved.looks || [])], won: reserved.won || [] };
  (String(month) >= VAN_FROM ? VAN_ROWS : []).forEach((row, i) => {
    const piece = dealSlot({ month, slot: i + 1, row, words, pick, again: roundOf(round) * 100, taken: { names: new Set([...taken.names, ...items.map((p) => p.name)]), looks: [...taken.looks, ...items], won: taken.won } });
    if (piece) items.push({ ...piece, id: `shop-van-${month}-${i + 1}`, returns: [addMonths(month, 3 + i)] });
    else short.push(i + 1);
  });
  return { month, theme: words, round: roundOf(round), items, short };
}

// One piece of a dealt month dealt again (the desk's "Deal again" on one piece): its own seed, so the month's other
// pieces never change. `items` is the month as it stands; the piece in `slot` is replaced, or null if nothing is left.
export function dealPieceAgain({ month, theme = "general", slot, again = 1, items, reserved = { names: [], looks: [], won: [] } }) {
  const row = deskRecipeFor(month)[slot - 1];
  if (!row || !MONTH.test(String(month))) return null;
  const words = THEME_WORDS[theme] ? theme : "general";
  const rng = createSeededRng(`SHOP|${month}|${words}|piece|${slot}|${roundOf(again)}`);
  const pick = (n) => Math.floor(rng() * n);
  const others = items.filter((p) => p.id !== slotId(month, slot));
  const before = items.find((p) => p.id === slotId(month, slot));
  // The piece it replaces is taken too, so dealing again always gives something new.
  const names = new Set([...(reserved.names || []), ...others.map((p) => p.name), ...(before ? [before.name] : [])]);
  const looks = [...(reserved.looks || []), ...others, ...(before ? [before] : [])];
  return dealSlot({ month, slot, row, words, pick, again: roundOf(again), taken: { names, looks, won: reserved.won || [] } });
}
