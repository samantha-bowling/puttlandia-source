// The world web: who knows whom in the provinces and across borders (docs/social-web-2.md). PURE, like the town's web
// (src/people/web.js): a function of the UTC day, the same on every device, storing nothing.
//
// SCALE. Ties are placed per place plus a few connector lists, never across all pairs in the world: a district's ties
// are worked out once and kept; the connectors are worked out per day and cached under a bound.
//
// WITHIN A DISTRICT. Hand-made districts' ties are written in CAST.localTies. A generated district's are dealt from
// its first released cast: its people in a ring of neighbours, perhaps one pair of rivals, a few more who know each
// other. A stand added later joins two people already there and moves nobody.
//
// ACROSS BORDERS. Oldest claim first, at most `crossBorder` per person, and a rivalry only if neither person has one
// and their district stays under half (rivalBudget). Who is at odds is read from PROVINCE_RELATIONS, never written
// here. A province relation added after launch carries `addedOn` so the days before it stay as they were.
import { DISTRICT_FEUD_SUBJECTS, SPAT_SUBJECTS, WEB_RULES, WEB_SINCE, WORLD_WEB_RULES, itemsOn, latestOn } from "@/chronicle/content";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { allDistricts } from "@/game/district-layout";
import { createSeededRng, hashString } from "@/game/rng";
import { SEASON_MONTHS, dayIndex, dayKeyOf } from "@/lib/clock";
import { PROVINCE_RELATIONS, relationBetween } from "@/lib/relations";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import { TRANSLATIONS } from "@/lib/strings";
import { CAST } from "@/people/cast";
import { isClean, joinedLater, temperamentOf } from "@/people/temperament";
import { feudEnding, withStep } from "@/people/warmth";

const FOUNDED = "2025-11-01";
const CACHE_DAYS = 32;
const SETTLE_DAYS = 14;
const MAX_IN_DISTRICT_DEALT = 4;

// Kinds that are a rivalry, for the district cap and the one-rival rule.
export const RIVAL_KINDS = ["rival", "golf-rival", "feud"];

const FAIR_ID = /^(harvest|frost|blossom|summer)-fair-(\d{4})$/;

function roll(seed) {
  return createSeededRng(seed)();
}

function pairSeed(what, x, y) {
  return x < y ? `web|${what}|${x}|${y}` : `web|${what}|${y}|${x}`;
}

function tieId(x, y) {
  return x < y ? `tie:${x}|${y}` : `tie:${y}|${x}`;
}

function makeTie(a, b, kind, since, extra = {}) {
  const [first, second] = a < b ? [a, b] : [b, a];
  return { id: tieId(a, b), a: first, b: second, kind, since, ...extra };
}

function remember(cache, key, value) {
  if (cache.size >= CACHE_DAYS) cache.delete(cache.keys().next().value);
  cache.set(key, value);
  return value;
}

export function localKeyOf(districtId, residentId) {
  return `local:${districtId}:${residentId}`;
}

function provinceOf(personKey) {
  return personKey.startsWith("local:") ? personKey.split(":")[1] : null;
}

// --- The world on a day -----------------------------------------------------------------------------------------

function fairOpens(id) {
  const fair = FAIR_ID.exec(id);
  if (!fair) return null;
  const first = SEASON_MONTHS.find((season) => season.key === fair[1]).months[0];
  return `${fair[2]}-${String(first).padStart(2, "0")}-01`;
}

const rosters = new Map();

// Every district standing on a day, in the world's order: [{ id, district, permanent, founding, people }]. A season's
// fair is in the list only in its season, and a monthly province from its month.
const firstCast = (resident) => !resident.addedOn || Boolean(resident.castOn && resident.addedOn <= resident.castOn);

export function rosterOn(key) {
  if (rosters.has(key)) return rosters.get(key);
  const now = new Date(`${key}T12:00:00Z`);
  const names = new Map(allProvinces({ extras: EXTRAS, now }).map((province) => [province.id, province]));
  const roster = allDistricts({ now }).map((district) => ({
    id: district.id,
    name: names.get(district.id)?.name || district.id,
    short: names.get(district.id)?.shortName || names.get(district.id)?.name || district.id,
    district,
    permanent: !FAIR_ID.test(district.id),
    founding: Boolean(CAST.localTies[district.id]),
    people: district.residents.map((resident) => localKeyOf(district.id, resident.id)),
    // Who was there from the start: who pairs with whom is decided by these alone, so a later stand or anchor moves nobody.
    first: district.residents.filter(firstCast).map((resident) => localKeyOf(district.id, resident.id)),
  }));
  return remember(rosters, key, roster);
}

function opensOn(district) {
  const castOn = district.residents[0]?.castOn;
  return fairOpens(district.id) || (castOn && castOn > FOUNDED ? castOn : FOUNDED);
}

// --- Inside a district --------------------------------------------------------------------------------------------

function keen(person, rules) {
  return roll(`web|keen|${person}`) < rules.keen[temperamentOf(person)];
}

// A generated district's ties, from its first released cast (a stand added later joins afterwards).
export function dealDistrictTies(district) {
  const since = opensOn(district);
  const key = (resident) => localKeyOf(district.id, resident.id);
  const first = district.residents.filter((resident) => !joinedLater(resident));
  const people = first.map(key);
  const rules = latestOn(WORLD_WEB_RULES, since);
  const webRules = latestOn(WEB_RULES, since);
  const ties = new Map();
  const counts = new Map();
  const place = (a, b, kind, on = since, extra) => {
    ties.set(tieId(a, b), makeTie(a, b, kind, on, extra));
    counts.set(a, (counts.get(a) || 0) + 1);
    counts.set(b, (counts.get(b) || 0) + 1);
  };
  const pairs = [];
  people.forEach((a, i) => people.slice(i + 1).forEach((b) => pairs.push([a, b])));
  pairs.sort(([p, q], [r, s]) => hashString(pairSeed("order", p, q)) - hashString(pairSeed("order", r, s)));

  // At most one pair of rivals: a generated district is small.
  const rivals = pairs.find(([a, b]) => !isClean(a) && !isClean(b) && keen(a, webRules) && keen(b, webRules) && roll(pairSeed("district-rival", a, b)) < rules.dealtRival);
  if (rivals) place(rivals[0], rivals[1], "rival");
  people.forEach((a, i) => {
    const b = people[(i + 1) % people.length];
    if (a !== b && !ties.has(tieId(a, b))) place(a, b, "neighbour");
  });
  for (const [a, b] of pairs) {
    if (ties.has(tieId(a, b)) || (counts.get(a) || 0) >= MAX_IN_DISTRICT_DEALT || (counts.get(b) || 0) >= MAX_IN_DISTRICT_DEALT) continue;
    const dice = roll(pairSeed("district-extra", a, b));
    if (dice < rules.dealtExtra) place(a, b, dice < rules.dealtExtra / 2 ? "kindred" : "old-friends");
  }
  // Anyone added later: neighbours with the two nearest by seed, from the day they joined.
  for (const resident of district.residents.filter(joinedLater)) {
    const me = key(resident);
    const nearest = [...people].sort((p, q) => hashString(pairSeed("later", me, p)) - hashString(pairSeed("later", me, q))).slice(0, 2);
    for (const other of nearest) place(me, other, "neighbour", resident.addedOn, { from: resident.addedOn });
  }
  return [...ties.values()];
}

export function writtenTies(district) {
  const safe = ([x, y, kind]) => !RIVAL_KINDS.includes(kind) || !(isClean(localKeyOf(district.id, x)) || isClean(localKeyOf(district.id, y)));
  return CAST.localTies[district.id].filter(safe).map(([x, y, kind, from]) => makeTie(localKeyOf(district.id, x), localKeyOf(district.id, y), kind, from || FOUNDED, from ? { from } : {}));
}

const districtTies = new Map();

// Every tie a district will ever hold, as dealt or written, sorted by id.
function tiesWithin(district) {
  const memo = `${district.id}|${district.residents.length}`;
  if (!districtTies.has(memo)) {
    const ties = CAST.localTies[district.id] ? writtenTies(district) : dealDistrictTies(district);
    districtTies.set(memo, ties.sort((p, q) => (p.id < q.id ? -1 : 1)));
  }
  return districtTies.get(memo);
}

const clear = ({ from, ...tie }) => tie; // eslint-disable-line no-unused-vars

// --- A district's own quarrels, and Puttington against a province ------------------------------------------------

// Laid out from WEB_SINCE, in fixed windows: a quarrel depends on its own window and nothing earlier. These numbers
// decide which quarrels were ever printed, so they never change.
const feudsFrom = dayIndex(WEB_SINCE);
const SPAT_WINDOW_DAYS = 110;
const SPAT_DAYS = [14, 30];
const SPAT_CHANCE = 0.75;
const DISTRICT_FEUD_WINDOW_DAYS = 90;
const DISTRICT_FEUD_DAYS = [10, 30];
const DISTRICT_FEUD_CHANCE = 0.5;
const within = ([lo, hi], dice) => lo + Math.floor(dice * (hi - lo + 1));

const spatWindows = new Map();

// The spat in a window, or null: Puttington against a founding province, about something from the list.
function spatIn(window) {
  if (spatWindows.has(window)) return spatWindows.get(window);
  const rng = createSeededRng(`web|spat|${window}`);
  const length = within(SPAT_DAYS, rng());
  const start = feudsFrom + window * SPAT_WINDOW_DAYS + Math.floor(rng() * (SPAT_WINDOW_DAYS - length));
  let spat = null;
  if (rng() < SPAT_CHANCE) {
    const since = dayKeyOf(start);
    const provinces = rosterOn(since).filter((entry) => entry.founding);
    const subjects = itemsOn(SPAT_SUBJECTS, since);
    const province = provinces[Math.floor(rng() * provinces.length)];
    if (province && subjects.length) spat = { id: `spat:puttington|${province.id}|${since}`, a: "puttington", b: province.id, subject: subjects[Math.floor(rng() * subjects.length)], since, until: dayKeyOf(start + length) };
  }
  spatWindows.set(window, spat);
  return spat;
}

const windowAt = (day, width, origin = feudsFrom) => Math.floor((day - origin) / width);

// The spat live on a day: [] or one.
export function spatsOn(key) {
  const day = dayIndex(key);
  const window = windowAt(day, SPAT_WINDOW_DAYS);
  const spat = window < 0 ? null : spatIn(window);
  return spat && dayIndex(spat.since) <= day && day < dayIndex(spat.until) ? [spat] : [];
}

// Spats that start or end exactly on a day.
export function spatEventsOn(key) {
  const day = dayIndex(key);
  const window = windowAt(day, SPAT_WINDOW_DAYS);
  const windows = [window, window - 1].filter((w) => w >= 0).map(spatIn).filter(Boolean);
  return { starting: windows.filter((spat) => spat.since === key), ending: windows.filter((spat) => dayIndex(spat.until) === day) };
}

function spatOverlaps(provinceId, start, until) {
  const lo = windowAt(start, SPAT_WINDOW_DAYS);
  const hi = windowAt(until, SPAT_WINDOW_DAYS);
  for (let window = Math.max(0, lo - 1); window <= hi; window++) {
    const spat = spatIn(window);
    if (spat && spat.b === provinceId && dayIndex(spat.since) < until && start < dayIndex(spat.until)) return true;
  }
  return false;
}

const districtWindows = new Map();
const windowOrigin = (districtId) => feudsFrom + (hashString(`web|district-feud-origin|${districtId}`) % DISTRICT_FEUD_WINDOW_DAYS);

// The quarrel in one district's window, or null. Between a pair of its own rivals; never while the province is
// in a spat, so a small province is never in more than one thing at once. One window, one quarrel.
function districtFeudIn(districtId, window) {
  const memo = `${districtId}|${window}`;
  if (districtWindows.has(memo)) return districtWindows.get(memo);
  const rng = createSeededRng(`web|district-feud|${memo}`);
  const length = within(DISTRICT_FEUD_DAYS, rng());
  const start = windowOrigin(districtId) + window * DISTRICT_FEUD_WINDOW_DAYS + Math.floor(rng() * (DISTRICT_FEUD_WINDOW_DAYS - length));
  const [chance, subjectDice, pairDice] = [rng(), rng(), rng()];
  let feud = null;
  const since = dayKeyOf(start);
  const until = dayKeyOf(start + length);
  const entry = rosterOn(since).find((candidate) => candidate.id === districtId);
  const stays = rosterOn(dayKeyOf(start + length - 1)).some((candidate) => candidate.id === districtId);
  if (chance < DISTRICT_FEUD_CHANCE && entry && stays && !spatOverlaps(districtId, start, start + length)) {
    const { feudLean } = latestOn(WEB_RULES, since);
    const pool = tiesWithin(entry.district).filter((tie) => (tie.kind === "rival" || tie.kind === "golf-rival") && (!tie.from || tie.from <= since));
    const lean = (person) => feudLean[temperamentOf(person)];
    const weights = pool.map((tie) => lean(tie.a) + lean(tie.b));
    let left = pairDice * weights.reduce((sum, weight) => sum + weight, 0);
    const chosen = pool.find((_, i) => (left -= weights[i]) < 0);
    const subjects = itemsOn(DISTRICT_FEUD_SUBJECTS, since);
    if (chosen && subjects.length) feud = { id: `feud:${chosen.a}|${chosen.b}|${since}`, a: chosen.a, b: chosen.b, district: districtId, subject: subjects[Math.floor(subjectDice * subjects.length)], since, until };
  }
  districtWindows.set(memo, feud);
  return feud;
}

const districtFeudWindow = (districtId, day) => windowAt(day, DISTRICT_FEUD_WINDOW_DAYS, windowOrigin(districtId));

// The quarrel live in a district on a day: [] or one.
export function districtFeudsOn(districtId, key) {
  const day = dayIndex(key);
  const window = districtFeudWindow(districtId, day);
  const feud = window < 0 ? null : districtFeudIn(districtId, window);
  return feud && dayIndex(feud.since) <= day && day < dayIndex(feud.until) ? [feud] : [];
}

// Every quarrel, in any district, that starts or ends exactly on a day.
export function districtFeudEventsOn(key) {
  const day = dayIndex(key);
  const starting = [];
  const ending = [];
  for (const entry of rosterOn(key)) {
    const window = districtFeudWindow(entry.id, day);
    for (const feud of [window, window - 1].filter((w) => w >= 0).map((w) => districtFeudIn(entry.id, w)).filter(Boolean)) {
      if (feud.since === key) starting.push(feud);
      if (dayIndex(feud.until) === day) ending.push(feud);
    }
  }
  return { starting, ending };
}

const districtDays = new Map();

function endingsWithin(districtId, day) {
  const byTie = new Map();
  const last = districtFeudWindow(districtId, day);
  for (let window = 0; window <= last; window++) {
    const feud = districtFeudIn(districtId, window);
    if (!feud || dayIndex(feud.until) > day) continue;
    const id = tieId(feud.a, feud.b);
    if (!byTie.has(id)) byTie.set(id, []);
    byTie.get(id).push(feudEnding(feud));
  }
  return byTie;
}

// One district's ties on a day (`[]` for a district not standing that day). A live quarrel shows on its pair's tie.
export function districtTiesOn(districtId, key) {
  if (!districtDays.has(key)) remember(districtDays, key, new Map());
  const day = districtDays.get(key);
  if (day.has(districtId)) return day.get(districtId);
  const entry = rosterOn(key).find((candidate) => candidate.id === districtId);
  let ties = [];
  if (entry) {
    const history = endingsWithin(districtId, dayIndex(key));
    const [feud] = districtFeudsOn(districtId, key);
    ties = tiesWithin(entry.district)
      .filter((tie) => !tie.from || tie.from <= key)
      .map(clear)
      .map((tie) => (feud && tie.id === tieId(feud.a, feud.b) ? { ...tie, kind: "feud", subject: feud.subject } : tie))
      .map((tie) => withStep(tie, key, history.get(tie.id)));
  }
  day.set(districtId, ties);
  return ties;
}

// One local's ties inside their own district.
export function localTiesOf(personKey, key) {
  return districtTiesOn(provinceOf(personKey), key).filter((tie) => tie.a === personKey || tie.b === personKey);
}

// The province rivalries in force on a day, by the contract: never written here.
export function provinceRivalriesOn(key) {
  const standing = new Map(rosterOn(key).map((entry) => [entry.id, entry]));
  return PROVINCE_RELATIONS.filter((relation) => relation.kind === "rivalry" && standing.has(relation.a) && standing.has(relation.b) && (!relation.addedOn || relation.addedOn <= key)).map((relation) => ({ relation, a: standing.get(relation.a), b: standing.get(relation.b) }));
}

// --- Across borders ------------------------------------------------------------------------------------------------

function atOdds(a, b, key) {
  const pa = provinceOf(a);
  const pb = provinceOf(b);
  if (!pa || !pb || pa === pb) return false;
  const relation = relationBetween(pa, pb);
  return relation?.kind === "rivalry" && (!relation.addedOn || relation.addedOn <= key);
}

// A resident from a founding province who keeps a friend back home, as a claim on that friend.
function homeFriendClaims(key, roster, rules) {
  const day = dayIndex(key);
  const out = [];
  for (const resident of residentsOn(key)) {
    const home = roster.find((entry) => entry.id === resident.origin);
    if (!home) continue;
    const me = residentKey(resident.id);
    if (roll(`web|home-friend|${me}`) >= rules.homeFriend) continue;
    const friend = [...home.first].sort((p, q) => hashString(pairSeed("home-pick", me, p)) - hashString(pairSeed("home-pick", me, q)))[0];
    const begins = resident.arrived + 1 + Math.floor(roll(`web|home-settle|${me}`) * (SETTLE_DAYS - 1));
    if (begins <= day) out.push({ a: me, b: friend, kind: "old-friends", since: dayKeyOf(begins), rank: 2 });
  }
  return out;
}

// Keepers in the same trade know each other: every kiosk in the world, in pairs, in the order the provinces joined.
function tradeClaims(roster) {
  const kiosks = [];
  for (const entry of roster.filter((candidate) => candidate.permanent)) {
    const keeper = entry.district.residents.find((resident) => resident.role === "keeper" && resident.building === "kiosk");
    if (keeper) kiosks.push({ key: localKeyOf(entry.id, keeper.id), since: opensOn(entry.district) });
  }
  const out = [];
  for (let i = 0; i + 1 < kiosks.length; i += 2) out.push({ a: kiosks[i].key, b: kiosks[i + 1].key, kind: "kindred", since: kiosks[i + 1].since, rank: 1 });
  return out;
}

function writtenClaims(key) {
  return CAST.crossTies.filter(([, , , from]) => !from || from <= key).map(([a, b, kind, from]) => ({ a, b, kind, since: from || FOUNDED, rank: 0 }));
}

// Golf rivals across provinces: one golfer from each province, keen and not already someone's rival, in pairs in the
// order the provinces joined, so a new province pairs with the last one waiting and moves nobody.
function golfers(roster) {
  const out = [];
  for (const entry of roster.filter((candidate) => candidate.permanent && !candidate.founding)) {
    const since = opensOn(entry.district);
    const webRules = latestOn(WEB_RULES, since);
    const taken = new Set(tiesWithin(entry.district).filter((tie) => RIVAL_KINDS.includes(tie.kind)).flatMap((tie) => [tie.a, tie.b]));
    const free = entry.first
      .filter((person) => !taken.has(person) && !person.endsWith("keeper-kiosk") && keen(person, webRules))
      .sort((p, q) => hashString(`web|golfer|${p}`) - hashString(`web|golfer|${q}`));
    if (free[0]) out.push({ province: entry.id, key: free[0], spare: free[1] || null, since });
  }
  return out;
}

function golfClaims(roster) {
  const list = golfers(roster);
  const out = [];
  for (let i = 0; i + 1 < list.length; i += 2) out.push({ a: list[i].key, b: list[i + 1].key, kind: "golf-rival", since: list[i + 1].since, rank: 1 });
  return out;
}

const spareGolfers = new Map();

// The golfers who could take on a resident, as they stood on a day. Held by that day, so a later province moves nobody.
function sparesOn(key) {
  if (!spareGolfers.has(key)) remember(spareGolfers, key, golfers(rosterOn(key)).filter((golfer) => golfer.spare));
  return spareGolfers.get(key);
}

// A resident who keeps up their game against someone in a frontier province: a golfer's spare, chosen once from the
// provinces there on the day the rivalry began.
function residentGolfClaims(key, rules) {
  const day = dayIndex(key);
  const out = [];
  for (const resident of residentsOn(key)) {
    const me = residentKey(resident.id);
    if (roll(`web|golf-resident|${me}`) >= rules.residentGolf) continue;
    const begins = resident.arrived + SETTLE_DAYS + Math.floor(roll(`web|golf-settle|${me}`) * SETTLE_DAYS);
    if (begins > day) continue;
    const spares = sparesOn(dayKeyOf(Math.max(begins, dayIndex(FOUNDED))));
    if (spares.length) out.push({ a: me, b: spares[hashString(`web|golf-pick|${me}`) % spares.length].spare, kind: "golf-rival", since: dayKeyOf(begins), rank: 3 });
  }
  return out;
}

// Rivalries already in each place on a day, before anyone crosses a border.
function rivalBudget(roster, key) {
  const taken = new Map();
  const counted = new Map();
  for (const entry of roster) {
    for (const tie of tiesWithin(entry.district).filter((t) => (!t.from || t.from <= key) && RIVAL_KINDS.includes(t.kind))) {
      for (const end of [tie.a, tie.b]) {
        if (!taken.has(end)) taken.set(end, new Set());
        taken.get(end).add(tie.kind === "golf-rival" ? "golf-rival" : "rival");
      }
    }
    counted.set(entry.id, entry.people.filter((person) => taken.has(person)).length);
  }
  const limit = new Map(roster.map((entry) => [entry.id, Math.floor(entry.first.length / 2)]));
  return { taken, counted, limit };
}

const crossDays = new Map();

// The ties that cross a border on a day, and an index of them by person.
function crossBorderOn(key) {
  if (crossDays.has(key)) return crossDays.get(key);
  const roster = rosterOn(key);
  const standing = new Set(roster.flatMap((entry) => entry.people));
  const rules = latestOn(WORLD_WEB_RULES, key);
  const claims = [...writtenClaims(key), ...tradeClaims(roster), ...golfClaims(roster), ...homeFriendClaims(key, roster, rules), ...residentGolfClaims(key, rules)]
    .filter((claim) => (!claim.a.startsWith("local:") || standing.has(claim.a)) && (!claim.b.startsWith("local:") || standing.has(claim.b)))
    .sort((p, q) => p.rank - q.rank || (p.since < q.since ? -1 : p.since > q.since ? 1 : tieId(p.a, p.b) < tieId(q.a, q.b) ? -1 : 1));
  const { taken, counted, limit } = rivalBudget(roster, key);
  const crossing = new Map();
  const index = new Map();
  const ties = [];
  const hasRoom = (person) => (crossing.get(person) || 0) < rules.crossBorder;
  const canRival = (a, b, kind) => [a, b].every((person) => {
    if (isClean(person) || taken.get(person)?.has(kind)) return false;
    const province = provinceOf(person);
    if (!province || taken.has(person)) return true; // already counted towards their district
    return counted.get(province) < limit.get(province);
  });
  const countRival = (person, kind) => {
    const province = provinceOf(person);
    if (province && !taken.has(person)) counted.set(province, counted.get(province) + 1);
    if (!taken.has(person)) taken.set(person, new Set());
    taken.get(person).add(kind);
  };
  const placed = new Set();
  for (const claim of claims) {
    const id = tieId(claim.a, claim.b);
    if (placed.has(id) || !hasRoom(claim.a) || !hasRoom(claim.b)) continue;
    let { kind } = claim;
    if (kind !== "golf-rival" && atOdds(claim.a, claim.b, key) && canRival(claim.a, claim.b, "rival")) kind = "rival";
    if (RIVAL_KINDS.includes(kind)) {
      if (!canRival(claim.a, claim.b, kind)) continue;
      countRival(claim.a, kind);
      countRival(claim.b, kind);
    }
    const tie = withStep(makeTie(claim.a, claim.b, kind, claim.since), key);
    placed.add(id);
    ties.push(tie);
    for (const end of [claim.a, claim.b]) {
      crossing.set(end, (crossing.get(end) || 0) + 1);
      if (!index.has(end)) index.set(end, []);
      index.get(end).push(tie);
    }
  }
  ties.sort((p, q) => (p.id < q.id ? -1 : 1));
  return remember(crossDays, key, { ties, index });
}

// Every tie across a border on a day.
export function crossBorderTiesOn(key) {
  return crossBorderOn(key).ties;
}

// One person's ties across a border on a day.
export function crossBorderTiesOf(personKey, key) {
  return crossBorderOn(key).index.get(personKey) || [];
}

// Every golf rivalry on a day, inside a district or across a border, still rivals (made-up friends have stopped).
export function golfTiesOn(key) {
  const within = rosterOn(key).flatMap((entry) => districtTiesOn(entry.id, key));
  return [...within, ...crossBorderTiesOn(key)].filter((tie) => tie.kind === "golf-rival" && tie.track === "rival");
}

// A golf rivalry's score for the week the day falls in: fictional and seeded, the same for everyone. `won` is the
// tie's `a` beating its `b`. `words` carries GOLF_HOLES and GOLF_MARGINS (src/chronicle/words.js).
export function golfWeek(tie, key, words) {
  const rng = createSeededRng(`web|golf-week|${tie.id}|${Math.floor(dayIndex(key) / 7)}`);
  const won = rng() < 0.5;
  const strokes = words.GOLF_MARGINS[Math.floor(rng() * words.GOLF_MARGINS.length)];
  const hole = words.GOLF_HOLES[Math.floor(rng() * words.GOLF_HOLES.length)];
  return { won, strokes, hole };
}

// A province person as the Gazette names them: a generated local's full name, an anchor's title ("the Stargazer").
export function localName(personKey, roster) {
  const [, districtId, id] = personKey.split(":");
  const titleKey = CAST.locals[districtId]?.[id]?.name;
  if (titleKey) return `the ${TRANSLATIONS.en[titleKey]}`;
  const resident = roster.find((entry) => entry.id === districtId)?.district.residents.find((candidate) => candidate.id === id);
  return resident?.first ? `${resident.first} ${resident.last}` : null;
}

// How full the caches are, for the test that holds them to their bound.
export function worldCacheSizes() {
  return { rosters: rosters.size, cross: crossDays.size, districts: districtDays.size };
}
