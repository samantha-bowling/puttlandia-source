import { useEffect } from "react";
import LiveCitizen from "@/components/game/LiveCitizen";
import { dayKey } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { soundFX } from "@/lib/sound";
import { useWideScreen } from "@/design/desk";
import { BOSS_PAR, bossNameOf } from "@/lib/world";
import { shownTitle } from "@/lib/hole-titles";
import { getSave } from "@/lib/player-store";
import { renderName } from "@/lib/names";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { personByKey } from "@/people/registry";
import { subjectsOf } from "@/rpg/ledger";
import { championByKey } from "@/rpg/champion-people";
import { championOf } from "@/rpg/compendium/build";
import { provinceOfEpilogue } from "@/rpg/champions";
import { personName } from "@/rpg/quests/index";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { FramedCard } from "@/rpg/ui/Champions";
import { COLOR } from "@/design/tokens";

// The Clubhouse's honours board (docs/design/m7-compendium.md 6.5; the canvas, EpiBoard and DeskClubhouse): varnished
// wood, a panel per province whose champion's epilogue the player has finished: "Champions of" the championship in
// gilt, the champion's line, and, once their card is matched (par or better), the player's line beneath. The player's
// own copy only. On a phone, a panel in the Clubhouse's sheet (slot "clubhouse.board", after the rivals' ladder). On a
// computer, the newest champion's portrait (their real model turning) and framed card hang beside the weekly scorecard,
// and the board hangs large beneath (HonoursFrames and HonoursWall, below).
const WOOD = "#4A2E1A";
const GILT = "#E8C25A";

// The board's panels: [{ province, championship, champion, key, since, matched: { year } | null }], oldest first.
export function boardOf(state, lang = "en") {
  if (!isPlaying(state)) return [];
  const matched = new Map(subjectsOf(state.ledger, "champion.beaten").map((s) => [s.subject, s.first]));
  return Object.entries(state.quests || {})
    .filter(([id, entry]) => entry?.done && provinceOfEpilogue(id))
    .sort(([a, x], [b, y]) => (x.done < y.done ? -1 : x.done > y.done ? 1 : a < b ? -1 : 1))
    .map(([id]) => {
      const province = provinceOfEpilogue(id);
      const champ = championOf(province);
      if (!champ) return null;
      const first = matched.get(province);
      return { province, championship: shownTitle(bossNameOf(province)), champion: personName(champ.key, lang), key: champ.key, since: champ.since, matched: first ? { year: String(first).slice(0, 4), on: String(first).slice(0, 10) } : null };
    })
    .filter(Boolean);
}

// Varnished wood, its grain and a moulded frame; gilt that catches the light; brass screws at the corners.
const WOOD_STYLE = {
  background: "repeating-linear-gradient(91deg, rgba(0,0,0,0.07) 0 2px, transparent 2px 11px), repeating-linear-gradient(89deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 23px), linear-gradient(180deg, #5E3A22 0%, #48291A 55%, #3B2114 100%)",
  boxShadow: "inset 0 0 0 6px #2E1A0E, inset 0 0 0 8px #7A5230, inset 0 10px 18px rgba(0,0,0,0.35), 0 8px 0 #24140A, 0 18px 30px rgba(31,27,77,0.35)",
};
const GILT_TEXT = { color: GILT, textShadow: "0 1px 0 #6E4E14, 0 -1px 0 rgba(255,241,184,0.55)" };

function Screw({ className }) {
  return <span aria-hidden="true" className={cn("absolute h-3 w-3 rounded-full", className)} style={{ background: "radial-gradient(circle at 35% 35%, #F6E3A1, #A27A2C 60%, #5E4415)", boxShadow: "0 1px 0 rgba(0,0,0,0.5)" }} />;
}

function Laurel({ flip = false }) {
  return (
    <svg aria-hidden="true" width="34" height="20" viewBox="0 0 34 20" style={{ transform: flip ? "scaleX(-1)" : undefined }}>
      <path d="M2 10 H30" stroke={GILT} strokeWidth="1.4" />
      {[6, 12, 18, 24].map((x) => (
        <g key={x} fill={GILT}>
          <ellipse cx={x} cy="6.5" rx="3.2" ry="1.6" transform={`rotate(-30 ${x} 6.5)`} />
          <ellipse cx={x} cy="13.5" rx="3.2" ry="1.6" transform={`rotate(30 ${x} 13.5)`} />
        </g>
      ))}
    </svg>
  );
}

// One championship's entry, painted on the board as honours boards are: the championship as a heading between gilt
// rules, then a line a winner.
function Entry({ p, you, lang, wall = false }) {
  return (
    <li className="flex flex-col items-center gap-1 px-2 py-2.5 text-center">
      <span className={cn("font-news font-bold uppercase tracking-[0.3em]", wall ? "text-fine" : "text-[10px]")} style={GILT_TEXT}>
        {t("chdBoardOf", lang)}
      </span>
      <span className={cn("w-full border-y py-1 font-news font-bold uppercase leading-tight tracking-[0.12em]", wall ? "text-name" : "text-speech")} style={{ ...GILT_TEXT, color: COLOR.gilt, borderColor: "#A07A2E" }}>
        {p.championship}
      </span>
      <span className={cn("font-news font-bold leading-snug", wall ? "text-name" : "text-read")} style={GILT_TEXT}>
        {tf("chdBoardChampion", lang, { since: p.since, name: p.champion })}
      </span>
      {p.matched ? (
        <span className={cn("font-news font-extrabold leading-snug", wall ? "text-name" : "text-read")} style={{ ...GILT_TEXT, color: "#FFE08A" }}>
          {tf("chdBoardMatched", lang, { year: p.matched.year, name: you })}
        </span>
      ) : (
        <span className="font-news text-note italic" style={{ color: "#C9B48A" }}>
          {t("chdBoardOpen", lang)}
        </span>
      )}
    </li>
  );
}

function Board({ panels, lang, wall = false }) {
  const you = renderName(getSave()?.name) || t("chdBoardYou", lang);
  return (
    <section aria-label={t("chdBoardTitle", lang)} data-testid="honours-board" className={cn("relative flex flex-col gap-2", wall ? "w-full rounded-[10px] px-10 pb-8 pt-7" : "rounded-[10px] px-5 pb-5 pt-4")} style={WOOD_STYLE}>
      <Screw className="left-3 top-3" />
      <Screw className="right-3 top-3" />
      <Screw className="bottom-3 left-3" />
      <Screw className="bottom-3 right-3" />
      <h3 className={cn("m-0 flex items-center justify-center gap-3 font-news font-bold uppercase tracking-[0.3em]", wall ? "text-title" : "text-head")} style={GILT_TEXT}>
        <Laurel />
        {t("chdBoardTitle", lang)}
        <Laurel flip />
      </h3>
      {/* One champion takes the board's whole width; two or more share it in columns. */}
      <ul className={wall && panels.length > 1 ? "grid grid-cols-2 gap-x-6 gap-y-1" : "flex flex-col gap-1"}>
        {panels.map((p) => (
          <Entry key={p.province} p={p} you={you} lang={lang} wall={wall} />
        ))}
      </ul>
    </section>
  );
}

// A frame on the wall: its own brass nail, and a wire from the nail to the frame's two top corners.
function Hung({ children }) {
  return (
    <div className="relative flex flex-col items-center pt-6">
      <svg aria-hidden="true" className="absolute left-1/2 top-0 -translate-x-1/2" width="120" height="30" viewBox="0 0 120 30">
        <path d="M18 30 L60 6 L102 30" fill="none" stroke={COLOR.lipCrate} strokeWidth="1.5" />
        <circle cx="60" cy="5" r="4" fill="#B08A3A" stroke="#5E4415" />
      </svg>
      {children}
    </div>
  );
}

// The board in the Clubhouse's sheet, on a phone.
// The gilt line painted on (design 12): heard where it is seen, the first time the board is opened on the day the
// line went on, once a session per province: a brush stroke, then a small bell; two light ticks.
const heard = new Set();
function useGilt(panels) {
  const today = dayKey();
  const fresh = panels.filter((p) => p.matched?.on === today && !heard.has(p.province)).map((p) => p.province).join(",");
  useEffect(() => {
    if (!fresh) return;
    for (const province of fresh.split(",")) heard.add(province);
    soundFX.playPaper("brush");
    buzz(BUZZ.gilt);
    // Not cleared on the next run: hearing it empties `fresh` at once, and the bell should still ring.
    setTimeout(() => soundFX.playBell(), 420);
  }, [fresh]);
}

export default function HonoursBoard({ lang }) {
  const state = useMinistryState();
  const wide = useWideScreen();
  const panels = boardOf(state, lang);
  // On a computer the wall (HonoursWall) rings the gilt line; ringing it here too played it twice.
  useGilt(wide ? [] : panels);
  if (wide || !panels.length) return null;
  return <Board panels={panels} lang={lang} />;
}

// On a computer (round 6, the owner 2026-11-20): the newest champion's portrait and framed card hang beside a smaller
// scorecard (slot "clubhouse.frames"), and the board hangs large beneath them both (slot "clubhouse.wall"). Nothing
// hangs lower than the board, so the wall never reaches the town's labels or the To the provinces key.
function useNewest(lang) {
  const state = useMinistryState();
  const wide = useWideScreen();
  const panels = boardOf(state, lang);
  return { wide, panels, newest: panels[panels.length - 1] || null };
}

export function HonoursWall({ lang }) {
  const { wide, panels } = useNewest(lang);
  useGilt(panels);
  if (!wide || !panels.length) return null;
  return <Board panels={panels} lang={lang} wall />;
}

export function HonoursFrames({ lang }) {
  const { wide, newest } = useNewest(lang);
  if (!wide || !newest) return null;
  const founding = championByKey(newest.key);
  const body = founding ? founding.body : personByKey(newest.key)?.id;
  const card = { province: newest.province, card: BOSS_PAR, since: newest.since, name: founding ? founding.name : newest.champion };
  const you = renderName(getSave()?.name) || t("chdBoardYou", lang);
  return (
    // Each from its own brass nail and wire: the newest champion's cabinet portrait and card.
    <div data-testid="honours-frames" className="flex flex-none items-start gap-3">
      {body && (
        <Hung>
          <figure className="m-0 flex w-28 -rotate-2 flex-col items-center gap-1.5 rounded-[3px] px-2.5 pb-2 pt-2.5 shadow-paper-lift" style={{ background: "#E8D9BC", boxShadow: "inset 0 0 0 1px #C9B48A, inset 0 0 0 4px #E8D9BC, inset 0 0 0 5px #B89B5E, 0 10px 22px rgba(31,27,77,0.3)" }}>
            <LiveCitizen id={body} className="h-20 w-20 rounded-[2px] [filter:sepia(0.55)_contrast(1.05)]" backdrop="bg-[#D9C6A0]" />
            <figcaption className="flex flex-col items-center text-center leading-tight">
              <span className="font-news text-note font-bold italic text-[#4A2E1A]">{newest.champion}</span>
            </figcaption>
          </figure>
        </Hung>
      )}
      <Hung>
        <div className="relative rotate-2">
          <FramedCard champion={card} lang={lang} className="w-36" compact matched={newest.matched ? { year: newest.matched.year, name: you } : null} />
          <span aria-hidden="true" className="pointer-events-none absolute inset-2 bg-[linear-gradient(125deg,rgba(255,255,255,0.35)_0%,rgba(255,255,255,0)_38%)]" />
        </div>
      </Hung>
    </div>
  );
}
