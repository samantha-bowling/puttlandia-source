import { PACKS } from "@/lib/chapters/packs";
import { chapterMarkOf } from "@/lib/chapters/marks";
import { isPlaying } from "@/rpg/runtime";
import { friendships, trackOf } from "@/rpg/tracks";
import { KNACKS } from "@/rpg/moments";
import { LANDMARKS } from "@/lib/game-data/landmarks";

// The Census Book (docs/rpg-design.md 5.4 and section 10, step 2.9): the long record. Its first page is the
// Enumerator's own (the knacks the narrator has noticed, owner 2026-11-13); then a folio per place, in the order the
// player came to know it, with the people counted there and where each friendship stands, and the day the place
// counted the player (its chapter's mark). Pure: src/rpg/ui/Census.jsx shows it.

export const PUTTINGTON = "puttington";

// The chapter marks that count the player in a place (quests/data.js, finish.mark).
export const COUNTED_BY_MARK = Object.freeze({
  "volume-one:prologue": PUTTINGTON,
  "volume-one:atoll": "pink-beak-atoll",
  "volume-one:fondant": "fondant-hills",
  "volume-one:canton": "windmill-canton",
  "volume-one:dairy": "lunar-dairy",
  // Milestone 7: each dealt chapter's mark counts its province (src/lib/chapters/marks.js, one list for all readers).
  ...Object.fromEntries(PACKS.map((pack) => [chapterMarkOf(pack.province), pack.province])),
});

// The founding provinces (docs/design/m4-volume-one.md 2.2, 10; owner, 2026-11-17: in the Census from the start):
// each has a folio from the prologue's end, blank until counted, naming whom to ask; its chapter's lead for the Leads
// page; P.'s pencilled count once it is counted; and where its chapter's choices are kept.
export const FOUNDING = Object.freeze([
  Object.freeze({ place: "pink-beak-atoll", quest: "atoll", greeter: "local:pink-beak-atoll:beach-warden", lead: "censusLeadAtoll", note: "censusPNote_pink_beak_atoll", chose: Object.freeze([["bring", "atoll"]]) }),
  Object.freeze({ place: "fondant-hills", quest: "fondant", greeter: "local:fondant-hills:village-crier", lead: "censusLeadFondant", note: "censusPNote_fondant_hills", chose: Object.freeze([["verdict", "fondant"]]) }),
  Object.freeze({ place: "windmill-canton", quest: "canton", greeter: "local:windmill-canton:lock-keeper", lead: "censusLeadCanton", note: "censusPNote_windmill_canton", chose: Object.freeze([["who", "canton"], ["turned", "canton"]]) }),
  Object.freeze({ place: "lunar-dairy", quest: "dairy", greeter: "local:lunar-dairy:moonwalk-guide", lead: "censusLeadDairy", note: "censusPNote_lunar_dairy", chose: Object.freeze([["verse", "dairy"]]) }),
]);
const FILED = "volume-one:filed";

// A choice kept, as the Clerk writes it in the margin: a string key, and for a line the player chose (the twelfth
// verse) the words chosen. Null for a choice this copy's quest does not offer.
const MARGIN_LINE = Object.freeze({ verse: true });
function marginOf(prefix, step, choice, quest) {
  const option = quest?.steps?.find((s) => s.id === step)?.choices?.find((c) => c.id === choice);
  if (!option) return null;
  return MARGIN_LINE[step] ? { key: `censusChose_${prefix}`, line: option.key } : { key: `censusChose_${prefix}_${choice}` };
}

// Where a person is counted: a province's locals by their key ("local:<province>:<who>"), the town's keepers, walkers,
// residents and households in Puttington. Anyone else (a key this copy does not know) is not counted.
export function placeOf(key) {
  const text = String(key || "");
  const local = /^local:([a-z0-9-]+):/.exec(text);
  if (local) return local[1];
  // A founding champion (milestone 7) is counted in their province.
  const champion = /^champion:([a-z0-9-]+)$/.exec(text);
  if (champion) return champion[1];
  return /^(keeper|walker|resident|home):/.test(text) ? PUTTINGTON : null;
}

// { knacks: [{ knack, step }], folios: [{ place, counted, people: [{ key, step }] }] } or null before the yes.
export function censusOf(state, { defs } = {}) {
  if (!isPlaying(state) || !state?.ledger) return null;
  const knacks = KNACKS.map((knack) => ({ knack, step: trackOf(state.ledger, knack).step })).filter((entry) => entry.step > 0);
  const folios = new Map();
  const folio = (place) => {
    if (!folios.has(place)) folios.set(place, { place, counted: "", people: [] });
    return folios.get(place);
  };
  // The places the player was counted in, by the day, first.
  const done = Object.entries(state.quests || {}).filter(([, entry]) => entry?.done);
  done.sort(([, a], [, b]) => a.done.localeCompare(b.done));
  for (const [id, entry] of done) {
    const place = COUNTED_BY_MARK[defs?.(id)?.finish?.mark];
    if (place) folio(place).counted = entry.done;
  }
  // Then the people known: every friendship begun, in the place they belong to.
  for (const entry of friendships(state.ledger)) {
    const place = placeOf(entry.key);
    if (place) folio(place).people.push({ key: entry.key, step: entry.step });
  }
  // A founding province's custom, once played, has its strip on the province's page (step 3.8), so the page is there.
  for (const [place, custom] of Object.entries(state.customs || {})) if (custom?.n > 0) folio(place);
  // The founding provinces, all four, once the prologue is done: a blank page names whom to ask (milestone 4).
  const begun = Boolean(state.quests?.prologue?.done);
  const leads = [];
  for (const found of FOUNDING) {
    const entry = state.quests?.[found.quest];
    if (!begun && !folios.has(found.place)) continue;
    const page = folio(found.place);
    page.founding = true;
    // Whom to ask only until the chapter is under way (past its first step, the hello: a chapter can be started for the
    // player before they have met anyone); then the page is being counted, and the Docket has the next step
    // (milestone 4's review, M4-04).
    if (!page.counted && entry && !entry.done && entry.s > 0) page.underway = true;
    else if (!page.counted) page.ask = found.greeter;
    else page.note = found.note;
    // The chapter's choices, as the Clerk keeps them in the margin.
    const quest = defs?.(found.quest);
    page.chose = found.chose.map(([step, prefix]) => marginOf(prefix, step, entry?.c?.[step], quest)).filter(Boolean);
    leads.push({ key: found.lead, found: Boolean(entry?.done) });
  }
  for (const f of folios.values()) f.people.sort((a, b) => b.step - a.step || a.key.localeCompare(b.key));
  // Puttington, where it began, always opens the book; then the places counted, by the day; then the founding pages
  // still blank, in their order.
  const order = (f) => (f.place === PUTTINGTON ? 0 : f.counted ? 1 : f.founding ? 3 : 2);
  const founding = FOUNDING.map((f) => f.place);
  const list = [...folios.values()];
  list.sort((a, b) => order(a) - order(b) || (order(a) === 1 ? a.counted.localeCompare(b.counted) : order(a) === 3 ? founding.indexOf(a.place) - founding.indexOf(b.place) : 0));
  // Volume One filed (the finale's mark): the first page restored, the Leads filed, the last page.
  const finale = state.quests?.finale;
  const filed = finale?.done ? finale.done : "";
  const first = filed ? defs?.("finale")?.steps?.find((s) => s.id === "gate")?.choices?.find((c) => c.id === finale.c?.gate)?.key || null : null;
  const anyLead = leads.some((lead) => lead.found);
  return { knacks, folios: list, leads: anyLead ? leads : [], filed, firstWords: first, filedMark: filed ? FILED : null };
}

// The founding provinces whose chapter is not begun, once the prologue is done (milestone 4, 2.2): the map's slip on
// their card, and the Docket's quiet line, point to them. Pure.
export function waitingFounding(state) {
  if (!state?.quests?.prologue?.done) return [];
  return FOUNDING.filter((found) => !state.quests[found.quest]).map((found) => ({ place: found.place, quest: found.quest, greeter: found.greeter }));
}

// A folio's pen sketch (owner, 2026-11-24, layout A): the place's landmark drawn in ink (public/sketches/<place>.webp,
// made by `npm run model:pictures -- sketches` from the model the world draws), with a line in pencil under it saying
// where it was drawn from (censusSketch_<place>). Puttington's is the Records Office's clock tower. A place with no
// landmark has no sketch.
const SKETCHED = new Set([PUTTINGTON, ...Object.keys(LANDMARKS)]);
export function sketchOf(place) {
  if (!SKETCHED.has(place)) return null;
  return { src: `/sketches/${place}.webp`, caption: `censusSketch_${place.replace(/-/g, "_")}` };
}

// A province's plate in the Provincial Almanack (owner, 2026-12-01): its own district drawn as an engraving
// (public/almanac/<place>.webp, made by `npm run almanac:plates`) with its landmark's sketch in front. A season's fair
// is the season's id (`summer-fair-2027`) and shares one plate across its years. Null where there is none (Puttington
// has no Almanack page): the page keeps its woodcut.
export function plateOf(provinceId) {
  const id = String(provinceId || "");
  const place = /^[a-z]+-fair-\d{4}$/.test(id) ? id.replace(/-\d{4}$/, "") : id;
  if (place === PUTTINGTON || !Object.hasOwn(LANDMARKS, place)) return null;
  return { plate: `/almanac/${place}.webp`, sketch: sketchOf(place).src };
}
