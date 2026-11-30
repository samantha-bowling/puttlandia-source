import { useRef } from "react";
import { cn } from "@/lib/utils";

// The frame round a 3D screen: the bar along the top, the thumb zone at the bottom, and the panel docked there.
// src/design/README.md says what to use when. Each passes its ref and any other props straight through (the map and
// Puttington measure the top bar and the dock, so the 3D keeps clear of them).

// The top bar: a key at each end and the title between. keys is the width of the end columns: 48 (Puttington and the
// districts), 52 (the hole), or 56 (the map, whose middle may shrink and whose items sit at the top).
const TOP_BAR_COLUMNS = {
  48: "grid-cols-[48px_1fr_48px] items-center gap-2 px-4",
  52: "grid-cols-[52px_1fr_52px] items-center gap-2 px-4",
  56: "grid-cols-[56px_minmax(0,1fr)_56px] items-start gap-1.5 px-3",
};

export function TopBar({ keys = 48, className, ...props }) {
  return <div {...props} className={cn("pointer-events-none absolute inset-x-0 top-0 z-hud grid safe-top", TOP_BAR_COLUMNS[keys], className)} />;
}

// The thumb zone: hints and the one gold key, centred over the bottom edge. Only its buttons take touches. The hole's
// sits higher and a little narrower, clear of the putt.
export function ThumbDock({ hole = false, className, ...props }) {
  return (
    <div
      {...props}
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-hud mx-auto flex max-w-md flex-col items-center gap-3",
        hole ? "px-6 pb-[max(2.25rem,env(safe-area-inset-bottom))]" : "px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]",
        className
      )}
    />
  );
}

// A panel docked to the bottom edge over the 3D: the citizen chooser in Puttington, the place card on the map.
export function DockPanel({ className, ...props }) {
  return (
    <section
      {...props}
      className={cn("absolute inset-x-0 bottom-0 z-hud mx-auto flex w-full max-w-md flex-col gap-3 rounded-t-sheet bg-paper px-5 pt-5 shadow-sheet safe-bottom", className)}
    />
  );
}

// The phone's pill (owner, 2026-11-30): a docked card folded to one line while the player is on the move, 16px off the
// sides and 24px off the bottom. The map's next-hole card (src/routes/world.jsx) and Puttington's thumb dock
// (src/routes/town.jsx) fold to it.
export const PILL_DOCK = "inset-x-4 bottom-[max(1.5rem,env(safe-area-inset-bottom))] w-auto gap-0 rounded-full px-1.5 !pb-1.5 pt-1.5 short:pt-1.5";

// An open card's handle on a phone: a swipe down on it folds the card to its pill (the card's chevron key does the
// same, for anyone who does not swipe). Drawn for the eye; the key is the control.
export function TuckHandle({ onTuck }) {
  const from = useRef(null);
  return (
    <div
      aria-hidden="true"
      onPointerDown={(event) => {
        from.current = event.clientY;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerUp={(event) => {
        if (from.current != null && event.clientY - from.current > 24) onTuck();
        from.current = null;
      }}
      className="-mb-1 -mt-3 flex h-6 touch-none justify-center"
    >
      <span className="mt-1.5 block h-1.5 w-10 rounded-full bg-lip" />
    </div>
  );
}
