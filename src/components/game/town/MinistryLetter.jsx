import { useState } from "react";
import { GENERATOR_VERSION } from "@/game/version";
import { townKeepers } from "@/people/registry";
import { useSpokenLine } from "@/lib/voices";
import { speak } from "@/dialogue/engine";
import { browserName, lastHole } from "@/lib/last-hole";
import { t, tf } from "@/lib/i18n";
import { updateSave } from "@/lib/player-store";
import { LETTER_KINDS, MAX_LETTER_CHARS, cleanLetterText, letterProblem, withLetter } from "@/lib/save";
import { cn } from "@/lib/utils";
import { Crest, Envelope } from "@/components/game/post/paper";
import { renderName } from "@/lib/names";
import { guestLetterProblem, guestLettersOpen, guestRecord, postGuestLetter } from "@/lib/guest-letters";

// A letter to the Ministry (docs/owners-desk.md, 2b): a kind and a few lines. A signed-in player's is kept in their own
// save, which reaches the owner's desk with the account copy. A guest's save never leaves the device, so during the beta
// (until November 30, Pacific time) a guest's letter is posted on its own instead (src/lib/guest-letters.js); from
// December 1 a guest is asked to sign in, and the form says so rather than taking a letter nobody will read.

// What a bug letter carries by itself. Nothing personal.
export function letterContext(settings) {
  const hole = lastHole();
  return { screen: hole?.mode ? `play:${hole.mode}` : "town", version: GENERATOR_VERSION, graphics: settings?.graphics || "auto", browser: browserName(typeof navigator === "undefined" ? "" : navigator.userAgent) };
}

const keeperLine = (lang) => {
  const person = townKeepers().find((entry) => entry.key === "keeper:post");
  return speak({ person, tags: new Set(), offers: [{ id: "letter", to: "keeper:post", key: "letterKeeperReply" }], translate: (key) => t(key, lang) });
};

export default function MinistryLetter({ save, settings, signedIn, onSignIn, onDone, lang }) {
  const [kind, setKind] = useState("bug");
  const [text, setText] = useState("");
  const [posted, setPosted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const guest = !signedIn;

  if (guest && !guestLettersOpen()) {
    return (
      <div className="flex flex-col gap-3">
        <p className="surface px-4 py-3 text-read font-extrabold leading-snug">{t("letterSignInLine", lang)}</p>
        <button type="button" data-autofocus onClick={onSignIn} className="btn btn-primary mb-1.5">
          {t("letterSignIn", lang)}
        </button>
        <button type="button" onClick={onDone} className="btn btn-secondary mb-1">
          {t("letterNotNow", lang)}
        </button>
      </div>
    );
  }

  if (posted) {
    return <Posted lang={lang} onAnother={() => { setPosted(false); setText(""); }} />;
  }

  const problem = guest ? guestLetterProblem({ kind, text }, guestRecord()) : letterProblem(save, { kind, text });
  const hole = lastHole();
  const left = MAX_LETTER_CHARS - [...cleanLetterText(text)].length;
  const signature = renderName(save?.name) || t("gazetteAnonymous", lang);
  const post = async () => {
    if (problem || sending) return;
    const letter = { kind, text, ...(kind === "bug" ? { context: letterContext(settings) } : {}), ...(kind === "hole" && hole ? { layout: hole.layout } : {}) };
    if (!guest) {
      updateSave((current) => withLetter(current, letter));
      setPosted(true);
      return;
    }
    setSending(true);
    setFailed(false);
    const sent = await postGuestLetter(letter);
    setSending(false);
    if (sent) setPosted(true);
    else setFailed(true);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Written on the Ministry's letterhead (docs/paper-look.md). */}
      <div className="flex flex-col gap-2.5 rounded-paper bg-letter px-4 pb-3.5 pt-4 text-ink shadow-paper-lift">
        <header className="flex items-center gap-2.5 border-b-2 border-ink pb-2.5">
          <Crest />
          <div className="flex flex-col">
            <span className="font-news text-label font-extrabold uppercase leading-tight tracking-[0.08em]">{t("letterheadName", lang)}</span>
            <span className="font-news text-note italic">{t("letterheadDept", lang)}</span>
          </div>
        </header>
        <p className="text-note font-bold text-dim">{t("letterIntro", lang)}</p>
        {guest && <p className="rounded-tile bg-tint-sky px-3 py-2 text-note font-extrabold">{t("letterGuestNote", lang)}</p>}
        <fieldset className="flex flex-col">
          <legend className="text-note font-extrabold">
            <span aria-hidden="true">{t("letterRe", lang)}</span>
            <span className="sr-only">{t("letterKind", lang)}</span>
          </legend>
          <div className="grid grid-cols-2 gap-x-2">
            {LETTER_KINDS.map((id) => (
              <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className="flex min-h-11 items-center gap-2 text-left text-read font-extrabold">
                <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-ink">
                  {kind === id && <span className="h-2.5 w-2.5 rounded-full bg-ink" />}
                </span>
                {t(`letterKind_${id}`, lang)}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1">
          <span className="sr-only">{t("letterBody", lang)}</span>
          <textarea
            data-autofocus
            className="ruled selectable h-[168px] resize-none bg-transparent px-0.5 font-hand text-key font-semibold text-pen outline-none placeholder:text-pen/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            maxLength={MAX_LETTER_CHARS * 2}
            placeholder={t("letterPlaceholder", lang)}
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-describedby="letter-left"
          />
        </label>
        <div className="flex items-end justify-between gap-2">
          <span id="letter-left" className={cn("text-fine font-bold", left < 0 ? "text-pop-deep" : "text-dim")}>{tf("letterLeft", lang, { n: Math.max(0, left) })}</span>
          <span className="flex min-w-0 flex-col items-end">
            <span className="font-news text-note italic">{t("letterSignOff", lang)}</span>
            <span className="max-w-full truncate font-hand text-key font-bold leading-none text-pen">{signature}</span>
          </span>
        </div>
        {kind === "bug" && <p className="text-note font-bold text-dim">{t("letterBugNote", lang)}</p>}
        {kind === "hole" && <p className="text-note font-bold text-dim">{t(hole ? "letterAboutHole" : "letterNoHole", lang)}</p>}
      </div>
      {problem === "today" && <p role="status" className="rounded-tile bg-tint-butter px-3 py-2 text-sm font-extrabold">{t("letterToday", lang)}</p>}
      {failed && <p role="alert" className="rounded-tile bg-tint-butter px-3 py-2 text-sm font-extrabold">{t("letterFailed", lang)}</p>}
      <button type="button" disabled={Boolean(problem) || sending} aria-busy={sending || undefined} onClick={post} className="btn btn-primary mb-1.5">
        {t(sending ? "letterPosting" : "letterSend", lang)}
      </button>
      <button type="button" onClick={onDone} className="btn btn-secondary mb-1">
        {t("letterNotNow", lang)}
      </button>
    </div>
  );
}

// The letter posted: the envelope stamped, and the Post Office keeper's reply, said in their voice (src/lib/voices.js).
// The reply is chosen once, as the letter lands, so a re-render never says a different one.
function Posted({ lang, onAnother }) {
  const [said] = useState(() => keeperLine(lang));
  useSpokenLine(said?.text, said ? "keeper:post" : null, { reveal: false });
  return (
      <div className="flex flex-col gap-4 py-1" role="status">
        {/* The letter, in its envelope, stamped as received. */}
        <Envelope className="mx-2 mt-1 -rotate-2">
          <div className="flex min-h-[112px] items-center justify-between gap-3 pl-2">
            <div className="flex flex-col">
              <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("letterTo", lang)}</span>
              <span className="whitespace-nowrap font-news text-name font-extrabold">{t("letterheadName", lang)}</span>
              <span className="font-news text-read italic">{t("postPostmark", lang)}</span>
            </div>
            <p data-testid="ministry-stamp" className="-rotate-12 rounded-tile border-[3px] border-pop-deep px-2.5 py-1.5 text-center font-display text-read font-bold uppercase leading-tight text-pop-deep">
              {t("letterStamp", lang)}
            </p>
          </div>
        </Envelope>
        {said && (
          <p className="surface w-full px-4 py-3 text-left font-body text-base">
            <span className="block font-display text-sm font-bold">{said.name}</span>
            {said.text}
          </p>
        )}
        <button type="button" data-autofocus onClick={onAnother} className="btn btn-secondary mb-1 w-full">
          {t("letterAnother", lang)}
        </button>
      </div>
    );
}
