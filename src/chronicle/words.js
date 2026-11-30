// The Chronicle's words: everything the Gazette prints about Puttington's residents. PURE DATA plus `fill`.
//
// English, like the rest of the game. These lines are filled with names, places and ages, so they live here
// beside `fill` rather than in src/lib/strings.js, and Puttlandian Decree leaves them alone (the Gazette keeps
// its own voice).
//
// VOICE: this is the Gazette, so it is the Ministry (AGENTS.md, Voice): dry, deadpan, fond, as silly as it
// likes, never cheeky. Never about the player. Obituaries are gentle: how someone lived, never how they died.
// tests/chronicle.test.js runs every line through src/dialogue/voice.js.
//
// Slots: {name} a resident's full name, {first} their first name, {age} their age in town years, {townYears}
// how long they lived in Puttington ("one town year", "3 town years"), {place} where they live, {origin} where they came from. Each list is append-only
// and indexed by seed, like the content lists: add lines at the end, never edit or reorder one already used
// (a printed Gazette would change). Each list carries a `since` per line for the same reason.

import { WEB_SINCE } from "@/chronicle/content";
import { TRANSLATIONS } from "@/lib/strings";

const line = (since, text) => ({ since, text });
const F = "2025-11-01";

// Where people live, as a noun phrase that follows "into" or "at".
export const PLACES = {
  lodging: "a room at the Lodging House",
  loopLane1: "No. 1 Loop Lane",
  flatPost: "the apartment above the Post Office",
  flatProShop: "the apartment above the Pro Shop",
  flatGazette: "the apartment above the Gazette",
  flatClubhouse: "the apartment above the Clubhouse",
  flatWorkshop: "the apartment above the Workshop",
  flatGarage: "the apartment above the Garage",
  flatRecords: "the apartment above the Records Office",
  flatBooth: "the apartment above the Starter's Booth",
};

// Where newcomers come from, as what follows "from".
export const ORIGINS = {
  "fondant-hills": "the Fondant Hills",
  "windmill-canton": "Windmill Canton",
  "pink-beak-atoll": "Pink-Beak Atoll",
  "lunar-dairy": "the Lunar Dairy",
  upTheRoad: "just up the road",
  theCoast: "the coast",
  noGolf: "a town with no golf at all",
  moreHills: "somewhere with more hills",
};

export const ARRIVALS = [
  line(F, "{name} has moved into {place}, from {origin}. The Ministry has filed the paperwork under 'Settling In'."),
  line(F, "Welcome to {name}, who comes from {origin} and has moved into {place}. Luggage: considerable."),
  line(F, "{name} moved into {place} this week, having come from {origin}. Neighbours report a lot of waving."),
  line(F, "A newcomer: {name}, from {origin}, now of {place}. Residents are asked to point out the duck."),
];

// Leaving for somewhere else, for anyone under seventy.
export const MOVES = [
  line(F, "{name} has moved out of {place}. Forwarding address: somewhere with fewer windmills."),
  line(F, "{name} has left {place} for a life on the coast. The kettle has been left for the next tenant."),
  line(F, "{name} has packed up {place} and gone travelling. Postcards are expected."),
  line(F, "{name} has left {place} after {townYears}. The Ministry has kept the forwarding address in a drawer."),
];

// Leaving, for anyone seventy or older who is not the subject of an obituary.
export const RETIREMENTS = [
  line(F, "{name} has retired to a bungalow by the sea after {townYears} in {place}. The Big Loop will be quieter."),
  line(F, "{name}, {age}, has left {place} to live nearer the grandchildren, who are said to be very good at mini golf."),
  line(F, "{name} has handed back the keys to {place} and gone to live with a sister in the provinces. The sister has been warned."),
];

// In memoriam: an opening, the habit from their hobby (HOBBIES[...].habit), and a closing.
export const OBITUARY_OPENINGS = [
  line(F, "Came to Puttington {townYears} ago and made a home of {place}."),
  line(F, "A Puttingtonian for {townYears}, lately of {place}."),
  line(F, "Arrived from {origin} {townYears} ago, and never quite left the Big Loop."),
];
export const OBITUARY_CLOSINGS = [
  line(F, "A bench on the Green now bears {first}'s name."),
  line(F, "The Big Loop has lost one of its best wavers."),
  line(F, "{first} will be missed at the Clubhouse, where the pie was always 'fine, thank you'."),
  line(F, "The Ministry has closed the file gently, and kept it near the top."),
];

// Birthdays the paper prints: every tenth town year.
export const BIRTHDAYS = [
  line(F, "{name} turns {age} today. Cake has been arranged. The cake has been told."),
  line(F, "Many happy returns to {name}, {age} today, who asked for no fuss and a cake shaped like a putter."),
  line(F, "{name} is {age} today and has asked the Gazette not to mention it."),
];

// Each hobby: two pieces of news and the habit an obituary remembers.
export const HOBBIES = {
  marrows: {
    news: [
      line(F, "{name} took second in the pumpkin show and has asked for a recount. There is no recount."),
      line(F, "{name}'s pumpkin is now larger than {first}'s wheelbarrow. A second wheelbarrow has been ordered."),
    ],
    habit: "Grew pumpkins of real promise and spoke to them encouragingly.",
  },
  trombone: {
    news: [
      line(F, "{name} has taken up the trombone. The neighbours have taken up earplugs."),
      line(F, "{name} played the trombone at the bandstand on the Green. The ducks attended."),
    ],
    habit: "Played the trombone at the bandstand on Sundays, only slightly flat.",
  },
  birds: {
    news: [
      line(F, "{name} reports a heron on the duck pond. The heron has not confirmed."),
      line(F, "{name} has spotted forty kinds of bird on the Big Loop, and one rubber duck, which was disallowed."),
    ],
    habit: "Knew every bird on the Big Loop, and some of them by first name.",
  },
  jigsaws: {
    news: [
      line(F, "{name} has finished a five-thousand-piece jigsaw of the fountain, bar one piece. The piece is believed to be in the fountain."),
      line(F, "{name} is doing a jigsaw of the sky. Progress is blue."),
    ],
    habit: "Finished jigsaws nobody else would start.",
  },
  kites: {
    news: [
      line(F, "{name}'s kite was last seen over the windmill, heading north."),
      line(F, "{name} flew a kite shaped like a flamingo over the Green. The flamingos were not consulted."),
    ],
    habit: "Flew kites on the Green whenever the weather section said 'breezy', which was always.",
  },
  pottery: {
    news: [
      line(F, "{name} has made a teapot. It does not pour, but it is a very handsome teapot."),
      line(F, "{name} has opened a pottery stall by the Post Office. Every mug is slightly different, on purpose."),
    ],
    habit: "Made mugs for half the town, no two the same.",
  },
  baking: {
    news: [
      line(F, "{name}'s scones have been described by the Clubhouse as 'competition'. The Clubhouse is not pleased."),
      line(F, "{name} baked a cake shaped like the giant golf ball. It was gone in under a minute."),
    ],
    habit: "Baked for every birthday on the Big Loop, invited or not.",
  },
  bowls: {
    news: [
      line(F, "{name} has joined the lawn bowls club and lost to the Slowcombes. Everybody loses to the Slowcombes."),
      line(F, "{name} bowled a perfect end on Sunday and has not stopped mentioning it."),
    ],
    habit: "Played bowls every Sunday and lost to the Slowcombes with great dignity.",
  },
  stars: {
    news: [
      line(F, "{name} has bought a telescope and reports that the moon is still there."),
      line(F, "{name} has named a star after the giant duck. The star has not been told."),
    ],
    habit: "Watched the stars from the Green and pointed out the moon to anyone who asked, and several who did not.",
  },
  bees: {
    news: [
      line(F, "{name} is keeping bees. The bees are reported to be thriving and well behaved."),
      line(F, "{name}'s first jar of honey has been sold to the Clubhouse for one pie."),
    ],
    habit: "Kept bees, and gave the honey away in jars with handwritten labels.",
  },
  ballroom: {
    news: [
      line(F, "{name} has taken up ballroom dancing and is looking for a partner who can keep up."),
      line(F, "{name} waltzed the whole Big Loop for charity. The snail was lapped twice."),
    ],
    habit: "Danced at every fete, mostly the waltz.",
  },
  teaspoons: {
    news: [
      line(F, "{name} now owns three hundred teaspoons, and only a few of them are from the Clubhouse."),
      line(F, "{name}'s teaspoon collection has a new star: a spoon with a tiny windmill on it."),
    ],
    habit: "Collected teaspoons, and could tell you where every one had come from.",
  },
  duckPainting: {
    news: [
      line(F, "{name} is painting the giant duck, one canvas a week. It is a very patient duck."),
      line(F, "{name}'s painting of the duck is on show at the Clubhouse, beside the pie."),
    ],
    habit: "Painted the giant duck more times than anyone, never the same way twice.",
  },
  pigeons: {
    news: [
      line(F, "{name}'s racing pigeon came home from Windmill Canton in record time, then left again."),
      line(F, "{name} has trained a pigeon to deliver the Gazette. It delivers it to the pond."),
    ],
    habit: "Raced pigeons, and always knew which way the wind was blowing.",
  },
  crosswords: {
    news: [
      line(F, "{name} finished the Gazette crossword in four minutes and has written in to say it was too easy."),
      line(F, "{name} is stuck on seven across. Seven across is 'putt'."),
    ],
    habit: "Did the Gazette crossword every morning, in ink.",
  },
};

// News that can happen to anyone, by key (content.js GENERAL_NEWS).
export const GENERAL_NEWS = {
  door: line(F, "{name} has painted their front door a colour the Ministry is still trying to name."),
  hat: line(F, "{name} has a new hat. It is a very large hat. Please give way on the Big Loop."),
  goose: line(F, "{name} has adopted a goose. Or the goose has adopted {first}. Inquiries continue."),
  gnome: line(F, "{name} is in a long-running staring contest with the giant gnome. The gnome is ahead."),
  lostBall: line(F, "{name} found a golf ball in the fountain and handed it in. It was the fountain's."),
  letter: line(F, "{name} has written to the Gazette about the windmill. The windmill has not replied."),
  umbrella: line(F, "{name} has lost an umbrella somewhere on the Big Loop. It is green, with a duck handle."),
  fountain: line(F, "{name} threw a coin in the fountain and wished for a hole in one. The Ministry cannot comment."),
  pie: line(F, "{name} has eaten the Clubhouse's pie of the day thirty days running and is to receive a certificate."),
  mapLost: line(F, "{name} got lost on the Big Loop, which is a circle. A search party found {first} by the pineapple."),
};

// The lines of a dated list that exist on `day`.
export function linesOn(list, day) {
  return list.filter((entry) => entry.since <= day).map((entry) => entry.text);
}

// A template with its slots filled. An unknown slot is left as it is, so a test can find it.
export function fill(text, vars) {
  return String(text).replace(/\{(\w+)\}/g, (whole, key) => (vars[key] === undefined ? whole : String(vars[key])));
}

// The Town Pages' own words: headings, buttons, the quiet-day line.
export const PAGE = {
  title: "Town Pages",
  comings: "Comings and goings",
  around: "Around town",
  memoriam: "In memoriam",
  notices: "Notices",
  weather: "Weather",
  weatherStory: "Weather story",
  newcomer: "New in town",
  quiet: "A quiet day in Puttington. The Ministry has nothing to report, and is relieved.",
  find: "Find {first} on the Big Loop",
  earlier: "Earlier edition",
  later: "Later edition",
  // The masthead (docs/paper-look.md). The issue counts editions from the first; a volume is a town year.
  volume: "Vol. {volume} · No. {n}",
  price: "Price: one tee",
  motto: "All the news that fits on a putting green.",
};

// The Notices box in the Town Pages (src/lib/town-day.js decides which run). The Ministry, as ever.
// The golden ball's notice never says where it is (owner, 2026-11-29): it is always lost, and in the copy of a player
// who has found today's it reads as found instead (`ballFound`, swapped in by src/components/game/TownPages.jsx).
export const NOTICES = {
  lostBall: "Lost: one golden ball, somewhere about town. Finder keeps it.",
  ballFound: "Found: one golden ball, by a sharp-eyed citizen. The search is called off.",
  plaque: "Plaque: a bench on the Green now bears the name of {name}.",
  vacant: "To let: {place}. The Ministry has the key, and a spare.",
};

// The attractions on the Big Loop by name (TOWN.landmarks ids). The golden ball's notice no longer names one
// (owner, 2026-11-29); kept, every attraction named, for anything that speaks of them.
export const LANDMARKS = {
  golfball: "giant golf ball",
  windmill: "windmill",
  duck: "giant rubber duck",
  rocket: "rocket",
  donut: "giant donut",
  pineapple: "pineapple",
  trailhead: "trailhead sign",
  gnome: "giant gnome",
  mushrooms: "glowing mushrooms",
  puffball: "puffball",
  hotdog: "hot dog",
  snail: "snail",
  dinosaur: "dinosaur",
};

// What the Chronicle's homes say when tapped and nobody is in to answer (the Lodging House always has someone).
export const HOMES = {
  "lodging-house": { name: "The Lodging House", empty: "Rooms available. Ring the bell. The bell does not work, but ring it anyway." },
  "loop-lane-1": { name: "No. 1 Loop Lane", empty: "Nobody's home. The sign out front says it's to let." },
};


// ---------------------------------------------------------------------------------------------
// A PLAYER'S OWN COPY (src/chronicle/lens.js). Once Ministry Permits keeps friendships, the shared Chronicle is
// told personally: the same event, read as news about a friend. These are still the Gazette, so still the
// Ministry: dry, fond, never cheeky. They speak of "a friend of yours" and never name the player.
//
// A friend leaving: {name}, {place}, {townYears} as above.
export const FRIEND_MOVES = [
  line(F, "{name}, a friend of yours, has moved out of {place} after {townYears}. The Ministry is sorry to see them go, and suspects you are too."),
  line(F, "Your friend {name} has packed up {place} and gone. The forwarding address is in the Ministry's drawer, with the spare string."),
  line(F, "{name} has left {place}. The Gazette notes, for this reader only, that they were a friend of yours, and that they waved."),
];
// A friend retiring. (A friend's obituary is everyone's: the same words for every player.)
export const FRIEND_RETIREMENTS = [
  line(F, "Your friend {name} has retired to a bungalow by the sea after {townYears} in {place}. The Ministry expects a postcard, and so, it suspects, do you."),
  line(F, "{name}, a friend of yours, has handed back the keys to {place} and gone to live by the sea. The deckchair went first."),
  line(F, "After {townYears} in {place}, your friend {name} has retired to the coast. The Big Loop has been asked to carry on regardless."),
];
// A friend's milestone birthday.
export const FRIEND_BIRTHDAYS = [
  line(F, "Your friend {name} is {age} today. The Ministry passes on its regards, and suggests you pass on yours."),
  line(F, "{name}, a friend of yours, turns {age} today. A card would not go amiss. The Ministry has checked."),
];

// LETTERS. A friend who leaves writes twice: a note on the day they go, and a postcard a week later. These are
// the friend's own words, so they are the townsfolk's voice: warm, a little odd, never cheeky, never naming
// the player. Signed with {first}. Where the letters are read (the Post Office) is Ministry Permits' to build.
export const LETTER_DAYS = 7; // how long after leaving the postcard arrives
export const FAREWELL_LETTERS = [
  line(F, "Dear friend, I've left {place}, and the kettle. Thank you for every hello on the Big Loop. Yours, {first}"),
  line(F, "Dear friend, by the time you read this the van will be halfway up the road. Look after the fountain for me. {first}"),
  line(F, "Dear friend, I meant to say goodbye properly and then I packed the doorbell. Puttington felt like home because of you. {first}"),
];
export const POSTCARDS = [
  line(F, "Greetings from my new place! The neighbours don't play golf. I'm working on them. Miss you. {first}"),
  line(F, "Settled in at last. There's a hill outside my window and I keep wanting to putt up it. Say hello to the Big Loop. {first}"),
  line(F, "All unpacked except one box, which I suspect is just more mugs. Wish you were here. {first}"),
];

// What a feud is about (content.js FEUD_SUBJECTS), as a noun phrase: "a dispute over {subject}".
export const FEUD_SUBJECTS = {
  marrowShow: "the pumpkin show",
  hedge: "a hedge one inch over the line",
  bench: "the bench by the pond",
  bunting: "the right way to hang bunting",
  gnome: "whether the gnome moved",
  pie: "the Clubhouse pie",
};

// Feuds in Around Town, from FEUD_NOTICES_SINCE. Slots: {a}, {b} the two full names, {subject}.
const W = WEB_SINCE;
export const FEUD_STARTS = [
  line(W, "{a} and {b} are in dispute over {subject}. The Ministry has been asked to take a side and has declined."),
  line(W, "A disagreement has broken out between {a} and {b}, concerning {subject}. Neighbours report pointed waving."),
];
// How a feud ends: one or the other, by seed.
export const FEUD_MADE_UP = [
  line(W, "{a} and {b} have settled their differences over {subject}. A cake was involved."),
  line(W, "{a} and {b} have shaken hands over {subject}. The Ministry has closed the file, with some relief."),
];
export const FEUD_FORGOTTEN = [
  line(W, "The dispute between {a} and {b} over {subject} appears to have been forgotten. Neither recalls who started it."),
  line(W, "{a} and {b} are speaking again. Asked about {subject}, both said: about what?"),
];

// The social web's second pass: every line is in src/lib/strings.js (the words), dated here. Slots: {a}, {b}, {subject}.
const en = (key) => line(W, TRANSLATIONS.en[key]);
export const FEUD_SETTLED = [en("webFeudSettled1"), en("webFeudSettled2")];
export const FEUD_BECAME_FRIENDS = [en("webFeudFriends1"), en("webFeudFriends2")];
// A step reached, as Around Town reports it, by the step.
export const TIE_NOTICES = {
  friend: [en("webNoticeFriend1"), en("webNoticeFriend2")],
  "close-friend": [en("webNoticeClose1"), en("webNoticeClose2")],
  "old-rival": [en("webNoticeOldRival1"), en("webNoticeOldRival2")],
  "grudging-respect": [en("webNoticeRespect1"), en("webNoticeRespect2")],
};
// Kinds of item the social web puts in Around Town: a player's own copy keeps them all (src/chronicle/lens.js).
export const WEB_NOTICE_KINDS = ["feudStart", "feudEnd", "tieNews", "spatStart", "spatEnd", "localFeudStart", "localFeudEnd", "provinceRivalry", "golfStandings"];

// What a spat, a province's own quarrel and a province rivalry are about, as noun phrases (the words are in strings.js).
const t = (key) => TRANSLATIONS.en[key];
export const SPAT_SUBJECTS = { trophy: t("webSpatTrophy"), boundaryHedge: t("webSpatBoundaryHedge"), signpost: t("webSpatSignpost"), bandstand: t("webSpatBandstand"), recipe: t("webSpatRecipe"), mascot: t("webSpatMascot") };
export const DISTRICT_FEUD_SUBJECTS = { noticeboard: t("webFeudNoticeboard"), goodBench: t("webFeudGoodBench"), sweeping: t("webFeudSweeping"), sunnySpot: t("webFeudSunnySpot"), waving: t("webFeudWaving") };
// Each subject in PROVINCE_RELATIONS needs a phrase here (tests/feud-scales.test.js).
export const RELATION_SUBJECTS = { "duck-race": t("webRelationDuckRace") };
// Puttington against a province. Slots: {province}, {subject}.
export const SPAT_STARTS = [en("webSpatStart1"), en("webSpatStart2")];
export const SPAT_ENDS = {
  "made-up": [en("webSpatMadeUp1"), en("webSpatMadeUp2")],
  forgotten: [en("webSpatForgotten1"), en("webSpatForgotten2")],
  settled: [en("webSpatSettled1"), en("webSpatSettled2")],
};
// Two provinces at odds, now and then. Slots: {a}, {b}, {subject}, {years}.
export const RELATION_NOTICES = [en("webRelationNotice1"), en("webRelationNotice2")];
// A quarrel inside a founding province. Slots: {a}, {b}, {province}, {subject}.
export const LOCAL_FEUD_STARTS = [en("webLocalFeudStart1"), en("webLocalFeudStart2")];
export const LOCAL_FEUD_ENDS = [en("webLocalFeudEnd1"), en("webLocalFeudEnd2")];

// Golf rivalries: the holes and margins the townsfolk's scores are told in, and the weekly note in Around Town.
export const GOLF_HOLES = [t("webGolfHole1"), t("webGolfHole2"), t("webGolfHole3"), t("webGolfHole4"), t("webGolfHole5")];
export const GOLF_MARGINS = [t("webGolfStroke1"), t("webGolfStroke2"), t("webGolfStroke3")];
export const GOLF_STANDINGS = [en("webStandings1"), en("webStandings2")];
