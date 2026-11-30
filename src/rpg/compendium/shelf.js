// What the Records Office shelf and the Census Book's contents show (docs/design/m7-compendium.md 9.3; the owner's
// choices, as built B11): the volumes, each filed or being counted, the next volume's day, and the monthly parts by
// number. Worked out from the player's progress each time; nothing stored. PURE.

import { hasStory } from "@/lib/ledger";
import { PACKS } from "@/lib/chapters/packs";
import { chapterMarkOf } from "@/lib/chapters/marks";
import { canStart, lettersOpenable } from "@/rpg/quests/engine";
import { isPlaying } from "@/rpg/runtime";
import { onePartAtATime } from "@/rpg/quests/runtime";
import { openingDay } from "@/rpg/compendium/form";
import { volumeState } from "@/rpg/compendium/engine";
import { VOLUMES } from "@/rpg/compendium/volumes/index";

// The next day a volume may open (the second Saturday of March or September) on or after `day` ("YYYY-MM-DD").
export function nextOpening(day) {
  const year = Number(String(day).slice(0, 4)) || 2027;
  const days = [year, year + 1].flatMap((y) => [openingDay("blossom", y), openingDay("harvest", y)]).sort();
  return days.find((d) => d >= day) || null;
}

// The volumes on the shelf: [{ id, number, title, filed, filedOn, open, opensOn, done, of, chapters: [{ quest,
// province, done }], finale: { quest, title, done, open } }]. `defs`: id -> quest.
export function shelfOf(state, { volumes = VOLUMES, defs = () => null, day = "" } = {}) {
  const progress = state?.quests || {};
  // Every volume's quests, so a rule naming another volume (Volume Two's `opensWhen: { volume }`) reads its finale.
  const all = Object.fromEntries(
    volumes
      .flatMap((volume) => [...volume.chapters.map((c) => c.quest), ...volume.clues.map((c) => c.quest), volume.finale.quest])
      .map((id) => [id, defs(id)])
      .filter(([, q]) => q)
  );
  // A dated volume not yet read through can never open (form check A9): it stays off the shelf, and its day unnamed,
  // until its read-through is recorded (milestone 8: Volume Two is dark until then).
  return volumes.filter((volume) => !volume.opens || volume.readThrough).map((volume) => {
    const ids = [...volume.chapters.map((c) => c.quest), ...volume.clues.map((c) => c.quest), volume.finale.quest];
    const byId = Object.fromEntries(ids.map((id) => [id, all[id]]).filter(([, q]) => q));
    // `volumes`, so a volume that opens after another (Volume Two, `opensWhen: { volume }`) finds it (PR 3's note).
    const s = volumeState(volume, { progress, defs: all, ledger: state?.ledger, accepted: isPlaying(state), day, volumes });
    return {
      id: volume.id,
      number: volume.number,
      title: volume.title,
      filed: s.done,
      filedOn: s.doneOn,
      open: s.open,
      opensOn: s.opensOn,
      done: s.chapters.filter((c) => c.required && c.done).length,
      of: s.chapters.filter((c) => c.required).length,
      chapters: volume.chapters.map((c, i) => ({ quest: c.quest, province: c.province, done: s.chapters[i].done })),
      finale: { quest: volume.finale.quest, title: byId[volume.finale.quest]?.title || "", done: Boolean(progress[volume.finale.quest]?.done), open: s.finaleOpen },
    };
  });
}

// The place kept on the shelf for the next volume: { number, opensOn }. Its day is the next volume's own once its file
// is in VOLUMES; until then the place has no day (opensOn null), so the game never names a day it may not keep (AGENTS
// rule 8; planning doc rpg-gap-review-2026-11-22, 4). `nextOpening` is the schedule a file's own day keeps to.
export function nextPlace(shelf) {
  const unopened = shelf.find((v) => !v.open && !v.filed);
  if (unopened) return { number: unopened.number, opensOn: unopened.opensOn };
  return { number: shelf.length + 1, opensOn: null };
}

// The monthly parts by number (a pack's place in PACKS): [{ n, province, status }], status
//   counted   its chapter is counted (the mark is in the Ledger)
//   open      begun, on the Docket
//   letter    waiting in the pigeonhole: it can be begun now
//   later     waiting for its turn: another part is open, or the Docket is full
//   papers    its province is not open to the player yet
export function partsOf(state, { packs = PACKS, defs = () => null, ctx = {} } = {}) {
  const quests = state?.quests || {};
  return packs.map((pack, i) => {
    const id = `chapter-${pack.province}`;
    const n = i + 1;
    if (state?.ledger && hasStory(state.ledger, chapterMarkOf(pack.province))) return { n, province: pack.province, status: "counted" };
    if (quests[id] && !quests[id].done) return { n, province: pack.province, status: "open" };
    const quest = defs(id);
    if (quest && !quest.retired && canStart(quest, quests, ctx)) {
      // In the pigeonhole only while the Post Office would let it be opened now: the Docket has room and no other
      // part is open (the same rule questLetters keeps).
      const now = lettersOpenable(quests, [quest], { ...ctx, allow: onePartAtATime }).length > 0;
      return { n, province: pack.province, status: now ? "letter" : "later" };
    }
    return { n, province: pack.province, status: typeof ctx.open === "function" && ctx.open(pack.province) ? "later" : "papers" };
  });
}
