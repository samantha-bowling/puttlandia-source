import { useMemo, useState } from "react";
import { CheckCircle2, Circle, RotateCcw, Stamp } from "lucide-react";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BEATS } from "@/lib/chapters/cards";
import { HERO_MAX, HERO_ROLES, alternativesFor, askSlots, galleyChecks, galleyOf, galleyTray, namesFor, readChapterMark, readWithCare } from "@/lib/desk-chapter";
import { VoiceField, monthLabel } from "./parts";
import { AskEnvelope } from "./AskForHelp";
import { chapterPackFor } from "@/lib/desk-packs";

// The chapter in a province's own entry on Places (docs/design/m7-compendium.md 4.7 and 9.4; the canvas, OffGalley,
// OffHero and OffTray): the dealt chapter as a galley proof with the checks as proof-reader's marks in the margin, any
// beat dealt again on its own, the hero slots with the draft and alternatives, and Passed for press. Admin only, as
// the whole desk is; it changes nothing but its own DeskMark (kind "chapter"), and reaches the game only through the
// outbox's message.

const MARK = "font-hand text-xl font-bold text-[#C8322B]";

function MarginMark({ check, lang }) {
  return (
    <li className="flex flex-col gap-0.5 border-b border-ink/10 py-1.5">
      <span className="flex items-center justify-between gap-3">
        <span className="text-sm font-extrabold">{tf(`deskChapterCheck_${check.id}`, lang, { minutes: check.minutes ?? "" })}</span>
        {check.pending ? (
          <span className="text-xs font-bold text-dim">{t("deskChapterPending", lang)}</span>
        ) : check.ok ? (
          <span aria-label={t("deskChapterPasses", lang)} className={MARK}>
            &#10003;
          </span>
        ) : (
          <span className="rounded-full border-2 border-[#C8322B] px-2 font-hand text-base font-bold text-[#C8322B]">{tf("deskChapterRing", lang, { n: check.notes.length || 1 })}</span>
        )}
      </span>
      {!check.ok &&
        check.notes.slice(0, 4).map((note) => (
          <span key={note} className="text-xs font-bold text-pop-deep">
            {note}
          </span>
        ))}
    </li>
  );
}

function HeroSlot({ label, draft, alternatives, value, onChange, lang, testId }) {
  return (
    <div className="flex flex-col gap-2 rounded-tile bg-white p-3 shadow-paper-low">
      <VoiceField label={label} placeholder={draft} value={value} max={HERO_MAX} onChange={onChange} lang={lang} testId={testId} />
      <span className="text-xs font-bold text-dim">{t("deskChapterDraft", lang)}</span>
      <p className="font-mono text-sm leading-snug">{draft}</p>
      {alternatives.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("deskChapterAlternatives", lang)}>
          {alternatives.map((alt) => (
            <button key={alt} type="button" onClick={() => onChange(alt)} className="btn btn-secondary mb-1 min-h-11 max-w-full px-3 py-1 text-left text-xs font-bold">
              {alt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// `chapter`: chapterOf(...) (src/lib/desk-chapter.js). `provinceName`: as the entry shows it. `onMark(payload)`: the
// desk's mark writer. `marksLive`: whether the marks table is on (nothing can be kept without it).
export default function ChapterGalley({ chapter, assetKey, provinceName, onMark, marksLive, lang }) {
  const [hero, setHero] = useState(() => chapter.mark.hero);
  const { pack, problems, district, before, n, mark } = chapter;
  const names = useMemo(() => namesFor(pack, district, provinceName, lang), [pack, district, provinceName, lang]);
  const galley = useMemo(() => galleyOf(pack, names, hero, lang), [pack, names, hero, lang]);
  const plain = useMemo(() => galleyOf(pack, names, { custom: "", lines: {} }, lang), [pack, names, lang]);
  const checks = useMemo(() => galleyChecks({ pack, problems, galley, before, hero }), [pack, problems, galley, before, hero]);
  const ready = checks.every((c) => c.ok || c.pending);
  const save = (patch, status = "draft") => onMark({ kind: "chapter", key: assetKey, status, data: { rounds: mark.rounds, hero, ...patch } });
  const dealAgain = (part) => save({ rounds: { ...mark.rounds, [part]: (mark.rounds[part] || 0) + 1 } });
  const firstLine = (role) => plain.beats.flatMap((b) => b.lines).find((l) => l.role === role)?.text || "";
  const setLine = (role, text) => setHero((h) => ({ ...h, lines: { ...h.lines, [role]: text } }));
  const slots = useMemo(() => askSlots(pack, names, hero, lang), [pack, names, hero, lang]);
  // The pack's heading names the month the part arrives; a built-in frontier part open at launch has none.
  const askMonth = chapter.releases ? `arriving ${monthLabel(chapter.releases)}` : "a built-in frontier part, open at launch";
  return (
    <section data-testid="chapter-galley" aria-label={t("deskChapterTitle", lang)} className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <article className="flex flex-col gap-1 rounded-tile bg-news p-4 shadow-paper-low">
          <span className="text-xs font-extrabold uppercase tracking-widest text-dim">{tf("deskChapterPart", lang, { n })}</span>
          {readWithCare(pack.province) && (
            <p role="note" data-testid="galley-care" className="m-0 my-1 rounded-tile border-2 border-pop-deep bg-paper px-3 py-2 text-sm font-bold text-pop-deep">
              <span className="font-extrabold">{t("deskChapterCare", lang)}</span> {t("deskChapterCareWhy", lang)}
            </p>
          )}
          <h4 className="font-display text-xl font-bold leading-tight">{galley.title}</h4>
          {BEATS.map((beat) => {
            const shown = galley.beats.find((b) => b.beat === beat);
            return (
              <div key={beat} data-testid={`galley-${beat}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 sm:grid-cols-[6rem_minmax(0,1fr)_auto] border-b border-dotted border-ink/30 py-2">
                <span className="pt-1 font-mono text-xs font-bold uppercase tracking-wider">{t(`deskChapterBeat_${beat}`, lang)}</span>
                <span className="order-last col-span-2 flex flex-col gap-1 sm:order-none sm:col-span-1">
                  {shown.lines.map((line, i) => (
                    <span key={i} className={cn("font-mono text-sm leading-snug", line.hero && "text-pen")}>
                      {line.role !== "narrator" && line.role !== "choice" && <span className="font-bold">{line.who}: </span>}
                      {line.role === "choice" && <span className="font-bold">{t("deskChapterChoice", lang)} </span>}
                      {line.text}
                    </span>
                  ))}
                </span>
                <button type="button" disabled={!marksLive} onClick={() => dealAgain(beat)} className="btn btn-secondary mb-1 h-11 gap-1 px-3 text-xs font-bold">
                  <RotateCcw aria-hidden="true" size={14} strokeWidth={2.6} />
                  {t("deskChapterDealAgain", lang)}
                </button>
              </div>
            );
          })}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 sm:grid-cols-[6rem_minmax(0,1fr)_auto] py-2">
            <span className="pt-1 font-mono text-xs font-bold uppercase tracking-wider">{t("deskChapterChampion", lang)}</span>
            <span className="order-last col-span-2 font-mono text-sm leading-snug sm:order-none sm:col-span-1">
              <span className="font-bold">{tf("deskChapterChampionLine", lang, { name: galley.champion.name, since: galley.champion.since })} </span>
              {galley.champion.tale.join(" ")}
            </span>
            <button type="button" disabled={!marksLive} onClick={() => dealAgain("champion")} className="btn btn-secondary mb-1 h-11 gap-1 px-3 text-xs font-bold">
              <RotateCcw aria-hidden="true" size={14} strokeWidth={2.6} />
              {t("deskChapterDealAgain", lang)}
            </button>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 sm:grid-cols-[6rem_minmax(0,1fr)_auto] py-2">
            <span className="pt-1 font-mono text-xs font-bold uppercase tracking-wider">{t("deskChapterPostcard", lang)}</span>
            <span className="order-last col-span-2 font-hand text-lg leading-snug text-pen sm:order-none sm:col-span-1">{galley.postcard.join(" ")}</span>
            <button type="button" disabled={!marksLive} onClick={() => dealAgain("postcard")} className="btn btn-secondary mb-1 h-11 gap-1 px-3 text-xs font-bold">
              <RotateCcw aria-hidden="true" size={14} strokeWidth={2.6} />
              {t("deskChapterDealAgain", lang)}
            </button>
          </div>
        </article>
        <aside className="flex flex-col gap-2">
          <h4 className="font-display text-lg font-bold">{t("deskChapterMargin", lang)}</h4>
          <ul className="flex flex-col">
            {checks.map((check) => (
              <MarginMark key={check.id} check={check} lang={lang} />
            ))}
          </ul>
          <button type="button" disabled={!marksLive} onClick={() => dealAgain("almanac")} className="btn btn-secondary mb-1 h-11 gap-1 px-3 text-sm font-bold">
            <RotateCcw aria-hidden="true" size={14} strokeWidth={2.6} />
            {t("deskChapterDealAlmanac", lang)}
          </button>
        </aside>
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="font-display text-lg font-bold">{t("deskChapterHero", lang)}</h4>
        <p className="text-note font-bold text-dim">{t("deskChapterHeroSub", lang)}</p>
        <div className="grid gap-3 lg:grid-cols-2">
          <HeroSlot label={t("deskChapterSlotCustom", lang)} draft={plain.custom} alternatives={alternativesFor(pack, "custom", names, lang)} value={hero.custom} onChange={(text) => setHero((h) => ({ ...h, custom: text }))} lang={lang} testId="hero-custom" />
          {HERO_ROLES.filter((role) => firstLine(role)).map((role) => (
            <HeroSlot
              key={role}
              label={tf("deskChapterSlotLine", lang, { name: names[role], role: t(`deskChapterRole_${role}`, lang) })}
              draft={firstLine(role)}
              alternatives={alternativesFor(pack, role, names, lang)}
              value={hero.lines[role] || ""}
              onChange={(text) => setLine(role, text)}
              lang={lang}
              testId={`hero-${role}`}
            />
          ))}
        </div>
      </div>

      {/* Ask for help (m7 4.7): the dealt draft, slot by slot, and the voice rules, for two more alternatives a slot from
          the owner's own Claude session. It sends nothing. */}
      <AskEnvelope build={(question) => chapterPackFor({ province: provinceName, n, care: readWithCare(pack.province), slots }, askMonth, question)} contents="deskAskChapterContents" lang={lang} />

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!marksLive} onClick={() => save({})} className="btn btn-secondary mb-1 h-12 px-4 text-speech font-semibold">
          {t("deskChapterKeep", lang)}
        </button>
        <button type="button" data-testid="passed-for-press" disabled={!marksLive || !ready} onClick={() => save({}, "done")} className="btn mb-1 h-12 gap-2 rounded-control bg-gold px-4 text-speech font-bold shadow-lip-gold-sm">
          <Stamp aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("deskChapterPress", lang)}
        </button>
        {mark.done && (
          <span role="status" className="-rotate-3 rounded border-[3px] border-[#C8322B] px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-[#C8322B]">
            {t("deskChapterPassed", lang)}
          </span>
        )}
        {!marksLive && <span className="text-note font-extrabold text-pop-deep">{t("deskMarksOff", lang)}</span>}
      </div>
    </section>
  );
}

// The galley tray (the backlog): every dealt chapter waiting for release, oldest first, hero-touched or draft, and how
// far ahead the finished ones run, pink when an arrival within six weeks is still a draft.
export function GalleyTray({ entries, marks, now, picked, onPick, lang }) {
  const tray = useMemo(() => galleyTray(entries, marks, now), [entries, marks, now]);
  if (!tray.rows.length) return null;
  return (
    <section data-testid="galley-tray" aria-label={t("deskTrayTitle", lang)} className="flex flex-col gap-2">
      <h3 className="font-display text-head font-bold">{t("deskTrayTitle", lang)}</h3>
      <p className={cn("text-note font-extrabold", tray.warn ? "text-pop-deep" : "text-dim")}>
        {tray.through ? tf("deskTrayThrough", lang, { month: monthLabel(tray.through) }) : t("deskTrayNone", lang)}
        {tray.drafts.length > 0 && ` ${tf("deskTrayDrafts", lang, { months: tray.drafts.map((m) => monthLabel(m)).join(", ") })}`}
      </p>
      {tray.frontier.all > 0 && <p className="text-note font-bold text-dim">{tf("deskTrayFrontierCount", lang, tray.frontier)}</p>}
      <ul className="flex flex-col gap-1.5">
        {tray.rows.map((row) => (
          <li key={row.id}>
            <button type="button" aria-pressed={picked === row.id} onClick={() => onPick(row.id)} className={cn("surface flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left", picked === row.id && "ring-2 ring-ink")}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-read font-extrabold">{row.name}</span>
                <span className="text-xs font-bold text-dim">{row.month ? tf("deskTrayArrives", lang, { month: monthLabel(row.month) }) : t("deskTrayFrontier", lang)}</span>
              </span>
              <span className="flex items-center gap-1.5 text-sm font-extrabold">
                {row.done ? <CheckCircle2 aria-hidden="true" size={18} strokeWidth={2.6} /> : <Circle aria-hidden="true" size={18} strokeWidth={2.6} />}
                {t(row.done ? "deskTrayDone" : "deskTrayDraft", lang)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export { readChapterMark };
