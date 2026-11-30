// What the Chronicle makes residents from. PURE DATA. Read docs/npc-engine.md before changing anything here.
//
// EVERY LIST IS APPEND-ONLY AND DATED. A list is a run of eras, `era(since, [...])`. A choice made on a day
// sees only the eras whose `since` is on or before that day, so adding a name, a hobby or a slot never
// changes anyone who already arrived, or any Gazette already printed (tests/chronicle.test.js checks the
// first months against a fixture). To add content:
//   - append a NEW era at the end of the list, with `since` set to a day after today (UTC);
//   - never edit, reorder or delete an entry in an existing era, and never move an era's `since` earlier.
// The words for all of this (Gazette notices, obituaries) are in src/chronicle/words.js.

export function era(since, items) {
  return { since, items };
}

// The day the Chronicle starts printing. The town was already lived in before it: tenancies run back a
// year before this, so the paper's first day already has people who arrived in the past.
export const CHRONICLE_EPOCH = "2026-11-01";

// Where people live. One resident per slot; a slot is empty between tenants. The Lodging House and No. 1
// Loop Lane stand in the village (TOWN.village and TOWN.chronicleHomes in src/game/town-layout.js); the flats
// are above the businesses round the square. `kind` decides how long people
// stay, how old they arrive and how long the place stands empty after them. The founding families in the
// eight homes round the Big Loop are the fixed cast (src/people/cast.js) and are not slots: they never move.
export const SLOTS = [
  era("2025-11-01", [
    { id: "lodging-1", kind: "lodging", place: "lodging" },
    { id: "lodging-2", kind: "lodging", place: "lodging" },
    { id: "lodging-3", kind: "lodging", place: "lodging" },
    { id: "lodging-4", kind: "lodging", place: "lodging" },
    { id: "lodging-5", kind: "lodging", place: "lodging" },
    { id: "lodging-6", kind: "lodging", place: "lodging" },
    { id: "lodging-7", kind: "lodging", place: "lodging" },
    { id: "lodging-8", kind: "lodging", place: "lodging" },
    { id: "lodging-9", kind: "lodging", place: "lodging" },
    { id: "lodging-10", kind: "lodging", place: "lodging" },
    { id: "loop-lane-1", kind: "cottage", place: "loopLane1" },
    { id: "flat-post", kind: "flat", place: "flatPost" },
    { id: "flat-proshop", kind: "flat", place: "flatProShop" },
    { id: "flat-gazette", kind: "flat", place: "flatGazette" },
    { id: "flat-clubhouse", kind: "flat", place: "flatClubhouse" },
    { id: "flat-workshop", kind: "flat", place: "flatWorkshop" },
    { id: "flat-garage", kind: "flat", place: "flatGarage" },
    { id: "flat-records", kind: "flat", place: "flatRecords" },
    { id: "flat-booth", kind: "flat", place: "flatBooth" },
  ]),
];

// How each kind of slot behaves, in days and town years. A town year is one real month (TOWN_YEAR_DAYS).
export const SLOT_KINDS = {
  lodging: { stay: [12, 50], vacant: [1, 10], arriveAge: [22, 70] },
  flat: { stay: [60, 240], vacant: [3, 20], arriveAge: [45, 88] },
  cottage: { stay: [90, 360], vacant: [7, 30], arriveAge: [55, 88] },
};

// Real days to a town year: one real month (decided 2026-11-06).
export const TOWN_YEAR_DAYS = 30;
// From this age a resident's body is built `old` (Polyfork's age knob) and their hair greys towards it.
export const OLD_AGE = 65;
// A resident may die only at this age or older, and only after living in town this many days. Below either,
// a tenancy ends with a move or a retirement instead.
export const OBITUARY_AGE = 78;
export const OBITUARY_MIN_DAYS = 60;
// How likely an eligible tenancy is to end in an obituary rather than a retirement.
export const OBITUARY_CHANCE = 0.85;
// How long the town remembers someone after their obituary, in days (the "remembering" lines).
export const REMEMBER_DAYS = 30;
// The chance, each day, that a given resident does something the Gazette reports.
export const LIFE_CHANCE = 0.06;
// The most life updates in one day's paper.
export const LIFE_PER_PAPER = 3;

// The bodies residents are built from: everyday, adult-capable citizens from the approved pool
// (src/game/citizens.js) whose colour zones have been sorted into roles (src/chronicle/looks.js,
// BODY_ROLES; a test checks). Uniforms and costumes (the mascot, the astronaut, the pirates, the diver) are
// left to the fixed cast, as are bodies carrying props or a real culture's garment.
export const BODIES = [
  era("2025-11-01", [
    "villager-40255c",
    "tradesman-1707b9",
    "townswoman-5aa87f",
    "farmer-304a43",
    "suburban-resident-a9db9c",
    "cafe-customer-ca7e8e",
    "holidaymaker-in-a-sun-2ba5e5",
    "hiker-3d1a41",
    "backpacker-f56207",
    "passenger-ac425a",
    "lake-angler-1c4740",
  ]),
];

// First names, each with the figure the body is built with: "f" feminine, "m" masculine, "a" either.
export const FIRST_NAMES = [
  era("2025-11-01", [
    ["Mavis", "f"], ["Desmond", "m"], ["Ottilie", "f"], ["Wendell", "m"], ["Bertie", "a"], ["Priya", "f"], ["Mei", "f"], ["Kofi", "m"],
    ["Ines", "f"], ["Tomasz", "m"], ["Agnes", "f"], ["Rufus", "m"], ["Lorna", "f"], ["Ezra", "m"], ["Basil", "m"], ["Winifred", "f"],
    ["Cyril", "m"], ["Delphine", "f"], ["Hamish", "m"], ["Noor", "f"], ["Rosalind", "f"], ["Percival", "m"], ["Marisol", "f"], ["Otis", "m"],
    ["Henrietta", "f"], ["Lionel", "m"], ["Yusuf", "m"], ["Clementine", "f"], ["Bartholomew", "m"], ["Aiko", "f"], ["Ignatius", "m"], ["Philippa", "f"],
    ["Gideon", "m"], ["Tamsin", "f"], ["Mungo", "m"], ["Esme", "f"], ["Augustus", "m"], ["Beatrix", "f"], ["Cosmo", "m"], ["Dorothea", "f"],
    ["Fergus", "m"], ["Gwendolyn", "f"], ["Horace", "m"], ["Isadora", "f"], ["Jasper", "m"], ["Kit", "a"], ["Lavinia", "f"], ["Monty", "m"],
    ["Nell", "f"], ["Octavia", "f"], ["Pip", "a"], ["Quentin", "m"], ["Ramona", "f"], ["Septimus", "m"], ["Thea", "f"], ["Vera", "f"],
    ["Wilf", "m"], ["Xanthe", "f"], ["Yolanda", "f"], ["Zeb", "m"], ["Rafael", "m"], ["Lupe", "f"], ["Teodoro", "m"], ["Ngozi", "f"],
    ["Anjali", "f"], ["Sven", "m"], ["Ingrid", "f"], ["Dmitri", "m"], ["Valentina", "f"], ["Kenji", "m"], ["Hana", "f"], ["Amara", "f"],
    ["Felix", "m"], ["Sunil", "m"], ["Marguerite", "f"], ["Benedict", "m"], ["Prudence", "f"], ["Archibald", "m"], ["Florence", "f"], ["Ernest", "m"],
    ["Mabel", "f"], ["Clive", "m"], ["Hyacinth", "f"], ["Leopold", "m"], ["Edna", "f"], ["Reginald", "m"], ["Ida", "f"], ["Stanley", "m"],
    ["Opal", "f"], ["Wallace", "m"], ["Lourdes", "f"], ["Ramon", "m"], ["Charlie", "a"], ["Robin", "a"], ["Jo", "a"], ["Frankie", "a"],
  ]),
];

// Names nobody new is given, because someone in town already speaks of a person by that name (a fixed
// cast line). Checked by a test against src/lib/strings.js.
export const RESERVED_FIRST_NAMES = ["Harold"];

export const SURNAMES = [
  era("2025-11-01", [
    "Pocklington", "Ferris", "Grebe", "Spoke", "Quayle", "Fairweather", "Puddlecombe", "Thistlewood", "Brambleby", "Honeycutt",
    "Larkspur", "Mossbank", "Pennyfeather", "Quill", "Rookwood", "Teasdale", "Underhill", "Wimbourne", "Yarrow", "Applegarth",
    "Birdwhistle", "Dimplewood", "Eggleston", "Featherstone", "Gooseberry", "Inchbald", "Kettlewell", "Lumley", "Marchbank", "Nettleship",
    "Oddie", "Popplewell", "Quarrie", "Ridgeway", "Sallow", "Tumbridge", "Upshaw", "Varley", "Wobbleton", "Ashdown",
    "Burrows", "Crumble", "Elderberry", "Fudge", "Hobbs", "Inkpen", "Jessop", "Loveday", "Mallory", "Nutley",
    "Oakshott", "Pumphrey", "Rumbelow", "Scrimshaw", "Tidy", "Umber", "Vane", "Whitlock", "Yapp", "Zander",
    "Castellano", "Okafor", "Nakamura", "Lindqvist", "Bautista", "Mensah", "Kowalski", "Rossi", "Haddad", "Dubois",
    "Reyes", "Patel", "Sato", "Novak", "Santos", "Abara", "Ferreira", "Ivanova", "Moreau", "Lindgren",
  ]),
];

// Where newcomers come from: a key in src/chronicle/words.js (ORIGINS). Founding provinces only, so a
// newcomer never names a province a player has not reached.
export const ORIGINS = [
  era("2025-11-01", ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy", "upTheRoad", "theCoast", "noGolf", "moreHills"]),
];

// Hobbies: a key in src/chronicle/words.js (HOBBIES), each with its own Gazette lines and obituary habit.
export const HOBBIES = [
  era("2025-11-01", ["marrows", "trombone", "birds", "jigsaws", "kites", "pottery", "baking", "bowls", "stars", "bees", "ballroom", "teaspoons", "duckPainting", "pigeons", "crosswords"]),
];

// What a resident likes, and the one thing that puzzles them: tags the Ministry Permits layer will read
// (gifts, favours). Kept here so a resident's tastes are fixed when they arrive.
export const TASTES = [
  era("2025-11-01", ["sweet", "pond", "shiny", "flowers", "music", "tea", "hats", "maps", "gnomes", "pie", "postcards", "windmills", "moon", "flamingos", "puzzles", "rain"]),
];

// How a resident talks, once residents speak (docs/npc-engine.md, section 5): a family of templates.
export const VOICES = [
  era("2025-11-01", ["oversharer", "pedant", "gossip", "optimist", "worrier", "deadpan"]),
];

// Expressions a resident's face may be built with (on the bodies that have the knob).
export const EXPRESSIONS = ["neutral", "warm", "stern", "weary", "alert", "squint"];

// Things that happen to anyone, whatever their hobby: a key in src/chronicle/words.js (GENERAL_NEWS).
export const GENERAL_NEWS = [
  era("2025-11-01", ["door", "hat", "goose", "gnome", "lostBall", "letter", "umbrella", "fountain", "pie", "mapLost"]),
];

// The town's social web (src/people/web.js, docs/social-web.md): the day its new lists and lines begin. Set to
// 2026-11-13 by the owner (2026-11-08), so the town is already talking at launch on the 16th. Never change it once the
// day it names has passed.
export const WEB_SINCE = "2026-11-13";

// Puttington against a province, and a quarrel inside a province (src/people/world-web.js): what they are about, as keys
// in src/chronicle/words.js. Dated and append-only like the rest.
export const SPAT_SUBJECTS = [
  era(WEB_SINCE, ["trophy", "boundaryHedge", "signpost", "bandstand", "recipe", "mascot"]),
];
export const DISTRICT_FEUD_SUBJECTS = [
  era(WEB_SINCE, ["noticeboard", "goodBench", "sweeping", "sunnySpot", "waving"]),
];

// What a feud is about: a key in src/chronicle/words.js (FEUD_SUBJECTS). Dated and append-only like the rest.
export const FEUD_SUBJECTS = [
  era(WEB_SINCE, ["marrowShow", "hedge", "bench", "bunting", "gnome", "pie"]),
];
// Which subjects are a matter of rules: the `proper` are likeliest to feud over these.
export const FEUD_RULE_SUBJECTS = ["hedge", "bunting"];
// The Gazette reports feuds from this day (owner, 2026-11-08). Never earlier than the day after it lands: a paper
// already printed never changes. Feud notices are added after gazetteOn, which the golden fixture pins.
export const FEUD_NOTICES_SINCE = "2026-11-13";

// The social web's dials. The newest era on or before a day is the one that day uses, so a retune is a NEW ERA,
// dated after today, and every day before it stays as it was (a feud once printed never changes). Never edit one.
export const WEB_RULES = [
  era("2025-11-01", {
    oldFriends: 0.35, // the chance per pair from the same place
    kindred: 0.25, // the chance per pair who share a hobby or a taste
    rival: 0.9, // the chance per pair who share a hobby and are both keen
    keen: { sunny: 0.4, proper: 0.65, shy: 0.35, prickly: 0.95, mischief: 0.9 }, // how likely each is to care about winning
    feudLean: { sunny: 1, proper: 2, shy: 1, prickly: 3, mischief: 4 }, // how readily each is drawn into a feud
    feudRuleLean: 4, // the extra pull of a matter of rules on the `proper`
    feudAttempts: 8, // how many start days a window tries before it stays quiet
  }),
];

// The world web's dials (src/people/world-web.js, docs/social-web-2.md). The newest era on or before the day a thing
// was dealt is the one it uses, so a retune is a NEW ERA, dated after today, and nobody already dealt moves.
export const WORLD_WEB_RULES = [
  era("2025-11-01", {
    dealtExtra: 0.3, // the chance per other pair in a generated district that they know each other as well
    dealtRival: 0.5, // the chance a generated district's keen pair really are rivals
    homeFriend: 0.6, // the chance a resident from a founding province keeps a friend back home
    crossBorder: 2, // the most ties any one person has across a border
    residentGolf: 0.3, // the chance a resident keeps up a golf rivalry with someone in a frontier province
  }),
];

// How relationships move (src/people/warmth.js, docs/social-web-2.md). A tie reads the newest era on or before the day
// it began, so a retune is a NEW ERA and only ever changes ties that begin after it. Days are from when the tie began.
export const WARM_RULES = [
  era("2025-11-01", {
    reachFriend: 0.8, // how many ties ever reach friend
    friendDays: [91, 273], // one to three seasons
    reachClose: 0.1, // how many friends ever become close: a few per place
    closeDays: [180, 540], // after they became friends
    reachOldRival: 0.8, // how many rivalries mellow with time alone
    oldRivalDays: [120, 365],
    reachRespect: 0.4, // how many old rivals come round to grudging respect
    respectDays: [365, 730], // after they became old rivals
    feudMadeUp: 0.45, // how a feud ends: made up, or else forgotten up to feudForgotten, or else settled
    feudForgotten: 0.7,
    feudFriends: 0.34, // how many made-up feuds become friendships
  }),
];

// Who is next door to whom: rings of slots, each slot beside the next and the last beside the first. The newest
// era on or before a day is used, so a new room or flat is a NEW ERA with the whole ring as it now stands, dated
// after today; the past keeps the ring it had. A test fails on a lodging room or flat missing from its ring.
export const NEIGHBOUR_RINGS = [
  era("2025-11-01", [
    ["lodging-1", "lodging-2", "lodging-3", "lodging-4", "lodging-5", "lodging-6", "lodging-7", "lodging-8", "lodging-9", "lodging-10"],
    // Clockwise round the square, from the Records Office.
    ["flat-records", "flat-post", "flat-workshop", "flat-garage", "flat-booth", "flat-gazette", "flat-clubhouse", "flat-proshop"],
  ]),
];

// The items of the newest era on or before `day`, for a list where each era replaces the one before.
export function latestOn(list, day) {
  let found = null;
  for (const entry of list) if (entry.since <= day) found = entry.items;
  return found;
}

// The items of a dated list that exist on `day` (a "YYYY-MM-DD" key).
export function itemsOn(list, day) {
  const out = [];
  for (const entry of list) if (entry.since <= day) out.push(...entry.items);
  return out;
}
