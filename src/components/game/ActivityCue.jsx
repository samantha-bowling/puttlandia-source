import { X } from "lucide-react";

// The sign of the one place to go next (cuedPlace in src/lib/activities.js) carries a small close button, so the
// player can wave the arrow away and it moves on to the next place. The arrow itself stands in the 3D scene
// (setCue in src/game/town.js).
export default function ActivityCue({ onDismiss, dismissLabel }) {
  return (
    onDismiss && (
        <span
          role="button"
          tabIndex={0}
          aria-label={dismissLabel}
          title={dismissLabel}
          onClick={(event) => {
            event.stopPropagation();
            onDismiss();
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            event.stopPropagation();
            onDismiss();
          }}
          className="absolute -right-2 -top-3 flex h-6 w-6 items-center justify-center rounded-full bg-white text-ink shadow-lip before:absolute before:-inset-2 before:content-['']"
        >
          <X aria-hidden="true" size={14} strokeWidth={3.2} />
        </span>
    )
  );
}