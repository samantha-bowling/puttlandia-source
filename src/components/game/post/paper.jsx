import { Flag } from "lucide-react";
import { cn } from "@/lib/utils";

// The Post Office's paper (docs/paper-look.md): airmail envelopes, a postcard, stamps and postmarks. Colours are the
// paper tokens in src/design/tokens.js; `.airmail` and `.stamp` are in src/index.css.

// An airmail envelope: striped edge, letter paper inside. `children` is what is written on it.
export function Envelope({ className, children }) {
  return (
    <div className={cn("airmail rounded-paper p-[5px] shadow-paper", className)}>
      <div className="relative flex flex-col gap-2.5 rounded-paper bg-letter p-3.5 text-ink">{children}</div>
    </div>
  );
}

// A stamp: a small label and a big number or icon, with a perforated edge drawn inside its colour.
export function Stamp({ label, children, tone = "gold", className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "stamp flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5 text-ink",
        tone === "gold" ? "bg-gold" : "bg-airmail",
        className
      )}
    >
      {label && <span className="text-fine font-extrabold uppercase leading-none">{label}</span>}
      <span className="font-display text-key font-bold leading-none">{children}</span>
    </span>
  );
}

// A round postmark, struck at a slant: the day it was posted (or the town's name, with no day).
export function Postmark({ town, day }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-[52px] w-[52px] -rotate-[14deg] flex-col items-center px-1 justify-center rounded-full border-2 border-dim bg-letter/40 text-center text-fine font-extrabold uppercase leading-none text-dim"
    >
      {day || town}
    </span>
  );
}

// A small stack of airmail envelopes, for the Post Office's counter when something is waiting.
export function EnvelopeStack() {
  return (
    <span aria-hidden="true" className="relative block h-14 w-[72px] shrink-0">
      <span className="airmail absolute right-0 top-0 h-[38px] w-[56px] rotate-[8deg] rounded-paper p-[3px]">
        <span className="block h-full w-full bg-letter" />
      </span>
      <span className="airmail absolute bottom-0 left-0 h-[40px] w-[60px] -rotate-[4deg] rounded-paper p-[3px] shadow-paper-low">
        <span className="block h-full w-full bg-letter" />
      </span>
    </span>
  );
}

// A postcard: what is written on the left, the address lines and a stamp on the right, and anything else below.
export function Postcard({ children, footer }) {
  return (
    <div className="flex flex-col gap-3 rounded-paper bg-letter p-3.5 text-ink shadow-paper">
      <div className="flex gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 border-r-[1.5px] border-lip pr-3">{children}</div>
        <div className="flex w-24 shrink-0 flex-col items-end gap-2.5">
          <Stamp tone="airmail" className="h-14 w-14">
            <Flag aria-hidden="true" size={22} strokeWidth={2.4} />
          </Stamp>
          <span className="w-full border-t-[1.5px] border-dash" />
          <span className="w-full border-t-[1.5px] border-dash" />
          <span className="w-full border-t-[1.5px] border-dash" />
        </div>
      </div>
      {footer}
    </div>
  );
}

// The Ministry's crest on its letterhead: a shield with a flag on a green. Drawn, not a font.
export function Crest() {
  return (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="shrink-0">
      <path d="M17 3 29 8v8c0 8-5 13-12 15C10 29 5 24 5 16V8z" />
      <path d="M15 24V11l6 2.5-6 2.5" />
      <path d="M10.5 24.5h13" />
    </svg>
  );
}

