import { COLOR, VAR } from "@/design/tokens";

// Shared by the Census Book's Leads page (src/rpg/ui/Census.jsx) and the scene card, which shows each lead on the line
// it is handed over (src/rpg/ui/Photograph.jsx; owner, 2026-11-24). Each drawing fills its box (112 by 84).
// The four leads as the objects they are (the canvas's Main look): the Atoll's postcard, never delivered; Fondant's
// recipe card, a little sticky; Windmill Canton's rubbing of the tally marks on tracing paper; the Dairy's photograph,
// deckle-edged, of the moon. Decorative: each is named beside it.
export function LeadArt({ index }) {
  const art = [
    <svg key="postcard" viewBox="0 0 112 84" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect width="112" height="84" style={{ fill: VAR.paper }} />
      <rect x="4" y="4" width="104" height="76" fill="none" stroke={COLOR.pop} strokeWidth="3" strokeDasharray="8 5" />
      <line x1="58" y1="14" x2="58" y2="70" stroke="#B6AE98" strokeWidth="1.5" />
      {[30, 42, 54].map((y) => (
        <line key={y} x1="64" y1={y} x2="100" y2={y} stroke="#B6AE98" strokeWidth="1.2" />
      ))}
      <rect x="84" y="10" width="16" height="14" fill="#7FC8C8" stroke={COLOR.pen} strokeWidth="1" />
      <path d="M12 52 q8 -14 18 -6 q8 -12 20 2" fill="none" stroke={COLOR.pen} strokeWidth="2" strokeLinecap="round" />
    </svg>,
    <svg key="recipe" viewBox="0 0 112 84" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect width="112" height="84" style={{ fill: VAR.letter }} />
      <line x1="0" y1="16" x2="112" y2="16" stroke="#C8322B" strokeWidth="1.5" />
      {[28, 38, 48, 58, 68].map((y) => (
        <line key={y} x1="8" y1={y} x2="104" y2={y} stroke="#C9D9EC" strokeWidth="1" />
      ))}
      <path d="M10 26 h40 M10 36 h56 M10 46 h30 M10 56 h48" stroke={COLOR.pen} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="86" cy="58" rx="12" ry="8" fill="#E8B04A" opacity="0.35" />
    </svg>,
    <svg key="rubbing" viewBox="0 0 112 84" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect width="112" height="84" fill="#E9E6DD" />
      <rect width="112" height="84" fill="#5A5F73" opacity="0.18" />
      {[0, 1, 2].map((g) => (
        <g key={g} stroke="#3D3A5C" strokeWidth="3" strokeLinecap="round">
          {[0, 1, 2, 3].map((k) => (
            <line key={k} x1={14 + g * 32 + k * 6} y1="26" x2={14 + g * 32 + k * 6} y2="58" />
          ))}
          <line x1={10 + g * 32} y1="54" x2={36 + g * 32} y2="30" />
        </g>
      ))}
    </svg>,
    <svg key="photo" viewBox="0 0 112 84" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect width="112" height="84" fill="#FFFFFF" />
      <rect x="6" y="6" width="100" height="60" fill="#2A2560" />
      <circle cx="78" cy="26" r="11" fill="#FFF1B8" />
      <path d="M6 66 q30 -16 54 -6 q24 -12 46 2 v4 h-100 z" fill="#C9C3DE" />
      <rect x="24" y="50" width="12" height="8" rx="2" fill="#FFFFFF" />
    </svg>,
  ];
  return art[index % art.length];
}
