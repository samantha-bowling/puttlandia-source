// The caddie's verdict on a built hole: playable (par, name, share) or not yet (why, and a way back). Used by course
// mode (CourseBuilder.jsx, owner 2026-11-17) and, from 2026-11-26, by a quick hole with a hero (src/routes/builder.jsx):
// the robot plays it (src/lib/caddie-check.js) before it is shared, and sets its par.
import { Loader2, Minus, Plus } from "lucide-react";
import { Modal, Sheet } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const PROBLEM_KEY = {
  "no-tee": "buildProblemNoTee",
  "no-cup": "buildProblemNoCup",
  "pipe-pair": "buildProblemPipe",
  step: "buildProblemStep",
  "cut-off": "buildProblemCutOff",
  caddie: "buildProblemCaddie",
  slow: "buildProblemSlow",
};

export function Robot({ size = 28, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="5" y="8" width="14" height="11" rx="3" />
      <path d="M12 4v4M9 13h.01M15 13h.01" />
    </svg>
  );
}

// Par: the caddie sets it when it checks the hole, and the builder may raise it from there. Shown on the screen too,
// not only in the verdict, so a builder knows where par comes from (owner's question, 2026-11-17).
export function ParRow({ passed, par, caddiePar, setPar, lang, tinted }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-card px-4 py-3", tinted ? "bg-tint-sand" : "bg-white")}>
      <div className="min-w-0 flex-1">
        <p className="text-read font-extrabold">{t(passed ? "buildYourPar" : "buildPar", lang)}</p>
        <p className="text-note font-bold text-dim">{t(passed ? "buildYourParSub" : "buildParPending", lang)}</p>
      </div>
      {passed ? (
        <>
          <button type="button" aria-label={t("buildParLess", lang)} disabled={par <= caddiePar} onClick={() => setPar(par - 1)} className="btn btn-icon">
            <Minus aria-hidden="true" size={20} strokeWidth={3} />
          </button>
          <span aria-live="polite" className="w-8 text-center font-display text-title font-bold">
            {par}
          </span>
          <button type="button" aria-label={t("buildParMore", lang)} disabled={par >= 7} onClick={() => setPar(par + 1)} className="btn btn-icon">
            <Plus aria-hidden="true" size={20} strokeWidth={3} />
          </button>
        </>
      ) : (
        <span aria-hidden="true" className="w-8 text-center font-display text-title font-bold text-dim">
          ?
        </span>
      )}
    </div>
  );
}

// `result`: { status: "pass", result } or { status: "fail", problem }, or null for nothing to say.
export function VerdictSheet({ wide, open, setOpen, result, parRow, nameField, onShare, publishing, onFix, lang }) {
  const body =
    result?.status === "pass" ? (
      <div className="flex flex-col gap-4">
        <p className="text-read font-extrabold leading-snug">
          {tf("buildVerdictPassSub", lang, { average: result.result.average.toFixed(1), rounds: result.result.scores.length })}
          {result.result.wet > 0 ? ` ${tf("buildVerdictWet", lang, { wet: Math.round(result.result.wet * result.result.scores.length) })}` : ""}
        </p>
        {parRow}
        {nameField}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary mb-1">
            {t("buildKeepBuilding", lang)}
          </button>
          <button type="button" onClick={onShare} disabled={publishing} aria-busy={publishing} className="btn btn-primary mb-1.5 gap-2" data-autofocus>
            {publishing && <Loader2 aria-hidden="true" size={20} className="animate-spin" />}
            <span aria-live="polite">{t(publishing ? "buildPublishing" : "buildPublish", lang)}</span>
          </button>
        </div>
      </div>
    ) : result?.status === "fail" ? (
      <div className="flex flex-col gap-4">
        <p className="text-read font-extrabold leading-snug">{result.words || t(PROBLEM_KEY[result.problem] || "buildProblemCaddie", lang)}</p>
        <div className="grid grid-cols-2 gap-3">
          {onFix ? (
            <button type="button" onClick={onFix} className="btn btn-secondary mb-1">
              {t("buildFixIt", lang)}
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => setOpen(false)} className="btn btn-primary mb-1.5" data-autofocus>
            {t("buildBackToIt", lang)}
          </button>
        </div>
        <p className="text-center text-note font-bold text-dim">{t("buildShareGate", lang)}</p>
      </div>
    ) : null;
  const title = result?.status === "pass" ? tf("buildVerdictPass", lang, { par: result.result.par }) : t("buildVerdictFail", lang);
  if (wide) {
    return (
      <Modal open={open && Boolean(body)} onOpenChange={setOpen} icon={Robot} tint={result?.status === "pass" ? "bg-tint-mint" : "bg-tint-blush"} eyebrow={t("buildVerdictEyebrow", lang)} title={title}>
        {body}
      </Modal>
    );
  }
  return (
    <Sheet open={open && Boolean(body)} onOpenChange={setOpen} title={title} lang={lang}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3.5">
          <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-tile", result?.status === "pass" ? "bg-tint-mint" : "bg-tint-blush")}>
            <Robot aria-hidden="true" size={28} />
          </span>
          <p className="eyebrow">{t("buildVerdictEyebrow", lang)}</p>
        </div>
        {body}
      </div>
    </Sheet>
  );
}
