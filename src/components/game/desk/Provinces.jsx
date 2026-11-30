import { useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Footprints, RefreshCw, TriangleAlert, Volume2 } from "lucide-react";
import { toast } from "sonner";
import AssetCheck from "@/components/game/surveyor/AssetCheck";
import DistrictReview from "@/components/game/surveyor/DistrictReview";
import { EmptyState } from "@/components/game/ui";
import { citizenById } from "@/game/citizens";
import { previewDistrict } from "@/game/district-layout";
import { lineProblems } from "@/dialogue/voice";
import { monthKey } from "@/lib/clock";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { builtInArrivals } from "@/lib/world";
import { districtAssets } from "@/lib/asset-check";
import { entryBlockers, entryChecks, minimalOverrides } from "@/lib/desk";
import { t, tf } from "@/lib/i18n";
import { EXTRA_PALETTES, THEME_IDS, dealKit, hasArrived, kitBallName, kitBallPattern, kitChampionshipName, nextFreeMonth, nextMonth } from "@/lib/province-kit";
import { takenMonths } from "@/lib/surveyor";
import { cn } from "@/lib/utils";
import { TEMPERAMENTS, districtTemperaments } from "@/people/web";
import { bodyFigure } from "@/people/figures";
import { localKey } from "@/people/registry";
import { DeskSection, Pill, VoiceField, monthLabel } from "./parts";
import { COLOR } from "@/design/tokens";
import { chapterOf, frontierChapters, queuedCandidates } from "@/lib/desk-chapter";
import ChapterGalley, { GalleyTray } from "./Chapter";
import { hearVoice } from "./Voices";

const VERDICT = {
  likely_fit: ["surveyorFit", "bg-tint-mint"],
  needs_a_look: ["surveyorLook", "bg-tint-butter"],
  likely_misfit: ["surveyorMisfit", "bg-tint-blush"],
};
const STATUS = { pending: "surveyorPending", approved: "surveyorApproved", rejected: "surveyorRejected", held: "surveyorHeld" };
const NAME_MAX = 40;

const PATTERN_PAINT = {
  stripe: (a, b) => `repeating-linear-gradient(90deg, ${a} 0 6px, ${b} 6px 12px)`,
  dots: (a, b) => `radial-gradient(circle at 30% 30%, ${b} 0 4px, transparent 5px) 0 0 / 12px 12px, ${a}`,
  checkered: (a, b) => `repeating-conic-gradient(${a} 0 25%, ${b} 0 50%) 0 0 / 14px 14px`,
  swirl: (a, b) => `repeating-linear-gradient(135deg, ${a} 0 7px, ${b} 7px 12px)`,
  sails: (a, b) => `conic-gradient(${a} 0 25%, ${b} 0 50%, ${a} 0 75%, ${b} 0)`,
  chevron: (a, b) => `repeating-linear-gradient(45deg, ${a} 0 6px, ${b} 6px 9px)`,
  moon: (a, b) => `radial-gradient(circle at 35% 40%, ${b} 0 5px, transparent 6px), radial-gradient(circle at 68% 65%, ${b} 0 7px, transparent 8px), ${a}`,
  metallic: (a, b) => `linear-gradient(160deg, #FFFFFF, ${a} 50%, ${b})`,
};

// The province kit, dealt: its theme (suggested from the terrain's title), its championship and its ball,
// and Deal again. Nothing is typed but the province's name. The RPG layer's pack gets a slot of its own.
export function KitDeal({ candidate, kit, onChange, arrives, index, lang }) {
  const deal = dealKit(candidate.assetId, kit.theme, kit.round);
  const palette = EXTRA_PALETTES[index % EXTRA_PALETTES.length];
  const paint = (PATTERN_PAINT[kitBallPattern(deal)] || PATTERN_PAINT.stripe)(palette.accentColor, palette.wallColor);
  return (
    <>
      <div data-testid="kit-deal" className="flex flex-col gap-2.5 rounded-control bg-tint-butter p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-dim">{t("kitDealt", lang)}</span>
          <button type="button" onClick={() => onChange({ ...kit, round: kit.round + 1 })} className="btn h-11 rounded-tile bg-white px-3 text-sm font-extrabold shadow-lip">
            {t("kitDealAgain", lang)}
          </button>
        </div>
        <label className="flex flex-col gap-1 text-note font-extrabold">
          {t("kitTheme", lang)}
          <select className="field" value={kit.theme} onChange={(event) => onChange({ theme: event.target.value, round: 0 })}>
            {THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {t(`kitTheme_${id}`, lang)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex h-8 w-11 shrink-0 items-center justify-center bg-ink" style={{ border: `3px solid ${COLOR.gold}`, boxSizing: "border-box", borderRadius: "5px 5px 0 0", clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)" }} />
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-extrabold text-dim">{t("kitChampionship", lang)}</span>
            <span className="font-display text-label font-bold leading-tight">{kitChampionshipName(deal)}</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="h-11 w-11 shrink-0 rounded-full" style={{ background: paint, boxShadow: "inset -4px -5px 0 rgb(var(--pl-ink) / 0.15), 0 0 0 1px rgb(var(--pl-ink) / 0.12)" }} />
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-extrabold text-dim">{t("kitBall", lang)}</span>
            <span className="font-display text-label font-bold leading-tight">{kitBallName(deal)}</span>
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-1 rounded-control bg-tint-sky p-3.5">
        <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-dim">{t("kitPack", lang)}</span>
        <span className="text-note font-bold text-dim">{t("kitPackPending", lang)}</span>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-control border-2 border-dashed border-lip px-3.5 py-2.5">
        <span className="flex flex-col">
          <span className="text-xs font-extrabold text-dim">{t("kitArrives", lang)}</span>
          <span className="font-display text-label font-bold">{monthLabel(arrives, true)}</span>
        </span>
        <span className="text-right text-xs font-extrabold text-dim">{t("kitArrivesWhy", lang)}</span>
      </div>
    </>
  );
}

// The release calendar (the province calendar, owner 2026-11-20): every month from this one for a year and a half,
// in order, with who arrives (a built-in province, an approved line, or an approval whose line is still to add), and
// the months nobody does, so the owner can see where new provinces are wanted. Anything queued further ahead follows.
// The first open month gets the warning: it is the one to approve for next.
const CALENDAR_MONTHS = 18;
export function ReleaseQueue({ candidates, lang, now = new Date() }) {
  const byMonth = new Map();
  const add = (month, row) => byMonth.set(month, [...(byMonth.get(month) || []), row]);
  for (const entry of builtInArrivals()) add(entry.month, { name: entry.name, state: hasArrived(entry.month, now) ? "arrived" : "builtIn" });
  APPROVED_TERRAIN.forEach((entry) => {
    if (!entry.releases) return;
    add(entry.releases, { name: entry.name || entry.title, state: hasArrived(entry.releases, now) ? "arrived" : "ready" });
  });
  for (const candidate of candidates || []) {
    if (candidate.status === "approved" && !candidate.inGame && candidate.releases) add(candidate.releases, { name: candidate.name || candidate.title, state: "toAdd" });
  }
  const months = [];
  let month = monthKey(now);
  for (let i = 0; i < CALENDAR_MONTHS; i++, month = nextMonth(month)) months.push(month);
  const beyond = [...byMonth.keys()].filter((m) => m >= month).sort();
  // This month is shown only for who is here now: an empty one is too late to fill.
  const rows = [...months, ...beyond].map((m) => ({ month: m, entries: byMonth.get(m) || [] })).filter((row, i) => i > 0 || row.entries.length);
  const firstOpen = rows.find((row) => row.month > months[0] && row.entries.length === 0);
  const TAG = { toAdd: ["queueToAdd", "bg-tint-butter"], ready: ["queueReady", "bg-tint-mint"], builtIn: ["queueBuiltIn", "bg-tint-sand"], arrived: ["queueArrived", "bg-tint-sand"] };
  return (
    <section data-testid="release-queue" className="flex flex-col gap-2.5">
      <h3 className="mt-2 font-display text-head font-bold">{t("queueTitle", lang)}</h3>
      {firstOpen && <p className="rounded-control bg-tint-butter px-3.5 py-3 text-sm font-extrabold">{tf("queueGap", lang, { month: monthLabel(firstOpen.month) })}</p>}
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.month} data-month={row.month} className={cn("flex items-center gap-3 px-3.5 py-3", row.entries.length ? "surface" : "rounded-control border-2 border-dashed border-ink/15")}>
            <span className={cn("flex w-[56px] shrink-0 flex-col items-center rounded-tile py-1.5", row.entries.length ? "bg-ink text-paper" : "bg-tint-sand text-dim")}>
              <span className={cn("text-fine font-extrabold uppercase tracking-[0.08em]", row.entries.length ? "text-gold" : "")}>{monthLabel(row.month).split(" ")[0].slice(0, 3)}</span>
              <span className="font-display text-base font-bold">{row.month.slice(0, 4)}</span>
            </span>
            {row.entries.length === 0 ? (
              <span className="min-w-0 flex-1 text-sm font-bold text-dim">{t("queueOpenMonth", lang)}</span>
            ) : (
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                {row.entries.map((entry) => {
                  const [key, tint] = TAG[entry.state];
                  return (
                    <span key={`${row.month}-${entry.name}`} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-display text-label font-bold">{entry.name}</span>
                      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold", tint)}>{t(key, lang)}</span>
                    </span>
                  );
                })}
                {row.entries.length > 1 && <span className="text-xs font-extrabold text-dim">{t("queueTwoInMonth", lang)}</span>}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}


// A resident as they would sound with the temperament chosen here: their own figure (or their body's) and their own
// key, as the game deals them (src/lib/voices.js), so what is heard is what players will hear.
function hearResident(district, resident, temperament, lang) {
  const figure = resident.params?.figure === "masculine" || resident.params?.figure === "feminine" ? resident.params.figure : bodyFigure(resident.asset);
  const row = { key: localKey(district.id, resident.id), parts: { temperament, figure, register: "townsfolk" } };
  if (!hearVoice(row, null, t("deskVoiceSamplePlain", lang))) toast(t("deskVoiceOff", lang));
}
function CheckRow({ label, ok, problems = [], lang }) {
  return (
    <li className="flex items-start gap-2 text-note font-bold">
      {ok ? <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.8} className="mt-0.5 shrink-0 text-turf-dark" /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2.8} className="mt-0.5 shrink-0 text-pop" />}
      <span className="min-w-0">
        {label}: {t(ok ? "deskCheckFine" : "deskCheckProblem", lang)}
        {problems.length > 0 && <span className="block break-words text-xs text-dim">{problems.join("; ")}</span>}
      </span>
    </li>
  );
}

// The entry the desk is deciding, as one card: the kit beside the district and its people, approved or not as a whole.
function EntryCard({ candidate, state, onState, data, arrives, marksLive, busy, onDecide, onWalk, onMark, lang }) {
  const [tab, setTab] = useState("province");
  const kit = state.kit || { theme: candidate.theme, round: 0 };
  const name = state.name || "";
  const overrides = state.overrides || {};
  const queuedAhead = useMemo(
    () =>
      data.candidates
        .filter((other) => other.status === "approved" && !other.inGame && other.id !== candidate.id)
        .sort((a, b) => String(a.releases).localeCompare(String(b.releases)))
        .map((other) => ({ assetId: other.assetId, kit: other.kit, title: other.title, name: other.name, deal: dealKit(other.assetId, other.theme, other.round), releases: other.releases })),
    [data.candidates, candidate.id]
  );
  const district = useMemo(
    () => previewDistrict({ assetId: candidate.assetId, kit: candidate.kit, title: candidate.title, name, deal: dealKit(candidate.assetId, kit.theme, kit.round), releases: arrives }, queuedAhead),
    [candidate, name, kit.theme, kit.round, arrives, queuedAhead]
  );
  const items = useMemo(() => [{ asset: candidate.assetId, params: {}, where: "terrain" }, ...(district ? districtAssets(district) : [])], [candidate.assetId, district]);
  const temperaments = useMemo(() => (district ? districtTemperaments(district, overrides) : {}), [district, overrides]);
  if (!district) return null;
  const checks = entryChecks(district, temperaments);
  const nameProblems = lineProblems(name, { max: NAME_MAX });
  const blockers = entryBlockers({ modelsBuilt: state.checked, nameProblems, checks });
  const pinned = minimalOverrides(district, overrides);
  const needsMarks = Object.keys(pinned).length > 0 && !marksLive;
  const [verdictKey, verdictTint] = VERDICT[candidate.verdict] || VERDICT.needs_a_look;
  const setTemperament = (resident, value) => onState({ overrides: { ...overrides, [resident]: value } });
  const shownName = name.trim() || candidate.title.replace(/\s+terrain$/i, "");
  return (
    <article data-testid="province-entry" className="surface flex flex-col gap-4 p-4">
      <div className="flex gap-3">
        <img src={`https://polyfork.dev/files/${candidate.assetId}/renders/hero.png`} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-2xl bg-tint-sand object-cover" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-display text-xl font-bold leading-tight">{candidate.title}</h3>
          <Pill tint={cn("self-start", verdictTint)}>
            {t(verdictKey, lang)}
            {candidate.status === "held" ? ` · ${t("surveyorHeld", lang)}` : ""}
          </Pill>
          {candidate.reasons && <p className="text-note font-bold text-dim">{candidate.reasons}</p>}
          <a href={`https://polyfork.dev/asset/${candidate.assetId}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1 self-start text-sm font-extrabold underline">
            {t("surveyorView", lang)}
            <ExternalLink aria-hidden="true" size={14} strokeWidth={2.6} />
          </a>
        </div>
      </div>

      {/* The entry's tabs (milestone 7): the province as before, and its chapter, approved with it as one whole. */}
      <div role="group" aria-label={t("deskEntryTabs", lang)} className="flex gap-2">
        {["province", "chapter"].map((id) => (
          <button key={id} type="button" aria-pressed={tab === id} data-testid={`entry-tab-${id}`} onClick={() => setTab(id)} className={cn("btn mb-1 h-11 rounded-control px-4 text-read font-semibold shadow-lip", tab === id ? "bg-tint-sky" : "bg-white")}>
            {t(`deskEntryTab_${id}`, lang)}
          </button>
        ))}
      </div>
      {tab === "chapter" && <EntryChapter candidate={{ ...candidate, theme: kit.theme, round: kit.round, name }} data={data} arrives={arrives} provinceName={shownName} marksLive={marksLive} onMark={onMark} lang={lang} />}
      <div className={cn("grid gap-4 lg:grid-cols-2", tab !== "province" && "hidden")}>
        <div className="flex min-w-0 flex-col gap-3">
          <VoiceField label={t("surveyorName", lang)} placeholder={candidate.title.replace(/\s+terrain$/i, "")} value={name} max={NAME_MAX} onChange={(value) => onState({ name: value })} lang={lang} testId="entry-name" />
          <KitDeal candidate={candidate} kit={kit} onChange={(next) => onState({ kit: next, checked: undefined })} arrives={arrives} index={APPROVED_TERRAIN.length + queuedAhead.length} lang={lang} />
          <button type="button" onClick={() => onWalk({ district, name: shownName })} className="btn btn-ink mb-1 h-11 gap-1.5 self-start px-4 text-read">
            <Footprints aria-hidden="true" size={18} strokeWidth={2.6} />
            {t("deskWalk", lang)}
          </button>
          {/* Release-blocking: an entry is approved only once every model in it has been fetched and built. */}
          <AssetCheck key={`${kit.theme}-${kit.round}`} items={items} onDone={(ok) => onState({ checked: ok })} lang={lang} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-lg font-bold">{t("deskCastTitle", lang)}</h4>
            <ul className="flex flex-col gap-2" data-testid="entry-cast">
              {district.residents.map((resident) => (
                <li key={resident.id} className="flex items-center justify-between gap-3 rounded-tile bg-tint-sand px-3 py-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-read font-extrabold">
                      {resident.first} {resident.last}
                    </span>
                    <span className="truncate text-xs font-bold text-dim">
                      {t(`deskRole_${resident.role}`, lang)} · {citizenById(resident.asset)?.title || resident.asset}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                  <button type="button" aria-label={tf("deskCastHear", lang, { name: `${resident.first} ${resident.last}` })} onClick={() => hearResident(district, resident, temperaments[resident.id], lang)} className="btn btn-secondary mb-1 h-11 w-11 p-0">
                    <Volume2 aria-hidden="true" size={18} strokeWidth={2.6} />
                  </button>
                  <label className="shrink-0">
                    <span className="sr-only">{t("deskCastTemperament", lang)}</span>
                    <select className="h-11 rounded-tile bg-white px-2 text-sm font-extrabold" value={temperaments[resident.id]} onChange={(event) => setTemperament(resident.id, event.target.value)}>
                      {TEMPERAMENTS.map((id) => (
                        <option key={id} value={id}>
                          {t(`deskTemper_${id}`, lang)}
                        </option>
                      ))}
                    </select>
                  </label>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <h4 className="font-display text-lg font-bold">{t("deskChecksTitle", lang)}</h4>
            <ul className="flex flex-col gap-1.5">
              <CheckRow label={t("deskCheckPlaces", lang)} ok={checks.places.length === 0} problems={checks.places} lang={lang} />
              <CheckRow label={t("deskCheckRoles", lang)} ok={checks.roles.length === 0} problems={checks.roles} lang={lang} />
              <CheckRow label={t("deskCheckMix", lang)} ok={checks.mix} lang={lang} />
            </ul>
          </div>
        </div>
      </div>

      {blockers.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-note font-bold text-dim">
          {blockers.map((half) => (
            <li key={half}>{t(`deskBlocked_${half}`, lang)}</li>
          ))}
        </ul>
      )}
      {needsMarks && <p className="text-note font-extrabold text-pop-deep">{t("deskMarksOff", lang)}</p>}
      <div className="grid grid-cols-[1fr_auto_auto] gap-2">
        <button type="button" data-testid="approve-entry" disabled={busy || blockers.length > 0 || needsMarks} onClick={() => onDecide(candidate, "approved", pinned)} className="btn mb-1 h-12 rounded-control bg-gold px-3 text-speech font-bold shadow-lip-gold-sm">
          {t("deskApproveWhole", lang)}
        </button>
        <button type="button" disabled={busy || candidate.status === "held"} onClick={() => onDecide(candidate, "held")} className="btn mb-1 h-12 rounded-control bg-white px-3 text-speech font-semibold shadow-lip">
          {t("surveyorHold", lang)}
        </button>
        <button type="button" disabled={busy} onClick={() => onDecide(candidate, "rejected")} className="btn mb-1 h-12 rounded-control bg-white px-3 text-speech font-semibold shadow-lip">
          {t("surveyorReject", lang)}
        </button>
      </div>
    </article>
  );
}

// A candidate's chapter, dealt from the district the entry previews, after every pack queued ahead of it.
function EntryChapter({ candidate, data, arrives, provinceName, marksLive, onMark, lang }) {
  const chapter = useMemo(() => chapterOf(candidate, data.candidates, data.marks, { releases: arrives }), [candidate, data.candidates, data.marks, arrives]);
  if (!chapter) return null;
  return <ChapterGalley key={`${candidate.assetId}-${chapter.mark.done}`} chapter={chapter} assetKey={candidate.assetId} provinceName={provinceName} onMark={onMark} marksLive={marksLive} lang={lang} />;
}

function WaitingRow({ candidate, onPick, lang }) {
  const [verdictKey, verdictTint] = VERDICT[candidate.verdict] || VERDICT.needs_a_look;
  return (
    <li className="surface flex items-center gap-3 px-3.5 py-2.5">
      <img src={`https://polyfork.dev/files/${candidate.assetId}/renders/hero.png`} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl bg-tint-sand object-cover" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-read font-extrabold">{candidate.title}</span>
        <Pill tint={cn("self-start", verdictTint)}>
          {t(verdictKey, lang)}
          {candidate.status === "held" ? ` · ${t("surveyorHeld", lang)}` : ""}
        </Pill>
      </span>
      <button type="button" onClick={onPick} className="btn btn-secondary mb-1 h-11 shrink-0 px-3 text-read">
        {t("deskPutForward", lang)}
      </button>
    </li>
  );
}

// Provinces: next month's entry as one card, then the waiting terrain, the queue and what was decided.
export default function Provinces({ data, now, entryState, setEntryState, picked, onPick, marksLive, busy, onDecide, onWalk, onMark, scan, scanning, scanNote, lang }) {
  const [trayPick, setTrayPick] = useState(null);
  const waiting = data.candidates.filter((candidate) => candidate.status === "pending" || candidate.status === "held");
  const decided = data.candidates.filter((candidate) => candidate.status === "approved" || candidate.status === "rejected");
  const current = waiting.find((candidate) => candidate.id === picked) || waiting.find((candidate) => candidate.status === "pending") || waiting[0] || null;
  const taken = takenMonths(data.candidates);
  const next = nextMonth(monthKey(now));
  const arrives = nextFreeMonth(taken, now);
  // A model check belongs to the card it was run on: moving away and back means running it again.
  const pick = (id) => {
    if (current) setEntryState((all) => ({ ...all, [current.id]: { ...all[current.id], checked: undefined } }));
    onPick(id);
  };
  const heading = (
    <button type="button" disabled={scanning} onClick={scan} className="btn btn-secondary mb-1 h-11 gap-2 px-4 text-read">
      <RefreshCw aria-hidden="true" size={18} strokeWidth={2.6} className={scanning ? "animate-spin" : ""} />
      {t(scanning ? "surveyorScanning" : "surveyorScan", lang)}
    </button>
  );
  return (
    <DeskSection id="provinces" title={t("deskProvincesQueue", lang)} sub={t("surveyorSub", lang)} action={heading}>
      {scanNote && (
        <p role="status" className="rounded-control bg-tint-sand px-4 py-3 text-sm font-bold">
          {scanNote}
        </p>
      )}
      <h3 className="font-display text-head font-bold">{tf("deskNextEntry", lang, { month: monthLabel(arrives) })}</h3>
      {taken.includes(next) && <p className="text-note font-bold text-dim">{tf("deskQueuedLine", lang, { month: monthLabel(next), free: monthLabel(arrives) })}</p>}
      {current ? (
        <EntryCard
          key={current.id}
          candidate={current}
          state={entryState[current.id] || {}}
          onState={(patch) => setEntryState((all) => ({ ...all, [current.id]: { ...all[current.id], ...patch } }))}
          data={data}
          arrives={arrives}
          marksLive={marksLive}
          busy={busy === current.id}
          onDecide={onDecide}
          onWalk={onWalk}
          onMark={onMark}
          lang={lang}
        />
      ) : (
        <EmptyState>{t("surveyorNone", lang)}</EmptyState>
      )}
      {waiting.length > 1 && (
        <>
          <h3 className="mt-2 font-display text-head font-bold">{t("surveyorWaiting", lang)}</h3>
          <ul className="flex flex-col gap-2">
            {waiting
              .filter((candidate) => candidate !== current)
              .map((candidate) => (
                <WaitingRow key={candidate.id} candidate={candidate} onPick={() => pick(candidate.id)} lang={lang} />
              ))}
          </ul>
        </>
      )}
      <ReleaseQueue candidates={data.candidates} now={now} lang={lang} />
      <ChapterTray data={data} now={now} picked={trayPick} onPick={(id) => setTrayPick((was) => (was === id ? null : id))} marksLive={marksLive} onMark={onMark} lang={lang} />
      {decided.length > 0 && (
        <>
          <h3 className="mt-2 font-display text-head font-bold">{t("surveyorDecided", lang)}</h3>
          <ul className="flex flex-col gap-2">
            {decided.map((candidate) => (
              <li key={candidate.id} className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="flex min-w-0 flex-1 basis-40 flex-col">
                  <span className="truncate text-read font-extrabold">{candidate.name || candidate.title}</span>
                  {candidate.status === "approved" && <span className="text-note font-bold text-dim">{t(candidate.inGame ? "surveyorOnMap" : "deskInOutbox", lang)}</span>}
                </span>
                <Pill tint={candidate.status === "approved" ? "bg-tint-mint" : "bg-tint-blush"}>{t(STATUS[candidate.status], lang)}</Pill>
                {!candidate.inGame && (
                  <button type="button" disabled={busy === candidate.id} onClick={() => onDecide(candidate, "pending")} className="btn btn-secondary mb-1 h-11 px-3 text-read">
                    {t("deskTakeBack", lang)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <details className="flex flex-col gap-3">
        <summary className="min-h-11 cursor-pointer py-2 font-display text-head font-bold">{t("deskOlderDistricts", lang)}</summary>
        <DistrictReview lang={lang} />
      </details>
    </DeskSection>
  );
}

// The galley tray (milestone 7): every approved province still to arrive, with its chapter a tap away, so drafts are
// hero-touched months ahead and the backlog never runs dry (owner, 2026-11-14).
function ChapterTray({ data, now, picked, onPick, marksLive, onMark, lang }) {
  const frontier = useMemo(() => frontierChapters(data.marks), [data.marks]);
  const queued = queuedCandidates(data.candidates);
  const entries = [
    ...frontier.map((f) => ({ id: f.province.id, province: f.province.id, name: f.province.name, month: f.releases || "", builtIn: true })),
    ...queued.map((c) => ({ id: c.assetId, province: `x-${c.assetId}`, name: c.name || c.title.replace(/\s+terrain$/i, ""), month: c.releases || "" })),
  ];
  const openFrontier = frontier.find((f) => f.province.id === picked) || null;
  const open = queued.find((c) => c.assetId === picked) || null;
  return (
    <>
      <GalleyTray entries={entries} marks={data.marks} now={now} picked={picked} onPick={onPick} lang={lang} />
      {openFrontier && <ChapterGalley key={`${openFrontier.province.id}-${openFrontier.mark.done}`} chapter={openFrontier} assetKey={openFrontier.province.id} provinceName={openFrontier.province.name} onMark={onMark} marksLive={marksLive} lang={lang} />}
      {open && <EntryChapter candidate={open} data={data} arrives={open.releases} provinceName={open.name || open.title.replace(/\s+terrain$/i, "")} marksLive={marksLive} onMark={onMark} lang={lang} />}
    </>
  );
}
