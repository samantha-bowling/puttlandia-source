import { useEffect, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { MessageCircle, X } from "lucide-react";
import { Sheet } from "@/components/game/ui";
import { useWideScreen } from "@/design/desk";
import { t, tf } from "@/lib/i18n";
import { updateSave } from "@/lib/player-store";
import { letterProblem, withLetter } from "@/lib/save";
import { guestLetterProblem, guestLettersOpen, guestRecord, postGuestLetter } from "@/lib/guest-letters";
import { HOLE_NOTE_TAGS, MAX_NOTE_CHARS, holeNoteLetter } from "@/lib/hole-note";
import { cn } from "@/lib/utils";

// The Feedback tab on a round's result (owner, 2026-11-17): always folded away in the corner, so the card stays the
// size it was.
// What is sent is a letter about this hole (src/lib/hole-note.js), by the road and under the limits of any letter.
export function HoleNoteTab({ hole, save, signedIn, onSignIn, lang, className }) {
  const wide = useWideScreen();
  const [open, setOpen] = useState(false);
  if (!hole?.layout) return null;
  const form = (titled) => <HoleNoteForm hole={hole} save={save} signedIn={signedIn} onSignIn={onSignIn} onDone={() => setOpen(false)} titled={titled} lang={lang} />;
  // On a phone a round key (the title it sits beside has no room for a label); on a computer the labelled tab.
  const trigger = (
    <button
      type="button"
      data-testid="hole-note-tab"
      aria-label={wide ? undefined : t("noteTab", lang)}
      aria-expanded={open}
      onClick={wide ? undefined : () => setOpen(true)}
      className={cn("btn h-11 rounded-full bg-ink text-note font-extrabold text-gold", wide ? "gap-1.5 px-3.5" : "w-11")}
    >
      <MessageCircle aria-hidden="true" size={wide ? 15 : 19} strokeWidth={2.8} />
      {wide && t("noteTab", lang)}
    </button>
  );
  // On a computer a card beside the tab (a Radix popover: drawn over the page, so the result's card and dialog do not
  // clip it, and it takes clicks inside the result's dialog); on a phone a sheet, where the keyboard has room.
  if (wide) {
    return (
      <div className={className}>
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger asChild>{trigger}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              side="bottom"
              sideOffset={8}
              collisionPadding={12}
              aria-label={t("noteTitle", lang)}
              className="relative z-dialog w-[340px] rounded-card bg-white p-4 text-left text-ink shadow-sheet outline-none ring-2 ring-ink"
            >
              <Popover.Close aria-label={t("close", lang)} className="btn absolute right-2 top-2 h-11 w-11 rounded-full text-dim">
                <X aria-hidden="true" size={18} strokeWidth={2.8} />
              </Popover.Close>
              {form(true)}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    );
  }
  return (
    <div className={className}>
      {trigger}
      <Sheet open={open} onOpenChange={setOpen} title={t("noteTitle", lang)} lang={lang}>
        {form(false)}
      </Sheet>
    </div>
  );
}

function HoleNoteForm({ hole, save, signedIn, onSignIn, onDone, titled = true, lang }) {
  const [tags, setTags] = useState([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const closing = useRef(0);
  useEffect(() => () => window.clearTimeout(closing.current), []);
  const guest = !signedIn;
  const translate = (key) => t(key, lang);
  const letter = holeNoteLetter({ tags, note, layout: hole.layout }, translate);

  if (guest && !guestLettersOpen()) {
    return (
      <div className="flex flex-col gap-3">
        {titled && <p className="pr-10 font-display text-name font-bold leading-tight">{t("noteTitle", lang)}</p>}
        <p className="text-read font-bold">{t("letterSignInLine", lang)}</p>
        <button type="button" onClick={onSignIn} className="btn btn-primary mb-1">
          {t("letterSignIn", lang)}
        </button>
      </div>
    );
  }
  if (sent) {
    return (
      <p role="status" data-testid="hole-note-sent" className="py-2 text-center font-news text-speech italic">
        {t("noteSent", lang)}
      </p>
    );
  }

  const problem = !letter ? "empty" : guest ? guestLetterProblem(letter, guestRecord()) : letterProblem(save, letter);
  const left = MAX_NOTE_CHARS - [...note].length;
  const send = async () => {
    if (problem || sending) return;
    if (guest) {
      setSending(true);
      setFailed(false);
      const ok = await postGuestLetter(letter);
      setSending(false);
      if (!ok) {
        setFailed(true);
        return;
      }
    } else {
      updateSave((current) => withLetter(current, letter));
    }
    setSent(true);
    closing.current = window.setTimeout(onDone, 1400);
  };

  return (
    <div className="flex flex-col gap-3">
      {titled && <p className="pr-10 font-display text-name font-bold leading-tight">{t("noteTitle", lang)}</p>}
      <div role="group" aria-label={t("noteTagsLabel", lang)} className="flex flex-wrap gap-2">
        {HOLE_NOTE_TAGS.map(([id, key]) => {
          const on = tags.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => setTags((was) => (on ? was.filter((tag) => tag !== id) : [...was, id]))}
              className={cn("btn mb-1 h-11 rounded-full px-3.5 text-note font-extrabold", on ? "bg-tint-mint shadow-lip-mint" : "bg-tint-sand shadow-lip")}
            >
              {t(key, lang)}
            </button>
          );
        })}
      </div>
      <label className="flex flex-col gap-1">
        <span className="sr-only">{t("notePlaceholder", lang)}</span>
        <textarea
          data-testid="hole-note-text"
          value={note}
          maxLength={MAX_NOTE_CHARS}
          rows={3}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t("notePlaceholder", lang)}
          className="w-full resize-none rounded-control border-2 border-ink/15 bg-white px-3 py-2 text-read font-bold placeholder:text-dim focus:border-ink focus:outline-none"
        />
        <span className="self-end text-note font-bold text-dim">{tf("letterLeft", lang, { n: left })}</span>
      </label>
      {problem === "today" && <p className="text-note font-bold text-dim">{t("letterToday", lang)}</p>}
      {failed && <p className="text-note font-bold text-dim">{t("letterFailed", lang)}</p>}
      {guest && <p className="text-note font-bold text-dim">{t("noteGuestLine", lang)}</p>}
      <button type="button" data-testid="hole-note-send" disabled={Boolean(problem) || sending} aria-busy={sending || undefined} onClick={send} className="btn btn-primary mb-1">
        {t(sending ? "letterPosting" : "noteSend", lang)}
      </button>
    </div>
  );
}
