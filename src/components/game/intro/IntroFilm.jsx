import { useEffect, useRef, useState } from "react";
import { Announce } from "@/design/cinema";
import IntroShell from "@/components/game/intro/IntroShell";
import { cardsAt, createFilmWatch, dropFilm, filmBox, INTRO_CARDS, introFit, spokenAt, stampRoom } from "@/lib/intro";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The first-time intro's player (src/lib/intro.js, docs/intro.md). It is handed a film already started inside the
// player's tap (`startFilm`), puts its <video> on the screen and draws the cards over it from INTRO_CARDS.
//
// `onDone(reason)` is called once, whatever happens: "end" (the film ran out), "skip", "error" (the file is missing or
// will not play), "slow" (no first frame within LOAD_LIMIT_MS) or "stalled" (it stopped arriving for STALL_LIMIT_MS).
// The caller does the same thing for every one of them: goes on.
//
// The cards cut in and out as the film does (no fades), so there is nothing here for Calm camera to still. They are
// drawn for the eye only; a screen reader is told each one once, through the one status line.

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const sizeNow = () => ({ width: window.innerWidth, height: window.innerHeight });

// The cards' size follows the screen: about the rough cut's on a wide screen, larger across a phone held upright.
const CARD_SIZE = { wide: "clamp(1.75rem, min(6.8vw, 13dvh), 8rem)", tall: "clamp(1.625rem, min(8.4vw, 8dvh), 6rem)" };
const SMALL_SIZE = { wide: "clamp(1.375rem, min(5vw, 10dvh), 6rem)", tall: "clamp(1.375rem, min(9vw, 6dvh), 4.5rem)" };

const PLATE_SMALL = { wide: "clamp(1.125rem, min(3.3vw, 8dvh), 4rem)", tall: "clamp(1.125rem, min(5.6vw, 5dvh), 3.5rem)" };
// The strip at the foot of the screen that holds Skip and Sound: their height, their gap from the edge, and a little air.
const KEYS_STRIP = "calc(max(1rem, env(safe-area-inset-bottom)) + 3.75rem)";
const STAMP_EMS = 9.1;
const PLATE_SIZE = { wide: "clamp(1.5rem, min(5.4vw, 11dvh), 6.5rem)", tall: "clamp(1.5rem, min(7.4vw, 7dvh), 5rem)" };

// The stamp sits in the keeper shot's upper left, clear of the keeper's speech bubble in both shapes of the film.
const STAMP_SIZE = { wide: "clamp(1.25rem, min(3.8vw, 8dvh), 5rem)", tall: SMALL_SIZE.tall };

function Card({ card, shape, lang, box, screen }) {
  const words = t(card.key, lang);
  if (card.look === "plate") {
    // Placed by the film's own frame. The space above it gives way before the plate would reach the keys' strip at the
    // foot of the screen (KEYS_STRIP), so a plate at the foot of the frame never sits on Skip or Sound. The ink outline
    // is the film's look for these two cards (the film session's, 2026-11-28), not a pattern for the game's screens.
    const top = Math.max(12, box.top + box.height * (card.top?.[shape] ?? 0.27));
    return (
      <div aria-hidden="true" data-card={card.id} className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-[4%]" style={{ bottom: KEYS_STRIP }}>
        <div className="min-h-0 shrink" style={{ flexBasis: top }} />
        <p className={cn("shrink-0 rounded-[0.35em] border-[0.085em] border-ink bg-paper px-[0.55em] pb-[0.2em] pt-[0.12em] text-center font-display font-semibold leading-[1.15] text-ink [text-wrap:balance]", shape === "tall" ? (card.small ? "max-w-[13em]" : "max-w-[8.2em]") : "max-w-full")} style={{ fontSize: (card.small ? PLATE_SMALL : PLATE_SIZE)[shape] }}>
          {words}
        </p>
      </div>
    );
  }
  if (card.look === "stamp") {
    // Upper left, and never as far right as the keeper's speech bubble: the words shrink to the room there is
    // (STAMP_EMS is the stamp's width in its own type size, tilt and outline included).
    const left = screen.width * (shape === "wide" ? 0.04 : 0.06);
    const room = stampRoom({ shape, ...screen, left });
    const fontSize = room === null ? STAMP_SIZE[shape] : `min(${STAMP_SIZE[shape]}, ${Math.floor(room / STAMP_EMS)}px)`;
    return (
      <div aria-hidden="true" data-card={card.id} className="pointer-events-none absolute" style={{ left, top: shape === "wide" ? "7%" : "13%" }}>
        <p className="-rotate-6 whitespace-nowrap rounded-[0.35em] border-[0.09em] border-pop-deep bg-paper px-[0.4em] pb-[0.12em] pt-[0.04em] font-display font-semibold leading-tight text-pop-deep" style={{ fontSize }}>
          {words}
        </p>
      </div>
    );
  }
  if (card.look === "label") {
    return (
      <div aria-hidden="true" data-card={card.id} className="pointer-events-none absolute inset-x-0 top-[max(7%,calc(env(safe-area-inset-top)+0.75rem))] flex justify-center px-5">
        <p className="rounded-[0.4em] bg-paper px-[0.5em] pb-[0.14em] pt-[0.06em] font-display font-semibold leading-tight text-ink shadow-lip" style={{ fontSize: SMALL_SIZE[shape] }}>
          {words}
        </p>
      </div>
    );
  }
  return (
    <div aria-hidden="true" data-card={card.id} className="pointer-events-none absolute inset-0 flex items-center justify-center bg-paper px-[5%] pb-20 pt-6 text-center">
      <p className="max-w-[16em] font-display font-semibold leading-[1.2] text-ink [text-wrap:balance]" style={{ fontSize: CARD_SIZE[shape] }}>
        {words}
      </p>
    </div>
  );
}

export default function IntroFilm({ film, lang, onDone }) {
  const { video, shape } = film;
  const holder = useRef(null);
  const [size, setSize] = useState(sizeNow);
  const [muted, setMuted] = useState(video.muted);
  const [running, setRunning] = useState(false);
  const [showing, setShowing] = useState("");
  const [spoken, setSpoken] = useState(null);

  // Once only, whatever calls it and however many times.
  const done = useRef(false);
  const finishRef = useRef(null);
  finishRef.current = (reason) => {
    if (done.current) return;
    done.current = true;
    onDone(reason);
  };
  const finish = (reason) => finishRef.current(reason);

  // The film on the screen. Leaving (a real unmount, not a development double mount) lets go of the file.
  useEffect(() => {
    const at = holder.current;
    at.appendChild(video);
    film.adopted = true;
    return () => {
      setTimeout(() => {
        if (!video.isConnected) dropFilm(video);
      }, 0);
    };
  }, [film, video]);

  const fit = introFit({ shape, ...size });
  const box = filmBox({ shape, ...size });
  useEffect(() => {
    video.className = cn("absolute inset-0 h-full w-full bg-paper", fit === "cover" ? "object-cover" : "object-contain");
  }, [video, fit]);

  useEffect(() => {
    let alive = true;
    film.started.then((answer) => {
      if (!alive) return;
      if (!answer.ok) finish("error");
      else setMuted(answer.muted);
    });
    const onEnded = () => finish("end");
    const onError = () => finish("error");
    const onVolume = () => setMuted(video.muted);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    video.addEventListener("volumechange", onVolume);
    if (video.ended) finish("end");
    else if (video.error) finish("error");
    return () => {
      alive = false;
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      video.removeEventListener("volumechange", onVolume);
    };
  }, [film, video]);

  // The film's clock: the cards, the reader's line, and the two limits. While the page is hidden the film is paused
  // (sound stops in the background, as the game's does) and neither limit counts.
  useEffect(() => {
    let frame = 0;
    let running = false;
    // The wait for a first frame is counted from the tap, not from this code's arrival.
    const watch = createFilmWatch(film.startedAt ?? now());
    let cards = "";
    let said = null;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (done.current || document.visibilityState !== "visible") return;
      const at = video.currentTime;
      const gone = watch.look(at, now());
      if (gone) {
        finish(gone);
        return;
      }
      if (watch.begun && !running) {
        running = true;
        setRunning(true);
      }
      if (!running) return;
      const next = cardsAt(at).map((card) => card.id).join(" ");
      if (next !== cards) {
        cards = next;
        setShowing(next);
      }
      const line = spokenAt(at)?.id || null;
      if (line !== said) {
        said = line;
        setSpoken(line);
      }
    };
    frame = requestAnimationFrame(tick);
    // Begun while the page was hidden (the papers carried on after the player had switched away): it waits for them.
    if (document.visibilityState !== "visible") video.pause();
    const onVisible = () => {
      if (done.current) return;
      if (document.visibilityState !== "visible") {
        video.pause();
        return;
      }
      watch.resume(now());
      // Without a tap a browser may refuse to carry on with sound: carry on muted, and the Sound key comes up.
      Promise.resolve()
        .then(() => video.play())
        .catch((err) => {
          if (err?.name !== "NotAllowedError" || video.muted) throw err;
          video.muted = true;
          return video.play();
        })
        .catch(() => finish("error"));
    };
    const onResize = () => setSize(sizeNow());
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("resize", onResize);
    };
  }, [film, video]);

  // The Sound key: only while the film is playing without it. A tap is the gesture the browser was waiting for.
  const soundOn = () => {
    video.muted = false;
    setMuted(false);
    if (video.paused) Promise.resolve(video.play()).catch(() => finish("error"));
  };

  const ids = showing ? showing.split(" ") : [];
  const said = spoken ? INTRO_CARDS.find((card) => card.id === spoken) : null;
  return (
    <IntroShell lang={lang} onSkip={() => finish("skip")} onSound={muted && running ? soundOn : null}>
      <div ref={holder} data-fit={fit} data-shape={shape} data-running={running ? "yes" : "no"} className="absolute inset-0" />
      {INTRO_CARDS.filter((card) => ids.includes(card.id)).map((card) => (
        <Card key={card.id} card={card} shape={shape} lang={lang} box={box} screen={size} />
      ))}
      <Announce text={said ? t(said.key, lang) : ""} />
    </IntroShell>
  );
}
