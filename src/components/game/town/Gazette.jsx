import { useEffect, useMemo, useState } from "react";
import AdFrame from "@/components/game/AdFrame";
import GazetteShop from "@/components/game/GazetteShop";
import GazetteBorder from "@/components/game/GazetteBorder";
import GazetteChampion from "@/components/game/GazetteChampion";
import GazetteExtra from "@/components/game/GazetteExtra";
import TownPages from "@/components/game/TownPages";
import Notices from "@/components/game/gazette/Notices";
import { Newspaper, ScheduleNotice, SportBox } from "@/components/game/gazette/paper";
import { townPages } from "@/chronicle/pages";
import { AD_SLOTS, sizeFor } from "@/lib/ads";
import { strokesText, t, tf } from "@/lib/i18n";
import { Slot } from "@/lib/slots";
import { Business } from "./parts";
import { useWideScreen } from "@/design/desk";

// The Gazette: a newspaper (docs/paper-look.md). One masthead with the edition's date and the way to earlier ones;
// on today's edition the front page (the player's newest ace, else a championship won, and the Border Crossing's
// news); then the Town Pages; then, on today's edition, any notices an optional layer offers the player's own copy;
// and at the foot, Sport: today's result against the rivals who played it, with the way to
// the ranks. The classifieds follow when ads are on.
//   frontPage, championPage, borderPage   today's front-page stories, or null
//   name        the player's name, as printed
//   played      today's result, or none; `rivals` how many challenges on today's hole
//   today, out, lens, onFind               the Town Pages (src/chronicle/pages.js, src/components/game/TownPages.jsx)
//   ballFound   the player has found today's golden ball: today's lost notice reads as found
//   ads         { enabled, adapter } for the classifieds
export default function Gazette({ open, onClose, frontPage, championPage, borderPage, shopPage, name, played, rivals, today, out, lens, onFind, ballFound = false, ads, lang }) {
  // How many editions back the player has turned (0 is today's). Back issues cost nothing: any day can be worked out.
  const [back, setBack] = useState(0);
  // Every visit opens on today's paper, so a new front page is never hidden behind an old edition.
  useEffect(() => {
    if (open) setBack(0);
  }, [open]);
  const edition = useMemo(() => townPages(today, back, { out, lens }), [today, back, out, lens]);
  const isToday = back === 0;
  const wide = useWideScreen();
  const front = (
    <>
      {isToday && frontPage && <GazetteExtra ace={frontPage} name={name} lang={lang} />}
      {isToday && !frontPage && championPage && <GazetteChampion news={championPage} name={name} lang={lang} />}
      {isToday && borderPage && <GazetteBorder news={borderPage} lang={lang} />}
      {isToday && !borderPage && shopPage && <GazetteShop lang={lang} />}
    </>
  );
  const pages = (
    <>
      <TownPages edition={edition} onFind={onFind} ballFound={isToday && ballFound} />
      {/* An optional layer's notices, in the player's own copy only (src/lib/gazette-notices.js). */}
      {isToday && <Notices day={today} lang={lang} />}
      <SportBox
        title={played ? tf("menuDoneLine", lang, { strokes: strokesText(played.best, lang) }) : t("townGazetteNotYet", lang)}
        line={rivals === 0 ? t("townGazetteRivalsNone", lang) : rivals === 1 ? t("townGazetteRivalsOne", lang) : tf("townGazetteRivals", lang, { n: rivals })}
        lang={lang}
      />
      <ScheduleNotice lang={lang} />
      {isToday && <Slot name="gazette.ballot" today={today} lang={lang} />}
    </>
  );
  const classifieds = ads.enabled && open && (
    <section aria-label={t("adGazetteTitle", lang)} className="my-2">
      <h3 className="mb-1 text-center text-xs font-extrabold uppercase tracking-wide">{t("adGazetteTitle", lang)}</h3>
      <AdFrame slot={AD_SLOTS["gazette-classifieds"]} size={sizeFor(AD_SLOTS["gazette-classifieds"], 1024)} adapter={ads.adapter} lang={lang} />
    </section>
  );
  // On a computer the paper is a broadsheet across a whole board: the front page across the top, then the Town Pages
  // and Sport in three columns, each piece kept whole.
  if (wide) {
    return (
      <Business
        id="gazette"
        open={open}
        onClose={onClose}
        header="none"
        lang={lang}
        board={
          <div className="[&>article>header>h2]:text-5xl [&>article]:min-h-full [&>article]:gap-5 [&>article]:px-9 [&>article]:pb-9 [&>article]:pt-7 [&>article]:shadow-none">
            <Newspaper edition={edition} onPage={setBack} lang={lang}>
              {front}
              <div className="columns-3 gap-8 [&>*]:mb-5 [&>*]:break-inside-avoid">{pages}</div>
            </Newspaper>
            {classifieds && <div className="px-9 pb-6">{classifieds}</div>}
          </div>
        }
      />
    );
  }
  return (
    // The masthead is the paper's heading (finding 9: no counter heading above it); the dialog keeps its title for screen
    // readers.
    <Business id="gazette" open={open} onClose={onClose} header="none" lang={lang}>
      <Newspaper edition={edition} onPage={setBack} lang={lang}>
        {front}
        {pages}
      </Newspaper>
      {classifieds}
    </Business>
  );
}
