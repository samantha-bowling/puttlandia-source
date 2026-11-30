import { useState } from "react";
import { Smartphone, X } from "lucide-react";
import { t } from "@/lib/i18n";

// Puttlandia on the home screen, offered once a player has come back on a second day (src/lib/install.js). One quiet
// row near the bottom of the passport: an Add key where the browser can do it, otherwise the steps on asking.
export default function HomeScreenCard({ offer, lang, onInstall, onDismiss }) {
  const [steps, setSteps] = useState(false);
  return (
    <section data-testid="home-screen-card" aria-labelledby="home-screen-title" className="surface flex flex-col gap-2 p-3">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-tint-sky">
          <Smartphone size={22} strokeWidth={2.4} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id="home-screen-title" className="text-read font-extrabold leading-tight">
            {t("installTitle", lang)}
          </h2>
          <p className="text-note font-bold leading-snug text-dim">{t("installShort", lang)}</p>
        </div>
        {offer === "prompt" ? (
          <button type="button" onClick={onInstall} className="btn btn-secondary mb-1 h-11 shrink-0 px-4 text-read">
            {t("installAdd", lang)}
          </button>
        ) : (
          <button type="button" aria-expanded={steps} onClick={() => setSteps((open) => !open)} className="flex min-h-11 shrink-0 items-center px-1 text-note font-extrabold underline">
            {t("installHow", lang)}
          </button>
        )}
        <button type="button" onClick={onDismiss} aria-label={t("installLater", lang)} title={t("installLater", lang)} className="flex h-11 w-11 shrink-0 items-center justify-center text-dim">
          <X aria-hidden="true" size={18} strokeWidth={2.6} />
        </button>
      </div>
      {steps && offer === "apple" && (
        <p className="flex flex-wrap gap-1.5 text-fine font-extrabold">
          <span className="rounded-tile bg-tint-sand px-2 py-1">{t("installStepShare", lang)}</span>
          <span className="rounded-tile bg-tint-sand px-2 py-1">{t("installStepAdd", lang)}</span>
        </p>
      )}
      {steps && offer === "menu" && <p className="text-note font-bold text-dim">{t("installMenu", lang)}</p>}
    </section>
  );
}
