import { useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/game/ui";
import { DISTRICTS } from "@/game/district-layout";
import { APPROVAL_TIERS, kindByAsset } from "@/lib/companion-kinds";
import { cleanApproval, companionChecks } from "@/lib/desk-companions";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DeskSection, Pill } from "./parts";

// The owner's desk, People: Companions (milestone 6, step 6.12; docs/design/m6-companions-conversations-desk.md 4.5).
// Specimen cards in an in-tray: each candidate from Polyfork's catalogue facts, the contract's checks as ticks, and a
// stamp to approve with a tier, or decline. An approval writes one CATALOGUES line and offers a companion brief
// (Ask for help): the monthly message alone never adds a companion.

const PROVINCES = Object.keys(DISTRICTS).sort();

function Tick({ ok, children }) {
  return (
    <span className="flex items-center gap-1.5 text-note font-bold">
      {ok ? <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-turf-dark" /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-pop-deep" />}
      {children}
    </span>
  );
}

function Specimen({ row, disabled, onDecide, lang }) {
  const [tier, setTier] = useState(row.data.cls === "fantasy" ? "royal" : "eccentric");
  const [province, setProvince] = useState("");
  const checks = companionChecks(row.data);
  const approval = cleanApproval({ tier, province });
  return (
    <article data-testid="companion-candidate" className="surface flex flex-col gap-3 bg-[#F3E7CF] p-4">
      <div className="flex gap-3">
        <img src={`https://polyfork.dev/files/${row.key}/renders/hero.png`} alt="" loading="lazy" className="h-24 w-24 shrink-0 rounded-2xl bg-white object-cover" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="truncate font-news text-lg font-bold leading-tight">{row.data.title || row.key}</h3>
          <p className="font-mono text-fine font-bold">{tf("deskCompFacts", lang, { cls: t(`deskCompClass_${row.data.cls === "fantasy" ? "fantasy" : "home"}`, lang), size: row.data.size ?? "?" })}</p>
          <a href={`https://polyfork.dev/asset/${row.key}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1 self-start text-sm font-extrabold underline">
            {t("surveyorView", lang)}
            <ExternalLink aria-hidden="true" size={14} strokeWidth={2.6} />
          </a>
        </div>
      </div>
      <div className="flex flex-col gap-1 rounded-tile bg-white/70 px-3 py-2">
        <Tick ok={checks.rigged}>{t("deskCompRigged", lang)}</Tick>
        <Tick ok={checks.size}>{t(checks.size ? "deskCompSizeOk" : "deskCompSizeBad", lang)}</Tick>
        <Tick ok={checks.allowed}>{t(checks.allowed ? "deskCompAllowed" : "deskCompRuledOut", lang)}</Tick>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("deskCompTier", lang)}>
        {APPROVAL_TIERS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={tier === id} onClick={() => setTier(id)} className={cn("h-11 rounded-tile px-3 font-mono text-note font-extrabold uppercase", tier === id ? "bg-ink text-paper" : "bg-white text-ink")}>
            {t(`deskCompTier_${id}`, lang)}
          </button>
        ))}
      </div>
      {tier === "provincial" && (
        <label className="flex flex-col gap-1 text-note font-extrabold">
          {t("deskCompProvince", lang)}
          <select className="field h-11" value={province} onChange={(event) => setProvince(event.target.value)}>
            <option value="">{t("deskCompProvincePick", lang)}</option>
            {PROVINCES.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={disabled || !checks.ok || !approval} onClick={() => onDecide(row, "approved", approval)} className="btn mb-1 h-12 rounded-control bg-gold text-speech font-bold shadow-lip-gold-sm">
          {t("deskApprove", lang)}
        </button>
        <button type="button" disabled={disabled} onClick={() => onDecide(row, "declined", {})} className="btn mb-1 h-12 rounded-control bg-white text-speech font-semibold shadow-lip">
          {t("deskDecline", lang)}
        </button>
      </div>
    </article>
  );
}

export default function Companions({ desk }) {
  const { lang, companions, busy } = desk;
  const pending = companions.filter((row) => row.status === "pending");
  const decided = companions.filter((row) => row.status === "approved" || row.status === "declined");
  const scanning = desk.scanning === "companions";
  const action = (
    <button type="button" disabled={scanning || !desk.data.marksLive} onClick={desk.scanCompanions} className="btn btn-secondary mb-1 h-11 gap-2 px-4 text-read">
      <RefreshCw aria-hidden="true" size={18} strokeWidth={2.6} className={scanning ? "animate-spin" : ""} />
      {t("deskCompScan", lang)}
    </button>
  );
  return (
    <DeskSection id="companions" title={t("deskCompTitle", lang)} sub={t("deskCompSub", lang)} action={action}>
      {desk.companionScan && <p className="text-note font-bold text-dim">{tf("deskScanLast", lang, { day: desk.companionScan })}</p>}
      {desk.companionNote && (
        <p role="status" className="rounded-control bg-tint-sand px-4 py-3 text-sm font-bold">
          {desk.companionNote}
        </p>
      )}
      <p className="text-note font-bold text-dim lg:hidden">{tf("deskCompPhone", lang, { n: pending.length })}</p>
      <div className="hidden lg:block">
        {pending.length === 0 ? <EmptyState>{t("deskCompNone", lang)}</EmptyState> : <div className="grid gap-3 lg:grid-cols-2">{pending.map((row) => <Specimen key={row.key} row={row} disabled={busy === row.key} onDecide={desk.decideCompanion} lang={lang} />)}</div>}
      </div>
      {decided.length > 0 && (
        <ul className="flex flex-col gap-2">
          {decided.map((row) => {
            const approval = cleanApproval(row.data);
            const inGame = Boolean(kindByAsset(row.key));
            return (
              <li key={row.key} className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 basis-40 truncate text-read font-extrabold">{row.data.title || row.key}</span>
                {approval && <Pill tint="bg-tint-lilac">{t(`deskCompTier_${approval.tier}`, lang)}</Pill>}
                <Pill tint={row.status === "declined" ? "bg-tint-blush" : "bg-tint-mint"}>{t(row.status === "declined" ? "deskCitizenDeclined" : inGame ? "deskCompInGame" : "deskCompToWrite", lang)}</Pill>
                {!inGame && (
                  <button type="button" disabled={busy === row.key} onClick={() => desk.decideCompanion(row, "pending", {})} className="btn btn-secondary mb-1 h-11 px-3 text-read">
                    {t("deskTakeBack", lang)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DeskSection>
  );
}
