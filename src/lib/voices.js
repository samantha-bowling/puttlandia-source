// The voice engine's people part: who sounds how, and a line said aloud with its words appearing in step
// (docs/voices.md). The pure part is src/lib/babble.js; the sound is soundFX.playVoice (src/lib/sound.js).
//
// Who speaks (owner, 2026-11-18: "everyone has a voice where it makes sense"): townsfolk, keepers, locals, the RPG
// cast. Never the narrator, the Gazette or any printed thing; companions keep their own sounds (playCompanion).
import { createContext, createElement, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDeviceReducedMotion } from "@/design/hooks";
import { feelingOf, nudgeVoice, scheduleLine, shownAt, voiceOf } from "@/lib/babble";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { temperamentOf } from "@/people/temperament";
import { figureOf } from "@/people/figures";
import { choiceFor } from "@/people/voice-choices";

// People who speak in the Ministry's even register wherever they are. The Records Office keeper is the Clerk
// (src/rpg/quests/data.js, MINISTRY_NAMES), one person with one voice, in town and in the Ministry's business.
// A layer may pass `register: "ministry"` for its own speakers (Inspector Fold).
export const MINISTRY_VOICES = Object.freeze(["keeper:records"]);

// Speakers who never have a voice: what is read, not said (the narrator's print). The Gazette's pages are never
// said aloud either; nothing hooks them.
export const SILENT_SPEAKERS = Object.freeze(["narrator"]);

// Speakers nobody in the registry is, who still have a voice of their own: their temperament and figure, fixed here.
// The bandstand at the car show calls the prizes brightly (src/rpg/ui/Show.jsx); every gnome is the same gruff
// fellow (grumble, below); a delivery's recipients each have their own.
export const GNOME = "obstacle:gnome";
const ownVoice = (temperament, figure = null) => Object.freeze({ temperament, figure });
export const OWN_VOICES = Object.freeze({
  "show:bandstand": ownVoice("sunny"),
  [GNOME]: ownVoice("prickly", "masculine"),
  // Who parcels are for, met at the door on a delivery round (Ministry Permits, src/rpg/pastimes/deliveries.js,
  // RECIPIENTS and FRAGILE; a test holds this list to theirs). Data only: nothing here imports the layer. A figure only
  // where their name says (Mrs, Captain, Great-Aunt, Farmer); the rest keep the whole range.
  "recipient:pemberton": ownVoice("proper", "feminine"),
  "recipient:miller": ownVoice("sunny"),
  "recipient:editor": ownVoice("mischief"),
  "recipient:beekeeper": ownVoice("shy"),
  "recipient:organist": ownVoice("proper"),
  "recipient:lockkeeper": ownVoice("prickly"),
  "recipient:twins": ownVoice("mischief"),
  "recipient:captain": ownVoice("prickly", "masculine"),
  "recipient:botanist": ownVoice("shy"),
  "recipient:baker": ownVoice("sunny"),
  "recipient:cobbler": ownVoice("prickly"),
  "recipient:librarian": ownVoice("shy"),
  "recipient:whoever": ownVoice("sunny"),
  "recipient:zucchini": ownVoice("sunny", "masculine"),
  "recipient:cake": ownVoice("sunny"),
  "recipient:teapot": ownVoice("proper", "feminine"),
  "recipient:shipbottle": ownVoice("proper"),
});

const cache = new Map();

// Before the browser paints, so a line that types never flashes whole first (and quietly on the server).
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

// What a person's voice is made from, before any choice of the owner's: { temperament, figure, register, from }.
// `from` says where the figure came from ("own" a voice of their own, "body" their body or their own, "none").
export function voiceParts(personKey, { register = null } = {}) {
  const reg = register || (MINISTRY_VOICES.includes(personKey) ? "ministry" : "townsfolk");
  const own = OWN_VOICES[personKey];
  if (own) return { temperament: own.temperament, figure: own.figure, register: reg, from: "own" };
  let temperament = "sunny";
  try {
    temperament = temperamentOf(personKey) || "sunny";
  } catch {
    // Someone the registry does not know (a layer's own speaker): dealt from the key alone, as everyone is.
  }
  // Their figure sets the range of their note; their key picks within it (src/people/figures.js).
  let figure = null;
  try {
    figure = figureOf(personKey);
  } catch {
    // No figure: the whole range.
  }
  return { temperament, figure, register: reg, from: figure ? "body" : "none" };
}

// A voice from its parts and the owner's choice (src/people/voice-choices.js): the choice's sound, figure and nudge
// over the game's own. A Ministry voice keeps its even delivery whatever the sound. PURE.
export function voiceWith(personKey, parts, choice = null) {
  const figure = choice?.figure ? (choice.figure === "either" ? null : choice.figure) : parts.figure;
  const voice = voiceOf(personKey, { temperament: choice?.sound || parts.temperament, register: parts.register, figure });
  return choice?.nudge ? nudgeVoice(voice, choice.nudge, figure) : voice;
}

// A person's voice, for life (voiceOf, with their temperament, register and figure, and the owner's choice if there
// is one). `personKey` null or silent: null.
export function voiceFor(personKey, { register = null } = {}) {
  if (!personKey || SILENT_SPEAKERS.includes(personKey)) return null;
  const parts = voiceParts(personKey, { register });
  const id = `${personKey}|${parts.register}`;
  if (cache.has(id)) return cache.get(id);
  const voice = voiceWith(personKey, parts, choiceFor(personKey));
  cache.set(id, voice);
  return voice;
}

// How someone gets on with the player, for their tone ("warm", "neutral", "cool"; owner, 2026-11-18). Only an optional
// layer knows (Ministry Permits' regard), so it hands a reader here while it runs (src/rpg/mount.js); without one,
// everyone sounds as they always do. The game never imports the layer for it.
let regardReader = null;
export function setVoiceRegard(read) {
  regardReader = typeof read === "function" ? read : null;
  return () => {
    if (regardReader === read) regardReader = null;
  };
}
export function regardFor(personKey) {
  if (!regardReader || !personKey) return null;
  try {
    const band = regardReader(personKey);
    return band === "warm" || band === "cool" ? band : null;
  } catch {
    return null;
  }
}

// What kind of line a townsperson said, from the registry's entry and the line's key: "cheeky" (their cheeky line),
// "needle" (ribbing the player's golf), or null.
export function lineKindOf(person, key) {
  if (!person || !key) return null;
  if (person.cheeky && person.cheeky === key) return "cheeky";
  if (Array.isArray(person.needles) && person.needles.includes(key)) return "needle";
  return null;
}

// Who is talking now, and until when their words are still coming: a second tap on them hushes the voice and lets
// the words finish (owner, 2026-11-18: the first tap always lets them talk all the way through).
let talking = null; // { key, token, until (performance.now() ms) }

// A tap on someone: if they are still saying their line, stop the voice (the words keep coming) and say so. A layer's
// or a screen's tap handler asks this first, and starts a new line only when it is false.
export function hushIfTalking(personKey, now = typeof performance === "undefined" ? 0 : performance.now()) {
  if (!talking || talking.key !== personKey || now >= talking.until) return false;
  // Their own hush: the sound stops, the words go on, and anyone waiting their turn is next.
  if (talking.hush) talking.hush();
  else if (talking.token !== null) soundFX.stopVoice(talking.token);
  talking.token = null;
  return true;
}

// An answer in a conversation, in their voice: a new line stops the last. `answer` { text, personKey }. The player
// has no voice of their own (owner, 2026-11-18): their replies are read, not hummed. Returns a token for
// soundFX.stopVoice, or null.
export function sayAnswer(answer) {
  const voice = answer?.text ? voiceFor(answer.personKey) : null;
  if (!voice) return null;
  return soundFX.playVoices([{ schedule: scheduleLine(answer.text, voice, { feeling: feelingOf(answer.text), regard: regardFor(answer.personKey) }), voice, offset: 0 }]);
}

// A gnome struck by the ball, grumbling (owner, 2026-11-18). No words on screen: the caption under the hole is the
// narrator's ("The gnome would like a word."), so this is only the sound of one: put out rather than angry. The
// syllables are dealt from GRUMBLE, never shown. Returns a token or null.
export const GRUMBLE = "Hmph. Oi!";
export function grumble() {
  const voice = voiceFor(GNOME);
  return soundFX.playVoice(scheduleLine(GRUMBLE, voice, { regard: "cool" }), voice);
}

// TAKING TURNS (owner, 2026-11-19: "business before small talk"). Lines that open together at one place (a business's
// counter) take turns instead of cutting each other off: one voice at a time, a short beat between, each line's words
// held back until its turn (a line shown whole stays whole and waits only for its sound). What someone has for the
// player goes first; small talk (a keeper's greeting) only plays when nobody there has business, and otherwise yields
// without being used up. A line that arrives while another is talking waits for it; a tap that hushes a line lets the
// next one start; leaving the place ends every turn. PURE apart from the timers it is given.
export const TURN_GATHER_MS = 150; // lines that open together arrive within a frame or two: wait for all of them
export const TURN_GAP_MS = 350; // the beat between one line and the next
const RANK = { business: 0, smalltalk: 1 };

export function turnQueue({ wait = setTimeout, clear = clearTimeout } = {}) {
  let seq = 0;
  let items = [];
  let current = null;
  let timer = null;
  // Once anyone here has had business, small talk stays quiet for the rest of the visit, even arriving late.
  let hadBusiness = false;
  const schedule = (ms) => {
    if (timer !== null) return;
    timer = wait(() => {
      timer = null;
      pick();
    }, ms);
  };
  const pick = () => {
    if (current) return;
    if (items.some((item) => item.priority === "business")) {
      for (const item of items.filter((entry) => entry.priority === "smalltalk")) {
        items = items.filter((entry) => entry !== item);
        item.onSkip?.();
      }
    }
    const next = [...items].sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.seq - b.seq)[0];
    if (!next) return;
    current = next;
    if (next.priority === "business") hadBusiness = true;
    next.onTurn();
  };
  return {
    // `priority` "business" or "smalltalk"; `onTurn` starts the line; `onSkip` says it will not be said. Returns
    // `done()`, to call when the line has been said, hushed, or has gone.
    join({ priority = "business", onTurn, onSkip }) {
      const entry = { priority: RANK[priority] === undefined ? "business" : priority, onTurn, onSkip, seq: ++seq };
      // Small talk after business, or while it is being talked: it gives way at once.
      if (entry.priority === "smalltalk" && (hadBusiness || current?.priority === "business")) {
        onSkip?.();
        return () => {};
      }
      items.push(entry);
      if (!current) schedule(TURN_GATHER_MS);
      let finished = false;
      return () => {
        if (finished) return;
        finished = true;
        items = items.filter((item) => item !== entry);
        if (current === entry) {
          current = null;
          if (items.length) schedule(TURN_GAP_MS);
        }
      };
    },
    // Everyone waiting goes, and nobody is given a turn (the place has closed; its lines are going too).
    close() {
      if (timer !== null) clear(timer);
      timer = null;
      items = [];
      current = null;
      hadBusiness = false;
    },
    get talking() {
      return current;
    },
  };
}

const TurnsContext = createContext(null);

// Lines inside take turns (a business's counter: src/components/game/town/parts.jsx). Mount it with the place's
// content, so leaving the place ends every turn. A place drawn in two parts (a computer's two panels) gives both the
// same `queue`, from useTurns.
export function SpeakingTurns({ queue: given = null, children }) {
  const [own] = useState(() => turnQueue());
  const queue = given || own;
  useEffect(() => () => own.close(), [own]);
  return createElement(TurnsContext.Provider, { value: queue }, children);
}

// One queue for a place's visit: a new one each time it opens, closed as it closes.
export function useTurns(open) {
  const queue = useMemo(() => {
    void open; // a new queue each time the place opens or closes
    return turnQueue();
  }, [open]);
  useEffect(() => () => queue.close(), [queue]);
  return queue;
}

// Say `text` as `personKey` and reveal it in step. Returns { shown (how many characters show), done, hush, turn }.
//   reveal     false: the words show at once and only the sound plays (business counters, the notebook)
//   active     false: nothing is said and the whole line shows (a bubble fading out)
//   say        anything that changes when the same words are said again (the bubble's own object)
//   kind       what kind of line ("cheeky", "needle", or a feeling of FEELINGS), else the feeling is read from the words
//   regard     how they get on with the player; by default whatever the layer's reader says
//   delay      seconds to wait before saying it (a reply, after the player's own words)
//   smalltalk  true for a pleasantry (a keeper's greeting): inside SpeakingTurns it yields to anyone with business
// The whole line shows at once with reduced motion (the device's or the Calm camera switch). A tap elsewhere never
// cuts them off; a second tap on the speaker (hushIfTalking, or `hush` below) stops the voice and the words go on.
// The sound stops when the line changes or the speaker goes. The words start typing when the sound starts (a line not
// yet rendered takes a moment), or at once when there is no sound.
// Inside SpeakingTurns the line waits for its turn: `turn` is "waiting" (its words held back if they type), then
// "speaking", then "done"; or "skipped" for small talk that gave way. Outside, `turn` is "now".
export function useSpokenLine(text, personKey, { register = null, reveal = true, active = true, say = null, kind = null, regard = undefined, delay = 0, smalltalk = false } = {}) {
  const line = String(text || "");
  const settings = useSettings();
  const deviceCalm = useDeviceReducedMotion();
  const still = deviceCalm || settings.calmCamera;
  const turns = useContext(TurnsContext);
  const voice = useMemo(() => voiceFor(personKey, { register }), [personKey, register]);
  const [shown, setShown] = useState(line.length);
  const [turn, setTurn] = useState(turns ? "waiting" : "now");
  const hushRef = useRef(() => {});

  useBeforePaint(() => {
    hushRef.current = () => {};
    // Nothing to say: the words show whole. In turns, a line with no voice still takes its turn (small talk still
    // gives way to business, and the words still keep their place in the order).
    if (!active || !line || (!voice && !turns)) {
      setShown(line.length);
      setTurn(turns ? "done" : "now");
      return undefined;
    }
    const schedule = voice ? scheduleLine(line, voice, { feeling: feelingOf(line, kind), regard: regard === undefined ? regardFor(personKey) : regard }) : null;
    const typing = reveal && !still && Boolean(schedule) && schedule.syllables.length > 1;
    let frame = 0;
    let wait = 0;
    let ending = 0;
    let began = null;
    let mine = null;
    let finish = () => {};
    const tick = () => {
      // Before the sound starts the first syllable shows, and stays (never a flicker back to nothing).
      const next = began === null ? shownAt(schedule, 0) : shownAt(schedule, Math.max(0, (performance.now() - began) / 1000));
      setShown(next);
      if (next < line.length) frame = requestAnimationFrame(tick);
    };
    const begin = (inSeconds = 0) => {
      if (began !== null) return;
      clearTimeout(wait);
      began = performance.now() + inSeconds * 1000;
    };
    // The turn ends when the words are out and the sound is over, timed from when the sound really starts (a line
    // still rendering on a slow phone starts late, and the next must not clip its end).
    const endAfter = (seconds) => {
      clearTimeout(ending);
      ending = setTimeout(() => finish(), seconds * 1000);
    };
    const heard = (inSeconds) => {
      begin(inSeconds);
      endAfter(inSeconds + Math.max(schedule.reveal, schedule.sound) + 0.1);
    };
    const start = () => {
      if (!schedule) {
        // In turns with no voice of their own: the words show, and the turn passes on.
        setShown(line.length);
        finish();
        return;
      }
      if (typing) {
        setShown(shownAt(schedule, 0));
        frame = requestAnimationFrame(tick);
      } else {
        setShown(line.length);
      }
      const token = soundFX.playVoice(schedule, voice, { delay, onStart: heard });
      // No sound: the words go at the voice's pace all the same. A line still rendering: they start within a moment.
      if (token === null) begin(delay);
      else wait = setTimeout(() => begin(0), (delay + 0.3) * 1000);
      // Talking until the words are all out (or the sound has ended, whichever is later).
      const length = (delay + 0.3 + Math.max(schedule.reveal, schedule.sound)) * 1000;
      mine = { key: personKey, token, until: performance.now() + length, hush: null };
      talking = mine;
      // Until the sound says when it starts: the words' own time, with room for a line still rendering.
      endAfter(token === null && !typing ? 0 : (length + (token === null ? 0 : 1000)) / 1000);
      mine.hush = () => {
        if (mine.token !== null) soundFX.stopVoice(mine.token);
        mine.token = null;
        finish();
      };
      hushRef.current = mine.hush;
    };
    // The turn this line holds, given up once it has been said (or hushed, or has gone).
    let release = () => {};
    if (turns) {
      // Wait for a turn: the words held back (when they type), the place kept.
      setShown(typing ? 0 : line.length);
      setTurn("waiting");
      finish = () => {
        setTurn("done");
        release();
      };
      release = turns.join({
        priority: smalltalk ? "smalltalk" : "business",
        onTurn: () => {
          setTurn("speaking");
          start();
        },
        onSkip: () => setTurn("skipped"),
      });
    } else {
      start();
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      clearTimeout(ending);
      if (mine && mine.token !== null) soundFX.stopVoice(mine.token);
      if (mine && talking === mine) talking = null;
      finish = () => {};
      release();
    };
    // `regard` and reduced motion are read as the line starts; a change mid-line waits for the next one (a line is never
    // said again because a setting changed).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line, voice, reveal, active, say, kind, turns, smalltalk]);

  const count = Math.min(shown, line.length);
  // `hush`: stop the voice and let the words finish (a second tap on the speaker).
  return { shown: count, done: count >= line.length, hush: () => hushRef.current(), turn };
}
