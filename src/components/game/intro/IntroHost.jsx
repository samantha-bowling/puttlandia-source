import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import IntroShell from "@/components/game/intro/IntroShell";
import { dropFilm, filmSound, introShape, LOAD_LIMIT_MS, startFilm } from "@/lib/intro";
import { passportFromOutside } from "@/lib/player-session";
import { getSettings, introSeenNow, markIntroSeen } from "@/lib/settings";
import { soundFX } from "@/lib/sound";

// What a screen needs to show the first-time intro (src/lib/intro.js, docs/intro.md).
//
// The first round's interlude (src/components/game/play/FirstRoundInterlude.jsx), where a new citizen sees it once:
//   primeIntro({ calm })                     in the tap (or the papers' own carrying on) that leads to the interlude:
//                                            the film starts there, so it may have sound
//   <IntroInterlude onDone lang calm />      the interlude's film beat: plays the film that was started, or starts one
//
// The Visitor's Handbook, for anyone who asks:
//   const intro = useIntroFilm({ onDone });
//   <button onClick={intro.start}>           the film starts inside this tap
//   <IntroHost intro={intro} lang={lang} />
//
// `onDone` is called once the film is over, skipped or has failed; every way out means the same thing to the caller.
// The player's code is fetched only once a film starts, and if it cannot be fetched that is one more way of being done.

function Unfetched({ onDone }) {
  useEffect(() => onDone("error"), [onDone]);
  return null;
}

// The player, fetched once and kept. A fetch that fails is forgotten, so the next film tries again rather than
// failing for as long as the page is open.
let fetching = null;
let Player = null;
function fetchPlayer() {
  if (!fetching) {
    fetching = import("@/components/game/intro/IntroFilm").catch(() => {
      fetching = null;
      Player = null;
      return { default: Unfetched };
    });
  }
  return fetching;
}
function playerNow() {
  if (!Player || !fetching) Player = lazy(fetchPlayer);
  return Player;
}

// Ahead of a film: for the one visitor about to be shown it, or as someone reaches for "Watch the intro".
export function warmPlayer() {
  if (typeof window !== "undefined") fetchPlayer();
}

// The game's own sound steps aside for the film, and comes back as the player has it set.
function hush() {
  soundFX.stopMusic();
  soundFX.setAmbience({ on: false });
}
function unhush() {
  const settings = getSettings();
  if (settings.music && !soundFX.musicPlaying) soundFX.startMusic();
  soundFX.setAmbience({ on: settings.nature });
}

export function useIntroFilm({ onDone }) {
  const [film, setFilm] = useState(null);
  const current = useRef(null);
  const after = useRef(onDone);
  after.current = onDone;

  const finishRef = useRef(() => {});

  const start = useCallback(() => {
    if (current.current || typeof window === "undefined") return false;
    // Noted as it starts: whoever watches it here is not shown it again uninvited. Before the game's sound steps aside,
    // because writing the note sets the nature sounds as the settings have them.
    markIntroSeen();
    // The film has its own music: the game's steps aside for it, and comes back after.
    hush();
    // With sound effects off the film starts silent, its Sound key showing.
    const next = startFilm({ shape: introShape({ width: window.innerWidth, height: window.innerHeight }), ...filmSound(getSettings()) });
    fetchPlayer();
    next.startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    current.current = next;
    setFilm(next);
    // The player's own code is fetched now. If it has not arrived and taken the film in time, go on without it.
    setTimeout(() => {
      if (current.current === next && !next.adopted) finishRef.current("slow");
    }, LOAD_LIMIT_MS);
    return true;
  }, []);

  const finish = useCallback((reason) => {
    const was = current.current;
    if (!was) return;
    current.current = null;
    dropFilm(was.video);
    unhush();
    setFilm(null);
    after.current?.(reason);
  }, []);

  finishRef.current = finish;

  // The screen went away under the film (the browser's Back): let go of it without going on anywhere.
  useEffect(
    () => () => {
      const was = current.current;
      if (!was) return;
      setTimeout(() => {
        if (current.current !== was || was.video.isConnected) return;
        current.current = null;
        dropFilm(was.video);
        unhush();
      }, 0);
    },
    []
  );

  return { film, start, finish };
}

// --- The first round's film ---------------------------------------------------------------------------------------
// One at a time. It is started in the step that leads to the interlude and shown at once, on the page itself, in a
// small tree of its own: so it is on screen with its Skip key from that very step, and plays on untouched while the
// router moves to Act II underneath it (from the cup that is the same screen; from the square or the menu it is
// another route, whose code may take a while to arrive). The interlude's film beat only waits for it to be over.
let live = null; // { film, root, node, waiters }
const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function endLive() {
  const was = live;
  if (!was) return;
  live = null;
  dropFilm(was.film.video);
  unhush();
  // Its tree is taken down after this turn: this may be running inside that tree's own render or event.
  setTimeout(() => {
    was.root.unmount();
    was.node.remove();
  }, 0);
  for (const done of [...was.waiters]) done();
}

// Whether a film for the interlude is under way.
export function introPrimed() {
  return Boolean(live);
}

// Whether the film was asked for (the drive card's key), not played uninvited: the interlude then goes straight on
// after it, with no second drive card.
export function introInvited() {
  return Boolean(live?.invited);
}

// Calm camera or the device's reduced-motion setting, read here and now: the screen's own copy of them is not yet
// true while a page loaded from the server is still coming to life, and the film must never play uninvited then.
export function calmNow() {
  if (typeof window === "undefined") return true;
  return Boolean(getSettings().calmCamera) || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

// If the player's own code ever throws, the film is over like any other way of being over: nobody is left behind it.
class FilmGuard extends Component {
  componentDidCatch() {
    endLive();
  }
  static getDerivedStateFromError() {
    return { broken: true };
  }
  state = { broken: false };
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

function LiveFilm({ film, lang }) {
  const IntroFilm = playerNow();
  return (
    <FilmGuard>
      <Suspense fallback={<IntroShell lang={lang} onSkip={endLive} />}>
        <IntroFilm film={film} lang={lang} onDone={endLive} />
      </Suspense>
    </FilmGuard>
  );
}

// Starts the first round's film, if it is due: not under Calm camera, and not shown on this device before (asked of
// what is stored now, so a second tab does not show it again). `invited`: the player asked for it (the drive card's
// key), so it plays whatever else is true. Returns whether a film is under way.
export function primeIntro({ calm = false, invited = false } = {}) {
  if (typeof window === "undefined") return false;
  if (live) return true;
  if (!invited) {
    if (calm || calmNow() || introSeenNow()) return false;
    // A passport from a file or a link is never a new citizen's: noted as past the film, and nothing is shown.
    if (passportFromOutside()) {
      markIntroSeen();
      return false;
    }
  }
  // Noted as it starts, not as it ends: a player who leaves halfway is not shown it again uninvited. Before the game's
  // sound steps aside, because writing the note sets the nature sounds as the settings have them.
  markIntroSeen();
  hush();
  const settings = getSettings();
  const film = startFilm({ shape: introShape({ width: window.innerWidth, height: window.innerHeight }), ...filmSound(settings) });
  film.startedAt = nowMs();
  fetchPlayer();
  const node = document.createElement("div");
  document.body.appendChild(node);
  const root = createRoot(node);
  const mine = { film, root, node, invited, waiters: new Set() };
  live = mine;
  root.render(<LiveFilm film={film} lang={settings.lang} />);
  // If the player's code has not arrived and taken the film in time, go on without it.
  setTimeout(() => {
    if (live === mine && !film.adopted) endLive();
  }, LOAD_LIMIT_MS);
  return true;
}

// The interlude's film beat: the film begun in the step that led here, or one begun now (a way in that had no such
// step, like the interlude's address opened in a new tab: it may then start muted, with its Sound key). It draws nothing itself; `onDone` is called
// once, when the film is over, skipped or has failed, or at once if there is no film to wait for. `invited` as above.
export function IntroInterlude({ onDone, calm = false, invited = false }) {
  const after = useRef(onDone);
  after.current = onDone;
  useEffect(() => {
    primeIntro({ calm, invited });
    const mine = live;
    if (!mine) {
      after.current?.();
      return undefined;
    }
    const done = () => after.current?.();
    mine.waiters.add(done);
    return () => mine.waiters.delete(done);
  }, [calm, invited]);
  return null;
}

export default function IntroHost({ intro, lang }) {
  const { film, finish } = intro;
  const skip = useCallback(() => finish("skip"), [finish]);
  if (!film) return null;
  const IntroFilm = playerNow();
  return (
    <Suspense fallback={<IntroShell lang={lang} onSkip={skip} />}>
      <IntroFilm film={film} lang={lang} onDone={finish} />
    </Suspense>
  );
}
