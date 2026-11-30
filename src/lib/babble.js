// The voice engine's words-to-sound part: everyone who talks to the player hums their line. PURE (no audio, no DOM):
// src/lib/sound.js plays what this schedules (playVoice), and src/lib/voices.js reveals the words in step with it.
// Read docs/voices.md.
//
// The Puttlandia hum (owner, 2026-11-18: syllable hum, a sound of the game's own, not a copy of the voices other games
// use). It is tonal, never phonetic: no letter has a sound of its own, so it never imitates a real language or accent.
//   - One hummed note per syllable, opened from a closed "mm" into a vowel colour (two vowel filters).
//   - In the town's key. Every note sits on the major pentatonic of the background music's C (src/lib/music.js), so a
//     voice sings along with the town rather than across it.
//   - A tune of one's own. Each person has a short motif, a few steps of that scale dealt from their key, that their
//     lines walk; people are known by their tune as much as their pitch.
//   - A soft putter's tap opens each sentence.
//
// A voice is dealt from the person's key (owner, 2026-11-18): the same person sounds the same to everyone, forever.
// Their figure (the body's, feminine or masculine) sets the range their note is dealt from, overlapping widely; the
// key picks within it (PITCH_RANGES; owner, 2026-11-18, changing the first rule of key alone). Temperament shapes how
// they speak; the Ministry's register (the Clerk, Inspector Fold) is even.
//
// APPEND ONLY in spirit: changing a recipe here changes how everyone in the nation sounds. Ask the owner first.
import { createSeededRng, hashString } from "@/game/rng";

// The major pentatonic, in semitones above the root.
const PENTATONIC = [0, 2, 4, 7, 9];
// C3 (MIDI 48): the root the scale is counted from.
const ROOT_MIDI = 48;
const midiHz = (note) => 440 * 2 ** ((note - 69) / 12);

// Five vowel colours, as two formants (Hz): ah, eh, ee, oh, oo. Which one a syllable gets is dealt from the syllable
// and the person (not from its letters), so it colours the hum without spelling anything.
export const VOWELS = Object.freeze([
  [760, 1250],
  [560, 1750],
  [330, 2150],
  [520, 920],
  [360, 760],
]);
// The closed hum each syllable opens from ("mm").
export const HUM = Object.freeze([260, 900]);

// How each temperament speaks (src/people/temperament.js; docs/social-web.md 3.3). Steps are scale steps.
//   range   how far the tune strays from the person's note, in steps
//   rate    syllables a second (an average: each syllable's own length varies, as speech does)
//   hold    how much of each syllable's slot is sung; the rest is the little gap that makes it talk, not drone
//   bright  the cut-off of the voice's brightness, Hz: everyone is a bright buzz (owner, 2026-11-18, liked the
//           prickly voice best), softened to taste
//   scoop   how far a word slides into its first note, in semitones (a voice that lands on notes dead-flat is a
//           machine's); `swing` is how often the slide comes from above. Within a word the voice carries from one
//           syllable's note to the next instead
//   wobble  vibrato, in semitones, only on held notes and only after they start
//   breath  how much air is in the voice, 0 to 1
//   soft    0 to 1: quieter and slower to open
//   bounce  steps added and taken away on alternate syllables
//   jitter  how much syllable lengths vary beyond what speech rhythm gives them (0.1 = 10% either way)
export const TEMPERAMENT_VOICES = Object.freeze({
  sunny: { range: 3, rate: 10.5, hold: 0.62, bright: 3200, scoop: 0.6, swing: 0.2, wobble: 0.1, breath: 0.3, soft: 0.25, bounce: 1, jitter: 0.12 },
  shy: { range: 1, rate: 8.4, hold: 0.62, bright: 1900, scoop: 0.45, swing: 0, wobble: 0, breath: 0.5, soft: 0.65, bounce: 0, jitter: 0.14 },
  prickly: { range: 2, rate: 12, hold: 0.5, bright: 5200, scoop: 0.3, swing: 0, wobble: 0, breath: 0.15, soft: 0.2, bounce: 0, jitter: 0.1 },
  mischief: { range: 3, rate: 10.8, hold: 0.58, bright: 3800, scoop: 0.9, swing: 0.5, wobble: 0.18, breath: 0.25, soft: 0.3, bounce: 0, jitter: 0.14 },
  // Proper: measured but not mechanical.
  proper: { range: 1, rate: 9.6, hold: 0.6, bright: 2800, scoop: 0.4, swing: 0.15, wobble: 0, breath: 0.32, soft: 0.35, bounce: 0, jitter: 0.07 },
});
// The Ministry: even in pitch (one note, no wobble, only the smallest lift for a question), with the personality in its
// timing (owner, 2026-11-18: the even voices sounded the most robotic): precise, a little dry, little words clipped,
// each note set down from just above like a stamp.
export const MINISTRY_VOICE = Object.freeze({ range: 0, rate: 9.8, hold: 0.55, bright: 2600, scoop: 0.3, swing: 1, wobble: 0, breath: 0.28, soft: 0.4, bounce: 0, jitter: 0.05 });

// Little words, said quickly and lightly, as speech says them.
const FUNCTION_WORDS = new Set(["a", "an", "the", "of", "to", "in", "on", "at", "for", "and", "or", "but", "is", "it", "its", "it's", "as", "be", "by", "i", "you", "we", "he", "she", "they", "my", "your", "our", "with", "from", "that", "this", "was", "are", "am", "so", "if", "not", "no", "do", "has", "have", "had", "me", "him", "her", "us", "them", "up", "out"]);

// The most sound a line makes, in seconds (about two: repetition tires people).
export const LINE_CAP = 2;
// A longer line keeps its beginning and its ending (where a question rises or a sentence settles) and the voice skips
// its middle, whose words type quickly in the gap (owner, 2026-11-18: a voice that stopped before the words did read as
// a bug). How many syllables the ending keeps, and how long the skip takes.
export const ENDING_SYLLABLES = 4;
export const SKIP_GAP = 0.22;

// A person's voice, for life. `personKey` is the registry's key ("keeper:post", "local:pink-beak-atoll:3"); `temperament`
// one of TEMPERAMENT_VOICES (sunny when unknown); `register` "ministry" for the even voice.
// The range a voice's note is dealt from, by the figure the person's body is built with (owner, 2026-11-18: the
// figure sets the range, the key picks within it), as MIDI notes. The two overlap generously (G3 to C4 in both), so
// there are deep-voiced women and light-voiced men, and nobody is pushed to an extreme. Anyone without a figure (an
// "either" name not yet dealt one, a speaker of a layer's) keeps the whole range.
export const PITCH_RANGES = Object.freeze({
  masculine: Object.freeze([48, 60]), // C3 to C4
  feminine: Object.freeze([55, 67]), // G3 to G4
  either: Object.freeze([50, 67]), // D3 to G4
});

export function voiceOf(personKey, { temperament = "sunny", register = "townsfolk", figure = null } = {}) {
  const key = String(personKey || "someone");
  const ministry = register === "ministry";
  const style = ministry ? MINISTRY_VOICE : TEMPERAMENT_VOICES[temperament] || TEMPERAMENT_VOICES.sunny;
  const rng = createSeededRng(`voice|${key}`);
  // Their note: one of the scale's notes in their figure's range (PITCH_RANGES), the key choosing which, spread
  // evenly within it.
  const notes = [];
  for (let octave = 0; octave < 3; octave++) for (const step of PENTATONIC) notes.push(ROOT_MIDI + octave * 12 + step);
  const [low, high] = PITCH_RANGES[figure] || PITCH_RANGES.either;
  const usable = notes.filter((note) => note >= low && note <= high);
  const home = Math.floor(rng() * usable.length);
  // Their tune: four steps, the first always home.
  const motif = [0];
  for (let i = 1; i < 4; i++) motif.push(Math.round((rng() * 2 - 1) * style.range));
  return Object.freeze({
    key,
    register: ministry ? "ministry" : "townsfolk",
    temperament: ministry ? null : TEMPERAMENT_VOICES[temperament] ? temperament : "sunny",
    // Index into the scale (notes counted from the root), so the tune moves in the scale's own steps.
    home: notes.indexOf(usable[home]),
    motif: Object.freeze(motif),
    rate: style.rate * (0.94 + rng() * 0.12),
    hold: style.hold,
    // Everyone is the bright wave, its brightness set by `bright` (the vowel filters need the harmonics a
    // triangle wave lacks; a triangle through them sounded hollow and mechanical).
    wave: "sawtooth",
    bright: Math.round(style.bright * (0.9 + rng() * 0.2)),
    scoop: style.scoop,
    swing: style.swing,
    jitter: style.jitter,
    wobble: style.wobble,
    // Vibrato speed, Hz.
    wobbleRate: 5 + rng() * 1.5,
    breath: style.breath,
    soft: style.soft,
    bounce: style.bounce,
    // Their timbre: every vowel filter scaled together, so two people on one note still sound like two people.
    colour: 0.9 + rng() * 0.22,
    // How the hum opens: the fraction of a syllable spent leaving the "mm".
    open: 0.22 + rng() * 0.16,
  });
}

// A voice moved `steps` notes of the scale up (or down), never past its figure's range (PITCH_RANGES): the owner's
// nudge on the desk (src/people/voice-choices.js). PURE.
export function nudgeVoice(voice, steps, figure = null) {
  const [low, high] = PITCH_RANGES[figure] || PITCH_RANGES.either;
  const midiOf = (index) => ROOT_MIDI + Math.floor(index / PENTATONIC.length) * 12 + PENTATONIC[((index % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length];
  let home = voice.home;
  const step = Math.sign(steps);
  for (let i = 0; i < Math.abs(steps); i++) {
    const next = home + step;
    const note = midiOf(next);
    if (note < low || note > high) break;
    home = next;
  }
  return home === voice.home ? voice : Object.freeze({ ...voice, home });
}

// The pitch of a scale index (notes counted up from the root), in Hz.
function scaleHz(index) {
  const octave = Math.floor(index / PENTATONIC.length);
  const step = ((index % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length;
  return midiHz(ROOT_MIDI + octave * 12 + PENTATONIC[step]);
}

const WORD = /[\p{L}\p{N}'’]+/gu;
const VOWEL_RUN = /[aeiouyàáâäãåæèéêëìíîïòóôöõøœùúûüýÿ]+/giu;

// The syllables of `text`, as { start, end } spans of it: every word split at its vowel runs (a silent final "e" is
// not one), and the spans run on into the spaces and marks after them, so together they cover the whole line.
export function syllablesOf(text) {
  const line = String(text || "");
  const cuts = [];
  for (const match of line.matchAll(WORD)) {
    const word = match[0];
    const runs = [...word.matchAll(VOWEL_RUN)].map((run) => run.index);
    if (runs.length > 1 && /[^aeiouy]e$/i.test(word) && runs[runs.length - 1] === word.length - 1) runs.pop();
    const starts = [0];
    for (let i = 1; i < runs.length; i++) {
      // Cut just before the consonant that leads into the vowel ("pa|per"), if there is one.
      const at = runs[i] > 0 && !/[aeiouy]/i.test(word[runs[i] - 1]) ? runs[i] - 1 : runs[i];
      if (at > starts[starts.length - 1]) starts.push(at);
    }
    // Digits: one syllable each, at most four (a year is said quickly).
    if (/^\p{N}+$/u.test(word)) for (let i = 1; i < Math.min(word.length, 4); i++) starts.push(i);
    starts.forEach((start) => cuts.push({ start: match.index + start, wordStart: match.index, wordEnd: match.index + word.length }));
  }
  return cuts.map((cut, i) => ({
    start: i === 0 ? 0 : cut.start,
    end: i + 1 < cuts.length ? cuts[i + 1].start : line.length,
    wordStart: cut.start === cut.wordStart,
    wordEnd: i + 1 >= cuts.length || cuts[i + 1].start >= cut.wordEnd,
    word: line.slice(cut.wordStart, cut.wordEnd),
    text: line.slice(cut.start, i + 1 < cuts.length ? cuts[i + 1].start : line.length),
  }));
}

// What follows a syllable before the next one: the marks that shape how it is said.
function markAfter(text) {
  const tail = text.replace(/^[\p{L}\p{N}'’]+/u, "");
  if (/\?/.test(tail)) return "?";
  if (/!/.test(tail)) return "!";
  if (/\.\.\.|…/.test(tail)) return "…";
  if (/[.]/.test(tail)) return ".";
  if (/[,;:–—]/.test(tail)) return ",";
  return "";
}

// How a line is said, on top of who says it (owner, 2026-11-18: inflection for how a character feels, and a tone that
// reflects how they get on with the player). Each is a nudge, never a different person:
//   step   scale steps the whole line moves (the voice's own note stays theirs)
//   range  how far the tune strays (x)        rate   pace (x)          hold   + how much of each slot is sung
//   scoop  slides (x)                          swing  + chance a slide comes from above
//   breath (x)    bright (x)    level (x)     pause  rests at marks (x)
//   lead   how long the first word is held (x): a moment's hesitation, or none
//   wink   steps the line's last syllable bends up before it lands
// The Ministry's register takes only the timing and air of these, never the pitch: it stays on one note.
export const FEELINGS = Object.freeze({
  // Pleased: up a step, a wider tune, a little quicker and brighter.
  glad: { step: 1, range: 1.35, rate: 1.06, hold: 0, scoop: 1.2, swing: 0, breath: 1, bright: 1.12, level: 1.06, pause: 0.9, lead: 1, wink: 0 },
  // Gentle, sorry or sad: down a step, a narrow tune, slower, softer and breathier, longer rests.
  tender: { step: -1, range: 0.55, rate: 0.85, hold: 0.1, scoop: 0.8, swing: -0.2, breath: 1.7, bright: 0.72, level: 0.85, pause: 1.35, lead: 1.1, wink: 0 },
  // Unsure: a hesitant first word, more and slower slides, longer rests.
  unsure: { step: 0, range: 0.8, rate: 0.92, hold: 0.04, scoop: 1.4, swing: 0.15, breath: 1.25, bright: 0.9, level: 0.92, pause: 1.45, lead: 1.45, wink: 0 },
  // A cheeky line: swoopier, with a wink at the end.
  cheeky: { step: 0, range: 1.2, rate: 1.03, hold: 0, scoop: 1.5, swing: 0.1, breath: 1.1, bright: 1.05, level: 1, pause: 1, lead: 1, wink: 2 },
  // Ribbing the player's golf (a needle): clipped and bright, with a wink.
  teasing: { step: 0, range: 1.1, rate: 1.05, hold: -0.07, scoop: 1.25, swing: 0.25, breath: 0.9, bright: 1.15, level: 1.03, pause: 0.95, lead: 1, wink: 1 },
});
// How they get on with the player (Ministry Permits' regard: warm, neutral, cool). Neutral is how they always sound.
export const REGARDS = Object.freeze({
  // A friend: a warmer, rounder voice, unhurried, smiling into notes from below.
  warm: { step: 0, range: 1.15, rate: 0.96, hold: 0.06, scoop: 1.15, swing: -0.3, breath: 1.3, bright: 0.88, level: 1, pause: 1.05, lead: 1, wink: 0 },
  // Cool: lower, flatter, clipped and quicker, little air, notes set down rather than slid into. Polite, not rude.
  cool: { step: -1, range: 0.55, rate: 1.07, hold: -0.09, scoop: 0.45, swing: 0.3, breath: 0.6, bright: 1.08, level: 0.92, pause: 0.85, lead: 1, wink: 0 },
});
const PLAIN = Object.freeze({ step: 0, range: 1, rate: 1, hold: 0, scoop: 1, swing: 0, breath: 1, bright: 1, level: 1, pause: 1, lead: 1, wink: 0 });

// One delivery from a feeling and a regard (either may be absent): steps, holds, swings and winks add; the rest multiply.
export function deliveryOf(feeling = null, regard = null) {
  const a = FEELINGS[feeling] || PLAIN;
  const b = REGARDS[regard] || PLAIN;
  const out = {};
  for (const key of Object.keys(PLAIN)) out[key] = ["step", "hold", "swing", "wink"].includes(key) ? a[key] + b[key] : a[key] * b[key];
  return out;
}

// Golf's own words stay out of these ("miss", "lost", "rest", "passed", "poor" are a putt's, not a feeling's).
const TENDER_WORDS = ["sorry", "sadly", "goodbye", "farewell", "alas", "grief", "mourn", "mourning", "lonely", "afraid", "condolences", "sympathy"];
const TENDER_PHRASES = /\b(passed away|miss (you|him|her|them)|missed (you|him|her|them)|rest in peace|in memory)\b/;
const UNSURE_WORDS = ["perhaps", "maybe", "suppose", "hmm", "um", "er", "erm", "possibly", "wonder", "unsure", "probably"];
const GLAD_WORDS = ["lovely", "wonderful", "marvellous", "splendid", "brilliant", "hooray", "congratulations", "delighted", "glorious", "smashing", "fantastic", "welcome", "thanks", "thank", "beautiful"];
const WH_WORDS = ["what", "where", "who", "whom", "whose", "why", "how", "which", "when"];

// How a line feels, read from what kind of line it is and its words: "cheeky" (a townsperson's cheeky line),
// "teasing" (a needle), "tender", "unsure", "glad", or null (said plainly). The words are English, as every line is.
export function feelingOf(text, kind = null) {
  if (kind === "cheeky") return "cheeky";
  if (kind === "needle" || kind === "teasing") return "teasing";
  if (FEELINGS[kind]) return kind;
  const line = String(text || "");
  const words = (line.toLowerCase().match(/[a-z']+/g) || []);
  const has = (list) => words.some((word) => list.includes(word));
  const count = (list) => words.filter((word) => list.includes(word)).length;
  // A tender word in a glad line ("Lovely choice. It looked lonely on that shelf.") does not make it sad.
  const tender = count(TENDER_WORDS) + (TENDER_PHRASES.test(line.toLowerCase()) ? 2 : 0);
  const glad = count(GLAD_WORDS) + (/!/.test(line) ? 1 : 0);
  if (tender > glad) return "tender";
  if (/\.\.\.|…/.test(line) || has(UNSURE_WORDS) || /\bnot sure\b|\bi think\b/.test(line.toLowerCase())) return "unsure";
  if (/!/.test(line) || has(GLAD_WORDS)) return "glad";
  return null;
}

// A line, scheduled: when each syllable is sung and when its words appear.
//   syllables: [{ at, dur, from, to (Hz), scoop (semitones the note slides in from), vowel ([f1, f2]), level (0 to
//     1), tap, silent, end }], `end` being how much of the text is shown once the syllable starts
//   sound: seconds of sound; reveal: seconds until the whole line shows; skipped: whether the voice skipped the middle
//   of a long line (its beginning and ending are sung, so the voice always finishes with the words)
//   feeling, regard: how it is said (FEELINGS, REGARDS; deliveryOf). The schedule also carries `bright` and `breath`,
//     the voice's own as this line colours them.
export function scheduleLine(text, voice, { cap = LINE_CAP, feeling = null, regard = null } = {}) {
  const line = String(text || "");
  const spans = syllablesOf(line);
  if (!spans.length || !voice) return { syllables: [], sound: 0, reveal: 0, skipped: false, length: line.length, bright: voice?.bright || 0, breath: voice?.breath || 0 };
  const ministry = voice.register === "ministry";
  const how = deliveryOf(feeling, regard);
  // The Ministry stays on its note whatever it feels.
  const lift = ministry ? 0 : how.step;
  const stray = ministry ? 1 : how.range;
  const slot = 1 / (voice.rate * how.rate);
  // Each syllable's mark, and the mark ending its sentence (for an exclamation's lift).
  const marks = spans.map((span) => (span.wordEnd ? markAfter(span.text) : ""));
  const ends = new Array(spans.length);
  let sentenceEnd = "";
  for (let i = spans.length - 1; i >= 0; i--) {
    if ([".", "?", "!", "…"].includes(marks[i])) sentenceEnd = marks[i];
    ends[i] = sentenceEnd;
  }
  // Phrases (between commas and stops): where each syllable sits in its phrase, for its tempo.
  const phrase = new Array(spans.length);
  for (let i = 0, first = 0; i < spans.length; i++) {
    if (marks[i] || i === spans.length - 1) {
      for (let k = first; k <= i; k++) phrase[k] = { k: k - first, n: i - first + 1 };
      first = i + 1;
    }
  }
  // How many syllables each word has.
  const syllablesInWord = spans.map((span, i) => {
    let n = 1;
    for (let j = i - 1; j >= 0 && !spans[j].wordEnd; j--) n++;
    for (let j = i; j < spans.length - 1 && !spans[j].wordEnd; j++) n++;
    return n;
  });
  // Each sentence's first word, for its kind of question: one asking what, where, who, why or how lifts on that word
  // and only just rises at its end; one asking yes or no rises fully.
  const opener = new Array(spans.length);
  for (let i = 0, first = 0; i < spans.length; i++) {
    opener[i] = first;
    if ([".", "?", "!", "…"].includes(marks[i])) first = i + 1;
  }
  const asksWhat = (i) => WH_WORDS.includes(spans[opener[i]].word.toLowerCase());
  const out = [];
  let at = 0;
  let sentenceStart = true;
  let walk = 0;
  let rest = 0; // the pause just taken, for a breath in before the next sentence
  for (let i = 0; i < spans.length; i++) {
    const span = spans[i];
    const mark = marks[i];
    const next = marks[i + 1];
    // Dice of this syllable's own, so the same line is always said the same way.
    const dice = (salt) => (hashString(`${voice.key}|${i}|${span.text}|${salt}`) % 1000) / 1000;
    const little = FUNCTION_WORDS.has(span.word.toLowerCase()) && syllablesInWord[i] === 1;
    // No syllable is stressed above the rest, and slides carry over every change of note, word boundaries or not: the
    // owner heard both ways and kept this one (2026-11-18; docs/voices.md, "By ear").
    let step = Math.round(voice.motif[walk % voice.motif.length] * stray) + (voice.bounce && walk % 2 ? voice.bounce : 0) + lift;
    walk += 1;
    let glide = 0; // steps the note slides across the syllable
    let level = (little ? 0.68 : 0.8) * (0.93 + dice("level") * 0.14) * how.level;
    const question = ends[i] === "?";
    const what = question && asksWhat(i);
    // A question asking what or how lifts on its first word.
    if (what && i === opener[i] && !ministry) step += 1;
    if (ends[i] === "!" && !ministry) {
      step += 1;
      level *= 1.12;
    }
    // A question rises over its last two syllables; the Ministry's only just.
    if (mark === "?") glide = ministry || what ? 1 : 2;
    else if (next === "?" && !what) step += ministry ? 0 : 1;
    // A full stop settles; an exclamation lifts and lands; a trailing "..." sinks further.
    if (mark === ".") glide = -1;
    if (mark === "…") glide = -2;
    if (mark === "!" && !ministry) glide = 1;
    // A wink: the line's last syllable bends up before it lands.
    if (i === spans.length - 1 && how.wink > 0 && !ministry && glide <= 0) glide = how.wink;
    const index = voice.home + step;
    const from = scaleHz(index);
    const to = glide ? scaleHz(index + glide) : from;
    const pick = hashString(`${voice.key}|${span.text.toLowerCase()}|${i % 3}`) % VOWELS.length;
    const vowel = VOWELS[pick].map((f) => Math.round(f * voice.colour));
    // Timing, as speech has it:
    //   - a phrase starts unhurried, runs on through its middle and draws out its last two syllables
    //   - little words ("the", "of", "a") are tossed off
    //   - longer syllables take longer; no two are quite alike (the Ministry least of all)
    const { k, n } = phrase[i];
    const tempo = n < 3 ? 1.05 : k === 0 ? 1.06 : k === n - 1 ? 1.28 : k === n - 2 ? 1.1 : 0.92;
    const letters = span.text.replace(/[^\p{L}\p{N}]/gu, "").length;
    const size = Math.min(1.3, Math.max(0.8, 0.72 + letters * 0.09));
    const weight = little ? 0.72 : 0.94;
    const jitter = 1 + (dice("len") * 2 - 1) * voice.jitter;
    // A hesitation on the first word, when the feeling calls for one.
    const lead = i < (spans.findIndex((x) => x.wordEnd) + 1 || 1) ? how.lead : 1;
    const length = slot * tempo * size * weight * jitter * lead * (glide ? 1.25 : 1);
    // Sung through within a word (its syllables run together); a word's end leaves the gap that separates words.
    const hold = Math.max(0.3, Math.min(0.95, (span.wordEnd ? voice.hold : voice.hold + 0.3) + how.hold));
    // The slide into the note: from the note before whenever the note changes (the voice carries across); on the same
    // note, from a little below (or above, as often as `swing` says). Its time follows the syllable's length, so a long
    // syllable leans in slowly and a quick one snaps.
    const prev = out[out.length - 1];
    const carried = prev && prev.from !== from;
    const scoop = carried
      ? round(Math.max(-4, Math.min(4, 12 * Math.log2(prev.to / from))) * 0.8)
      : round(voice.scoop * how.scoop * 0.7 * (0.65 + dice("scoop") * 0.7) * (dice("swing") < voice.swing + how.swing ? 1 : -1));
    const dur = length * hold;
    const slide = round(Math.max(0.025, Math.min(0.08, dur * (carried ? 0.45 : 0.3))));
    // Breath: a soft "h" opens a phrase; after a full stop's rest the voice breathes in before going on.
    out.push({
      at: round(at),
      dur: round(dur),
      from: round(from),
      to: round(to),
      scoop,
      slide,
      vowel,
      level: round(level),
      tap: sentenceStart,
      aspirate: k === 0,
      inhale: sentenceStart && rest >= 0.2 ? round(rest) : 0,
      silent: false,
      end: span.end,
    });
    sentenceStart = false;
    rest = 0;
    at += length;
    // Between words, a hair of air; pauses at marks: a comma breathes, a sentence's end rests, "..." rests longest.
    if (span.wordEnd && !mark) at += 0.012 + dice("gap") * 0.03;
    if (mark === ",") rest = (0.13 + dice("rest") * 0.05) * how.pause;
    if (mark === "." || mark === "?" || mark === "!") rest = (0.22 + dice("rest") * 0.06) * how.pause;
    if (mark === "…") rest = 0.34 * how.pause;
    // After a hesitant first word, a moment before going on.
    if (how.lead > 1.2 && span.wordEnd && i === spans.findIndex((x) => x.wordEnd) && !mark) rest = Math.max(rest, 0.08 * how.lead);
    at += rest;
    if ([".", "?", "!", "…"].includes(mark)) {
      sentenceStart = true;
      walk = 0;
    }
  }
  // A long line: sing its beginning and its ending, skip the middle. The ending keeps its own timing; the middle's
  // words type quickly in the gap between.
  const last = out[out.length - 1];
  let skipped = false;
  if (last.at + last.dur > cap + 1e-9 && out.length > ENDING_SYLLABLES + 1) {
    skipped = true;
    const ending = out.slice(-ENDING_SYLLABLES);
    const endingLength = last.at + last.dur - ending[0].at;
    const headRoom = cap - endingLength - SKIP_GAP;
    const head = out.slice(0, -ENDING_SYLLABLES).filter((syllable) => syllable.at + syllable.dur <= headRoom + 1e-9);
    const middle = out.slice(head.length, -ENDING_SYLLABLES);
    const headEnd = head.length ? head[head.length - 1].at + head[head.length - 1].dur : 0;
    middle.forEach((syllable, k) => {
      syllable.at = round(headEnd + ((k + 1) * SKIP_GAP) / (middle.length + 1));
      syllable.silent = true;
      syllable.level = 0;
    });
    const shift = headEnd + SKIP_GAP - ending[0].at;
    ending.forEach((syllable, k) => {
      syllable.at = round(syllable.at + shift);
      // The ending comes in as a new phrase: its first syllable has the tap's lift, not the tap.
      if (k === 0) syllable.level = round(Math.min(1.15, syllable.level * 1.05));
    });
  }
  const sung = out.filter((syllable) => !syllable.silent);
  const lastSung = sung[sung.length - 1];
  return {
    syllables: out,
    bright: Math.round(voice.bright * how.bright),
    breath: round(Math.min(1, voice.breath * how.breath)),
    sound: lastSung ? round(lastSung.at + lastSung.dur) : 0,
    reveal: round(last.at + Math.min(last.dur, 0.08)),
    skipped,
    length: line.length,
  };
}

// How much of the line shows `elapsed` seconds in: an index into the text.
export function shownAt(schedule, elapsed) {
  if (!schedule.syllables.length || elapsed >= schedule.reveal) return schedule.length;
  let shown = 0;
  for (const syllable of schedule.syllables) {
    if (syllable.at > elapsed) break;
    shown = syllable.end;
  }
  return shown;
}

function round(n) {
  return Math.round(n * 10000) / 10000;
}
