// The voice rules for everything townsfolk say, as data a test can check (tests/voice.test.js). PURE.
//
// AGENTS.md (Game UI, Voice) is the guide; this file is how it is held when nobody is reading every line:
//   - Two registers. The Ministry is never cheeky. The townsfolk may be, about one line in three or four,
//     never more than one per person, and never anyone who could read as a child.
//   - A cheeky line must work as a clean golf joke, using golf's own words. The lexicon below is the check
//     that catches drift; a person reading the line is still the real gate.
//   - Nothing from the blocklist, in any line, cheeky or not: no anatomy, no sex words, no alcohol.
//   - Never about the player: townsfolk templates have no slot for the player's name, and a line never
//     addresses the player's body.
//   - One joke per line, short enough to read in the speech bubble before it goes.
//   - Needling (owner, 2026-11-14; docs/design/m6-companions-conversations-desk.md 3.4): a line marked `needle` may rib
//     the player's golf and choices, never the player themselves. Only prickly or mischief people have them, never
//     anyone clean, and a needle is never their cheeky line. When a needle may be said is the conversation's rule
//     (mayNeedle in src/dialogue/conversation.js); this file holds the words.

export const REGISTERS = ["ministry", "townsfolk"];

// Golf's own words. A cheeky line must use at least one (whole words; "balls" counts as "ball").
export const GOLF_LEXICON = ["ball", "stroke", "hole", "shaft", "grip", "tee", "lay up", "length", "long", "stiff", "rough", "handicap", "putt", "sink", "size"];

// Words no townsperson says. Matched as whole words, case-insensitively, so "putt" never trips "butt".
export const BLOCKLIST = [
  "sex", "sexy", "naked", "nude", "nipple", "boob", "boobs", "breast", "breasts", "butt", "bum", "arse", "ass", "crotch", "groin",
  "penis", "dick", "cock", "pussy", "willy", "testicle", "testicles", "nuts", "horny", "orgasm", "erection", "aroused", "kinky",
  "beer", "wine", "whisky", "whiskey", "vodka", "gin", "rum", "booze", "boozy", "drunk", "tipsy", "pint", "pints", "cocktail", "hangover",
  "that's what she said",
];

// Needling. A needle must name the play or the choice (a golf word, a word of the game's own play, or one of the
// choice slots a template fills), and must never be a statement about the player: their looks, name, body, character,
// background or worth. The lists catch drift; a person reading the line is still the real gate.
export const NEEDLE_SLOTS = ["{side}", "{route}", "{hole}", "{strokes}"];
export const NEEDLE_PLAY = ["halved", "par", "birdie", "bogey", "green", "windmill", "round", "card", "duel", "match", "rematch", "delivery", "deliveries", "parcel", "van", "fish", "catch", "show"];
export const NEEDLE_FORBIDDEN = [
  "you are", "you're", "youre", "your face", "your name", "you look", "you sound",
  "useless", "loser", "pathetic", "stupid", "ugly", "weird", "hopeless", "idiot", "dim", "clumsy", "lazy", "boring",
  "shoes", "hair", "haircut", "clothes", "outfit", "nose", "teeth", "ears", "accent", "fat", "skinny", "weight",
];
export const NEEDLE_TEMPERAMENTS = ["prickly", "mischief"];

// One needle line's problems: [] when it is fine, otherwise { rule, ... } for each rule it breaks.
export function needleProblems(text) {
  const line = String(text || "");
  const lower = words(line);
  const problems = [...lineProblems(line)];
  const namesPlay = usesGolfWord(line) || NEEDLE_PLAY.some((word) => hasWord(lower, word)) || NEEDLE_SLOTS.some((slot) => line.includes(slot));
  if (!namesPlay) problems.push({ rule: "needle-play" });
  const about = NEEDLE_FORBIDDEN.filter((word) => hasWord(lower, word));
  if (about.length) problems.push({ rule: "needle-person", words: about });
  return problems;
}

// Lines a person read and kept although they miss a rule above, each with the reason. Keep this short:
// it is a list of known exceptions, not a way round the rules.
export const REVIEWED_EXCEPTIONS = {};

// The speech bubble is up for 4.7 seconds (TOWN.talk.seconds); this is what reads comfortably in that time.
export const MAX_LINE_LENGTH = 130;

// The bubble's limit is for what townsfolk say; the owner's desk passes its own for shorter things (a name).
// Pictographs, flags' letters, skin tones (a modifier is not itself a pictograph, and was left behind), and what
// joins or dresses them: variation selectors, the keycap, the joiner, and the tag characters of a flag sequence.
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{E0020}-\u{E007F}\p{Variation_Selector}\u20E3\u200D]/gu;

export function hasEmoji(text) {
  return String(text || "").search(EMOJI) !== -1;
}

export function stripEmoji(text) {
  return String(text || "").replace(EMOJI, "");
}

function words(text) {
  return String(text || "").toLowerCase().replace(/[’']/g, "'");
}

function hasWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(^|[^a-z'])${escaped}(s|es)?(?=$|[^a-z'])`, "i").test(text);
}

export function usesGolfWord(text) {
  const lower = words(text);
  return GOLF_LEXICON.some((word) => hasWord(lower, word));
}

export function blockedWords(text) {
  const lower = words(text);
  return BLOCKLIST.filter((word) => new RegExp(`(^|[^a-z'])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^a-z'])`, "i").test(lower));
}

// Every way a person's lines break the rules: [] when they are fine. `person` is a registry entry
// ({ key, register, clean, quips, topical, cheeky, needles? }); `text(key)` gives a line's English text; `temperament`
// is theirs (temperamentOf), needed only to check their needles.
export function voiceProblems(person, text, { temperament = person.temperament } = {}) {
  const problems = [];
  const register = person.register || "townsfolk";
  const all = [...(person.quips || []), ...(person.topical || []).map(([, key]) => key)];
  if (!REGISTERS.includes(register)) problems.push(`${person.key}: unknown register ${register}`);
  if (person.cheeky) {
    if (register === "ministry") problems.push(`${person.key}: the Ministry is never cheeky`);
    if (person.clean) problems.push(`${person.key}: a clean person has a cheeky line`);
    if (!(person.quips || []).includes(person.cheeky)) problems.push(`${person.key}: the cheeky line ${person.cheeky} is not one of their everyday quips`);
    if (!REVIEWED_EXCEPTIONS[person.cheeky] && !usesGolfWord(text(person.cheeky))) problems.push(`${person.key}: ${person.cheeky} is cheeky without a golf word`);
  }
  const needles = person.needles || [];
  if (needles.length) {
    if (register === "ministry") problems.push(`${person.key}: the Ministry never needles`);
    if (person.clean) problems.push(`${person.key}: a clean person has a needle line`);
    if (!NEEDLE_TEMPERAMENTS.includes(temperament)) problems.push(`${person.key}: only prickly or mischief people needle (${temperament || "no temperament"})`);
    if (person.cheeky && needles.includes(person.cheeky)) problems.push(`${person.key}: ${person.cheeky} is a needle and their cheeky line`);
    for (const key of needles) {
      const line = text(key);
      if (!line) problems.push(`${person.key}: ${key} has no English text`);
      else for (const problem of needleProblems(line)) problems.push(`${person.key}: ${key} breaks ${problem.rule}${problem.words ? ` (${problem.words.join(", ")})` : ""}`);
    }
  }
  for (const key of all) {
    const line = text(key);
    if (!line) {
      problems.push(`${person.key}: ${key} has no English text`);
      continue;
    }
    const blocked = blockedWords(line);
    if (blocked.length) problems.push(`${person.key}: ${key} says ${blocked.join(", ")}`);
    if (line.length > MAX_LINE_LENGTH) problems.push(`${person.key}: ${key} is ${line.length} characters (most ${MAX_LINE_LENGTH})`);
  }
  return problems;
}

// One line as it is being written (the owner's desk checks every line it is typed with this): [] when it is
// fine, otherwise { rule, ... } for each rule it breaks. The same rules the tests hold the cast to.
export function lineProblems(text, { max = MAX_LINE_LENGTH } = {}) {
  const line = String(text || "");
  const problems = [];
  const blocked = blockedWords(line);
  if (blocked.length) problems.push({ rule: "blocked", words: blocked });
  if ([...line].length > max) problems.push({ rule: "length", length: [...line].length, max });
  if (hasEmoji(line)) problems.push({ rule: "emoji" });
  return problems;
}
