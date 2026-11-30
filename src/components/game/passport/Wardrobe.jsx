import { Lock, Shuffle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import Swatch from "@/components/game/shop/Swatch";
import { Segmented } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// The wardrobe's sections, and the save's slot and the profile's field each is worn from. From stage 2 (docs/economy.md,
// section 15.1) the celebration is called a Cheer and Ace parties join (`stage`: the first stage a section shows in;
// `label2`: its name from stage 2).
export const WARDROBE = [
  { category: "ball_skin", slot: "ball_skin", field: "equipped_ball_skin", label: "wardrobeBall" },
  { category: "trail", slot: "trail", field: "equipped_trail", label: "wardrobeTrail" },
  { category: "celebration", slot: "celebration", field: "equipped_celebration", label: "wardrobeCelebration", label2: "wardrobeCheers" },
  { category: "ace_party", slot: "ace_party", field: "equipped_ace_party", label: "wardrobeAceParties", stage: 2 },
];

// The sections shown at `stage`, each with the name it goes by then.
export function wardrobeSections(stage) {
  return WARDROBE.filter((entry) => (entry.stage || 1) <= stage).map((entry) => ({ ...entry, label: stage >= 2 && entry.label2 ? entry.label2 : entry.label }));
}

// A shuffled look (owner 2026-11-22): for each section shown, another piece the player holds, never the one worn now.
// A section with fewer than two pieces held is left as it is. `catalogue`: the cosmetics; `owned`: the ids held;
// `worn(section)`: the id worn there now; `rng`: a number in [0, 1). PURE. Returns [{ section, item }], the changes.
export function shuffledLooks({ sections, catalogue, owned, worn, rng = Math.random }) {
  const held = new Set(owned);
  const changes = [];
  for (const section of sections) {
    const now = worn(section);
    const others = catalogue.filter((item) => item.category === section.category && held.has(item.id) && item.id !== now);
    const pieces = others.length + (held.has(now) ? 1 : 0);
    if (pieces < 2 || !others.length) continue;
    changes.push({ section, item: others[Math.min(others.length - 1, Math.floor(rng() * others.length))] });
  }
  return changes;
}

// The shelves' boards, by shelf: gold for won, mint for earned, lilac for redeemed.
const BOARD = {
  won: "bg-tint-butter shadow-board-gold",
  earned: "bg-tint-mint shadow-board-mint",
  redeemed: "bg-tint-lilac shadow-board-lilac",
};

// The wardrobe, as the player's trophy shelf (docs/economy.md, section 12): one section at a time (`section`, a
// WARDROBE category), on up to three shelves (`shelves`: { key, title, sub, items, empty? }), which items are held
// (`unlocked`, a set of ids) and worn (`wearingId`, `wearing`, and how it was got, `wearingHow`), the locked one last
// tapped (`peek`), the championship balls' finishes (`champions`), and the line under it all (`footer`).
// `sections` is the list from wardrobeSections; `none` is shown in place of the worn piece when nothing is worn (an Ace
// Party taken off: { title, sub }); `aside` sits under the section switch (the first ace's choice, Take it off).
// `onShuffle`: a new look from what the player holds (shuffledLooks), or null when there is nothing to shuffle.
export default function Wardrobe({ section, onSection, sections = WARDROBE, shelves, unlocked, wearingId, wearing, wearingHow, none, aside, peek, champions, onEquip, onShuffle, footer, lang }) {
  return (
    <section className="flex flex-col gap-3">
      {/* Clear of the booklet's ribbon bookmark, which hangs over this corner on a phone. */}
      <div className="flex items-center justify-between gap-3 pr-8 lg:pr-0">
        <h2 className="font-display text-head font-bold">{t("wardrobeTitle", lang)}</h2>
        {onShuffle && (
          <button type="button" onClick={onShuffle} className="btn btn-secondary h-11 min-h-[44px] gap-2 px-4" data-testid="wardrobe-shuffle">
            <Shuffle aria-hidden="true" size={18} strokeWidth={2.6} />
            {t("wardrobeShuffle", lang)}
          </button>
        )}
      </div>
      {wearing && (
        <div className="surface flex items-center gap-3 px-4 py-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center">
            <Swatch item={wearing} finish={champions[wearing.id]} size={52} />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="font-display text-name font-bold">{wearing.name}</span>
            {wearingHow && <span className="text-note font-bold text-dim">{wearingHow}</span>}
          </span>
        </div>
      )}
      {!wearing && none && (
        <div className="surface flex flex-col px-4 py-3 leading-tight">
          <span className="font-display text-name font-bold">{none.title}</span>
          <span className="text-note font-bold text-dim">{none.sub}</span>
        </div>
      )}
      <Segmented
        label={t("wardrobeSection", lang)}
        value={section}
        onChange={onSection}
        options={sections.map((entry) => ({ value: entry.category, label: t(entry.label, lang) }))}
        fit={sections.length > 3}
      />
      {aside}
      {shelves.map((shelf) => (
        <div key={shelf.key} className="flex flex-col">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h3 className="font-display text-name font-bold">{shelf.title}</h3>
            <span className="text-fine font-extrabold text-dim">{shelf.sub}</span>
          </div>
          {shelf.items.length ? (
            <div className="mt-2 grid grid-cols-4 items-end gap-1 px-1">
              {shelf.items.map((item) => {
                const has = unlocked.has(item.id);
                const active = item.id === wearingId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={active ? tf("wardrobeEquipped", lang, { name: item.name }) : has ? item.name : tf("wardrobeItemLocked", lang, { name: item.name })}
                    onClick={() => onEquip(item)}
                    className={cn(
                      "flex min-h-[72px] flex-col items-center justify-end gap-1 rounded-tile border-[3px] px-0.5 pb-1 pt-1.5",
                      active ? "border-ink bg-white" : peek?.id === item.id ? "border-dim" : "border-transparent"
                    )}
                  >
                    {has ? (
                      <span className="flex h-[46px] items-end">
                        <Swatch item={item} finish={champions[item.id]} size={44} />
                      </span>
                    ) : (
                      <span aria-hidden="true" className="flex h-[44px] w-[44px] items-center justify-center rounded-full border-[3px] border-dashed border-dash bg-tint-sand text-dim">
                        <Lock size={18} strokeWidth={2.6} />
                      </span>
                    )}
                    {active && <span className="rounded-md bg-ink px-1.5 text-fine font-extrabold leading-tight text-paper">{t("wardrobeOnTee", lang)}</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-2 px-1 text-note font-bold text-dim">
              {shelf.empty}{" "}
              {shelf.emptyLink && (
                <Link to={shelf.emptyLink} className="underline">
                  {t("shopTitle", lang)}
                </Link>
              )}
            </p>
          )}
          <div aria-hidden="true" className={cn("mt-1.5 h-3 rounded-md", BOARD[shelf.key])} />
        </div>
      ))}
      <p aria-live="polite" className="text-sm font-bold text-dim">
        {peek ? tf("wardrobeLocked", lang, { name: peek.name, hint: peek.unlockHint }) : footer}
      </p>
    </section>
  );
}
