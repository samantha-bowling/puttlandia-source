import { Link } from "@tanstack/react-router";
import { Crown, Lock } from "lucide-react";
import { Modal } from "@/components/game/ui";
import { CloseButton } from "@/components/game/town/parts";
import { DeskPanel, useWideScreen } from "@/design/desk";
import { IconTile } from "@/design/primitives";
import { ROMAN, Stars } from "@/components/game/world/parts";
import { BOSS_STARS, nextPoi } from "@/lib/world";
import { MAX_TIER, STARS_PER_HOLE } from "@/lib/world-progress";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// A district's counter (docs/district-touches.md, item 1; the owner approved the mockups 2026-11-28): the province's
// own business, met as Puttington's Clubhouse is. The chalkboard's line of the day, the province's scorecard (its holes
// and its championship, the stars earned), one gold key to the next hole without its stars and All holes here, which
// both go out to the car (the map's `drive` and `from`). On a computer the board and the card stand on the left and the
// counter is the panel on the right.
//
// `province` is the world's entry for this province (worldState), `place` the business's icon and tint, `words` its
// name and line keys (businessWords), `chalk` the board's line key for today (chalkOn).
export default function ProvinceCounter({ open, onClose, province, placeName, place, words, chalk, lang }) {
  const wide = useWideScreen();
  const title = t(words.label, lang);
  const eyebrow = tf("counterEyebrow", lang, { place: placeName });
  const board = chalk ? <Chalkboard line={t(chalk, lang)} wide={wide} lang={lang} /> : null;
  const card = province ? <ProvinceScorecard province={province} placeName={placeName} wide={wide} lang={lang} /> : null;
  const keys = <CounterKeys province={province} lang={lang} />;
  if (wide) {
    return (
      <DeskPanel
        open={open}
        onClose={onClose}
        title={title}
        lang={lang}
        testid="province-counter"
        left={
          <div className="flex w-full max-w-[560px] flex-col gap-6">
            {board}
            {card}
          </div>
        }
        panel={
          <>
            <div className="flex min-h-12 items-center gap-3.5 pr-14">
              <IconTile icon={place?.icon} iconSize={24} size={12} tint={place?.tint} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="eyebrow">{eyebrow}</p>
                <h2 className="m-0 font-display text-title font-bold leading-[1.1]">{title}</h2>
              </div>
            </div>
            <p className="text-read font-bold leading-snug">{t(words.sub, lang)}</p>
            <div className="mt-4 flex flex-col gap-3">{keys}</div>
          </>
        }
      />
    );
  }
  return (
    <Modal open={open} onOpenChange={(next) => !next && onClose()} icon={place?.icon} tint={place?.tint} eyebrow={eyebrow} title={title} subtitle={t(words.sub, lang)} compact>
      <div data-testid="province-counter" className="flex flex-col gap-3">
        {board}
        {card}
        {keys}
      </div>
      <CloseButton onClick={onClose} lang={lang} />
    </Modal>
  );
}

// The board: today's line in chalk, on the baize the letters use, in a wooden frame. Read once, so it is print: no voice.
function Chalkboard({ line, wide, lang }) {
  return (
    <div className={cn("-rotate-1 rounded-tile border-crate bg-baize text-left shadow-board-crate", wide ? "border-[7px] px-6 pb-4 pt-3.5" : "border-[5px] px-3.5 pb-2.5 pt-2")}>
      <p className="m-0 text-fine font-extrabold uppercase tracking-[0.14em] text-baize-on/75">{t("counterBoard", lang)}</p>
      <p className={cn("m-0 font-hand font-bold leading-[1.05] text-baize-on", wide ? "text-page" : "text-key")}>{line}</p>
    </div>
  );
}

// The holes in this province, open or locked, each with its stars at the tier it is on now (its tier marked once it has
// levelled up), the championship last. The head counts every star the holes have earned across their tiers against
// every star there is, as the map's fast travel does (mobile review R3: the current tier alone read "0 of" once the
// holes had levelled up). The line under it says what the map says: what is next, and what opens the championship or
// the province, in the map's own words.
function ProvinceScorecard({ province, placeName, wide, lang }) {
  const holes = province.pois;
  const boss = province.boss;
  const got = province.provinceStars ?? holes.reduce((sum, poi) => sum + (poi.allStars ?? poi.stars ?? 0), 0);
  const next = nextHoleOf(province);
  const open = province.state === "open";
  const champLocked = boss && boss.state !== "open" && boss.starsNeeded > 0;
  const line = !open
    ? tf("worldOpensAt", lang, { n: province.unlockStars })
    : next?.boss
      ? t("counterChampNext", lang)
      : next && champLocked
        ? `${tf("counterNext", lang, { n: next.index + 1 })} ${tf("counterChampLocked", lang, { total: BOSS_STARS, n: boss.starsNeeded })}`
        : next
          ? tf("counterNext", lang, { n: next.index + 1 })
          : t("counterAllDone", lang);
  return (
    <div className={cn("flex flex-col overflow-hidden border-ink bg-letter text-left", wide ? "rounded-card border-[3px] shadow-sheet" : "rounded-tile border-2")}>
      <div className={cn("flex items-center justify-between gap-2 bg-ink text-paper", wide ? "px-5 py-3.5" : "px-3 py-2")}>
        <span className="font-body text-fine font-extrabold uppercase tracking-[0.12em]">{wide ? tf("counterScorecardOf", lang, { place: placeName }) : t("counterScorecard", lang)}</span>
        <span className="whitespace-nowrap text-note font-extrabold text-gold">{tf("counterStars", lang, { n: got, total: holes.length * STARS_PER_HOLE * MAX_TIER })}</span>
      </div>
      <ol className="grid" style={{ gridTemplateColumns: `repeat(${holes.length + (boss ? 1 : 0)}, minmax(0, 1fr))` }}>
        {holes.map((poi) => {
          const locked = poi.state !== "open";
          const isNext = open && next?.id === poi.id;
          const label = tf("worldHoleN", lang, { n: poi.index + 1 });
          return (
            <li
              key={poi.id}
              className={cn("flex flex-col items-center justify-center gap-1 border-ink [&:not(:first-child)]:border-l", wide ? "min-h-[96px]" : "min-h-[58px]", isNext ? "bg-tint-butter" : poi.stars > 0 ? "bg-tint-mint" : "")}
            >
              <span aria-hidden="true" className={cn("font-display font-bold leading-none", wide ? "text-key" : "text-label", locked && "text-dim")}>
                {poi.index + 1}
                {poi.tier > 1 && <sup className="ml-0.5 font-body text-fine font-extrabold text-dim">{ROMAN[Math.min(poi.tier, MAX_TIER)]}</sup>}
              </span>
              <span className="sr-only">{locked ? `${label}, ${t("worldHoleLocked", lang)}` : `${label}, ${tf("worldStarsOf", lang, { n: poi.stars || 0, total: STARS_PER_HOLE })}`}</span>
              {locked ? <Lock aria-hidden="true" size={wide ? 15 : 12} strokeWidth={2.8} className="text-dim" /> : isNext && !poi.stars ? <span aria-hidden="true" className="text-fine font-extrabold">{t("clubNext", lang)}</span> : <Stars count={poi.stars || 0} size={wide ? 13 : 9} />}
            </li>
          );
        })}
        {boss && (
          <li
            className={cn("flex flex-col items-center justify-center gap-1 border-l border-ink", wide ? "min-h-[96px]" : "min-h-[58px]", next?.boss ? "bg-tint-butter" : "")}
          >
            <span className="sr-only">{boss.state === "open" ? `${boss.name}, ${tf("worldStarsOf", lang, { n: boss.stars || 0, total: STARS_PER_HOLE })}` : `${boss.name}, ${t("worldHoleLocked", lang)}`}</span>
            <Crown aria-hidden="true" size={wide ? 24 : 18} strokeWidth={2.4} className={boss.state === "open" ? "" : "text-dim"} />
            {boss.state === "open" ? <Stars count={boss.stars || 0} size={wide ? 13 : 9} /> : <Lock aria-hidden="true" size={wide ? 15 : 12} strokeWidth={2.8} className="text-dim" />}
          </li>
        )}
      </ol>
      <p className={cn("m-0 border-t-2 border-ink font-bold text-dim", wide ? "px-5 py-3 text-read" : "px-3 py-2 text-note")}>{line}</p>
    </div>
  );
}

// The gold key to the next hole (the map drives the car there), and every hole here (the car parked outside, the
// province's holes a tap away). A province whose holes are not open yet has the second only.
function CounterKeys({ province, lang }) {
  const next = province?.state === "open" ? nextHoleOf(province) : null;
  return (
    <>
      {next && (
        <Link to="/world" search={{ drive: next.id }} data-autofocus className="btn btn-primary mb-1.5">
          {next.boss ? t("counterDriveChamp", lang) : tf("counterDrive", lang, { n: next.index + 1 })}
        </Link>
      )}
      {province && (
        <Link to="/world" search={{ from: province.id }} {...(next ? {} : { "data-autofocus": true })} className={cn("btn mb-1", next ? "btn-secondary" : "btn-primary")}>
          {t("counterAllHoles", lang)}
        </Link>
      )}
    </>
  );
}

// The hole to go to next in a province, as the map picks it (nextPoi: the first open hole never played, then the first
// short of three stars at its tier, then the first open one), or the championship while it is open and short of three
// stars and every hole has all of its own. Null for a province that is not open.
export function nextHoleOf(province) {
  if (!province || province.state !== "open") return null;
  const boss = province.boss;
  const holesDone = province.pois.every((poi) => poi.state === "open" && (poi.stars || 0) >= STARS_PER_HOLE && poi.tier >= MAX_TIER);
  if (holesDone && boss?.state === "open" && (boss.stars || 0) < STARS_PER_HOLE) return boss;
  return nextPoi({ provinces: [province] });
}
