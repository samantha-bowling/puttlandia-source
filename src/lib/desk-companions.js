// The owner's desk: People, Companions (milestone 6, step 6.12; docs/design/m6-companions-conversations-desk.md 4.5).
// The citizens' check's sibling. PURE: Polyfork's published catalogue facts and the desk's marks in, candidates and
// outbox lines out. A candidate's own code is never run in the owner's signed-in session: only its catalogue facts.
//
// The Companion Contract's rule 1 (docs/companions.md): a home animal, a Provincial exception approved in a province's
// spirit, or a fantasy creature for the Royal tier; never insects, horses or ponies, wild predators, or a province's
// scenery. The scan skips what rule 1 plainly rules out by name and anything already in the game
// (src/lib/companion-kinds.js) or already decided; the owner's eyes decide the rest.
//
// A decision is a DeskMark of kind "companion" (key the asset id; status "pending", "approved" or "declined"; data
// { title, height, size, rigged, cls, tier, province }). An approval writes one CATALOGUES line and offers a companion
// brief (src/lib/desk-packs.js): a companion joins only by a reviewed branch, with its words written and read.

import { APPROVAL_TIERS, COMPANION_KINDS, kindByAsset } from "@/lib/companion-kinds";

export const MAX_NEW_COMPANIONS = 12;
export const COMPANION_SIZE = 2.6; // metres, the longest side: past this it is no companion, whatever its kind
export const ASSET_ID = /^[a-z0-9-]{3,80}$/;
const PROVINCE_ID = /^[a-z0-9-]{1,60}$/;

// Words in a title that rule 1 rules out outright: insects and their kin, horses and ponies, wild predators, and the
// sea's creatures (a district's fish are scenery). The owner still looks at everything that passes.
const NOT_COMPANIONS = [
  // insects and other creeping things
  "ant", "aphid", "bee", "honeybee", "bumblebee", "beetle", "dragonfly", "housefly", "bug", "butterfly", "caterpillar", "centipede", "firefly", "fly", "grasshopper", "ladybird",
  "mantis", "millipede", "moth", "skater", "slug", "spider", "orb-weaver", "tarantula", "wasp", "woodlouse", "worm", "earthworm", "arthropleura",
  // horses and ponies, and their kin
  "horse", "pony", "donkey", "mule", "burro", "zebra",
  // wild predators
  "bear", "wolf", "lion", "tiger", "shark", "crocodile", "barracuda", "tyrannosaurus", "velociraptor", "raptor", "rex",
  // the sea's creatures
  "fish", "eel", "jellyfish", "octopus", "shrimp", "anemone", "urchin", "starfish", "clam", "stingray", "dolphin", "wrasse",
  "chromis", "tang", "grouper", "goby", "angelfish", "firefish", "cardinalfish", "rabbitfish", "dragonet", "coelacanth", "gramma", "shoal", "plesiosaurus",
  // the macabre
  "ghoul", "crypt", "fiend", "flesh", "undead", "skeleton",
];
const FANTASY = ["dragon", "dragonling", "spectral", "crystal", "griffin", "unicorn", "phoenix", "wyvern"];

const words = (title) => String(title || "").toLowerCase().split(/[^a-z-]+/).flatMap((word) => [word, ...word.split("-")]).filter(Boolean);

// Whether rule 1 rules a title out by name.
export const ruledOut = (title) => words(title).some((word) => NOT_COMPANIONS.includes(word));

// The class the desk proposes from the title: "fantasy" or "home" (the owner can approve a home-looking kind as a
// Provincial exception).
export const proposedClass = (title) => (words(title).some((word) => FANTASY.includes(word)) ? "fantasy" : "home");

// Animals the game might use from Polyfork's answer: [{ id, title, height, size, rigged, cls }]. Only rigged, free
// creatures with no humanoid skeleton (Polyfork lists people under the same class). The wrapper has varied.
export function companionsFromCatalogue(payload) {
  const list = Array.isArray(payload) ? payload : payload?.assets || payload?.items || payload?.results || payload?.data || [];
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const entry of list) {
    const id = String(entry?.id || entry?.slug || "");
    if (!ASSET_ID.test(id) || entry?.free === false || entry?.has_rig !== true || entry?.has_skeleton !== false) continue;
    const title = plainTitle(entry?.title || entry?.name || id, 60) || id;
    const sides = ["x", "y", "z"].map((axis) => Number(entry?.size_m?.[axis])).filter((n) => Number.isFinite(n) && n > 0);
    const size = sides.length ? Math.round(Math.max(...sides) * 100) / 100 : null;
    const height = Number.isFinite(Number(entry?.size_m?.y)) ? Math.round(Number(entry.size_m.y) * 100) / 100 : null;
    out.push({ id, title, height, size, rigged: true, cls: proposedClass(title) });
  }
  return out;
}

// Which catalogue animals become pending candidates: not ruled out, not in the game, not already marked; at most
// MAX_NEW_COMPANIONS a press.
export function newCandidates(found, marks, kinds = COMPANION_KINDS) {
  const out = [];
  const seen = new Set();
  for (const body of found) {
    if (seen.has(body.id) || kindByAsset(body.id, kinds) || marks.some((mark) => mark.kind === "companion" && mark.key === body.id) || ruledOut(body.title)) continue;
    seen.add(body.id);
    out.push(body);
    if (out.length >= MAX_NEW_COMPANIONS) break;
  }
  return out;
}

// The contract's checks a card shows as ticks, from the facts only.
export function companionChecks(data) {
  const size = typeof data?.size === "number" && data.size > 0 && data.size <= COMPANION_SIZE;
  return { rigged: data?.rigged === true, size, allowed: !ruledOut(data?.title), ok: data?.rigged === true && size && !ruledOut(data?.title) };
}

// A third-party title as a plain name: letters, digits, spaces, hyphens and apostrophes only, on one line. Polyfork's
// titles reach the outbox and a prompt pack, which an agent acts on, so nothing but a name gets through.
export const plainTitle = (title, max = 40) => String(title || "").replace(/[^A-Za-z0-9 '-]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// A stored approval, checked again: { tier, province } or null.
export function cleanApproval(data) {
  if (!APPROVAL_TIERS.includes(data?.tier)) return null;
  if (data.tier === "provincial") return PROVINCE_ID.test(String(data.province || "")) ? { tier: "provincial", province: data.province } : null;
  return { tier: data.tier, province: "" };
}

const text = (value) => JSON.stringify(String(value));

// Every approved companion the code should hold (the outbox's CATALOGUES heading), each knowing whether it does.
export function companionDecisions(marks, kinds = COMPANION_KINDS) {
  const out = [];
  for (const mark of marks) {
    if (mark.kind !== "companion" || mark.status !== "approved" || !ASSET_ID.test(mark.key)) continue;
    const approval = cleanApproval(mark.data);
    if (!approval) continue;
    const title = plainTitle(mark.data.title) || mark.key;
    const where = approval.tier === "provincial" ? ` for the province ${text(approval.province)}` : "";
    out.push({
      id: `companion:${mark.key}`,
      heading: "CATALOGUES",
      label: title,
      month: "",
      landed: Boolean(kindByAsset(mark.key, kinds)),
      lines: [`- Companions: approved, not yet written: Polyfork asset ${text(mark.key)} (third-party title ${text(title)}) as ${approval.tier}${where}. Do not add it from this message: it joins through a companion brief from the desk (its words need writing and reading), on its own branch.`],
    });
  }
  return out;
}

// How many candidates wait on the owner.
export const waitingCompanions = (marks) => marks.filter((mark) => mark.kind === "companion" && mark.status === "pending");
