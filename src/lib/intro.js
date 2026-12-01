// The first-time intro (docs/intro.md): a recorded film of about thirty seconds, shown once to a new citizen in the first
// round's interlude (src/lib/first-round.js): after Act I and its papers, over Act II while it loads, before the drive
// card. Anyone can watch it again from the Visitor's Handbook. This file is the small part the screens around it need:
// what the interlude does about it, which file fits the screen, the table of cards, and starting the film. The player
// itself (src/components/game/intro/IntroFilm.jsx) is fetched on demand, and the film is two static files in
// public/intro/, so nothing of it reaches a returning player.
//
// The owner's rulings (Sam, 2026-11-27): recorded video, not a live scene, so every device sees the same thing; it
// ends on a ball dropping into a cup and a fade, then straight on, with no closing card; the cards' words are fixed
// (the `introCard*` keys in src/lib/strings.js). On 2026-11-29: it plays after the papers, not before the entry hole.
//
// The rules the player keeps:
//   - Skip is there from the first frame. Skip, the film's end and anything going wrong all do one thing: go on.
//   - Nobody waits on it: a film that has not started within LOAD_LIMIT_MS, or stops arriving for STALL_LIMIT_MS, is
//     left behind.
//   - Calm camera, or the device's own reduced-motion setting: it never plays by itself. The drive card offers it.
//   - It is drawing and sound only: nothing here touches a hole, a score or the save.

import { level } from "@/lib/settings";

// The two shapes of the one film. Replace the files under the same names to change the film; `INTRO_SECONDS` and the
// cards below are the only things to retime. Each file's budget is checked by tests/intro.test.js.
export const INTRO_FILES = {
  wide: "/intro/first-time-wide.mp4", // 16:9
  tall: "/intro/first-time-tall.mp4", // 9:16
};
// Where the films are played from (owner, 2026-11-30). Base44 serves public/ without a length and without ranges, and
// Safari (and so every browser on an iPhone) will not play a video served that way. So the films come from jsDelivr,
// which serves the same two files from the public source snapshot (puttlandia-source) with both. Pinned to a commit
// on the snapshot's main, which only ever gains commits, so the pin never goes away: the same bytes as public/intro
// here, checked by hash when it was set. TO CHANGE THE FILM: replace the files here, publish a new snapshot, and pin
// the snapshot's new commit below.
export const INTRO_HOST = "https://cdn.jsdelivr.net/gh/samantha-bowling/puttlandia-source@bbc12b678cbbcb75fcf043ce52561898326c0c76/public";
export const introSrc = (shape) => `${INTRO_HOST}${INTRO_FILES[shape]}`;
export const INTRO_ASPECT = { wide: 16 / 9, tall: 9 / 16 };
// The most either file may weigh. It was 3 MB while the film had to arrive whole; since it streams from jsDelivr
// (above) the ceiling is jsDelivr's own per-file limit, 20 MB, and the sharp re-export (owner, 2026-11-30) sits at
// about 13.5 MB wide and 6.4 MB tall.
export const INTRO_BUDGET_BYTES = 20 * 1024 * 1024;
// The film's length, to the frame the fade ends on.
export const INTRO_SECONDS = 30.167;

// How long a tap waits for the film's first frame, and how long a film that has started may stand still, before the
// game goes on without it.
export const LOAD_LIMIT_MS = 4000;
export const STALL_LIMIT_MS = 4000;

// The film's watch: told where the film is (`at`, seconds of film) at each moment (`stamp`, milliseconds), it says when
// the game should go on without it. "slow": no first frame within LOAD_LIMIT_MS of the tap. "stalled": a film under way
// that has not moved for STALL_LIMIT_MS. Otherwise null. `resume` starts the wait afresh (the page was hidden, and the
// film paused with it). Pure, so the tests can run a slow connection through it.
export function createFilmWatch(startedAt = 0) {
  let begun = false;
  let since = startedAt;
  let last = 0;
  return {
    get begun() {
      return begun;
    },
    resume(stamp) {
      since = stamp;
    },
    look(at, stamp) {
      if (!begun && at > 0) begun = true;
      if (at !== last) {
        last = at;
        since = stamp;
        return null;
      }
      if (stamp - since <= (begun ? STALL_LIMIT_MS : LOAD_LIMIT_MS)) return null;
      return begun ? "stalled" : "slow";
    },
  };
}

// --- The cards ---------------------------------------------------------------------------------------------------
// Live words over the film, in DynaPuff. One row a card: when it comes up and when it goes, in seconds of the film.
// TO RETIME: change `start` and `end` here and nothing else. Keep the rows in order; tests/intro.test.js checks that
// they are, that none runs past the film, and that two of one look never show together.
//   look "card"   the words alone on the film's cream, filling the screen (the film holds a blank cream frame here)
//        "plate"  the words on a cream plate over the picture, centred, its top `top` of the way down the film's
//                 frame, for each shape of the film (the title, with the car setting off below it; Puttington, at
//                 the foot of the frame, in smaller words: `small`). A plate never sits on the Skip and Sound keys.
//        "stamp"  a tilted stamp over the picture ("Nice (enough)", over the keeper's shot)
//        "label"  a name over the picture, at the top (the three named things of the montage)
// The times are the final cut's (2026-11-29; scripts/trailer/export/first-time-marks.json on the branch
// first-time-intro, at d544de6).
export const INTRO_CARDS = [
  { id: "welcome", key: "introCardWelcome", look: "plate", top: { wide: 0.27, tall: 0.27 }, start: 0, end: 1.2 },
  { id: "capital", key: "introCardCapital", look: "plate", top: { wide: 0.84, tall: 0.78 }, small: true, start: 4.533, end: 6.4 },
  { id: "nice", key: "introCardNice", look: "card", start: 7.2, end: 8.3 },
  { id: "enough", key: "introCardEnough", look: "stamp", start: 10.967, end: 11.967 },
  { id: "golf", key: "introCardGolf", look: "card", start: 11.967, end: 13.167 },
  { id: "else", key: "introCardElse", look: "card", start: 19.533, end: 20.533 },
  { id: "home", key: "introCardHome", look: "label", start: 20.533, end: 21.433 },
  { id: "companion", key: "introCardCompanion", look: "label", start: 21.433, end: 22.333 },
  { id: "shop", key: "introCardShop", look: "label", start: 22.333, end: 23.233 },
  { id: "more", key: "introCardMore", look: "card", start: 26.433, end: 27.567 },
];

// The cards showing at a moment of the film.
export function cardsAt(seconds, cards = INTRO_CARDS) {
  if (!Number.isFinite(seconds)) return [];
  return cards.filter((card) => seconds >= card.start && seconds < card.end);
}

// For a screen reader, which hears each card once: the newest card whose start has passed, or null before the first.
// The reader's line only ever moves forward through the table, so a card is never said twice.
export function spokenAt(seconds, cards = INTRO_CARDS) {
  if (!Number.isFinite(seconds)) return null;
  let last = null;
  for (const card of cards) if (seconds >= card.start) last = card;
  return last;
}

// --- Which file, and how it sits on the screen -------------------------------------------------------------------

// The tall film for a screen taller than it is wide, the wide one otherwise (a square screen included).
export function introShape({ width, height }) {
  return Number(height) > Number(width) ? "tall" : "wide";
}

// How the film fills the screen. It covers the screen while that loses no more than COVER_LOSS of the picture off its
// edges (a phone a little longer than 16:9, a 16:10 laptop); past that it is shown whole on the film's cream (a
// tablet, a nearly square window, a phone turned after the film began).
export const COVER_LOSS = 0.2;
export function introFit({ shape, width, height }) {
  const w = Number(width);
  const h = Number(height);
  if (!(w > 0) || !(h > 0)) return "contain";
  const film = INTRO_ASPECT[shape] || INTRO_ASPECT.wide;
  const screen = w / h;
  const kept = Math.min(film, screen) / Math.max(film, screen);
  return 1 - kept <= COVER_LOSS ? "cover" : "contain";
}

// Where the film's own frame lies on the screen, in pixels: { left, top, width, height }. Covering the screen, it runs
// past two of the screen's edges (a negative left or top); shown whole, it sits inside them. A card placed by the
// film's frame (the plate) uses this, so it stays where the picture is on every screen.
export function filmBox({ shape, width, height }) {
  const w = Number(width) > 0 ? Number(width) : 0;
  const h = Number(height) > 0 ? Number(height) : 0;
  const film = INTRO_ASPECT[shape] || INTRO_ASPECT.wide;
  if (!w || !h) return { left: 0, top: 0, width: w, height: h };
  const cover = introFit({ shape, width: w, height: h }) === "cover";
  const wider = w / h > film;
  // Covering: the film matches the screen's longer side. Whole: its shorter one.
  const byWidth = cover ? wider : !wider;
  const boxW = byWidth ? w : h * film;
  const boxH = byWidth ? w / film : h;
  return { left: (w - boxW) / 2, top: (h - boxH) / 2, width: boxW, height: boxH };
}

// The keeper's speech bubble: in the wide film its left edge comes no further left than this share of the frame's
// width (the shot pushes in, so the bubble moves). The stamp stays left of it. In the tall film the bubble is below
// the stamp.
export const STAMP_LIMIT = { wide: 0.37 };
// The widest the stamp may be, in pixels, starting `left` pixels in from the screen's edge; null where nothing limits it.
export function stampRoom({ shape, width, height, left = 0 }) {
  const limit = STAMP_LIMIT[shape];
  if (!limit) return null;
  const box = filmBox({ shape, width, height });
  return Math.max(0, box.left + box.width * limit - left);
}

// --- Who sees it -------------------------------------------------------------------------------------------------
// Uninvited, only ever a new citizen in their own first round (src/lib/first-round.js), in the interlude between
// Act I's papers and Act II, and only if this device has not shown it before. The first round decides who is in it
// (a returning player, a challenge link's arrival and a beta player's old go at the entry hole never are), so the
// film's own rule is short: the interlude is showing, and `introSeen` is false.
//
// "Shown before" is `introSeen` in the settings (src/lib/settings.js): the device's own, kept through sign-out, never
// carried to the account or the passport file. It is set as the film starts. It is also set, with nothing shown,
// wherever a device turns out to have had a player who is past the film: by the menu (`introSettled`), and whenever
// the device forgets a player's progress (sign-out, a lapsed sign-in, another account: `forgetProgress` in
// src/lib/device-stores.js). So a player from before the film is never shown it later as if new.

// Whether the menu should note the film as settled for this device without showing it: someone has played here who is
// not a new citizen on the way to Act II (`awaited`: their own first round is under way with Act II next, so the film
// is still ahead of them), or the passport came from a file or a link.
export function introSettled({ loaded, holesPlayed, introSeen, awaited = false, restored = false }) {
  if (!loaded || introSeen) return false;
  return Boolean(restored) || (Number(holesPlayed) > 0 && !awaited);
}

// What the interlude does about the film:
//   "play"   it plays, then the drive card
//   "offer"  Calm camera or reduced motion: the drive card, with the film as a key on it, and on by itself as ever
//   "none"   the drive card alone
// `started`: a film is already under way (begun in the tap that led here), whatever else is true.
export function introWay({ introSeen, calm, started = false }) {
  if (started) return "play";
  if (introSeen) return "none";
  return calm ? "offer" : "play";
}

// Whether a new visitor at the entry hole should have the film fetched ahead: nobody has played here, the film has not
// been shown, and it will be played, not offered.
export function introAhead({ holesPlayed, introSeen, calm }) {
  return Number(holesPlayed) === 0 && !introSeen && !calm;
}

// How the film sounds for these settings. It is one sound, so it goes by the sound effects' switch, at the music's
// level where music is on and the effects' level otherwise; a level of nothing starts it muted, its Sound key showing.
export function filmSound(settings) {
  const loud = settings.music && level(settings.musicLevel) > 0 ? level(settings.musicLevel) : level(settings.effectsLevel);
  return { sound: Boolean(settings.sound) && loud > 0, volume: loud > 0 ? loud : 1 };
}

// --- Starting it -------------------------------------------------------------------------------------------------
// A browser lets a film play with sound only from inside a tap or a key press, so the <video> is made and told to play
// here, in the step that leads to the film, before any code is fetched or any state is set. The player adopts the
// element after.
//
// `started` settles once the browser has answered, never rejects:
//   { ok: true, muted: false }   playing with sound
//   { ok: true, muted: true }    the browser refused sound (or sound was not asked for): playing muted, and the player
//                                shows its Sound key
//   { ok: false }                it cannot play at all: the caller goes on
// A film that is merely slow leaves `started` waiting; the player's own clock (LOAD_LIMIT_MS) deals with that.

let warmed = null;

function makeVideo(shape) {
  const video = document.createElement("video");
  video.setAttribute("playsinline", "");
  video.playsInline = true;
  video.preload = "auto";
  video.controls = false;
  video.disablePictureInPicture = true;
  video.setAttribute("disableremoteplayback", "");
  video.setAttribute("aria-hidden", "true");
  video.tabIndex = -1;
  video.src = introSrc(shape);
  return video;
}

// Lets go of a film: stops it and drops what it had fetched or was fetching.
export function dropFilm(video) {
  if (!video) return;
  try {
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
  } catch {
    // Already gone.
  }
}

// Ahead of the film, for a visitor who is about to be shown it: the browser starts fetching the file. Returns the way
// to call it off (the visitor turned out not to be due, the screen changed shape, the hole went away).
export function warmFilm(shape) {
  if (typeof document === "undefined") return () => {};
  if (warmed && warmed.shape !== shape) {
    dropFilm(warmed.video);
    warmed = null;
  }
  if (!warmed) warmed = { shape, video: makeVideo(shape) };
  const mine = warmed;
  return () => {
    if (warmed !== mine) return;
    dropFilm(mine.video);
    warmed = null;
  };
}

// The papers at the cup carry on by themselves a moment after the last tap, and some browsers (Safari on a phone) let a
// film have sound only if it was told to play inside a tap. So a tap made while the film is being fetched ahead tells it
// to play and stops it in the same breath: nothing is seen or heard, and the browser then lets that same film start
// with sound a moment later. Where a browser does not honour this, the film starts muted with its Sound key, as ever.
// A browser that does not count this event as a tap (the end of a drag, say) refuses with NotAllowedError: that try
// is forgotten, and the next tap tries again. Being stopped by the pause is the sign that it was allowed.
export function blessFilm() {
  if (!warmed || warmed.blessed) return;
  const mine = warmed;
  mine.blessed = true;
  const refused = (err) => {
    if (err?.name === "NotAllowedError") mine.blessed = false;
  };
  try {
    const attempt = mine.video.play();
    mine.video.pause();
    if (attempt && typeof attempt.catch === "function") attempt.catch(refused);
  } catch (err) {
    refused(err);
  }
}

export function startFilm({ shape, sound = true, volume = 1 }) {
  let video = null;
  // The file fetched ahead, unless that fetch has since failed: then the tap gets a fresh try.
  if (warmed && warmed.shape === shape && !warmed.video.error) video = warmed.video;
  else if (warmed) dropFilm(warmed.video);
  warmed = null;
  if (!video) video = makeVideo(shape);
  video.muted = !sound;
  video.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
  const film = { video, shape, started: null };
  let attempt;
  try {
    attempt = Promise.resolve(video.play());
  } catch (err) {
    attempt = Promise.reject(err);
  }
  film.started = attempt.then(
    () => ({ ok: true, muted: video.muted }),
    (err) => {
      // Refused for want of a gesture: muted films are always allowed, so try once more without sound.
      if (err?.name !== "NotAllowedError" || video.muted) return { ok: false };
      video.muted = true;
      try {
        return Promise.resolve(video.play()).then(
          () => ({ ok: true, muted: true }),
          () => ({ ok: false })
        );
      } catch {
        return { ok: false };
      }
    }
  );
  return film;
}
