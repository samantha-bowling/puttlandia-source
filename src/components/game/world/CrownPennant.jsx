import { Crown } from "lucide-react";
import { COLOR, VAR } from "@/design/tokens";

// The championship's map sign: a banner with a crown on it, cream while it waits on stars ("locked"), ink when
// "open", gold once "won".
export default function CrownPennant({ state, active }) {
  const look = {
    locked: { fill: COLOR.lip, ring: "#8C88AD", icon: "#8C88AD" },
    open: { fill: VAR.ink, ring: COLOR.gold, icon: COLOR.gold },
    won: { fill: COLOR.gold, ring: VAR.ink, icon: VAR.ink },
  }[state];
  const size = active ? 1.2 : 1;
  return (
    <span
      className="flex items-center justify-center"
      style={{
        width: 52 * size,
        height: 40 * size,
        background: look.fill,
        border: `3px solid ${look.ring}`,
        boxSizing: "border-box",
        borderRadius: "6px 6px 0 0",
        clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)",
      }}
    >
      <Crown aria-hidden="true" size={20 * size} strokeWidth={2.6} style={{ marginTop: -6, color: look.icon }} />
    </span>
  );
}
