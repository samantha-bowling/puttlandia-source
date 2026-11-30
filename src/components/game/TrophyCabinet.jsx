import { t, tf } from "@/lib/i18n";
import { COLOR } from "@/design/tokens";

// The Records Office's trophy cabinet: Polyfork's Trophy Cabinet (School kit), shown as Polyfork's own
// render, and one crown per championship in the finish it was won with. Championships whose province is open
// but not yet won stand empty, with what it takes; the rest of the world's are a surprise.
const CABINET_RENDER = "https://polyfork.dev/files/trophy-cabinet-e963ac/renders/hero.png";
const METAL = {
  silver: "linear-gradient(135deg, #F1F3F6, #A9B1BD, #E3E7EC)",
  gold: `linear-gradient(135deg, ${COLOR.tint.butter}, ${COLOR.gold}, ${COLOR.goldLip})`,
  holo: "linear-gradient(135deg, #F9A8D4, #FDE68A, #A7F3D0, #93C5FD, #C4B5FD)",
};
const FINISH = { silver: "worldFinishSilver", gold: "worldFinishGold", holo: "worldFinishHolo" };
const CROWN = "polygon(0 100%, 0 30%, 25% 60%, 50% 0, 75% 60%, 100% 30%, 100% 100%)";

export default function TrophyCabinet({ provinces, par, lang }) {
  const shown = provinces.filter((province) => province.state === "open");
  const won = shown.filter((province) => province.boss.finish);
  return (
    <section aria-labelledby="trophy-cabinet" data-testid="trophy-cabinet" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="trophy-cabinet" className="eyebrow">
          {t("cabinetTitle", lang)}
        </h2>
        {shown.length > 0 && <span className="text-note font-extrabold text-dim">{tf("cabinetCount", lang, { n: won.length, of: shown.length })}</span>}
      </div>
      {/* The cabinet itself only once there is a crown to put in it; until then a slim row of what can be won. */}
      {won.length > 0 && (
        <div className="relative h-[150px] rounded-control bg-tint-sand">
          <img src={CABINET_RENDER} alt={t("cabinetAlt", lang)} loading="lazy" className="h-full w-full object-contain" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
        </div>
      )}
      <p className="text-note font-bold text-dim">{won.length ? t("cabinetSub", lang) : t("cabinetEmpty", lang)}</p>
      <ul className={won.length ? "grid grid-cols-3 gap-2" : "-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar"}>
        {shown.map((province) => {
          const finish = province.boss.finish;
          const open = province.boss.state === "open";
          const look = finish
            ? "flex flex-col items-center gap-1 rounded-tile bg-white px-1 py-2.5"
            : "flex flex-col items-center gap-1 rounded-tile border-2 border-dashed border-dash bg-tint-sand px-1 py-2";
          return (
            <li key={province.id} className={won.length ? look : `${look} w-[92px] shrink-0`}>
              <span aria-hidden="true" className="h-7 w-10" style={{ background: finish ? METAL[finish] : COLOR.lip, clipPath: CROWN }} />
              <span className="text-center text-fine font-extrabold leading-tight">{province.shortName}</span>
              <span className="text-center text-fine font-bold text-dim">
                {finish ? t(FINISH[finish], lang) : open ? tf("cabinetOpen", lang, { par }) : tf("cabinetLocked", lang, { n: province.boss.starsNeeded })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
