import { Check, ChevronLeft, Footprints, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/game/ui";
import { entryChecks } from "@/lib/desk";
import { LOOK_NOTE_MAX, LOOK_STATES, lookCounts, looksMessage } from "@/lib/desk-looks";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLookShots } from "./look-shot";
import { DeskSection, Pill, copyText } from "./parts";

// Looks (docs/owners-desk.md, section 9): every place a player walks round, approved once and brought back by itself
// when its file changes. The list comes from the game's own districts and fairs, so a new place shows up with no
// change here.

const TINT = { changed: "bg-tint-butter", needs: "bg-tint-blush", fresh: "bg-tint-lilac", approved: "bg-tint-mint" };

function Shot({ src, status, alt, lang, className }) {
  if (src) return <img src={src} alt={alt} className={cn("block aspect-[16/10] w-full rounded-tile bg-sky object-cover", className)} />;
  return (
    <div className={cn("flex aspect-[16/10] w-full items-center justify-center rounded-tile bg-tint-sand px-4 text-center text-note font-extrabold text-dim", className)}>
      {t(status === "failed" ? "deskLookNoPicture" : "deskLookDrawing", lang)}
    </div>
  );
}

function stateLine(row, lang) {
  if (row.state === "approved") return tf("deskLookApprovedOn", lang, { day: row.day });
  if (row.state === "changed") return row.changes.map((change) => tf(change.key, lang, change.vars)).join(" · ") || tf("deskLookChangedOn", lang, { day: row.day });
  if (row.state === "needs") return row.note || tf("deskLookNeedsOn", lang, { day: row.day });
  return t(`deskLookKind_${row.kind}`, lang);
}

function LookCard({ row, onOpen, lang, small }) {
  const shot = useLookShots(row);
  return (
    <li ref={shot.ref}>
      <button type="button" data-testid="desk-look" data-state={row.state} onClick={() => onOpen(row.id)} className="surface flex w-full flex-col overflow-hidden p-0 text-left">
        <Shot src={shot.air} status={shot.status} alt={row.name} lang={lang} className="rounded-none" />
        <span className={cn("flex flex-col gap-1.5", small ? "px-3 py-2.5" : "px-3.5 py-3")}>
          <span className="flex items-start justify-between gap-2">
            <span className={cn("font-extrabold leading-tight", small ? "text-note" : "text-read")}>{row.name}</span>
            {!small && <Pill tint={TINT[row.state]}>{t(`deskLookState_${row.state}`, lang)}</Pill>}
          </span>
          <span className="line-clamp-2 text-xs font-bold leading-snug text-dim [overflow-wrap:anywhere]">{stateLine(row, lang)}</span>
        </span>
      </button>
    </li>
  );
}

function LookDetail({ row, desk, onBack }) {
  const { lang } = desk;
  const shot = useLookShots(row, { now: true });
  const [writing, setWriting] = useState(row.state === "needs");
  const [note, setNote] = useState(row.note);
  const checks = useMemo(() => entryChecks(row.district, {}), [row.district]);
  const live = desk.data.marksLive;
  const decide = (status) => desk.decideLook(row, status, note).then(() => status === "approved" && onBack());
  return (
    <section data-testid="desk-look-open" className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1 self-start text-read font-extrabold">
        <ChevronLeft aria-hidden="true" size={18} strokeWidth={2.8} />
        {t("deskLookBack", lang)}
      </button>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="eyebrow">{t(`deskLookKind_${row.kind}`, lang)}</span>
          <span className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-page font-bold leading-tight">{row.name}</h3>
            <Pill tint={TINT[row.state]}>{t(`deskLookState_${row.state}`, lang)}</Pill>
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => desk.setWalking({ district: row.district, name: row.name })} className="btn btn-ink mb-1 h-12 gap-1.5 px-5 text-read">
            <Footprints aria-hidden="true" size={18} strokeWidth={2.6} />
            {t("deskLookWalk", lang)}
          </button>
          <button type="button" disabled={!live} onClick={() => setWriting(true)} className="btn btn-secondary mb-1 h-12 px-5 text-read">
            {t("deskLookNeedsWork", lang)}
          </button>
          <button type="button" data-testid="desk-look-approve" disabled={!live || row.state === "approved"} onClick={() => decide("approved")} className="btn btn-primary mb-1 h-12 px-5 text-read">
            {t("deskLookApprove", lang)}
          </button>
        </div>
      </div>
      {!live && <p className="rounded-tile bg-tint-butter px-3.5 py-2.5 text-note font-extrabold">{t("deskLooksMarksOff", lang)}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <figure className="flex flex-col gap-2">
          <Shot src={shot.air} status={shot.status} alt={row.name} lang={lang} />
          <figcaption className="text-note font-extrabold text-dim">{t("deskLookFromAbove", lang)}</figcaption>
        </figure>
        <figure className="flex flex-col gap-2">
          <Shot src={shot.street} status={shot.status} alt={row.name} lang={lang} />
          <figcaption className="text-note font-extrabold text-dim">{t("deskLookEyeHeight", lang)}</figcaption>
        </figure>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-4">
          {writing && (
            <div className="surface flex flex-col gap-2 p-4">
              <label htmlFor="look-note" className="text-read font-extrabold">
                {t("deskLookNote", lang)}
              </label>
              <textarea id="look-note" rows={3} maxLength={LOOK_NOTE_MAX} value={note} placeholder={t("deskLookNotePlaceholder", lang)} onChange={(event) => setNote(event.target.value)} className="rounded-control border-2 border-lip bg-paper px-3 py-2.5 text-read font-bold" />
              <button type="button" disabled={!live || !note.trim()} onClick={() => decide("needs")} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
                {t("deskLookSaveNote", lang)}
              </button>
              {row.sinceNote && <p className="text-note font-extrabold text-dim">{t("deskLookSinceNote", lang)}</p>}
            </div>
          )}
          {row.changes.length > 0 && (
            <div className="surface flex flex-col gap-2 p-4">
              <h4 className="font-display text-name font-bold">{t("deskLookWhatChanged", lang)}</h4>
              <ul className="flex flex-col gap-1.5 text-read font-bold">
                {row.changes.map((change) => (
                  <li key={change.kind}>{tf(change.key, lang, change.vars)}</li>
                ))}
              </ul>
              <p className="text-xs font-bold text-dim">{t("deskLookSame", lang)}</p>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2 rounded-card bg-tint-sand p-4">
          <h4 className="font-display text-name font-bold">{t("deskLookChecks", lang)}</h4>
          {[
            ["deskLookCheckPlaces", checks.places],
            ["deskLookCheckRoles", checks.roles],
          ].map(([label, problems]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <span className="flex items-center gap-2 text-read font-extrabold">
                {problems.length ? <X aria-hidden="true" size={16} strokeWidth={3} /> : <Check aria-hidden="true" size={16} strokeWidth={3} />}
                {t(label, lang)}
              </span>
              {problems.map((problem) => (
                <span key={problem} className="text-xs font-bold text-dim">
                  {problem}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Looks({ desk }) {
  const { lang, looks } = desk;
  const [open, setOpen] = useState(null);
  const [show, setShow] = useState("all");
  const counts = lookCounts(looks);
  const row = open && looks.find((item) => item.id === open);
  if (row) return <LookDetail key={row.id + row.state} row={row} desk={desk} onBack={() => setOpen(null)} />;
  const waiting = looks.filter((item) => item.state !== "approved" && (show === "all" || show === item.state));
  const approved = looks.filter((item) => item.state === "approved");
  const copy = () => {
    const text = looksMessage(looks);
    if (!text) return toast(t("deskLookNothingToCopy", lang));
    copyText(text);
    toast(t("deskLookCopied", lang));
  };
  return (
    <DeskSection
      id="looks"
      title={t("deskLooks", lang)}
      sub={t("deskLooksSub", lang)}
      action={
        <button type="button" onClick={copy} className="btn btn-secondary mb-1 h-11 px-4 text-read">
          {t("deskLookCopy", lang)}
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {LOOK_STATES.map((state) => (
          <div key={state} className={cn("flex flex-col gap-0.5 rounded-card px-4 py-3", TINT[state])}>
            <span className="font-display text-key font-bold">{counts[state]}</span>
            <span className="text-note font-extrabold">{t(`deskLookTile_${state}`, lang)}</span>
          </div>
        ))}
      </div>
      <div role="group" aria-label={t("deskLooks", lang)} className="flex flex-wrap gap-2">
        {["all", "changed", "needs", "fresh"].map((id) => (
          <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className={cn("min-h-11 rounded-full border-2 px-4 text-note font-extrabold", show === id ? "border-ink bg-ink text-paper" : "border-lip bg-paper text-ink")}>
            {id === "all" ? t("deskLookShow_all", lang) : `${t(`deskLookState_${id}`, lang)} (${counts[id]})`}
          </button>
        ))}
      </div>
      {waiting.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col">
            <h3 className="font-display text-name font-bold">{t("deskLookWaiting", lang)}</h3>
            <span className="text-note font-bold text-dim">{t("deskLookWaitingSub", lang)}</span>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {waiting.map((item) => (
              <LookCard key={item.id} row={item} onOpen={setOpen} lang={lang} />
            ))}
          </ul>
        </div>
      )}
      {show === "all" && approved.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col">
            <h3 className="font-display text-name font-bold">{t("deskLookTile_approved", lang)}</h3>
            <span className="text-note font-bold text-dim">{t("deskLookApprovedSub", lang)}</span>
          </div>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {approved.map((item) => (
              <LookCard key={item.id} row={item} onOpen={setOpen} lang={lang} small />
            ))}
          </ul>
        </div>
      )}
      {!waiting.length && show !== "all" && <EmptyState>{t("deskDetailLooksDone", lang)}</EmptyState>}
    </DeskSection>
  );
}
