// The dealer (docs/design/m7-compendium.md 4.3 to 4.5, milestone 7 step 7): a province's pack, dealt once at approval
// from the append-only lists beside this file, stored as positions, never dealt again. PURE, and main's side: the
// owner's desk deals and shows a pack without the Ministry layer, and the layer builds quests from what is stored.
//
// One seed per part, so the owner can deal one part again without touching the others:
//   CHAPTER|<province>|<theme>|<part>|<round>     part: almanac, arrive, meet, custom, trouble, counted, champion,
//                                                 postcard, province (the flavour, crest and welcome card)
// `rounds` is { <part>: n }: how many times that part has been dealt again. Rounds are never stored.
//
// dealChapter({ province, theme, approved, district, temperaments, before, built, rounds }) ->
//   { pack, problems }   `problems` lists every rule the deal could not keep (empty for a pack ready to approve)
//   province      the province id
//   theme         a kit theme id (src/lib/province-kit.js)
//   approved      "YYYY-MM-DD", the day of approval
//   district      { spots: [{ id, kind }], residents: [{ id, role }] }: spotsFor(...) and rolesFor(...) of its district
//   temperaments  { <resident id>: temperament }
//   before        every pack already in PACKS, in order (the variety rules read them)
//   built         the pastimes built on the day it deals (a resolution needing one not built is never dealt)

import { createSeededRng } from "@/game/rng";
import { THEME_IDS } from "@/lib/province-kit";
import { ALMANAC } from "@/lib/chapters/almanac";
import { BEAT_CARDS, BEATS } from "@/lib/chapters/cards";
import { LEAN, RESOLUTIONS, TROUBLES } from "@/lib/chapters/kinds";
import { CHAMPION_TALES, CRESTS, FLAVOURS, PEREGRINE_TRACES, POSTCARDS, TITLES, WELCOME_CARDS } from "@/lib/chapters/words";
import { dealSix, fishPositions, fishPositionsOk } from "@/lib/fish-gen";

export const PACK_VERSION = 1;
export const PARTS = Object.freeze(["almanac", ...BEATS, "champion", "postcard", "province"]);
// The years a champion's card may date from.
export const CHAMPION_YEARS = Object.freeze([1956, 2012]);
// Who has the trouble, by its kind (compendium 3a): the shy one has lost something, the prickly one has the dispute...
export const TROUBLED_TEMPERAMENT = Object.freeze({ lost: "shy", stuck: "proper", dispute: "prickly", short: "sunny", misunderstanding: "mischief" });
// A resolution that needs a pastime is dealt only once it is built.
export const RESOLUTION_NEEDS = Object.freeze({ deliver: "deliveries" });

export function seedOf(province, theme, part, round = 0) {
  return `CHAPTER|${province}|${theme}|${part}|${Math.max(0, Math.floor(Number(round) || 0))}`;
}

function dice(province, theme, part, rounds) {
  const rng = createSeededRng(seedOf(province, theme, part, rounds?.[part]));
  return {
    rng,
    index: (n) => Math.floor(rng() * n),
    pick: (list) => list[Math.floor(rng() * list.length)],
    weighted(list, weightOf) {
      const total = list.reduce((sum, x) => sum + weightOf(x), 0);
      let roll = rng() * total;
      for (const x of list) {
        roll -= weightOf(x);
        if (roll < 0) return x;
      }
      return list[list.length - 1];
    },
  };
}

const cardsOf = (beat, test = () => true) => BEAT_CARDS.map((card, at) => ({ card, at })).filter(({ card }) => card.beat === beat && test(card));
const lastN = (list, n) => list.slice(Math.max(0, list.length - n));
const sameTheme = (before, theme) => before.filter((p) => p?.theme === theme);

// --- The deal, step by step (4.4) ---
export function dealChapter({ province, theme, approved = "", district = {}, temperaments = {}, before = [], built = [], rounds = {} }) {
  const problems = [];
  const th = THEME_IDS.includes(theme) && ALMANAC[theme] ? theme : "general";
  if (th !== theme) problems.push({ part: "almanac", text: `The theme "${theme}" has no almanac; dealt from general.` });
  const alm = ALMANAC[th];
  const spots = Array.isArray(district.spots) ? district.spots : [];
  const residents = Array.isArray(district.residents) ? district.residents : [];
  const builtSet = new Set(built);
  const prev = before[before.length - 1] || null;

  // 1. The almanac. A custom not used before in this theme (V2), its place a spot the district has.
  const a = dice(province, th, "almanac", rounds);
  const usedCustoms = new Set(sameTheme(before, th).map((p) => p.almanac?.[0]));
  const kinds = new Set(spots.map((s) => s.kind));
  let customs = alm.customs.map((c, i) => i).filter((i) => !usedCustoms.has(i) && kinds.has(alm.customs[i].place));
  if (!customs.length) {
    problems.push({ part: "almanac", text: `Every ${th} custom this district can host has been used; the list needs more (V2).` });
    customs = alm.customs.map((c, i) => i).filter((i) => kinds.has(alm.customs[i].place));
    if (!customs.length) customs = [0];
  }
  const custom = a.pick(customs);
  const almanac = [custom, a.index(alm.oddities.length), a.index(alm.prides.length), a.index(alm.sayings.length), a.index(alm.keepsakes.length)];
  const verb = alm.customs[custom].verb;

  // Places (step 5): the custom at the spot its entry asks for; the trouble at another spot where there is one.
  const customSpot = (spots.find((s) => s.kind === alm.customs[custom].place) || spots[0] || { id: "" }).id;

  // 2 and 3. Trouble and resolution, under the trouble's seed.
  const t = dice(province, th, "trouble", rounds);
  const recent = new Set(lastN(before, 3).map((p) => p.chapter?.trouble));
  let troubles = TROUBLES.map((x, i) => i).filter((i) => !recent.has(i));
  if (!troubles.length) troubles = TROUBLES.map((x, i) => i);
  const leans = new Set(LEAN[verb] || []);
  const trouble = t.weighted(troubles, (i) => (leans.has(TROUBLES[i]) ? 3 : 1));
  const troubleId = TROUBLES[trouble];
  let resolutions = RESOLUTIONS.map((r, i) => i).filter((i) => RESOLUTIONS[i].allows.includes(troubleId) && (!RESOLUTION_NEEDS[RESOLUTIONS[i].id] || builtSet.has(RESOLUTION_NEEDS[RESOLUTIONS[i].id])));
  const notLast = resolutions.filter((i) => i !== prev?.chapter?.resolution);
  if (notLast.length) resolutions = notLast;
  else problems.push({ part: "trouble", text: "The only resolution this trouble allows was the last pack's (V3)." });
  const resolution = t.pick(resolutions);
  const others = spots.filter((s) => s.id !== customSpot);
  const troubleSpot = (others.length ? t.pick(others) : spots[0] || { id: "" }).id;

  // 4. Cast by temperament: the troubled one from the locals, then another local.
  const locals = residents.filter((r) => r.role === "local");
  const want = TROUBLED_TEMPERAMENT[troubleId];
  const troubled = (locals.find((r) => temperaments[r.id] === want) || locals[0] || {}).id || "";
  const other = (locals.find((r) => r.id !== troubled) || residents.find((r) => r.role === "keeper") || {}).id || "";
  const greeter = (residents.find((r) => r.role === "greeter") || {}).id || "";
  const custodian = (residents.find((r) => r.role === "custodian") || {}).id || "";
  for (const [role, id] of Object.entries({ greeter, custodian, troubled, other })) if (!id) problems.push({ part: "trouble", text: `The district has nobody to be the ${role}.` });

  // 6. Beat cards, one per beat, each by its beat's seed. The trouble card is the trouble's own. A beat never deals
  // the card the pack before dealt for it when there is another (V7, the gap review of 2026-11-22: the three provinces
  // open at launch are played back to back, and shared the same meeting and counting scenes word for word). A first
  // deal also avoids the pack two before; a deal again (the owner's rounds) avoids only the one before, so with three
  // cards a beat it still has two to choose from and "Deal again" always can change it.
  const cards = {};
  const notAsBefore = (options, beat) => {
    const back = lastN(before, rounds?.[beat] ? 1 : 2);
    const fresh = options.filter((o) => !back.some((q) => q?.chapter?.cards?.[beat] === o.at));
    return fresh.length ? fresh : options;
  };
  for (const beat of BEATS) {
    const d = dice(province, th, beat, rounds);
    if (beat === "trouble") {
      const options = cardsOf("trouble", (c) => c.trouble === troubleId);
      cards.trouble = options.length ? t.pick(options).at : -1;
      continue;
    }
    if (beat === "custom") {
      // 7. Fold (V4): forced when the last three had none, never when the last had him, else one chance in four.
      const last3 = lastN(before, 3);
      const forced = last3.length === 3 && last3.every((p) => !p.chapter?.fold);
      const barred = Boolean(prev?.chapter?.fold);
      const fold = !barred && (forced || d.rng() < 0.25);
      const options = cardsOf("custom", (c) => Boolean(c.fold) === fold);
      cards.custom = d.pick(notAsBefore(options, "custom")).at;
      continue;
    }
    cards[beat] = d.pick(notAsBefore(cardsOf(beat), beat)).at;
  }
  const fold = Boolean(BEAT_CARDS[cards.custom]?.fold);

  // 8. Peregrine's trace, under the counted seed: a line shown only before Volume One is filed.
  const c = dice(province, th, "counted", rounds);
  c.rng();
  const peregrine = c.index(PEREGRINE_TRACES.length);

  // 9. Title, not the last pack's template (V5).
  const titles = TITLES[troubleId];
  let titleChoices = titles.map((x, i) => i).filter((i) => !(prev?.chapter?.trouble === trouble && prev?.chapter?.title === i));
  if (!titleChoices.length) titleChoices = [0];
  const title = t.pick(titleChoices);

  // 10. Postcard.
  const p = dice(province, th, "postcard", rounds);
  const postcard = p.index(POSTCARDS[th].length);

  // 11. Champion: the custodian or a local, never the greeter or the troubled one, leaning proper and prickly; a year,
  // a tale not the last pack's (V6).
  const ch = dice(province, th, "champion", rounds);
  const eligible = residents.filter((r) => (r.role === "custodian" || r.role === "local") && r.id !== troubled && r.id !== greeter);
  const resident = eligible.length ? ch.weighted(eligible, (r) => (["proper", "prickly"].includes(temperaments[r.id]) ? 3 : 1)).id : custodian;
  const since = CHAMPION_YEARS[0] + ch.index(CHAMPION_YEARS[1] - CHAMPION_YEARS[0] + 1);
  let tales = CHAMPION_TALES.map((x, i) => i).filter((i) => i !== prev?.champion?.tale);
  if (!tales.length) tales = [0];
  const tale = ch.pick(tales);

  // The rest of the province's pack (4.10, 4.11): flavour permit, crest charge, welcome card.
  const pv = dice(province, th, "province", rounds);
  const flavour = pv.index(FLAVOURS[th].length);
  const crest = pv.index(CRESTS[th].length);
  const welcome = pv.index(WELCOME_CARDS.length);

  const pack = {
    province,
    v: PACK_VERSION,
    approved,
    theme: th,
    almanac,
    chapter: {
      trouble,
      resolution,
      title,
      cards,
      cast: { greeter, custodian, troubled, other },
      places: { custom: customSpot, trouble: troubleSpot },
      fold,
      peregrine,
      trace: null,
    },
    postcard,
    champion: { resident, since, tale },
    hero: { custom: false, lines: [], beat: null },
    flavour,
    crest,
    welcome,
    fish: dealFish(province, district, spots),
    photos: null,
    companion: null,
  };
  return { pack, problems };
}

// A generated province's six fish, where its district has water (m5-pastimes 2.10, R10): milestone 5's dealer and lists,
// stored as positions (src/lib/fish-gen.js). A hand-made district's water has its fish written down already
// (src/rpg/pastimes/province-fish.js), so it gets none. The rare one's weather is the province's own, seeded.
export const FISH_WEATHERS = Object.freeze(["fog", "showers", "breezy", "overcast", "fair"]);
function dealFish(province, district, spots) {
  if (!district.generated || !spots.some((s) => s.kind === "water")) return null;
  const weather = FISH_WEATHERS[Math.floor(createSeededRng(`CHAPTER|${province}|fish-weather`)() * FISH_WEATHERS.length)];
  return fishPositions(dealSix(province, { weather: [weather] }));
}

// --- Reading a stored pack ---

const inRange = (n, length) => Number.isInteger(n) && n >= 0 && n < length;
const ID = /^[a-z0-9][a-z0-9-]{0,80}$/;

// A pack as read from code: every position in range of its list, or null in its place; anything not a pack is null.
// `cleanPack(pack)` returns every well-formed entry of PACKS unchanged (check H2).
export function cleanPack(raw) {
  if (!raw || typeof raw !== "object" || !ID.test(String(raw.province || ""))) return null;
  const theme = THEME_IDS.includes(raw.theme) && ALMANAC[raw.theme] ? raw.theme : null;
  if (!theme) return null;
  const alm = ALMANAC[theme];
  const lists = [alm.customs, alm.oddities, alm.prides, alm.sayings, alm.keepsakes];
  const almanac = lists.map((list, i) => (inRange(raw.almanac?.[i], list.length) ? raw.almanac[i] : null));
  const ch = raw.chapter && typeof raw.chapter === "object" ? raw.chapter : {};
  const trouble = inRange(ch.trouble, TROUBLES.length) ? ch.trouble : null;
  const cards = {};
  for (const beat of BEATS) cards[beat] = inRange(ch.cards?.[beat], BEAT_CARDS.length) && BEAT_CARDS[ch.cards[beat]].beat === beat ? ch.cards[beat] : null;
  const str = (v) => (typeof v === "string" ? v : "");
  const champ = raw.champion && typeof raw.champion === "object" ? raw.champion : {};
  const hero = raw.hero && typeof raw.hero === "object" ? raw.hero : {};
  return {
    province: raw.province,
    v: raw.v === PACK_VERSION ? PACK_VERSION : null,
    approved: /^\d{4}-\d{2}-\d{2}$/.test(str(raw.approved)) ? raw.approved : "",
    theme,
    almanac,
    chapter: {
      trouble,
      resolution: inRange(ch.resolution, RESOLUTIONS.length) ? ch.resolution : null,
      title: trouble !== null && inRange(ch.title, TITLES[TROUBLES[trouble]].length) ? ch.title : null,
      cards,
      cast: { greeter: str(ch.cast?.greeter), custodian: str(ch.cast?.custodian), troubled: str(ch.cast?.troubled), other: str(ch.cast?.other) },
      places: { custom: str(ch.places?.custom), trouble: str(ch.places?.trouble) },
      fold: ch.fold === true,
      peregrine: inRange(ch.peregrine, PEREGRINE_TRACES.length) ? ch.peregrine : null,
      trace: ch.trace && typeof ch.trace === "object" ? { volume: str(ch.trace.volume), slot: str(ch.trace.slot) } : null,
    },
    postcard: inRange(raw.postcard, POSTCARDS[theme].length) ? raw.postcard : null,
    champion: {
      resident: str(champ.resident),
      since: Number.isInteger(champ.since) && champ.since >= CHAMPION_YEARS[0] && champ.since <= CHAMPION_YEARS[1] ? champ.since : null,
      tale: inRange(champ.tale, CHAMPION_TALES.length) ? champ.tale : null,
    },
    hero: {
      custom: hero.custom === true,
      lines: Array.isArray(hero.lines) ? hero.lines.filter((x) => typeof x === "string") : [],
      beat: BEATS.includes(hero.beat) ? hero.beat : null,
    },
    flavour: inRange(raw.flavour, FLAVOURS[theme].length) ? raw.flavour : null,
    crest: inRange(raw.crest, CRESTS[theme].length) ? raw.crest : null,
    welcome: inRange(raw.welcome, WELCOME_CARDS.length) ? raw.welcome : null,
    fish: fishPositionsOk(raw.fish) ? raw.fish : null,
    photos: Array.isArray(raw.photos) ? raw.photos.filter(Number.isInteger) : null,
    companion: typeof raw.companion === "string" ? raw.companion : null,
  };
}

// --- The variety rules (4.5), each over a whole list of packs, in order. Returns [{ rule, at, text }]. ---
export function varietyProblems(packs) {
  const out = [];
  packs.forEach((p, i) => {
    const prev = packs[i - 1];
    const before3 = packs.slice(Math.max(0, i - 3), i);
    if (before3.some((q) => q.chapter.trouble === p.chapter.trouble)) out.push({ rule: "V1", at: i, text: `${p.province}: the same trouble as one of the three before it.` });
    if (packs.slice(0, i).some((q) => q.theme === p.theme && q.almanac[0] === p.almanac[0])) out.push({ rule: "V2", at: i, text: `${p.province}: a ${p.theme} custom used before.` });
    if (prev && prev.chapter.resolution === p.chapter.resolution) out.push({ rule: "V3", at: i, text: `${p.province}: resolved the same way as the pack before.` });
    if (prev && prev.chapter.fold && p.chapter.fold) out.push({ rule: "V4", at: i, text: `${p.province}: Fold two packs in a row.` });
    if (i >= 3 && !p.chapter.fold && before3.every((q) => !q.chapter.fold)) out.push({ rule: "V4", at: i, text: `${p.province}: four packs in a row without Fold.` });
    if (prev && prev.chapter.trouble === p.chapter.trouble && prev.chapter.title === p.chapter.title) out.push({ rule: "V5", at: i, text: `${p.province}: the same title template as the pack before.` });
    if (prev && prev.champion.tale === p.champion.tale) out.push({ rule: "V6", at: i, text: `${p.province}: the same champion's tale as the pack before.` });
    for (const beat of ["arrive", "meet", "counted"]) {
      if (prev && prev.chapter.cards?.[beat] != null && prev.chapter.cards[beat] === p.chapter.cards?.[beat]) out.push({ rule: "V7", at: i, text: `${p.province}: the same ${beat} scene as the pack before.` });
    }
  });
  return out;
}
