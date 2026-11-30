import { COLOR } from "@/design/tokens";
import { FINISH_METALS, finishLook, lookKey } from "@/economy/finish";
import { drawLook } from "@/lib/decal-art";
import { cn } from "@/lib/utils";

// The Garage's decals and trims on a shelf (the mockups "Ministry Permits: second round", rows 13 and 14): a decal is a
// waterslide transfer sheet, cream backing paper with the design printed on it and a corner lifting to show the film; a
// trim is a kraft parts box with a cellophane window and the part inside, in its own colours. Drawn here, never
// photographed. Decorative: the button it sits in says what it is.

const sheets = new Map();

// The decal as the car wears it (src/lib/decal-art.js), as an image. Made once per look.
function sheetArt(look) {
  const key = lookKey(look);
  if (sheets.has(key)) return sheets.get(key);
  let url = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 120;
    const art = document.createElement("canvas");
    const aspect = look.shape?.aspect || 0.5;
    // Fit the design inside the sheet's margin, keeping its shape.
    const w = aspect > 0.6 ? Math.round(104 / aspect) : 176;
    const h = Math.max(Math.round(w * aspect), 22);
    art.width = w * 2;
    art.height = h * 2;
    if (drawLook(art.getContext("2d"), look, art.width, art.height)) {
      canvas.getContext("2d").drawImage(art, (200 - w) / 2, (120 - h) / 2, w, h);
      url = canvas.toDataURL("image/png");
    }
  } catch {
    url = null;
  }
  sheets.set(key, url);
  return url;
}

export function TransferSheet({ item, size = 72, className }) {
  const look = finishLook(item);
  const design = look ? lookKey(look) : "";
  const art = look && typeof document !== "undefined" ? sheetArt(look) : null;
  const w = size * 1.33;
  const h = size;
  return (
    <span aria-hidden="true" className={cn("relative block shrink-0", className)} style={{ width: w, height: h }}>
      <span className="absolute inset-0 rounded-paper" style={{ background: COLOR.letter, boxShadow: "0 0 0 1px #D9CFB5, 0 3px 0 rgb(var(--pl-ink) / 0.12)" }} />
      <span className="absolute rounded-paper border border-dashed" style={{ left: "5%", right: "5%", top: "7%", bottom: "17%", borderColor: "#E7DEC6" }} />
      {art && <img src={art} alt="" className="absolute" style={{ left: "5%", top: "7%", width: "90%", height: "76%", objectFit: "contain" }} />}
      {design && (
        <>
          <span className="absolute right-0 top-0" style={{ width: h * 0.2, height: h * 0.2, background: "#9CC7F2", clipPath: "polygon(0 0, 100% 0, 100% 100%)" }} />
          <span className="absolute right-0 top-0" style={{ width: h * 0.2, height: h * 0.2, background: COLOR.letter, clipPath: "polygon(0 0, 100% 100%, 15% 95%)", boxShadow: "inset 0 0 0 1px #D9CFB5" }} />
        </>
      )}
      <span className="absolute inset-x-0 truncate px-[6%] font-mono uppercase" style={{ bottom: "3%", fontSize: Math.max(6, h * 0.085), color: "#8A8270", letterSpacing: "0.04em" }}>
        {item?.name || ""}
      </span>
    </span>
  );
}

// The part in the box's window, in its own colours (viewBox 80 by 60).
function partArt(look) {
  const [a = "#FFFFFF", b = COLOR.ink] = look.colors || [];
  switch (look.part) {
    case "rings":
      return (
        <>
          <circle cx="40" cy="30" r="15" fill="#2B2838" />
          <circle cx="40" cy="30" r="10" fill="none" stroke={a} strokeWidth="4" />
          <circle cx="40" cy="30" r="5" fill="#BDB9C9" />
        </>
      );
    case "strip":
      return <rect x="12" y="26" width="56" height="7" rx="3.5" fill={(FINISH_METALS[look.finish] || FINISH_METALS.chrome).color} stroke="#8A8F9C" strokeWidth="0.6" />;
    case "flaps":
      return (
        <>
          <rect x="22" y="14" width="13" height="30" rx="2" fill={a} />
          <rect x="45" y="14" width="13" height="30" rx="2" fill={a} />
          {look.colors?.[1] && (
            <>
              <circle cx="28.5" cy="32" r="3.5" fill={b} />
              <circle cx="51.5" cy="32" r="3.5" fill={b} />
            </>
          )}
        </>
      );
    case "spots":
      return (
        <>
          <circle cx="28" cy="30" r="10" fill={FINISH_METALS.chrome.color} stroke="#8A8F9C" strokeWidth="0.6" />
          <circle cx="28" cy="30" r="6.5" fill="#FFF3B0" />
          <circle cx="52" cy="30" r="10" fill={FINISH_METALS.chrome.color} stroke="#8A8F9C" strokeWidth="0.6" />
          <circle cx="52" cy="30" r="6.5" fill="#FFF3B0" />
        </>
      );
    case "mascot":
      return MASCOT_ART[look.mascot]?.(a, b) || null;
    default:
      return null;
  }
}

const MASCOT_ART = {
  duck: (a, b) => (
    <>
      <ellipse cx="42" cy="36" rx="14" ry="9" fill={a} />
      <circle cx="32" cy="24" r="8" fill={a} />
      <path d="M24 24 L18 26 L24 28 Z" fill={b} />
      <circle cx="30" cy="22" r="1.4" fill={COLOR.ink} />
    </>
  ),
  flamingo: (a, b) => (
    <>
      <path d="M40 46 V34" stroke={b} strokeWidth="2" />
      <ellipse cx="42" cy="30" rx="10" ry="6" fill={a} />
      <path d="M34 28 C30 20 32 12 38 12" stroke={a} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M38 12 L34 15" stroke={b} strokeWidth="2.4" />
    </>
  ),
  star: (a, b) => (
    <>
      <path d="M40 10 L44.7 21.5 L57 22 L47.5 30 L50.6 42 L40 35.3 L29.4 42 L32.5 30 L23 22 L35.3 21.5 Z" fill={a} stroke={b} strokeWidth="1.2" />
      <rect x="38.5" y="40" width="3" height="8" fill={b} />
    </>
  ),
  rocket: (a, b) => (
    <>
      <rect x="35" y="18" width="10" height="24" rx="3" fill={a} />
      <path d="M35 18 L40 8 L45 18 Z" fill={b} />
      <path d="M35 34 L30 44 L35 42 Z M45 34 L50 44 L45 42 Z" fill={b} />
    </>
  ),
  windmill: (a, b) => (
    <>
      <path d="M35 46 L37 22 H43 L45 46 Z" fill={a} />
      <path d="M36 22 L40 16 L44 22 Z" fill={b} />
      <path d="M40 22 L28 10 M40 22 L52 10 M40 22 L28 34 M40 22 L52 34" stroke={b} strokeWidth="3" />
    </>
  ),
  cow: (a, b) => (
    <>
      <rect x="26" y="22" width="26" height="14" rx="2" fill={a} />
      <rect x="34" y="22" width="10" height="9" fill={b} />
      <rect x="50" y="18" width="10" height="10" rx="2" fill={a} />
      <rect x="54" y="24" width="7" height="4" fill={b} />
      <path d="M29 36 V44 M35 36 V44 M44 36 V44 M49 36 V44" stroke={a} strokeWidth="3" />
    </>
  ),
  cupcake: (a, b) => (
    <>
      <path d="M30 32 H50 L47 46 H33 Z" fill={b} />
      <ellipse cx="40" cy="28" rx="12" ry="8" fill={a} />
      <circle cx="40" cy="19" r="3" fill="#C8322B" />
    </>
  ),
};

export function PartsBox({ item, size = 72, className }) {
  const look = finishLook(item);
  const w = size * 1.23;
  return (
    <span aria-hidden="true" className={cn("relative block shrink-0", className)} style={{ width: w, height: size }}>
      <svg width={w} height={size} viewBox="0 0 96 78" className="absolute inset-0">
        <path d="M6 14 L16 4 L90 4 L80 14 Z" fill="#D9AE73" />
        <path d="M80 14 L90 4 L90 66 L80 76 Z" fill="#B98A50" />
        <rect x="6" y="14" width="74" height="62" fill="#CFA067" />
        <rect x="12" y="20" width="62" height="38" rx="3" fill="#EAF6FF" stroke="#8A6A3B" strokeWidth="1" />
        <g transform="translate(3 9)">{look ? partArt(look) : null}</g>
        <path d="M14 22 L30 22 L18 34 Z" fill="#FFFFFF" opacity="0.55" />
      </svg>
      <span className="absolute truncate text-center font-display font-bold uppercase" style={{ left: "6%", width: "77%", bottom: "4%", fontSize: Math.max(7, size * 0.11), color: "#5A3E1C", letterSpacing: "0.06em" }}>
        {item?.name || ""}
      </span>
    </span>
  );
}
