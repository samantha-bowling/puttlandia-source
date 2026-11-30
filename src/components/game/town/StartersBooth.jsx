import { Link } from "@tanstack/react-router";
import { TWIST_ICONS } from "@/weather/twists";
import { GameIcon } from "@/components/game/icons";
import { strokesText, t, tf } from "@/lib/i18n";
import { nextQuickNumber } from "@/lib/quick-play";
import { Check } from "lucide-react";
import { Business } from "./parts";
import { useWideScreen } from "@/design/desk";
import { cn } from "@/lib/utils";

// The Starter's Booth: today's hole (`played` is today's result, or none; `hole` is today's hole once made),
// today's event, and a quick hole of the player's own. `issue` numbers the ticket (the Gazette's issue for today).
export default function StartersBooth({ open, onClose, played, hole, event, issue, lang }) {
  const wide = useWideScreen();
  // Today's hole as a ticket (docs/paper-look.md): admit one, the hole and the day's event, and the stub with the par
  // and the ticket's number, which is the Gazette's issue number for the day. Full size and tilted on a computer.
  const ticket = (
    <div className={cn("relative flex rounded-tile bg-letter text-left", wide ? "w-[560px] max-w-full -rotate-2 shadow-sheet" : "shadow-lip")}>
      <div className={cn("flex min-w-0 flex-1 flex-col", wide ? "gap-2 p-7" : "gap-1 py-3 pl-4 pr-3")}>
        <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-dim">{t("boothAdmit", lang)}</span>
        <span className="flex items-center gap-1.5">
          {played && <Check aria-hidden="true" size={18} strokeWidth={3.2} className="shrink-0 text-turf-dark" />}
          <span className={cn("font-display font-bold leading-tight", wide ? "text-page" : "text-name")}>{played ? tf("menuDoneLine", lang, { strokes: strokesText(played.best, lang) }) : hole ? hole.title : " "}</span>
        </span>
        {played && <span className="text-note font-bold text-dim">{t("menuDoneSub", lang)}</span>}
        <p className="mt-1 flex items-center gap-1.5 self-start rounded-tile bg-tint-butter px-2.5 py-1 text-note font-extrabold leading-tight">
          <GameIcon name={event.icon} size={15} className="shrink-0" />
          <span>
            {event.short}: {event.perk}
          </span>
        </p>
        {hole?.weather?.twist && (
          // The day's weather on the day's hole (version 4): what it does, plainly.
          <p className="flex items-center gap-1.5 self-start rounded-tile bg-tint-sky px-2.5 py-1 text-note font-extrabold leading-tight">
            <GameIcon name={TWIST_ICONS[hole.weather.twist]} size={15} className="shrink-0" />
            <span>{t(`twist_${hole.weather.twist}`, lang)}</span>
          </p>
        )}
      </div>
      <span aria-hidden="true" className="my-2.5 border-l-[2.5px] border-dashed border-lip" />
      <div className={cn("flex shrink-0 flex-col items-center justify-center gap-0.5 px-1 text-center", wide ? "w-[150px]" : "w-[72px]")}>
        {hole && (
          <>
            <span className="text-fine font-extrabold uppercase text-dim">{t("boothPar", lang)}</span>
            <span className={cn("font-display font-bold leading-none", wide ? "text-5xl" : "text-page")}>{hole.par}</span>
          </>
        )}
        <span className="text-fine font-extrabold text-dim">{tf("boothTicketNo", lang, { n: String(issue).padStart(4, "0") })}</span>
      </div>
      {/* The notches where the stub tears off (on a phone, where they are cut from the dialog's paper). */}
      {!wide && (
        <>
          <span aria-hidden="true" className="absolute -top-2 right-[66px] h-4 w-4 rounded-full bg-paper" />
          <span aria-hidden="true" className="absolute -bottom-2 right-[66px] h-4 w-4 rounded-full bg-paper" />
        </>
      )}
    </div>
  );
  return (
    <Business id="booth" open={open} onClose={onClose} lang={lang} object={wide ? ticket : null}>
      {!wide && ticket}
      <Link to="/play" search={{ mode: "daily" }} data-autofocus className="btn btn-primary mb-1.5">
        {t(played ? "menuAgain" : "menuPlay", lang)}
      </Link>
      {/* Any time the player just wants to putt: a fresh hole of their own (src/lib/quick-play.js). */}
      <Link to="/play" search={{ mode: "quick", n: open ? nextQuickNumber() : 1 }} className="btn btn-secondary mb-1">
        {t("boothQuick", lang)}
      </Link>
    </Business>
  );
}
