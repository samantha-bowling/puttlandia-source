// Volume One, The Census, in the volume form (docs/design/m7-compendium.md 5.2). It NAMES milestone 4's quests by id
// and changes none of them (src/rpg/quests/data.js, VOLUME_ONE), so nobody's progress moves: the volume is read from
// the quests' progress and the finale's own mark, `volume-one:filed` (R4).

import { VOLUME_ONE } from "@/rpg/quests/data";

const PROVINCE_OF = { atoll: "pink-beak-atoll", fondant: "fondant-hills", canton: "windmill-canton", dairy: "lunar-dairy" };

// Each chapter's trace, read by the Clerk at its last step and filed under "leads"; every one says "onward"
// (docs/volumes/volume-one.md 4, the clue map). Found when the chapter is done.
const TRACES = { atoll: "vo1A29", fondant: "vo1F31", canton: "vo1W27", dairy: "vo1L22" };

export default Object.freeze({
  id: "volume-one",
  number: 1,
  title: "cmpV1Title",
  question: "cmpV1Question",
  answer: "cmpV1Answer",
  feeling: "cmpV1Feeling",
  kind: "launch",
  // Open from the layer's release, for anyone who has said yes.
  opens: null,
  opensWhen: { accepted: true },
  cast: [
    { key: "keeper:records", role: "clerk" },
    { key: "keeper:post", role: "courier" },
  ],
  chapters: VOLUME_ONE.chapters.map((quest, i) => ({ quest, province: PROVINCE_OF[quest], required: true, beat: ["first", "middle", "middle", "last"][i] })),
  clues: VOLUME_ONE.chapters.map((quest) => ({ id: `trace-${quest}`, quest, step: "read", reveals: TRACES[quest], points: ["onward"] })),
  traceSlots: [],
  // Filing the Census needs the whole of it; any three traces turn the gatehouse's hint into a sign.
  finale: { quest: VOLUME_ONE.finale, opensWhen: { chapters: "all" }, hintWhen: { clues: 3 } },
  tentpole: null,
  afterwards: {
    title: "chdYouEnumerator",
    view: ["rpg-peregrine"],
    letters: ["appointment:volume-one", "peregrine:home"],
    storylets: ["welcome-resident"],
    relations: [],
  },
  rewards: {
    coins: ["prologue", ...VOLUME_ONE.chapters, VOLUME_ONE.finale],
    keepsakes: ["keepsake-v1-sprinkle-jar", "keepsake-v1-sail-scrap", "keepsake-v1-moon-milk-bottle", "keepsake-v1-pencil", "keepsake-v1-satchel"],
    stamps: [],
    merit: 0,
  },
  bureaucrat: null,
  landmark: "rocket",
  // Volume One was read through with the owner as it was written (milestones 2 and 4), and opens from the release.
  readThrough: null,
});
