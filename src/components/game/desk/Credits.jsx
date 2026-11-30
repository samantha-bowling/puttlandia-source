import { useState } from "react";
import { PLANS } from "@/lib/feedback";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DeskSection } from "./parts";

// The month's credits (planning doc feedback-loop, section 4): what is left, as the owner reads it off Base44's dashboard,
// and how many work orders fit. The desk cannot see the dashboard, so the figure is typed, and what was copied since
// is taken off it until the owner types it again.
export default function Credits({ credits, marksLive, onSave, lang }) {
  const [plan, setPlan] = useState(credits.plan);
  const [value, setValue] = useState("");
  const [bad, setBad] = useState(false);
  const save = () => {
    const ok = onSave(value, plan);
    setBad(!ok);
    if (ok) setValue("");
  };
  const parts = credits.entered
    ? [
        { n: credits.monthly, tint: "bg-ink", label: "feedbackCreditsMonthly" },
        { n: credits.keep, tint: "bg-dash", label: "feedbackCreditsKeep" },
        { n: credits.forOrders, tint: "bg-gold", label: "feedbackCreditsOrders" },
      ]
    : [];
  return (
    <DeskSection id="credits" title={t("feedbackCredits", lang)} sub={t("feedbackCreditsSub", lang)}>
      <div className="surface flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <fieldset className="flex flex-col gap-1">
            <legend className="pb-1 text-note font-extrabold">{t("feedbackPlan", lang)}</legend>
            <div className="flex gap-1.5" role="group">
              {Object.keys(PLANS).map((id) => (
                <button key={id} type="button" aria-pressed={plan === id} onClick={() => setPlan(id)} className={cn("h-11 rounded-tile px-3.5 text-note font-extrabold", plan === id ? "bg-ink text-paper" : "bg-tint-dune text-ink")}>
                  {t(`feedbackPlan_${id}`, lang)}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-note font-extrabold">
              {tf("feedbackCreditsLeft", lang, { most: PLANS[plan].credits })}
              <input data-testid="feedback-credits" className="field selectable w-32" inputMode="numeric" value={value} aria-invalid={bad} onChange={(event) => setValue(event.target.value)} />
            </label>
            <button type="button" disabled={!marksLive || !value.trim()} onClick={save} className="btn btn-primary mb-1 h-11 px-4 text-read">
              {t("feedbackCreditsSave", lang)}
            </button>
          </div>
        </div>
        {bad && <p role="status" className="text-xs font-extrabold text-pop-deep">{tf("feedbackCreditsBad", lang, { most: PLANS[plan].credits })}</p>}
        {credits.entered ? (
          <>
            <div className="flex h-5 gap-0.5 overflow-hidden rounded-full bg-tint-sand" role="img" aria-label={tf("feedbackCreditsBar", lang, credits)}>
              {parts.filter((part) => part.n > 0).map((part) => (
                <div key={part.label} className={part.tint} style={{ flexGrow: part.n }} />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-note font-bold">
              {parts.map((part) => (
                <li key={part.label} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={cn("size-3 rounded", part.tint)} />
                  {tf(part.label, lang, { n: part.n })}
                </li>
              ))}
            </ul>
            <p data-testid="feedback-fits" className="font-display text-name font-bold">{tf("feedbackFits", lang, { n: credits.fits, left: credits.left })}</p>
            <p className="text-xs font-bold text-dim">{tf("feedbackCreditsGuess", lang, { plan: t(`feedbackPlan_${credits.plan}`, lang), typed: credits.typed })}</p>
            {credits.daily && <p className="rounded-control bg-tint-butter px-3 py-2 text-note font-bold">{tf("feedbackDaily", lang, { n: credits.daily })}</p>}
          </>
        ) : (
          <p className="text-note font-bold">{t("feedbackCreditsNone", lang)}</p>
        )}
      </div>
    </DeskSection>
  );
}
