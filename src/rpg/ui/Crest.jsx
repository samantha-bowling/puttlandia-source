import { t, tf } from "@/lib/i18n";
import { STANDING_STEPS } from "@/rpg/standing";
import { COLOR } from "@/design/tokens";

// A province's crest (docs/design/m3a-ground.md 4.3; the canvas, ProvLook): its shield in four quarters and a crown,
// painted a quarter at a time as Standing climbs. Visitor: a fine engraved outline (never empty-looking). Regular to
// Freeholder: one to three quarters in the province's tincture with its charge. Freedom: all four, the crown, and the
// ribbon. No numbers, no bar. `crest` is crestOf(...) (src/rpg/provinces/), `step` Standing's step (0 to 4).

const INK = "#1F1B4D";
const PAPER = "#FFF8E7";

const QUARTERS = [
  { d: "M10 10 H60 V60 H10 Z", at: [35, 35] },
  { d: "M60 10 H110 V60 H60 Z", at: [85, 35] },
  { d: "M10 60 H60 V110 Q30 108 18 90 Q10 78 10 60 Z", at: [36, 82] },
  { d: "M60 60 H110 Q110 78 102 90 Q90 108 60 110 Z", at: [84, 82] },
];

function Charge({ kind, at }) {
  const [x, y] = at;
  const g = (children) => <g transform={`translate(${x} ${y}) scale(0.7)`}>{children}</g>;
  if (kind === "cake") return g(<path d="M-14 10h28v-8h-28z M-10 2v-8h20v8 M-6 -6v-6h12v6" fill={PAPER} stroke={INK} strokeWidth="2" />);
  if (kind === "sail") return g(<path d="M0 -14 L0 14 M-14 0 L14 0 M-10 -10 L10 10 M10 -10 L-10 10" stroke={PAPER} strokeWidth="3" />);
  if (kind === "flamingo") return g(<path d="M4 -14 q-8 0 -6 8 q2 8 -6 10 q-8 2 -4 8 h14" fill="none" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />);
  if (kind === "crescent") return g(<path d="M6 -12 a13 13 0 1 0 0 24 a10 10 0 1 1 0 -24z" fill={PAPER} />);
  // Milestone 7's charges for dealt provinces (CRESTS, src/lib/chapters/words.js): one engraved line each, paper on the
  // tincture like the four above.
  const line = { fill: "none", stroke: PAPER, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" };
  if (kind === "key") return g(<path d="M-6 -6 a6 6 0 1 0 0.1 0 M0 -6 H14 M8 -6 v6 M12 -6 v4" {...line} />);
  if (kind === "bell") return g(<path d="M-11 8 Q-10 -12 0 -12 Q10 -12 11 8 Z M-3 12 a3 3 0 0 0 6 0" {...line} />);
  if (kind === "shell") return g(<path d="M-13 8 Q0 -16 13 8 Z M0 8 V-6 M-6 8 L-3 -4 M6 8 L3 -4" {...line} />);
  if (kind === "acorn") return g(<path d="M-9 -4 H9 Q9 -10 0 -10 Q-9 -10 -9 -4 Z M-7 -4 Q-7 12 0 13 Q7 12 7 -4 M0 -10 V-14" {...line} />);
  if (kind === "leaf") return g(<path d="M-11 11 Q-12 -10 11 -11 Q12 10 -11 11 Z M-11 11 L6 -6" {...line} />);
  if (kind === "wheat") return g(<path d="M0 14 V-12 M0 -8 l-5 -4 M0 -8 l5 -4 M0 -1 l-5 -4 M0 -1 l5 -4 M0 6 l-5 -4 M0 6 l5 -4" {...line} />);
  if (kind === "flake") return g(<path d="M0 -13 V13 M-11 -6 L11 6 M-11 6 L11 -6 M-3 -10 L0 -7 L3 -10 M-3 10 L0 7 L3 10" {...line} />);
  if (kind === "sun") return g(<path d="M0 -6 a6 6 0 1 0 0.1 0 M0 -14 V-10 M0 10 V14 M-14 0 H-10 M10 0 H14 M-10 -10 l3 3 M7 7 l3 3 M10 -10 l-3 3 M-7 7 l-3 3" {...line} />);
  if (kind === "lantern") return g(<path d="M-6 -8 H6 V9 H-6 Z M-8 -8 H8 M-8 9 H8 M0 -8 V-13 M-3 -13 H3 M0 -3 V4" {...line} />);
  if (kind === "cloud") return g(<path d="M-12 8 Q-14 -2 -6 -2 Q-4 -11 4 -8 Q12 -9 11 0 Q15 2 12 8 Z" {...line} />);
  if (kind === "flame") return g(<path d="M0 13 Q-11 9 -8 -1 Q-5 -6 -3 -12 Q4 -6 6 -2 Q8 -6 7 -9 Q13 0 9 8 Q6 13 0 13 Z" {...line} />);
  if (kind === "flower") return g(<path d="M0 -3 a3 3 0 1 0 0.1 0 M0 -6 Q-4 -14 0 -14 Q4 -14 0 -6 M3 0 Q11 -4 11 0 Q11 4 3 0 M0 3 Q4 11 0 11 Q-4 11 0 3 M-3 0 Q-11 4 -11 0 Q-11 -4 -3 0" {...line} />);
  if (kind === "tower") return g(<path d="M-8 13 V-6 H8 V13 Z M-8 -6 V-12 H-4 V-9 H-1 V-12 H1 V-9 H4 V-12 H8 V-6 M-2 13 V6 H2 V13" {...line} />);
  return g(<path d="M0 -13 L3.8 -4 L13 -4 L5.6 2 L8.4 11 L0 5.6 L-8.4 11 L-5.6 2 L-13 -4 L-3.8 -4 Z" fill={PAPER} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />);
}

export function crestLabel(name, step, lang) {
  const stepName = t(`provStanding_${STANDING_STEPS[step] || "visitor"}`, lang);
  return tf("provCrestLabel", lang, { province: name, step: stepName, n: Math.min(4, Math.max(0, step)) });
}

export default function Crest({ crest, step = 0, name = "", size = 92, lang, painting = -1, className = "" }) {
  const filled = Math.max(0, Math.min(4, Math.floor(Number(step) || 0)));
  const tincture = crest?.tincture || "#6B4A2B";
  return (
    <svg role="img" aria-label={crestLabel(name, filled, lang)} width={size} height={Math.round(size * (150 / 132))} viewBox="-6 -14 132 150" className={className} data-testid="crest" data-step={filled}>
      {QUARTERS.map((q, i) => (
        <g key={i} className={i === painting ? "animate-in fade-in duration-700" : ""}>
          <path d={q.d} fill={i < filled ? tincture : PAPER} stroke={INK} strokeWidth="1.5" />
          {i < filled && <Charge kind={crest?.charge} at={q.at} />}
        </g>
      ))}
      <path d="M10 10 H110 V60 Q110 100 60 116 Q10 100 10 60 Z" fill="none" stroke={INK} strokeWidth="3.5" />
      <path d="M16 16 H104 V60 Q104 94 60 109 Q16 94 16 60 Z" fill="none" stroke={INK} strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />
      {filled >= 4 && (
        <>
          <path d="M34 6 L42 -8 L52 2 L60 -12 L68 2 L78 -8 L86 6 Z" fill={COLOR.gold} stroke={INK} strokeWidth="2" />
          <path d="M-4 112 H124 L114 122 L124 132 H-4 L6 122 Z" fill={tincture} stroke={INK} strokeWidth="2" />
          <text x="60" y="125.5" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="8" fontWeight="800" fill="#FFFFFF" textLength="104" lengthAdjust="spacingAndGlyphs">
            {t("provRibbon", lang).toUpperCase()}
          </text>
        </>
      )}
    </svg>
  );
}
