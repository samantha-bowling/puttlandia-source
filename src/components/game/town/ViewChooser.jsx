import { useRef, useState } from "react";
import { Bird, Check, Eye, User } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { radioKeys, radioTab } from "@/design/radio";

// Puttington's view key and its chooser (owner, 2026-11-23): the key shows the view the player has (a bird overhead,
// the bird's-eye view, since the map is the directory's icon from 2026-11-29;
// a person over the shoulder, an eye through their eyes) and opens the three to choose from. The same choice is in
// Settings ("Puttington view"). The camera itself is src/game/town/camera.js.
export const VIEW_CHOICES = Object.freeze([
  { value: "overhead", label: "townViewOverhead", sub: "townViewOverheadSub", Icon: Bird },
  { value: "street", label: "townViewStreet", sub: "townViewStreetSub", Icon: User },
  { value: "eye", label: "townViewEye", sub: "townViewEyeSub", Icon: Eye },
]);

export function viewChoice(value) {
  return VIEW_CHOICES.find((choice) => choice.value === value) || VIEW_CHOICES[0];
}

// `side`: where the list opens: below the key (under Settings), or above it ("top": the phone's thumb keys, owner 2026-11-30).
export function ViewChooser({ view, onChange, lang, className, side = "bottom" }) {
  const [open, setOpen] = useState(false);
  const chosenRef = useRef(null);
  const current = viewChoice(view);
  const chosen = VIEW_CHOICES.indexOf(current);
  const label = tf("townViewKey", lang, { name: t(current.label, lang) });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} title={label} data-testid="town-view-key" className={cn("btn btn-icon pointer-events-auto", className)}>
          <current.Icon aria-hidden="true" size={22} strokeWidth={2.6} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align="end"
        sideOffset={10}
        collisionPadding={16}
        // Opened, the view the player has is the one in focus, as in any choice of one.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          chosenRef.current?.focus();
        }}
        aria-label={t("townViewTitle", lang)}
        data-testid="town-view-chooser"
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(300px,calc(100vw-2rem))] overflow-y-auto rounded-card border-0 bg-paper p-3 text-ink shadow-sheet"
      >
        <p className="mx-1 mb-1.5 font-display text-head font-bold">{t("townViewTitle", lang)}</p>
        {/* One Tab stop, the arrow keys move the choice (src/design/radio.js); Enter or a tap chooses and closes. */}
        <div role="radiogroup" aria-label={t("townViewTitle", lang)} className="flex flex-col gap-1" onKeyDown={(event) => radioKeys(event, VIEW_CHOICES.length, chosen, (i) => onChange(VIEW_CHOICES[i].value))}>
          {VIEW_CHOICES.map(({ value, label: name, sub, Icon }, i) => {
            const checked = value === current.value;
            return (
              <button
                key={value}
                ref={checked ? chosenRef : undefined}
                type="button"
                role="radio"
                tabIndex={radioTab(i, chosen, VIEW_CHOICES.length)}
                aria-checked={checked}
                onClick={() => {
                  onChange(value);
                  setOpen(false);
                }}
                className={cn("flex min-h-[60px] w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors", checked ? "bg-tint-butter" : "bg-white")}
              >
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-tile", checked ? "bg-white" : "bg-paper")}>
                  <Icon aria-hidden="true" size={20} strokeWidth={2.6} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-display text-label font-semibold">{t(name, lang)}</span>
                  <span className="text-note font-bold text-dim">{t(sub, lang)}</span>
                </span>
                {checked && <Check aria-hidden="true" size={20} strokeWidth={3} className="shrink-0" />}
              </button>
            );
          })}
        </div>
        <p className="mx-1 mt-2 text-note font-bold text-dim">{t("townViewNote", lang)}</p>
      </PopoverContent>
    </Popover>
  );
}
