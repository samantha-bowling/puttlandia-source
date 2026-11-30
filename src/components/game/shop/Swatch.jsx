import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { drawBallSkin } from "@/game/ball-skin";
import { COLOR } from "@/design/tokens";
import { PartsBox, TransferSheet } from "@/components/game/shop/FinishSwatch";
import { cn } from "@/lib/utils";

// What a cosmetic looks like on a shelf, in the wardrobe and on a ticket: a ball drawn with the same skin the course
// draws (src/game/ball-skin.js), so its pattern shows; a trail of dots; a burst for a Cheer or an Ace Party; a tin for a
// paint. Decorative: the button it sits in says what it is.

const faces = new Map();

// The ball's front half, from the same 2:1 texture the engine wraps round the sphere, as an image. Made once per skin.
function ballFace(item, finish) {
  const key = `${item.id}|${finish || ""}`;
  if (faces.has(key)) return faces.get(key);
  let url = null;
  try {
    const size = 128;
    const skin = document.createElement("canvas");
    skin.width = size * 2;
    skin.height = size;
    drawBallSkin(skin.getContext("2d"), size * 2, size, { ...item, finish });
    const face = document.createElement("canvas");
    face.width = size;
    face.height = size;
    const ctx = face.getContext("2d");
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(skin, -size / 2, 0);
    url = face.toDataURL("image/png");
  } catch {
    url = null;
  }
  faces.set(key, url);
  return url;
}

export function BallSwatch({ item, finish, size = 36, className }) {
  const [face, setFace] = useState(null);
  useEffect(() => setFace(ballFace(item, finish)), [item, finish]);
  const lip = Math.max(2, Math.round(size / 9));
  return (
    <span
      aria-hidden="true"
      className={cn("block shrink-0 rounded-full bg-cover bg-center", className)}
      style={{
        width: size,
        height: size,
        backgroundColor: item.color,
        backgroundImage: face ? `url(${face})` : undefined,
        boxShadow: `inset -${lip}px -${lip + 1}px 0 rgb(31 27 77 / 0.22), inset ${lip}px ${lip}px 0 rgb(255 255 255 / 0.35), 0 0 0 1px rgb(31 27 77 / 0.12)`,
      }}
    />
  );
}

export default function Swatch({ item, finish, size = 36, className }) {
  if (item.category === "ball_skin" || item.kind === "ball_skin") return <BallSwatch item={item} finish={finish} size={size} className={className} />;
  if (item.category === "trail" || item.kind === "trail") {
    const dot = size / 5;
    return (
      <span aria-hidden="true" className={cn("flex items-center gap-1", className)}>
        {[0.35, 0.65, 1].map((opacity, i) => (
          <span key={opacity} className="rounded-full" style={{ width: dot + i * (dot / 2), height: dot + i * (dot / 2), background: item.color, opacity, boxShadow: "0 0 0 1px rgb(31 27 77 / 0.15)" }} />
        ))}
      </span>
    );
  }
  const kind = item.kind || item.category;
  if (kind === "celebration" || kind === "ace_party") return <PartySwatch item={item} size={size} className={className} />;
  if (kind === "paint") return <PaintTin item={item} size={size} className={className} />;
  if (kind === "decal") return <TransferSheet item={item} size={size * 0.75} className={className} />;
  if (kind === "trim") return <PartsBox item={item} size={size * 0.8} className={className} />;
  return <Sparkles aria-hidden="true" size={Math.round(size * 0.85)} strokeWidth={2.4} className={className} style={{ color: item.color }} />;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const colourOr = (value, fallback) => (HEX.test(String(value)) ? value : fallback);

// Where a party's dots sit on its disc, in per cent of the disc (left, top, size), and which of its two colours each
// takes. An Ace Party has two more.
const DOTS = [
  [16, 16, 30, 0],
  [52, 26, 26, 1],
  [30, 56, 24, 0],
];
const ACE_DOTS = [
  [62, 62, 18, 1],
  [12, 52, 16, 1],
];

// A party: dots of its two colours on a sand disc (an Ace Party a little fuller than a Cheer). A free Cheer's first two
// colours from its own list. Flat dots, no gradients (the design system).
export function PartySwatch({ item, size = 36, className }) {
  const list = Array.isArray(item.colors) && item.colors.length >= 2 ? item.colors : [item.color, item.emissive || item.color];
  const a = colourOr(list[0], COLOR.pop);
  const pair = [a, colourOr(list[1], a)];
  const ace = (item.kind || item.category) === "ace_party";
  return (
    <span aria-hidden="true" className={cn("relative block shrink-0 overflow-hidden rounded-full bg-tint-sand", className)} style={{ width: size, height: size, boxShadow: "0 0 0 1px rgb(var(--pl-ink) / 0.12)" }}>
      {[...DOTS, ...(ace ? ACE_DOTS : [])].map(([left, top, dot, which]) => (
        <span key={`${left}-${top}`} className="absolute rounded-full" style={{ left: `${left}%`, top: `${top}%`, width: `${dot}%`, height: `${dot}%`, background: pair[which] }} />
      ))}
    </span>
  );
}

// A paint: a tin, its colour on the can and a darker lid.
export function PaintTin({ item, size = 36, className }) {
  const colour = colourOr(item.color, COLOR.paper);
  return (
    <span aria-hidden="true" className={cn("relative block shrink-0", className)} style={{ width: size, height: size }}>
      <span className="absolute" style={{ left: "8%", right: "8%", top: "14%", bottom: 0, background: colour, borderRadius: size / 8, boxShadow: `inset -${Math.max(2, size / 9)}px 0 0 rgb(var(--pl-ink) / 0.16), 0 0 0 1px rgb(var(--pl-ink) / 0.15)` }} />
      <span className="absolute" style={{ left: 0, right: 0, top: 0, height: "22%", borderRadius: size / 8, background: colour, filter: "brightness(0.72)" }} />
    </span>
  );
}
