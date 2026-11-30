// The car show's rosette, as it is everywhere in the show (the owner, 2026-11-19: one rosette throughout): the shared
// rosette (src/rpg/ui/Rosette.jsx), a picture of the same 3D rosette that is pinned on the Rosette Board in the garden,
// with the show's own word for the place on it. `place`: commended, second, first or best; `plain`: without its word,
// for decoration. With `label` it is an image that says it; without, decoration.
import { t } from "@/lib/i18n";
import { Rosette } from "@/rpg/ui/Rosette";

export function ShowRosette({ place, width = 44, label = "", plain = false, rotate = 0, className = "", lang }) {
  const at = ["commended", "second", "first", "best"].includes(place) ? place : "commended";
  return (
    <Rosette
      place={at}
      short={plain ? "" : t(`showMark_${at}`, lang)}
      label={label}
      size={width}
      rotate={rotate}
      className={`drop-shadow-[0_3px_3px_rgba(31,27,77,0.3)] ${className}`}
      style={{ width }}
    />
  );
}
