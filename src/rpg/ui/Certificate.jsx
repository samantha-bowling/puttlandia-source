// Shared papers (docs/design/m6-companions-conversations-desk.md 1.1, milestone 6 step 6.9): a certificate with a
// deckle edge, a blind-embossed crest and a ribbon threaded through two slits, and a pendant seal (wax on a braided
// cord, hanging below a paper; InkStamp is flat, this hangs). Used by the Provincial pedigree and the Royal warrant
// here, and open to milestone 4's promotion letters and milestone 7's champions.
//
// Stamps' and seals' words are drawn as art with a spoken name (R5). Calm mode: the press is shown at its end frame.
import { Crest } from "@/components/game/post/paper";
import { cn } from "@/lib/utils";
import { COLOR } from "@/design/tokens";

// A deckle edge: a soft, torn-looking border drawn with a mask of small scallops.
const DECKLE = {
  WebkitMaskImage: "radial-gradient(circle at 6px 6px, transparent 2.2px, #000 2.6px)",
  WebkitMaskSize: "12px 12px",
  WebkitMaskPosition: "-6px -6px",
};

// `accent`: the issuing body's colour (a province's own, the Crown's sun). `vellum`: the warrant's warm wash.
// `ribbon`: a ribbon threaded through two slits at the top left. `embossed`: the crest pressed blind at the head.
export function Certificate({ title, sub, accent = COLOR.popDeep, vellum = false, ribbon = true, embossed = true, pressed = true, label, className, children }) {
  return (
    <article
      aria-label={label || title}
      className={cn("relative flex flex-col gap-3 px-5 pb-5 pt-4 text-ink shadow-paper-lift", vellum ? "bg-[#FFF3C9]" : "bg-letter", className)}
      style={{ borderRadius: 6, outline: `2px solid ${vellum ? COLOR.goldLip : accent}`, outlineOffset: -8 }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[6px] border-[5px] border-paper/70" style={DECKLE} />
      {ribbon && (
        <span aria-hidden="true" className="absolute -left-1 top-6 h-16 w-3 -rotate-12 rounded-sm" style={{ background: accent }}>
          <span className="absolute -bottom-3 left-0 h-4 w-3 [clip-path:polygon(0_0,100%_0,100%_100%,50%_70%,0_100%)]" style={{ background: accent }} />
        </span>
      )}
      <header className="flex flex-col items-center gap-1 text-center">
        {embossed && (
          <span aria-hidden="true" className={cn("opacity-80 [filter:drop-shadow(1px_1px_0_rgba(255,255,255,0.9))_drop-shadow(-1px_-1px_0_rgba(31,27,77,0.25))_grayscale(1)_brightness(1.25)] contrast-more:opacity-100 contrast-more:[filter:none] contrast-more:outline contrast-more:outline-2 contrast-more:outline-ink", pressed ? "motion-safe:animate-[crimp_0.45s_ease-out_1]" : "")}>
            <Crest />
          </span>
        )}
        <h2 className={cn("font-news text-label font-extrabold uppercase leading-tight tracking-[0.08em]", vellum && "normal-case italic tracking-normal text-key")}>{title}</h2>
        {sub && <p className="font-news text-note italic">{sub}</p>}
      </header>
      {children}
    </article>
  );
}

// A pendant seal: wax on a braided cord, hanging from the foot of a paper. `pressed` plays the matrix coming down.
export function PendantSeal({ label, wax = COLOR.popDeep, cord = "#1F1B4D", pressed = true, className }) {
  return (
    <span role="img" aria-label={label} className={cn("relative mx-auto flex flex-col items-center", className)}>
      <svg aria-hidden="true" width="40" height="34" viewBox="0 0 40 34">
        <path d="M14 0 C 12 12, 18 18, 16 34 M26 0 C 28 12, 22 18, 24 34" stroke={cord} strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="4 2" />
      </svg>
      <span className={cn("-mt-1 flex h-16 w-16 items-center justify-center rounded-full shadow-lip", pressed && "motion-safe:animate-[seal_0.6s_ease-out_1]")} style={{ background: wax, boxShadow: `inset 0 -4px 0 rgba(0,0,0,0.18), 0 3px 0 ${cord}` }}>
        <span className="h-10 w-10 rounded-full border-2 border-white/45 [background:radial-gradient(circle,rgba(255,255,255,0.18),transparent_70%)]" />
      </span>
    </span>
  );
}

// Letters Patent (milestone 6, step 6.10; the owner approved the look on 2026-11-16, without the tin skippet): a charter
// on vellum between two rollers, ruled in gilt, under one illuminated capital. Used for a fantasy companion's paper.
// `lead` is the patent's wording, its first letter drawn as the capital; `pressed` plays the scroll unrolling downward.
export function PatentScroll({ title, lead = "", label, pressed = true, className, children }) {
  const roller = <span aria-hidden="true" className="relative mx-[-14px] block h-[26px] rounded-[13px] bg-tint-butter shadow-[inset_0_-7px_0_#F3DFA2] before:absolute before:left-[-6px] before:top-px before:h-6 before:w-3.5 before:rounded-[7px] before:bg-[#E7C66E] after:absolute after:right-[-6px] after:top-px after:h-6 after:w-3.5 after:rounded-[7px] after:bg-[#E7C66E]" />;
  return (
    <div className={cn("flex flex-col px-3.5", className)}>
      {roller}
      <article
        aria-label={label || title}
        className={cn("relative flex flex-col gap-3 bg-[#FFF3C9] px-5 pb-5 pt-4 text-ink", pressed && "origin-top motion-safe:animate-[unroll_0.7s_ease-out_1]")}
        style={{ outline: `2px solid ${COLOR.goldLip}`, outlineOffset: -9 }}
      >
        <div className="flex items-start gap-3">
          <PatentInitial letter={lead.charAt(0) || "W"} />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-news text-key font-bold italic leading-tight">{title}</h2>
            {lead && <PatentBody text={lead} />}
          </div>
        </div>
        {children}
      </article>
      {roller}
    </div>
  );
}

// The illuminated capital: drawn, not a font. A W is drawn as strokes; any other letter is set in the paper's face.
export function PatentInitial({ letter = "W" }) {
  return (
    <svg aria-hidden="true" width="56" height="56" viewBox="0 0 64 64" className="shrink-0">
      <rect x="2" y="2" width="60" height="60" rx="6" fill={COLOR.tint.lilac} />
      <rect x="2" y="2" width="60" height="60" rx="6" fill="none" stroke={COLOR.gold} strokeWidth="4" />
      <path d="M10 52 C 18 44, 14 34, 22 30 M54 12 C 46 20, 50 30, 42 34" stroke="#9C7AE0" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="12" cy="14" r="3" fill={COLOR.gold} />
      <circle cx="52" cy="50" r="3" fill={COLOR.gold} />
      {letter === "W" ? (
        <polyline points="14,18 22,46 32,26 42,46 50,18" stroke={COLOR.pen} strokeWidth="6" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      ) : (
        <text x="32" y="46" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontWeight="800" fontSize="40" fill={COLOR.pen}>
          {letter}
        </text>
      )}
    </svg>
  );
}

// The patent's wording, its first letter given to the illuminated capital above (spoken whole).
export function PatentBody({ text }) {
  return (
    <p className="font-news text-read italic leading-snug">
      <span className="sr-only">{text.charAt(0)}</span>
      {text.slice(1)}
    </p>
  );
}
