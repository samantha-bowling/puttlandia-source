import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Announce, Letterbox, SkipLayer, TitleCard } from "@/design/cinema";
import { due, markSeen, momentOf, playStyle, stageFor } from "@/lib/cinema";
import { soundFX } from "@/lib/sound";
import { t } from "@/lib/i18n";
import { useFinePointer } from "@/design/hooks";
import { provinceShortName } from "@/lib/world";
import { landmarkGround } from "@/game/district-layout";
import { chapterCloseShot } from "@/components/game/cinema/shots";
import { PUTTINGTON } from "@/rpg/census";
import { enqueueClose, hostAdd, hostRemove, hostedAt, takeFor } from "@/rpg/chapter-close-queue";
import { openCensus } from "@/rpg/ui/Census";
import { openPage } from "@/rpg/ui/Docket";

// A chapter closed (docs/cinema.md, moment 8): when a chapter that counts the player in a place finishes while they
// are walking there, the camera draws back off the district (or the square), letterbox bars and a storybook card say
// so, then a page turns over the scene into the Census Book, open at the place just counted. The chapter's closing
// page follows when the book is shut, as it always opened. Once per chapter (due/markSeen "chapter-close").
// Calm camera: no draw-back and no turn: the card over the usual view, then the book.
//
// It lives on the layer's side: announce.js queues it (queueChapterClose) only while a host is on screen (this
// component, in the town.overlay and district.overlay slots); otherwise the closing page opens as before.

let queue = []; // closes waiting, [{ quest, place }] (src/rpg/chapter-close-queue.js)
let hosts = new Map(); // place -> how many hosts for it are on screen
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());
// Whether a host for `place` is on screen now (announce asks before queueing).
export function chapterCloseHosted(place) {
  return hostedAt(hosts, place);
}
export function queueChapterClose(entry) {
  const next = enqueueClose(queue, entry);
  if (next === queue) return;
  queue = next;
  tell();
}
function takeQueued(place) {
  const { entry, rest } = takeFor(queue, place);
  if (!entry) return null;
  queue = rest;
  tell();
  return entry;
}
function useQueue() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => queue,
    () => queue
  );
}

const placeName = (place, lang) => (place === PUTTINGTON ? t("townName", lang) : provinceShortName(place) || place);

// `errands`: the screen's scene errands (shot, stopShot, here); `district` when in a district (null in Puttington).
// `errands`: the screen's scene errands (shot, stopShot, here, clear); `district` when in a district (null in
// Puttington). `onMoment`: tells the screen a moment holds it (its HUD, signs and stick step back), through the
// errands' `moment`.
export default function ChapterClose({ errands, district = null, lang }) {
  const click = useFinePointer();
  const place = district ? district.id : PUTTINGTON;
  const waiting = useQueue();
  const [playing, setPlaying] = useState(null); // { quest, place, turning }
  const [said, setSaid] = useState("");
  const timers = useRef([]);
  const release = useRef(null);
  const current = useRef(null); // the close in hand, so an unmount mid-moment can still open its page
  const moment = momentOf("chapter-close");
  const reducedMotion = typeof document !== "undefined" && document.documentElement.classList.contains("reduced-motion");

  useEffect(() => {
    hosts = hostAdd(hosts, place);
    return () => {
      hosts = hostRemove(hosts, place);
    };
  }, [place]);

  const stopMoment = useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
    errands?.stopShot?.(true);
    errands?.moment?.(false);
    release.current?.();
    release.current = null;
  }, [errands]);

  const finish = useCallback(() => {
    const done = current.current;
    current.current = null;
    stopMoment();
    setPlaying(null);
    setSaid("");
    if (!done) return;
    markSeen("chapter-close", done.quest);
    openCensus({ place: done.place, onClose: () => openPage(done.quest) });
  }, [stopMoment]);

  useEffect(() => {
    if (playing) return undefined;
    const next = takeQueued(place);
    if (!next) return undefined;
    // Shown already (on another visit, or another screen): straight to the closing page, as before.
    if (!due("chapter-close", next.quest)) {
      openPage(next.quest);
      return undefined;
    }
    const free = stageFor(district ? "district" : "town").claim("chapter-close");
    if (!free) {
      openPage(next.quest);
      return undefined;
    }
    release.current = free;
    current.current = next;
    // The screen's own keys, signs and stick step back while it plays.
    errands?.moment?.(true);
    const style = playStyle("chapter-close", { reducedMotion });
    setPlaying({ ...next, turning: false });
    setSaid(`${t("cinemaChapterEyebrow", lang)}: ${placeName(next.place, lang)}`);
    soundFX.playMoment("card");
    const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));
    if (style === "full") {
      const ground = district ? landmarkGround(district) : { x: 0, z: 0 };
      const here = errands?.here?.() || ground;
      errands?.shot?.(chapterCloseShot(ground, here));
      // The page turns over the scene for the last half second, then the book takes the screen.
      later((moment.seconds - 0.6) * 1000, () => {
        setPlaying((now) => (now ? { ...now, turning: true } : now));
        soundFX.playPaper("page");
      });
    }
    later(moment.seconds * 1000, finish);
    return undefined;
    // `playing` is read only to wait for the moment in hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, playing, place]);

  // Leaving the screen mid-moment: the moment stops, and the chapter's page opens all the same, marked as handled.
  useEffect(
    () => () => {
      const left = current.current;
      current.current = null;
      stopMoment();
      if (!left) return;
      markSeen("chapter-close", left.quest);
      openPage(left.quest);
    },
    // Once, on leaving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <>
      <Announce text={said} />
      {playing && (
        <>
          <Letterbox on calm={reducedMotion} />
          <TitleCard look="storybook" eyebrow={t("cinemaChapterEyebrow", lang)} title={placeName(playing.place, lang)} sub={t("cinemaChapterSub", lang)} seconds={moment.seconds} />
          {playing.turning && <div aria-hidden="true" className="cinema-page-turn pointer-events-none absolute inset-0 z-cover bg-paper" />}
          <SkipLayer onSkip={finish} label={t("cinemaSkip", lang)} hint={t(click ? "cinemaSkipHintClick" : "cinemaSkipHint", lang)} />
        </>
      )}
    </>
  );
}
