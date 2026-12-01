import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { t, tf } from "@/lib/i18n";
import { writesAccount } from "@/lib/data-mode";
import { MailOpen } from "lucide-react";
import { EnvelopeStack } from "@/components/game/post/paper";
import { CountBadge } from "@/design/primitives";
import { Slot, useSlot } from "@/lib/slots";
import { Business } from "./parts";
import { ExplainedKey, useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";
import MinistryLetter from "./MinistryLetter";

// The Post Office: challenges received and not yet played (`waiting`), a duel to send, and letters to the Ministry.
// `onGo(building)` walks the player to another building, for anything an optional layer posts here.
// `write`: open straight on the letter (asked for from the beta card or Settings); `onWritten` hears it was taken.
export default function PostOffice({ open, write = false, onWritten, onClose, onGo, waiting, save, settings, signedIn, onSignIn, lang }) {
  const [writing, setWriting] = useState(false);
  // An optional layer's post can take the gold key while it shows a main action of its own (Ministry Permits' fold,
  // mobile review R6): one gold key on the counter at a time, so "Open the post" then draws white.
  const [layerGold, setLayerGold] = useState(false);
  // ...and can give the keeper a line for the counter slip (the Courier with the day's round).
  const [layerSlip, setLayerSlip] = useState(null);
  useEffect(() => {
    if (!open) setWriting(false);
    else if (write && writesAccount()) {
      setWriting(true);
      onWritten?.();
    }
  }, [open, write, onWritten]);
  const wide = useWideScreen();
  // Where the player stands, with the post itself: a stack of envelopes and their count while any wait.
  const standing = (
    <div className="surface flex items-center gap-3.5 px-4 py-3 text-left">
      {waiting > 0 ? (
        <span className="relative shrink-0">
          <EnvelopeStack />
          <CountBadge aria-hidden="true" className="absolute -right-1 -top-1.5">
            {waiting}
          </CountBadge>
        </span>
      ) : (
        <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-tile bg-tint-sky">
          <MailOpen size={26} strokeWidth={2.2} />
        </span>
      )}
      <span className="flex flex-col">
        <span className="text-read font-extrabold leading-snug">{waiting > 0 ? tf(waiting === 1 ? "menuWaitingOne" : "menuWaiting", lang, { n: waiting }) : t("townPostNone", lang)}</span>
        <span className="text-note font-bold text-dim">{t(waiting > 0 ? "townPostWaitingLine" : "townPostNoneLine", lang)}</span>
      </span>
    </div>
  );
  // A key in two lines on a phone (its label, then what it does), one with a tooltip on a computer.
  const twoLines = (line) => (line ? "h-auto min-h-16 flex-col gap-0 py-2" : "");
  return (
    <Business id="post" open={open} onClose={onClose} lang={lang} slip={writing ? null : layerSlip} object={wide && !writing ? <Pigeonholes waiting={waiting} standing={standing} lang={lang} /> : null}>
      {writing ? (
        <MinistryLetter save={save} settings={settings} signedIn={signedIn} onSignIn={onSignIn} onDone={() => setWriting(false)} lang={lang} />
      ) : (
        <>
          {/* Post from an optional layer, on top of the pile (slot "post.letters"). */}
          <Slot name="post.letters" onClose={onClose} onGo={onGo} onGold={setLayerGold} onSlip={setLayerSlip} lang={lang} />
          {!wide && standing}
          <ExplainedKey line={t("postKeyOpenLine", lang)}>
            {(line) => (
              <Link to="/friends" data-autofocus={layerGold ? undefined : true} className={cn("btn mb-1.5", layerGold ? "btn-secondary" : "btn-primary", twoLines(line))}>
                {t("townPostGo", lang)}
                {line}
              </Link>
            )}
          </ExplainedKey>
          <ExplainedKey line={t("postKeyDuelLine", lang)}>
            {(line) => (
              <Link to="/play" search={{ mode: "duel" }} className={cn("btn btn-secondary mb-1", twoLines(line))}>
                {t("townPostDuel", lang)}
                {line}
              </Link>
            )}
          </ExplainedKey>
          {/* A letter travels in the account copy: with the account switched off it could never arrive. */}
          {writesAccount() && (
            <ExplainedKey line={t("postKeyWriteLine", lang)}>
              {(line) => (
                <button type="button" onClick={() => setWriting(true)} className={cn("btn btn-secondary mb-1", twoLines(line))}>
                  {t("letterWrite", lang)}
                  {line}
                </button>
              )}
            </ExplainedKey>
          )}
          {/* How often the game changes, posted by the counter (owner, 2026-11-16: quarterly updates). */}
          <div data-testid="post-schedule" className="rounded-paper border-t-[5px] border-airmail bg-letter px-3.5 py-2.5 text-left shadow-paper-lift">
            <p className="text-fine font-extrabold uppercase tracking-[0.1em] text-pen">{t("updateScheduleTitle", lang)}</p>
            <p className="mt-0.5 text-note font-bold leading-snug">{t("updateScheduleLine", lang)}</p>
          </div>
        </>
      )}
    </Business>
  );
}

// The Post Office's own thing on a computer: the wall of pigeonholes, the player's ringed in gold with their post in it,
// and under it where they stand. When an optional layer lays post on the counter (slot "post.counter": Ministry Permits'
// postcards and parts) the wall is two rows of six, lower, so the counter's post fits beside the desk's panel without the
// whole desk running off the screen (Sam, 2026-11-30); the same twelve holes, the player's still sixth.
function Pigeonholes({ waiting, standing, lang }) {
  const laden = useSlot("post.counter").length > 0;
  return (
    <div className="flex w-[540px] max-w-full flex-col gap-4">
      <div aria-hidden="true" className={cn("grid gap-2.5 rounded-card bg-[#8A5A32] shadow-sheet", laden ? "grid-cols-6 p-3" : "grid-cols-4 p-4")}>
        {Array.from({ length: 12 }, (_, index) => {
          const mine = index === 5;
          return (
            <div key={index} className={cn("relative flex items-end justify-center rounded-paper bg-[#5C3A20] pb-1 shadow-[inset_0_6px_10px_rgba(0,0,0,0.45)]", laden ? "h-12" : "h-16", mine && "ring-[3px] ring-gold")}>
              {mine && waiting > 0 && (
                <span className={cn("absolute inset-x-2 top-2 -rotate-3", laden ? "h-5" : "h-7", "rounded-paper bg-letter shadow-paper-lift")} />
              )}
              {mine && <span className="relative rounded-paper bg-[#E9D9B4] px-2 text-fine font-extrabold text-ink">{t("postYours", lang)}</span>}
            </div>
          );
        })}
      </div>
      {standing}
      {/* A layer's post laid on the counter, on a computer (Ministry Permits' monthly parts and postcards, milestone 7). */}
      <Slot name="post.counter" lang={lang} />
    </div>
  );
}
