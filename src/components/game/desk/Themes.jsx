import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/game/ui";
import { TRAYS, WEIGHTS, SIZES } from "@/lib/feedback";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DeskSection, Pill } from "./parts";

// Players > Themes (planning doc feedback-loop, section 4): the letters grouped into themes the owner makes, each with its
// score and its tray, and the letters no theme holds yet. A letter is a player's words: drawn as plain text, always.

const TRAY_TINT = { fix_now: "bg-tint-blush", this_month: "bg-tint-butter", later: "bg-tint-sky", not_doing: "bg-tint-sand" };
const KIND_TINT = { bug: "bg-tint-butter", hole: "bg-tint-sky", idea: "bg-tint-mint" };

// The dates a theme's letters cover (owner, 2026-11-16), then whether people are still writing about it.
export function themeDays(theme, lang) {
  if (!theme.first) return "";
  return theme.first === theme.last ? theme.first : tf("feedbackDays", lang, { first: theme.first, last: theme.last });
}

function Facts({ theme, lang }) {
  const quiet = theme.ownerDone ? "feedbackMarkedDone" : theme.landedOn ? (theme.still ? "feedbackStillAfterFix" : "feedbackQuietAfterFix") : theme.still ? "feedbackStill" : "feedbackQuiet";
  return (
    <p className="text-note font-bold text-dim">
      {[tf(theme.players === 1 ? "feedbackPlayer" : "feedbackPlayers", lang, { n: theme.players }), themeDays(theme, lang), tf(quiet, lang, { day: theme.ownerDone ? theme.doneOn : theme.landedOn })].filter(Boolean).join(" · ")}
    </p>
  );
}

// What Players shows: the last 30 or 90 days, or everything, and whether letters that are dealt with are shown.
export function RangeBar({ desk, hidden = 0, doneToggle = false }) {
  const { lang } = desk;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-note font-extrabold">{t("deskRange", lang)}</span>
      <div role="radiogroup" aria-label={t("deskRange", lang)} className="flex flex-wrap gap-1.5">
        {[
          [30, "deskRange30"],
          [90, "deskRange90"],
          [0, "deskRangeAll"],
        ].map(([days, label]) => (
          <button key={days} type="button" role="radio" aria-checked={desk.range === days} onClick={() => desk.setRange(days)} className={cn("h-11 rounded-control px-3.5 text-note font-extrabold", desk.range === days ? "bg-ink text-paper" : "bg-tint-sand")}>
            {t(label, lang)}
          </button>
        ))}
      </div>
      {/* Themes fold their own done away (the Done row); the toggle is for letters. */}
      {doneToggle && (
        <label className="ml-auto flex min-h-11 items-center gap-2 text-note font-extrabold">
          <input type="checkbox" checked={desk.showDone} onChange={(event) => desk.setShowDone(event.target.checked)} className="h-5 w-5" />
          {hidden > 0 && !desk.showDone ? tf("deskShowDoneN", lang, { n: hidden }) : t("deskShowDone", lang)}
        </label>
      )}
    </div>
  );
}

function Choose({ label, value, options, onChange, disabled, testId }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-note font-extrabold">
      {label}
      <select data-testid={testId} className="field" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {options.map(([id, words]) => (
          <option key={id} value={id}>
            {words}
          </option>
        ))}
      </select>
    </label>
  );
}

function ThemeCard({ desk, theme }) {
  const { lang } = desk;
  const live = desk.data.marksLive;
  const [why, setWhy] = useState(theme.why);
  const [title, setTitle] = useState(theme.title);
  const canOrder = theme.orderable && (theme.tray === "fix_now" || theme.tray === "this_month");
  return (
    <article data-testid="feedback-theme" data-tray={theme.tray} className="surface flex flex-col gap-2 px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-read font-extrabold leading-snug [overflow-wrap:anywhere]">{theme.title || t(`letterKind_${theme.kind}`, lang)}</span>
        <span className="font-display text-name font-bold leading-none">{theme.score}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Pill tint={KIND_TINT[theme.kind]}>{t(theme.weight === "cannot_play" ? "feedbackWeight_cannot_play" : `letterKind_${theme.kind}`, lang)}</Pill>
        {theme.screens[0] && <Pill tint="bg-tint-sand">{theme.screens[0][0]}</Pill>}
        <Pill tint="bg-tint-sand">{t(`feedbackSize_${theme.size}`, lang)}</Pill>
        {theme.reopened && <Pill tint="bg-tint-blush">{t("feedbackReopened", lang)}</Pill>}
        {theme.proposed && theme.tray !== "done" && <Pill tint="bg-tint-dune">{t("feedbackProposed", lang)}</Pill>}
      </div>
      <Facts theme={theme} lang={lang} />
      {theme.tray !== "done" && (
        <button type="button" disabled={!live} onClick={() => desk.markThemeDone(theme)} data-testid="feedback-mark-done" className="btn btn-secondary mb-1 h-11 self-start px-3.5 text-note">
          {t("feedbackMarkDone", lang)}
        </button>
      )}
      {theme.ownerDone && (
        <button type="button" disabled={!live} onClick={() => desk.reopenTheme(theme)} className="btn btn-secondary mb-1 h-11 self-start px-3.5 text-note">
          {t("feedbackBackOnBoard", lang)}
        </button>
      )}
      {theme.tray === "not_doing" && theme.why && <p className="text-note font-bold">{tf("feedbackWhyLine", lang, { why: theme.why })}</p>}
      {!theme.orderable && theme.tray !== "done" && theme.tray !== "later" && theme.tray !== "not_doing" && <p className="rounded-control bg-tint-sand px-3 py-2 text-note font-bold">{t("feedbackHoleWaits", lang)}</p>}
      {canOrder && (
        <Link to="/surveyor" search={{ area: "outbox" }} onClick={() => desk.setOrderDraft({ theme: theme.key, cls: "words" })} data-testid="feedback-write-order" className="btn btn-primary mb-1 h-11 self-start px-4 text-read">
          {t("feedbackWriteOrder", lang)}
        </Link>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-note font-extrabold">{tf("feedbackChange", lang, { n: theme.own.length })}</summary>
        <div className="flex flex-col gap-3 pt-1">
          <div className="grid gap-2">
            <Choose label={t("feedbackTray", lang)} value={theme.proposed ? "" : theme.tray} disabled={!live || theme.tray === "done"} onChange={(tray) => desk.saveTheme(theme, { tray })} options={[["", t("feedbackTrayProposed", lang)], ...TRAYS.map((tray) => [tray, t(`feedbackTray_${tray}`, lang)])]} testId="feedback-tray" />
            <Choose label={t("feedbackWeight", lang)} value={theme.weight} disabled={!live} onChange={(weight) => desk.saveTheme(theme, { weight })} options={Object.keys(WEIGHTS).map((id) => [id, tf("feedbackWeightOption", lang, { name: t(`feedbackWeight_${id}`, lang), n: WEIGHTS[id] })])} />
            <Choose label={t("feedbackSize", lang)} value={theme.size} disabled={!live} onChange={(size) => desk.saveTheme(theme, { size })} options={Object.keys(SIZES).map((id) => [id, t(`feedbackSize_${id}`, lang)])} />
          </div>
          <label className="flex flex-col gap-1 text-note font-extrabold">
            {t("feedbackTitle", lang)}
            <input className="field selectable" value={title} maxLength={60} disabled={!live} onChange={(event) => setTitle(event.target.value)} onBlur={() => title !== theme.title && desk.saveTheme(theme, { title })} />
          </label>
          {theme.tray === "not_doing" && (
            <label className="flex flex-col gap-1 text-note font-extrabold">
              {t("feedbackWhy", lang)}
              <input className="field selectable" value={why} maxLength={120} disabled={!live} onChange={(event) => setWhy(event.target.value)} onBlur={() => why !== theme.why && desk.saveTheme(theme, { why })} />
            </label>
          )}
          <ul className="flex flex-col gap-2">
            {theme.own.map((letter) => (
              <li key={letter.id} className="flex items-start justify-between gap-2 rounded-control bg-tint-sand px-3 py-2">
                <span className="flex min-w-0 flex-col">
                  <span className="selectable text-note font-bold [overflow-wrap:anywhere]">{letter.text}</span>
                  <span className="text-xs font-bold text-dim">{letter.day}</span>
                </span>
                <button type="button" disabled={!live} onClick={() => desk.takeFromTheme(theme, letter.id)} className="btn btn-secondary mb-1 h-11 shrink-0 px-3 text-note">
                  {t("feedbackTakeOut", lang)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </article>
  );
}

function LooseGroup({ desk, group, themes }) {
  const { lang } = desk;
  const live = desk.data.marksLive;
  const [title, setTitle] = useState("");
  const [into, setInto] = useState(group.suggested || "");
  const target = themes.find((theme) => theme.key === into);
  return (
    <article data-testid="feedback-loose" className="surface flex flex-col gap-2 px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-read font-extrabold">{tf("feedbackLooseGroup", lang, { n: group.letters.length })}</span>
        <Pill tint={KIND_TINT[group.kind]}>{t(`letterKind_${group.kind}`, lang)}</Pill>
        {group.where && <Pill tint="bg-tint-sand">{group.where}</Pill>}
      </div>
      <ul className="flex flex-col gap-1.5">
        {group.letters.slice(0, 3).map((letter) => (
          <li key={letter.id} className="selectable text-note font-bold [overflow-wrap:anywhere]">
            {letter.text}
          </li>
        ))}
      </ul>
      {/* Every letter a button will move is one the owner can read first: none goes into a theme unseen. */}
      {group.letters.length > 3 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-xs font-extrabold">{tf("feedbackMoreLetters", lang, { n: group.letters.length - 3 })}</summary>
          <ul className="flex flex-col gap-1.5">
            {group.letters.slice(3).map((letter) => (
              <li key={letter.id} className="selectable text-note font-bold [overflow-wrap:anywhere]">
                {letter.text}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="flex flex-wrap items-end gap-2">
        {themes.length > 0 && (
          <>
            <Choose label={t("feedbackAddTo", lang)} value={into} disabled={!live} onChange={setInto} options={[["", t("feedbackPickTheme", lang)], ...themes.map((theme) => [theme.key, theme.title || t(`letterKind_${theme.kind}`, lang)])]} />
            <button type="button" disabled={!live || !target} onClick={() => desk.addToTheme(target, group.letters)} className="btn btn-secondary mb-1 h-11 px-4 text-read">
              {t("feedbackAdd", lang)}
            </button>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-note font-extrabold">
          {t("feedbackNewTitle", lang)}
          <input className="field selectable" value={title} maxLength={60} disabled={!live} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <button type="button" disabled={!live || !title.trim()} onClick={() => desk.makeTheme(group.letters, title)} data-testid="feedback-make-theme" className="btn btn-primary mb-1 h-11 px-4 text-read">
          {t("feedbackMakeTheme", lang)}
        </button>
      </div>
    </article>
  );
}

export default function Themes({ desk }) {
  const { lang, feedback } = desk;
  if (!feedback) return null;
  // In the chosen range: by the theme's latest letter (a theme with none yet always shows).
  const shown = feedback.themes.filter((theme) => !theme.last || desk.inRange(theme.last) || theme.tray === "fix_now");
  const open = shown.filter((theme) => theme.tray !== "done");
  const done = shown.filter((theme) => theme.tray === "done");
  const loose = feedback.loose.map((group) => ({ ...group, letters: group.letters.filter((letter) => desk.inRange(letter.day)) })).filter((group) => group.letters.length);
  const pickable = open.filter((theme) => theme.tray !== "not_doing");
  const action = (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={desk.copyBrief} data-testid="feedback-copy-brief" className="btn btn-secondary mb-1 h-11 px-4 text-read">
        {t("feedbackCopyBrief", lang)}
      </button>
      <button type="button" onClick={desk.copyDigest} className="btn btn-secondary mb-1 h-11 px-4 text-read">
        {t("feedbackCopyDigest", lang)}
      </button>
    </div>
  );
  return (
    <div className="flex flex-col gap-8">
      <RangeBar desk={desk} />
      {!desk.data.marksLive && <p className="rounded-control bg-tint-butter px-3.5 py-2.5 text-sm font-extrabold">{t("feedbackMarksOff", lang)}</p>}
      <DeskSection id="themes" title={t("feedbackThemes", lang)} sub={t("feedbackThemesSub", lang)} action={action}>
        <div className="grid gap-3 lg:grid-cols-4 lg:items-start">
          {TRAYS.map((tray) => {
            const here = open.filter((theme) => theme.tray === tray);
            const fits = tray === "this_month" && desk.credits.entered ? tf("feedbackTrayFits", lang, { n: here.length, fits: desk.credits.fits }) : String(here.length);
            return (
              <section key={tray} data-testid={`feedback-tray-${tray}`} className={cn("flex flex-col gap-2.5 rounded-card p-3", TRAY_TINT[tray])}>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-name font-bold">{t(`feedbackTray_${tray}`, lang)}</h3>
                  <span className="text-note font-extrabold">{fits}</span>
                </div>
                <p className="text-xs font-bold">{t(`feedbackTraySub_${tray}`, lang)}</p>
                {here.map((theme) => (
                  <ThemeCard key={`${theme.key}:${theme.title}:${theme.why}`} desk={desk} theme={theme} />
                ))}
              </section>
            );
          })}
        </div>
        <p className="text-note font-bold text-dim">{tf("feedbackThanks", lang, feedback.thanks)}</p>
        {done.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-display text-lg font-bold">{tf("feedbackDone", lang, { n: done.length })}</summary>
            <div className="grid gap-2 lg:grid-cols-2">
              {done.map((theme) => (
                <ThemeCard key={`${theme.key}:${theme.title}:${theme.why}`} desk={desk} theme={theme} />
              ))}
            </div>
          </details>
        )}
      </DeskSection>
      <DeskSection id="loose" title={tf("feedbackLoose", lang, { n: loose.reduce((sum, group) => sum + group.letters.length, 0) })} sub={t("feedbackLooseSub", lang)}>
        {loose.length === 0 ? (
          <EmptyState>{t("feedbackLooseNone", lang)}</EmptyState>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {loose.map((group) => (
              <LooseGroup key={group.match} desk={desk} group={group} themes={pickable} />
            ))}
          </div>
        )}
      </DeskSection>
    </div>
  );
}
