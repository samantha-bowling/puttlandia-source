import { useEffect } from "react";
import { Shuffle } from "lucide-react";
import LiveCitizen from "@/components/game/LiveCitizen";
import { t, tf } from "@/lib/i18n";
import { Slot } from "@/lib/slots";
import { cn } from "@/lib/utils";
import { COLOR } from "@/design/tokens";

// The passport as a booklet (owner, 2026-11-16: "an interface the player will interact with a lot"; canvas "Puttlandia
// golf: on a computer", row 8). Golf owns the one booklet: its navy cover, the data page (photo, name, the player's
// numbers as official fields, signature, the machine-readable line), worn by time played, and its pages of stamps,
// aces, crowns and the wardrobe. Ministry Permits adds to it rather than drawing a booklet of its own (option 1): its
// title and residence on the data page (slot "passport.data"), its grade seal beside the signature ("passport.seal"),
// and its own spread with a tab of its own ("passport.spreads"). The look was Ministry Permits' first (step 2.9,
// src/rpg/ui/Passport.jsx); it lives here now so both draw the same passport.

export const BOOK = {
  navy: "#1B2F5E",
  pen: COLOR.pen,
  slate: "#5D6F8F",
  rule: "#8DA5C4",
  page: "linear-gradient(170deg, #FBF6E8, #F2EAD3)",
};
export const TYPE = { fontFamily: "'Courier Prime', 'Courier New', ui-monospace, monospace" };

// The typewriter face for the fields and the machine line, asked for once, when a passport is first drawn.
const TYPE_HREF = "https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap";
export function useTypeFace() {
  useEffect(() => {
    if (typeof document === "undefined" || document.querySelector(`link[href="${TYPE_HREF}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = TYPE_HREF;
    document.head.appendChild(link);
  }, []);
}

// Wear by days played: a bent corner after a week, a coffee ring after three.
export function wearOf(days) {
  return { corner: days >= 7, ring: days >= 21 };
}

// The machine-readable line: "P<PTL" and the name, then the number and a second field, filled with chevrons. Golf's
// second field is the holes played; Ministry Permits' was the grade (its `grade` argument keeps that line).
export function machineLines(name, number, grade, width = 31) {
  const clean = String(name || "").toUpperCase().replace(/[^A-Z ]/g, "").trim().replace(/\s+/g, "<<");
  const one = `P<PTL${clean}`.padEnd(width, "<").slice(0, width);
  const two = `${number}<PTL<<GRADE<${String(grade).padStart(2, "0")}`.padEnd(width, "<").slice(0, width);
  return [one, two];
}
function golfLines(name, number, holes, aces, width = 31) {
  const clean = String(name || "").toUpperCase().replace(/[^A-Z ]/g, "").trim().replace(/\s+/g, "<<");
  return [`P<PTL${clean}`.padEnd(width, "<").slice(0, width), `${number}<PTL<<${holes}H<${aces}A`.padEnd(width, "<").slice(0, width)];
}

// The passport's number, from the device: the same on every visit, and nothing about the player.
export function passportNumber(save) {
  return `PT${String(save?.device || "").replace(/[^a-z0-9]/gi, "").slice(0, 5).toUpperCase().padEnd(5, "0")}`;
}

// Fine wavy security lines across a page.
export function Guilloche({ colour = "#9FB8D9" }) {
  const paths = [];
  for (let i = 0; i < 14; i++) {
    const y = 10 + i * 40;
    const a = 4 + (i % 3) * 2;
    let d = `M0 ${y} `;
    for (let x = 0; x < 480; x += 40) d += `Q ${x + 10} ${y - a} ${x + 20} ${y} T ${x + 40} ${y} `;
    paths.push(<path key={i} d={d} fill="none" stroke={colour} strokeWidth="0.7" />);
  }
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-full w-full opacity-35" viewBox="0 0 480 560" preserveAspectRatio="none">
      {paths}
    </svg>
  );
}

// A field on a page: its label in small typewriter capitals, its value under it.
export function BookletField({ label, children, className }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-fine uppercase tracking-[0.13em]" style={{ ...TYPE, color: BOOK.slate }}>
        {label}
      </span>
      <span className={className}>{children}</span>
    </div>
  );
}

// The navy cloth cover round a page or a spread, with its gold rule and a ribbon.
export function BookletCover({ children, tilt = 0, ribbon = "right-5", className }) {
  return (
    <div
      className={cn("relative rounded-control p-2.5", className)}
      style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined, background: `radial-gradient(circle at 30% 20%, #2A4580, ${BOOK.navy} 70%)`, boxShadow: "0 8px 0 #0F1D3E, 0 14px 24px rgba(15,29,62,0.35)" }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-1 rounded-tile border" style={{ borderColor: "rgba(217,180,90,0.45)" }} />
      {children}
      {/* After the pages, so it lies over them. */}
      <span aria-hidden="true" className={cn("absolute -top-3 h-14 w-[18px] bg-pop", ribbon)} style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)" }} />
    </div>
  );
}

// A page: cream paper, its security lines, and (on a spread) the shadow of the fold on its inner edge.
export function BookletPage({ fold = null, n = null, className, children }) {
  return (
    <div
      className={cn("relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-md p-5", n !== null && "pb-9", className)}
      style={{
        background: BOOK.page,
        boxShadow: fold === "right" ? "inset -24px 0 30px -18px rgba(60,40,10,0.28)" : fold === "left" ? "inset 24px 0 30px -18px rgba(60,40,10,0.28)" : "inset 0 0 0 1px rgba(27,47,94,0.15)",
      }}
    >
      {children}
      {n !== null && (
        <span aria-hidden="true" className={cn("absolute bottom-2.5 text-fine", fold === "right" ? "left-5" : "right-5")} style={{ ...TYPE, color: BOOK.slate }}>
          {n}
        </span>
      )}
    </div>
  );
}

// A page's heading: small serif capitals in navy, and a count in typewriter on the right.
export function PageHead({ title, count }) {
  return (
    <div className="relative flex items-baseline justify-between gap-2">
      <h2 className="font-news text-read font-extrabold uppercase tracking-[0.18em]" style={{ color: BOOK.navy }}>
        {title}
      </h2>
      {count && (
        <span className="text-fine uppercase" style={{ ...TYPE, color: BOOK.slate }}>
          {count}
        </span>
      )}
    </div>
  );
}

// The data page: the photo, the name (and a new one, `onRename`), the day the passport was issued and its number, the
// player's numbers as fields (`stats`: [value, label key] rows), the signature and the machine line. `wear` from
// wearOf. An optional layer adds fields under the name ("passport.data") and a seal by the signature ("passport.seal").
export function DataPage({ name, citizen, number, issued, stats, wear, onRename, holes = 0, aces = 0, fold = null, lang }) {
  useTypeFace();
  const signature = name.split(" ").length > 1 ? `${name[0]}. ${name.split(" ").slice(-1)[0]}` : name;
  const [mrz1, mrz2] = golfLines(name, number, holes, aces);
  return (
    <BookletPage fold={fold} n={fold ? 2 : null}>
      <Guilloche />
      {wear.ring && <span aria-hidden="true" className="pointer-events-none absolute bottom-10 right-16 h-16 w-[70px] rotate-[18deg] rounded-full border-[5px]" style={{ borderColor: "rgba(120,72,30,0.16)" }} />}
      {wear.corner && <span aria-hidden="true" className="absolute bottom-0 right-0 h-6 w-6 rounded-tl-[3px]" style={{ background: "linear-gradient(135deg, #F3ECDA 0 50%, transparent 50%)", boxShadow: "-2px -2px 3px rgba(0,0,0,0.12)" }} />}
      <PageHead title={t("bookletNation", lang)} count={`No. ${number}`} />
      <div className="relative flex items-start gap-4">
        <div className="h-[132px] w-[104px] shrink-0 overflow-hidden border bg-gradient-to-b from-photo-top to-photo-bottom" style={{ borderColor: BOOK.rule }}>
          {/* The citizen's own model, posed still for the photo; the flat portrait stands in until it loads. */}
          <LiveCitizen id={citizen} still backdrop="bg-transparent" className="h-full w-full" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <BookletField label={t("bookletName", lang)} className="flex items-center gap-1.5">
            <span data-testid="passport-name" className="line-clamp-2 break-words font-display text-head font-bold leading-tight">
              {name}
            </span>
            <button type="button" aria-label={t("passportRename", lang)} onClick={onRename} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/70 shadow-lip">
              <Shuffle aria-hidden="true" size={17} strokeWidth={2.6} />
            </button>
          </BookletField>
          <Slot name="passport.data" lang={lang} />
          {issued && (
            <BookletField label={t("bookletIssued", lang)} className="text-note font-bold">
              <span style={TYPE}>{issued}</span>
            </BookletField>
          )}
        </div>
      </div>
      <dl className="relative grid grid-cols-3 gap-x-2 gap-y-3 border-y py-3" style={{ borderColor: "#D9CDAE" }}>
        {stats.map(([value, label]) => (
          <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="text-fine uppercase tracking-[0.1em]" style={{ ...TYPE, color: BOOK.slate }}>
              {t(label, lang)}
            </dt>
            <dd className="whitespace-nowrap font-display text-name font-bold leading-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="relative flex items-center gap-3">
        <Slot name="passport.seal" lang={lang} />
        <div className="flex flex-1 flex-col gap-1">
          <span className="text-fine uppercase tracking-[0.13em]" style={{ ...TYPE, color: BOOK.slate }}>
            {t("bookletSignature", lang)}
          </span>
          <span className="inline-block -rotate-3 border-b pb-0.5 font-hand text-page font-bold leading-none" style={{ color: BOOK.pen, borderColor: BOOK.rule }}>
            {signature.length > 22 ? `${signature.slice(0, 21)}...` : signature}
          </span>
        </div>
      </div>
      <div aria-hidden="true" className="relative mt-auto overflow-hidden whitespace-nowrap border-t border-dashed pt-2 text-fine font-bold leading-snug tracking-[0.12em]" style={{ ...TYPE, color: "#2C3550", borderColor: BOOK.rule }}>
        {mrz1}
        <br />
        {mrz2}
      </div>
    </BookletPage>
  );
}
