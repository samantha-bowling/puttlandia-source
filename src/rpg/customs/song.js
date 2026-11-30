import { createSeededRng } from "@/game/rng";
import { dayIndex } from "@/lib/clock";

// Lunar Dairy: The Song for the Cows (docs/design/m3b-customs.md 4; milestone 3, step 3.8c). PURE.
//
// Three cows graze across the moon pasture: Buttercup likes the high notes, Clover the low ones, and Primrose likes it
// when you stop. Hold and slide to sing; lift to rest. A cow who hears what she likes ambles toward the milking green; a
// cow who hears the middle of the scale listens and wanders a little closer; nobody ever walks away. Tonight's song is
// three verses of the eleven; at the end of the third the Herd Singer sings in anyone still out. Nobody is left on the
// moon. Dealt by the day (`CUSTOM-lunar-dairy-<day>`): tonight's verses, the cows' moods, Earthrise.

export const PROVINCE = "lunar-dairy";
export const COWS = Object.freeze(["buttercup", "clover", "primrose"]);
export const VERSES = 11;
export const VERSE_LENGTH = 20; // seconds a verse
export const NIGHT_VERSES = 3;
export const LENGTH = VERSE_LENGTH * NIGHT_VERSES;
export const HIGH = 0.65; // a pitch at or above this is high
export const LOW = 0.35; // at or below, low
const RATE = 1 / 11; // the green reached in this many seconds of what a cow likes, at an ordinary mood
const MIDDLE = 0.22; // the middle of the scale: a fraction of the rate, for every cow
const PRIMROSE_STORE = 4; // seconds of singing Primrose will wait through the quiet for
const EARTHRISE = 5; // seconds all three stop to watch

// The order every night's verses are dealt in, the same for everyone: four nights in a row hear all eleven.
const ORDER = (() => {
  const rng = createSeededRng("CUSTOM-lunar-dairy-verses");
  const out = Array.from({ length: VERSES }, (_, i) => i);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
})();

// Tonight: { day, verses: [three verse indexes, 0 to 10], moods: { cow: 0.7 to 1.3 }, moody: the cow whose mood
// tonight is named, earthrise: seconds }.
export function deal(day) {
  const rng = createSeededRng(`CUSTOM-${PROVINCE}-${day}`);
  const night = ((dayIndex(day) % 4) + 4) % 4;
  const verses = [0, 1, 2].map((k) => ORDER[(night * NIGHT_VERSES + k) % VERSES]);
  const moods = {};
  for (const cow of COWS) moods[cow] = Math.round((0.75 + rng() * 0.5) * 100) / 100;
  const moody = COWS.reduce((a, b) => (Math.abs(moods[b] - 1) > Math.abs(moods[a] - 1) ? b : a));
  const earthrise = Math.round((12 + rng() * (LENGTH - 30)) * 10) / 10;
  return { day, verses, moods, moody, earthrise };
}

// A night's song in progress: each cow's way to the green (0 to 1), who came in and when, singing stored for Primrose.
export const emptySong = () => ({ t: 0, cows: { buttercup: 0, clover: 0, primrose: 0 }, home: [], stored: 0, sang: 0 });

// One step of the song: `pitch` from 0 (low) to 1 (high) while singing, null while resting; `dt` seconds.
export function step(dealt, song, { pitch = null, dt }) {
  if (!(dt > 0) || song.t >= LENGTH) return song;
  const t = Math.min(LENGTH, song.t + dt);
  const span = t - song.t;
  // Earthrise: all three stop to watch, and singing does nothing (that is the joke).
  if (song.t < dealt.earthrise + EARTHRISE && t > dealt.earthrise) return { ...song, t };
  const singing = pitch != null;
  const cows = { ...song.cows };
  const gain = (cow, amount) => {
    if (cows[cow] >= 1) return;
    cows[cow] = Math.min(1, cows[cow] + amount * RATE * dealt.moods[cow] * span);
  };
  if (singing) {
    if (pitch >= HIGH) gain("buttercup", 1);
    else if (pitch <= LOW) gain("clover", 1);
    else for (const cow of COWS) gain(cow, MIDDLE);
  } else if (song.stored > 0) {
    // Primrose likes it when you stop: the quiet after a while of singing.
    gain("primrose", 1);
  }
  const stored = singing ? Math.min(PRIMROSE_STORE, song.stored + span) : Math.max(0, song.stored - span);
  const home = [...song.home];
  for (const cow of COWS) if (cows[cow] >= 1 && !home.some((h) => h.cow === cow)) home.push({ cow, t: Math.round(t * 10) / 10 });
  return { ...song, t, cows, home, stored, sang: song.sang + (singing ? span : 0) };
}

// Which verse is being sung at a moment (0 to 2), and how far through it (0 to 1).
export function verseAt(t) {
  const k = Math.min(NIGHT_VERSES - 1, Math.floor(t / VERSE_LENGTH));
  return { k, through: Math.min(1, (t - k * VERSE_LENGTH) / VERSE_LENGTH) };
}

// Tonight's verses as the record's bits, joined to what was heard before.
export const heardBits = (dealt, before = 0) => dealt.verses.reduce((bits, v) => (bits | (1 << v)) >>> 0, before >>> 0);
export const ALL_HEARD = (1 << VERSES) - 1;

// How it went (m3b 4.5): an outcome id. `seen`: outcomes found before (The Whole Song plays once); `heardBefore`: the
// record's bits.
export function outcomeOf(dealt, song, { seen = [], heardBefore = 0 } = {}) {
  if ((heardBits(dealt, heardBefore) & ALL_HEARD) === ALL_HEARD && !seen.includes("wholeSong")) return "wholeSong";
  const by = (cow) => song.home.find((h) => h.cow === cow)?.t;
  const allIn = COWS.every((cow) => by(cow) != null);
  if (allIn && COWS.every((cow) => by(cow) <= VERSE_LENGTH * 2)) return "encore";
  if (allIn) return "harmony";
  const first = song.home[0]?.cow;
  if (first === "buttercup") return "aria";
  if (first === "clover") return "bassline";
  if (first === "primrose") return "interval";
  return "quiet";
}
