import { Link } from "@tanstack/react-router";
import { BookOpen, Mail } from "lucide-react";
import { Sheet } from "@/components/game/ui";
import { writesAccount } from "@/lib/data-mode";
import { guestLettersOpen } from "@/lib/guest-letters";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The beta (src/lib/beta.js): a rubber stamp hung off the tagline on the main menu, and the card it opens, which says
// what beta means and where feedback goes: a letter to the Ministry, written at the Post Office. While guests may post
// (until November 30, Pacific time; src/lib/guest-letters.js) the card says so, and that from December 1 a letter
// needs a sign-in.

export function BetaStamp({ onOpen, lang, className }) {
  return (
    <button type="button" aria-label={t("betaStampLabel", lang)} data-testid="beta-stamp" onClick={onOpen} className={cn("pointer-events-auto flex h-12 w-[76px] items-center justify-center", className)}>
      <span aria-hidden="true" className="-rotate-[9deg] rounded-paper border-[2.5px] border-pop-deep bg-paper px-[9px] pb-0.5 pt-[3px] font-display text-label font-bold uppercase leading-tight tracking-[2px] text-pop-deep shadow-lip">
        {t("betaStamp", lang)}
      </span>
    </button>
  );
}

export function betaNote(signedIn, now = Date.now()) {
  if (signedIn) return "betaSignedNote";
  return guestLettersOpen(now) ? "betaGuestNote" : "betaClosedNote";
}

export default function BetaCard({ open, onOpenChange, signedIn, lang }) {
  const letters = writesAccount();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("betaTitle", lang)} hideTitle lang={lang} className="gap-3.5 pb-2 text-center">
      <p aria-hidden="true" className="mx-auto -rotate-[9deg] rounded-paper border-[3px] border-pop-deep px-3 pb-[3px] pt-1 font-display text-head font-bold uppercase leading-tight tracking-[3px] text-pop-deep">
        {t("betaStamp", lang)}
      </p>
      <p aria-hidden="true" className="font-display text-title font-bold leading-[1.1]">
        {t("betaTitle", lang)}
      </p>
      <p className="text-read font-extrabold leading-snug">{t("betaLine", lang)}</p>
      {letters && (
        <>
          <p className="text-note font-bold text-dim">{t("betaAsk", lang)}</p>
          <Link to="/town" search={{ letter: 1 }} data-autofocus data-testid="beta-write" onClick={() => onOpenChange(false)} className="btn btn-primary mb-1.5 gap-2.5">
            <Mail aria-hidden="true" size={24} strokeWidth={2.6} />
            {t("letterWrite", lang)}
          </Link>
          <p data-testid="beta-note" className="text-xs font-extrabold text-dim">
            {t(betaNote(signedIn), lang)}
          </p>
        </>
      )}
      <Link to="/handbook" data-testid="beta-handbook" onClick={() => onOpenChange(false)} className="flex h-12 items-center justify-center gap-2 font-display text-lg font-semibold underline underline-offset-4">
        <BookOpen aria-hidden="true" size={20} strokeWidth={2.6} />
        {t("setHandbook", lang)}
      </Link>
      <button type="button" {...(letters ? {} : { "data-autofocus": true })} onClick={() => onOpenChange(false)} className="h-12 font-display text-lg font-semibold">
        {t("betaCarryOn", lang)}
      </button>
    </Sheet>
  );
}
