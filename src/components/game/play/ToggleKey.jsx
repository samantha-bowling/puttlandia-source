// A two-state key in the pause menu: mint when on, plain when off. `stacked`: icon over label, for three across a phone.
// `disabled`: shown dimmed and does nothing (voices with the effects off: voices are effects, as in Settings).
export default function ToggleKey({ on, onClick, icon: Icon, label, stacked = false, disabled = false }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      className={`btn mb-1 rounded-control font-semibold ${stacked ? "h-[68px] min-w-0 flex-col gap-1 px-1 text-read leading-tight" : "h-14 text-label"} ${on && !disabled ? "bg-tint-mint shadow-lip-mint" : "bg-white text-dim shadow-lip"} ${disabled ? "opacity-50" : ""}`}
    >
      <Icon aria-hidden="true" size={22} strokeWidth={2.4} className="shrink-0" />
      {label}
    </button>
  );
}
