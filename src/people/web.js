// The town's social web: who knows whom in Puttington, who is feuding, and what sort of person each of them is.
// PURE: no three.js, no React, no network, no storage. Read docs/social-web.md first.
//
// The web is town truth, like the Chronicle: a function of the (UTC) day, the same on every device, with no
// clock of its own. A player can never change it. Ministry Permits will file a player's side under the stable
// ids here (`tie:<a>|<b>`), in their own Ledger.
//
// NOTHING EXISTING SHIFTS. Every choice here has its own seed (`web|...`), so no resident's name, body or hobby
// moves, and `makeResident` is not edited.
//
// HOW A DAY IS WORKED OUT. The ties a day can hold are found from who is in town, then placed in order, closest
// claim first, until each person is full: a feud, the fixed cast, neighbours, rivals, then friends, oldest tie
// first. An established tie keeps its place when someone new arrives; the one thing that can end a friendship
// early is a departure freeing room for an older one, rare and the price of not replaying history.
//
// `clean` (no rival, no feud) means the fixed cast's flag, the student today, kept by their hand-written ties. The
// registry also marks every Chronicle resident clean, but that is about their lines: they are all grown-ups, and
// they are the only people who feud, because nobody else has a name to print or new lines to say it with.
//
// FEUDS come from fixed windows of time, so a feud depends on its own window and nothing earlier: two tracks of
// windows, each holding at most one feud, is what keeps it to two at once. Track 1 steers clear of track 0.
//
// FROZEN ONCE PLAYERS HAVE IT. tests/fixtures/web-golden.json pins the ties, the feuds and everyone's temperament,
// and is never edited to make a change pass. Anything that may change later is dated: the dials (WEB_RULES), who
// is next door (NEIGHBOUR_RINGS), the subjects, a written tie's own start date. The feud windows and the temperament
// weights are not dated, and never change.
import { FEUD_NOTICES_SINCE, FEUD_RULE_SUBJECTS, FEUD_SUBJECTS, NEIGHBOUR_RINGS, WEB_RULES, itemsOn, latestOn } from "@/chronicle/content";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import * as WORDS from "@/chronicle/words";
import { createSeededRng, hashString } from "@/game/rng";
import { dayIndex, dayKeyOf } from "@/lib/clock";
import { CAST } from "@/people/cast";
import { temperamentOf } from "@/people/temperament";
import { crossBorderTiesOf, golfWeek, localName, localTiesOf, provinceRivalriesOn, rosterOn, spatsOn } from "@/people/world-web";
import { feudEnding, recentChange, withStep } from "@/people/warmth";

export { TEMPERAMENTS, dealTemperament, districtTemperaments, hasWorkingMix, temperamentOf } from "@/people/temperament";

export const TIE_KINDS = ["neighbour", "old-friends", "kindred", "rival", "feud", "golf-rival"];
const MAX_TIES = 5;
const MIN_TIES = 2;
// A newcomer has only their neighbours at first, and the rest by the end of this many days.
export const SETTLE_DAYS = 14;

// Feuds: the lengths the brief sets, and how a window is laid out. Never change these: a window's place decides
// which feuds were ever printed.
const FEUD_DAYS = [10, 30];
const FEUD_WINDOW_DAYS = 45;
const FEUD_TRACK_STARTS = [0, 22];
const FEUD_QUIET_BEFORE = 7; // a newcomer's first week
const FEUD_QUIET_AFTER = 7; // anyone's last week in town
// How long someone talks about having grown closer to someone.
const TIE_NEWS_DAYS = 14;

function roll(seed) {
  return createSeededRng(seed)();
}

// --- Who could know whom -------------------------------------------------------------------------------------

function tieId(x, y) {
  return x < y ? `tie:${x}|${y}` : `tie:${y}|${x}`;
}

function pairSeed(what, x, y) {
  return x < y ? `web|${what}|${x}|${y}` : `web|${what}|${y}|${x}`;
}

function keen(person, rules) {
  return roll(`web|keen|${person.key}`) < rules.keen[temperamentOf(person.key)];
}

function sharesTaste(a, b) {
  return a.hobby === b.hobby || a.likes.some((like) => b.likes.includes(like));
}

// What two residents are to each other, if anything: a kind, or null. Neighbours are worked out separately.
function bondOf(a, b, rules) {
  if (a.hobby === b.hobby && keen(a, rules) && keen(b, rules) && roll(pairSeed("rival", a.key, b.key)) < rules.rival) return "rival";
  if (a.origin === b.origin && roll(pairSeed("old-friends", a.key, b.key)) < rules.oldFriends) return "old-friends";
  if (sharesTaste(a, b) && roll(pairSeed("kindred", a.key, b.key)) < rules.kindred) return "kindred";
  return null;
}

// The day a tie begins: when the later of the two arrived, plus a seeded few days for anything but a neighbour.
function dayTieBegins(a, b) {
  const later = Math.max(a.arrived, b.arrived);
  return later + 1 + Math.floor(roll(pairSeed("settle", a.key, b.key)) * (SETTLE_DAYS - 1));
}

// --- Placing a day's ties ------------------------------------------------------------------------------------

function townOn(day) {
  return residentsOn(day).map((resident) => ({ ...resident, key: residentKey(resident.id) }));
}

// Everyone's ties on a day. `feuds` are the pairs to put first; `feudsOn` reads the day without them.
function placeTies(key, feuds) {
  const day = dayIndex(key);
  const rules = latestOn(WEB_RULES, key);
  const rings = latestOn(NEIGHBOUR_RINGS, key) || [];
  const town = townOn(key);
  const bySlot = new Map(town.map((person) => [person.slot, person]));
  const ties = new Map();
  const counts = new Map();
  const rivals = new Set();
  const room = (person) => (counts.get(person) || 0) < MAX_TIES;
  const place = ({ a, b, kind, since, subject }) => {
    const id = tieId(a, b);
    const [first, second] = a < b ? [a, b] : [b, a];
    ties.set(id, { id, a: first, b: second, kind, since: dayKeyOf(since), ...(subject ? { subject } : {}) });
    counts.set(a, (counts.get(a) || 0) + 1);
    counts.set(b, (counts.get(b) || 0) + 1);
    if (kind === "rival" || kind === "feud") rivals.add(a).add(b);
  };
  const free = (a, b) => !ties.has(tieId(a, b)) && room(a) && room(b);

  for (const feud of feuds) {
    const a = town.find((person) => person.key === feud.a);
    const b = town.find((person) => person.key === feud.b);
    if (a && b) place({ a: a.key, b: b.key, kind: "feud", since: dayTieBegins(a, b), subject: feud.subject });
  }

  // The fixed cast, written by hand. A `slot:` end is whoever lives there today.
  const founded = dayIndex("2025-11-01");
  for (const [x, y, kind, from] of CAST.ties) {
    if (from && key < from) continue;
    const tenant = (end) => (end.startsWith("slot:") ? bySlot.get(end.slice(5)) : null);
    const person = tenant(y) || tenant(x);
    if ((y.startsWith("slot:") || x.startsWith("slot:")) && !person) continue;
    const a = x.startsWith("slot:") ? person.key : x;
    const b = y.startsWith("slot:") ? person.key : y;
    place({ a, b, kind, since: person ? person.arrived : founded });
  }

  for (const ring of rings) {
    ring.forEach((slot, i) => {
      const a = bySlot.get(slot);
      const b = bySlot.get(ring[(i + 1) % ring.length]);
      if (a && b && a !== b && free(a.key, b.key)) place({ a: a.key, b: b.key, kind: "neighbour", since: Math.max(a.arrived, b.arrived) });
    });
  }

  // Everyone else who might know each other, oldest tie first, so a newcomer never displaces an old friend.
  const pairs = [];
  town.forEach((a, i) => {
    for (const b of town.slice(i + 1)) {
      const kind = bondOf(a, b, rules);
      const since = dayTieBegins(a, b);
      if (kind && since <= day) pairs.push({ a: a.key, b: b.key, kind, since });
    }
  });
  const order = (p, q) => p.since - q.since || (tieId(p.a, p.b) < tieId(q.a, q.b) ? -1 : 1);
  pairs.sort(order);
  for (const pair of pairs) {
    if (pair.kind === "rival" && !rivals.has(pair.a) && !rivals.has(pair.b) && free(pair.a, pair.b)) place(pair);
  }
  for (const pair of pairs) {
    if (pair.kind !== "rival" && free(pair.a, pair.b)) place(pair);
  }

  // Anyone settled who is still short: first anyone they really have something in common with, then whoever
  // lives nearest in their own building or round the square. Rarely needed.
  const settled = (person) => day - person.arrived >= SETTLE_DAYS;
  for (const person of town.filter(settled).sort((p, q) => (p.key < q.key ? -1 : 1))) {
    const others = town.filter((other) => other !== person && settled(other)).sort((p, q) => hashString(pairSeed("spare", person.key, p.key)) - hashString(pairSeed("spare", person.key, q.key)));
    for (const other of others) {
      if ((counts.get(person.key) || 0) >= MIN_TIES) break;
      const kind = person.origin === other.origin ? "old-friends" : sharesTaste(person, other) ? "kindred" : null;
      if (kind && free(person.key, other.key)) place({ a: person.key, b: other.key, kind, since: Math.max(person.arrived, other.arrived) + SETTLE_DAYS });
    }
    const ring = rings.find((slots) => slots.includes(person.slot));
    if (!ring) continue;
    const at = ring.indexOf(person.slot);
    for (let step = 2; step < ring.length && (counts.get(person.key) || 0) < MIN_TIES; step++) {
      const other = bySlot.get(ring[(at + step) % ring.length]);
      if (other && free(person.key, other.key)) place({ a: person.key, b: other.key, kind: "neighbour", since: Math.max(person.arrived, other.arrived) });
    }
  }
  return [...ties.values()].sort((p, q) => (p.id < q.id ? -1 : 1));
}

// --- Feuds ---------------------------------------------------------------------------------------------------

const feudOrigin = dayIndex(FEUD_SUBJECTS[0].since);
const feudWindows = new Map();

// The one feud in a track's window, or null: a seeded length and start inside the window, a subject, and a rival
// pair settled in town who will both still be here a week after it ends.
function feudIn(track, window) {
  const memo = `${track}|${window}`;
  if (feudWindows.has(memo)) return feudWindows.get(memo);
  const rng = createSeededRng(`web|feud|${memo}`);
  const opens = feudOrigin + FEUD_TRACK_STARTS[track] + window * FEUD_WINDOW_DAYS;
  let feud = null;
  const { feudAttempts } = latestOn(WEB_RULES, dayKeyOf(opens));
  for (let attempt = 0; attempt < feudAttempts && !feud; attempt++) {
    const length = FEUD_DAYS[0] + Math.floor(rng() * (FEUD_DAYS[1] - FEUD_DAYS[0] + 1));
    const start = opens + Math.floor(rng() * (FEUD_WINDOW_DAYS - length));
    const dice = [rng(), rng()];
    feud = feudStarting(track, start, start + length, dice);
  }
  feudWindows.set(memo, feud);
  return feud;
}

// A feud over [start, until) if anyone fits: a seeded subject, then a rival pair weighted by temperament.
function feudStarting(track, start, until, [subjectDice, pairDice]) {
  const since = dayKeyOf(start);
  const subjects = itemsOn(FEUD_SUBJECTS, since);
  if (!subjects.length) return null;
  const subject = subjects[Math.floor(subjectDice * subjects.length)];
  const { feudLean, feudRuleLean } = latestOn(WEB_RULES, since);
  const excluded = new Set(track === 0 ? [] : earlierTrackFeuds(start, until).flatMap((other) => [other.a, other.b]));
  const town = new Map(townOn(since).map((person) => [person.key, person]));
  const fits = (person) => person.arrived <= start - FEUD_QUIET_BEFORE && person.leaves >= until + FEUD_QUIET_AFTER;
  const pool = placeTies(since, [])
    .filter((tie) => tie.kind === "rival" && town.has(tie.a) && town.has(tie.b) && !excluded.has(tie.a) && !excluded.has(tie.b))
    .filter((tie) => fits(town.get(tie.a)) && fits(town.get(tie.b)));
  const lean = (person) => feudLean[temperamentOf(person)] + (FEUD_RULE_SUBJECTS.includes(subject) && temperamentOf(person) === "proper" ? feudRuleLean : 0);
  const weights = pool.map((tie) => lean(tie.a) + lean(tie.b));
  let left = pairDice * weights.reduce((sum, weight) => sum + weight, 0);
  const chosen = pool.find((_, i) => (left -= weights[i]) < 0);
  return chosen ? { id: `feud:${chosen.a}|${chosen.b}|${since}`, a: chosen.a, b: chosen.b, subject, since, until: dayKeyOf(until) } : null;
}

// Track 0's feuds that overlap [start, until).
function earlierTrackFeuds(start, until) {
  const out = [];
  const windowOf = (day) => Math.floor((day - feudOrigin - FEUD_TRACK_STARTS[0]) / FEUD_WINDOW_DAYS);
  for (let window = Math.max(0, windowOf(start)); window <= windowOf(until); window++) {
    const feud = feudIn(0, window);
    if (feud && dayIndex(feud.since) < until && start < dayIndex(feud.until)) out.push(feud);
  }
  return out;
}

function trackFeudAt(track, day) {
  const window = Math.floor((day - feudOrigin - FEUD_TRACK_STARTS[track]) / FEUD_WINDOW_DAYS);
  return window < 0 ? null : feudIn(track, window);
}

// The live feuds on a day: [{ id, a, b, subject, since, until }], at most two. `until` is the first day it is over.
export function feudsOn(key) {
  const day = dayIndex(key);
  return FEUD_TRACK_STARTS.map((_, track) => trackFeudAt(track, day)).filter((feud) => feud && dayIndex(feud.since) <= day && day < dayIndex(feud.until));
}

// Every feud that has ended by a day, by tie id, oldest first: what warmth needs to know about a pair's past.
function feudEndingsBefore(key) {
  const day = dayIndex(key);
  const byTie = new Map();
  FEUD_TRACK_STARTS.forEach((start, track) => {
    const last = Math.floor((day - feudOrigin - start) / FEUD_WINDOW_DAYS);
    for (let window = 0; window <= last; window++) {
      const feud = feudIn(track, window);
      if (!feud || dayIndex(feud.until) > day) continue;
      const id = tieId(feud.a, feud.b);
      if (!byTie.has(id)) byTie.set(id, []);
      byTie.get(id).push(feudEnding(feud));
    }
  });
  for (const list of byTie.values()) list.sort((p, q) => p.on - q.on);
  return byTie;
}

// --- Reading the web -----------------------------------------------------------------------------------------

const days = new Map();

// Puttington's ties on a day: [{ id, a, b, kind, since, subject? }], `a` the smaller key. `subject` is on a feud.
// The rest of the world is src/people/world-web.js; `tiesOf` joins the two for one person.
export function tiesOn(key) {
  if (days.has(key)) return days.get(key);
  const history = feudEndingsBefore(key);
  const ties = placeTies(key, feudsOn(key)).map((tie) => withStep(tie, key, history.get(tie.id)));
  if (days.size > 32) days.delete(days.keys().next().value);
  days.set(key, ties);
  return ties;
}

// The other end of a tie.
export function otherEnd(tie, personKey) {
  return tie.a === personKey ? tie.b : tie.a;
}

const closeness = (tie) => TIE_KINDS.indexOf(tie.kind);

// One person's ties on a day, closest first.
export function tiesOf(personKey, key) {
  const here = personKey.startsWith("local:") ? localTiesOf(personKey, key) : tiesOn(key).filter((tie) => tie.a === personKey || tie.b === personKey);
  return [...here, ...crossBorderTiesOf(personKey, key)]
    .sort((p, q) => closeness(p) - closeness(q) || (p.since < q.since ? -1 : p.since > q.since ? 1 : p.id < q.id ? -1 : 1));
}

// What a resident's lines need from the web on a day, as residents rather than keys (src/chronicle/sayings.js):
//   gossip   who they can gossip about: their neighbours and kindred who are residents, with a name to say
//   rival    their rival, or null
//   feud     { rival, key, subject } if they are in one (`key` the subject's id, `subject` its words)
//   heard    { neighbour, rival, subject } if someone they know is in one and they are not
export function webOf(resident, key) {
  const me = residentKey(resident.id);
  const town = new Map(residentsOn(key).map((other) => [residentKey(other.id), other]));
  const mine = tiesOf(me, key);
  const named = (tie) => town.get(otherEnd(tie, me));
  const gossip = mine.filter((tie) => (tie.kind === "neighbour" || tie.kind === "kindred") && named(tie)).map(named);
  const rivalTie = mine.find((tie) => tie.kind === "rival" && tie.track === "rival" && named(tie));
  const feudTie = mine.find((tie) => tie.kind === "feud" && named(tie));
  const feuds = feudsOn(key);
  const places = placesOf(resident, key);
  let heard = null;
  for (const tie of mine.filter((entry) => entry.kind !== "feud")) {
    const feud = feuds.find((entry) => (entry.a === otherEnd(tie, me) || entry.b === otherEnd(tie, me)) && entry.a !== me && entry.b !== me);
    const neighbour = named(tie);
    if (!feud || !neighbour) continue;
    const rival = town.get(feud.a === otherEnd(tie, me) ? feud.b : feud.a);
    if (rival) heard = { neighbour, rival, subject: WORDS.FEUD_SUBJECTS[feud.subject] };
    if (heard) break;
  }
  return {
    gossip,
    rival: rivalTie ? named(rivalTie) : null,
    rivalStep: rivalTie ? rivalTie.step : null,
    news: newsOf(mine, named, key),
    golf: golfOf(me, mine, key, town),
    spat: places.spat,
    homeRivalry: places.homeRivalry,
    feud: feudTie ? { rival: named(feudTie), key: feudTie.subject, subject: WORDS.FEUD_SUBJECTS[feudTie.subject] } : null,
    heard,
  };
}

// A golf rival's week, for what they say: { other, won, strokes, hole }, or null.
function golfOf(me, mine, key, town) {
  const tie = mine.find((entry) => entry.kind === "golf-rival" && entry.track === "rival");
  if (!tie) return null;
  const otherKey = otherEnd(tie, me);
  const other = town.get(otherKey)?.name || (otherKey.startsWith("local:") ? localName(otherKey, rosterOn(key)) : null);
  if (!other) return null;
  const week = golfWeek(tie, key, WORDS);
  return { other, strokes: week.strokes, hole: week.hole, won: tie.a === me ? week.won : !week.won };
}

// What a resident hears about provinces at odds: the live spat (their home's or the town's), and any rivalry their
// home province is in. Only names founding provinces, so nobody names somewhere a player has not reached.
function placesOf(resident, key) {
  const [spat] = spatsOn(key);
  const roster = rosterOn(key);
  const out = { spat: null, homeRivalry: null };
  if (spat) {
    const province = roster.find((entry) => entry.id === spat.b);
    const home = resident.origin === spat.b;
    if (province && (home || hashString(`${resident.id}|${spat.id}`) % 3 === 0)) out.spat = { home, province: province.short, subject: WORDS.SPAT_SUBJECTS[spat.subject] };
  }
  const rivalry = provinceRivalriesOn(key).find(({ relation }) => relation.a === resident.origin || relation.b === resident.origin);
  if (rivalry && WORDS.RELATION_SUBJECTS[rivalry.relation.subject]) {
    const other = rivalry.relation.a === resident.origin ? rivalry.b : rivalry.a;
    out.homeRivalry = { province: other.short, subject: WORDS.RELATION_SUBJECTS[rivalry.relation.subject] };
  }
  return out;
}

// The tie someone has most lately grown closer on, for a fortnight after: { other, step }, or null.
function newsOf(mine, named, key) {
  for (const tie of mine) {
    const change = recentChange(tie, key, TIE_NEWS_DAYS);
    const other = named(tie);
    if (change && other) return { other, step: change.step };
  }
  return null;
}

// A feud that ended on `day`, on either track, or nothing.
function feudsEndingOn(day) {
  return FEUD_TRACK_STARTS.map((_, track) => trackFeudAt(track, day)).filter((feud) => feud && dayIndex(feud.until) === day);
}

function endingLines(feud, words) {
  const { ending, friends } = feudEnding(feud);
  if (friends) return words.FEUD_BECAME_FRIENDS;
  return ending === "settled" ? words.FEUD_SETTLED : ending === "made-up" ? words.FEUD_MADE_UP : words.FEUD_FORGOTTEN;
}

// Around Town's feud items for a day ([{ kind, id, name, first, text }], as gazetteOn's), starts then ends. Only
// from FEUD_NOTICES_SINCE: a Gazette already printed never changes.
export function feudNoticesOn(key, words = WORDS) {
  if (key < FEUD_NOTICES_SINCE) return [];
  const day = dayIndex(key);
  const town = new Map(residentsOn(key).map((resident) => [residentKey(resident.id), resident]));
  const item = (kind, feud, list, salt) => {
    const a = town.get(feud.a);
    const b = town.get(feud.b);
    if (!a || !b) return null;
    const lines = words.linesOn(list, key);
    const text = words.fill(lines[hashString(`${feud.id}|${salt}`) % lines.length], { a: a.name, b: b.name, subject: words.FEUD_SUBJECTS[feud.subject] });
    return { kind, id: feud.id, name: a.name, first: a.first, text };
  };
  const starting = feudsOn(key).filter((feud) => dayIndex(feud.since) === day).map((feud) => item("feudStart", feud, words.FEUD_STARTS, "start"));
  const ending = feudsEndingOn(day).map((feud) => item("feudEnd", feud, endingLines(feud, words), "end"));
  return [...starting, ...ending].filter(Boolean);
}
