import { useState } from "react";
import LiveCar from "@/components/game/town/LiveCar";
import { COLOR } from "@/design/tokens";
import { paintKnob } from "@/lib/garage";
import { cn } from "@/lib/utils";

// A car on the Garage's shelf: the real model, as a picture rendered from it in its factory colours
// (public/cars/<id>.webp, `npm run model:pictures -- cars`; owner 2026-11-22, replacing the flat drawings). A car with a
// paint on it is the model itself, built with that paint (LiveCar), since no picture has its coat. If the picture cannot
// be had, the flat drawing from its stand-in stands in. Decorative: the button it sits in says which car it is.
const HEX = /^#[0-9a-fA-F]{6}$/;
const LONGEST = 8.1; // the school bus

export function carPicture(car) {
  return car?.id ? `/cars/${car.id}.webp` : null;
}

export default function CarSwatch({ car, color, width = 84, className }) {
  const height = Math.round(width * 0.6);
  const [failed, setFailed] = useState(false);
  const knob = paintKnob(car);
  const painted = HEX.test(String(color)) && knob && String(color).toLowerCase() !== String(car?.standIn?.color || "").toLowerCase();
  if (painted) {
    return (
      <span aria-hidden="true" className={cn("relative block shrink-0", className)} style={{ width, height }}>
        <LiveCar car={{ ...car, params: { ...car.params, [knob]: color }, standIn: { ...car.standIn, color } }} width={width} height={height} />
      </span>
    );
  }
  const src = carPicture(car);
  if (src && !failed) {
    return (
      <span aria-hidden="true" className={cn("relative block shrink-0", className)} style={{ width, height }}>
        <img src={src} alt="" width={width} height={height} loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} className="h-full w-full object-contain" />
      </span>
    );
  }
  return <DrawnCar car={car} color={color} width={width} className={className} />;
}

// The flat drawing: the car's colour (or a paint's), its length and its height, a cabin, a window and two wheels.
function DrawnCar({ car, color, width, className }) {
  const height = Math.round(width * 0.52);
  const paint = HEX.test(String(color)) ? color : HEX.test(String(car?.standIn?.color)) ? car.standIn.color : COLOR.paper;
  const { length = 4, height: tall = 1.6 } = car?.standIn || {};
  // Long cars fill the width; short ones sit in the middle of it.
  const span = width * (0.62 + 0.38 * Math.min(1, length / LONGEST));
  const left = (width - span) / 2;
  const bodyTop = height * 0.36;
  const bodyHeight = height * 0.4;
  const cabin = height * 0.34 * Math.min(1.5, Math.max(0.7, tall / 1.6));
  const wheel = height * 0.3;
  const edge = "0 0 0 1px rgb(var(--pl-ink) / 0.14)";
  return (
    <span aria-hidden="true" className={cn("relative block shrink-0", className)} style={{ width, height }}>
      <span className="absolute" style={{ left: left + span * 0.16, top: bodyTop - cabin + 3, width: span * 0.6, height: cabin, background: paint, borderRadius: `${height * 0.18}px ${height * 0.24}px 3px 3px`, boxShadow: edge }} />
      <span className="absolute bg-tint-sky" style={{ left: left + span * 0.27, top: bodyTop - cabin * 0.78 + 3, width: span * 0.36, height: cabin * 0.48, borderRadius: `${height * 0.1}px ${height * 0.14}px 2px 2px` }} />
      <span className="absolute" style={{ left, top: bodyTop, width: span, height: bodyHeight, background: paint, borderRadius: `${height * 0.14}px ${height * 0.2}px ${height * 0.1}px ${height * 0.1}px`, boxShadow: `inset 0 -${Math.max(2, height * 0.07)}px 0 rgb(var(--pl-ink) / 0.2), ${edge}` }} />
      {[0.13, 0.87].map((at) => (
        <span key={at} className="absolute rounded-full bg-ink-deep" style={{ left: left + span * at - (at > 0.5 ? wheel : 0), top: bodyTop + bodyHeight - wheel * 0.55, width: wheel, height: wheel, boxShadow: `inset 0 0 0 ${wheel * 0.28}px ${COLOR.inkDeep}, inset 0 0 0 ${wheel * 0.4}px ${COLOR.inkSoft}` }} />
      ))}
    </span>
  );
}
