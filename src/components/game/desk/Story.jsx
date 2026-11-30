import { useState } from "react";
import { CheckCircle2, Lock, Stamp } from "lucide-react";
import { EmptyState } from "@/components/game/ui";
import { CARRY_ON, MIN_VOTES, cleanDraft, draftProblems } from "@/lib/desk-ballot";
import { MAX_OPTIONS, QUESTIONS, optionKey, questionFor, questionKey, windowOf } from "@/lib/ballots";
import { VOLUMES, VOLUME_MILESTONES } from "@/lib/desk-story";
import { formatDate, nextMonth } from "@/lib/clock";
import { readFlags } from "@/lib/flags";
import { deskSlotOpen } from "@/lib/desk-slots";
import { t, tf } from "@/lib/i18n";
import { Slot } from "@/lib/slots";
import { cn } from "@/lib/utils";
import { DeskSection, Pill, VoiceField, monthLabel } from "./parts";

// The owner's desk, Story (milestone 6, step 6.12; docs/design/m6-companions-conversations-desk.md 4.2 and 4.3): the
// volume being made, and the town's monthly ballot (the Lines tab was dropped, owner 2026-11-22). Nothing here
// changes the game: decisions are DeskMarks and the outbox's STORY and BALLOT lines, committed as code by the owner.

const day = (ms) => formatDate(ms, { day: "numeric", month: "long" });

// Five-bar gates: four strokes and a fifth across, for a count.
function Tally({ n }) {
  const gates = Math.floor(n / 5);
  const rest = n % 5;
  return (
    <span aria-hidden="true" className="flex flex-wrap items-center gap-2 font-mono text-key leading-none text-ink">
      {Array.from({ length: Math.min(gates, 40) }, (_, i) => (
        <span key={i} className="relative inline-block tracking-[-0.1em]">
          ||||
          <span className="absolute inset-x-[-2px] top-1/2 h-[2px] -rotate-[20deg] bg-ink" />
        </span>
      ))}
      {rest > 0 && <span className="tracking-[-0.1em]">{"|".repeat(rest)}</span>}
    </span>
  );
}

// This month's box: its state, the tally (counts only, from five votes), and the owner's choice.
function BallotBox({ desk }) {
  const { lang, ballot } = desk;
  const { box, tally } = ballot;
  const question = questionFor(box.month);
  const live = desk.data.marksLive;
  const { closes } = windowOf(box.month);
  const lid = { none: "deskBallotNone", soon: "deskBallotSoon", open: "deskBallotOpen", closed: "deskBallotClosed", decided: "deskBallotDecided", carried: "deskBallotCarried", landed: "deskBallotLanded" }[box.state];
  return (
    <DeskSection id="ballot-box" title={tf("deskBallotThisMonth", lang, { month: monthLabel(box.month) })} sub={question ? t(questionKey(box.month), lang) : null}>
      <div className="surface flex flex-col gap-3 p-4" data-state={box.state} data-testid="ballot-box">
        <p className="flex items-center gap-2 text-read font-extrabold">
          {box.state === "open" || box.state === "soon" ? <Lock aria-hidden="true" size={18} strokeWidth={2.6} /> : <CheckCircle2 aria-hidden="true" size={18} strokeWidth={2.6} />}
          {tf(lid, lang, { closes: day(closes), opens: day(windowOf(box.month).opens) })}
        </p>
        {question && box.state !== "soon" && box.state !== "open" && (
          <div className="flex flex-col gap-2 rounded-tile bg-paper px-3 py-3" data-testid="ballot-tally">
            <h3 className="font-mono text-fine font-extrabold uppercase tracking-[0.12em]">{t("deskBallotTallySheet", lang)}</h3>
            {tally.shown ? (
              <>
                {question.options.map((option) => (
                  <div key={option} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-dashed border-ink/30 pb-2">
                    <span className="min-w-0 flex-1 basis-48 text-read font-extrabold">{t(optionKey(box.month, option), lang)}</span>
                    <Tally n={tally.counts[option]} />
                    <span className="font-display text-key font-bold">{tf("deskBallotCount", lang, { n: tally.counts[option], share: tally.split[option] })}</span>
                  </div>
                ))}
                <p className="text-note font-bold text-dim">{tf("deskBallotVoted", lang, { n: tally.voted })}</p>
              </>
            ) : (
              <p className="text-read font-bold">{tf("deskBallotFewer", lang, { n: MIN_VOTES })}</p>
            )}
          </div>
        )}
        {box.state === "closed" && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("deskBallotChoose", lang)}>
            {question.options.map((option) => (
              <button key={option} type="button" disabled={!live} onClick={() => desk.chooseBallot(option)} className="btn mb-1 h-12 rounded-control bg-gold px-4 text-speech font-bold shadow-lip-gold-sm">
                {tf("deskBallotBack", lang, { option: t(optionKey(box.month, option), lang) })}
              </button>
            ))}
            <button type="button" disabled={!live} onClick={() => desk.chooseBallot(CARRY_ON)} className="btn mb-1 h-12 rounded-control bg-white px-4 text-speech font-semibold shadow-lip">
              {t("deskBallotCarryOn", lang)}
            </button>
          </div>
        )}
        {(box.state === "decided" || box.state === "carried") && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 rounded-tile border-2 border-pop px-3 py-1.5 font-mono text-note font-extrabold uppercase text-pop-deep">
              <Stamp aria-hidden="true" size={16} strokeWidth={2.6} />
              {box.state === "carried" ? t("deskBallotCarryOn", lang) : t(optionKey(box.month, box.chosen), lang)}
            </span>
            <button type="button" disabled={!live} onClick={desk.takeBackBallot} className="btn btn-secondary mb-1 h-11 px-3 text-read">
              {t("deskTakeBack", lang)}
            </button>
          </div>
        )}
        {!live && <p className="text-note font-bold text-pop-deep">{t("deskBallotNotLive", lang)}</p>}
      </div>
    </DeskSection>
  );
}

// Next month's question, typed and checked by the voice rules as it is typed.
function NextQuestion({ desk }) {
  const { lang } = desk;
  const month = nextMonth(desk.ballot.box.month);
  const queued = questionFor(month, QUESTIONS);
  const stored = desk.data.marks.find((row) => row.kind === "ballot" && row.key === month && row.status === "drafted")?.data;
  const [draft, setDraft] = useState(() => ({ question: stored?.question || "", options: [0, 1, 2].map((i) => stored?.options?.[i]?.words || "") }));
  const clean = cleanDraft(draft);
  const problems = draftProblems(clean);
  const save = () => desk.draftBallot(month, draft);
  return (
    <DeskSection id="ballot-next" title={tf("deskBallotNext", lang, { month: monthLabel(month) })} sub={t("deskBallotNextSub", lang)}>
      {queued ? (
        <p className="surface px-4 py-3 text-read font-bold">{t("deskBallotQueued", lang)}</p>
      ) : (
        <div className="surface flex flex-col gap-3 p-4">
          <VoiceField label={t("deskBallotQuestion", lang)} value={draft.question} onChange={(question) => setDraft((was) => ({ ...was, question }))} lang={lang} testId="ballot-question" />
          {draft.options.slice(0, MAX_OPTIONS).map((words, index) => (
            <VoiceField key={index} label={tf("deskBallotOption", lang, { n: index + 1 })} value={words} onChange={(value) => setDraft((was) => ({ ...was, options: was.options.map((old, i) => (i === index ? value : old)) }))} lang={lang} testId={`ballot-option-${index}`} />
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={!desk.data.marksLive || problems.length > 0} onClick={save} className="btn btn-primary mb-1 h-11 px-4 text-read">
              {t("deskBallotKeep", lang)}
            </button>
            {stored && <Pill tint="bg-tint-mint">{t("deskBallotDrafted", lang)}</Pill>}
            {problems.includes("options-few") && <span className="text-note font-bold text-dim">{t("deskBallotFew", lang)}</span>}
          </div>
        </div>
      )}
    </DeskSection>
  );
}

export function BallotTab({ desk }) {
  return (
    <div className="flex flex-col gap-9">
      <BallotBox desk={desk} />
      <NextQuestion desk={desk} />
    </div>
  );
}

// A volume's production schedule: its milestones as cards along a string, the tentpole date ringed.
function VolumeCard({ volume, desk }) {
  const { lang } = desk;
  const live = desk.data.marksLive;
  return (
    <article data-testid="volume" className="surface flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-key font-bold">{t(volume.title, lang)}</h3>
        <span className="font-mono text-fine font-bold text-dim">{volume.doc}</span>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-note font-extrabold">
        {t("deskVolumeTentpole", lang)}
        <input type="date" className={cn("field h-11 w-auto font-mono", volume.tentpole && "ring-2 ring-pop")} disabled={!live} value={volume.tentpole} onChange={(event) => desk.changeVolume(volume, { tentpole: event.target.value })} />
      </label>
      <ol className="relative flex flex-wrap gap-2 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-ink/30">
        {VOLUME_MILESTONES.map((milestone) => {
          const done = volume.done[milestone];
          return (
            <li key={milestone} className="relative">
              <button type="button" disabled={!live} aria-pressed={Boolean(done)} onClick={() => desk.changeVolume(volume, { milestone })} className={cn("flex min-h-11 flex-col items-start rounded-tile border px-3 py-1.5 text-left shadow-lip", done ? "border-turf-dark bg-tint-mint" : "border-ink/20 bg-white")}>
                <span className="text-note font-extrabold">{t(`deskVolumeStep_${milestone}`, lang)}</span>
                <span className="font-mono text-fine font-bold text-dim">{done || t("deskVolumeNotYet", lang)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

export function VolumeTab({ desk }) {
  const { lang, volumes } = desk;
  // What the layer reports of a volume (milestone 7, through `surveyor.story`): only once the desk's admin check has
  // passed and only with the layer on. It gives the desk a report to read, never a power.
  const layer = deskSlotOpen(desk.isAdmin, readFlags());
  return (
    <DeskSection id="volume" title={t("deskVolumeTitle", lang)} sub={t("deskVolumeSub", lang)}>
      {volumes.volumes.length === 0 ? <EmptyState>{t("deskVolumeNone", lang)}</EmptyState> : volumes.volumes.map((volume) => <VolumeCard key={volume.id} volume={volume} desk={desk} />)}
      {layer && <Slot name="surveyor.story" volumes={VOLUMES} lang={lang} />}
    </DeskSection>
  );
}
