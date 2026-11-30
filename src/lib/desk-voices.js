// Voices on the owner's desk (People, Voices; docs/owners-desk.md, section 10): everyone in the game with a voice,
// how each sounds, and the owner's say over it. PURE: no network, no storage, no sound (the tab plays them).
//
// The list comes from the game's own people (the registry's keepers, walkers and every district's locals, the
// Ministry Permits layer's speakers and champions by their figures, and the voices of their own), so a new character
// shows up here with no change to the desk. An approval is tied to a fingerprint of what the voice is made from, as a
// look's is to its place: if the code changes someone's temperament, body or figure after the owner said yes, they
// come back as Changed by themselves.
//
// The owner's choice (a sound, a figure, a nudge: src/people/voice-choices.js) is kept in the mark and heard on the
// desk at once; it reaches players through the monthly message's VOICES heading, and is landed when the code holds it.
//
// A mark is a DeskMark of kind "voice", keyed by the person's key; status "approved" or "needs"; data { print, day,
// note, choice }.

import { DISTRICTS } from "@/game/district-layout";
import { LAYER_FIGURES } from "@/people/figures";
import { allLocals, townKeepers, townWalkers } from "@/people/registry";
import { VOICE_CHOICES, choiceFor, cleanChoice, isVoiceKey } from "@/people/voice-choices";
import { cleanNote } from "@/lib/desk-looks";
import { OWN_VOICES, voiceParts } from "@/lib/voices";

export const VOICE_STATES = ["problem", "changed", "needs", "fresh", "approved"];
export const VOICE_GROUPS = ["town", "provinces", "story", "own"];

// FNV-1a, 32 bits, as hex.
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// What a voice is made from, as one short fingerprint: the parts and the choice that applies.
export function voicePrint(parts, choice) {
  const c = cleanChoice(choice) || {};
  return hash(JSON.stringify([parts.temperament, parts.figure, parts.register, c.sound || "", c.figure || "", c.nudge || 0]));
}

// Everyone with a voice: { key, group, district, person, parts }. `person` the registry's entry (null for the layer's
// speakers and the voices of their own). In the order the desk lists them: the town, the provinces (hand-made first),
// the story's, then the voices of their own.
export function voiceRoster() {
  const town = [...townKeepers(), ...townWalkers()].map((person) => ({
    key: person.key,
    group: "town",
    district: null,
    person,
  }));
  const locals = allLocals()
    .sort((a, b) => Number(!DISTRICTS[a.district]) - Number(!DISTRICTS[b.district]))
    .map((person) => ({
      key: person.key,
      group: "provinces",
      district: person.district,
      person,
    }));
  const story = Object.keys(LAYER_FIGURES).map((key) => ({
    key,
    group: "story",
    district: null,
    person: null,
  }));
  const own = Object.keys(OWN_VOICES).map((key) => ({
    key,
    group: "own",
    district: null,
    person: null,
  }));
  const seen = new Set();
  return [...town, ...locals, ...story, ...own].filter((row) => isVoiceKey(row.key) && !seen.has(row.key) && seen.add(row.key)).map((row) => ({ ...row, parts: voiceParts(row.key) }));
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PRINT = /^[0-9a-f]{8}$/;

// Each person with their state:
//   problem   no figure to set their range, and none chosen: they would be dealt from the whole range
//   changed   approved, but what their voice is made from has changed since
//   needs     the owner asked for work, with a note
//   fresh     never listened to
//   approved  the owner said yes to exactly this voice
// `choice` is the owner's (from the mark, else the code's) and `sending` whether it is still to reach the code.
export function voiceStates(roster, marks, game = VOICE_CHOICES) {
  const rows = roster.map((row) => {
    const mark = marks.find((entry) => entry.kind === "voice" && entry.key === row.key);
    const data = mark?.data || {};
    const inCode = choiceFor(row.key, game);
    const chosen = mark && "choice" in data ? cleanChoice(data.choice) : inCode;
    const print = voicePrint(row.parts, chosen);
    const figure = chosen?.figure ? chosen.figure : row.parts.figure;
    let state = "fresh";
    if (!figure && row.parts.from === "none" && row.parts.register !== "ministry") state = "problem";
    else if (mark?.status === "approved") state = (PRINT.test(data.print) ? data.print : "") === print ? "approved" : "changed";
    else if (mark?.status === "needs") state = "needs";
    return {
      ...row,
      state,
      print,
      choice: chosen,
      // Only an approval goes out with the monthly message (voiceDecisions); a choice kept on a note waits for one.
      sending: mark?.status === "approved" && !sameChoice(chosen, inCode),
      note: cleanNote(data.note),
      day: DAY.test(data.day) ? data.day : "",
    };
  });
  const rank = (row) => VOICE_STATES.indexOf(row.state);
  return rows.sort((a, b) => rank(a) - rank(b));
}

export function sameChoice(a, b) {
  const x = cleanChoice(a) || {};
  const y = cleanChoice(b) || {};
  return (x.sound || "") === (y.sound || "") && (x.figure || "") === (y.figure || "") && (x.nudge || 0) === (y.nudge || 0);
}

// The mark a decision writes: approve (with the choice heard), or ask for work with a note (keeping the choice).
export function voiceMark(row, status, { note = "", choice = row.choice, day }) {
  if (status !== "approved" && status !== "needs") throw new Error(`a voice is approved or needs work, not ${status}`);
  const clean = cleanChoice(choice);
  return {
    kind: "voice",
    key: row.key,
    status,
    data: {
      print: voicePrint(row.parts, clean),
      day,
      note: status === "needs" ? cleanNote(note) : "",
      choice: clean,
    },
  };
}

// Counts by state, for the tiles, the rail and This month.
export function voiceCounts(rows) {
  const counts = { problem: 0, changed: 0, needs: 0, fresh: 0, approved: 0 };
  for (const row of rows) counts[row.state] += 1;
  return {
    ...counts,
    waiting: counts.problem + counts.changed + counts.needs,
    sending: rows.filter((row) => row.sending).length,
  };
}

const text = (value) => JSON.stringify(String(value));
const choiceText = (choice) =>
  `{ ${[choice.sound ? `sound: ${text(choice.sound)}` : "", choice.figure ? `figure: ${text(choice.figure)}` : "", choice.nudge ? `nudge: ${choice.nudge}` : ""].filter(Boolean).join(", ")} }`;

// The VOICES lines of the monthly message: every choice the owner made that the code does not hold yet, by key, so a
// message sent twice changes nothing. A choice taken away (back to the game's own) removes the person's line.
// `known`, the keys of everyone with a voice (voiceRoster), when given: a mark for anyone else (someone no longer in the
// game, a stray row) writes nothing.
export function voiceDecisions(marks, game = VOICE_CHOICES, known = null) {
  const out = [];
  for (const mark of marks) {
    if (mark.kind !== "voice" || mark.status !== "approved" || !isVoiceKey(mark.key) || !mark.data || !("choice" in mark.data)) continue;
    if (known && !known.has(mark.key)) continue;
    const wanted = cleanChoice(mark.data.choice);
    const now = choiceFor(mark.key, game);
    if (!wanted && !now) continue;
    out.push({
      id: `voice:${mark.key}`,
      heading: "VOICES",
      label: mark.key,
      month: "",
      landed: sameChoice(wanted, now),
      lines: [
        wanted
          ? `- ${text(mark.key)}: in VOICE_CHOICES in src/people/voice-choices.js, this person's line is exactly ${text(mark.key)}: ${choiceText(wanted)}. Replace their line if there is one; add it if not.`
          : `- ${text(mark.key)}: remove this person's line from VOICE_CHOICES in src/people/voice-choices.js, if it is there.`,
      ],
    });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}

// The notes still asking for work, as one message for a session: the owner's own words, by person.
export function voicesMessage(rows) {
  const needs = rows.filter((row) => row.state === "needs");
  if (!needs.length) return "";
  return [
    "Voices to look at in Puttlandia, from the owner's desk. Each note is the owner's words about how that person sounds.",
    "How voices work: docs/voices.md. The owner's choices (sound, figure, nudge) are in src/people/voice-choices.js; the instrument is src/lib/voice-synth.js.",
    "",
    ...needs.map((row) => `- ${row.key}: ${row.note || "needs work, no note"}`),
    "",
    "Then run npm run lint and npx vitest run tests/babble.test.js tests/voices-sweep.test.js, and give the owner something to listen to.",
  ].join("\n");
}
