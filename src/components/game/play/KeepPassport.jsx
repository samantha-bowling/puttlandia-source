import { useState } from "react";
import { t } from "@/lib/i18n";

// The result sheet's one invitation to sign in: why (the passport follows you to other devices), a way in,
// and a way to wave it off. It is shown once a day at most (src/lib/nudge.js) and never blocks the way on.
export default function KeepPassport({ onSignIn, lang }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div data-testid="keep-passport" className="flex flex-col gap-2.5 rounded-control bg-tint-sand px-4 py-3">
      <p className="text-note font-bold text-dim">{t("resultKeepPassport", lang)}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onSignIn} className="btn mb-1 h-11 rounded-tile bg-white px-3 text-read font-semibold shadow-lip">
          {t("passportSignIn", lang)}
        </button>
        <button type="button" onClick={() => setHidden(true)} className="btn btn-quiet h-11 px-3 text-read">
          {t("resultKeepPassportLater", lang)}
        </button>
      </div>
    </div>
  );
}