import { useEffect, useState } from "react";
import { championPhoto } from "@/lib/ace-photo";
import { hashString } from "@/game/rng";
import { FrontPage } from "@/components/game/gazette/paper";
import { t, tf } from "@/lib/i18n";

// The Gazette's front page for a championship won, for a week (src/lib/ace-photo.js, championNews): the
// headline names the champion and the championship, the picture is the one taken at the height of the
// celebration (kept on this device only; elsewhere the crown stands in), and the subhead names the ball and
// the next finish to chase. The Ministry's voice: dry, never cheeky. An ace's front page comes first.
const HEADS = ["gazetteChampHead1", "gazetteChampHead2", "gazetteChampHead3"];
const FINISH = { silver: "worldFinishSilver", gold: "worldFinishGold", holo: "worldFinishHolo" };

export default function GazetteChampion({ news, name, lang }) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let active = true;
    let url = null;
    championPhoto(news.poiId).then((blob) => {
      if (!active || !blob) return;
      url = URL.createObjectURL(blob);
      setPhoto(url);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [news.poiId]);

  const head = HEADS[hashString(`${news.poiId}|${news.at}`) % HEADS.length];
  const finish = t(FINISH[news.finish] || "worldFinishSilver", lang).toLowerCase();
  const next = news.finish === "silver" ? [t("worldFinishGold", lang), news.par - 1] : news.finish === "gold" ? [t("worldFinishHolo", lang), news.par - 2] : null;
  return (
    <FrontPage
      testId="gazette-champion"
      banner={t("gazetteChampion", lang)}
      tone="ink"
      headline={tf(head, lang, { name: name || t("gazetteAnonymous", lang), championship: news.championship, strokes: news.strokes })}
      figure={
        photo ? (
          <img src={photo} alt={tf("gazetteChampAlt", lang, { championship: news.championship })} className="aspect-[16/9] w-full bg-tint-sky object-cover sepia-[.15]" />
        ) : (
          <div aria-hidden="true" className="flex aspect-[16/9] w-full items-center justify-center bg-tint-sky">
            <span className="flex h-[92px] w-[92px] -rotate-[11deg] items-center justify-center rounded-full border-[4px] border-ink bg-paper font-display text-read font-bold text-ink">
              {t("championStampWord", lang)}
            </span>
          </div>
        )
      }
      caption={t(photo ? "gazetteChampCaption" : "gazetteNoPhoto", lang)}
    >
      {tf("gazetteChampSub", lang, { finish, ball: news.ball || t("worldChampionshipGeneric", lang) })}
      {next ? ` ${tf("gazetteChampNext", lang, { finish: next[0].toLowerCase(), strokes: next[1] })}` : ""}
    </FrontPage>
  );
}
