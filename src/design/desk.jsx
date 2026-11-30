import { useRef, useState, useSyncExternalStore } from "react";
import { PadLegend } from "@/design/pad";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import { X } from "lucide-react";
import { focusMainAction } from "@/components/game/ui";
import { t } from "@/lib/i18n";
import { usePageStopped } from "@/lib/player-store";
import { cn } from "@/lib/utils";

// Centred with inset-0 and m-auto rather than a translate, so the pop-in's own transform does not move them.
//
// Desktop first (docs/design/reconciliation.md C17, the owner, 2026-11-15). On a computer the Ministry layer is
// designed for the wide window, not a phone column beside the town: one thing up close is a landscape card
// (`DeskCard`), a collection is one wide board (`DeskBoard`). A phone keeps its sheets: a screen asks
// `useWideScreen()` and draws its phone shape when it is false.
//
// Consistent, not the same (the owner): these fix only the skeleton (where things sit, the scrim, the close key, the
// tabs, where focus goes). The material is each screen's own: the corkboard's cork, the rack's wire, the census
// clipboard, Gill's counter. So a card has no surface of its own unless the screen gives it one (`surface`), and a
// board's surface is always the screen's.

// A computer's window: wide enough for two columns, and tall enough that a card does not scroll.
export const WIDE_SCREEN = "(min-width: 1024px) and (min-height: 600px)";

export function useWideScreen() {
  const list = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(WIDE_SCREEN) : null);
  return useSyncExternalStore(
    (listener) => {
      const media = list();
      media?.addEventListener?.("change", listener);
      return () => media?.removeEventListener?.("change", listener);
    },
    () => Boolean(list()?.matches),
    () => false
  );
}

// The round close key, the same as every sheet's.
export function DeskCloseKey({ lang, className }) {
  return (
    <Dialog.Close aria-label={t("close", lang)} className={cn("btn btn-icon flex-none", className)}>
      <X aria-hidden="true" size={22} strokeWidth={3} />
    </Dialog.Close>
  );
}

// One thing up close on a computer: the thing itself on the left (a note, a card, a picture, a form), who and what
// and the choice on the right, over the dimmed scene. `title` is for screen readers; the right column shows its own
// heading. `locked`: it closes only through its own keys. Focus goes to the main action (data-autofocus).
// `scrimStyle`: a darker scrim, for a card over another sheet. `surfaceClassName` and `surfaceStyle`: the card's own
// material; with neither, the objects stand on the scrim by themselves, as they do on a phone.
export function DeskCard({ open = true, onClose, title, left, right, lang, locked = false, testid, className, leftClassName, rightClassName, scrimStyle, surfaceClassName, surfaceStyle }) {
  const bare = !surfaceClassName && !surfaceStyle;
  const frozen = usePageStopped();
  const block = (event) => locked && event.preventDefault();
  return (
    <Dialog.Root open={open && !frozen} onOpenChange={(next) => !next && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className={cn("fixed inset-0 animate-fade-in bg-scrim", scrimStyle ? "z-dialog" : "z-scrim")} style={scrimStyle} />
        <Dialog.Content
          data-testid={testid}
          aria-describedby={undefined}
          onOpenAutoFocus={focusMainAction}
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          onInteractOutside={block}
          className={cn(
            "fixed inset-0 z-dialog m-auto grid h-fit max-h-[92vh] w-[min(920px,92vw)] animate-pop-in grid-cols-[1.2fr_1fr] gap-8 overflow-y-auto p-8 text-ink focus:outline-none",
            !bare && "rounded-sheet shadow-sheet",
            surfaceClassName,
            className
          )}
          style={surfaceStyle}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className={cn("flex min-w-0 flex-col justify-center gap-5 py-2", leftClassName)}>{left}</div>
          <div className={cn("relative flex min-h-[380px] min-w-0 flex-col gap-4", rightClassName)}>
            {!locked && <DeskCloseKey lang={lang} className="absolute right-0 top-0" />}
            {right}
            {/* A controller in use: what A and B do here (src/design/pad.jsx). */}
            <PadLegend lang={lang} className="mt-auto" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A collection on a computer: one wide board over the dimmed scene, its header above it (`tabs`: the screen's own tab
// keys, `status`: a short count or line) with the close key, and the board itself (`children`) laid out by the screen,
// its items side by side. `surface`: the board's own material as classes and style (cork, leather, paper, the rack's
// wire); plain paper when left out.
// `titleShown` false: the board's own content carries its heading (the Gazette's masthead), so the title above it is
// for screen readers only.
export function DeskBoard({ open = true, onClose, title, titleShown = true, tabs, status, lang, testid, surfaceClassName, surfaceStyle, className, children }) {
  const frozen = usePageStopped();
  return (
    <Dialog.Root open={open && !frozen} onOpenChange={(next) => !next && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-dialog animate-fade-in bg-scrim" />
        {/* The scrim on the dialogs' layer: a board opened from a building's sheet (the rack from the Post Office) dims
            that sheet too, rather than leaving it bright behind the board's title. */}
        <Dialog.Content
          data-testid={testid}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            focusMainAction(event);
            if (!event.defaultPrevented) {
              event.preventDefault();
              event.currentTarget.querySelector("[data-desk-board]")?.focus({ preventScroll: true });
            }
          }}
          className={cn("fixed inset-0 z-dialog m-auto flex h-[min(720px,92vh)] w-[min(1120px,94vw)] animate-pop-in flex-col gap-3 text-ink focus:outline-none", className)}
        >
          <div className="flex min-h-12 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {tabs ? (
                <div role="tablist" className="flex items-center gap-2.5">
                  {tabs}
                </div>
              ) : titleShown ? (
                <Dialog.Title className="font-display text-page font-bold leading-[1.1] text-white">{title}</Dialog.Title>
              ) : null}
              {status && <span className="ml-1 text-read font-extrabold text-white">{status}</span>}
            </div>
            {(tabs || !titleShown) && <Dialog.Title className="sr-only">{title}</Dialog.Title>}
            <DeskCloseKey lang={lang} />
          </div>
          <div data-desk-board tabIndex={-1} className={cn("relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-card bg-paper shadow-sheet outline-none", surfaceClassName)} style={surfaceStyle}>
            {children}
          </div>
          <PadLegend lang={lang} tone="paper" />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A tab key in a board's header: the one shown dark, the others paper.
export function DeskTab({ selected, onClick, children, testid, controls, id }) {
  return (
    <button
      type="button"
      id={id}
      role="tab"
      aria-selected={selected}
      aria-controls={controls}
      data-testid={testid}
      onClick={onClick}
      className={cn("min-h-11 rounded-full px-5 text-label font-extrabold", selected ? "bg-ink text-white" : "bg-paper text-ink")}
    >
      {children}
    </button>
  );
}

// --- Round two of the skeleton (the owner, 2026-11-16) ---------------------------------------------------------------
//
// DeskCard's right column floats on the scrim and pushes its keys to the foot. For milestone 2's screens the owner
// approved two shapes with one rhythm instead: 16 inside a panel, 24 between an object and its keys, 56 between
// columns, and keys that follow their content rather than sinking to the bottom.

// One thing up close, then its keys: the object centred at `width`, its keys underneath at the same width, the close
// key just outside its top right corner. For a letter, a page, a slip, a passport. `locked`: it closes only through its
// own keys. `scrimStyle`: a darker scrim, for a stage over another dialog.
export function DeskStage({ open = true, onClose, title, lang, testid, width = 640, keys, locked = false, scrimStyle, describedBy, className, children }) {
  const frozen = usePageStopped();
  const block = (event) => locked && event.preventDefault();
  return (
    <Dialog.Root open={open && !frozen} onOpenChange={(next) => !next && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className={cn("fixed inset-0 animate-fade-in bg-scrim", scrimStyle ? "z-dialog" : "z-scrim")} style={scrimStyle} />
        <Dialog.Content
          data-testid={testid}
          aria-describedby={describedBy}
          onOpenAutoFocus={focusMainAction}
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          onInteractOutside={block}
          className={cn("fixed inset-0 z-dialog m-auto h-fit max-h-[94vh] animate-pop-in overflow-y-auto px-[76px] py-4 text-ink focus:outline-none", className)}
          style={{ width: `min(${width + 152}px, 98vw)` }}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="relative flex flex-col gap-6">
            {!locked && <DeskCloseKey lang={lang} className="absolute -right-[72px] top-0" />}
            {children}
            {keys}
            <PadLegend lang={lang} tone="paper" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A thing and a choice: the object on the left, a paper panel on the right holding who, what and the keys, the close
// key in the panel's own corner, both centred on one line. The panel is as tall as its content. `panelWidth` sets the
// panel; `panelClassName` and `panelStyle` give it a screen's own material (paper by default). `stacked`: opened from
// inside another desk (a story drive's start slip over the Records Office), so it lands on the stack layer above it.
export function DeskPanel({ open = true, onClose, title, lang, testid, left, panel, panelWidth = 400, locked = false, stacked = false, scrimStyle, panelClassName, panelStyle, className, onCloseAutoFocus }) {
  const frozen = usePageStopped();
  const block = (event) => locked && event.preventDefault();
  return (
    <Dialog.Root open={open && !frozen} onOpenChange={(next) => !next && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className={cn("fixed inset-0 animate-fade-in bg-scrim", stacked ? "z-stack" : scrimStyle ? "z-dialog" : "z-scrim")} style={scrimStyle} />
        <Dialog.Content
          data-testid={testid}
          aria-describedby={undefined}
          onOpenAutoFocus={focusMainAction}
          onCloseAutoFocus={onCloseAutoFocus}
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          onInteractOutside={block}
          className={cn("fixed inset-0 m-auto grid h-fit max-h-[94vh] w-[min(1040px,94vw)] animate-pop-in items-center gap-14 overflow-y-auto p-4 text-ink focus:outline-none", stacked ? "z-stack" : "z-dialog", className)}
          style={{ gridTemplateColumns: `minmax(0,1fr) ${panelWidth}px` }}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="relative flex min-w-0 justify-center">{left}</div>
          <div className={cn("relative flex flex-col gap-4 rounded-sheet bg-paper p-7 shadow-sheet", panelClassName)} style={panelStyle}>
            {!locked && <DeskCloseKey lang={lang} className="absolute right-5 top-5" />}
            {panel}
            <PadLegend lang={lang} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// A panel's heading: an eyebrow over a title, kept clear of the close key.
export function DeskPanelHead({ eyebrow, title, children }) {
  return (
    <div className="flex min-h-12 flex-col justify-center gap-1 pr-14">
      {eyebrow && <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-dim">{eyebrow}</span>}
      {title && <h2 className="m-0 font-display text-title font-bold leading-[1.1]">{title}</h2>}
      {children}
    </div>
  );
}

// When the player last pressed Tab: a key's tooltip shows on focus only when Tab brought it there.
let lastTab = 0;
if (typeof window !== "undefined") window.addEventListener("keydown", (event) => event.key === "Tab" && (lastTab = Date.now()), true);

// A key that says what it does (the owner, 2026-11-16: "Write to the Ministry isn't clear as to what that is"). On a
// computer the explanation is a tooltip, beside the key, on hover and on keyboard focus (never on the focus a dialog
// gives its gold key as it opens, which would greet every visit with a tooltip). On a phone, where nothing hovers, it is
// a line under the key's label, always there. `children(line)` draws the key: put `line` inside it, after the label;
// it is null on a computer. `side`: where the tooltip sits (left, so it never covers the key below).
export function ExplainedKey({ line, side = "left", children }) {
  const wide = useWideScreen();
  const trigger = useRef(null);
  const [shown, setShown] = useState(false);
  if (!wide) return children(<span className="block text-balance text-center font-body text-note font-bold leading-snug opacity-80">{line}</span>);
  const ask = (next) => {
    const key = trigger.current;
    setShown(next && Boolean(key) && (key.matches(":hover") || (key.matches(":focus-visible") && Date.now() - lastTab < 1000)));
  };
  return (
    <Tooltip.Provider delayDuration={350}>
      <Tooltip.Root open={shown} onOpenChange={ask}>
        <Tooltip.Trigger asChild ref={trigger}>
          {children(null)}
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content side={side} sideOffset={16} collisionPadding={16} className="z-dialog max-w-[300px] animate-fade-in rounded-control bg-ink px-4 py-3 text-note font-bold leading-snug text-white shadow-sheet">
            {line}
            <Tooltip.Arrow width={14} height={7} className="fill-ink" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

// A page on a computer (the golf game's own screens, 2026-11-16): the same paper as a phone's Screen, its column 1120
// wide instead of 448, so a screen can lay its content side by side under the usual header.
export function DeskScreen({ width = 1120, className, children }) {
  return (
    <div className="min-h-dvh bg-paper">
      <main className={cn("mx-auto flex min-h-dvh flex-col gap-7 px-6 pb-12 pt-8", className)} style={{ width: `min(${width}px, 100%)` }}>
        {children}
      </main>
    </div>
  );
}
