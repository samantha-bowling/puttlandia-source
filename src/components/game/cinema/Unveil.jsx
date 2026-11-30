import { useCallback, useEffect, useRef, useState } from "react";
import { Announce, Letterbox, SkipLayer, TitleCard } from "@/design/cinema";
import { due, markSeen, momentOf, playStyle, stageFor } from "@/lib/cinema";
import { soundFX } from "@/lib/sound";
import { t } from "@/lib/i18n";
import { useFinePointer } from "@/design/hooks";
import { TOWN, statuePosition } from "@/game/town-layout";
import { UNVEIL_TIMES, unveilShot } from "@/components/game/cinema/shots";

// The gold statue unveiled (docs/cinema.md, moment 11): the first time this device comes into town with a statue
// standing, it waits under a dust sheet; walkers gather round it, the camera pushes in, the sheet is pulled away and
// a card low on the screen names the player. Once per device (due/markSeen "statue"). Calm camera: the statue is
// already unveiled and the card shows over the usual view. A tap or any key skips.
//
// `armed`: the statue is up and the square is ready. `start`: nothing else holds the screen (the curtain is up, no
// chooser, no dialog). `onActive` tells the screen to step its HUD back.
export default function Unveil({ engineRef, armed, start, name, reducedMotion, lang, onActive }) {
  const click = useFinePointer();
  const [playing, setPlaying] = useState(false);
  const [card, setCard] = useState(false);
  const [said, setSaid] = useState("");
  const release = useRef(null);
  const timers = useRef([]);
  const ended = useRef(true);
  const moment = momentOf("unveil");

  // The sheet goes on as soon as the statue is up, so nobody sees it bare before its moment.
  useEffect(() => {
    if (armed && due("unveil", "statue")) engineRef.current?.setStatueSheet?.(true);
  }, [armed, engineRef]);

  const end = useCallback((skipped = false) => {
    if (ended.current) return;
    ended.current = true;
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
    markSeen("unveil", "statue");
    const engine = engineRef.current;
    engine?.unveilStatue?.(true);
    engine?.stopShot?.(true);
    // Skipped: the walkers who gathered go back to their day now rather than standing round for the rest of it.
    if (skipped) engine?.releaseWalkers?.();
    setPlaying(false);
    setCard(false);
    setSaid("");
    onActive?.(false);
    release.current?.();
    release.current = null;
  }, [engineRef, onActive]);

  // Another moment holding the town's stage (photo mode, a chapter's close) only delays the unveiling: it waits for the
  // stage and tries again, so the sheet never stays on all visit.
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!armed || !start || !due("unveil", "statue")) return undefined;
    const stage = stageFor("town");
    const free = stage.claim("unveil");
    if (!free) {
      return stage.subscribe((holder) => {
        if (!holder) setRetry((n) => n + 1);
      });
    }
    release.current = free;
    ended.current = false;
    const engine = engineRef.current;
    const style = playStyle("unveil", { reducedMotion });
    const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));
    setPlaying(true);
    onActive?.(true);
    const reveal = () => {
      setCard(true);
      setSaid(`${t("cinemaUnveilEyebrow", lang)}: ${name}`);
      soundFX.playMoment("claps");
    };
    if (style === "full") {
      const at = statuePosition();
      engine?.gatherWalkers?.({ x: at.x, z: at.z, count: 5, seconds: moment.seconds + 3, avoid: TOWN.spawn });
      engine?.playShot?.(unveilShot({ x: at.x, y: 0, z: at.z }, TOWN.spawn));
      later(UNVEIL_TIMES.push * 1000, () => {
        engine?.unveilStatue?.();
        soundFX.playMoment("swish");
      });
      later(UNVEIL_TIMES.lift * 1000, reveal);
    } else {
      engine?.unveilStatue?.(true);
      reveal();
    }
    later(moment.seconds * 1000, end);
    return () => end();
    // Once, when the square is ready and the stage free.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armed, start, retry]);

  return (
    <>
      <Announce text={said} />
      {playing && (
        <>
          <Letterbox on calm={reducedMotion} />
          {card && <TitleCard look="storybook" place="low" eyebrow={t("cinemaUnveilEyebrow", lang)} title={name} sub={t("cinemaUnveilSub", lang)} seconds={moment.seconds - (reducedMotion ? 0 : UNVEIL_TIMES.lift)} />}
          <SkipLayer onSkip={() => end(true)} label={t("cinemaSkip", lang)} hint={t(click ? "cinemaSkipHintClick" : "cinemaSkipHint", lang)} />
        </>
      )}
    </>
  );
}
