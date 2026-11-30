import { useCallback, useEffect, useRef, useState } from "react";
import { Announce, Letterbox, SkipLayer, TitleCard } from "@/design/cinema";
import { due, markSeen, momentOf, playStyle, stageFor } from "@/lib/cinema";
import { soundFX } from "@/lib/sound";
import { TRANSLATIONS } from "@/lib/strings";
import { t } from "@/lib/i18n";
import { useFinePointer } from "@/design/hooks";
import { landmarkGround } from "@/game/district-layout";
import { establishShot } from "@/components/game/cinema/shots";

// A district's establishing shot (docs/cinema.md, moment 6): the first time this device walks a district, letterbox
// bars come in, the camera starts high over the whole place and cranes down to the citizen while a storybook card names
// the province; then the bars go and play carries on. Once per district (due/markSeen). Calm camera: no crane, only
// the card over the usual view for its time. A tap or any key skips. `onActive` tells the screen to step its HUD back.
export default function Establish({ district, placeName, engineRef, ready, reducedMotion, lang, onActive }) {
  const click = useFinePointer();
  const [playing, setPlaying] = useState(false);
  const [said, setSaid] = useState("");
  const release = useRef(null);
  const ended = useRef(false);
  const moment = momentOf("establish");

  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    markSeen("establish", district.id);
    engineRef.current?.stopShot?.(true);
    setPlaying(false);
    setSaid("");
    onActive?.(false);
    release.current?.();
    release.current = null;
  }, [district.id, engineRef, onActive]);

  useEffect(() => {
    if (!ready || !due("establish", district.id)) return undefined;
    const style = playStyle("establish", { reducedMotion });
    const free = stageFor("district").claim("establish");
    if (!free) return undefined;
    release.current = free;
    ended.current = false;
    setPlaying(true);
    setSaid(`${t("cinemaEstablishEyebrow", lang)} ${placeName}`);
    onActive?.(true);
    soundFX.playMoment("arrive");
    const engine = engineRef.current;
    if (style === "full" && engine?.playShot) {
      const shot = establishShot(landmarkGround(district));
      engine.playShot({ ...shot, to: "current", calm: false }).then((finished) => {
        if (finished) end();
      });
    }
    // The card's own time is the moment's longest; it ends then whatever the shot is doing.
    const timer = setTimeout(end, moment.seconds * 1000);
    return () => {
      clearTimeout(timer);
      end();
    };
    // Once, when the district is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, district.id]);

  const subKey = `cinemaEstablishSub_${district.id.replace(/-/g, "_")}`;
  const sub = TRANSLATIONS.en[subKey] ? t(subKey, lang) : t("cinemaEstablishSub", lang);
  return (
    <>
      <Announce text={said} />
      {playing && (
        <>
          <Letterbox on calm={reducedMotion} />
          <TitleCard look="storybook" eyebrow={t("cinemaEstablishEyebrow", lang)} title={placeName} sub={sub} seconds={moment.seconds} />
          <SkipLayer onSkip={end} label={t("cinemaSkip", lang)} hint={t(click ? "cinemaSkipHintClick" : "cinemaSkipHint", lang)} />
        </>
      )}
    </>
  );
}
