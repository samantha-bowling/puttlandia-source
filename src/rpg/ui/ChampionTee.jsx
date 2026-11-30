import { useMemo } from "react";
import { BOSS_PAR } from "@/lib/world";
import { t, tf } from "@/lib/i18n";
import { useSave } from "@/lib/player-store";
import { championsOf } from "@/rpg/champions";
import { championOf } from "@/rpg/compendium/build";
import { carriedOf, isDispensation } from "@/rpg/permits/index";
import { worksOn } from "@/rpg/permits/dispensations";
import { progressOf } from "@/rpg/progress";
import { personName } from "@/rpg/quests/index";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";

// The champion's card on the championship's tee (docs/design/m7-compendium.md 6.4), in the `hole.tee` slot: once the
// player has met the champion (their epilogue done), a small card at the top of the hole before the first stroke:
// "The Retired Auditor's card: 5. Since 1983." Golf, optional, never a step: matching it is making par or better,
// and the board's line follows.
// What the card says, or null: the champion's name (sentence-cased), their year, and whether the player's line is on
// the board yet. PURE over the record and the hole.
export function teeCardOf(state, { hole, mode, practice = false, strokes = 0, moving = false, entering = false } = {}, lang = "en") {
  const province = hole?.world?.boss ? hole.world.provinceId : null;
  if (!province || !isPlaying(state) || mode !== "world" || practice || strokes > 0 || moving || entering) return null;
  if (!state?.quests?.[`champion-${province}`]?.done) return null;
  const champ = championOf(province);
  if (!champ) return null;
  const who = personName(champ.key, lang);
  if (!who) return null;
  return { name: who.charAt(0).toUpperCase() + who.slice(1), since: champ.since, matched: championsOf(state.ledger).includes(province) };
}

// The card itself, also drawn inside the permits' column (src/rpg/ui/Tee.jsx) when that column is on the tee, so the
// two stack and never cover each other's readings.
export function ChampionCard({ card, lang }) {
  return (
    <div data-testid="champion-tee" className="flex max-w-[min(30rem,100%)] items-center gap-2.5 rounded-tile bg-news px-3.5 py-1.5 text-[#6B4A2B] shadow-lip">
      {/* A small framed scorecard: the champion's 5 in pencil. */}
      <span aria-hidden="true" className="flex h-8 w-7 shrink-0 items-center justify-center rounded-[3px] border-2 border-[#B08A3A] bg-white font-hand text-lg font-bold leading-none text-pen shadow-[inset_0_0_0_2px_#F4D98A]">
        {BOSS_PAR}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-note font-extrabold">{tf("chdTeeCard", lang, { name: card.name, card: BOSS_PAR, since: card.since })}</span>
        <span className="text-fine font-bold opacity-80">{t(card.matched ? "chdTeeMatched" : "chdTeeMatch", lang)}</span>
      </span>
    </div>
  );
}

// Whether the permits' column is on this tee (the same test HoleTee makes): then it draws the card in its own stack.
export function permitsOnTee(state, save, { mode, practice = false } = {}) {
  if (mode === "entry") return false;
  const dispOn = worksOn({ mode, practice });
  return carriedOf(state, save, progressOf(state)).some((id) => dispOn || !isDispensation(id));
}

// The fill for `hole.tee` on its own: only when the permits' column is not there, and never during the championship's
// entrance (the announcer and its ribbon have the top of the screen then).
export function ChampionTee({ strokes = 0, moving = false, entering = false, hole, mode, practice = false, lang }) {
  const state = useMinistryState();
  const save = useSave();
  const card = useMemo(() => teeCardOf(state, { hole, mode, practice, strokes, moving, entering }, lang), [state, hole, mode, practice, strokes, moving, entering, lang]);
  if (!card || permitsOnTee(state, save, { mode, practice })) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[calc(max(1rem,env(safe-area-inset-top))+76px)] z-hud flex justify-center px-4">
      <ChampionCard card={card} lang={lang} />
    </div>
  );
}
