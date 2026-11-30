// The owner's desk: a province's chapter, in its own entry on Places (docs/design/m7-compendium.md 4.7, milestone 7
// step 9; milestone 6's section 4.2 puts it there, since a province is approved as one whole entry). PURE, main's
// side: it reads the shared dealer (src/lib/chapters/) and the voice rules, never the Ministry layer.
//
// The work in progress is a DeskMark of kind "chapter" (key: the terrain's asset id, or a built-in province's id;
// status "draft" or "done", done being Passed for press; data { rounds: { <part>: n }, hero: { custom, lines: { <role>:
// text } } }). Admin only, as every DeskMark; the game never reads it. A chapter reaches players only as code, through
// the ready-made message: the pack line for PACKS and the hero lines for strings.js.

import { districtFor, previewDistrict } from "@/game/district-layout";
import { districtTheme } from "@/game/district-generate";
import { BUILT_IN_FRONTIER, allProvinces, frontierRanks, provinceArrival } from "@/lib/world";
import { lineProblems } from "@/dialogue/voice";
import { t, tf } from "@/lib/i18n";
import { ALMANAC } from "@/lib/chapters/almanac";
import { BEAT_CARDS, BEATS } from "@/lib/chapters/cards";
import { dealInputs } from "@/lib/chapters/district";
import { PARTS, cleanPack, dealChapter, varietyProblems } from "@/lib/chapters/deal";
import { RESOLUTIONS, TROUBLES } from "@/lib/chapters/kinds";
import { PACKS } from "@/lib/chapters/packs";
import { CHAMPION_TALES, POSTCARDS, TITLES } from "@/lib/chapters/words";
import { dealKit } from "@/lib/province-kit";

// The pastimes built on main today that a resolution may need (RESOLUTION_NEEDS in deal.js). APPEND as they land.
export const BUILT_PASTIMES = Object.freeze(["deliveries"]);
// The hero slots: the custom in a line, and one line for each person in the chapter (their first line in it).
export const HERO_ROLES = Object.freeze(["greeter", "custodian", "troubled", "other"]);
export const HERO_MAX = 130;
// How far ahead a draft must be hero-touched before the desk turns pink.
export const DRAFT_WARN_DAYS = 42;
// The built-in frontier provinces whose terrain draws on a real place (docs/design/m7-compendium.md 4.8): the Far Shore
// (Easter Island) and Blossom Prefecture (medieval Japan). Their galley says "read with care": customs from the theme's
// ordinary almanac only, no rites, nothing sacred, no borrowed ceremony.
export const READ_WITH_CARE = Object.freeze(["far-shore", "blossom-prefecture"]);
export const readWithCare = (province) => READ_WITH_CARE.includes(province);

const MAX_ROUND = 99;
const oneLine = (value, max) => [...String(value || "").replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("");

// A chapter mark's data, cleaned: rounds in range for known parts, hero lines one line each and within length.
export function readChapterMark(mark) {
  const data = mark?.data && typeof mark.data === "object" ? mark.data : {};
  const rounds = {};
  for (const part of PARTS) {
    const n = Math.floor(Number(data.rounds?.[part]));
    if (Number.isFinite(n) && n > 0) rounds[part] = Math.min(MAX_ROUND, n);
  }
  const lines = {};
  for (const role of HERO_ROLES) {
    const text = oneLine(data.hero?.lines?.[role], HERO_MAX);
    if (text) lines[role] = text;
  }
  return { rounds, hero: { custom: oneLine(data.hero?.custom, HERO_MAX), lines }, done: mark?.status === "done" };
}

// The pack a province would get, dealt from its district with the owner's rounds, after every pack before it.
export function dealFor({ province, theme, approved, district, before = PACKS, rounds = {} }) {
  const { district: inputs, temperaments } = dealInputs(district);
  return dealChapter({ province, theme, approved, district: inputs, temperaments, before, built: BUILT_PASTIMES, rounds });
}

// --- In words ---

// The names a chapter's lines need: each cast role's resident's name, the province's name, the narrator's word.
export function namesFor(pack, district, provinceName, lang = "en") {
  const nameOf = (id) => {
    const r = (district?.residents || []).find((x) => x.id === id);
    return r ? `${r.first || ""} ${r.last || ""}`.trim() || id : id;
  };
  const cast = pack.chapter.cast;
  const alm = ALMANAC[pack.theme];
  return {
    province: provinceName,
    greeter: nameOf(cast.greeter),
    custodian: nameOf(cast.custodian),
    troubled: nameOf(cast.troubled),
    other: nameOf(cast.other),
    champion: nameOf(pack.champion.resident),
    custom: t(alm.customs[pack.almanac[0]]?.key, lang),
    oddity: lowerFirst(t(alm.oddities[pack.almanac[1]]?.key, lang)),
    pride: lowerFirst(t(alm.prides[pack.almanac[2]]?.key, lang)),
    saying: t(alm.sayings[pack.almanac[3]]?.key, lang),
    you: t("chdYouNewcomer", lang),
  };
}
const lowerFirst = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);

const speakerRole = (who) => (/^\{([a-z]+)\}$/.exec(String(who)) || [])[1] || who;

// The people who speak in a pack's chapter as dealt now (its five cards and its resolution): the only hero slots that
// can be heard. A line kept for someone a part dealt again has silenced is left out of the press, the checks and the
// strings (review of the sweep, 2026-11-19).
export function speakingRoles(pack) {
  const steps = [...BEATS.flatMap((beat) => BEAT_CARDS[pack.chapter.cards[beat]]?.steps || []), ...(RESOLUTIONS[pack.chapter.resolution]?.steps || [])];
  const roles = new Set();
  for (const step of steps) {
    if (step.say) roles.add(speakerRole(step.to));
    for (const line of step.scene || []) roles.add(speakerRole(line.who));
  }
  return HERO_ROLES.filter((role) => roles.has(role));
}
// The owner's hero lines that this deal can say.
export function liveHero(pack, hero) {
  const speaking = speakingRoles(pack);
  return { custom: hero?.custom || "", lines: Object.fromEntries(Object.entries(hero?.lines || {}).filter(([role, text]) => text && speaking.includes(role))) };
}

// Ask for help's slots (B18): the custom, then each person who speaks in this deal, with the dealt line, the
// alternatives the galley offers and the owner's own line so far (a kept line for someone silenced is left out).
export function askSlots(pack, names, hero, lang = "en") {
  const plain = galleyOf(pack, names, { custom: "", lines: {} }, lang);
  const first = (role) => plain.beats.flatMap((b) => b.lines).find((l) => l.role === role)?.text || "";
  const live = liveHero(pack, hero);
  return [
    { label: t("deskChapterSlotCustom", lang), draft: plain.custom, alternatives: alternativesFor(pack, "custom", names, lang), mine: live.custom },
    ...HERO_ROLES.filter((role) => first(role)).map((role) => ({
      label: tf("deskChapterSlotLine", lang, { name: names[role], role: t(`deskChapterRole_${role}`, lang) }),
      draft: first(role),
      alternatives: alternativesFor(pack, role, names, lang),
      mine: live.lines[role] || "",
    })),
  ];
}

// The galley: the chapter beat by beat, every line in words, the owner's hero lines in place of the dealt ones.
//   { title, beats: [{ beat, card, lines: [{ role, who, text, key, hero }] }], resolution, champion, postcard }
export function galleyOf(pack, names, hero = { custom: "", lines: {} }, lang = "en") {
  const vars = { ...names, custom: hero.custom || names.custom };
  const say = (key) => tf(key, lang, vars);
  const troubleId = TROUBLES[pack.chapter.trouble];
  const heroUsed = new Set();
  const lineOf = (role, key) => {
    if (HERO_ROLES.includes(role) && hero.lines[role] && !heroUsed.has(role)) {
      heroUsed.add(role);
      return { text: hero.lines[role], hero: true };
    }
    return { text: say(key), hero: false };
  };
  const linesOfSteps = (steps) => {
    const out = [];
    for (const step of steps) {
      if (step.say) out.push({ role: speakerRole(step.to), key: step.say, ...lineOf(speakerRole(step.to), step.say) });
      for (const line of step.scene || []) out.push({ role: speakerRole(line.who), key: line.key, ...lineOf(speakerRole(line.who), line.key) });
      for (const choice of step.choices || []) out.push({ role: "choice", key: choice.key, text: say(choice.key), hero: false });
    }
    return out.map((line) => ({ ...line, who: names[line.role] || line.role }));
  };
  const beats = BEATS.map((beat) => {
    const card = BEAT_CARDS[pack.chapter.cards[beat]];
    const lines = card ? linesOfSteps(card.steps) : [];
    if (card?.page) lines.unshift({ role: "narrator", key: card.page, text: say(card.page), hero: false, who: "narrator" });
    if (beat === "trouble") lines.push(...linesOfSteps(RESOLUTIONS[pack.chapter.resolution]?.steps || []));
    if (card?.closing) lines.push({ role: "narrator", key: card.closing, text: say(card.closing), hero: false, who: "narrator" });
    return { beat, card: card?.id || "", lines };
  });
  const tale = CHAMPION_TALES[pack.champion.tale];
  return {
    title: say(TITLES[troubleId]?.[pack.chapter.title]),
    custom: vars.custom,
    beats,
    resolution: RESOLUTIONS[pack.chapter.resolution]?.id || "",
    trouble: troubleId,
    fold: pack.chapter.fold,
    champion: { name: names.champion, since: pack.champion.since, tale: tale ? tale.keys.map(say) : [] },
    postcard: (POSTCARDS[pack.theme]?.[pack.postcard] || []).map(say),
  };
}

// The galley's alternatives for a hero slot: the next entries the deal would have chosen, so nothing is invented on
// the spot (no AI call). For the custom, other customs of the theme the district can host; for a person, their first
// line in the other cards of the same beat.
export function alternativesFor(pack, slot, names, lang = "en") {
  const vars = names;
  if (slot === "custom") {
    const alm = ALMANAC[pack.theme];
    return alm.customs
      .map((c, i) => ({ c, i }))
      .filter(({ i }) => i !== pack.almanac[0])
      .slice(0, 3)
      .map(({ c }) => t(c.key, lang));
  }
  const out = [];
  for (const beat of BEATS) {
    // A trouble card's lines only fit its own trouble.
    const fits = (c) => c.beat === beat && BEAT_CARDS.indexOf(c) !== pack.chapter.cards[beat] && (beat !== "trouble" || c.trouble === TROUBLES[pack.chapter.trouble]);
    for (const card of BEAT_CARDS.filter(fits)) {
      const step = card.steps.find((s) => speakerRole(s.to) === slot || (s.scene || []).some((l) => speakerRole(l.who) === slot));
      if (!step) continue;
      const key = speakerRole(step.to) === slot ? step.say : step.scene.find((l) => speakerRole(l.who) === slot).key;
      const text = tf(key, lang, vars);
      if (!out.includes(text)) out.push(text);
      if (out.length >= 3) return out;
    }
  }
  return out;
}

// --- The checks the galley's margin shows (section 8; what can run in the owner's browser) ---

// Minutes, by the budget rule (G1): words at 180 a minute, 1.5 a talk or visit, 3 a drive, 2 a scene.
export function budgetOf(pack, galley) {
  const words = galley.beats.reduce((sum, b) => sum + b.lines.reduce((s, l) => s + String(l.text).split(/\s+/).filter(Boolean).length, 0), 0);
  let minutes = words / 180;
  const steps = [...BEATS.flatMap((beat) => BEAT_CARDS[pack.chapter.cards[beat]]?.steps || []), ...(RESOLUTIONS[pack.chapter.resolution]?.steps || [])];
  for (const step of steps) {
    if (step.when?.fact === "car.arrived") minutes += 3;
    else if (step.when?.fact === "town.visited") minutes += 3 + 1.5; // a drive back to Puttington, and the visit
    else if (step.when?.fact === "pastime.finished") minutes += 8; // a delivery round
    else if (step.when || step.all) minutes += 1.5 * (step.all ? step.all.length : 1);
    if (step.scene) minutes += 2;
  }
  return { words, minutes: Math.round(minutes) };
}

export const BUDGET = Object.freeze({ min: 15, max: 40 });

// Every check, as margin marks: [{ id, ok, pending?, notes: [sentences] }].
export function galleyChecks({ pack, problems = [], galley, before = PACKS, hero: given }) {
  const hero = liveHero(pack, given);
  const marks = [];
  marks.push({ id: "plays", ok: true, pending: true, notes: [] });
  marks.push({ id: "town", ok: !problems.some((p) => p.part === "trouble" || p.part === "almanac"), notes: problems.map((p) => p.text) });
  const voice = [];
  for (const beat of galley.beats) for (const line of beat.lines) for (const p of lineProblems(line.text)) voice.push(`${beat.beat}: ${p.rule}${p.words ? ` (${p.words.join(", ")})` : ""}: "${line.text}"`);
  for (const [slot, text] of Object.entries({ custom: hero.custom, ...hero.lines })) if (text) for (const p of lineProblems(text)) voice.push(`${slot}: ${p.rule}`);
  marks.push({ id: "voices", ok: voice.length === 0, notes: voice });
  const variety = varietyProblems([...before, pack]).filter((p) => p.at === before.length);
  marks.push({ id: "variety", ok: variety.length === 0, notes: variety.map((p) => `${p.rule}: ${p.text}`) });
  const budget = budgetOf(pack, galley);
  marks.push({ id: "budget", ok: budget.minutes >= BUDGET.min && budget.minutes <= BUDGET.max, minutes: budget.minutes, notes: [] });
  return marks;
}

// --- What goes into the game ---

// The pack with the owner's hero slots named (pack.hero), as it goes into PACKS.
export function withHero(pack, given) {
  const hero = liveHero(pack, given);
  const lines = HERO_ROLES.filter((role) => hero.lines[role]);
  return { ...pack, hero: { custom: Boolean(hero.custom), lines, beat: null } };
}

// The line for the end of PACKS (src/lib/chapters/packs.js).
export function packLine(pack) {
  return `  ${JSON.stringify(cleanPack(pack))},`;
}

// The hero lines as a block for src/lib/strings.js, under the pack's keys: `ch<n>Custom`, `ch<n>Line_<role>`.
export function heroKeys(n, hero) {
  const out = [];
  if (hero.custom) out.push([`ch${n}Custom`, hero.custom]);
  for (const role of HERO_ROLES) if (hero.lines[role]) out.push([`ch${n}Line_${role}`, hero.lines[role]]);
  return out;
}
export function heroBlock(n, hero) {
  return heroKeys(n, hero).map(([key, text]) => `  ${key}: ${JSON.stringify(text)},`);
}

// --- The galley tray (the backlog) ---

// Every dealt chapter waiting: [{ id, province, name, month, done }], oldest arrival first, and how far ahead the
// finished ones run. `entries`: [{ id, province, name, month ("YYYY-MM", or "" for a built-in open at launch), builtIn }];
// `marks`: the desk's marks. `now`: a Date.
export function galleyTray(entries, marks, now = new Date()) {
  const doneOf = (id) => (marks || []).some((m) => m.kind === "chapter" && m.key === id && m.status === "done");
  const rows = entries.map((e) => ({ ...e, done: doneOf(e.id) })).sort((a, b) => (a.month || "").localeCompare(b.month || ""));
  const dated = rows.filter((r) => r.month);
  let through = "";
  for (const r of dated) {
    if (!r.done) break;
    through = r.month;
  }
  const drafts = dated.filter((r) => !r.done).map((r) => r.month);
  const soon = dated.find((r) => !r.done && (Date.parse(`${r.month}-01T00:00:00Z`) - now.getTime()) / 86400000 <= DRAFT_WARN_DAYS) || null;
  const frontier = rows.filter((r) => r.builtIn);
  return { rows, through, drafts, warn: soon ? soon.month : "", frontier: { done: frontier.filter((r) => r.done).length, all: frontier.length } };
}

// --- A candidate's chapter, from the desk's own records ---

// The approved candidates still to land, in release order: the packs ahead of a new one.
// A terrain whose line has landed but whose pack has not is still queued: its pack waits, its part number with it.
export function queuedCandidates(candidates, exceptId = null, { packs = PACKS } = {}) {
  return (candidates || [])
    .filter((c) => c.status === "approved" && !packs.some((p) => p.province === `x-${c.assetId}`) && c.id !== exceptId)
    .sort((a, b) => String(a.releases).localeCompare(String(b.releases)));
}

const terrainEntry = (c, releases = c.releases) => ({ assetId: c.assetId, kit: c.kit, title: c.title, name: c.name, deal: dealKit(c.assetId, c.theme, c.round), releases });
// A candidate's district: the game's own once its terrain line has landed, else a preview after the queued lines
// ahead of it that have not landed either (a landed line is already among the game's).
function districtOfCandidate(c, lines, releases = c.releases) {
  return c.inGame ? districtFor(`x-${c.assetId}`) : previewDistrict(terrainEntry(c, releases), lines);
}
const markOf = (marks, key) => (marks || []).find((m) => m.kind === "chapter" && m.key === key) || null;

// Whether a dealt chapter may go to the game: the deal has no problems and every check but "plays" (the tests' own)
// holds for the pack with its hero lines, against the packs dealt before it now.
export function passes(ch, provinceName, lang = "en") {
  if (ch.problems.length) return false;
  const galley = galleyOf(ch.pack, namesFor(ch.pack, ch.district, provinceName, lang), ch.mark.hero, lang);
  return galleyChecks({ pack: ch.pack, problems: ch.problems, galley, before: ch.before, hero: ch.mark.hero }).every((c) => c.ok || c.pending);
}

// Whether a month's dealt draft releases as it is: from the 24th of the month before (UTC), when its postcard goes out.
export function draftReleases(releases, now = new Date()) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(releases || ""));
  if (!m) return false;
  return now.getTime() >= Date.UTC(+m[1], +m[2] - 2, 24);
}

// --- The built-in frontier provinces (step 8): dealt first, in arrival order, ahead of every approved terrain ---

const FRONTIER_AT = new Date("2026-11-01T00:00:00Z");
// The eleven built-in frontier provinces in the order they arrive (the province calendar: the three open at launch,
// in the list's order, then the monthly ones by month; main's `frontierRanks`), so their parts are pressed, and
// numbered, in that order (owner, 2026-11-21): [{ id, name, theme, releases }]. `releases`: the month it arrives, or
// "" for one open at launch.
export function frontierProvinces() {
  const rank = frontierRanks();
  return allProvinces({ now: FRONTIER_AT })
    .filter((p) => p.kind === "frontier")
    .slice(0, BUILT_IN_FRONTIER)
    .sort((a, b) => rank.get(a.id) - rank.get(b.id))
    .map((p) => ({ id: p.id, name: p.shortName || p.name, theme: districtTheme(p), releases: provinceArrival(p.id) || "" }));
}

// The frontier provinces not yet in PACKS, each dealt with the owner's rounds after PACKS and the ones before it:
// [{ province, district, pack, problems, n, mark }]. Their place in PACKS is fixed: they come before any terrain.
// Dealing all eleven takes a moment and every candidate's chapter asks for them, so the last answer is kept for the
// same marks and packs (the desk hands the same arrays to every question in one pass).
let frontierMemo = null;
export function frontierChapters(marks, { packs = PACKS } = {}) {
  if (frontierMemo && frontierMemo.marks === marks && frontierMemo.packs === packs) return frontierMemo.out;
  const out = dealFrontier(marks, packs);
  frontierMemo = { marks, packs, out };
  return out;
}
function dealFrontier(marks, packs) {
  const out = [];
  for (const f of frontierProvinces()) {
    if (packs.some((p) => p.province === f.id)) continue;
    const district = districtFor(f.id);
    if (!district) continue;
    const mark = readChapterMark(markOf(marks, f.id));
    const before = [...packs, ...out.map((q) => q.pack)];
    const { pack, problems } = dealFor({ province: f.id, theme: f.theme, approved: "", district, before, rounds: mark.rounds });
    out.push({ province: f, district, pack, problems, before, n: before.length + 1, mark, releases: f.releases });
  }
  return out;
}

// The frontier chapters the owner has passed for press, as outbox decisions: pack line and hero lines each. Only once
// passed, and only in arrival order (a pack waits for every frontier pack before it), so PACKS keeps its order.
export function frontierDecisions(marks, { packs = PACKS } = {}) {
  const out = [];
  for (const ch of frontierChapters(marks, { packs })) {
    if (!ch.mark.done || !passes(ch, ch.province.name)) break;
    const pack = withHero(ch.pack, ch.mark.hero);
    const lines = [`- Chapter for ${pack.province} (Monthly Part No. ${ch.n}, a built-in frontier province): add this line at the end of PACKS in src/lib/chapters/packs.js. That list is append only: if a pack for this province is already there, leave it exactly as it is.`, packLine(pack)];
    const strings = heroBlock(ch.n, liveHero(ch.pack, ch.mark.hero));
    if (strings.length) lines.push(`- And these lines at the end of the English strings in src/lib/strings.js, in the chapters block (prefix ch${ch.n}):`, ...strings);
    out.push({ id: `chapter:${pack.province}`, heading: "PROVINCES", label: ch.province.name, month: ch.releases || "", landed: false, lines });
  }
  return out;
}

// Every queued candidate's pack, dealt in release order (each after PACKS and the ones before it), with its district.
// `upTo`: stop before this candidate's id (its own pack is dealt by chapterOf).
export function queuedPacks(candidates, marks, { upTo = null, packs = PACKS } = {}) {
  const out = [];
  const ahead = [...packs, ...frontierChapters(marks, { packs }).map((f) => f.pack)];
  const lines = [];
  for (const c of queuedCandidates(candidates, null, { packs })) {
    if (c.id === upTo) break;
    const district = districtOfCandidate(c, lines);
    if (!c.inGame) lines.push(terrainEntry(c));
    if (!district) continue;
    const { rounds } = readChapterMark(markOf(marks, c.assetId));
    const { pack } = dealFor({ province: `x-${c.assetId}`, theme: c.theme, approved: c.approvedOn || "", district, before: [...ahead, ...out.map((q) => q.pack)], rounds });
    out.push({ candidate: c, district, pack });
  }
  return out;
}

// One candidate's chapter: its district, its pack with the owner's rounds, the deal's problems, its part number, the
// mark's hero lines and whether it is passed for press. `releases`: the month it would arrive (a pending entry's next
// free month).
export function chapterOf(candidate, candidates, marks, { releases = candidate.releases, packs = PACKS } = {}) {
  const ahead = queuedPacks(candidates, marks, { upTo: candidate.id, packs }).filter((q) => q.candidate.id !== candidate.id);
  const district = districtOfCandidate(candidate, ahead.filter((q) => !q.candidate.inGame).map((q) => terrainEntry(q.candidate)), releases);
  if (!district) return null;
  const mark = readChapterMark(markOf(marks, candidate.assetId));
  const before = [...packs, ...frontierChapters(marks, { packs }).map((f) => f.pack), ...ahead.map((q) => q.pack)];
  const { pack, problems } = dealFor({ province: `x-${candidate.assetId}`, theme: candidate.theme, approved: candidate.approvedOn || "", district, before, rounds: mark.rounds });
  return { district, pack, problems, before, n: before.length + 1, mark, releases };
}

// The decision the outbox carries for an approved candidate's chapter: the pack line and the hero lines.
// Null until every built-in frontier chapter is passed for press or in PACKS: they come first in PACKS, so a terrain's
// pack waits for them (its terrain line goes out regardless; check H8 holds the release to every pack being there).
export function chapterDecision(candidate, candidates, marks, { packs = PACKS, now = new Date() } = {}) {
  if (frontierChapters(marks, { packs }).some((f) => !f.mark.done)) return null;
  const ch = chapterOf(candidate, candidates, marks, { packs });
  if (!ch) return null;
  // Passed for press, or (owner, 2026-11-14) the dealt draft as it is once the 24th of the month before it arrives
  // has come; either way only while every check holds as it is dealt now (design 4.7, "If it is not done").
  const fallback = !ch.mark.done && draftReleases(candidate.releases, now);
  if (!ch.mark.done && !fallback) return null;
  if (fallback) ch.mark = { ...ch.mark, hero: { custom: "", lines: {} } };
  if (!passes(ch, candidate.name || candidate.title)) return null;
  const pack = withHero(ch.pack, ch.mark.hero);
  const lines = [
    `- Chapter for ${pack.province} (Monthly Part No. ${ch.n}): add this line at the end of PACKS in src/lib/chapters/packs.js, in the same order as APPROVED_TERRAIN. That list is append only: if a pack for this province is already there, leave it exactly as it is.`,
    packLine(pack),
  ];
  const strings = heroBlock(ch.n, liveHero(ch.pack, ch.mark.hero));
  if (strings.length) lines.push(`- And these lines at the end of the English strings in src/lib/strings.js, in the chapters block (prefix ch${ch.n}):`, ...strings);
  return { pack, lines, landed: packs.some((p) => p.province === pack.province) };
}
