import { useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw, TriangleAlert, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/game/ui";
import { citizenById } from "@/game/citizens";
import { lineProblems } from "@/dialogue/voice";
import { checkCitizenBody } from "@/lib/asset-check";
import { CITIZEN_FIGURES } from "@/lib/desk";
import { cn } from "@/lib/utils";
import { t, tf } from "@/lib/i18n";
import { DeskSection, Pill, VoiceField } from "./parts";
import { hearVoice } from "./Voices";

const TITLE_MAX = 24;

// A citizen's voice, as a resident wearing their body would sound: their figure's range, a cheerful delivery, a line
// with a question in it. Each resident is dealt their own note and temperament in the game.
function hearCitizen(id, figure, lang) {
  const row = { key: `citizen:${id}`, parts: { temperament: "sunny", figure, register: "townsfolk" } };
  if (!hearVoice(row, null, t("deskVoiceSampleQuestion", lang))) toast(t("deskVoiceOff", lang));
}
const VERDICT = { likely_fit: ["surveyorFit", "bg-tint-mint"], needs_a_look: ["surveyorLook", "bg-tint-butter"], likely_misfit: ["surveyorMisfit", "bg-tint-blush"] };

function Result({ label, ok, children }) {
  return (
    <span className="flex items-center gap-1.5 text-note font-bold">
      {ok ? <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-turf-dark" /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-pop" />}
      <span className="font-extrabold">{label}:</span> {children}
    </span>
  );
}

function CandidateCard({ row, draft, onDraft, disabled, onDecide, lang }) {
  // Kept by the desk (useDesk), so that looking at another area does not lose what was typed or checked.
  const title = draft?.title ?? (row.data.title || "");
  const checks = draft?.checks ?? null;
  // The range their voice is dealt from (src/people/figures.js, bodyFigure): chosen here, sent with them.
  const figure = draft?.figure ?? (CITIZEN_FIGURES.includes(row.data.figure) ? row.data.figure : "");
  const setFigure = (value) => onDraft(row.key, { figure: value });
  const setTitle = (value) => onDraft(row.key, { title: value });
  const setChecks = (value) => onDraft(row.key, { checks: value });
  const [running, setRunning] = useState(false);
  const [verdictKey, verdictTint] = VERDICT[row.data.verdict] || VERDICT.needs_a_look;
  const run = async () => {
    setRunning(true);
    setChecks(await checkCitizenBody(row).catch(() => ({ adult: "look", height: null, size: false, clips: false, params: {}, ok: false })));
    setRunning(false);
  };
  const titleOk = title.trim().length > 0 && lineProblems(title, { max: TITLE_MAX }).length === 0;
  return (
    <article data-testid="citizen-candidate" className="surface flex flex-col gap-3 p-4">
      <div className="flex gap-3">
        <img src={`https://polyfork.dev/files/${row.key}/renders/hero.png`} alt="" loading="lazy" className="h-24 w-24 shrink-0 rounded-2xl bg-tint-sand object-cover" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="truncate font-display text-lg font-bold leading-tight">{row.data.title || row.key}</h3>
          <Pill tint={`self-start ${verdictTint}`}>{t(verdictKey, lang)}</Pill>
          {row.data.reasons && <p className="text-note font-bold text-dim">{row.data.reasons}</p>}
          <a href={`https://polyfork.dev/asset/${row.key}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1 self-start text-sm font-extrabold underline">
            {t("surveyorView", lang)}
            <ExternalLink aria-hidden="true" size={14} strokeWidth={2.6} />
          </a>
        </div>
      </div>
      <VoiceField label={t("deskCitizenTitle", lang)} value={title} max={TITLE_MAX} onChange={setTitle} lang={lang} />
      <button type="button" disabled={running} onClick={run} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
        {t(running ? "deskCitizenChecking" : "deskCitizenCheck", lang)}
      </button>
      {checks && (
        <div role="status" className="flex flex-col gap-1 rounded-tile bg-tint-sand px-3 py-2">
          <Result label={t("deskCitizenAdult", lang)} ok={checks.adult !== "child" && checks.adult !== "look"}>
            {t(`deskAdult_${checks.adult}`, lang)}
          </Result>
          <Result label={t("deskCitizenSize", lang)} ok={checks.size}>
            {checks.size ? tf("deskCitizenSizeOk", lang, { h: checks.height }) : t("deskCitizenSizeBad", lang)}
          </Result>
          <Result label={t("deskCitizenClips", lang)} ok={checks.clips}>
            {t(checks.clips ? "deskCitizenClipsOk" : "deskCitizenClipsBad", lang)}
          </Result>
        </div>
      )}
      <div role="radiogroup" aria-label={t("deskCitizenFigure", lang)} className="flex flex-col gap-1.5">
        <span className="text-note font-extrabold">{t("deskCitizenFigure", lang)}</span>
        <div className="flex flex-wrap items-center gap-2">
          {CITIZEN_FIGURES.map((id) => (
            <button key={id} type="button" role="radio" aria-checked={figure === id} onClick={() => setFigure(id)} className={cn("min-h-11 rounded-full border-2 px-4 text-note font-extrabold", figure === id ? "border-ink bg-ink text-paper" : "border-lip bg-paper text-ink")}>
              {t(`deskFigure_${id}`, lang)}
            </button>
          ))}
          <button type="button" disabled={!figure} onClick={() => hearCitizen(row.key, figure, lang)} className="btn btn-secondary mb-1 h-11 gap-1.5 px-3 text-note">
            <Volume2 aria-hidden="true" size={16} strokeWidth={2.6} />
            {t("deskCitizenHear", lang)}
          </button>
        </div>
        <span className="text-xs font-bold text-dim">{t("deskCitizenFigureSub", lang)}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={disabled || !checks?.ok || !titleOk || !figure} onClick={() => onDecide(row, "approved", { title: title.trim(), params: checks?.params || {}, figure })} className="btn mb-1 h-12 rounded-control bg-gold text-speech font-bold shadow-lip-gold-sm">
          {t("deskApprove", lang)}
        </button>
        <button type="button" disabled={disabled} onClick={() => onDecide(row, "declined", {})} className="btn mb-1 h-12 rounded-control bg-white text-speech font-semibold shadow-lip">
          {t("deskDecline", lang)}
        </button>
      </div>
    </article>
  );
}

// New citizens from Polyfork: the periodic check, each candidate's checks, approve or decline. Companions join here
// with Ministry Permits (with a tier).
export default function Catalogues({ citizens, scannedOn, marksLive, busy, onDecide, scan, scanning, note, drafts, onDraft, lang }) {
  const pending = citizens.filter((row) => row.status === "pending");
  const decided = citizens.filter((row) => row.status !== "pending");
  // Approved and waiting for the monthly message: at the top, where an approval is easy to find again. The rest of
  // the decided (declined, and those already in the game) at the bottom.
  const sending = decided.filter((row) => row.status === "approved" && !citizenById(row.key));
  const later = decided.filter((row) => !sending.includes(row));
  const action = (
    <button type="button" disabled={scanning || !marksLive} onClick={scan} className="btn btn-secondary mb-1 h-11 gap-2 px-4 text-read">
      <RefreshCw aria-hidden="true" size={18} strokeWidth={2.6} className={scanning ? "animate-spin" : ""} />
      {t("deskScanCitizens", lang)}
    </button>
  );
  return (
    <DeskSection id="catalogues" title={t("deskCatalogues", lang)} sub={t("deskCataloguesSub", lang)} action={action}>
      {scannedOn && <p className="text-note font-bold text-dim">{tf("deskScanLast", lang, { day: scannedOn })}</p>}
      {note && (
        <p role="status" className="rounded-control bg-tint-sand px-4 py-3 text-sm font-bold">
          {note}
        </p>
      )}
      {sending.length > 0 && (
        <div data-testid="citizens-sending" className="flex flex-col gap-2">
          <h3 className="font-display text-name font-bold">{t("deskCitizenSendingTitle", lang)}</h3>
          <p className="text-note font-bold text-dim">{t("deskCitizenSendingSub", lang)}</p>
          <DecidedList rows={sending} busy={busy} onDecide={onDecide} lang={lang} />
        </div>
      )}
      {pending.length === 0 ? <EmptyState>{t("deskCitizenNone", lang)}</EmptyState> : <div className="grid gap-3 lg:grid-cols-2">{pending.map((row) => <CandidateCard draft={drafts[row.key]} onDraft={onDraft} key={row.key} row={row} disabled={busy === row.key} onDecide={onDecide} lang={lang} />)}</div>}
      {later.length > 0 && <DecidedList rows={later} busy={busy} onDecide={onDecide} lang={lang} />}
    </DeskSection>
  );
}

// Citizens already decided: approved (waiting to send, or in the game) or declined, each with Take it back until it lands.
function DecidedList({ rows, busy, onDecide, lang }) {
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li key={row.key} className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1 basis-40 truncate text-read font-extrabold">{row.data.title || row.key}</span>
          <Pill tint={row.status === "declined" ? "bg-tint-blush" : "bg-tint-mint"}>{t(row.status === "declined" ? "deskCitizenDeclined" : citizenById(row.key) ? "deskCitizenInPool" : "deskCitizenToAdd", lang)}</Pill>
          {!citizenById(row.key) && (
            <button type="button" disabled={busy === row.key} onClick={() => onDecide(row, "pending", {})} className="btn btn-secondary mb-1 h-11 px-3 text-read">
              {t("deskTakeBack", lang)}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
