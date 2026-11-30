// The owner's desk, Shop: the Home & Garden catalogue check (owner, 2026-11-23). The people, terrain and companion
// checks' sibling: a button asks Polyfork's published catalogue for garden pieces, plants and things that could grow as
// an Odd Seed, and files each one nobody has seen as a pending candidate. PURE: catalogue facts and the desk's marks in,
// candidates and outbox lines out. A candidate's own code is never run in the owner's signed-in session.
//
// The rules a candidate is held to (docs/design/home-garden-counter.md): a real Polyfork model, garden-sized, nothing from
// the Día de Muertos kit, nothing that reads as money, a weapon or the macabre, and nothing the game already has. The
// desk proposes a role from the title (a furnishing, a plant, or an Odd Seed); the owner's eyes decide.
//
// A decision is a DeskMark of kind "homegarden" (key the asset id; status "pending", "approved" or "declined"; data
// { title, kit, size, colourways, role, season }). An approval writes one CATALOGUES line: a piece joins only by a
// reviewed branch, with its colourways read from Polyfork's presets, its growth or fit set, and its words written.

import { HOME_PIECES, PLANTS } from "@/game/home-layout";
import { plainTitle } from "@/lib/desk-companions";

export const MAX_NEW_HOME = 12;
// Metres, the longest side: past this it does not fit a garden (the greenhouse, at about 4, is the largest piece).
export const HOME_SIZE = 6;
export const ASSET_ID = /^[a-z0-9-]{3,80}$/;
export const HOME_ROLES = Object.freeze(["furnishing", "plant", "odd"]);
const SEASONS = ["frost", "blossom", "summer", "harvest"];

// What the button asks Polyfork for: props, by the words a garden piece, a plant or an Odd Seed is likely to carry.
export const HOME_QUERIES = Object.freeze([
  "garden", "backyard", "yard", "patio", "porch", "lawn", "planter", "fence", "bench", "parasol", "hammock", "swing",
  "plant", "flower", "bush", "shrub", "crop", "vegetable", "fruit", "herb", "fern", "grass", "cactus", "tree",
  "candy", "sweet", "toy", "duck", "ball", "crystal", "gem", "mushroom", "snowman", "lantern", "ornament",
]);

// Kits whose pieces are never sold here (the owner's rules): the Día de Muertos kit's signifiers.
const BLOCKED_KITS = ["dia-de-muertos"];
// Words in a title that rule a piece out by name: money (a coin would read as the game's own), weapons, the macabre,
// and the buildings and vehicles no garden holds.
const RULED_OUT = [
  "coin", "coins", "gold", "hoard", "treasure", "money", "cash",
  "sword", "dagger", "axe", "gun", "rifle", "cannon", "cannonball", "bomb", "spear", "bow", "arrow", "flail", "gauntlet",
  "grave", "skull", "skeleton", "crypt", "coffin", "tomb", "cemetery", "bone", "bones", "blood", "corpse", "altar",
  "dragon", "egg", "nest",
  "house", "hotel", "church", "station", "tower", "shop", "store", "building", "car", "truck", "bus", "train", "boat",
];
const PLANT_WORDS = ["plant", "flower", "bush", "shrub", "crop", "vegetable", "fruit", "herb", "fern", "grass", "cactus", "tree", "sapling", "bloom", "daisy", "rose", "tulip", "lily", "reed", "vine", "moss", "berry"];
const ODD_WORDS = ["candy", "cane", "lollipop", "cupcake", "donut", "doughnut", "ice", "cream", "sweet", "toy", "duck", "ball", "crystal", "gem", "geode", "mushroom", "toadstool", "puffball", "snowman", "present", "gift", "ornament", "bauble", "balloon"];
const SEASON_WORDS = {
  frost: ["snow", "snowman", "frost", "winter", "christmas", "ornament", "bauble", "present", "candy", "cane", "ice"],
  blossom: ["spring", "blossom", "tulip", "daisy", "lollipop", "cupcake", "toadstool", "mushroom"],
  summer: ["summer", "beach", "pool", "duck", "ice", "cream", "parasol", "sun"],
  harvest: ["autumn", "harvest", "pumpkin", "crystal", "geode", "gem", "puffball", "halloween"],
};

const words = (title) => String(title || "").toLowerCase().split(/[^a-z-]+/).flatMap((word) => [word, ...word.split("-")]).filter(Boolean);

export const ruledOutHome = (title, kit = "") => BLOCKED_KITS.some((k) => String(kit || "").startsWith(k)) || words(title).some((word) => RULED_OUT.includes(word));

// The role the desk proposes from the title: an Odd Seed if it reads as a thing that should not grow, a plant if it
// reads as one, a furnishing otherwise.
export function proposedRole(title) {
  const ws = words(title);
  if (ws.some((w) => ODD_WORDS.includes(w)) && !ws.some((w) => PLANT_WORDS.includes(w))) return "odd";
  if (ws.some((w) => PLANT_WORDS.includes(w))) return "plant";
  return "furnishing";
}

// The season an Odd Seed would sell in (its festival's), from the title, or "" when the title does not say.
export function proposedSeason(title) {
  const ws = words(title);
  return SEASONS.find((season) => ws.some((w) => SEASON_WORDS[season].includes(w))) || "";
}

// Every Polyfork model the garden already uses: its pieces' and its plants' (and what a plant grows into).
export function homeAssets(pieces = HOME_PIECES, plants = PLANTS) {
  const out = new Set();
  for (const piece of Object.values(pieces)) {
    if (typeof piece?.asset === "string") out.add(piece.asset);
    for (const part of piece?.parts || []) if (typeof part?.asset === "string") out.add(part.asset);
  }
  for (const plant of Object.values(plants)) {
    if (typeof plant?.asset === "string") out.add(plant.asset);
    if (typeof plant?.produce === "string") out.add(plant.produce);
  }
  return out;
}

// Props the game might use from Polyfork's answer: [{ id, title, kit, size, colourways }]. The wrapper has varied.
export function homeFromCatalogue(payload) {
  const list = Array.isArray(payload) ? payload : payload?.assets || payload?.items || payload?.results || payload?.data || [];
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const entry of list) {
    const id = String(entry?.id || entry?.slug || "");
    if (!ASSET_ID.test(id) || entry?.free === false) continue;
    const cls = String(entry?.class || "prop");
    if (cls !== "prop" && cls !== "ultra") continue;
    const title = plainTitle(entry?.title || entry?.name || id, 60) || id;
    const kit = ASSET_ID.test(String(entry?.kit || "")) ? String(entry.kit) : "";
    const sides = ["x", "y", "z"].map((axis) => Number(entry?.size_m?.[axis])).filter((n) => Number.isFinite(n) && n > 0);
    const size = sides.length ? Math.round(Math.max(...sides) * 100) / 100 : null;
    out.push({ id, title, kit, size });
  }
  return out;
}

// Which catalogue props become pending candidates: not ruled out, not in the game, not already marked, not too big; at
// most MAX_NEW_HOME a press. Each gets the role and season the desk proposes.
export function newHomeCandidates(found, marks, known = homeAssets()) {
  const out = [];
  const seen = new Set();
  for (const body of found) {
    if (seen.has(body.id) || known.has(body.id) || marks.some((mark) => mark.kind === "homegarden" && mark.key === body.id)) continue;
    if (ruledOutHome(body.title, body.kit) || (typeof body.size === "number" && body.size > HOME_SIZE)) continue;
    seen.add(body.id);
    const role = proposedRole(body.title);
    out.push({ ...body, role, season: role === "odd" ? proposedSeason(body.title) : "" });
    if (out.length >= MAX_NEW_HOME) break;
  }
  return out;
}

// The rules a card shows as ticks, from the facts only.
export function homeChecks(data) {
  const size = typeof data?.size === "number" && data.size > 0 && data.size <= HOME_SIZE;
  const allowed = !ruledOutHome(data?.title, data?.kit);
  return { size, allowed, ok: size && allowed };
}

// A stored approval, checked again: { role, season } or null (an Odd Seed needs its festival's season).
export function cleanHomeApproval(data) {
  if (!HOME_ROLES.includes(data?.role)) return null;
  if (data.role === "odd") return SEASONS.includes(data.season) ? { role: "odd", season: data.season } : null;
  return { role: data.role, season: "" };
}

const text = (value) => JSON.stringify(String(value));

// Every approved piece the code should hold (the outbox's CATALOGUES heading), each knowing whether it does.
export function homeDecisions(marks, known = homeAssets()) {
  const out = [];
  for (const mark of marks) {
    if (mark.kind !== "homegarden" || mark.status !== "approved" || !ASSET_ID.test(mark.key)) continue;
    const approval = cleanHomeApproval(mark.data);
    if (!approval) continue;
    const title = plainTitle(mark.data.title) || mark.key;
    const as = approval.role === "odd" ? `an Odd Seed for ${approval.season}` : `a ${approval.role}`;
    out.push({
      id: `homegarden:${mark.key}`,
      heading: "CATALOGUES",
      label: title,
      month: "",
      landed: known.has(mark.key),
      lines: [`- Home & Garden: approved, not yet in the game: Polyfork asset ${text(mark.key)} (third-party title ${text(title)}) as ${as}. Add it on its own branch: its colourways from Polyfork's presets, its fit and growth set, its words written (docs/design/home-garden-counter.md).`],
    });
  }
  return out;
}

// How many candidates wait on the owner.
export const waitingHome = (marks) => marks.filter((mark) => mark.kind === "homegarden" && mark.status === "pending");
