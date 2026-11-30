import HallOfAces from "@/components/game/HallOfAces";
import { FINISH_LABEL } from "@/components/game/world/BossFinishes";
import { formatDate, monthStart } from "@/lib/clock";
import { Stamp } from "@/components/game/ui";
import { t } from "@/lib/i18n";
import { COLOR } from "@/design/tokens";

const FINISH_STAMP = { silver: "#8C95A3", gold: COLOR.goldLip, holo: "#7C6FBF" };

// The championships won (`won`: provinces, as worldState gives them), each a stamp in its finish's ink.
export function Champions({ won, lang }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-head font-bold">{t("championsTitle", lang)}</h2>
        <span className="text-sm font-extrabold text-dim">{won.length}</span>
      </div>
      <ul className="grid grid-cols-4 gap-x-2 gap-y-3">
        {won.map((entry, i) => (
          <li key={entry.id} className="flex flex-col items-center gap-1.5 py-1">
            <Stamp icon="crown" color={FINISH_STAMP[entry.boss.finish]} index={i} />
            <span className="text-center text-fine font-extrabold leading-tight">{entry.shortName}</span>
            <span className="text-center text-fine font-bold leading-tight text-dim">{t(FINISH_LABEL[entry.boss.finish], lang)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The inks visas are stamped in, in turn.
export const VISA_INKS = [COLOR.pop, "#0F8A7E", "#7C6FBF", "#C2410C"];

// "2027-02" as "Feb".
function visaMonth(month) {
  return formatDate(monthStart(month), { month: "short" }).replace(".", "");
}

// Visas: the provinces welcomed in person, in their first month at the Border Crossing (`visas`: { id, name,
// month, ink }).
export function Visas({ visas, lang }) {
  return (
    <section data-testid="visas" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-head font-bold">{t("visasTitle", lang)}</h2>
        <span className="text-sm font-extrabold text-dim">{visas.length}</span>
      </div>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-3">
        {visas.map((visa, i) => (
          <li key={visa.id} className="flex flex-col items-center gap-1.5 py-1">
            <span
              aria-hidden="true"
              className="flex h-[70px] w-[90px] flex-col items-center justify-center rounded-full border-[3px]"
              style={{ color: visa.ink, borderColor: visa.ink, outline: `2px solid ${visa.ink}`, outlineOffset: -6, transform: `rotate(${i % 2 ? 7 : -8}deg)` }}
            >
              <span className="text-fine font-bold tracking-tight">{t("visaWord", lang)}</span>
              <span className="font-display text-note font-bold uppercase">{visaMonth(visa.month)}</span>
            </span>
            <span className="text-center text-fine font-extrabold leading-tight">{visa.name}</span>
            <span className="text-center text-fine font-bold leading-tight text-dim">{t("visaWelcomed", lang)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The Hall of Aces: every hole in one the player has kept (`aces`). Its heading's id is where the Postcards page's "See
// it in the Hall of Aces" brings the passport and its focus (src/rpg/ui/Postcards.jsx).
export function Aces({ aces, lang }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 id="hall-of-aces-title" tabIndex={-1} className="scroll-mt-4 font-display text-head font-bold outline-none">
          {t("hallOfAces", lang)}
        </h2>
        {aces.length > 0 && <span className="text-sm font-extrabold text-dim">{aces.length}</span>}
      </div>
      <HallOfAces aces={aces} lang={lang} more={false} />
    </section>
  );
}