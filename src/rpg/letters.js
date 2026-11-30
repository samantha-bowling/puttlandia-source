import { dayKey, dayIndex, dayKeyOf } from "@/lib/clock";
import { makeLens, lettersOn } from "@/chronicle/lens";
import { friendships } from "@/rpg/tracks";
import { RELATION_TRACKS } from "@/lib/relations";
import { defsFor, personName, questLine } from "@/rpg/quests/index";
import { rivalPostcards, rivalsOf } from "@/rpg/rivals";
import { t, tf } from "@/lib/i18n";
import { trimRead } from "@/lib/ministry-record";

// The Post Office's letters (docs/rpg-design.md 4.1, 9.3): what comes for a player who has said yes.
//
//   - A finished quest's letter (its `finish.letter`), kept in the layer's state when it is posted.
//   - The Chronicle's letters from friends (`lettersOn` in src/chronicle/lens.js: a farewell when a friend moves
//     away, a postcard some days after), worked out again each day through the player's lens, never stored.
//
// Which have been read is kept by id (`read`), so a Chronicle letter stays read however often it is worked out.

// How far back the Chronicle's letters are looked for: a letter waits at the Post Office for a fortnight.
export const LETTERS_WAIT_DAYS = 14;

// The player's friends, for the lens: everyone at the Friendship track's "friend" step or beyond.
// A rival at Grudging Respect counts as a friend for anything friendship opens (milestone 6, step 6.8; settled).
export function lensOf(ledger) {
  const friend = RELATION_TRACKS.warm.indexOf("friend");
  const friends = friendships(ledger).filter((entry) => entry.step >= friend).map((entry) => entry.key);
  const respected = rivalsOf(ledger).filter((r) => r.step === "respect").map((r) => r.person);
  return makeLens({ friends: [...new Set([...friends, ...respected])] });
}

// Every letter waiting, newest first: { id, day, from, name, text, read }.
export function lettersFor(state, { today = dayKey(), lang = "en" } = {}) {
  const read = new Set(state.read || []);
  const defs = defsFor(state.quests, today);
  const out = (state.letters || []).map((letter) => {
    const quest = letter.quest ? defs(letter.quest) : null;
    return { id: letter.id, day: letter.day, from: letter.from, name: personName(letter.from, lang), text: questLine(quest, letter.key, letter.cast, lang), read: read.has(letter.id) };
  });
  const lens = lensOf(state.ledger);
  if (lens.friends.size) {
    for (let back = 0; back < LETTERS_WAIT_DAYS; back++) {
      const day = dayKeyOf(dayIndex(today) - back);
      for (const letter of lettersOn(day, lens)) out.push({ id: letter.id, day, from: letter.from, name: letter.name, text: letter.text, read: read.has(letter.id) });
    }
  }
  // Letters a layer piece works out for itself (milestone 6: a Provincial companion's certificate, from its
  // delegate), registered with setLetterSource so this module needs nothing of theirs (no import cycle).
  for (const source of sources.values()) {
    let extra = [];
    try {
      extra = source(state, today) || [];
    } catch {
      extra = [];
    }
    // `nameKey`: a writer who is not in the people registry names themselves (Peregrine, milestone 4).
    for (const card of extra) out.push({ id: card.id, day: card.day, from: card.from, name: card.nameKey ? t(card.nameKey, lang) : personName(card.from, lang), text: tf(card.key, lang, card.vars || {}), read: read.has(card.id) });
  }
  // A rival's grudging postcard, a week after Grudging Respect (milestone 6, step 6.8): worked out, never stored.
  for (const card of rivalPostcards(state.ledger, today)) out.push({ ...card, name: personName(card.from, lang), text: tf("rivalPostcard", lang, { name: personName(card.from, lang) }), read: read.has(card.id) });
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.id < b.id ? -1 : 1));
}

export const unreadLetters = (letters) => letters.filter((letter) => !letter.read).length;

// Mark a letter read. PURE.
export function readLetter(state, id) {
  if ((state.read || []).includes(id)) return state;
  return { ...state, read: trimRead([...(state.read || []), id]) };
}

// Letters worked out by a layer piece: source(state, today) => [{ id, day, from, key, vars, nameKey? }]. Returns a remover.
const sources = new Map();
export function setLetterSource(id, source) {
  if (typeof source !== "function") sources.delete(id);
  else sources.set(id, source);
  return () => sources.delete(id);
}
