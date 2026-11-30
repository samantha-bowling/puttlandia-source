import { formatDate, monthStart } from "@/lib/clock";
import { FrontPage } from "@/components/game/gazette/paper";
import { t, tf } from "@/lib/i18n";

// The Gazette's front page for the Border Crossing (src/lib/border-news.js): a province has arrived and
// applied to join the country, or it has been admitted. The Ministry's voice: the joke is the paperwork.
export default function GazetteBorder({ news, lang }) {
  const settles = news.settles ? settleDay(news.settles) : "";
  const arrival = news.kind === "arrival";
  return (
    <FrontPage
      testId="gazette-border"
      banner={t(arrival ? "gazetteArrivals" : "gazetteCitizenship", lang)}
      tone={arrival ? "pop" : "ink"}
      headline={tf(arrival ? "gazetteArrivalHead" : "gazetteAdmittedHead", lang, { name: news.name })}
    >
      {arrival ? tf("gazetteArrivalSub", lang, { name: news.name, championship: news.championship || t("worldChampionshipGeneric", lang), date: settles }) : tf("gazetteAdmittedSub", lang, { name: news.name })}
      {!arrival && news.welcomed && <span className="mt-2 block bg-tint-butter px-3 py-2 font-body text-note font-extrabold">{t("gazetteWelcomedYou", lang)}</span>}
    </FrontPage>
  );
}

function settleDay(month) {
  return formatDate(monthStart(month), { day: "numeric", month: "long" });
}