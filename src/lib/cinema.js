// The game's cinematic moments, in one place (docs/cinema.md): which moments there are, whether one may play now, which
// once-only moments this device has already shown, and how each behaves under Calm camera. The camera move itself is
// `createShot` in src/game/shot.js; the bars, title cards and skip are in src/design/cinema.jsx.
//
// The rules every moment keeps (owner, 2026-11-27):
//   - It can always be skipped: a tap, or any key.
//   - Calm camera (accessibility.reducedMotion) never moves the camera: a moment cuts to its end shot or is left out.
//   - Its sound sits only a little above the music (soundFX.playMoment).
//   - It is drawing only. Nothing a moment does changes where a ball goes, a score, or what is saved, except the
//     device's note of which once-only moments it has shown.
//   - One at a time: a moment that would start while another plays waits or is dropped (`claim`).

// Append only: never rename or reuse an id (they are stored on devices). `once`: shown a single time per device and
// subject (e.g. a district's establishing shot once per district). `calm`: what Calm camera does with it ("cut" to the
// end shot, or "skip" it altogether). `seconds`: the longest it may run before the game moves on without it; 0 means
// no limit (the player ends it: the ghost ball rides a whole retry, photo mode stays until closed).
export const MOMENTS = [
  { id: "lipout", once: false, calm: "cut", seconds: 1.6 },
  { id: "replay", once: false, calm: "cut", seconds: 12 },
  { id: "ghost", once: false, calm: "cut", seconds: 0 },
  { id: "birdie", once: false, calm: "cut", seconds: 1.4 },
  { id: "pipe-exit", once: false, calm: "skip", seconds: 1.2 },
  { id: "establish", once: true, calm: "cut", seconds: 4.5 },
  { id: "photo", once: false, calm: "cut", seconds: 0 },
  { id: "chapter-close", once: true, calm: "cut", seconds: 4 },
  { id: "stakes", once: false, calm: "cut", seconds: 2.2 },
  { id: "hole-card", once: false, calm: "cut", seconds: 3 },
  { id: "unveil", once: true, calm: "cut", seconds: 6 },
  { id: "border", once: false, calm: "cut", seconds: 2.5 },
  // The hole in one's parade (src/lib/ace.js), so it holds the stage like any other moment.
  { id: "ace", once: false, calm: "cut", seconds: 0 },
];

const BY_ID = new Map(MOMENTS.map((m) => [m.id, m]));

export function momentOf(id) {
  const moment = BY_ID.get(id);
  if (!moment) throw new Error(`cinema: no moment named ${id}`);
  return moment;
}

// How a moment plays for this player: "full", "cut" (Calm camera: straight to the end shot) or "skip" (Calm camera
// leaves it out).
export function playStyle(id, { reducedMotion = false } = {}) {
  const moment = momentOf(id);
  if (!reducedMotion) return "full";
  return moment.calm;
}

// One moment at a time, per screen. `claim(id)` hands back a release function, or null when another moment holds the
// screen (the caller then drops its moment or waits). Everything on a screen shares the one stage from `stageFor`
// (the hole camera's moments, the replay and the ace all claim "play"'s).
export function createStage() {
  let holder = null;
  const listeners = new Set();
  const tell = () => listeners.forEach((fn) => fn(holder));
  return {
    claim(id) {
      momentOf(id);
      if (holder) return null;
      holder = id;
      tell();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        if (holder === id) holder = null;
        tell();
      };
    },
    get playing() {
      return holder;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const STAGES = new Map();
export function stageFor(screen) {
  if (!STAGES.has(screen)) STAGES.set(screen, createStage());
  return STAGES.get(screen);
}

// --- Once-only moments this device has shown ---------------------------------------------------------------------
// Stored as { [momentId]: [subject, ...] }. A subject is a stable id the moment is about: a district's id, a chapter's
// id, "statue". Kept to SUBJECT_LIMIT per moment, oldest dropped first (a dropped one could show again, which is fine).

export const STORAGE_KEY = "puttlandia_cinema_seen_v1";
export const SUBJECT_LIMIT = 200;
const SUBJECT = /^[a-z0-9][a-z0-9:_-]{0,79}$/i;

// Cleans whatever is stored into the shape above; anything else is dropped.
export function cleanSeen(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const moment of MOMENTS) {
    if (!moment.once) continue;
    const list = raw[moment.id];
    if (!Array.isArray(list)) continue;
    const kept = [...new Set(list.filter((s) => typeof s === "string" && SUBJECT.test(s)))];
    if (kept.length) out[moment.id] = kept.slice(-SUBJECT_LIMIT);
  }
  return out;
}

// Read from storage every time (the list is small): another tab's sign-out or "Delete my data" clears the key, and a
// copy kept in memory here would write the old player's list back.
function read() {
  let raw = null;
  try {
    if (typeof window !== "undefined") raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    raw = null;
  }
  return cleanSeen(raw);
}

function write(seen) {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
  } catch {
    // A full or blocked store: the moment may show again on the next visit, which is harmless.
  }
}

export function hasSeen(id, subject) {
  const moment = momentOf(id);
  if (!moment.once) return false;
  return (read()[id] || []).includes(String(subject));
}

// Notes a once-only moment as shown for a subject. Returns false (and stores nothing) for a moment that is not once-only
// or a subject that is not a plain id.
export function markSeen(id, subject) {
  const moment = momentOf(id);
  if (subject == null) return false;
  const s = String(subject);
  if (!moment.once || !SUBJECT.test(s)) return false;
  const seen = { ...read() };
  const list = (seen[id] || []).filter((x) => x !== s);
  list.push(s);
  seen[id] = list.slice(-SUBJECT_LIMIT);
  write(seen);
  return true;
}

// Whether a once-only moment should play for this subject now: not seen yet. A moment that is not once-only always may.
export function due(id, subject) {
  return !hasSeen(id, subject);
}

// For sign-out and "Delete my data" (src/lib/device-stores.js): nothing is kept in memory, so there is nothing to
// forget beyond the key itself.
export function forgetCinema() {}
