import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Shuffle } from "lucide-react";
import HallOfAces from "@/components/game/HallOfAces";
import TrophyCabinet from "@/components/game/TrophyCabinet";
import { BOSS_PAR } from "@/lib/world";
import { daysText, t } from "@/lib/i18n";
import { Slot, useSlot } from "@/lib/slots";
import { Business } from "./parts";
import { DeskTab, useWideScreen } from "@/design/desk";

// The Records Office: the player's unfinished papers (a citizen to choose, a sign-in to keep it), their numbers, their
// newest aces, the trophy cabinet (`cabinet`: every province, as worldState gives them), the passport, a new citizen
// (`onRechoose`), and the surveyor's office for the admin (`admin`).
//   unfinished   no citizen chosen yet; `previews` a few citizens to show as the passport photo, `name` the player's name
//   onSignIn     set when signing in would keep this passport (a guest, where accounts are on)
//   onGo         walks the player to another building, for an optional layer's business here
// Once the papers are stamped, an optional layer may raise something with the player here (slot "records.clerk");
// while it does, its key is the gold one. An optional layer may also keep a shelf here (slot "records.shelf"): the
// office then has two views, the player's record and the shelf, as tabs (Ministry Permits' bound volumes, milestone 7).
export default function RecordsOffice({ open, onClose, onGo, profile, aces, cabinet, admin, onRechoose, unfinished = false, previews = [], name = "", onSignIn = null, lang }) {
  const clerk = useSlot("records.clerk").length > 0 && !unfinished;
  // The gold key goes to the papers still to do (a citizen to choose) or to the Clerk's business; signing in is a backup,
  // offered last, so it never takes the gold from the passport (finding 5).
  const papers = unfinished || clerk;
  const wide = useWideScreen();
  const shelved = useSlot("records.shelf").length > 0 && !unfinished;
  const [view, setView] = useState("record");
  // Each visit opens on the player's record.
  useEffect(() => {
    if (!open) setView("record");
  }, [open]);
  const onShelf = shelved && view === "shelf";
  const tabs = shelved ? (
    <div role="tablist" aria-label={t("townRecordsTabs", lang)} className="flex gap-2">
      <DeskTab selected={!onShelf} onClick={() => setView("record")} testid="records-tab-record" controls="records-view" id="records-tab-record">
        {t("townRecordsTabRecord", lang)}
      </DeskTab>
      <DeskTab selected={onShelf} onClick={() => setView("shelf")} testid="records-tab-shelf" controls="records-view" id="records-tab-shelf">
        {t("townRecordsTabShelf", lang)}
      </DeskTab>
    </div>
  ) : null;
  const shelf = onShelf ? <Slot name="records.shelf" wide={wide} onClose={onClose} onBack={() => setView("record")} lang={lang} /> : null;
  // With the tabs, the view they switch is their panel.
  const panel = (body) => (shelved ? <div id="records-view" role="tabpanel" aria-labelledby={onShelf ? "records-tab-shelf" : "records-tab-record"} className="flex flex-col gap-4">{body}</div> : body);
  // The player's record: their numbers, their newest aces, the trophy cabinet. On a computer it is the office's own
  // thing, a card on the left, and the counter keeps the papers and the keys.
  const record = (
    <>
      <dl className="grid grid-cols-3 gap-2.5">
        {[
          [profile?.holes_played ?? 0, "statHoles"],
          [profile?.aces ?? 0, "statAces"],
          [daysText(profile?.best_streak ?? 0, lang), "statBest"],
        ].map(([value, label]) => (
          <div key={label} className="surface flex flex-col-reverse items-center gap-0.5 px-1.5 py-3 text-center">
            <dt className="text-xs font-extrabold text-dim">{t(label, lang)}</dt>
            <dd className="whitespace-nowrap font-display text-xl font-bold leading-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="hall-of-aces" className="flex flex-col gap-2">
        <h2 id="hall-of-aces" className="eyebrow">
          {t("hallOfAces", lang)}
        </h2>
        <HallOfAces aces={aces} limit={3} lang={lang} />
      </section>
      <TrophyCabinet provinces={cabinet} par={BOSS_PAR} lang={lang} />
    </>
  );
  return (
    <Business
      id="records"
      open={open}
      onClose={onClose}
      lang={lang}
      object={
        wide ? (
          <div className="flex w-[560px] max-w-full flex-col gap-4">
            {tabs}
            {panel(shelf || <div className="flex w-[560px] max-w-full flex-col gap-4 rounded-sheet bg-paper p-7 shadow-sheet">{record}</div>)}
          </div>
        ) : null
      }
    >
      {unfinished && <Papers previews={previews} name={name} onChoose={onRechoose} lang={lang} />}
      {clerk && <Slot name="records.clerk" onClose={onClose} onGo={onGo} lang={lang} />}
      {!wide && tabs}
      {!wide && panel(shelf || record)}
      <Link to="/passport" data-autofocus={papers ? undefined : true} className={papers ? "btn btn-secondary mb-1.5" : "btn btn-primary mb-1.5"}>
        {t("townRecordsGo", lang)}
      </Link>
      {!unfinished && (
        <button type="button" onClick={onRechoose} className="btn btn-secondary mb-1">
          {t("townRecordsCitizen", lang)}
        </button>
      )}
      {admin && (
        <Link to="/surveyor" className="btn btn-secondary mb-1">
          {t("townSurveyor", lang)}
        </Link>
      )}
      {onSignIn && <Backup onSignIn={onSignIn} wide={wide} lang={lang} />}
    </Business>
  );
}

// The papers still to do: a citizen to choose (a player who chose "Decide later" at the papers).
function Papers({ previews, name, onChoose, lang }) {
  const [shown, setShown] = useState(0);
  const preview = previews.length ? previews[shown % previews.length] : null;
  return (
    <section aria-labelledby="records-papers" className="flex flex-col gap-3 rounded-card bg-tint-butter p-4">
      <h2 id="records-papers" className="font-display text-head font-bold leading-tight">
        {t("townPapersTitle", lang)}
      </h2>
      {preview && (
        <div className="flex items-center gap-3 rounded-control bg-paper p-2.5">
          <span className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-tile bg-tint-blush">
            <img
              key={preview.id}
              src={`https://polyfork.dev/files/${preview.id}/renders/hero.png`}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
              onError={(event) => (event.currentTarget.style.visibility = "hidden")}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="eyebrow">{t("townPapersPhoto", lang)}</span>
            <span className="font-display text-name font-bold leading-tight [overflow-wrap:anywhere]">{name || preview.title}</span>
            <span className="text-note font-bold text-dim">{t("townPapersPhotoLine", lang)}</span>
          </span>
          {previews.length > 1 && (
            <button type="button" aria-label={t("townPapersAnother", lang)} title={t("townPapersAnother", lang)} onClick={() => setShown((n) => n + 1)} className="btn btn-icon shrink-0">
              <Shuffle aria-hidden="true" size={18} strokeWidth={2.6} />
            </button>
          )}
        </div>
      )}
      <p className="text-read font-bold">{t("townPapersCitizen", lang)}</p>
      {/* The photo shown here is the lineup's starting pick (the previews are the lineup's first three). */}
      <button type="button" data-autofocus onClick={() => onChoose(previews.length ? shown % previews.length : null)} className="btn btn-primary mb-1.5">
        {t("townPapersChoose", lang)}
      </button>
    </section>
  );
}

// Signing in, offered as a backup (finding 5; the owner approved the words 2026-11-19): last at the counter, after the
// Clerk, the permits window, the record and the keys, never as unfinished papers. Signing in stays optional, never
// required. On a computer it sits at the foot of the panel with its key beside the words.
function Backup({ onSignIn, wide, lang }) {
  return (
    <section aria-labelledby="records-backup" data-testid="records-backup" className={wide ? "flex items-center gap-3.5 rounded-card bg-tint-sand px-4 py-3.5" : "flex flex-col gap-2 rounded-card bg-tint-sand p-4"}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {!wide && <span className="eyebrow">{t("townBackupEyebrow", lang)}</span>}
        <h2 id="records-backup" className="m-0 text-read font-extrabold leading-snug">
          {t("townBackupTitle", lang)}
        </h2>
        <span className="text-note font-bold leading-snug text-dim">{t(wide ? "townBackupLineShort" : "townBackupLine", lang)}</span>
      </span>
      <button type="button" onClick={onSignIn} className={wide ? "btn btn-secondary shrink-0 px-5" : "btn btn-secondary mb-1 mt-1"}>
        {t("townPapersSignInKey", lang)}
      </button>
    </section>
  );
}
