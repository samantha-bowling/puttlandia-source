// Volume Two, The Great Duck Race, in the volume form (docs/design/m8-volume-two.md 1). It NAMES the quests of
// src/rpg/quests/volume-two.js by id; the volume is finished by its finale's own mark, `volume-two:resumed` (m7 R4).
//
// DARK until read through: `readThrough` is null, so the form reports A9 and the volume never opens (the compendium
// engine's `open` needs a read-through for a dated volume). The owner's read-through is recorded by milestone 8's last
// PR (m8 13, PR 7), and even then nothing opens before 13 March 2027, the second Saturday of March.

import { VOLUME_TWO_IDS } from "@/rpg/quests/volume-two";
import { VOLUME_OPENS } from "@/lib/live-days";

export default Object.freeze({
  id: "volume-two",
  number: 2,
  title: "cmpV2Title",
  question: "cmpV2Question",
  answer: "cmpV2Answer",
  feeling: "cmpV2Feeling",
  kind: "blossom",
  // Its day is VOLUME_OPENS in src/lib/live-days.js, shared with the wallet (m8 14b): one value, never two.
  opens: { on: VOLUME_OPENS["volume-two"] },
  opensWhen: { volume: "volume-one" },
  cast: [
    { key: "keeper:records", role: "clerk" },
    { key: "walker:angler", role: "witness" },
  ],
  chapters: [
    { quest: "v2-opening", province: "", required: true, beat: "first" },
    { quest: "v2-canton", province: "windmill-canton", required: true, beat: "middle" },
    { quest: "v2-atoll", province: "pink-beak-atoll", required: true, beat: "middle" },
    { quest: "v2-fondant", province: "fondant-hills", required: true, beat: "middle" },
    { quest: "v2-dairy", province: "lunar-dairy", required: true, beat: "middle" },
    { quest: "v2-course", province: "", required: true, beat: "middle" },
    { quest: "v2-race", province: "", required: true, beat: "middle" },
  ],
  // Not a search: nothing to find.
  clues: [],
  traceSlots: [],
  finale: { quest: VOLUME_TWO_IDS.finale, opensWhen: { chapters: "all" }, hintWhen: null },
  // Race day: its live day each year (src/rpg/compendium/live.js), the "I was there" stamp and the ribbons rack (PR 6).
  tentpole: { quest: "v2-race", live: { rule: "summer:second-saturday", stamp: "stamp-v2-there", keepsake: "keepsake-v2-race-ribbons" } },
  afterwards: { title: "chdYouEnumerator", view: ["rpg-v2-course", "rpg-v2-bigloop"], letters: [], storylets: [], relations: ["rel:pink-beak-atoll|windmill-canton"] },
  rewards: {
    // The chapters' coins (QUEST_REWARDS in src/economy/sources.js, by quest id, as Volume One's): 3,100 in all.
    coins: [...VOLUME_TWO_IDS.chapters, VOLUME_TWO_IDS.finale],
    keepsakes: [
      "keepsake-v2-case-file",
      "keepsake-v2-lock-key",
      "keepsake-v2-photo",
      "keepsake-v2-bunting",
      "keepsake-v2-bell",
      "keepsake-v2-buoy",
      "keepsake-v2-sash",
      "keepsake-v2-recipe",
      "keepsake-v2-race-ribbons",
    ],
    stamps: ["stamp-v2-resumed", "stamp-v2-there"],
    merit: 0,
  },
  bureaucrat: { scheme: "cmpV2Scheme", where: "records", fails: "cmpV2Fails" },
  landmark: "duck",
  // Recorded by milestone 8's PR 7, once the owner has read the built volume through (m8 13). Until then: dark.
  readThrough: null,
});
