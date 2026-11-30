// What Chronicle residents say when tapped. PURE DATA plus `linesFor`.
import { WEB_SINCE, era, itemsOn } from "@/chronicle/content";
import { weatherSaying } from "@/weather/words";
import { TRANSLATIONS } from "@/lib/strings";
//
// Kept here rather than in src/lib/strings.js, like the Town Pages: these lines are filled with names and places.
//
// VOICE: residents are townsfolk (AGENTS.md, Voice): silly, wry, about themselves, the town and each other,
// never about the player. Residents' lines are all CLEAN for now: the one-cheeky-line-per-person rule is
// kept by the fixed cast's hand-picked lines, and a template cannot be checked the way a single line can.
// The dead are only ever mentioned through REMEMBERING, which is always gentle. Every line here is checked
// by src/dialogue/voice.js (tests/residents.test.js).
//
// The weather lines are src/weather/words.js (SAYINGS), held to the same rules.
//
// Slots: {first} the speaker's first name, {place}, {origin}, {neighbour} another resident's full name,
// {neighbourHobby} what that neighbour does, {gone} someone the town remembers, {rival} a rival's full name,
// {hobby} what the speaker does, {subject} what a feud is about.

// For their first week in town, said once a day before anything else.
export const NEWCOMER = [
  "I've just moved into {place}. Everybody keeps pointing at the duck.",
  "Just arrived from {origin}. Is it always this sunny, or is it showing off?",
  "First week in Puttington. I've found the pie. I'm told that's most of it.",
];

// Everyday lines, by the resident's voice (content.js VOICES).
export const VOICE = {
  oversharer: ["I had two eggs this morning. The second one was better. I thought you should know.", "I've been round the Big Loop since six. My knees have filed a complaint."],
  pedant: ["Technically the Big Loop is an oval. Nobody listens.", "The giant golf ball is three per cent too small for a giant golf ball. I've measured."],
  gossip: ["Between us, the gnome moves at night. I've seen nothing, but I've heard plenty.", "The Clubhouse changed the pie and told nobody. I'm telling everybody."],
  optimist: ["Lovely day for it. Whatever it is, it's a lovely day for it.", "Lost my ball in the pond again. The pond must really want it."],
  worrier: ["Do you think the duck is lonely? It's very big, and it's the only one.", "I check the windmill is still turning every morning. It always is. I check anyway."],
  deadpan: ["The donut is not edible. I have checked twice.", "I came for a weekend. The weekend is going well."],
};

// About their hobby (content.js HOBBIES), in the first person.
export const HOBBY = {
  marrows: "My pumpkin is coming along. I talk to it every morning. It's a very good listener.",
  trombone: "I'm learning the trombone. The ducks have started standing further away.",
  birds: "I saw a heron on the pond this morning. Or a very tall duck. I've written down both.",
  jigsaws: "I'm doing a jigsaw of the fountain. I'm missing one piece. I've checked the fountain.",
  kites: "My kite's gone over the windmill again. It'll come back. They usually do.",
  pottery: "I made a mug. It holds tea if you tilt it the right way. I'll show you the way.",
  baking: "I've made scones. The Clubhouse has heard. The Clubhouse is not happy.",
  bowls: "I lost to the Slowcombes at bowls. Everyone loses to the Slowcombes. I wanted to be different.",
  stars: "I've bought a telescope. The moon is still there. I'll keep an eye on it.",
  bees: "My bees are doing well. They've asked for nothing but flowers and quiet. Good bees.",
  ballroom: "I'm taking up ballroom dancing. I need a partner who doesn't mind their feet.",
  teaspoons: "I collect teaspoons. I have one with a windmill on it. It's my favourite. Don't tell the others.",
  duckPainting: "I'm painting the giant duck. It holds very still. Better than my last model.",
  pigeons: "My pigeon went to Windmill Canton and back before lunch. Then it went again. Showing off.",
  crosswords: "Seven across in the Gazette is 'putt'. It's always 'putt'.",
};

// What someone does, for gossip: follows "is very keen on" (content.js HOBBIES).
export const HOBBY_LABELS = {
  marrows: "pumpkins",
  trombone: "the trombone",
  birds: "birdwatching",
  jigsaws: "jigsaws",
  kites: "kites",
  pottery: "pottery",
  baking: "baking",
  bowls: "lawn bowls",
  stars: "the stars",
  bees: "bees",
  ballroom: "ballroom dancing",
  teaspoons: "teaspoons",
  duckPainting: "painting the duck",
  pigeons: "pigeons",
  crosswords: "the crossword",
};

// About another resident in town today.
export const GOSSIP = [
  "Have you met {neighbour}? Lovely. Very keen on {neighbourHobby}. Very keen.",
  "{neighbour} is very keen on {neighbourHobby}, I hear. I hear a lot. Thin walls.",
];

// The same, in a speaker's own temperament (src/people/web.js). Dated, added to GOSSIP from WEB_SINCE. Each
// passes the voice rules and is about the neighbour, never the player.
export const GOSSIP_BY_TEMPERAMENT = {
  sunny: [era(WEB_SINCE, ["{neighbour} is a treasure. Ask about {neighbourHobby}. Bring a chair."])],
  prickly: [era(WEB_SINCE, ["{neighbour} goes on about {neighbourHobby}. I've stopped nodding. They haven't noticed."])],
  shy: [era(WEB_SINCE, ["{neighbour} likes {neighbourHobby}. It's nice."])],
  proper: [era(WEB_SINCE, ["{neighbour} keeps up {neighbourHobby} at sensible hours. I've checked."])],
  mischief: [era(WEB_SINCE, ["I told {neighbour} the Ministry had banned {neighbourHobby}. The face on them."])],
};

// A shy resident's gossip comes up on one day in this many.
export const SHY_GOSSIP_DAYS = 3;

// About their rival. Dated.
export const RIVAL = [era(WEB_SINCE, ["{rival} says they're better than me at {hobby}. We'll see about that.", "I saw {rival} practising {hobby} at dawn. So I've started getting up at four."])];

// The social web's second pass: the words are in src/lib/strings.js, dated here. {other} is the other person.
const lines = (...keys) => [era(WEB_SINCE, keys.map((key) => TRANSLATIONS.en[key]))];

// A rival, once it has mellowed, by the step it is on (src/lib/relations.js). `rival` itself is RIVAL, above.
export const RIVAL_BY_STEP = {
  "old-rival": lines("webSayOldRival1", "webSayOldRival2"),
  "grudging-respect": lines("webSayRespect1", "webSayRespect2"),
};
// Someone they have just grown closer to, for a fortnight after.
export const TIE_NEWS = {
  friend: lines("webSayFriend1", "webSayFriend2"),
  "close-friend": lines("webSayClose1", "webSayClose2"),
  "old-rival": lines("webSayOldRival1", "webSayOldRival2"),
  "grudging-respect": lines("webSayRespect1", "webSayRespect2"),
};

// About a spat between Puttington and a province, from whichever side they are on. {province}, {subject}.
export const SPAT_HOME = lines("webSaySpatHome1", "webSaySpatHome2");
export const SPAT_TOWN = lines("webSaySpatTown1", "webSaySpatTown2");
// From inside the province. {subject}.
export const SPAT_LOCAL = lines("webSaySpatLocal1", "webSaySpatLocal2");
// A quarrel inside a province. {rival}, {subject}.
export const LOCAL_FEUD = lines("webSayLocalFeud1", "webSayLocalFeud2");
// About the province their own is at odds with (PROVINCE_RELATIONS). {province}, {subject}.
export const RELATION_TALK = lines("webSayRelation1", "webSayRelation2");

// A golf rival's week: their own fictional score, won or lost (src/people/world-web.js, golfWeek). {other}, {strokes}, {hole}.
export const GOLF_WON = lines("webSayGolfWon1", "webSayGolfWon2");
export const GOLF_LOST = lines("webSayGolfLost1", "webSayGolfLost2");

// In a feud, by what it is about (content.js FEUD_SUBJECTS). Dated.
export const FEUD_ABOUT = {
  marrowShow: [era(WEB_SINCE, ["The pumpkin show is a matter of honour now. {rival} knows what they did."])],
  hedge: [era(WEB_SINCE, ["The hedge is a matter of principle now. One inch is one inch, as I've told {rival}."])],
  bench: [era(WEB_SINCE, ["That bench by the pond is mine on weekdays. {rival} has been told. In writing."])],
  bunting: [era(WEB_SINCE, ["There is a right way to hang bunting. {rival} has been shown it twice."])],
  gnome: [era(WEB_SINCE, ["The gnome moved. {rival} says it didn't. One of us is lying to a gnome."])],
  pie: [era(WEB_SINCE, ["The Clubhouse pie was better before. {rival} disagrees, loudly, at the counter."])],
};

// In a feud, in their own temperament. Dated.
export const FEUD_BY_TEMPERAMENT = {
  sunny: [era(WEB_SINCE, ["{rival} and I differ about {subject}. I baked to apologise. They sent it back."])],
  prickly: [era(WEB_SINCE, ["Don't mention {subject} to me. And don't mention {rival}."])],
  shy: [era(WEB_SINCE, ["It's about {subject}. I'd rather not say."])],
  proper: [era(WEB_SINCE, ["I have written to the Ministry about {subject}. Twice. {rival} has been copied in."])],
  mischief: [era(WEB_SINCE, ["I may have done something, regarding {subject}. {rival} may never know."])],
};

// About someone else's feud. Dated.
export const FEUD_HEARD = [era(WEB_SINCE, ["{neighbour} and {rival} aren't speaking. It's about {subject}.", "Don't sit between {neighbour} and {rival}. It's {subject} again."])];

// About someone the town remembers (an obituary in the last month). Always gentle, never a joke.
export const REMEMBERING = [
  "The Big Loop's quieter without {gone}. I wave at the bench anyway.",
  "I sat on {gone}'s bench this morning. It's a good bench. {gone} would be pleased.",
  "I still look for {gone} by the fountain. Habit. A nice one.",
];

function fill(text, vars) {
  return text.replace(/\{(\w+)\}/g, (whole, key) => (vars[key] === undefined ? whole : String(vars[key])));
}

// What a resident says on a day: { topical, quips, lines } in the shape the dialogue engine takes, with
// `lines` mapping each line key to its words. Topical lines carry the "today" tag (said once a day, first):
// arrival talk for a newcomer, then a remembrance if the town is remembering someone. `town` is everyone
// living in town that day; `remembered` the people the town remembers; `words` the PLACES and ORIGINS; `web`
// what the social web says about them today (webOf in src/people/web.js) and `temperament` theirs.
export function linesFor(resident, { town = [], remembered = [], day = "", words = {}, hash = () => 0, weather = null, web = null, temperament = null }) {
  const vars = { first: resident.first, place: words.PLACES?.[resident.place] || "", origin: words.ORIGINS?.[resident.origin] || "" };
  const lines = {};
  const topical = [];
  const quips = [];
  const add = (list, key, text, extra = {}) => {
    lines[key] = fill(text, { ...vars, ...extra });
    list.push(key);
  };
  if (resident.newcomer) add(topical, "new", NEWCOMER[hash(`${resident.id}|new|${day}`) % NEWCOMER.length]);
  if (remembered.length) {
    const gone = remembered[hash(`${resident.id}|gone|${day}`) % remembered.length];
    add(topical, "gone", REMEMBERING[hash(`${resident.id}|remember`) % REMEMBERING.length], { gone: gone.first });
  }
  // The day's weather (src/weather/), once a day, after any arrival talk or remembrance.
  if (weather) add(topical, "wx", weatherSaying(weather, resident.id));
  for (const [i, text] of (VOICE[resident.voice] || []).entries()) add(quips, `v${i}`, text);
  if (HOBBY[resident.hobby]) add(quips, "hobby", HOBBY[resident.hobby]);
  // Gossip names someone they are really tied to, a different one by the day. Nobody to name, no gossip.
  const gossip = web?.gossip || [];
  const speaks = temperament !== "shy" || hash(`${resident.id}|shy|${day}`) % SHY_GOSSIP_DAYS === 0;
  if (gossip.length && speaks) {
    const other = gossip[hash(`${resident.id}|gossip|${day}`) % gossip.length];
    const templates = [...GOSSIP, ...itemsOn(GOSSIP_BY_TEMPERAMENT[temperament] || [], day)];
    add(quips, "gossip", templates[hash(`${resident.id}|gossip`) % templates.length], { neighbour: other.name, neighbourHobby: HOBBY_LABELS[other.hobby] || "the Big Loop" });
  }
  const one = (list, salt) => {
    const lines = itemsOn(list || [], day);
    return lines.length ? lines[hash(`${resident.id}|${salt}`) % lines.length] : null;
  };
  const say = (key, text, extra) => {
    if (text) add(quips, key, text, extra);
  };
  if (web?.feud) {
    const extra = { rival: web.feud.rival.name, subject: web.feud.subject };
    say("feud", one(FEUD_ABOUT[web.feud.key], "feud"), extra);
    say("feudTemper", one(FEUD_BY_TEMPERAMENT[temperament], "feudTemper"), extra);
  } else if (web?.rival) {
    if (RIVAL_BY_STEP[web.rivalStep]) say("rival", one(RIVAL_BY_STEP[web.rivalStep], "rival"), { other: web.rival.name });
    else say("rival", one(RIVAL, "rival"), { rival: web.rival.name, hobby: HOBBY_LABELS[resident.hobby] || "the Big Loop" });
  }
  if (web?.spat) say("spat", one(web.spat.home ? SPAT_HOME : SPAT_TOWN, "spat"), { province: web.spat.province, subject: web.spat.subject });
  if (web?.homeRivalry) say("relation", one(RELATION_TALK, "relation"), { province: web.homeRivalry.province, subject: web.homeRivalry.subject });
  if (web?.golf) say("golf", one(web.golf.won ? GOLF_WON : GOLF_LOST, "golf"), { other: web.golf.other, strokes: web.golf.strokes, hole: web.golf.hole });
  if (web?.news) say("tieNews", one(TIE_NEWS[web.news.step], `tieNews|${web.news.other.id}`), { other: web.news.other.name });
  if (web?.heard) say("feudHeard", one(FEUD_HEARD, "feudHeard"), { neighbour: web.heard.neighbour.name, rival: web.heard.rival.name, subject: web.heard.subject });
  return { topical: topical.map((key) => ["today", key]), quips, lines };
}