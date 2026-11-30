import { useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/game/ui";
import { HOME_ROLES, cleanHomeApproval, homeAssets, homeChecks } from "@/lib/desk-home-garden";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DeskSection, Pill } from "./parts";

// The owner's desk, Shop: the Home & Garden catalogue check (owner, 2026-11-23; src/lib/desk-home-garden.js). The
// companions' in-tray, for garden pieces, plants and Odd Seeds: each candidate from Polyfork's catalogue facts, the rules
// as ticks, and a stamp to approve as a furnishing, a plant or an Odd Seed (with its festival's season), or decline. An
// approval writes one CATALOGUES line: a piece joins the counter only by a reviewed branch.

const SEASONS = ["frost", "blossom", "summer", "harvest"];

function Tick({ ok, children }) {
  return (
    <span className="flex items-center gap-1.5 text-note font-bold">
      {ok ? <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-turf-dark" /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-pop-deep" />}
      {children}
    </span>
  );
}

function Specimen({ row, disabled, onDecide, lang }) {
  const [role, setRole] = useState(HOME_ROLES.includes(row.data.role) ? row.data.role : "furnishing");
  const [season, setSeason] = useState(SEASONS.includes(row.data.season) ? row.data.season : "");
  const checks = homeChecks(row.data);
  const approval = cleanHomeApproval({ role, season });
  return (
    <article data-testid="home-candidate" className="surface flex flex-col gap-3 bg-[#EAF2DF] p-4">
      <div className="flex gap-3">
        <img src={`https://polyfork.dev/files/${row.key}/renders/hero.png`} alt="" loading="lazy" className="h-24 w-24 shrink-0 rounded-2xl bg-white object-cover" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="truncate font-news text-lg font-bold leading-tight">{row.data.title || row.key}</h3>
          <p className="font-mono text-fine font-bold">{tf("deskHomeFacts", lang, { size: row.data.size ?? "?", kit: row.data.kit || "-" })}</p>
          <a href={`https://polyfork.dev/asset/${row.key}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1 self-start text-sm font-extrabold underline">
            {t("surveyorView", lang)}
            <ExternalLink aria-hidden="true" size={14} strokeWidth={2.6} />
          </a>
        </div>
      </div>
      <div className="flex flex-col gap-1 rounded-tile bg-white/70 px-3 py-2">
        <Tick ok={checks.size}>{t(checks.size ? "deskHomeSizeOk" : "deskHomeSizeBad", lang)}</Tick>
        <Tick ok={checks.allowed}>{t(checks.allowed ? "deskHomeAllowed" : "deskHomeRuledOut", lang)}</Tick>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("deskHomeRole", lang)}>
        {HOME_ROLES.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={role === id} onClick={() => setRole(id)} className={cn("h-11 rounded-tile px-3 font-mono text-note font-extrabold uppercase", role === id ? "bg-ink text-paper" : "bg-white text-ink")}>
            {t(`deskHomeRole_${id}`, lang)}
          </button>
        ))}
      </div>
      {role === "odd" && (
        <label className="flex flex-col gap-1 text-note font-extrabold">
          {t("deskHomeSeason", lang)}
          <select className="field h-11" value={season} onChange={(event) => setSeason(event.target.value)}>
            <option value="">{t("deskHomeSeasonPick", lang)}</option>
            {SEASONS.map((id) => (
              <option key={id} value={id}>
                {t(`homeOddFrom_${id}`, lang)}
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

export default function HomeGarden({ desk }) {
  const { lang, busy } = desk;
  const rows = desk.homeGarden || [];
  const pending = rows.filter((row) => row.status === "pending");
  const decided = rows.filter((row) => row.status === "approved" || row.status === "declined");
  const scanning = desk.scanning === "homegarden";
  const known = homeAssets();
  const action = (
    <button type="button" disabled={scanning || !desk.data.marksLive} onClick={desk.scanHomeGarden} className="btn btn-secondary mb-1 h-11 gap-2 px-4 text-read">
      <RefreshCw aria-hidden="true" size={18} strokeWidth={2.6} className={scanning ? "animate-spin" : ""} />
      {t("deskCompScan", lang)}
    </button>
  );
  return (
    <DeskSection id="homegarden" title={t("deskHomeTitle", lang)} sub={t("deskHomeSub", lang)} action={action}>
      {desk.homeScan && <p className="text-note font-bold text-dim">{tf("deskScanLast", lang, { day: desk.homeScan })}</p>}
      {desk.homeNote && (
        <p role="status" className="rounded-control bg-tint-sand px-4 py-3 text-sm font-bold">
          {desk.homeNote}
        </p>
      )}
      <p className="text-note font-bold text-dim lg:hidden">{tf("deskCompPhone", lang, { n: pending.length })}</p>
      <div className="hidden lg:block">
        {pending.length === 0 ? <EmptyState>{t("deskCompNone", lang)}</EmptyState> : <div className="grid gap-3 lg:grid-cols-2">{pending.map((row) => <Specimen key={row.key} row={row} disabled={busy === row.key} onDecide={desk.decideHome} lang={lang} />)}</div>}
      </div>
      {decided.length > 0 && (
        <ul className="flex flex-col gap-2">
          {decided.map((row) => {
            const approval = cleanHomeApproval(row.data);
            const inGame = known.has(row.key);
            return (
              <li key={row.key} className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 basis-40 truncate text-read font-extrabold">{row.data.title || row.key}</span>
                {approval && <Pill tint="bg-tint-lilac">{t(`deskHomeRole_${approval.role}`, lang)}</Pill>}
                <Pill tint={row.status === "declined" ? "bg-tint-blush" : "bg-tint-mint"}>{t(row.status === "declined" ? "deskCitizenDeclined" : inGame ? "deskCompInGame" : "deskHomeToAdd", lang)}</Pill>
                {!inGame && (
                  <button type="button" disabled={busy === row.key} onClick={() => desk.decideHome(row, "pending", {})} className="btn btn-secondary mb-1 h-11 px-3 text-read">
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
