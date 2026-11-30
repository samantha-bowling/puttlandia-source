// The owner's choices for how someone sounds, made on the desk (People, Voices; docs/owners-desk.md, section 10) and
// written here by the monthly message's VOICES heading. Data only, plus the rules for reading it.
//
// A choice changes only the voice, never the person: `sound` is which temperament's delivery they speak with (their
// temperament in the social web, their lines and their feuds stay what they are); `figure` is the range their note is
// dealt from ("either" the whole range); `nudge` moves their note up or down the scale by up to two steps. Each part
// is optional: what is left out is the game's own. Keys are person keys (keeper:post, walker:hiker, fold,
// local:<district>:<resident>, champion:<province>, show:bandstand). One line per person: a choice made again
// replaces its line.

export const VOICE_CHOICES = Object.freeze({});

export const VOICE_SOUNDS = Object.freeze(["sunny", "shy", "prickly", "mischief", "proper"]);
export const VOICE_FIGURES = Object.freeze(["masculine", "feminine", "either"]);
export const VOICE_NUDGE = 2;

const KEY = /^[a-z][a-z0-9-]{0,40}(:[a-z0-9-]{1,60}){0,2}$/;

// A choice read from anywhere (this table, a desk mark): only the shapes above, everything else dropped. Null when
// nothing is left.
export function cleanChoice(raw) {
  if (!raw || typeof raw !== "object") return null;
  const out = {};
  if (VOICE_SOUNDS.includes(raw.sound)) out.sound = raw.sound;
  if (VOICE_FIGURES.includes(raw.figure)) out.figure = raw.figure;
  const nudge = Number(raw.nudge);
  if (Number.isInteger(nudge) && nudge !== 0 && Math.abs(nudge) <= VOICE_NUDGE) out.nudge = nudge;
  return Object.keys(out).length ? out : null;
}

export const isVoiceKey = (key) => typeof key === "string" && KEY.test(key);

// The owner's choice for one person, or null.
export function choiceFor(personKey, choices = VOICE_CHOICES) {
  return isVoiceKey(personKey) ? cleanChoice(choices[personKey]) : null;
}
