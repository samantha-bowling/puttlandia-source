import * as Dialog from "@radix-ui/react-dialog";
import { PadLegend } from "@/design/pad";
import { usePageStopped } from "@/lib/player-store";
import { Link, useRouter } from "@tanstack/react-router";
import { backHref } from "@/lib/nav-trail";
import { ChevronLeft, Loader2, Lock, X } from "lucide-react";
import { GameIcon } from "@/components/game/icons";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { IconTile } from "@/design/primitives";
import { VAR } from "@/design/tokens";

// Puttlandia's game UI kit. Phone first: one column, big targets (48px and up), primary action in the
// thumb zone. The button and surface styles are in src/index.css (.btn-*, .surface, .eyebrow, .field).

// A full-height page of paper for the screens that are lists and forms rather than the 3D hole.
export function Screen({ children, className }) {
  return (
    <div className="min-h-dvh bg-paper">
      <main className={cn("mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pb-8 safe-top", className)}>{children}</main>
    </div>
  );
}

// The way back: to where the player was before this screen in this visit (src/lib/nav-trail.js; owner, 2026-11-16),
// or, on the first screen of a visit, to `to`, the screen's usual place. Its link is `to`, so it works without
// script, and a click with a modifier key opens `to` as a link would.
export function BackLink({ to = "/", search, replace, label, className, children }) {
  const router = useRouter();
  const goBack = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = backHref(router.state.location.href);
    if (!href) return;
    event.preventDefault();
    router.navigate({ href, replace });
  };
  return (
    // data-pad-back: what a controller's B presses on a screen with no dialog up (src/components/game/PadMenus.jsx).
    <Link to={to} search={search} replace={replace} aria-label={label} onClick={goBack} className={className} data-pad-back="">
      {children}
    </Link>
  );
}

// Back button, title, optional line under it, optional control on the right.
export function ScreenHeader({ title, subtitle, lang, backTo = "/", action }) {
  return (
    <header className="flex items-center gap-3">
      <BackLink to={backTo} label={t("back", lang)} className="btn btn-icon">
        <ChevronLeft aria-hidden="true" size={24} strokeWidth={3} />
      </BackLink>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-page font-bold leading-[1.1]">{title}</h1>
        {subtitle && <p className="text-note font-bold text-dim">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

// Two or three choices, one of them on.
// `fit`: each option as wide as its words need (the rest shared out), for a row whose words differ in length, such as
// the wardrobe's "Ace parties"; on a narrow screen the longest goes onto two lines in its own cell.
// `dark`: on a dark counter (the Garage), the row in deep ink and the chosen one in paper.
export function Segmented({ label, options, value, onChange, fit = false, dark = false }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("grid gap-1 rounded-control p-1", dark ? "bg-ink-deep" : "bg-tint-dune")}
      style={{ gridTemplateColumns: fit ? options.map(() => "minmax(0, auto)").join(" ") : `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {/* An option may be `disabled` (shown, not pressable, with its `aria` words read out instead of its label) or
          `gold` (Encore's tier, owner 2026-11-24): gold until chosen. */}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={option.aria || undefined}
          disabled={option.disabled || undefined}
          onClick={() => onChange(option.value)}
          className={cn(
            fit ? "min-h-11 px-2 py-1 leading-tight" : "h-11",
            "flex items-center justify-center gap-1 rounded-tile font-display text-label font-semibold transition-colors disabled:text-dim",
            dark ? (value === option.value ? "bg-paper text-ink" : "text-ink-soft") : value === option.value ? "bg-ink text-paper" : option.gold ? "bg-gold text-ink" : "text-ink"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// A setting: its name, an optional line of explanation, and a switch.
// `locked`: fixed by something outside the game, such as the device. It stays focusable, so its hint can be read out.
export function SwitchRow({ label, hint, checked, onChange, compact = false, locked = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={locked || undefined}
      onClick={locked ? undefined : () => onChange(!checked)}
      className={cn("surface flex w-full items-center justify-between gap-3 px-4 text-left", compact ? "min-h-11 py-1" : "min-h-14 py-2")}
    >
      <span className="flex flex-col">
        <span className={cn("font-extrabold", compact ? "text-read leading-tight" : "text-base")}>{label}</span>
        {hint && <span className={cn("font-bold text-dim", compact ? "text-xs leading-tight" : "text-note")}>{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-[30px] w-[52px] shrink-0 rounded-full p-[3px] transition-colors",
          checked ? "justify-end bg-turf-dark" : "justify-start bg-switch-off"
        )}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-ink">
          {locked && <Lock aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}

// When a sheet or dialog opens, focus goes to its main action (marked data-autofocus) if it has one.
export function focusMainAction(event) {
  const target = event.currentTarget.querySelector("[data-autofocus]");
  if (!target) return;
  event.preventDefault();
  target.focus({ preventScroll: true });
}

// A sheet that rises from the bottom edge. Used for settings and for the end of a hole.
// `scrim` darkens what is behind it; `locked` means it only closes through its own buttons.
export function Sheet({ open: wanted, onOpenChange, title, hideTitle = false, lang, scrim = true, locked = false, className, children }) {
  const block = (event) => locked && event.preventDefault();
  // While the reload notice is up (src/components/game/NewerSaveNotice.jsx), no other dialog opens over or under it.
  const frozen = usePageStopped();
  const open = wanted && !frozen;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {scrim && <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />}
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focusMainAction}
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          onInteractOutside={block}
          className={cn(
            "fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[94dvh] w-full max-w-md animate-sheet-up flex-col gap-4 overflow-y-auto rounded-t-sheet bg-paper px-5 pt-6 shadow-sheet safe-bottom no-scrollbar focus:outline-none",
            className
          )}
        >
          {hideTitle ? (
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="font-display text-page font-bold leading-[1.1]">{title}</Dialog.Title>
              {!locked && (
                <Dialog.Close aria-label={t("close", lang)} className="btn btn-icon">
                  <X aria-hidden="true" size={22} strokeWidth={3} />
                </Dialog.Close>
              )}
            </div>
          )}
          {children}
          {/* A controller in use: what A and B do here (src/design/pad.jsx). */}
          <PadLegend lang={lang} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A small dialog in the middle of the screen, over a scrim. Optionally headed like a shop counter: an icon on
// a tinted tile (`icon`, `tint`), a plain line saying what the place is for (`eyebrow`), the name, and a line
// in the game's voice (`subtitle`). `compact` keeps the header tight for a dialog that holds a long list.
// `header`: "full" (the counter's heading: tile, eyebrow, name, line), "strip" (one line saying where the player is,
// the place's small tile and its name: while a scene plays there, so the scene has the room) or "none" (the title is
// for screen readers only: a dialog whose content carries its own heading, as the Gazette's masthead does).
export function Modal({ open: wanted, onOpenChange, title, subtitle, eyebrow, icon: Icon, tint = "bg-tint-butter", compact = false, header = "full", onCloseAutoFocus, children }) {
  // While the reload notice is up, no other dialog opens over or under it.
  const frozen = usePageStopped();
  const open = wanted && !frozen;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focusMainAction}
          onCloseAutoFocus={onCloseAutoFocus}
          onClick={(event) => event.target === event.currentTarget && onOpenChange(false)}
          className="fixed inset-0 z-dialog flex justify-center overflow-y-auto p-4 focus:outline-none roomy:p-6"
        >
          {/* Centred by its own margins, not the container's: a dialog taller than the screen then scrolls from its top,
              where centring would push its top out of reach. */}
          <div className={cn("my-auto flex w-full max-w-sm animate-pop-in flex-col gap-4 rounded-sheet bg-paper px-[18px] pb-[22px] roomy:px-[22px] [&_.btn-primary]:whitespace-nowrap [&_.btn-primary]:text-head roomy:[&_.btn-primary]:text-2xl", header === "full" ? "pt-7" : "pt-[18px]")}>
            {header === "strip" ? (
              <div data-testid="modal-strip" className="flex min-w-0 items-center gap-2.5">
                {Icon && <IconTile icon={Icon} iconSize={20} size={10} tint={tint} />}
                <Dialog.Title className="min-w-0 font-display text-name font-bold leading-[1.1] [overflow-wrap:anywhere]">{title}</Dialog.Title>
              </div>
            ) : header === "none" ? (
              <Dialog.Title className="sr-only">{title}</Dialog.Title>
            ) : (
              <div className="flex flex-col items-center gap-1 text-center">
                {Icon && (
                  <IconTile icon={Icon} iconSize={compact ? 24 : 28} size={compact ? 12 : 14} tint={tint} className="mb-1.5 shrink" />
                )}
                {eyebrow && <p className="eyebrow">{eyebrow}</p>}
                <Dialog.Title className={cn("font-display font-bold leading-[1.1]", compact ? "text-key" : "text-page")}>{title}</Dialog.Title>
                {subtitle && <p className="text-sm font-bold text-dim">{subtitle}</p>}
              </div>
            )}
            {children}
            {/* A controller in use: what A and B do here (src/design/pad.jsx). */}
            <PadLegend />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A passport stamp: a dashed ring of ink, slightly crooked, as if thumped down by a bored official.
const STAMP_TILT = [-8, 6, -4, 5, -6, 3, -3];

export function Stamp({ icon, color, earned = true, size = 64, index = 0 }) {
  if (!earned) {
    return (
      <span
        aria-hidden="true"
        className="flex items-center justify-center rounded-full border-[3px] border-dashed border-dash bg-tint-sand text-dim"
        style={{ width: size, height: size }}
      >
        <Lock size={size * 0.36} strokeWidth={2.4} />
      </span>
    );
  }
  const ink = `color-mix(in srgb, ${color} 62%, ${VAR.ink})`;
  return (
    <span
      aria-hidden="true"
      className="flex items-center justify-center rounded-full border-[3px] border-dashed"
      style={{
        width: size,
        height: size,
        color: ink,
        borderColor: ink,
        background: `color-mix(in srgb, ${color} 20%, #FFFFFF)`,
        transform: `rotate(${STAMP_TILT[index % STAMP_TILT.length]}deg)`,
      }}
    >
      <GameIcon name={icon} size={size * 0.44} />
    </span>
  );
}

// A number with a label under it.
export function StatChip({ value, label }) {
  return (
    <div className="surface flex flex-col items-center gap-0.5 px-1.5 py-3 text-center">
      <span className="whitespace-nowrap font-display text-xl font-bold leading-tight roomy:text-2xl">{value}</span>
      <span className="text-xs font-extrabold text-dim">{label}</span>
    </div>
  );
}

export function Spinner({ label, className }) {
  return (
    <div role="status" className={cn("flex flex-col items-center justify-center gap-3 py-10 text-dim", className)}>
      <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin" />
      <span className="text-sm font-bold">{label}</span>
    </div>
  );
}

// What a list says when it has nothing in it, with somewhere to go next.
export function EmptyState({ children, action }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-card bg-tint-sand px-5 py-8 text-center">
      <p className="text-read font-bold text-dim">{children}</p>
      {action}
    </div>
  );
}