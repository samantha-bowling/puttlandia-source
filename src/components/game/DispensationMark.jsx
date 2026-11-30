import { useState } from "react";
import { t, tf } from "@/lib/i18n";

// A challenge's target set with dispensations (Ministry Permits, docs/design/m3a-ground.md 2.5): a small pen-blue ticket
// and the count in plain words, shown to everyone, layer on or off, because it is about the score's honesty. A tap says
// what a dispensation is. `n` 0 (or missing) shows nothing.
export function dispensationWords(n, lang) {
  return n === 1 ? t("dispSetOne", lang) : tf("dispSetMany", lang, { n });
}

export default function DispensationMark({ n, lang, tone = "ink", className = "" }) {
  const [open, setOpen] = useState(false);
  if (!(n >= 1 && n <= 9)) return null;
  return (
    <span className={`inline-flex flex-col items-center gap-0.5 ${className}`} data-testid="dispensation-mark">
      <button
        type="button"
        onClick={() => setOpen((now) => !now)}
        aria-expanded={open}
        className={`inline-flex min-h-11 items-center gap-1.5 text-note font-extrabold ${tone === "paper" ? "text-paper/85" : "text-pen"}`}
      >
        <svg aria-hidden="true" width="18" height="12" viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M2 2h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z" />
          <path d="M8 2v12" strokeDasharray="1.5 2" />
        </svg>
        {dispensationWords(n, lang)}
      </button>
      {open && <span className={`text-note font-bold ${tone === "paper" ? "text-paper/75" : "text-dim"}`}>{t("dispSetWhat", lang)}</span>}
    </span>
  );
}
