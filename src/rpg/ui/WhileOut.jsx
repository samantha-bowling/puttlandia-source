import { Check } from "lucide-react";
import { hashString } from "@/game/rng";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Coming home (docs/home.md 6.3 and 6.4; built 2026-11-28): the note left on the hall table when a friend called while
// the player was out (src/rpg/visits.js, missedVisits), on the old "While you were out" message pad: who called, the
// boxes ticked, and a dealt message in pen. And after a week or more away, the Ministry's one line (src/rpg/homecoming.js).
// Both are only to read: a tap puts them away, and nothing is given or lost either way.

export const WHILE_OUT_LINES = 6;

// The message for a missed call: dealt from who called and when, the same on every device.
export function whileOutLine(visit) {
  return `whileOutLine_${1 + (hashString(`${visit.key}|${visit.day}|${visit.from}`) % WHILE_OUT_LINES)}`;
}

function Ticked({ children }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className="flex h-4 w-4 shrink-0 items-center justify-center rounded-paper border-2 border-pen bg-white">
        <Check size={12} strokeWidth={3.4} className="text-pen" />
      </span>
      <span className="text-note font-extrabold uppercase tracking-[0.06em]">{children}</span>
    </span>
  );
}

// `visits`: [{ key, day, from }] (the latest first); `nameOf(key)` the caller's name; `onDone` puts the slip away.
export function WhileOutSlip({ visits, nameOf, onDone, lang, className }) {
  if (!visits?.length) return null;
  const names = visits.map((visit) => nameOf(visit.key));
  const who = names.length > 1 ? tf("whileOutTwo", lang, { a: names[0], b: names[1] }) : names[0];
  return (
    <button
      type="button"
      onClick={onDone}
      data-testid="while-out"
      aria-label={`${t("whileOutTitle", lang)}. ${tf("whileOutCalled", lang, { name: who })}. ${t(whileOutLine(visits[0]), lang)} ${t("whileOutPutAway", lang)}`}
      className={cn("pointer-events-auto flex w-full max-w-sm rotate-[-1.2deg] flex-col overflow-hidden rounded-paper bg-letter text-left text-ink shadow-paper", className)}
    >
      <span className="bg-pop-deep px-4 py-1 font-news text-note font-extrabold uppercase tracking-[0.16em] text-white">{t("whileOutTitle", lang)}</span>
      <span className="flex flex-col gap-1.5 px-4 pb-3 pt-2">
        <span className="flex items-baseline gap-2 border-b-2 border-dashed border-ruled pb-0.5">
          <span className="shrink-0 text-note font-extrabold uppercase tracking-[0.06em] text-dim">{t("whileOutFrom", lang)}</span>
          <span className="min-w-0 truncate font-hand text-speech text-pen">{who}</span>
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Ticked>{t("whileOutCalledBy", lang)}</Ticked>
          <Ticked>{t("whileOutAgain", lang)}</Ticked>
        </span>
        <span className="font-hand text-speech leading-snug text-pen">{t(whileOutLine(visits[0]), lang)}</span>
      </span>
    </button>
  );
}

// The Ministry's line after a long time away.
export function KeptItself({ onDone, lang }) {
  return (
    <button type="button" onClick={onDone} data-testid="kept-itself" className="pointer-events-auto w-full max-w-sm -rotate-1 rounded-paper bg-letter px-4 py-3 text-left font-news text-speech italic leading-snug text-ink shadow-paper">
      {t("homeKeptItself", lang)}
    </button>
  );
}
