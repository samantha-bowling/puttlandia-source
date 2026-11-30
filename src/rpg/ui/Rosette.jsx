// The rosette (docs/design/m3b-customs.md 2.1, 6; rpg-design 13.1): its place written in the middle. Made first for
// Fondant Hills' Judging; the car show's in milestone 5. Shared. Since 2026-11-22 a picture of the owner's own rosette
// (src/lib/rosette.js; public/rosettes, rendered by `npm run model:pictures`), the same one the garden's Rosette Board
// pins, in the place's colours, with the words written on its plain middle (so they can be in any language).
//
//   place   "first" | "second" | "third" | "commended" | "best": British show colours (src/lib/rosette.js), First blue,
//           Second red, Third gold, Highly Commended green, Best in Show gold ringed in ink (docs/design/m5-pastimes.md 7.1)
//   short   the words in the middle ("1st"); always drawn when given, so colour never carries the meaning
//   label   what a screen reader hears ("Rosette: 1st"); without it, decoration
//   size    its width (a class may widen it); its height follows the picture's
import { PLACE_COLOURS, ROSETTE_PICTURE, ROSETTE_PLACES } from "@/lib/rosette";

export const ROSETTE_COLOURS = PLACE_COLOURS;

export function Rosette({ place, short, label, size = 58, rotate = 0, className = "", style }) {
  const at = ROSETTE_PLACES.includes(place) ? place : "first";
  const words = short == null ? "" : String(short);
  const face = ROSETTE_PICTURE.face * size;
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : "true"}
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, aspectRatio: `1 / ${ROSETTE_PICTURE.ratio}`, transform: rotate ? `rotate(${rotate}deg)` : undefined, ...style }}
    >
      <img src={`/rosettes/${at}.png`} alt="" draggable={false} className="block h-full w-full" />
      {words && (
        <span
          aria-hidden="true"
          className="absolute flex items-center justify-center text-center font-bold leading-none"
          style={{
            left: `${ROSETTE_PICTURE.middleX * 100}%`,
            top: `${ROSETTE_PICTURE.middleY * 100}%`,
            width: `${ROSETTE_PICTURE.face * 100}%`,
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            fontFamily: "DynaPuff, system-ui",
            fontSize: Math.max(7, face * (words.length > 3 ? 0.36 : 0.48)),
            color: "#1F1B4D",
          }}
        >
          {words}
        </span>
      )}
    </span>
  );
}
