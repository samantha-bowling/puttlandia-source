import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { focusMain } from "@/rpg/ui/focus";
import { Lock, Wrench } from "lucide-react";
import Turntable from "@/components/game/town/Turntable";
import { Keeper } from "@/components/game/shop/parts";
import { wallet } from "@/economy/wallet";
import { dayKey, formatDate } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { getSave, updateSave, useSave } from "@/lib/player-store";
import { withPurchase } from "@/lib/save";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useDeviceReducedMotion } from "@/design/hooks";
import { useWideScreen } from "@/design/desk";
import { PART, STATS, TOP_LEVEL, keyOf, levelsOf, nextFit, partsHeld } from "@/rpg/car/stats";
import { progressOf } from "@/rpg/progress";
import { isPlaying } from "@/rpg/runtime";
import { updateState, useMinistryState } from "@/rpg/store";
import { isOpen } from "@/rpg/unlocks";
import { hasStory, markStory } from "@/rpg/ledger";
import { COLOR, VAR } from "@/design/tokens";
import { shopNow } from "@/lib/true-time";

// The parts bench (docs/design/m3a-ground.md 3.5, milestone 3 step 3.5; the canvas, CarBench, CarFitted, CarShort):
// the Garage's Parts tab (slot "garage.tab"), the mechanic's. The driven car on the turntable, the crate of spare parts,
// three gauges of three notches, the job card for the stat chosen and "Fit it". Fitting is one purchase a level (coins
// and parts), with the ratchet's four clicks and SERVICED stamped in the service book. Upgrades are the player's, not
// the car's. Nothing here with the layer off: the tab is not there.

const SEEN = "tip:bench";
const ARC = [
  "M12.1 47.7 A38 38 0 0 1 29.1 18.3",
  "M33.0 16.0 A38 38 0 0 1 67.0 16.0",
  "M70.9 18.3 A38 38 0 0 1 87.9 47.7",
];
// The needle's tip for levels 1 to 3.
const NEEDLE = [null, "24.0 35.0", "50.0 20.0", "76.0 35.0"];
const statWord = (stat, lang) => t(`bench${stat[0].toUpperCase()}${stat.slice(1)}`, lang);

// A gauge: three notches, filled to the level, with its needle. Its label says it in words.
function Gauge({ level, size = 96 }) {
  return (
    <svg width={size} height={size * 0.58} viewBox="0 0 100 58" aria-hidden="true">
      {ARC.map((d, i) => (
        <path key={d} d={d} stroke={i < level ? COLOR.gold : "#E4DCC6"} strokeWidth="12" fill="none" />
      ))}
      <path d={`M50 50 L${NEEDLE[level]}`} strokeWidth="4" strokeLinecap="round" className="transition-all duration-500 motion-reduce:transition-none" style={{ stroke: VAR.ink }} />
      <circle cx="50" cy="50" r="6" style={{ fill: VAR.ink }} />
    </svg>
  );
}

const COURIER = { fontFamily: "'Courier Prime', 'Courier New', monospace" };

export function BenchTab({ car, balance, lang }) {
  const state = useMinistryState();
  const save = useSave();
  const reduced = useDeviceReducedMotion();
  const { calmCamera } = useSettings();
  const calm = Boolean(calmCamera) || reduced;
  // The first visit, as it was when the bench opened (the mark below is written at once).
  const [first] = useState(() => !hasStory(state.ledger, SEEN));
  const [stat, setStat] = useState("boot");
  const [fitted, setFitted] = useState(null); // { stat, level }
  const wide = useWideScreen();
  const playingNow = isPlaying(state);
  useEffect(() => {
    if (first && playingNow) updateState((record) => (hasStory(record.ledger, SEEN) ? record : { ...record, ledger: markStory(record.ledger, SEEN) }));
  }, [first, playingNow]);
  // The stamp's sound after the ratchet; let go if the bench closes first.
  const stampTimer = useRef(0);
  useEffect(() => () => clearTimeout(stampTimer.current), []);
  if (!isPlaying(state)) return null;

  const levels = levelsOf(save);
  const progress = progressOf(state);
  const open = (level) => level < TOP_LEVEL || isOpen("car:level-3", progress);
  // What can be spent, as fit() will check it (the Garage shows no coins before the shop opens).
  const coins = Number.isFinite(balance) ? balance : wallet(save, undefined, dayKey()).balance;
  const job = nextFit({ save, stat, balance: coins, open });
  const held = partsHeld(save);
  const allDone = STATS.every((s) => levels[s] >= TOP_LEVEL);

  const fit = () => {
    const today = dayKey();
    let done = null;
    updateSave((current) => {
      const now = wallet(current, undefined, today).balance;
      const check = nextFit({ save: current, stat, balance: now, open });
      if (!check || check.why) return current;
      done = { stat, level: check.level };
      // The parts it takes are worked out from the purchase (src/rpg/car/stats.js partsHeld).
      return withPurchase(current, { key: check.item.id, price: check.coins }, shopNow());
    });
    if (!done) return;
    soundFX.playPaper("ratchet");
    buzz(BUZZ.ratchet);
    setFitted(done);
    clearTimeout(stampTimer.current);
    stampTimer.current = setTimeout(() => {
      soundFX.playPaper("stamp");
      buzz(BUZZ.stamp);
    }, calm ? 0 : 650);
  };

  const stage = (
    <Turntable
        car={car}
        name={t(car.name, lang)}
        line={t("benchYours", lang)}
        plate={
          <span className="relative -mt-4 inline-flex h-[30px] -rotate-2 items-center rounded-md border-2 border-ink px-2.5 text-note font-bold" style={{ ...COURIER, background: "#C99A5B", color: "#2B1E08" }} data-testid="bench-held">
            {tf("benchHeld", lang, { n: held })}
          </span>
        }
      />
  );
  const keeperLine = (
    <Keeper text={t(allDone ? "benchAllDone" : held > 0 && first ? "benchCrate1" : "benchKeeper", lang)} lang={lang} who="garageKeeper" Icon={Wrench} tint="bg-tint-sky" />
  );
  const desk = (
    <>
        <div role="group" aria-label={t("benchEyebrow", lang)} className="grid grid-cols-3 gap-3">
          {STATS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === stat}
              aria-label={tf("benchGauge", lang, { stat: statWord(s, lang), n: levels[s] })}
              onClick={() => setStat(s)}
              data-testid={`bench-${s}`}
              className={cn("flex min-h-[104px] flex-col items-center justify-center gap-0.5 rounded-tile border-[3px] bg-white py-1.5 shadow-lip", s === stat ? "border-ink" : "border-transparent")}
            >
              <span className="text-fine font-bold uppercase tracking-[1px]" style={COURIER}>
                {statWord(s, lang)}
              </span>
              <Gauge level={levels[s]} />
              <span className="font-display text-read font-bold">{tf("benchOf", lang, { n: levels[s] })}</span>
            </button>
          ))}
        </div>
        {job?.why === "top" ? null : (
          <article aria-label={`${t("benchJobCard", lang)}: ${statWord(stat, lang)}`} data-testid="bench-job" className="relative -rotate-[0.8deg] rounded-paper px-3.5 py-3" style={{ background: VAR.news, boxShadow: "0 4px 0 #D8CCAA" }}>
            <div className="flex justify-between border-b-[3px] border-double border-ink pb-1">
              <span className="font-news text-fine font-extrabold uppercase tracking-[1.4px]">{t("benchJobCard", lang)}</span>
              <span className="text-fine font-bold" style={COURIER}>
                {tf("benchLevel", lang, { n: job.level })}
              </span>
            </div>
            <span className="mt-1.5 block font-display text-head font-bold">{statWord(stat, lang)}</span>
            <p className="m-0 mb-2 text-read font-bold leading-snug">{t(`bench${stat[0].toUpperCase()}${stat.slice(1)}Does`, lang)}</p>
            <p className="m-0 text-[14px] font-bold" style={COURIER}>
              {tf("benchCost", lang, { coins: job.coins.toLocaleString("en"), parts: job.parts })}
            </p>
            {job.why === "grade" && (
              <p className="m-0 mt-2 flex items-center gap-1.5 text-note font-extrabold text-dim">
                <Lock aria-hidden="true" size={16} strokeWidth={2.6} />
                {t("benchOpens", lang)}
              </p>
            )}
            {job.why === "parts" && <p className="m-0 mt-2 text-note font-extrabold text-pop-deep">{tf("benchShort", lang, { have: job.have, need: job.parts })}</p>}
            {job.why === "coins" && <p className="m-0 mt-2 text-note font-extrabold text-pop-deep">{tf("benchShortCoins", lang, { n: (job.coins - coins).toLocaleString("en") })}</p>}
          </article>
        )}
        <div className="mt-auto">
          {job?.why === "top" ? (
            <p className="m-0 text-center text-note font-extrabold text-dim">{tf("benchDone", lang, { n: TOP_LEVEL })}</p>
          ) : (
            <button type="button" disabled={Boolean(job?.why)} onClick={fit} className="btn btn-primary w-full" data-testid="bench-fit">
              {t("benchFit", lang)}
            </button>
          )}
        </div>
    </>
  );

  return (
    <div className="flex flex-1 flex-col" data-testid="bench">
      {wide ? (
        // On a computer (as the Garage's Cars, golf-desk-layout): the car on its turntable with the mechanic on the left,
        // the bench itself as a paper panel beside it.
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)_440px] items-start gap-14 pb-12">
          <div className="flex flex-col gap-4">
            {stage}
            <div className="mx-4">{keeperLine}</div>
          </div>
          <div className="flex flex-col gap-5 rounded-sheet bg-paper p-7 shadow-sheet">{desk}</div>
        </div>
      ) : (
        <>
          {stage}
          <div className="mt-4 flex flex-1 flex-col gap-4 rounded-t-sheet bg-paper px-4 pb-8 pt-5">
        <div role="group" aria-label={t("benchEyebrow", lang)} className="grid grid-cols-3 gap-3">
          {STATS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === stat}
              aria-label={tf("benchGauge", lang, { stat: statWord(s, lang), n: levels[s] })}
              onClick={() => setStat(s)}
              data-testid={`bench-${s}`}
              className={cn("flex min-h-[104px] flex-col items-center justify-center gap-0.5 rounded-tile border-[3px] bg-white py-1.5 shadow-lip", s === stat ? "border-ink" : "border-transparent")}
            >
              <span className="text-fine font-bold uppercase tracking-[1px]" style={COURIER}>
                {statWord(s, lang)}
              </span>
              <Gauge level={levels[s]} />
              <span className="font-display text-read font-bold">{tf("benchOf", lang, { n: levels[s] })}</span>
            </button>
          ))}
        </div>
        <Keeper text={t(allDone ? "benchAllDone" : held > 0 && first ? "benchCrate1" : "benchKeeper", lang)} lang={lang} who="garageKeeper" Icon={Wrench} tint="bg-tint-sky" />
        {job?.why === "top" ? null : (
          <article aria-label={`${t("benchJobCard", lang)}: ${statWord(stat, lang)}`} data-testid="bench-job" className="relative -rotate-[0.8deg] rounded-paper px-3.5 py-3" style={{ background: VAR.news, boxShadow: "0 4px 0 #D8CCAA" }}>
            <div className="flex justify-between border-b-[3px] border-double border-ink pb-1">
              <span className="font-news text-fine font-extrabold uppercase tracking-[1.4px]">{t("benchJobCard", lang)}</span>
              <span className="text-fine font-bold" style={COURIER}>
                {tf("benchLevel", lang, { n: job.level })}
              </span>
            </div>
            <span className="mt-1.5 block font-display text-head font-bold">{statWord(stat, lang)}</span>
            <p className="m-0 mb-2 text-read font-bold leading-snug">{t(`bench${stat[0].toUpperCase()}${stat.slice(1)}Does`, lang)}</p>
            <p className="m-0 text-[14px] font-bold" style={COURIER}>
              {tf("benchCost", lang, { coins: job.coins.toLocaleString("en"), parts: job.parts })}
            </p>
            {job.why === "grade" && (
              <p className="m-0 mt-2 flex items-center gap-1.5 text-note font-extrabold text-dim">
                <Lock aria-hidden="true" size={16} strokeWidth={2.6} />
                {t("benchOpens", lang)}
              </p>
            )}
            {job.why === "parts" && <p className="m-0 mt-2 text-note font-extrabold text-pop-deep">{tf("benchShort", lang, { have: job.have, need: job.parts })}</p>}
            {job.why === "coins" && <p className="m-0 mt-2 text-note font-extrabold text-pop-deep">{tf("benchShortCoins", lang, { n: (job.coins - coins).toLocaleString("en") })}</p>}
          </article>
        )}
        <div className="mt-auto">
          {job?.why === "top" ? (
            <p className="m-0 text-center text-note font-extrabold text-dim">{tf("benchDone", lang, { n: TOP_LEVEL })}</p>
          ) : (
            <button type="button" disabled={Boolean(job?.why)} onClick={fit} className="btn btn-primary w-full" data-testid="bench-fit">
              {t("benchFit", lang)}
            </button>
          )}
        </div>
          </div>
        </>
      )}
      {fitted && <Fitted fitted={fitted} calm={calm} onClose={() => setFitted(null)} lang={lang} />}
    </div>
  );
}

// Fitted (the canvas, CarFitted): the gauge's needle moving a notch, the service book with the day's line, SERVICED
// stamped. The book lists every level fitted, from the purchases.
function Fitted({ fitted, calm, onClose, lang }) {
  const save = getSave();
  const [stamped, setStamped] = useState(calm);
  useEffect(() => {
    if (calm) return undefined;
    const id = setTimeout(() => setStamped(true), 650);
    return () => clearTimeout(id);
  }, [calm]);
  const refunded = new Set(save?.refunds || []);
  const lines = (save?.purchases || [])
    .filter((row) => !refunded.has(`${row.key}@${row.at}`) && STATS.some((s) => [2, 3].some((l) => row.key === keyOf(s, l))))
    .sort((a, b) => a.at - b.at)
    .slice(-4)
    .map((row) => {
      const [, s, l] = row.key.split("-");
      return { key: row.key, day: formatDate(new Date(row.at), { day: "numeric", month: "short" }), stat: s, level: l };
    });
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim" style={{ background: "rgba(31,27,77,0.82)" }} />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} data-testid="bench-fitted" className="fixed inset-0 z-dialog flex flex-col items-center justify-center gap-5 px-6 outline-none">
          <Dialog.Title className="sr-only">{t("benchServiceBook", lang)}</Dialog.Title>
      <article className="relative flex min-h-[300px] w-full max-w-[342px] -rotate-[1.5deg] flex-col rounded-[10px] border-[3px] p-[18px] pb-24" style={{ background: "#E9F0E2", borderColor: "#6E8F58", boxShadow: "0 14px 30px rgba(15,12,40,0.45)" }}>
        <span className="font-news text-fine font-extrabold uppercase tracking-[1.6px]">{t("benchServiceBook", lang)}</span>
        <div className="border-t-2 border-ink text-read leading-[2.1]" style={COURIER}>
          {[...lines, ...Array.from({ length: Math.max(0, 4 - lines.length) }, (_, i) => ({ key: `blank-${i}`, blank: true }))].map((line) =>
            line.blank ? (
              <div key={line.key} aria-hidden="true" className="border-b" style={{ borderColor: "#A8C095" }}>
                &nbsp;
              </div>
            ) : (
            <div key={line.key} className={cn("flex justify-between border-b", line.stat === fitted.stat && Number(line.level) === fitted.level && "font-bold")} style={{ borderColor: "#A8C095" }}>
              <span>
                {line.day} · {statWord(line.stat, lang)}
              </span>
              <span>{tf("benchLevel", lang, { n: line.level })}</span>
            </div>
            )
          )}
        </div>
        <p className="m-0 mt-2 font-hand text-[26px] font-bold leading-none" style={{ color: COLOR.pen }}>
          {tf("benchDone", lang, { n: fitted.level })}
        </p>
        {stamped && (
          <span role="img" aria-label={t("benchServiced", lang)} className={cn("absolute bottom-6 right-5 -rotate-12 border-[5px] px-3 py-1 font-news text-[34px] font-extrabold tracking-[2px]", !calm && "motion-safe:animate-pop-in")} style={{ borderColor: COLOR.popDeep, color: COLOR.popDeep, opacity: 0.92 }}>
            {t("benchServiced", lang)}
          </span>
        )}
      </article>
      <p className="m-0 max-w-[342px] text-center text-read font-bold text-paper">{t("benchYours", lang)}</p>
      <button type="button" data-autofocus onClick={onClose} className="btn btn-primary w-full max-w-[342px]" data-testid="bench-back">
        {t("benchBack", lang)}
      </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
