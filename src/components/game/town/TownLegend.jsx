import { ArrowDown, ChevronRight, House } from "lucide-react";
import { Sheet } from "@/components/game/ui";
import { TOWN_PLACES } from "@/components/game/town-places";
import { TOWN } from "@/game/town-layout";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DeskBoard, useWideScreen } from "@/design/desk";
import { CountBadge } from "@/design/primitives";
import { cuedPlace, useOutstandingPlaces } from "@/lib/activities";
import { Slot } from "@/lib/slots";

// The town directory: every place in Puttington, what each is for, and what the square's arrow and dot mean. A place is
// one target (mobile sweep #15, owner 2026-11-19): tapping it goes straight in (`onGoIn`, the owner's "Go in" of
// 2026-11-16), shown by a chevron, not by eight gold keys. Walking there is the square's own business: a tap on its sign.
// Each place carries what its sign carries (`badges`: Map id -> { text, tone, aria }, the same as the square's), else the
// pink dot when something waits there, and the place the arrow points at says "Next" (new 8). `cottage`: the player's own
// cottage on the plot, once Ministry Permits has given it to them (the slot "town.home" is filled); otherwise no row.
export default function TownLegend({ open, onOpenChange, onGoIn, badges = new Map(), cottage = false, lang }) {
  const wide = useWideScreen();
  const outstanding = useOutstandingPlaces();
  const cued = cuedPlace(outstanding);
  const places = [
    ...(cottage ? [{ id: "plot", name: t("homeDoorTitle", lang), line: t("placeHome", lang), icon: House, tint: "bg-tint-blush" }] : []),
    ...TOWN.buildings.map((building) => {
      const place = TOWN_PLACES[building.id];
      return { id: building.id, name: t(building.label, lang), line: t(place.purpose, lang), icon: place.icon, tint: place.tint };
    }),
  ].map((place) => ({ ...place, badge: badges.get(place.id) || null, waiting: outstanding.has(place.id), next: cued === place.id }));
  const go = (id) => {
    onOpenChange(false);
    onGoIn(id);
  };
  if (wide) return <TownDirectoryBoard open={open} onOpenChange={onOpenChange} places={places} go={go} lang={lang} />;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("townLegend", lang)} lang={lang}>
      <ul className="flex flex-col gap-2">
        {places.map((place) => (
          <li key={place.id}>
            <button
              type="button"
              data-testid={`directory-${place.id}`}
              aria-label={placeLabel(place, lang)}
              aria-describedby={`legend-line-${place.id}`}
              onClick={() => go(place.id)}
              className={cn("btn mb-1 min-h-[58px] w-full justify-start gap-3 rounded-card bg-white py-1.5 pl-2 pr-3 text-left font-body shadow-lip", place.next && "ring-[3px] ring-gold")}
            >
              <span aria-hidden="true" className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-tile", place.tint)}>
                <place.icon size={22} strokeWidth={2.4} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-display text-label font-bold leading-tight">{place.name}</span>
                  {place.next && <NextTag lang={lang} />}
                </span>
                <span className="truncate text-note font-bold leading-tight text-dim">{place.line}</span>
                {/* An optional layer's own line for the place (slot "place.line.<id>": the Records Office's Clerk). */}
                <span id={`legend-line-${place.id}`} className="truncate text-note font-extrabold leading-tight text-pop-deep empty:hidden">
                  <Slot name={`place.line.${place.id}`} lang={lang} />
                </span>
              </span>
              <Waiting place={place} />
              <ChevronRight aria-hidden="true" size={20} strokeWidth={2.8} className="shrink-0 text-dim" />
            </button>
          </li>
        ))}
      </ul>
      <Key lang={lang} />
      <p className="text-note font-bold text-dim">{t("townLegendTap", lang)}</p>
    </Sheet>
  );
}

// What a screen reader hears for a place: its name, what is waiting there, and "where to go next".
function placeLabel(place, lang) {
  const parts = [place.name, place.line];
  if (place.badge) parts.push(place.badge.aria);
  else if (place.waiting) parts.push(t("townLegendWaiting", lang));
  if (place.next) parts.push(t("townLegendNext", lang));
  return parts.join(". ");
}

// The sign's own badge (a count on pink, or how far along on mint), else the pink dot.
function Waiting({ place, className }) {
  if (place.badge) {
    return (
      <CountBadge aria-hidden="true" tone={place.badge.tone === "pop" ? "pop" : "mint"} className={cn("shrink-0", className)}>
        {place.badge.text}
      </CountBadge>
    );
  }
  if (place.waiting) return <span aria-hidden="true" className={cn("h-3 w-3 shrink-0 rounded-full border-2 border-white bg-pop", className)} />;
  return null;
}

function NextTag({ lang }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-gold py-px pl-1 pr-2 text-fine font-extrabold leading-tight text-ink">
      <ArrowDown size={13} strokeWidth={3} />
      {t("townLegendNextShort", lang)}
    </span>
  );
}

// What the arrow and the dot mean.
function Key({ lang, board = false }) {
  const row = board ? "flex items-center gap-2.5" : "flex items-center gap-3";
  const words = board ? "text-read font-extrabold" : "text-read font-bold";
  return (
    <dl className={board ? "flex items-center gap-7" : "flex flex-col gap-2 border-t-2 border-lip pt-3"}>
      <div className={row}>
        <dt className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
          <ArrowDown aria-hidden="true" size={16} strokeWidth={3} />
          <span className="sr-only">{t("townLegendNext", lang)}</span>
        </dt>
        <dd aria-hidden="true" className={words}>
          {t("townLegendNext", lang)}
        </dd>
      </div>
      <div className={row}>
        <dt className="flex h-6 w-6 shrink-0 items-center justify-center">
          <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-white bg-pop" />
          <span className="sr-only">{t("townLegendWaiting", lang)}</span>
        </dt>
        <dd aria-hidden="true" className={words}>
          {t("townLegendWaiting", lang)}
        </dd>
      </div>
    </dl>
  );
}

// On a computer (C17; chosen on the canvas "Ministry Permits: milestone 2 on a computer", the owner, 2026-11-16): the
// town's directory is a painted signboard, as at a park's gate: the eight places four across on the green board, each
// carrying what its sign carries, and the key to them along its foot. The player's cottage, when they have one, hangs
// at the board's top right rather than as a ninth card.
const BOARD = "#1F5A48";
const FRAME = "#E9D9B4";

function TownDirectoryBoard({ open, onOpenChange, places, go, lang }) {
  const cottage = places.find((place) => place.id === "plot");
  const buildings = places.filter((place) => place.id !== "plot");
  return (
    <DeskBoard
      open={open}
      onClose={() => onOpenChange(false)}
      title={t("townLegend", lang)}
      lang={lang}
      testid="town-directory"
      className="h-fit"
      surfaceClassName="rounded-key gap-5 p-7"
      surfaceStyle={{ background: BOARD, border: `10px solid ${FRAME}` }}
    >
      <div className="flex min-h-12 items-center gap-3.5">
        <span className="font-display text-head font-bold text-gold">{t("townName", lang)}</span>
        <span className="text-note font-extrabold uppercase tracking-[0.1em] text-[#CFE6D9]">{t("townTagline", lang)}</span>
        {cottage && (
          <button
            type="button"
            data-testid="directory-plot"
            aria-label={placeLabel(cottage, lang)}
            onClick={() => go("plot")}
            className={cn("btn mb-1 ml-auto h-12 gap-2.5 rounded-card bg-white py-1 pl-1.5 pr-3 font-body shadow-lip", cottage.next && "ring-[3px] ring-gold")}
          >
            <span aria-hidden="true" className={cn("flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-tile", cottage.tint)}>
              <cottage.icon size={20} strokeWidth={2.4} />
            </span>
            <span className="font-display text-label font-bold">{cottage.name}</span>
            <Waiting place={cottage} />
            <ChevronRight aria-hidden="true" size={20} strokeWidth={2.8} className="text-dim" />
          </button>
        )}
      </div>
      <ul className="grid grid-cols-4 gap-4">
        {buildings.map((place) => (
          <li key={place.id}>
            <button
              type="button"
              data-autofocus={place.next || undefined}
              data-testid={`directory-${place.id}`}
              aria-label={placeLabel(place, lang)}
              onClick={() => go(place.id)}
              className={cn("relative flex min-h-[150px] w-full flex-col items-start gap-2.5 rounded-card bg-white p-4 pb-12 text-left shadow-lip", place.next && "ring-[3px] ring-gold")}
            >
              <Waiting place={place} className="absolute right-3 top-3" />
              <span aria-hidden="true" className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-tile", place.tint)}>
                <place.icon size={24} strokeWidth={2.4} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="font-display text-name font-bold leading-tight">{place.name}</span>
                <span className="text-note font-bold leading-snug text-dim">{place.line}</span>
                <span className="text-note font-extrabold leading-snug text-pop-deep empty:hidden">
                  <Slot name={`place.line.${place.id}`} lang={lang} />
                </span>
              </span>
              {place.next && (
                <span className="absolute bottom-3.5 left-4">
                  <NextTag lang={lang} />
                </span>
              )}
              <ChevronRight aria-hidden="true" size={22} strokeWidth={2.8} className="absolute bottom-3.5 right-3.5 text-dim" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center rounded-2xl bg-white/10 px-5 py-3.5 text-paper">
        <Key lang={lang} board />
        <p className="ml-auto text-note font-bold opacity-85">{t("townLegendClick", lang)}</p>
      </div>
    </DeskBoard>
  );
}
