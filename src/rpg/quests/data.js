// The layer's quests and storylets, as data (docs/rpg-design.md 9.2, 9.3). APPEND ONLY: a quest's id, and its steps'
// ids, are stored in players' progress, so they are never renamed, reused or removed. A quest no longer offered stays
// here, retired (`retired: true`), so a player part-way through it can finish it.
//
// Every word is a key in src/lib/strings.js. Townsfolk lines (offers, `say`, letters) are in the speaker's voice and
// pass the voice rules (src/dialogue/voice.js); Docket lines and titles are the Ministry's. tests/rpg-quests.test.js
// checks every quest here with validateQuest and every line with the voice rules.
//
// Slots in lines: a person slot reads as their title ("the Courier"), a building as its name, a thing as its word.

import { VOLUME_TWO } from "@/rpg/quests/volume-two";

// Things a storylet can mislay, until the Catalogue (docs/economy.md) has things of its own. Words only.
export const THINGS = Object.freeze(["qThingUmbrella", "qThingScarf", "qThingCrossword", "qThingPencil", "qThingLibraryBook", "qThingTee"]);

// The keepers who stay put by their door: a giver the player can always find.
const KEEPERS_AWAY_FROM_THE_BOOTH = ["keeper:post", "keeper:clubhouse", "keeper:proshop", "keeper:gazette", "keeper:garage", "keeper:workshop"];

// Errands: three a day, the same for everyone (src/rpg/quests/storylets.js errandsOn). The first four were written
// with the engine (2026-11-10) and are read through by the owner with the prologue (milestone 2, step 2.5).
export const STORYLETS = Object.freeze([
  {
    id: "word-for-someone",
    kind: "errand",
    title: "qWordTitle",
    start: "talk",
    giver: "{person}",
    offer: "qWordOffer",
    slots: {
      person: { from: "people", kinds: ["walker"] },
      friend: { from: "people", kinds: ["keeper"] },
      thing: { from: "things" },
    },
    steps: [
      { id: "tell", when: { fact: "town.talked", person: "{friend}" }, to: "{friend}", say: "qWordTell", docket: "qWordDocketTell" },
      { id: "back", when: { fact: "town.talked", person: "{person}" }, to: "{person}", say: "qWordBack", docket: "qWordDocketBack" },
    ],
  },
  {
    id: "left-behind",
    kind: "errand",
    title: "qLeftTitle",
    start: "talk",
    giver: "{person}",
    offer: "qLeftOffer",
    slots: {
      person: { from: "people", kinds: ["walker"] },
      building: { from: "buildings" },
      thing: { from: "things" },
    },
    steps: [
      { id: "fetch", when: { fact: "town.visited", building: "{building}" }, docket: "qLeftDocketFetch" },
      { id: "bring", when: { fact: "town.talked", person: "{person}" }, to: "{person}", say: "qLeftBring", docket: "qLeftDocketBring" },
    ],
    finish: { letter: { from: "{person}", key: "qLeftLetter" } },
  },
  {
    id: "hole-for-luck",
    kind: "errand",
    title: "qLuckTitle",
    start: "talk",
    giver: "{person}",
    offer: "qLuckOffer",
    slots: { person: { from: "people", kinds: ["keeper"], only: KEEPERS_AWAY_FROM_THE_BOOTH } },
    steps: [
      // Golf, or the non-golf way: looking in at the Starter's Booth.
      { id: "luck", when: { any: [{ fact: "round.finished" }, { fact: "town.visited", building: "booth" }] }, docket: "qLuckDocket" },
      { id: "tell", when: { fact: "town.talked", person: "{person}" }, to: "{person}", say: "qLuckTell", docket: "qLuckDocketTell" },
    ],
  },
  {
    id: "matter-of-opinion",
    kind: "errand",
    title: "qOpinionTitle",
    start: "talk",
    giver: "{person}",
    offer: "qOpinionOffer",
    slots: { person: { from: "people", kinds: ["walker"] } },
    steps: [
      {
        id: "ask",
        docket: "qOpinionDocketAsk",
        choices: [
          { id: "morning", key: "qOpinionMorning", next: "tell" },
          { id: "evening", key: "qOpinionEvening", next: "tell" },
        ],
      },
      {
        id: "tell",
        when: { fact: "town.talked", person: "{person}" },
        to: "{person}",
        say: { choice: "ask", lines: { morning: "qOpinionSaidMorning", evening: "qOpinionSaidEvening" } },
        docket: "qOpinionDocketTell",
      },
    ],
  },
]);

// Speakers on a scene card who are not people in the registry, and names the Ministry gives people in its business.
// A scene line's `who` is a person key ("keeper:records"), "narrator", or a key here.
// `body` is the Polyfork citizen whose face a speaker wears on the card (Inspector Fold: the Doorman, owner, 2026-11-10;
// recoloured when Fold first appears in town).
export const SPEAKERS = Object.freeze({
  narrator: { name: "speakerNarrator" },
  fold: { name: "speakerFold", body: "doorman-3f2e09" },
  // The finale (milestone 4): Peregrine Tally, named on the card by what the newcomer knows of him, a stranger until the
  // first page is read (docs/design/m4-volume-one.md 7.2). One body for both: the Hiker, an adult traveller.
  stranger: { name: "speakerStranger", body: "hiker-3d1a41" },
  peregrine: { name: "speakerPeregrine", body: "hiker-3d1a41" },
});
export const MINISTRY_NAMES = Object.freeze({ "keeper:records": "inviteClerk" });

const CLERK = "keeper:records";
const COURIER = "keeper:post";
const ATOLL = "pink-beak-atoll";
const local = (id) => `local:${ATOLL}:${id}`;
const RECORDS = { building: "records" };
const POST = { building: "post" };
const TRIBUNAL = { building: "tribunal", district: ATOLL };
const say = (who, ...keys) => keys.map((key) => ({ who, key }));
// Milestone 4's places and people (docs/design/m4-volume-one.md 3 to 7).
const hills = (id) => `local:fondant-hills:${id}`;
const canton = (id) => `local:windmill-canton:${id}`;
const dairy = (id) => `local:lunar-dairy:${id}`;
const BANDSTAND = { building: "bandstand", district: "fondant-hills" };
const KIOSK = { building: "stall", district: "windmill-canton" };
const MILKBAR = { building: "milkbar", district: "lunar-dairy" };
const GAZETTE = { building: "gazette" };
const CLUBHOUSE = { building: "clubhouse" };
// The Welcome Gate's gatehouse, the Legation on the map (its scene slot: business.scene.world.legation).
const GATE = { building: "legation", district: "world" };
const EDITOR = "keeper:gazette";
const CAFE = "keeper:clubhouse";

// Hand-written quests: chapters, the prologue, letters (docs/volumes/volume-one.md). Every line was read through and
// approved by the owner (milestone 2, step 2.5); the keys follow the IDs in that read-through.
export const QUESTS = Object.freeze([
  {
    id: "prologue",
    kind: "chapter",
    title: "vo1PrologueTitle",
    start: "given",
    giver: CLERK,
    page: [{ key: "vo1P1" }, { key: "vo1P2a", atLeast: { holes: 10 }, otherwise: "vo1P2b" }, { key: "vo1P3" }],
    steps: [
      { id: "book", at: RECORDS, scene: say(CLERK, "vo1P4", "vo1P5", "vo1P6", "vo1P7", "vo1P8", "vo1P9"), docket: "vo1D1" },
      {
        id: "appoint",
        at: RECORDS,
        scene: [
          ...say(CLERK, "vo1P10", "vo1P11", "vo1P12"),
          ...say("narrator", "vo1P13"),
          ...say("fold", "vo1P14", "vo1P15"),
          ...say(CLERK, "vo1P16"),
          ...say("fold", "vo1P17"),
          ...say(CLERK, "vo1P18", "vo1P19"),
        ],
        docket: "vo1D2",
      },
      { id: "homeAsk", at: RECORDS, scene: say(CLERK, "vo1P20", "vo1P21"), docket: "vo1D51" },
      // The cottage arrives with the garden (milestone 2, step 2.6).
      { id: "home", at: { building: "cottage" }, scene: say("narrator", "vo1P22"), docket: "vo1D3" },
      {
        id: "companion",
        at: RECORDS,
        scene: say(CLERK, "vo1P23", "vo1P24"),
        choices: [
          { id: "yes", key: "vo1P25", reply: "vo1P27", next: "meet" },
          { id: "no", key: "vo1P26", reply: "vo1P28", next: "namesAsk" },
        ],
        docket: "vo1D52",
      },
      // Companions arrive in milestone 2, step 2.7.
      { id: "meet", when: { fact: "companion.cared" }, docket: "vo1D4" },
      { id: "namesAsk", at: RECORDS, scene: say(CLERK, "vo1P29", "vo1P30"), docket: "vo1D53" },
      {
        id: "names",
        all: [
          { fact: "town.talked", person: "keeper:*" },
          { fact: "town.talked", person: "walker:*" },
          { fact: "town.talked", person: "resident:*" },
        ],
        dockets: ["vo1D5", "vo1D6", "vo1D7"],
      },
      { id: "counted", when: { fact: "town.talked", person: CLERK }, to: CLERK, say: "vo1P31", docket: "vo1D54" },
      { id: "parcel", at: POST, scene: say(COURIER, "vo1P32", "vo1P33"), docket: "vo1D9" },
      // Deliveries arrive in milestone 2, step 2.8.
      { id: "deliver", when: { fact: "pastime.finished", pastime: "deliveries" }, docket: "vo1D8" },
      { id: "bicycle", at: POST, scene: say(COURIER, "vo1P34", "vo1P35"), docket: "vo1D55" },
    ],
    // Coins: QUEST_REWARDS in src/economy/sources.js. The first permit, the cottage and the APPOINTED stamp come with
    // their steps.
    finish: { mark: "volume-one:prologue", page: [{ key: "vo1P36" }, { key: "vo1P37" }] },
  },
  {
    id: "atoll",
    kind: "chapter",
    title: "vo1AtollTitle",
    start: "given",
    giver: local("flamingo-registrar"),
    requires: { done: ["prologue"] },
    page: [{ key: "vo1A1" }, { key: "vo1A2" }, { key: "vo1A3" }],
    steps: [
      { id: "travel", when: { fact: "car.arrived", place: ATOLL }, docket: "vo1D10" },
      { id: "warden", when: { fact: "town.talked", person: local("beach-warden") }, to: local("beach-warden"), say: "vo1A4", docket: "vo1D11" },
      {
        id: "custom",
        at: TRIBUNAL,
        scene: [
          ...say(local("tribunal-clerk"), "vo1A5", "vo1A6"),
          ...say(local("flamingo-registrar"), "vo1A7", "vo1A8"),
          ...say(local("tribunal-clerk"), "vo1A9", "vo1A10"),
        ],
        docket: "vo1D12",
      },
      { id: "lookout", when: { fact: "town.talked", person: local("lifeguard") }, to: local("lifeguard"), say: "vo1A11", docket: "vo1D13" },
      {
        id: "helper",
        choices: [
          { id: "swimmer", key: "vo1A12", next: "swimmer" },
          { id: "architect", key: "vo1A13", next: "architect" },
        ],
        docket: "vo1D14",
      },
      { id: "swimmer", when: { fact: "town.talked", person: local("swimmer") }, to: local("swimmer"), say: "vo1A14", next: "bring", docket: "vo1D56" },
      { id: "architect", when: { fact: "town.talked", person: local("sandcastle-architect") }, to: local("sandcastle-architect"), say: "vo1A15", docket: "vo1D57" },
      {
        id: "bring",
        at: TRIBUNAL,
        scene: [...say(local("flamingo-registrar"), "vo1A16"), ...say(local("tribunal-clerk"), "vo1A17")],
        choices: [
          { id: "pinkerton", key: "vo1A18", reply: "vo1A21" },
          { id: "lagoon", key: "vo1A19", reply: "vo1A22" },
          { id: "twoHundredSeven", key: "vo1A20", reply: "vo1A23" },
        ],
        replyBy: local("flamingo-registrar"),
        after: [...say(local("tribunal-clerk"), "vo1A24"), ...say("narrator", "vo1A25")],
        docket: "vo1D15",
      },
      // The lead on the line it is handed over (owner, 2026-11-24): the postcard, never delivered.
      { id: "postcard", at: POST, scene: [{ who: COURIER, key: "vo1A26", picture: "lead-postcard" }, ...say(COURIER, "vo1A27")], docket: "vo1D16" },
      { id: "read", at: RECORDS, scene: say(CLERK, "vo1A28", "vo1A29", "vo1A30"), docket: "vo1D17" },
    ],
    finish: { mark: "volume-one:atoll", page: [{ key: "vo1A31" }] },
  },

  // Milestone 4: Volume One written whole (docs/design/m4-volume-one.md 3 to 7). The three founding chapters open when
  // the player says hello to the province's greeter, so the Docket never holds four chapters at once (2.1).
  {
    id: "fondant",
    kind: "chapter",
    title: "vo1FondantTitle",
    start: "talk",
    giver: hills("village-crier"),
    offer: "vo1F0",
    requires: { done: ["prologue"] },
    page: [{ key: "vo1F1" }, { key: "vo1F2" }, { key: "vo1F3" }],
    steps: [
      {
        id: "judge",
        at: BANDSTAND,
        scene: [
          ...say(hills("head-judge"), "vo1F4", "vo1F5"),
          ...say(hills("bandmaster"), "vo1F6"),
          ...say(hills("head-judge"), "vo1F7", "vo1F8", "vo1F9", "vo1F34"),
          ...say("narrator", "vo1F10"),
        ],
        docket: "vo1D18",
      },
      { id: "champion", when: { fact: "town.talked", person: hills("sponge-champion") }, to: hills("sponge-champion"), say: "vo1F11", docket: "vo1D19" },
      { id: "builder", when: { fact: "town.talked", person: hills("gingerbread-builder") }, to: hills("gingerbread-builder"), say: "vo1F12", docket: "vo1D20" },
      { id: "custom", custom: "fondant-hills", docket: "vo1D21" },
      {
        id: "verdict",
        at: BANDSTAND,
        scene: [
          { who: hills("head-judge"), key: "vo1F13", by: { choice: "custom", lines: { beautifully: "vo1F13", charmingly: "vo1F35" } } },
          ...say(hills("head-judge"), "vo1F14"),
        ],
        choices: [
          { id: "sponge", key: "vo1F15", reply: "vo1F18", next: "loserBuilder" },
          { id: "gingerbread", key: "vo1F16", reply: "vo1F19", next: "loserChampion" },
          { id: "halves", key: "vo1F17", reply: "vo1F20", next: "halves" },
        ],
        replyBy: hills("head-judge"),
        // The rules card, signed with a single letter: the lead, shown as the narrator names it.
        after: [...say(hills("head-judge"), "vo1F21", "vo1F22"), { who: "narrator", key: "vo1F23", picture: "lead-recipe" }],
        docket: "vo1D22",
      },
      { id: "loserBuilder", when: { fact: "town.talked", person: hills("gingerbread-builder") }, to: hills("gingerbread-builder"), say: "vo1F24", next: "crier", docket: "vo1D23" },
      { id: "loserChampion", when: { fact: "town.talked", person: hills("sponge-champion") }, to: hills("sponge-champion"), say: "vo1F25", next: "crier", docket: "vo1D24" },
      { id: "halves", when: { fact: "town.talked", person: hills("sponge-champion") }, to: hills("sponge-champion"), say: "vo1F26", docket: "vo1D25" },
      {
        id: "crier",
        when: { fact: "town.talked", person: hills("village-crier") },
        to: hills("village-crier"),
        say: { choice: "verdict", lines: { sponge: "vo1F27", gingerbread: "vo1F28", halves: "vo1F29" } },
        docket: "vo1D26",
      },
      { id: "read", at: RECORDS, scene: say(CLERK, "vo1F30", "vo1F31", "vo1F32"), docket: "vo1D27" },
    ],
    finish: { mark: "volume-one:fondant", page: [{ key: "vo1F33" }] },
  },
  {
    id: "canton",
    kind: "chapter",
    title: "vo1CantonTitle",
    start: "talk",
    giver: canton("lock-keeper"),
    offer: "vo1W0",
    requires: { done: ["prologue"] },
    page: [{ key: "vo1W1" }, { key: "vo1W2" }, { key: "vo1W3" }],
    steps: [
      { id: "counter", when: { fact: "town.talked", person: canton("turn-counter") }, to: canton("turn-counter"), say: "vo1W4", docket: "vo1D28" },
      {
        id: "tea",
        at: KIOSK,
        scene: [...say(canton("stallholder"), "vo1W5"), ...say(canton("turn-counter"), "vo1W6", "vo1W7"), ...say(canton("stallholder"), "vo1W8")],
        docket: "vo1D29",
      },
      { id: "custom", custom: "windmill-canton", docket: "vo1D30" },
      {
        id: "who",
        at: KIOSK,
        scene: [
          { who: canton("turn-counter"), key: "vo1W9", by: { choice: "custom", lines: { beautifully: "vo1W9", charmingly: "vo1W30" } } },
          ...say(canton("turn-counter"), "vo1W10"),
        ],
        choices: [
          { id: "west", key: "vo1W11", next: "west" },
          { id: "east", key: "vo1W12", next: "east" },
        ],
        docket: "vo1D31",
      },
      { id: "west", when: { fact: "town.talked", person: canton("west-miller") }, to: canton("west-miller"), say: "vo1W13", next: "turned", docket: "vo1D32" },
      { id: "east", when: { fact: "town.talked", person: canton("east-miller") }, to: canton("east-miller"), say: "vo1W14", docket: "vo1D33" },
      {
        id: "turned",
        at: KIOSK,
        scene: [...say("narrator", "vo1W15"), ...say(canton("turn-counter"), "vo1W16", "vo1W17")],
        choices: [
          { id: "lunch", key: "vo1W18", reply: "vo1W21" },
          { id: "tenPast", key: "vo1W19", reply: "vo1W22" },
          { id: "now", key: "vo1W20", reply: "vo1W23" },
        ],
        replyBy: canton("turn-counter"),
        after: say("narrator", "vo1W24"),
        docket: "vo1D34",
      },
      { id: "sail", when: { fact: "town.talked", person: canton("east-miller") }, to: canton("east-miller"), say: "vo1W25", docket: "vo1D35" },
      // The rubbing is asked for in a bubble (`sail`); it is first seen on a card here, as the Clerk takes it.
      { id: "read", at: RECORDS, scene: [{ who: CLERK, key: "vo1W26", picture: "lead-rubbing" }, ...say(CLERK, "vo1W27", "vo1W28")], docket: "vo1D36" },
    ],
    finish: { mark: "volume-one:canton", page: [{ key: "vo1W29" }] },
  },
  {
    id: "dairy",
    kind: "chapter",
    title: "vo1DairyTitle",
    start: "talk",
    giver: dairy("moonwalk-guide"),
    offer: "vo1L0",
    requires: { done: ["prologue"] },
    page: [{ key: "vo1L1" }, { key: "vo1L2" }, { key: "vo1L3" }],
    steps: [
      { id: "singer", when: { fact: "town.talked", person: dairy("herd-singer") }, to: dairy("herd-singer"), say: "vo1L4", docket: "vo1D37" },
      { id: "farmer", when: { fact: "town.talked", person: dairy("moon-farmer") }, to: dairy("moon-farmer"), say: "vo1L5", docket: "vo1D38" },
      {
        id: "verse",
        at: MILKBAR,
        scene: [...say(dairy("milkbar-keeper"), "vo1L6"), ...say(dairy("herd-singer"), "vo1L7"), ...say(dairy("milkbar-keeper"), "vo1L8")],
        choices: [
          { id: "earth", key: "vo1L9", reply: "vo1L12" },
          { id: "silver", key: "vo1L10", reply: "vo1L13" },
          { id: "primrose", key: "vo1L11", reply: "vo1L14" },
        ],
        replyBy: dairy("herd-singer"),
        after: say(dairy("herd-singer"), "vo1L15"),
        docket: "vo1D39",
      },
      { id: "custom", custom: "lunar-dairy", docket: "vo1D40" },
      {
        id: "photo",
        at: MILKBAR,
        scene: [
          { who: "narrator", key: "vo1L16", by: { choice: "custom", lines: { beautifully: "vo1L16", charmingly: "vo1L25" } } },
          ...say(dairy("milkbar-keeper"), "vo1L17", "vo1L18"),
          // The photograph's back, P.'s pencil, then turned over to the moon.
          { who: "narrator", key: "vo1L19", picture: "lead-photo" },
          ...say(dairy("milkbar-keeper"), "vo1L20"),
        ],
        docket: "vo1D41",
      },
      { id: "read", at: RECORDS, scene: say(CLERK, "vo1L21", "vo1L22", "vo1L23"), docket: "vo1D42" },
    ],
    finish: { mark: "volume-one:dairy", page: [{ key: "vo1L24" }] },
  },
  // Inspector Fold's interludes (6): one after each founding chapter, in any order, a minute each, paying nothing. One at
  // a time on the Docket (`series`, owner 2026-11-20, decision 3), so they never crowd out a quest or sit side by side.
  {
    id: "fold-flamingos",
    kind: "interlude",
    title: "vo1FoldTitle",
    start: "given",
    series: "fold",
    requires: { done: ["atoll"] },
    steps: [{ id: "visit", at: RECORDS, scene: [...say("fold", "vo1I1"), ...say(CLERK, "vo1I2"), ...say("fold", "vo1I3", "vo1I4"), ...say(CLERK, "vo1I5")], docket: "vo1D47" }],
  },
  {
    id: "fold-gazette",
    kind: "interlude",
    title: "vo1FoldTitle",
    start: "given",
    series: "fold",
    requires: { done: ["fondant"] },
    steps: [{ id: "visit", at: GAZETTE, scene: [...say(EDITOR, "vo1I6"), ...say("fold", "vo1I7"), ...say(EDITOR, "vo1I8"), ...say("fold", "vo1I9", "vo1I10")], docket: "vo1D48" }],
  },
  {
    id: "fold-numbers",
    kind: "interlude",
    title: "vo1FoldTitle",
    start: "given",
    series: "fold",
    requires: { done: ["canton"] },
    steps: [{ id: "visit", at: POST, scene: [...say(COURIER, "vo1I11"), ...say("fold", "vo1I12"), ...say(COURIER, "vo1I13"), ...say("fold", "vo1I14", "vo1I15")], docket: "vo1D49" }],
  },
  {
    id: "fold-pie",
    kind: "interlude",
    title: "vo1FoldTitle",
    start: "given",
    series: "fold",
    requires: { done: ["dairy"] },
    steps: [{ id: "visit", at: CLUBHOUSE, scene: [...say("fold", "vo1I16"), ...say(CAFE, "vo1I17"), ...say("fold", "vo1I18"), ...say(CAFE, "vo1I19"), ...say("fold", "vo1I20")], docket: "vo1D50" }],
  },
  // The finale (7): given once all four founding chapters are done.
  {
    id: "finale",
    kind: "chapter",
    title: "vo1FinaleTitle",
    start: "given",
    giver: CLERK,
    requires: { done: ["prologue", "atoll", "fondant", "canton", "dairy"] },
    page: [{ key: "vo1X1" }, { key: "vo1X2" }, { key: "vo1X3" }],
    steps: [
      { id: "leads", at: RECORDS, scene: say(CLERK, "vo1X4", "vo1X5", "vo1X6", "vo1X7"), docket: "vo1D43" },
      {
        id: "gate",
        at: GATE,
        scene: [...say("narrator", "vo1X8"), ...say("stranger", "vo1X9", "vo1X10", "vo1X11", "vo1X12")],
        choices: [
          { id: "p", key: "vo1X13", reply: "vo1X16" },
          { id: "presently", key: "vo1X14", reply: "vo1X17" },
          { id: "catchUp", key: "vo1X15", reply: "vo1X18" },
        ],
        replyBy: "stranger",
        after: [...say("stranger", "vo1X19"), ...say("narrator", "vo1X20")],
        docket: "vo1D44",
      },
      {
        id: "file",
        at: RECORDS,
        scene: [
          ...say(CLERK, "vo1X21"),
          ...say("narrator", "vo1X22"),
          ...say("fold", "vo1X23"),
          ...say(CLERK, "vo1X24"),
          ...say("narrator", "vo1X25"),
          ...say("fold", "vo1X26", "vo1X27"),
          ...say(CLERK, "vo1X28"),
        ],
        docket: "vo1D45",
      },
      {
        id: "home",
        at: GATE,
        scene: [...say("narrator", "vo1X29"), ...say("peregrine", "vo1X30"), ...say("narrator", "vo1X31"), ...say("peregrine", "vo1X32", "vo1X33", "vo1X34")],
        choices: [
          { id: "welcome", key: "vo1X35", reply: "vo1X38" },
          { id: "where", key: "vo1X36", reply: "vo1X39" },
          { id: "counted", key: "vo1X37", reply: "vo1X40" },
        ],
        replyBy: "peregrine",
        after: say("narrator", "vo1X41"),
        docket: "vo1D46",
      },
    ],
    finish: { mark: "volume-one:filed", page: [{ key: "vo1X42" }, { key: "vo1X43" }] },
  },
  // Grade 30, Minister of Putting (docs/design/m4-volume-one.md 9, B8; owner, 2026-11-22): the Commission's postscript
  // says the Clerk has moved the good chair for you and not to tell the Clerk; the Clerk does not let on. Given once
  // the player has opened that Commission ("grade:30", from the record's read list through the quests' context).
  {
    id: "minister",
    kind: "interlude",
    title: "minTitle",
    start: "given",
    giver: CLERK,
    requires: { story: "grade:30" },
    steps: [{ id: "chair", at: RECORDS, scene: [...say("narrator", "minScene1"), ...say(CLERK, "minScene2", "minScene3", "minScene4")], docket: "minDocket" }],
  },
  // Milestone 8: Volume Two, the Great Duck Race and the Long Table (src/rpg/quests/volume-two.js).
  ...VOLUME_TWO.chapters,
  VOLUME_TWO.finale,
  // Volume Two's interludes (closeout additions, owner 2026-11-24).
  ...VOLUME_TWO.interludes,
  // The yearly race (m8 2.8): one standing quest, played under each year's id (standingFor in volume-two.js).
  VOLUME_TWO.yearly,
]);

// Volume One's ids, fixed (docs/design/m4-volume-one.md 2.1). The quests behind them are written in milestone 4; the
// ids and the finale's mark never change, because milestone 7 reads them: a volume is finished when its finale's own
// `finish.mark` is in the Ledger (m7 R4), so `filed` is the only "Volume One is done" mark there is.
export const VOLUME_ONE = Object.freeze({
  prologue: "prologue",
  chapters: Object.freeze(["atoll", "fondant", "canton", "dairy"]),
  interludes: Object.freeze(["fold-flamingos", "fold-gazette", "fold-numbers", "fold-pie"]),
  finale: "finale",
  filed: "volume-one:filed",
});
