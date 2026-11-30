// Looks on the owner's desk (docs/owners-desk.md, section 9): every hand-made place a player walks round, whether the
// owner has approved how it looks, and whether it has changed since. PURE: no network, no storage, no 3D.
//
// An approval is tied to a fingerprint of the place's own data, so editing its file after the owner said yes brings
// it back to the desk by itself; nobody has to remember to ask again. The mark (DeskMark, kind "look", keyed by the
// place) keeps the fingerprint and a short summary of what the place held then, so the desk can say what changed in
// words, by kind of thing, not by line of code.

import { DISTRICTS, FAIRS, ownDistrict } from "@/game/district-layout";
import { provinceShortName } from "@/lib/world";

export const LOOK_STATES = ["changed", "needs", "fresh", "approved"];
export const LOOK_NOTE_MAX = 280;

// Every place with a look of its own: the hand-made districts, then each season's fair (the field is the same every
// year, so the fair is looked at once, as this year's).
export function lookPlaces(year) {
  const districts = Object.keys(DISTRICTS).map((id) => ({ id, kind: "district", district: DISTRICTS[id] }));
  const fairs = Object.keys(FAIRS).map((season) => ({ id: `${season}-fair`, kind: "fair", district: ownDistrict(`${season}-fair-${year}`) }));
  return [...districts, ...fairs].map((place) => ({ ...place, name: provinceShortName(place.district.id) || place.id }));
}

// The parts of a place that are its look. Who lives there is not: the cast is dealt per year and reviewed with the
// province, and a fair's people change every year while its field does not.
const NOT_THE_LOOK = new Set(["id", "residents", "people", "creatures", "seed", "name"]);

function stable(value, top = true) {
  if (Array.isArray(value)) return `[${value.map((item) => stable(item, false)).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .filter((key) => !(top && NOT_THE_LOOK.has(key)) && value[key] !== undefined && typeof value[key] !== "function")
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable(value[key], false)}`)
      .join(",")}}`;
  }
  if (typeof value === "number") return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "null";
  return JSON.stringify(value ?? null);
}

// FNV-1a, 32 bits, as hex: enough to tell one version of a file's data from the next.
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export const lookPrint = (district) => hash(stable(district));

const COLOURS = ["ground", "surround", "path", "sky", "wet"];
const HEX = /^#[0-9a-f]{6}$/i;

// What a place holds, in a few numbers and names, small enough to keep in its mark.
export function lookSummary(district) {
  const props = {};
  for (const prop of district.props || []) if (prop?.asset) props[prop.asset] = (props[prop.asset] || 0) + 1;
  const colours = {};
  for (const key of COLOURS) {
    const value = key === "ground" ? district.ground : district.look?.[key];
    if (typeof value === "string" && HEX.test(value)) colours[key] = value.toUpperCase();
  }
  return {
    buildings: (district.buildings || []).map((building) => String(building.id || "")).filter(Boolean).sort(),
    streets: (district.streets || []).length,
    features: (district.features || []).length,
    gates: (district.gates || []).length,
    props,
    colours,
  };
}

const ASSET_NAME = /^([a-z0-9-]+?)-[0-9a-f]{6}$/;
const assetName = (asset) => (ASSET_NAME.exec(asset)?.[1] || asset).replace(/-/g, " ");

// What changed between two summaries, as [{ kind, key, vars }] for the desk to put into words. Unchanged parts say
// nothing. A summary from a mark is cleaned first (cleanSummary), so nothing a stored row says reaches the page raw.
export function lookChanges(before, after) {
  if (!before) return [];
  const out = [];
  const colours = COLOURS.filter((key) => (before.colours[key] || "") !== (after.colours[key] || ""));
  if (colours.length) out.push({ kind: "colours", key: "deskLookColours", vars: { list: colours.join(", ") } });
  const added = [];
  const removed = [];
  for (const asset of new Set([...Object.keys(before.props), ...Object.keys(after.props)])) {
    const diff = (after.props[asset] || 0) - (before.props[asset] || 0);
    if (diff > 0) added.push(`${diff} ${assetName(asset)}`);
    if (diff < 0) removed.push(`${-diff} ${assetName(asset)}`);
  }
  if (added.length) out.push({ kind: "added", key: "deskLookAdded", vars: { list: added.slice(0, 6).join(", ") + (added.length > 6 ? ", …" : "") } });
  if (removed.length) out.push({ kind: "removed", key: "deskLookRemoved", vars: { list: removed.slice(0, 6).join(", ") + (removed.length > 6 ? ", …" : "") } });
  const gone = before.buildings.filter((id) => !after.buildings.includes(id));
  const fresh = after.buildings.filter((id) => !before.buildings.includes(id));
  if (gone.length || fresh.length) out.push({ kind: "buildings", key: "deskLookBuildings", vars: { added: fresh.length, removed: gone.length } });
  if (before.streets !== after.streets || before.features !== after.features || before.gates !== after.gates) out.push({ kind: "layout", key: "deskLookLayout", vars: {} });
  if (!out.length) out.push({ kind: "moved", key: "deskLookMoved", vars: {} });
  return out;
}

const count = (value) => (Number.isInteger(value) && value >= 0 && value < 10000 ? value : 0);
const ID = /^[a-z0-9-]{1,60}$/;

// A summary read back from a mark: only the shapes lookSummary writes, everything else dropped.
export function cleanSummary(raw) {
  if (!raw || typeof raw !== "object") return null;
  const props = {};
  for (const [asset, n] of Object.entries(raw.props || {}).slice(0, 400)) if (ID.test(asset) && count(n)) props[asset] = count(n);
  const colours = {};
  for (const key of COLOURS) if (typeof raw.colours?.[key] === "string" && HEX.test(raw.colours[key])) colours[key] = raw.colours[key].toUpperCase();
  return {
    buildings: (Array.isArray(raw.buildings) ? raw.buildings : []).filter((id) => typeof id === "string" && ID.test(id)).slice(0, 200),
    streets: count(raw.streets),
    features: count(raw.features),
    gates: count(raw.gates),
    props,
    colours,
  };
}

const PRINT = /^[0-9a-f]{8}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const cleanNote = (text) =>
  Array.from(String(text || ""), (ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, LOOK_NOTE_MAX);

// Each place with its state:
//   approved  the owner said yes to exactly this version
//   changed   the owner said yes to an earlier version; `changes` says what is different
//   needs     the owner asked for work, with a note; `changes` says what has moved since, if anything
//   fresh     never looked at
// Sorted the way the desk shows them: changed, needs, fresh, approved; by name within each.
export function lookStates(places, marks) {
  const rows = places.map((place) => {
    const print = lookPrint(place.district);
    const summary = lookSummary(place.district);
    const mark = marks.find((row) => row.kind === "look" && row.key === place.id);
    const data = mark?.data || {};
    const markPrint = PRINT.test(data.print) ? data.print : "";
    const day = DAY.test(data.day) ? data.day : "";
    const note = cleanNote(data.note);
    const before = cleanSummary(data.summary);
    let state = "fresh";
    if (mark?.status === "approved") state = markPrint === print ? "approved" : "changed";
    else if (mark?.status === "needs") state = "needs";
    const changes = markPrint && markPrint !== print ? lookChanges(before, summary) : [];
    return { ...place, print, summary, state, day, note, changes, sinceNote: state === "needs" && changes.length > 0 };
  });
  const rank = (row) => LOOK_STATES.indexOf(row.state);
  return rows.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

// The mark the owner's decision writes: approve, or ask for work with a note.
export function lookMark(row, status, note, day) {
  if (status !== "approved" && status !== "needs") throw new Error(`a look is approved or needs work, not ${status}`);
  return { kind: "look", key: row.id, status, data: { print: row.print, summary: row.summary, day, note: status === "needs" ? cleanNote(note) : "" } };
}

// Counts by state, for the tiles, the rail and the month's checklist.
export function lookCounts(rows) {
  const counts = { changed: 0, needs: 0, fresh: 0, approved: 0 };
  for (const row of rows) counts[row.state] += 1;
  return { ...counts, waiting: counts.changed + counts.needs + counts.fresh };
}

// The notes still asking for work, as one message for a fixing session. A note is the owner's own words.
export function looksMessage(rows) {
  const needs = rows.filter((row) => row.state === "needs");
  if (!needs.length) return "";
  return [
    "Looks to fix in Puttlandia, from the owner's desk. Change only what each note asks, nothing else in the place.",
    "Where each place is: src/game/districts/ (its file), or src/game/district-layout.js for the list.",
    "",
    ...needs.map((row) => `- ${row.name} (${row.district.id}): ${row.note || "needs work, no note"}`),
    "",
    "Then run npm run lint and the district tests (npx vitest run tests/district), and show the place from above and at eye height.",
  ].join("\n");
}
