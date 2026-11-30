// The Ledger: the RPG layer's only progress record (docs/rpg-design.md 5.1 and 15.1). PURE: plain data in, plain
// data out. It lives in the save (`ministry.ledger`, src/lib/ministry-record.js), so its storage rules (cleaning,
// folding, joining) are shared code the save can use without loading the layer; the layer reads and records through
// it (src/rpg/ledger.js re-exports it). Nothing here reads or writes the save itself.
//
// What it keeps, and why it stays small:
//   1. Counts, not every event. Each fact (src/lib/facts.js) is counted by its kind and its subject (who or what it
//      was about). The last RECENT_DAYS days are kept day by day; older days fold into a summary per month, and
//      months older than MONTHS_KEPT fold into a lifetime total. Each total keeps how many times, on how many days,
//      and the first and last day, which is everything the Tracks need.
//   2. The moments worth remembering, by name: each person's last MEMORIES_PER_PERSON choices, for callbacks, and
//      story marks (chapters, volumes, keepsakes), which are never folded or dropped.
//   3. Numbers, not words: a kind is its code in FACT_KINDS (append only), a subject is its place in the bucket's own
//      name table, and a day is the number of days since LEDGER_EPOCH.
//
// Devices: each device writes its own bucket (`devices[deviceId]`), and reads add the buckets up, so two devices
// never count each other's facts. Two copies of the SAME bucket (two tabs, a restored passport file, the account's
// copy and this device's) are joined row by row, keeping the larger count of each row, after folding both to the same
// day: so neither copy's facts are lost and none is counted twice. The one cost: where both copies counted the same
// subject in the same row (the same day, or for older facts the same month or lifetime total), the join keeps the
// larger of the two counts, not their sum, so it lands between the larger copy and their sum. Two copies only diverge
// like that when two tabs play at once; for those, joining in a different order may land elsewhere in that range.
// Joins are the same whichever copy comes first, joining a copy with itself changes nothing, a newer copy of a bucket
// always wins over an older one of the same history, and buckets of different devices join in any order. Memories and story marks are
// unions.
//
// The shape is versioned (LEDGER_FORMAT). A ledger from a newer format is kept exactly as it is, never written, and
// read as empty: this copy of the game cannot know what its rows mean.

import { factKind, factKindOf, factSubject } from "@/lib/facts";

export const LEDGER_FORMAT = 1;
export const LEDGER_EPOCH = "2026-11-01";
export const RECENT_DAYS = 30;
export const MONTHS_KEPT = 3;
export const MEMORIES_PER_PERSON = 8;
// The most any one row can count, and the latest day a row can name: far beyond any real play, small enough that
// every sum stays exact and every loop stays short. Stored data past them is refused.
export const MAX_COUNT = 10_000_000;
export const MAX_DAY = 365 * 200;
// Ceilings, so a Ledger stays small however long it is played and whatever a stored copy claims (finding E3 of
// planning doc engines-adversarial-review). Far above real play: a device bucket per device a player has used (the save's
// own blocks stop at 200; a Ledger keeps the most recent), names per bucket (people, places, things), lifetime rows per
// bucket, the people with memories, and story marks. Past a ceiling the least recently used goes first.
export const MAX_DEVICES = 32;
export const MAX_NAMES = 1500;
export const MAX_LIFE_ROWS = 3000;
export const MAX_MEMORY_PEOPLE = 400;
export const MAX_STORY = 600;
// A record from a newer format is kept as it is only if it is plain JSON of at most this many bytes (finding E2): it
// cannot be read here, but it must not ride into the save, the account copy and the owner's desk at any size.
export const NEWER_RECORD_BYTES = 64 * 1024;
const MAX_NEWER_NODES = 20000;

// A copy of a value from a newer format, if it is plain JSON (objects, arrays, strings, finite numbers, booleans,
// null; nothing deeper than 32) of at most `limit` bytes as text; otherwise null.
export function keepNewer(raw, limit = NEWER_RECORD_BYTES) {
  let nodes = 0;
  const plain = (value, depth) => {
    nodes += 1;
    if (nodes > MAX_NEWER_NODES || depth > 32) return false;
    if (value === null || typeof value === "string" || typeof value === "boolean") return true;
    if (typeof value === "number") return Number.isFinite(value);
    if (Array.isArray(value)) return value.every((item) => plain(item, depth + 1));
    if (typeof value === "object") {
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) return false;
      return Object.values(value).every((item) => plain(item, depth + 1));
    }
    return false;
  };
  if (!raw || typeof raw !== "object" || !plain(raw, 0)) return null;
  const text = JSON.stringify(raw);
  if (new TextEncoder().encode(text).length > limit) return null;
  return JSON.parse(text);
}

const DAY_MS = 86400000;
const EPOCH_MS = Date.parse(`${LEDGER_EPOCH}T00:00:00Z`);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// --- Days and months ---

// Days since the epoch for a real "YYYY-MM-DD" UTC day key (negative before it). Anything else throws.
export function dayNumber(dateKey) {
  const key = String(dateKey);
  const ms = DATE_RE.test(key) ? Date.parse(`${key}T00:00:00Z`) : NaN;
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== key) throw new Error(`Not a day key: ${dateKey}`);
  return Math.round((ms - EPOCH_MS) / DAY_MS);
}

export function dayKeyOf(day) {
  return new Date(EPOCH_MS + day * DAY_MS).toISOString().slice(0, 10);
}

// Months since the epoch's month.
export function monthOf(day) {
  const date = new Date(EPOCH_MS + day * DAY_MS);
  return (date.getUTCFullYear() - 2026) * 12 + date.getUTCMonth() - 10;
}

// --- The empty ledger and its buckets ---

export function emptyLedger() {
  return { v: LEDGER_FORMAT, devices: {}, memories: {}, story: [] };
}

// Whether this copy of the game can read a ledger: the right shape, and not from a newer format.
function readable(ledger) {
  return Boolean(ledger && ledger.v === LEDGER_FORMAT && ledger.devices && typeof ledger.devices === "object" && !Array.isArray(ledger.devices));
}

const writable = readable;

function emptyBucket() {
  return { at: 0, fold: 0, names: [], recent: [], months: [], life: [] };
}

function cloneBucket(bucket) {
  return {
    at: bucket.at,
    fold: bucket.fold,
    names: [...bucket.names],
    recent: bucket.recent.map((row) => [...row]),
    months: bucket.months.map((row) => [...row]),
    life: bucket.life.map((row) => [...row]),
  };
}

function nameIndex(bucket, name) {
  let index = bucket.names.indexOf(name);
  if (index === -1) {
    bucket.names.push(name);
    index = bucket.names.length - 1;
  }
  return index;
}

// --- Writing ---

// Count one fact for one device on one day. Returns a new ledger; the old one is untouched. A day before the epoch
// (a device whose clock is wrong) is not counted, rather than piled onto the first day.
//   fact: { kind, data } as reported (src/lib/facts.js)
//   device: this device's id; day: the fact's UTC day key; at: when it was written (ms)
export function recordFact(ledger, { fact, device, day, at }) {
  if (!writable(ledger)) return ledger;
  const kind = factKind(fact?.kind);
  if (!kind) throw new Error(`Unknown fact "${fact?.kind}"`);
  if (!device) throw new Error("recordFact needs the device's id");
  const d = dayNumber(day);
  if (d < 0 || d > MAX_DAY) return ledger;
  const bucket = cloneBucket(ledger.devices[device] || emptyBucket());
  const s = nameIndex(bucket, factSubject(fact));
  const row = bucket.recent.find((r) => r[0] === d && r[1] === kind.code && r[2] === s);
  if (row) row[3] = Math.min(MAX_COUNT, row[3] + 1);
  else bucket.recent.push([d, kind.code, s, 1]);
  bucket.at = Math.max(bucket.at, Number(at) || 0);
  // Past MAX_NAMES the least recently used name goes, with its rows (capNamed).
  const kept = bucket.names.length > MAX_NAMES ? fromNamed(toNamed(bucket)) : bucket;
  return capLedger({ ...ledger, devices: { ...ledger.devices, [device]: kept } });
}

// Remember a choice a person will bring up later. Keeps each person's last few, in the order they were made (`at`,
// in ms; the day breaks ties between copies that agree on nothing else).
export function remember(ledger, person, { day, quest, choice, at }) {
  if (!writable(ledger)) return ledger;
  const d = dayNumber(day);
  if (d < 0 || d > MAX_DAY) return ledger;
  const entry = [d, String(quest), String(choice), Number.isFinite(at) && at >= 0 ? at : 0];
  const list = mergeMemories(ledger.memories[person] || [], [entry]);
  return capLedger({ ...ledger, memories: { ...ledger.memories, [person]: list } });
}

// Story marks that give way when the list is full: older copies' rival "Not today" marks, which are facts now
// (`rival.declined`) and only ever told a rival not to ask again; and Inspector Fold's weekly audit marks
// (`inspector:YYYY-Www`, src/rpg/conversation/inspector.js), which are read only for the week they are in and would
// otherwise fill the list by about 2038 (review of 2026-11-25, R1). Every other mark is kept forever.
export const STORY_GIVES_WAY = Object.freeze(["rival:no|", "inspector:"]);
const givesWay = (key) => STORY_GIVES_WAY.some((prefix) => key.startsWith(prefix));
// Which give way first: the oldest (a rival mark's day, its second part; an audit's week, which sorts by its text),
// then by text, so every copy agrees. Audits go before rival marks, being the more numerous.
const wayOrder = (key) => (String(key).startsWith("inspector:") ? -1 : Number(String(key).split("|")[1]) || 0);
function givingWay(story) {
  return story
    .map((key, i) => ({ key, i }))
    .filter(({ key }) => givesWay(key))
    .sort((a, b) => wayOrder(a.key) - wayOrder(b.key) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ i }) => i);
}

// Mark a story moment: a chapter finished, a keepsake earned. Kept forever. With the list full, a mark that gives way
// makes room; with none to give way, the list stays as it is.
export function markStory(ledger, key) {
  if (!writable(ledger) || ledger.story.includes(String(key))) return ledger;
  let story = ledger.story;
  if (story.length >= MAX_STORY) {
    const [room] = givingWay(story);
    if (room === undefined) return ledger;
    story = story.filter((_, i) => i !== room);
  }
  return { ...ledger, story: [...story, String(key)].sort() };
}

// --- Rows by name ---
// Folding and joining work on rows keyed by their subject's name, not its index, so two buckets with different name
// tables can be joined, and a table is rebuilt from what is still used.

const key3 = (...parts) => parts.join("|");

function toNamed(bucket) {
  const name = (s) => bucket.names[s] ?? "";
  return {
    at: bucket.at,
    fold: bucket.fold,
    recent: bucket.recent.map(([d, k, s, c]) => [d, k, name(s), c]),
    months: bucket.months.map(([m, k, s, c, days, f, l]) => [m, k, name(s), c, days, f, l]),
    life: bucket.life.map(([k, s, c, days, f, l]) => [k, name(s), c, days, f, l]),
  };
}

const compare = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (typeof a[i] === "string" || typeof b[i] === "string") return String(a[i]) < String(b[i]) ? -1 : 1;
    return a[i] - b[i];
  }
  return 0;
};

// Within the ceilings: at most MAX_LIFE_ROWS lifetime rows (the most recently counted kept), then at most MAX_NAMES
// names (the most recently used kept), each row of a dropped name going with it. Ties go by name, so the same rows
// always give the same bucket.
function capNamed(named) {
  let life = named.life;
  if (life.length > MAX_LIFE_ROWS) life = [...life].sort((a, b) => b[5] - a[5] || compare(a, b)).slice(0, MAX_LIFE_ROWS);
  const lastUse = new Map();
  const seen = (name, day) => lastUse.set(name, Math.max(lastUse.get(name) ?? -1, day));
  for (const r of named.recent) seen(r[2], r[0]);
  for (const r of named.months) seen(r[2], r[6]);
  for (const r of life) seen(r[1], r[5]);
  if (lastUse.size <= MAX_NAMES) return life === named.life ? named : { ...named, life };
  const keep = new Set([...lastUse.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, MAX_NAMES).map(([name]) => name));
  return { ...named, recent: named.recent.filter((r) => keep.has(r[2])), months: named.months.filter((r) => keep.has(r[2])), life: life.filter((r) => keep.has(r[1])) };
}

// Back to a bucket with a fresh name table, in a fixed order, so the same counts always give the same bucket.
function fromNamed(given) {
  const named = capNamed(given);
  const recent = [...named.recent].sort(compare);
  const months = [...named.months].sort(compare);
  const life = [...named.life].sort(compare);
  const names = [...new Set([...recent.map((r) => r[2]), ...months.map((r) => r[2]), ...life.map((r) => r[1])])].sort();
  const index = new Map(names.map((n, i) => [n, i]));
  return {
    at: named.at,
    fold: named.fold,
    names,
    recent: recent.map(([d, k, n, c]) => [d, k, index.get(n), c]),
    months: months.map(([m, k, n, ...rest]) => [m, k, index.get(n), ...rest]),
    life: life.map(([k, n, ...rest]) => [k, index.get(n), ...rest]),
  };
}

// Add a total into a map of rows keyed by `key`; `combine` is "sum" (folding) or "max" (joining copies).
function addInto(map, key, row, start, combine) {
  const had = map.get(key);
  if (!had) {
    map.set(key, [...row]);
    return;
  }
  if (combine === "sum") {
    had[start] = Math.min(MAX_COUNT, had[start] + row[start]);
    if (start + 1 < row.length) had[start + 1] = Math.min(MAX_COUNT, had[start + 1] + row[start + 1]);
  } else {
    had[start] = Math.max(had[start], row[start]);
    if (start + 1 < row.length) had[start + 1] = Math.max(had[start + 1], row[start + 1]);
  }
  if (start + 2 < row.length) {
    had[start + 2] = Math.min(had[start + 2], row[start + 2]);
    had[start + 3] = Math.max(had[start + 3], row[start + 3]);
  }
}

// --- Folding ---

// Fold a named bucket as of `today`: days older than RECENT_DAYS into months, months older than MONTHS_KEPT into the
// lifetime totals. Folding twice is the same as folding once.
function foldNamed(named, today) {
  const oldestDay = today - RECENT_DAYS + 1;
  const oldestMonth = monthOf(today) - MONTHS_KEPT + 1;
  const recent = new Map();
  const months = new Map();
  const life = new Map();
  for (const row of named.life) addInto(life, key3(row[0], row[1]), row, 2, "sum");
  const toLife = (row) => addInto(life, key3(row[1], row[2]), row.slice(1), 2, "sum");
  for (const row of named.months) {
    if (row[0] >= oldestMonth) addInto(months, key3(row[0], row[1], row[2]), row, 3, "sum");
    else toLife(row);
  }
  for (const [d, k, n, c] of named.recent) {
    if (d >= oldestDay) addInto(recent, key3(d, k, n), [d, k, n, c], 3, "sum");
    else {
      const month = [monthOf(d), k, n, c, 1, d, d];
      if (month[0] >= oldestMonth) addInto(months, key3(month[0], k, n), month, 3, "sum");
      else toLife(month);
    }
  }
  return { at: named.at, fold: Math.max(named.fold, today), recent: [...recent.values()], months: [...months.values()], life: [...life.values()] };
}

const latestDay = (bucket) => bucket.recent.reduce((max, r) => Math.max(max, r[0]), 0);

export function foldLedger(ledger, todayKey) {
  if (!writable(ledger)) return ledger;
  const today = dayNumber(todayKey);
  const devices = {};
  for (const [id, bucket] of Object.entries(ledger.devices)) devices[id] = fromNamed(foldNamed(toNamed(bucket), today));
  return { ...ledger, devices };
}

// --- Joining ---

// Two copies of one device's bucket: both folded to the same day (the latest either has counted or been folded to),
// then joined row by row keeping the larger count. Same in either order, and joining a copy with itself changes
// nothing.
function joinBuckets(a, b) {
  a = a || emptyBucket();
  b = b || emptyBucket();
  const today = Math.max(latestDay(a), latestDay(b), a.fold, b.fold);
  const x = foldNamed(toNamed(a), today);
  const y = foldNamed(toNamed(b), today);
  const recent = new Map();
  const months = new Map();
  const life = new Map();
  for (const row of [...x.recent, ...y.recent]) addInto(recent, key3(row[0], row[1], row[2]), row, 3, "max");
  for (const row of [...x.months, ...y.months]) addInto(months, key3(row[0], row[1], row[2]), row, 3, "max");
  for (const row of [...x.life, ...y.life]) addInto(life, key3(row[0], row[1]), row, 2, "max");
  return fromNamed({ at: Math.max(a.at, b.at), fold: today, recent: [...recent.values()], months: [...months.values()], life: [...life.values()] });
}

function mergeMemories(a, b) {
  const seen = new Map();
  for (const entry of [...a, ...b]) seen.set(JSON.stringify(entry), entry);
  return [...seen.values()].sort((x, y) => x[3] - y[3] || x[0] - y[0] || compare(x.slice(1, 3), y.slice(1, 3))).slice(-MEMORIES_PER_PERSON);
}

// Join two ledgers (this device's and the account's, or two devices'). Both are cleaned first. Never loses a
// device's record and never counts one twice. A ledger from a newer format wins over this format; between two newer
// ones, the same one is kept whichever order they come in.
export function mergeLedgers(a, b) {
  if (!a) return b;
  if (!b) return a;
  const left = sanitizeLedger(a);
  const right = sanitizeLedger(b);
  const newerL = !readable(left);
  const newerR = !readable(right);
  if (newerL && newerR) return JSON.stringify(left) >= JSON.stringify(right) ? left : right;
  if (newerL) return left;
  if (newerR) return right;
  const devices = {};
  for (const id of [...new Set([...Object.keys(left.devices), ...Object.keys(right.devices)])].sort()) {
    devices[id] = joinBuckets(left.devices[id], right.devices[id]);
  }
  const memories = {};
  for (const person of [...new Set([...Object.keys(left.memories), ...Object.keys(right.memories)])].sort()) {
    memories[person] = mergeMemories(left.memories[person] || [], right.memories[person] || []);
  }
  const story = [...new Set([...left.story, ...right.story])].sort();
  return capLedger({ v: LEDGER_FORMAT, devices, memories, story });
}

// The ledger-wide ceilings: the MAX_DEVICES buckets written to most recently, the MAX_MEMORY_PEOPLE people remembered
// most recently, the first MAX_STORY story marks in order after any that give way (STORY_GIVES_WAY; marks are never
// otherwise dropped by play: markStory stops at the ceiling). Ties go by id, so a join gives the same ledger in either order.
function capLedger(ledger) {
  let { devices, memories, story } = ledger;
  const ids = Object.keys(devices);
  if (ids.length > MAX_DEVICES) {
    const kept = ids.sort((a, b) => devices[b].at - devices[a].at || latestDay(devices[b]) - latestDay(devices[a]) || (a < b ? -1 : 1)).slice(0, MAX_DEVICES).sort();
    devices = Object.fromEntries(kept.map((id) => [id, devices[id]]));
  }
  const people = Object.keys(memories);
  if (people.length > MAX_MEMORY_PEOPLE) {
    const lastAt = (person) => memories[person].reduce((max, e) => Math.max(max, e[3]), 0);
    const kept = people.sort((a, b) => lastAt(b) - lastAt(a) || (a < b ? -1 : 1)).slice(0, MAX_MEMORY_PEOPLE).sort();
    memories = Object.fromEntries(kept.map((person) => [person, memories[person]]));
  }
  if (story.length > MAX_STORY) {
    // Marks that give way go first (the oldest day first, as markStory), then the list is cut in order.
    const drop = new Set(givingWay(story).slice(0, story.length - MAX_STORY));
    story = story.filter((_, i) => !drop.has(i)).slice(0, MAX_STORY);
  }
  return { ...ledger, devices, memories, story };
}

// --- Reading ---
// Every reader treats a ledger it cannot read (a newer format, or not a ledger at all) as empty.

// How often a kind of fact happened, optionally only about one subject, summed over every device:
// { count, days, first, last } with first and last as day keys (null when it never happened).
// `days` is days per subject, once per day however many devices it was played on: a recent day counted on two devices is
// one day. A folded month or lifetime total cannot say which days it covered, so for those the device with the most
// days is taken (never more than the truth; at most a little less, for a player who split one month across devices).
export function totals(ledger, kindId, subject) {
  const kind = factKind(kindId);
  const out = { count: 0, days: 0, first: null, last: null };
  if (!kind || !readable(ledger)) return out;
  let first = Infinity;
  let last = -Infinity;
  const recentDays = new Set(); // "name|day"
  const monthDays = new Map(); // "name|month" -> the most days any device counted
  const lifeDays = new Map(); // name -> the most days any device counted
  const take = (count, f, l) => {
    out.count += count;
    first = Math.min(first, f);
    last = Math.max(last, l);
  };
  const most = (map, key, days) => map.set(key, Math.max(map.get(key) || 0, days));
  for (const bucket of Object.values(ledger.devices)) {
    const match = (s) => subject === undefined || bucket.names[s] === String(subject);
    for (const [d, k, s, c] of bucket.recent) {
      if (k !== kind.code || !match(s)) continue;
      take(c, d, d);
      recentDays.add(`${bucket.names[s]}|${d}`);
    }
    for (const [m, k, s, c, days, f, l] of bucket.months) {
      if (k !== kind.code || !match(s)) continue;
      take(c, f, l);
      most(monthDays, `${bucket.names[s]}|${m}`, days);
    }
    for (const [k, s, c, days, f, l] of bucket.life) {
      if (k !== kind.code || !match(s)) continue;
      take(c, f, l);
      most(lifeDays, bucket.names[s], days);
    }
  }
  out.days = recentDays.size + [...monthDays.values()].reduce((a, b) => a + b, 0) + [...lifeDays.values()].reduce((a, b) => a + b, 0);
  if (out.count > 0) {
    out.first = dayKeyOf(first);
    out.last = dayKeyOf(last);
  }
  return out;
}

// Every subject a kind of fact has been about, with its totals: for "everyone the player has talked to".
export function subjectsOf(ledger, kindId) {
  const kind = factKind(kindId);
  if (!kind || !readable(ledger)) return [];
  const names = new Set();
  for (const bucket of Object.values(ledger.devices)) {
    const rows = [...bucket.recent.map((r) => [r[1], r[2]]), ...bucket.months.map((r) => [r[1], r[2]]), ...bucket.life.map((r) => [r[0], r[1]])];
    for (const [k, s] of rows) if (k === kind.code) names.add(bucket.names[s]);
  }
  return [...names].sort().map((name) => ({ subject: name, ...totals(ledger, kindId, name) }));
}

// A person's remembered choices, oldest first.
export function memoriesOf(ledger, person) {
  if (!readable(ledger)) return [];
  return (ledger.memories?.[person] || []).map(([day, quest, choice]) => ({ day: dayKeyOf(day), quest, choice }));
}

export function hasStory(ledger, key) {
  return readable(ledger) && Array.isArray(ledger.story) && ledger.story.includes(key);
}

// --- Cleaning what was stored ---

const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const list = (value) => (Array.isArray(value) ? value : []);

// A stored bucket made safe: wrong types become empty, rows that do not fit their shape or limits are dropped,
// duplicate names are folded into one, and duplicate rows keep the larger count (as a join would).
function cleanBucket(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const names = list(raw.names).map((n) => String(n));
  const known = (k) => whole(k, 1e6) && factKindOf(k) !== null;
  const name = (s) => (whole(s, names.length - 1) ? names[s] : null);
  const named = { at: Number.isFinite(raw.at) && raw.at > 0 ? raw.at : 0, fold: whole(raw.fold, MAX_DAY) ? raw.fold : 0, recent: [], months: [], life: [] };
  for (const r of list(raw.recent)) {
    if (Array.isArray(r) && r.length === 4 && whole(r[0], MAX_DAY) && known(r[1]) && name(r[2]) !== null && whole(r[3], MAX_COUNT) && r[3] > 0)
      named.recent.push([r[0], r[1], name(r[2]), r[3]]);
  }
  for (const r of list(raw.months)) {
    if (Array.isArray(r) && r.length === 7 && whole(r[0], MAX_DAY) && known(r[1]) && name(r[2]) !== null && whole(r[3], MAX_COUNT) && whole(r[4], MAX_DAY) && whole(r[5], MAX_DAY) && whole(r[6], MAX_DAY) && r[5] <= r[6])
      named.months.push([r[0], r[1], name(r[2]), r[3], r[4], r[5], r[6]]);
  }
  for (const r of list(raw.life)) {
    if (Array.isArray(r) && r.length === 6 && known(r[0]) && name(r[1]) !== null && whole(r[2], MAX_COUNT) && whole(r[3], MAX_DAY) && whole(r[4], MAX_DAY) && whole(r[5], MAX_DAY) && r[4] <= r[5])
      named.life.push([r[0], name(r[1]), r[2], r[3], r[4], r[5]]);
  }
  const recent = new Map();
  const months = new Map();
  const life = new Map();
  for (const row of named.recent) addInto(recent, key3(row[0], row[1], row[2]), row, 3, "max");
  for (const row of named.months) addInto(months, key3(row[0], row[1], row[2]), row, 3, "max");
  for (const row of named.life) addInto(life, key3(row[0], row[1]), row, 2, "max");
  return fromNamed({ at: named.at, fold: named.fold, recent: [...recent.values()], months: [...months.values()], life: [...life.values()] });
}

// A ledger read from storage, made safe: anything malformed is dropped rather than trusted, and nothing in it can
// make a read throw. A ledger from a newer format is returned as it is (never written, and read as empty) if it is
// plain JSON within NEWER_RECORD_BYTES, and dropped otherwise.
export function sanitizeLedger(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyLedger();
  if (Number.isInteger(raw.v) && raw.v > LEDGER_FORMAT) return keepNewer(raw) || emptyLedger();
  const out = emptyLedger();
  const devices = raw.devices && typeof raw.devices === "object" && !Array.isArray(raw.devices) ? raw.devices : {};
  for (const [id, bucket] of Object.entries(devices)) {
    const clean = cleanBucket(bucket);
    if (clean && /^[A-Za-z0-9_-]{1,64}$/.test(id)) out.devices[id] = clean;
  }
  const memories = raw.memories && typeof raw.memories === "object" && !Array.isArray(raw.memories) ? raw.memories : {};
  for (const [person, entries] of Object.entries(memories)) {
    const valid = list(entries)
      .filter((e) => Array.isArray(e) && e.length === 4 && whole(e[0], MAX_DAY) && Number.isFinite(e[3]) && e[3] >= 0)
      .map((e) => [e[0], String(e[1]), String(e[2]), e[3]]);
    if (valid.length) out.memories[String(person)] = mergeMemories([], valid);
  }
  out.story = [...new Set(list(raw.story).filter((k) => typeof k === "string" && k.length <= 120))].sort();
  return capLedger(out);
}

// One subject's counts day by day over the recent days the Ledger keeps (RECENT_DAYS), every device added up: for
// readers that care when, not only how often (Ministry Permits' Regard fades a coolness by the days since it,
// src/rpg/regard.js). Older days are folded and not given here. [{ day: <day number>, count }], oldest first.
export function recentDays(ledger, kindId, subject) {
  const kind = factKind(kindId);
  if (!kind || !readable(ledger)) return [];
  const byDay = new Map();
  for (const bucket of Object.values(ledger.devices)) {
    for (const [d, k, s, c] of bucket.recent) {
      if (k !== kind.code || bucket.names[s] !== String(subject)) continue;
      byDay.set(d, (byDay.get(d) || 0) + c);
    }
  }
  return [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([day, count]) => ({ day, count }));
}
