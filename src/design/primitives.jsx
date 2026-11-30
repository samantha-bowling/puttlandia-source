import { cn } from "@/lib/utils";

// Small parts the screens share. src/design/README.md says what to use when.

// A count on pink, or how far along on mint. Ink on both: white on pink does not pass.
export function CountBadge({ tone = "pop", className, children, ...props }) {
  return (
    <span
      {...props}
      className={cn(
        "flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 font-body text-xs font-extrabold text-ink",
        tone === "pop" ? "bg-pop" : "bg-tint-mint",
        className
      )}
    >
      {children}
    </span>
  );
}

// A short line on paper over the 3D: a hint ("Tap to walk", the default size) or a tag under a title (size "tag").
export function Pill({ as: Tag = "p", size = "hint", className, ...props }) {
  return <Tag {...props} className={cn("rounded-full bg-paper font-extrabold", size === "tag" ? "px-3 py-0.5 text-fine" : "px-3.5 py-1.5 text-sm", className)} />;
}

// A count on the HUD in a white pill: the hole's stroke counter (size "large", 52px) or the map's stars and balls (48px).
export function Readout({ size = "medium", className, ...props }) {
  return (
    <div
      {...props}
      className={cn("flex items-center rounded-full bg-white shadow-lip", size === "large" ? "h-[52px] gap-2 px-5" : "h-12 gap-2 px-4", className)}
    />
  );
}

// An icon on its tint: a dialog's header, a way to play, a built hole. `size` is the tile in Tailwind units (12, 14, 16),
// `iconSize` the icon in pixels.
const TILE = { 10: "h-10 w-10", 12: "h-12 w-12", 14: "h-14 w-14", 16: "h-16 w-16" };
export function IconTile({ icon: Icon, iconSize = 28, size = 14, tint, className, style, children }) {
  return (
    <span aria-hidden="true" style={style} className={cn("flex shrink-0 items-center justify-center rounded-control", TILE[size], tint, className)}>
      {Icon ? <Icon size={iconSize} strokeWidth={2.3} /> : children}
    </span>
  );
}
