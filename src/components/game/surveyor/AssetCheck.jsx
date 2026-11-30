import { useState } from "react";
import { CheckCircle2, ShieldCheck, TriangleAlert } from "lucide-react";
import { checkAssets } from "@/lib/asset-check";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// A "check the Polyfork models" button and what it found (src/lib/asset-check.js). `onDone(ok)` is told
// whether every model built.
export default function AssetCheck({ items, onDone, lang }) {
  const [results, setResults] = useState(null);
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setDone(0);
    setResults(null);
    const found = await checkAssets(items, () => setDone((n) => n + 1));
    setResults(found);
    setRunning(false);
    onDone?.(found.every((item) => item.verdict === "ok"));
  };

  const bad = results ? results.filter((item) => item.verdict !== "ok") : [];
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={running} onClick={run} className="btn btn-secondary mb-1 h-11 gap-2 self-start px-4 text-read">
        <ShieldCheck aria-hidden="true" size={18} strokeWidth={2.6} className={running ? "animate-pulse" : ""} />
        {running ? tf("surveyorChecking", lang, { n: done, total: items.length }) : t(results ? "surveyorCheckAgain" : "surveyorCheck", lang)}
      </button>
      {results && (
        <div role="status" className={cn("flex flex-col gap-1.5 rounded-control px-4 py-3 text-sm font-bold", bad.length ? "bg-tint-blush" : "bg-tint-mint")}>
          <p className="flex items-center gap-2">
            {bad.length ? <TriangleAlert aria-hidden="true" size={18} strokeWidth={2.6} /> : <CheckCircle2 aria-hidden="true" size={18} strokeWidth={2.6} />}
            {bad.length ? tf("surveyorCheckSome", lang, { bad: bad.length, n: results.length }) : tf("surveyorCheckAll", lang, { n: results.length })}
          </p>
          {bad.length > 0 && (
            <ul className="flex flex-col gap-0.5 pl-6 text-note">
              {bad.map((item) => (
                <li key={item.asset} className="break-all">
                  {item.asset}: {t(item.verdict === "missing" ? "surveyorCheckMissing" : "surveyorCheckBroken", lang)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}