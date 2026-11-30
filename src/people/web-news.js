// What the social web puts in Around Town beyond feuds starting and ending (docs/social-web-2.md). PURE, from the
// day alone, and only from FEUD_NOTICES_SINCE: a Gazette already printed never changes.
import { FEUD_NOTICES_SINCE, WEB_SINCE } from "@/chronicle/content";
import { dayIndex, residentKey, residentsOn } from "@/chronicle/chronicle";
import * as WORDS from "@/chronicle/words";
import { hashString } from "@/game/rng";
import { feudNoticesOn, tiesOn } from "@/people/web";
import { changeOn, feudEnding } from "@/people/warmth";
import { districtFeudEventsOn, golfTiesOn, golfWeek, localName, provinceRivalriesOn, rosterOn, spatEventsOn } from "@/people/world-web";

// A step reached is news at most this often in one paper.
const TIE_NEWS_PER_PAPER = 1;

// Who has a name the Gazette can print today: Puttington's residents.
function townNames(key) {
  return new Map(residentsOn(key).map((resident) => [residentKey(resident.id), resident]));
}

function tieNews(key, words) {
  const named = townNames(key);
  const reached = tiesOn(key).flatMap((tie) => {
    const change = changeOn(tie, key);
    return change && named.has(tie.a) && named.has(tie.b) ? [{ tie, step: change.step }] : [];
  });
  return reached
    .sort((p, q) => hashString(`${key}|${p.tie.id}`) - hashString(`${key}|${q.tie.id}`))
    .slice(0, TIE_NEWS_PER_PAPER)
    .map(({ tie, step }) => {
      const a = named.get(tie.a);
      const b = named.get(tie.b);
      const lines = words.linesOn(words.TIE_NOTICES[step], key);
      return { kind: "tieNews", id: tie.id, name: a.name, first: a.first, text: words.fill(lines[hashString(`${tie.id}|${step}`) % lines.length], { a: a.name, b: b.name }) };
    });
}

// A title begins a sentence here, so "the Stargazer" stands up straight.
function sentenceCase(name) {
  return name ? name[0].toUpperCase() + name.slice(1) : name;
}

function choose(list, seed, key, words) {
  const lines = words.linesOn(list, key);
  return lines[hashString(seed) % lines.length];
}

// Puttington against a province: when it starts, and how it ends.
function spatNews(key, words, roster) {
  const { starting, ending } = spatEventsOn(key);
  const item = (kind, spat, list) => {
    const province = roster.find((entry) => entry.id === spat.b);
    if (!province) return null;
    return { kind, id: spat.id, name: "Puttington", first: "Puttington", text: words.fill(choose(list, `${spat.id}|${kind}`, key, words), { province: province.name, subject: words.SPAT_SUBJECTS[spat.subject] }) };
  };
  return [...starting.map((spat) => item("spatStart", spat, words.SPAT_STARTS)), ...ending.map((spat) => item("spatEnd", spat, words.SPAT_ENDS[feudEnding(spat).ending]))].filter(Boolean);
}

// A quarrel inside a founding province. The rest are the provinces' own business until a player gets there.
function localFeudNews(key, words, roster) {
  const { starting, ending } = districtFeudEventsOn(key);
  const founding = new Map(roster.filter((entry) => entry.founding).map((entry) => [entry.id, entry]));
  const item = (kind, feud, list) => {
    const province = founding.get(feud.district);
    const a = province && sentenceCase(localName(feud.a, roster));
    const b = province && localName(feud.b, roster);
    if (!a || !b) return null;
    return { kind, id: feud.id, name: a, first: a, text: words.fill(choose(list, `${feud.id}|${kind}`, key, words), { a, b, province: province.name, subject: words.DISTRICT_FEUD_SUBJECTS[feud.subject] }) };
  };
  return [...starting.map((feud) => item("localFeudStart", feud, words.LOCAL_FEUD_STARTS)), ...ending.map((feud) => item("localFeudEnd", feud, words.LOCAL_FEUD_ENDS))].filter(Boolean);
}

// A province rivalry comes up about once in this many days, on a seeded day of each stretch.
const RIVALRY_NOTICE_DAYS = 60;

function rivalryNews(key, words) {
  const day = dayIndex(key);
  const from = dayIndex(WEB_SINCE);
  return provinceRivalriesOn(key).flatMap(({ relation, a, b }) => {
    const subject = words.RELATION_SUBJECTS[relation.subject];
    const stretch = Math.floor((day - from) / RIVALRY_NOTICE_DAYS);
    if (!subject || stretch < 0 || (day - from) % RIVALRY_NOTICE_DAYS !== hashString(`${relation.id}|${stretch}`) % RIVALRY_NOTICE_DAYS) return [];
    const years = Number(key.slice(0, 4)) - Number(relation.since.slice(0, 4));
    return [{ kind: "provinceRivalry", id: `${relation.id}|${key}`, name: a.name, first: a.name, text: words.fill(choose(words.RELATION_NOTICES, `${relation.id}|${stretch}`, key, words), { a: a.name, b: b.name, subject, years }) }];
  });
}

// The rivalry standings: one week in the Gazette, one pair (docs/social-web-2.md, section 10: weekly, Sam to confirm).
const STANDINGS_EVERY = 7;
function standingsNews(key, words, roster) {
  const day = dayIndex(key);
  const from = dayIndex(WEB_SINCE);
  if (day < from || (day - from) % STANDINGS_EVERY !== 0) return [];
  const town = townNames(key);
  const named = (person) => town.get(person)?.name || (person.startsWith("local:") ? localName(person, roster) : null);
  const pairs = golfTiesOn(key).filter((tie) => named(tie.a) && named(tie.b));
  if (!pairs.length) return [];
  const tie = pairs[hashString(`web|standings|${key}`) % pairs.length];
  const week = golfWeek(tie, key, words);
  const [winner, loser] = week.won ? [named(tie.a), named(tie.b)] : [named(tie.b), named(tie.a)];
  return [{ kind: "golfStandings", id: `standings|${key}`, name: winner, first: winner, text: words.fill(choose(words.GOLF_STANDINGS, `standings|${key}`, key, words), { winner, loser, strokes: week.strokes, hole: week.hole }) }];
}

// Everything the web prints in Around Town on a day, feuds last.
// A filled-in title ("the Stargazer") can land where a sentence starts. Only for these lines, which nobody has read
// yet: the Chronicle's own papers are frozen and keep theirs.
export function capitalSentences(text) {
  return text.replace(/(^|[.!?] )([a-z])/g, (_, before, letter) => before + letter.toUpperCase());
}

function webNotices(key, words) {
  if (key < FEUD_NOTICES_SINCE) return [];
  const roster = rosterOn(key);
  return [...standingsNews(key, words, roster), ...rivalryNews(key, words), ...spatNews(key, words, roster), ...localFeudNews(key, words, roster), ...tieNews(key, words), ...feudNoticesOn(key, words)];
}

export function webNoticesOn(key, words = WORDS) {
  return webNotices(key, words).map((notice) => ({ ...notice, text: capitalSentences(notice.text) }));
}
