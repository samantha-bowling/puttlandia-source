// Volume Two, the Great Duck Race and the Long Table, as quest data (docs/design/m8-volume-two.md 2; the lines,
// docs/volumes/volume-two-lines.md). APPEND ONLY, as every quest is: the quests' ids and their steps' ids are stored in
// players' progress. QUESTS (src/rpg/quests/data.js) gains them by spread; the volume's record names them
// (src/rpg/compendium/volumes/volume-two.js).
//
// The chapters run mostly in order: the opening, the Canton, the Atoll, then Fondant Hills and Lunar Dairy together (in
// either order), the course, race day (the tentpole), and the Long Table (the finale). Nothing opens before the volume
// does (`requires: { volume: "volume-two" }`: dated 13 March 2027, read through, Volume One filed). Every chapter, the
// finale and the yearly race ask it too, beside what else they need, so none starts while the volume is closed (m8 14b).
// Every chapter is played without putting. Choices warm and never cool (owner, 2026-11-23; m8 8).
//
// The yearly race (`v2-yearly`, m8 2.8 and 5.2; milestone 8, PR 6) is a standing quest: one quest in the data, played
// once a year under its year's id (`v2-yearly:2028`, `standingId`), so each year's progress and its coins are its own.
//
// Helpers as Volume One's (data.js); written out here, since data.js imports this file.

const say = (who, ...keys) => keys.map((key) => ({ who, key }));
const canton = (id) => `local:windmill-canton:${id}`;
const atoll = (id) => `local:pink-beak-atoll:${id}`;
const hills = (id) => `local:fondant-hills:${id}`;
const dairy = (id) => `local:lunar-dairy:${id}`;
const spot = (district, id) => ({ district, spot: id });

const CLERK = "keeper:records";
const ANGLER = "walker:angler";
const LOCK = canton("lock-keeper");
const WEST = canton("west-miller");
const EAST = canton("east-miller");
const ARCHITECT = atoll("sandcastle-architect");
const TRIBUNAL_CLERK = atoll("tribunal-clerk");
const KIOSK = atoll("kiosk-keeper");
const CRIER = hills("village-crier");
const JUDGE = hills("head-judge");
const BANDMASTER = hills("bandmaster");
const TEAROOM = hills("tearoom-proprietor");
const GUIDE = dairy("moonwalk-guide");
const SINGER = dairy("herd-singer");
const FARMER = dairy("moon-farmer");

const RECORDS = { building: "records" };
const MILLSTREAM = spot("windmill-canton", "millstream");
const WEST_MILL = spot("windmill-canton", "windmill-west");
const TRIBUNAL = spot("pink-beak-atoll", "tribunal");
const KIOSK_SPOT = spot("pink-beak-atoll", "kiosk");
const LAGOON = spot("pink-beak-atoll", "lagoon");
const BANDSTAND = spot("fondant-hills", "bandstand");
const TEA_ROOM = spot("fondant-hills", "tearoom");
const PASTURE = spot("lunar-dairy", "pasture");
const MILKBAR = { building: "milkbar", district: "lunar-dairy" };
const GAZETTE = { building: "gazette" };
const CLUBHOUSE = { building: "clubhouse" };
const EDITOR = "keeper:gazette";
const CAFE = "keeper:clubhouse";
const MILKBAR_KEEPER = dairy("milkbar-keeper");
// The Long Table: a story place on the map, not in a district (m8 2.7), at the Duckway's middle bridge. Its scenes
// play on the map's own scene card (src/rpg/ui/LongTable.jsx), as the Legation's play at the gatehouse.
export const TABLE = Object.freeze({ building: "table", district: "world" });

// A drive finished for this chapter, as one of an `all` step's conditions (m8 10, "For PR 5"): no outcome kept.
const driven = (drive, quest) => ({ fact: "pastime.finished", pastime: `drive:${drive}`, chapter: quest });

const opening = {
  id: "v2-opening",
  kind: "chapter",
  title: "vo2OpeningTitle",
  start: "given",
  giver: CLERK,
  requires: { volume: "volume-two" },
  page: [{ key: "vo2O1" }, { key: "vo2O2" }, { key: "vo2O3" }, { key: "vo2O4" }],
  steps: [
    { id: "file", at: RECORDS, scene: [...say(CLERK, "vo2O5", "vo2O6", "vo2O7", "vo2O8", "vo2O9", "vo2O10"), ...say("narrator", "vo2O11")], docket: "vo2D1" },
    // The Angler's three lines, one each time he is talked to, as his bubble plays them in turn.
    { id: "angler", when: { fact: "town.talked", person: ANGLER }, to: ANGLER, say: ["vo2O12", "vo2O13", "vo2O14"], docket: "vo2D2" },
    {
      id: "fold",
      at: RECORDS,
      scene: [...say("narrator", "vo2O15"), ...say("fold", "vo2O16", "vo2O17", "vo2O18")],
      choices: [
        { id: "ask", key: "vo2O19", reply: "vo2O22" },
        { id: "underP", key: "vo2O20", reply: "vo2O23" },
        { id: "ducks", key: "vo2O21", reply: "vo2O24" },
      ],
      replyBy: "fold",
      after: [...say("fold", "vo2O25"), ...say(CLERK, "vo2O26")],
      docket: "vo2D3",
    },
  ],
  finish: { mark: "volume-two:opened", page: [{ key: "vo2O27" }] },
};

const cantonChapter = {
  id: "v2-canton",
  kind: "chapter",
  title: "vo2CantonTitle",
  start: "given",
  giver: LOCK,
  requires: { volume: "volume-two", done: ["v2-opening"] },
  page: [{ key: "vo2W1" }, { key: "vo2W2" }],
  steps: [
    { id: "lock", at: MILLSTREAM, scene: say(LOCK, "vo2W3", "vo2W4", "vo2W5", "vo2W6"), docket: "vo2D4" },
    // Both millers' sides, in either order: each says their two lines in turn.
    {
      id: "sides",
      all: [
        { fact: "town.talked", person: WEST },
        { fact: "town.talked", person: EAST },
      ],
      says: [
        { to: WEST, say: ["vo2W7", "vo2W8"] },
        { to: EAST, say: ["vo2W9", "vo2W10"] },
      ],
      dockets: ["vo2D5", "vo2D6"],
    },
    // The persuasion (m8 8): speaking up for someone warms them. The first two the West Miller, the third the East.
    {
      id: "persuade",
      at: WEST_MILL,
      scene: say(WEST, "vo2W11"),
      choices: [
        { id: "won", key: "vo2W12", reply: "vo2W15", warms: WEST },
        { id: "flour", key: "vo2W13", reply: "vo2W16", warms: WEST },
        { id: "east", key: "vo2W14", reply: "vo2W17", warms: EAST },
      ],
      replyBy: WEST,
      after: say(WEST, "vo2W18"),
      docket: "vo2D7",
    },
    // The delegation to the Atoll (src/rpg/pastimes/story-drives.js): its lines are the drive's own.
    { id: "ride", drive: "v2-delegation", docket: "vo2D8" },
  ],
  finish: { mark: "volume-two:canton", page: [{ key: "vo2W23" }, { key: "vo2W24" }] },
};

const atollChapter = {
  id: "v2-atoll",
  kind: "chapter",
  title: "vo2AtollTitle",
  start: "given",
  giver: TRIBUNAL_CLERK,
  requires: { volume: "volume-two", done: ["v2-canton"] },
  page: [{ key: "vo2A1" }, { key: "vo2A2" }],
  steps: [
    { id: "architect", when: { fact: "town.talked", person: ARCHITECT }, to: ARCHITECT, say: ["vo2A3", "vo2A4"], docket: "vo2D9" },
    {
      id: "hearing",
      at: TRIBUNAL,
      scene: [
        ...say(TRIBUNAL_CLERK, "vo2A5", "vo2A6"),
        ...say("fold", "vo2A7"),
        ...say(TRIBUNAL_CLERK, "vo2A8", "vo2A9"),
        // The photograph, held up and turned over (m8 11, the hearing): the scene's one picture.
        { who: "narrator", key: "vo2A10", picture: "photo-1990" },
        ...say("narrator", "vo2A11"),
        ...say(TRIBUNAL_CLERK, "vo2A12"),
        ...say("narrator", "vo2A13"),
        ...say(WEST, "vo2A14"),
        ...say(ARCHITECT, "vo2A15"),
        ...say(TRIBUNAL_CLERK, "vo2A16"),
      ],
      docket: "vo2D10",
    },
    {
      id: "course",
      at: TRIBUNAL,
      scene: [...say(WEST, "vo2A17"), ...say(ARCHITECT, "vo2A18"), ...say(TRIBUNAL_CLERK, "vo2A19")],
      choices: [
        { id: "paddle", key: "vo2A20", reply: "vo2A23" },
        { id: "mile", key: "vo2A21", reply: "vo2A24" },
        { id: "one", key: "vo2A22", reply: "vo2A25" },
      ],
      replyBy: TRIBUNAL_CLERK,
      after: say("fold", "vo2A26"),
      docket: "vo2D11",
    },
    // At the kiosk: the Kiosk Keeper, and the East Miller beside her (stood there while this step is open, m8 9).
    // A scene at the kiosk rather than a talk, so the East Miller's line is his own, with his photograph and voice.
    { id: "pineapple", at: KIOSK_SPOT, scene: [...say(KIOSK, "vo2A27"), ...say(EAST, "vo2A28")], docket: "vo2D12" },
    { id: "read", at: RECORDS, scene: say(CLERK, "vo2A29", "vo2A30"), docket: "vo2D13" },
  ],
  finish: { mark: "volume-two:atoll", page: [{ key: "vo2A31" }] },
};

const fondantChapter = {
  id: "v2-fondant",
  kind: "chapter",
  title: "vo2FondantTitle",
  start: "given",
  giver: JUDGE,
  requires: { volume: "volume-two", done: ["v2-atoll"] },
  page: [{ key: "vo2F1" }, { key: "vo2F2" }],
  steps: [
    { id: "crier", when: { fact: "town.talked", person: CRIER }, to: CRIER, say: "vo2F3", docket: "vo2D14" },
    { id: "judge", at: BANDSTAND, scene: [...say(JUDGE, "vo2F4", "vo2F5"), ...say(BANDMASTER, "vo2F6"), ...say(JUDGE, "vo2F7")], docket: "vo2D15" },
    // The bunting's colours: drawn on the Duckway's bridges and the garden fence (m8 9, 6.2).
    {
      id: "bunting",
      at: TEA_ROOM,
      scene: say(TEAROOM, "vo2F8"),
      choices: [
        { id: "navyPink", key: "vo2F9", reply: "vo2F12" },
        { id: "every", key: "vo2F10", reply: "vo2F13" },
        { id: "white", key: "vo2F11", reply: "vo2F14" },
      ],
      replyBy: TEAROOM,
      docket: "vo2D16",
    },
    { id: "cake", drive: "v2-cake", docket: "vo2D17" },
  ],
  finish: { mark: "volume-two:fondant", page: [{ key: "vo2F18" }] },
};

const dairyChapter = {
  id: "v2-dairy",
  kind: "chapter",
  title: "vo2DairyTitle",
  start: "given",
  giver: GUIDE,
  requires: { volume: "volume-two", done: ["v2-atoll"] },
  page: [{ key: "vo2L1" }, { key: "vo2L2" }],
  steps: [
    { id: "guide", when: { fact: "town.talked", person: GUIDE }, to: GUIDE, say: "vo2L3", docket: "vo2D18" },
    // The starting cow: read again at the race's start (v2-race, `by: { choice: "signal", quest: "v2-dairy" }`).
    {
      id: "signal",
      at: PASTURE,
      scene: say(SINGER, "vo2L4", "vo2L5", "vo2L6"),
      choices: [
        { id: "buttercup", key: "vo2L7", reply: "vo2L10" },
        { id: "clover", key: "vo2L8", reply: "vo2L11" },
        { id: "primrose", key: "vo2L9", reply: "vo2L12" },
      ],
      replyBy: SINGER,
      docket: "vo2D19",
    },
    // The rehearsal (closeout additions, owner 2026-11-24): the Dairy tries the start the night before, by the cow chosen.
    {
      id: "rehearse",
      at: MILKBAR,
      scene: [
        ...say(MILKBAR_KEEPER, "vo2L16"),
        { who: SINGER, key: "vo2L17", by: { choice: "signal", lines: { buttercup: "vo2L20", clover: "vo2L21", primrose: "vo2L22" } } },
        ...say(GUIDE, "vo2L18"),
        ...say("narrator", "vo2L19"),
      ],
      docket: "vo2D36",
    },
    { id: "bell", when: { fact: "town.talked", person: FARMER }, to: FARMER, say: "vo2L13", docket: "vo2D20" },
    { id: "carry", drive: "v2-bell", docket: "vo2D21" },
  ],
  finish: { mark: "volume-two:dairy", page: [{ key: "vo2L15" }] },
};

const courseChapter = {
  id: "v2-course",
  kind: "chapter",
  title: "vo2CourseTitle",
  start: "given",
  giver: CLERK,
  requires: { volume: "volume-two", done: ["v2-fondant", "v2-dairy"] },
  page: [{ key: "vo2C1" }, { key: "vo2C2" }],
  steps: [
    { id: "plans", at: RECORDS, scene: say(CLERK, "vo2C3", "vo2C4", "vo2C5"), docket: "vo2D22" },
    // Two drives from the Post Office, in either order: each part named on the Docket by its cargo.
    { id: "parts", all: [driven("v2-sluice", "v2-course"), driven("v2-buoys", "v2-course")], dockets: ["vo2D23a", "vo2D23b"], docket: "vo2D23" },
    {
      id: "inspect",
      at: MILLSTREAM,
      scene: say("fold", "vo2C8", "vo2C9"),
      choices: [
        { id: "bend", key: "vo2C10", reply: "vo2C13" },
        { id: "buoy", key: "vo2C11", reply: "vo2C14" },
        { id: "water", key: "vo2C12", reply: "vo2C15" },
      ],
      replyBy: "fold",
      docket: "vo2D24",
    },
    { id: "trade", when: { fact: "town.talked", person: EAST }, to: EAST, say: ["vo2C16", "vo2C17"], docket: "vo2D25" },
    { id: "register", at: RECORDS, scene: say(CLERK, "vo2C18", "vo2C19", "vo2C20"), docket: "vo2D26" },
  ],
  finish: { mark: "volume-two:course", page: [{ key: "vo2C21" }] },
};

const raceChapter = {
  id: "v2-race",
  kind: "chapter",
  title: "vo2RaceTitle",
  start: "given",
  giver: LOCK,
  requires: { volume: "volume-two", done: ["v2-course"] },
  page: [{ key: "vo2R1" }, { key: "vo2R2" }],
  steps: [
    {
      id: "start",
      at: MILLSTREAM,
      scene: [
        ...say("fold", "vo2R3"),
        ...say(LOCK, "vo2R4"),
        // By the cow the Dairy chose (m8 10, `by: { choice, quest }`); the plain line if none was kept.
        { who: LOCK, key: "vo2R9", by: { choice: "signal", quest: "v2-dairy", lines: { buttercup: "vo2R5", clover: "vo2R6", primrose: "vo2R7" } } },
        ...say("narrator", "vo2R8"),
      ],
      docket: "vo2D27",
    },
    { id: "marshal", drive: "v2-marshal", docket: "vo2D28" },
    {
      id: "finish",
      at: LAGOON,
      scene: [...say("narrator", "vo2R15", "vo2R16"), ...say(TRIBUNAL_CLERK, "vo2R17"), ...say(WEST, "vo2R18"), ...say(ARCHITECT, "vo2R19"), ...say(BANDMASTER, "vo2R20")],
      // The waltz (closeout additions, owner 2026-11-24): who the marshal waltzes with, and they answer (`by`). Each
      // warms whoever is chosen; Inspector Fold is the Ministry's, in no one's Ledger, and simply says yes.
      choices: [
        { id: "west", key: "vo2R22", reply: "vo2R25", by: WEST, warms: WEST },
        { id: "architect", key: "vo2R23", reply: "vo2R26", by: ARCHITECT, warms: ARCHITECT },
        { id: "fold", key: "vo2R24", reply: "vo2R27", by: "fold" },
      ],
      replyBy: BANDMASTER,
      docket: "vo2D29",
    },
  ],
  finish: { mark: "volume-two:raced", page: [{ key: "vo2R21" }] },
};

const table = {
  id: "v2-table",
  kind: "chapter",
  title: "vo2TableTitle",
  start: "given",
  giver: CLERK,
  requires: { volume: "volume-two", done: ["v2-race"] },
  page: [{ key: "vo2T1" }, { key: "vo2T2" }, { key: "vo2T3" }],
  steps: [
    // Something from the garden is a gift to the East Miller (m8 8), taking nothing from the basket.
    {
      id: "invite",
      at: RECORDS,
      scene: say(CLERK, "vo2T4", "vo2T5"),
      choices: [
        { id: "garden", key: "vo2T6", reply: "vo2T9", gives: { to: EAST, item: "dish:garden" } },
        { id: "pie", key: "vo2T7", reply: "vo2T10" },
        { id: "chair", key: "vo2T8", reply: "vo2T11" },
      ],
      replyBy: CLERK,
      docket: "vo2D30",
    },
    // The chili across the hills and the Angler from the duck pond, in either order (m8 2.7).
    { id: "bring", all: [driven("v2-chili", "v2-table"), driven("v2-angler", "v2-table")], dockets: ["vo2D31", "vo2D32"] },
    { id: "fold", at: TABLE, scene: [...say("fold", "vo2T17"), ...say("narrator", "vo2T18"), ...say("fold", "vo2T19"), ...say("peregrine", "vo2T20")], docket: "vo2D33" },
    {
      id: "cookoff",
      at: TABLE,
      scene: [
        ...say(JUDGE, "vo2T21"),
        ...say(ARCHITECT, "vo2T22"),
        ...say(WEST, "vo2T23"),
        ...say(EAST, "vo2T24"),
        // Only for a player who has grown the Atoll's pink pineapple (m8 2.7; the seed is on the Summer rack from
        // 1 June 2027): a line shorter otherwise.
        { who: EAST, key: "vo2T30", optional: true, by: { grown: "pinkpineapple", lines: { has: "vo2T30", not: null } } },
        ...say("narrator", "vo2T25"),
        ...say(JUDGE, "vo2T26"),
        ...say(ARCHITECT, "vo2T27"),
        ...say(WEST, "vo2T28"),
        ...say("narrator", "vo2T29"),
      ],
      docket: "vo2D34",
    },
    // The duckling's name: the companion arrives with it (finish.companion; src/rpg/companions/care.js).
    {
      id: "hatch",
      at: TABLE,
      scene: [...say("narrator", "vo2T31", "vo2T32"), ...say(TRIBUNAL_CLERK, "vo2T33")],
      choices: [
        { id: "photoFinish", key: "vo2T34", reply: "vo2T37" },
        { id: "pending", key: "vo2T35", reply: "vo2T38" },
        { id: "twoHundredFourteen", key: "vo2T36", reply: "vo2T39" },
      ],
      replyBy: TRIBUNAL_CLERK,
      after: say(CLERK, "vo2T40"),
      docket: "vo2D35",
    },
  ],
  // `volume-two:resumed` is the volume's own "finished" (m7 R4). The duckling comes home, named as chosen.
  finish: { mark: "volume-two:resumed", page: [{ key: "vo2T41" }, { key: "vo2T42" }, { key: "vo2T43" }], companion: { kind: "mallard", name: "hatch" } },
};

// The yearly race (m8 2.8, 5.2): from the second live day (10 June 2028), the Lock Keeper offers a finished volume's
// player the marshal's drive again on race day; the finish is the Tribunal's verdict and the West Miller's yearly line.
// Its reward is that year's ribbon on the race ribbons rack (src/rpg/keepsakes.js) and 150 coins (QUEST_REWARDS, by
// the year's id). Missed, it comes back next year: it is offered only on the live day, and once begun it waits.
const yearly = {
  id: "v2-yearly",
  kind: "standing",
  title: "vo2RaceTitle",
  start: "talk",
  giver: LOCK,
  offer: "vo2Y1",
  // With the Docket full on race day, the Lock Keeper says this instead, and begins nothing (m8 14b).
  full: "vo2Y3",
  requires: { volume: "volume-two", story: ["volume-two:resumed"], live: "summer:second-saturday" },
  // The first year it is offered: the second live day (preproduction: "from the second year").
  from: 2028,
  steps: [
    { id: "marshal", drive: "v2-marshal", docket: "vo2D28" },
    // The year's finish line (closeout additions, owner 2026-11-24): one of six in turn, the West Miller's first in 2028,
    // so every player hears the same line in the same year (`byYear`, read by standingFor).
    {
      id: "finish",
      at: LAGOON,
      scene: [
        ...say(TRIBUNAL_CLERK, "vo2R17"),
        { who: WEST, key: "vo2Y2", byYear: [[WEST, "vo2Y2"], [ARCHITECT, "vo2Y4"], [LOCK, "vo2Y5"], [CRIER, "vo2Y6"], [SINGER, "vo2Y7"], [KIOSK, "vo2Y8"]] },
      ],
      docket: "vo2D29",
    },
  ],
};

// Volume Two's interludes (closeout additions, owner 2026-11-24): one-step scenes between the bigger chapters, a
// minute each, paying nothing, one at a time on the Docket (`series`, as Volume One's Fold interludes).
const interludes = [
  {
    id: "v2-fold-great",
    kind: "interlude",
    title: "vo2FoldTitle",
    start: "given",
    series: "v2-interlude",
    requires: { volume: "volume-two", done: ["v2-atoll"] },
    steps: [{ id: "visit", at: GAZETTE, scene: [...say("fold", "vo2I1"), ...say(EDITOR, "vo2I2"), ...say("fold", "vo2I3"), ...say(EDITOR, "vo2I4"), ...say("fold", "vo2I5")], docket: "vo2D37" }],
  },
  {
    id: "v2-angler-cheer",
    kind: "interlude",
    title: "vo2AnglerTitle",
    start: "given",
    series: "v2-interlude",
    requires: { volume: "volume-two", done: ["v2-fondant"] },
    steps: [{ id: "visit", when: { fact: "town.talked", person: ANGLER }, to: ANGLER, say: ["vo2I6", "vo2I7"], docket: "vo2D38" }],
  },
  {
    id: "v2-fold-peas",
    kind: "interlude",
    title: "vo2FoldTitle",
    start: "given",
    series: "v2-interlude",
    requires: { volume: "volume-two", done: ["v2-course"] },
    steps: [{ id: "visit", at: CLUBHOUSE, scene: [...say("fold", "vo2I8"), ...say(CAFE, "vo2I9"), ...say("fold", "vo2I10"), ...say(CAFE, "vo2I11"), ...say("fold", "vo2I12")], docket: "vo2D39" }],
  },
];

const freezeQuest = (quest) => Object.freeze(quest);

export const VOLUME_TWO = Object.freeze({
  chapters: Object.freeze([opening, cantonChapter, atollChapter, fondantChapter, dairyChapter, courseChapter, raceChapter].map(freezeQuest)),
  finale: freezeQuest(table),
  yearly: freezeQuest(yearly),
  interludes: Object.freeze(interludes.map(freezeQuest)),
});

// The volume's ids, as Volume One's (VOLUME_ONE in data.js), for the readers that need them.
export const VOLUME_TWO_IDS = Object.freeze({
  chapters: Object.freeze(VOLUME_TWO.chapters.map((quest) => quest.id)),
  finale: VOLUME_TWO.finale.id,
  resumed: "volume-two:resumed",
  yearly: VOLUME_TWO.yearly.id,
  interludes: Object.freeze(VOLUME_TWO.interludes.map((quest) => quest.id)),
});

// --- Standing quests, played once a year (m8 2.8) ---
// A standing quest (`kind: "standing"` with `from`, its first year) is kept in progress under its year's id,
// `<id>:<year>`, as the compendium's dated marks are: each year is a quest of its own, begun, finished and paid once.
// The data has one quest; `standingOf` hands out the year's copy of it, with that id.
const STANDING = /^([a-z][a-z0-9-]{0,40}):(\d{4})$/;
export const standingId = (id, year) => `${id}:${year}`;
// { base, year } of a year's id, or null.
export function parseStanding(id) {
  const match = STANDING.exec(String(id || ""));
  return match ? { base: match[1], year: Number(match[2]) } : null;
}
// The year's copy of a standing quest: the same data under `<id>:<year>`, or null for a year before its first.
export function standingFor(quest, year) {
  if (quest?.kind !== "standing" || !Number.isInteger(quest.from) || !Number.isInteger(year) || year < quest.from || year > 9999) return null;
  // A line that changes with the year (`byYear`: [[who, key], ...]) is that year's, in turn from the first year.
  const turn = year - quest.from;
  const yearLine = (line) => {
    if (!Array.isArray(line?.byYear) || !line.byYear.length) return line;
    const [who, key] = line.byYear[turn % line.byYear.length];
    return { who, key };
  };
  const steps = quest.steps.map((step) => (Array.isArray(step.scene) && step.scene.some((line) => line?.byYear) ? { ...step, scene: step.scene.map(yearLine) } : step));
  return Object.freeze({ ...quest, steps, id: standingId(quest.id, year), base: quest.id, year });
}
// A year's copy by its id, from the standing quests in `quests` (a list), or null.
export function standingById(id, quests) {
  const parsed = parseStanding(id);
  if (!parsed) return null;
  const quest = (quests || []).find((q) => q.id === parsed.base && q.kind === "standing");
  return quest ? standingFor(quest, parsed.year) : null;
}
