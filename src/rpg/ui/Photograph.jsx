import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { COLOR } from "@/design/tokens";
import { LeadArt } from "@/rpg/ui/lead-art";

// The hearing's photograph (docs/design/m8-volume-two.md 11, the Hearing; the canvas, row 3): the scene's one picture,
// a square print in the paper look. Face down it shows the back, pencil and a Ministry stamp; turned over, the finish
// line in 1990: two rubber ducks bill to bill and, a clear length in front, a mallard. A print on paper, not the game's
// 3D (design 12: the paper pieces are the UI's paper look). `alt` is the narrator's line that describes it.

const TYPE = { fontFamily: "'Courier Prime', 'Courier New', ui-monospace, monospace" };
// What a line's `picture` can be. `flip`: it is held face down first and turned over with one key; `lineOnBack`: its
// line is read while it is face down (the Dairy's photograph, whose line reads P.'s pencil on the back). Volume One's
// four leads (owner, 2026-11-24) are drawn as the Census Book's Leads page has them (src/rpg/ui/lead-art.jsx), on the
// line each is handed over.
const PICTURES = Object.freeze({
  "photo-1990": { flip: true },
  "lead-postcard": { lead: 0 },
  "lead-recipe": { lead: 1 },
  "lead-rubbing": { lead: 2 },
  "lead-photo": { lead: 3, flip: true, lineOnBack: true },
});
export function pictureOf(id) {
  return PICTURES[id] || null;
}

// The print's front: an old colour photograph of the finish, faded towards sepia.
function FinishLine() {
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="v2-photo-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B9C9C0" />
          <stop offset="1" stopColor="#8FA7A0" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="#D9CDB3" />
      {/* the far bank and its reeds */}
      <rect y="0" width="200" height="64" fill="#A9B48A" />
      {[14, 22, 30, 150, 160, 171, 182].map((x) => (
        <path key={x} d={`M${x} 64 Q${x + 2} 40 ${x - 1} 22`} stroke="#6E7A4E" strokeWidth="2.4" fill="none" />
      ))}
      <rect y="60" width="200" height="140" fill="url(#v2-photo-water)" />
      {/* ripples */}
      {[92, 120, 150, 178].map((y) => (
        <path key={y} d={`M10 ${y} q20 -4 40 0 t40 0 t40 0 t40 0 t40 0`} stroke="#E7E0CC" strokeOpacity="0.55" strokeWidth="1.6" fill="none" />
      ))}
      {/* the finish: a rope of little flags across the water, on two posts */}
      <rect x="132" y="40" width="4" height="120" fill="#5A4632" />
      <path d="M134 46 L134 156" stroke="#F3EBD8" strokeWidth="1.2" strokeDasharray="5 5" />
      {/* the mallard, a clear length ahead, paying the camera no attention */}
      <g transform="translate(150 118)">
        <ellipse cx="0" cy="6" rx="22" ry="11" fill="#7A5B3E" />
        <path d="M-18 4 Q-4 -6 14 2" stroke="#5B4330" strokeWidth="3" fill="none" />
        <ellipse cx="18" cy="-8" rx="8" ry="7" fill="#6B4E35" />
        <path d="M24 -8 L34 -6 L24 -4 Z" fill="#C99A3A" />
        <circle cx="19" cy="-10" r="1.4" fill={COLOR.ink} />
        <path d="M-22 4 L-30 0 L-24 8 Z" fill="#5B4330" />
      </g>
      {/* two rubber ducks, bill to bill, behind her */}
      {[
        [78, 124],
        [80, 150],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <ellipse cx="0" cy="6" rx="16" ry="9" fill="#E8C45A" />
          <circle cx="12" cy="-6" r="7" fill="#E8C45A" />
          <path d="M18 -6 L27 -4 L18 -2 Z" fill="#D9803A" />
          <circle cx="13" cy="-8" r="1.3" fill={COLOR.ink} />
        </g>
      ))}
      {/* the print's age */}
      <rect width="200" height="200" fill="#C9A66B" opacity="0.16" />
    </svg>
  );
}

export function Photograph({ picture, turned, alt = "", wide = false, lang }) {
  const look = PICTURES[picture];
  if (!look) return null;
  if (look.lead !== undefined) return <LeadPicture look={look} turned={turned} alt={alt} wide={wide} lang={lang} />;
  return (
    <figure data-testid="scene-photograph" data-turned={turned ? "true" : "false"} className={cn("m-0 flex justify-center", wide ? "py-2" : "py-1")}>
      <div className={cn("relative aspect-square rotate-[-2deg] rounded-paper bg-white p-3 shadow-paper", wide ? "w-[300px]" : "w-[min(260px,72vw)]")}>
        {turned ? (
          <div role="img" aria-label={alt} className="h-full w-full overflow-hidden rounded-sm">
            <FinishLine />
          </div>
        ) : (
          <div role="img" aria-label={`${t("vo2PhotoBack", lang)}. ${t("vo2PhotoFiled", lang)}.`} className="relative flex h-full w-full flex-col items-center justify-center gap-4 rounded-sm bg-letter">
            <span className="font-hand text-key font-bold leading-tight text-ink/80" style={{ transform: "rotate(-4deg)" }}>
              {t("vo2PhotoBack", lang)}
            </span>
            <span className="rotate-[8deg] rounded-sm border-[3px] px-2 py-0.5 text-fine font-bold uppercase tracking-[0.14em]" style={{ ...TYPE, color: COLOR.pen, borderColor: COLOR.pen }}>
              {t("vo2PhotoFiled", lang)}
            </span>
          </div>
        )}
      </div>
    </figure>
  );
}

// A lead, as the object it is: a card held a little askew, face up, or (the photograph) its back first, P.'s pencil on
// it, then turned over to the moon.
function LeadPicture({ look, turned, alt, wide, lang }) {
  const back = look.flip && !turned;
  return (
    <figure data-testid="scene-lead" data-turned={back ? "false" : "true"} className={cn("m-0 flex justify-center", wide ? "py-2" : "py-1")}>
      <div className={cn("relative aspect-[4/3] rotate-[-2deg] overflow-hidden rounded-paper shadow-paper", wide ? "w-[320px]" : "w-[min(280px,76vw)]")}>
        {back ? (
          <div role="img" aria-label={t("vo1PhotoBackPencil", lang)} className="flex h-full w-full items-center justify-center bg-white p-5">
            <span className="font-hand text-name font-bold leading-snug" style={{ color: "#6B4A2B", transform: "rotate(-3deg)" }}>
              {t("vo1PhotoBackPencil", lang)}
            </span>
          </div>
        ) : (
          <div role="img" aria-label={alt} className="h-full w-full">
            <LeadArt index={look.lead} />
          </div>
        )}
      </div>
    </figure>
  );
}
