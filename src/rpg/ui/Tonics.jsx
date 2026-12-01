import { lendable } from "@/rpg/dress";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { soundFX } from "@/lib/sound";
import { Sheet } from "@/components/game/ui";
import ModelPicture from "@/components/game/shop/ModelPicture";
import { DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";
import { PLANTS, emptyGarden } from "@/game/home-layout";
import { grownPreview } from "@/game/home-preview";
import { TONICS, TONIC_IDS, hybridOf } from "@/game/tonic-list";
import { VEG_PLANTS, almanacPage, almanacTally, tendProblem, tonicSuits } from "@/game/tonics";
import { GIANT_DAYS } from "@/game/crop-dress";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useMinistryState } from "@/rpg/store";

// The garden's tonics and the Gardener's Almanac on screen (docs/design/produce-show.md, phase 2; the owner's mockups,
// 2026-11-24): the tonics to tend a growing vegetable plant with, each pictured as it would come up on that plant, and the
// Almanac's pages, one a vegetable, each variant grown in full and the rest as silhouettes with a hint.

const plantWord = (plant, lang) => t(`plant_${plant}`, lang);
export const tonicName = (id, lang) => t(`tonic_${id}`, lang);
function tonicLine(id, lang) {
  const tonic = TONICS[id];
  if (tonic.only) return tf("tonicOnly", lang, { plant: plantWord(tonic.only, lang) });
  if (tonic.season) return t("gardenTendSeason", lang);
  return t(`tonicDo_${id}`, lang);
}
// A vegetable's name in the Almanac: the plant, a single tonic's variant, or a hybrid of two.
export function variantName(plant, treat, lang) {
  const name = plantWord(plant, lang);
  const hybrid = hybridOf(plant, treat);
  if (hybrid) return t(`hybrid_${hybrid}`, lang);
  if (!treat.length) return tf("variant_plain", lang, { plant: name });
  if (treat.length === 1) return tf(`variant_${treat[0]}`, lang, { plant: name });
  return tf("variant_two", lang, { plant: name, a: tonicName(treat[0], lang), b: tonicName(treat[1], lang) });
}
// How a variant is pictured: its plant a week on (a Giant at its fortnight), so what the tonics do has shown.
const pictureOf = (plant, treat, colorway, dress = null) => {
  const spec = grownPreview(plant, colorway, treat, treat.includes("giant") ? GIANT_DAYS : 7);
  return dress && spec?.crop ? { ...spec, crop: { ...spec.crop, dress } } : spec;
};

// The chips under a tended plant: its tonics so far, and what is left to do.
export function TonicChips({ entry, room, lang }) {
  const had = entry.treat || [];
  if (!had.length && room === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5" data-testid="tonic-chips">
      {had.map((id) => (
        <span key={id} className="rounded-full bg-tint-lilac px-2.5 py-1 text-note font-extrabold">
          {tonicName(id, lang)}
        </span>
      ))}
      {had.length === 1 && room === 1 && <span className="rounded-full px-2.5 py-1 text-note font-extrabold text-dim shadow-[inset_0_0_0_2px_rgb(var(--pl-lip))]">{t("gardenTendMore", lang)}</span>}
      {had.length >= 2 && <span className="rounded-full px-2.5 py-1 text-note font-extrabold text-dim shadow-[inset_0_0_0_2px_rgb(var(--pl-lip))]">{t("gardenTendFull", lang)}</span>}
    </div>
  );
}

// The tonics a growing plant can be tended with, as tiles, the chosen one gold; then the key that uses it.
export function TonicPicker({ entry, left, today, onUse, desk = false, lang }) {
  const [chosen, setChosen] = useState(null);
  const choices = TONIC_IDS.filter((id) => tonicSuits(id, entry.plant) && (left[id] || 0) > 0 && !(entry.treat || []).includes(id));
  const usable = (id) => !tendProblem(entry, id, today, left);
  const pick = chosen && usable(chosen) ? chosen : null;
  return (
    <div className="flex flex-col gap-2" data-testid="tonic-picker">
      <p className="eyebrow">{t("gardenTendChoose", lang)}</p>
      {!choices.length ? (
        <p className="text-note font-bold text-dim">{t("gardenTendNone", lang)}</p>
      ) : (
        <div className={cn("grid grid-cols-3", desk ? "gap-2.5" : "gap-2")}>
          {choices.map((id) => {
            const ok = usable(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={pick === id}
                aria-disabled={!ok}
                onClick={() => ok && setChosen(id)}
                className={cn("relative flex flex-col items-center gap-0.5 rounded-tile bg-white px-1.5 pb-2 pt-1.5 text-center shadow-lip", pick === id && "ring-[3px] ring-gold", !ok && "opacity-60")}
              >
                <span aria-hidden="true" className="absolute -right-1 -top-1.5 rounded-full bg-ink px-1.5 font-display text-fine font-bold text-paper">
                  {left[id]}
                </span>
                <ModelPicture spec={pictureOf(entry.plant, [...(entry.treat || []), id], entry.colorway)} className="h-16 w-full" fallback={<span className="absolute inset-[18%] rounded-[40%] bg-tint-mint" />} />
                <b className="text-read font-extrabold leading-tight">{tonicName(id, lang)}</b>
                <span className="text-fine font-bold text-dim">{tonicLine(id, lang)}</span>
              </button>
            );
          })}
        </div>
      )}
      <p className="text-note font-bold text-dim">{tf("gardenTendNote", lang, { plant: plantWord(entry.plant, lang).toLowerCase() })}</p>
      {pick && (
        <button type="button" data-autofocus onClick={() => (onUse(pick), setChosen(null))} className="btn btn-primary">
          {tf("gardenTendUse", lang, { tonic: tonicName(pick, lang) })}
        </button>
      )}
      <p className="text-fine font-bold text-dim">{t("gardenTendFrom", lang)}</p>
    </div>
  );
}

// --- The Gardener's Almanac ---

function dateText(day, lang) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
function hintFor(treat, lang, hybrid = null) {
  if (hybrid) return t(`hybridRiddle_${hybrid}`, lang);
  const id = treat[0];
  if (!id) return t("almanacTryPlain", lang);
  return TONICS[id]?.earned ? t("almanacEarned", lang) : tf("almanacTry", lang, { tonic: tonicName(id, lang) });
}

function VariantCard({ plant, variant, chosen, onPick, lang, big = false }) {
  const grown = Boolean(variant.grown);
  const name = grown ? variantName(plant, variant.treat, lang) : t(variant.hybrid ? "almanacSecretOne" : "almanacNotYet", lang);
  const sub = grown ? (variant.grown.n === 1 ? t("almanacGrownOnce", lang) : tf("almanacGrownTimes", lang, { n: variant.grown.n })) : hintFor(variant.treat, lang, variant.hybrid);
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={chosen}
      aria-label={`${name}. ${sub}`}
      className={cn("flex flex-col gap-1 rounded-tile bg-white p-2 text-left shadow-lip", chosen && "ring-4 ring-gold")}
    >
      <span className={cn("relative block overflow-hidden rounded-xl", grown ? "bg-paper" : "bg-tint-sand")}>
        <ModelPicture spec={pictureOf(plant, variant.treat)} className={cn("w-full", big ? "h-28" : "h-24", !grown && "opacity-20 brightness-0")} />
      </span>
      <b className={cn("text-read font-extrabold leading-tight", !grown && "text-dim")}>{name}</b>
      <span className="text-fine font-bold text-dim">{sub}</span>
    </button>
  );
}

function PlantSwitch({ plant, onPlant, lang }) {
  return (
    <div role="group" aria-label={t("almanacPlants", lang)} className="flex gap-1 rounded-full bg-tint-sand p-1">
      {VEG_PLANTS.map((id) => (
        <button key={id} type="button" aria-pressed={plant === id} onClick={() => onPlant(id)} className={cn("min-h-[44px] min-w-0 flex-1 rounded-full px-1 font-display text-note font-bold leading-tight", plant === id ? "bg-ink text-paper" : "text-ink")}>
          {plantWord(id, lang)}
        </button>
      ))}
    </div>
  );
}

function VariantDetail({ plant, variant, lang }) {
  if (!variant) return null;
  const grown = Boolean(variant.grown);
  const about = variant.hybrid ? `hybridAbout_${variant.hybrid}` : variant.treat.length === 2 ? "almanacAbout_two" : `almanacAbout_${variant.treat[0] || "plain"}`;
  return (
    <div className="flex flex-col gap-3">
      <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-dim">
        {grown || !variant.hybrid ? [plantWord(plant, lang), ...variant.treat.map((id) => tonicName(id, lang))].join(" · ") : `${plantWord(plant, lang)} · ${t("almanacSecretOne", lang)}`}
      </span>
      <b className="font-display text-title font-bold leading-[1.1]">{grown ? variantName(plant, variant.treat, lang) : t(variant.hybrid ? "almanacSecretOne" : "almanacNotYet", lang)}</b>
      <span className={cn("relative block overflow-hidden rounded-card bg-white shadow-lip", !grown && "bg-tint-sand")}>
        <ModelPicture spec={pictureOf(plant, variant.treat)} className={cn("h-52 w-full", !grown && "opacity-20 brightness-0")} />
      </span>
      <p className="text-read font-bold leading-snug">{grown ? t(about, lang) : hintFor(variant.treat, lang, variant.hybrid)}</p>
      {grown && <p className="text-note font-bold text-dim">{`${tf("almanacFirst", lang, { date: dateText(variant.grown.first, lang) })} ${variant.grown.n === 1 ? t("almanacGrownOnce", lang) : tf("almanacGrownTimes", lang, { n: variant.grown.n })}.`}</p>}
    </div>
  );
}

// Cards on one spread of the book on a computer: two rows of four.
const DESK_PAGE = 8;

// The Almanac, opened from the bed. On a phone a sheet: the switch, the page's cards two across, the card chosen shown
// large above them. On a computer the page as a book on the left, four across, the chosen card large in the panel.
export function AlmanacSheet({ open, onClose, lang }) {
  const state = useMinistryState();
  const garden = state.garden || emptyGarden();
  const [plant, setPlant] = useState(VEG_PLANTS[0]);
  const [chosenKey, setChosenKey] = useState(null);
  const page = useMemo(() => almanacPage(garden, plant), [garden, plant]);
  const tally = useMemo(() => almanacTally(garden), [garden]);
  const all = [...page.variants, ...page.named, ...page.hybrids];
  const chosen = all.find((v) => v.key === chosenKey) || null;
  const wide = useWideScreen();
  const onPlant = (id) => {
    setPlant(id);
    setChosenKey(null);
    setSpread(0);
  };
  const card = (big) => (v) => <VariantCard key={v.key} plant={plant} variant={v} chosen={chosen?.key === v.key} onPick={() => setChosenKey(v.key)} lang={lang} big={big} />;
  const cards = (big) => page.variants.map(card(big));
  // The named hybrids it can grow (phase 4b), then any other pair grown, under their own heading.
  const pairs = [...page.named, ...page.hybrids];
  // Each page in two: the single tonics, and the hybrids (owner, 2026-11-25: one long page was too much scrolling).
  const [tab, setTab] = useState("tonics");
  // On a computer the book shows a spread of DESK_PAGE cards at a time, turned with the arrows, so the desk keeps to the
  // panel's height (Sam, 2026-11-30: all of a page's 32 cards at once ran the desk off the screen). Back to the first
  // spread whenever the plant or the tab changes.
  const [spread, setSpread] = useState(0);
  const grownOf = (list) => list.filter((v) => v.grown).length;
  const tabs = (
    <div role="tablist" aria-label={t("almanacTitle", lang)} className="grid grid-cols-2 gap-2" data-testid="almanac-tabs">
      {[
        ["tonics", "almanacTonics", grownOf(page.variants), page.variants.length],
        ["hybrids", "almanacHybrids", grownOf(page.named), page.named.length],
      ].map(([id, key, n, of]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => {
            setTab(id);
            setChosenKey(null);
            setSpread(0);
          }}
          className={cn("flex min-h-[44px] items-baseline justify-between gap-2 rounded-xl px-3.5 py-2 text-left shadow-lip", tab === id ? "bg-gold" : "bg-white")}
        >
          <b className="font-display text-read font-bold">{t(key, lang)}</b>
          <span className="text-note font-bold text-dim">{tf("almanacCount", lang, { n, of })}</span>
        </button>
      ))}
    </div>
  );
  const shown = (big) => (tab === "hybrids" ? pairs.map(card(big)) : cards(big));
  const deskCards = shown(false);
  const spreads = Math.max(1, Math.ceil(deskCards.length / DESK_PAGE));
  const at = Math.min(spread, spreads - 1);
  const turn = (by) => {
    const next = Math.min(spreads - 1, Math.max(0, at + by));
    if (next === at) return;
    soundFX.playPaper("flick");
    setSpread(next);
  };
  const secret = (
    <p className="flex items-center gap-3 rounded-card bg-white px-4 py-3 text-note font-bold text-dim" data-testid="almanac-secret">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-tint-lilac font-display text-head font-bold text-ink">
        ?
      </span>
      <span>
        <b className="block text-read font-extrabold text-ink">{t("almanacSecret", lang)}</b>
        {tf("almanacSecretNote", lang, { plant: plantWord(plant, lang).toLowerCase() })}
      </span>
    </p>
  );
  const count = tf("almanacCount", lang, { n: tally.grown, of: tally.of });
  if (!PLANTS[plant]) return null;
  if (wide)
    return (
      open && (
        <DeskPanel
          onClose={onClose}
          title={t("almanacTitle", lang)}
          lang={lang}
          testid="almanac-desk"
          panelWidth={400}
          left={
            <div className="flex w-full max-w-[600px] flex-col gap-3.5 rounded-xl bg-tint-sand p-5 shadow-[0_10px_0_#C9B48A,0_18px_30px_rgba(15,12,46,0.4)]">
              <div className="flex items-baseline justify-between">
                <b className="font-display text-head font-bold">{t("almanacTitle", lang)}</b>
                <span className="font-display text-read text-dim">{count}</span>
              </div>
              <PlantSwitch plant={plant} onPlant={onPlant} lang={lang} />
              {tabs}
              {/* Two rows held at their full height, so a short last spread never moves the arrows. */}
              <div className="grid min-h-[340px] grid-cols-4 content-start gap-3" data-testid="almanac-page">
                {deskCards.slice(at * DESK_PAGE, at * DESK_PAGE + DESK_PAGE)}
              </div>
              {spreads > 1 && (
                <div className="flex items-center justify-between border-t-2 border-dashed border-[#C9B48A] pt-3" data-testid="almanac-spreads">
                  <button type="button" onClick={() => turn(-1)} disabled={at === 0} aria-label={t("almanacPrev", lang)} className="btn btn-icon disabled:opacity-40">
                    <ChevronLeft aria-hidden="true" size={22} strokeWidth={3} />
                  </button>
                  <span className="font-hand text-name text-pen">{tf("almanacPageOf", lang, { n: at + 1, of: spreads })}</span>
                  <button type="button" onClick={() => turn(1)} disabled={at === spreads - 1} aria-label={t("almanacNext", lang)} className="btn btn-icon disabled:opacity-40">
                    <ChevronRight aria-hidden="true" size={22} strokeWidth={3} />
                  </button>
                </div>
              )}
            </div>
          }
          panel={
            chosen ? (
              <>
                <VariantDetail plant={plant} variant={chosen} lang={lang} />
                <button type="button" onClick={onClose} className="btn btn-secondary">
                  {t("close", lang)}
                </button>
              </>
            ) : (
              <>
                <DeskPanelHead title={t("almanacTitle", lang)} />
                <p className="-mt-2 text-read font-bold text-dim">{t("almanacSub", lang)}</p>
                {tab === "hybrids" && secret}
                <button type="button" onClick={onClose} className="btn btn-secondary">
                  {t("close", lang)}
                </button>
              </>
            )
          }
        />
      )
    );
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title={t("almanacTitle", lang)} lang={lang}>
      <p className="-mt-2 flex items-baseline justify-between gap-3 text-note font-bold text-dim">
        <span>{t("almanacSub", lang)}</span>
        <span className="shrink-0 font-display text-read">{count}</span>
      </p>
      <PlantSwitch plant={plant} onPlant={onPlant} lang={lang} />
      {tabs}
      {chosen && (
        <div className="surface px-4 py-3">
          <VariantDetail plant={plant} variant={chosen} lang={lang} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5" data-testid="almanac-page">
        {shown(true)}
      </div>
      {tab === "hybrids" && secret}
      <button type="button" onClick={onClose} className="btn btn-secondary mb-2">
        {t("close", lang)}
      </button>
    </Sheet>
  );
}

// Under a vegetable plant: what it is wearing (a companion's accessory lent to it, phase 4b), and the accessories held
// that can be lent, each pictured on this plant. Lending uses nothing up; taking it off gives nothing back.
export function DressRow({ entry, held, open, onOpen, onDress, desk = false, lang }) {
  const can = lendable(held);
  const wearing = entry.dress?.id ? held.find((h) => h.id === entry.dress.id) : null;
  const nameOf = (h) => t(`compAcc_${h.accessory}`, lang);
  if (!wearing && !can.length) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="dress-row">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-note font-bold text-dim">{wearing ? tf("gardenDressWearing", lang, { thing: nameOf(wearing).toLowerCase() }) : t("gardenDressNone", lang)}</span>
        <button type="button" aria-expanded={open} onClick={onOpen} className={cn(desk ? "btn btn-secondary" : "h-11 shrink-0 rounded-xl bg-tint-lilac px-4 font-display text-read font-bold text-ink")}>
          {t(wearing ? "gardenDressChange" : "gardenDress", lang)}
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-2" data-testid="dress-picker">
          <p className="eyebrow">{t("gardenDressChoose", lang)}</p>
          <div className={cn("grid grid-cols-3", desk ? "gap-2.5" : "gap-2")}>
            {can.map((h) => {
              const on = wearing?.id === h.id;
              return (
                <button key={h.id} type="button" aria-pressed={on} onClick={() => onDress(on ? null : h.id)} className={cn("flex flex-col items-center gap-0.5 rounded-tile bg-white px-1.5 pb-2 pt-1.5 text-center shadow-lip", on && "ring-[3px] ring-gold")}>
                  <ModelPicture spec={pictureOf(entry.plant, entry.treat || [], entry.colorway, { accessory: h.accessory, colours: h.colours || [] })} className="h-16 w-full" fallback={<span className="absolute inset-[18%] rounded-[40%] bg-tint-lilac" />} />
                  <b className="text-read font-extrabold leading-tight">{nameOf(h)}</b>
                  {on && <span className="text-fine font-bold text-dim">{t("gardenDressOff", lang)}</span>}
                </button>
              );
            })}
          </div>
          <p className="text-note font-bold text-dim">{t("gardenDressNote", lang)}</p>
        </div>
      )}
    </div>
  );
}
