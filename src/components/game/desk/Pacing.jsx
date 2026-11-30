import { EmptyState } from "@/components/game/ui";
import { COLOR } from "@/design/tokens";
import { BACK_ON, LATER, MIN_GROUP } from "@/lib/desk-pacing";
import { formatDate } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { DeskSection } from "./parts";

// The owner's desk, Players: Pacing (milestone 6, step 6.12; docs/rpg-design.md 21). Totals for groups of five or more
// signed-in players who took up the Ministry, never one person's record, never a guest. Read when wanted: it is not a
// checklist step, and it writes nothing. A pacing chart on graph paper: the plan in red ink, what players did in pencil.

const GRAPH = { backgroundImage: `linear-gradient(${COLOR.tint.sky} 1px, transparent 1px), linear-gradient(90deg, ${COLOR.tint.sky} 1px, transparent 1px)`, backgroundSize: "12px 12px" };
const week = (day) => formatDate(Date.parse(`${day}T00:00:00Z`), { day: "numeric", month: "short", year: "numeric" });

function Cell({ value, lang, suffix = "%" }) {
  if (value === LATER) return <span className="text-fine font-bold text-dim">{t("deskPacingNotYet", lang)}</span>;
  return value === null ? <span className="text-fine font-bold text-dim">{t("deskPacingFewer", lang)}</span> : <span className="font-display text-read font-bold">{`${value}${suffix}`}</span>;
}

export default function Pacing({ desk }) {
  const { lang, pacing } = desk;
  if (!pacing.players) {
    return (
      <DeskSection id="pacing" title={t("deskPacingTitle", lang)} sub={tf("deskPacingSub", lang, { n: MIN_GROUP })}>
        <EmptyState>{t("deskPacingNone", lang)}</EmptyState>
      </DeskSection>
    );
  }
  return (
    <DeskSection id="pacing" title={t("deskPacingTitle", lang)} sub={tf("deskPacingSub", lang, { n: MIN_GROUP })}>
      <div className="surface overflow-x-auto p-4" style={GRAPH} data-testid="pacing-cohorts">
        <h3 id="pacing-back" className="pb-2 font-display text-key font-bold">{t("deskPacingBack", lang)}</h3>
        <table aria-labelledby="pacing-back" className="w-full min-w-[30rem] border-collapse text-left">
          <thead>
            <tr className="text-note font-extrabold">
              <th scope="col" className="py-1 pr-3">{t("deskPacingWeek", lang)}</th>
              <th scope="col" className="py-1 pr-3">{t("deskPacingPlayers", lang)}</th>
              {BACK_ON.map((n) => (
                <th key={n} scope="col" className="py-1 pr-3">
                  {tf("deskPacingDay", lang, { n })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pacing.cohorts.length === 0 ? (
              <tr>
                <td colSpan={2 + BACK_ON.length} className="py-2 text-read font-bold">
                  {tf("deskPacingNoWeek", lang, { n: MIN_GROUP })}
                </td>
              </tr>
            ) : (
              pacing.cohorts.map((row) => (
                <tr key={row.week} className="border-t border-ink/15">
                  <th scope="row" className="py-1.5 pr-3 text-note font-extrabold">{week(row.week)}</th>
                  <td className="py-1.5 pr-3 font-display text-read font-bold">{row.players}</td>
                  {BACK_ON.map((n) => (
                    <td key={n} className="py-1.5 pr-3">
                      <Cell value={row.back[n]} lang={lang} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
        {pacing.hidden > 0 && <p className="pt-2 text-fine font-bold text-dim">{tf("deskPacingHidden", lang, { n: MIN_GROUP })}</p>}
      </div>

      <div className="hidden gap-4 lg:grid lg:grid-cols-2">
        <div className="surface p-4" style={GRAPH} data-testid="pacing-firsts">
          <h3 className="pb-2 font-display text-key font-bold">{t("deskPacingFirsts", lang)}</h3>
          <ul className="flex flex-col gap-1.5">
            {pacing.firsts.map((row) => (
              <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink/10 pb-1">
                <span className="text-read font-extrabold">{t(`deskPacingFirst_${row.id}`, lang)}</span>
                <span className="flex items-baseline gap-3">
                  <span className="font-display text-note font-bold text-pop-deep">{tf("deskPacingPlan", lang, { n: row.plan })}</span>
                  {row.measured ? row.median === null ? <span className="text-fine font-bold text-dim">{t("deskPacingFewer", lang)}</span> : <span className="font-display text-read font-bold">{tf("deskPacingMedian", lang, { n: row.median })}</span> : <span className="text-fine font-bold text-dim">{t("deskPacingLater", lang)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-4">
          <div className="surface p-4" data-testid="pacing-stops">
            <h3 className="pb-2 font-display text-key font-bold">{tf("deskPacingStops", lang, { n: 14 })}</h3>
            {pacing.stops.length === 0 ? (
              <p className="text-read font-bold text-dim">{tf("deskPacingStopsNone", lang, { n: MIN_GROUP })}</p>
            ) : (
              <ol className="flex flex-col gap-1">
                {pacing.stops.map((row) => (
                  <li key={row.id} className="flex justify-between gap-3 text-read font-bold">
                    <span>{t(`deskPacingFirst_${row.id}`, lang)}</span>
                    <span className="font-display">{row.n}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="surface p-4" data-testid="pacing-invitation">
            <h3 className="pb-2 font-display text-key font-bold">{t("deskPacingInvitation", lang)}</h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-read font-bold">
              <dt>{t("deskPacingOffered", lang)}</dt>
              <dd>
                <Cell value={pacing.invitation.offered} lang={lang} suffix="" />
              </dd>
              <dt>{t("deskPacingBegan", lang)}</dt>
              <dd>
                <Cell value={pacing.invitation.began} lang={lang} />
              </dd>
              <dt>{t("deskPacingOff", lang)}</dt>
              <dd>
                <Cell value={pacing.invitation.off} lang={lang} />
              </dd>
            </dl>
          </div>
        </div>
      </div>
      <p className="text-note font-bold text-dim lg:hidden">{t("deskBestOnComputer", lang)}</p>
    </DeskSection>
  );
}
