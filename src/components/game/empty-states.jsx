import { Send } from "lucide-react";
import { t } from "@/lib/i18n";

// Golf's empty states (UI pass, round 5, the owner 2026-11-18): each shows the thing that will fill it, empty, in the
// game's own look (none of these is paper). The words are the screens' own.

// Today's board before anyone has played: its places blank, headed by the day's hole, and (`you`) the player's row
// waiting. A picture only: the screen says the same in words (the not-played line), so screen readers skip it.
export function BlankBoard({ heading, you = true, lang }) {
  return (
    <div data-testid="board-blank" aria-hidden="true" className="overflow-hidden rounded-card bg-white shadow-lip">
      <p className="m-0 bg-ink px-4 py-2.5 text-fine font-extrabold uppercase tracking-[0.08em] text-white">{heading}</p>
      <ol className="m-0 list-none p-0">
        {[1, 2, 3].map((n) => (
          <li key={n} className="grid grid-cols-[28px_minmax(0,1fr)_40px] items-center gap-2 border-t border-tint-sand px-4 py-3 text-read font-bold">
            <span className="tabular-nums text-dim">{n}</span>
            <span className="border-t-2 border-dashed border-dash" />
            <span className="text-right text-dim">-</span>
          </li>
        ))}
      </ol>
      {you && (
        <p className="m-0 flex items-center justify-between gap-3 border-t border-tint-sand bg-tint-butter px-4 py-3 text-read font-extrabold">
          <span>{t("ranksYou", lang)}</span>
          <span className="text-note">{t("ranksNotYet", lang)}</span>
        </p>
      )}
    </div>
  );
}

// An invitation in a card: a tile, the line, and its key under it.
export function InviteCard({ children, action }) {
  return (
    <div className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-lip">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-tile bg-tint-sky">
          <Send size={22} strokeWidth={2.6} />
        </span>
        <p className="m-0 text-read font-bold leading-snug">{children}</p>
      </div>
      {action && <div className="flex">{action}</div>}
    </div>
  );
}

// The rack where challenges land: three postcard outlines, empty.
export function ChallengeRack({ children }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-white px-4 pb-5 pt-4 text-center shadow-lip">
      <span aria-hidden="true" className="relative block h-[112px] w-full max-w-[280px]">
        {[
          ["-translate-x-[80%] -rotate-[7deg]", "top-2.5"],
          ["-translate-x-1/2 rotate-2", "top-1"],
          ["-translate-x-[20%] rotate-[9deg]", "top-3.5"],
        ].map(([turn, top]) => (
          <span key={turn} className={`absolute left-1/2 ${top} h-[88px] w-[138px] ${turn} rounded-paper border-[2.5px] border-dashed border-dash`}>
            <span className="absolute right-2 top-2 h-6 w-5 rounded-paper border-2 border-dashed border-dash" />
          </span>
        ))}
      </span>
      <p className="m-0 text-read font-bold leading-snug">{children}</p>
    </div>
  );
}
