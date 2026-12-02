import { dressOf } from "@/rpg/dress";
import { useHeld } from "@/rpg/ui/useHeld";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, X } from "lucide-react";
import ModelPicture from "@/components/game/shop/ModelPicture";
import { DeskStage, useWideScreen } from "@/design/desk";
import { Said } from "@/design/scene";
import { COLOR } from "@/design/tokens";
import { cropOf } from "@/game/crop-dress";
import { PLANTS, emptyGarden, plantParams } from "@/game/home-layout";
import { citizenParams } from "@/game/citizens";
import { PRODUCE_BEST_PAY, PRODUCE_PAY } from "@/economy/sources";
import { dayKey } from "@/lib/clock";
import { reportFacts } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { dateLocale, t, tf } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { usePuttlandiaSession } from "@/lib/player-session";
import { updateSave } from "@/lib/player-store";
import { withDayClaims } from "@/lib/save";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON } from "@/lib/story-places";
import { cn } from "@/lib/utils";
import { ROSETTE_ASSET, rosetteLook } from "@/lib/rosette";
import { personByKey } from "@/people/registry";
import { hasHome } from "@/rpg/home";
import {
  CLASSES,
  PRIZE_TONICS,
  basketEntrants,
  entrantsOf,
  judgeShow,
  produceClaimsFor,
  produceJudgesOf,
  produceNoticeOn,
  produceNumber,
  produceOf,
  produceOn,
  produceRemarkKey,
  produceRivalEntry,
  produceRivalResult,
  produceSheetOf,
  produceTasteKey,
  produceTipKey,
  withProduce,
} from "@/rpg/pastimes/produce";
import { regardOf } from "@/rpg/regard";
import { playedToday, rivalsOf } from "@/rpg/rivals";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { speakerName } from "@/rpg/ui/Scene";
import { ShowRosette } from "@/rpg/ui/ShowRosette";
import { tonicName, variantName } from "@/rpg/ui/Tonics";
import { devConsole } from "@/rpg/dev-volumes";

// The Produce Show's screens (docs/design/produce-show.md, phase 3; the owner's mockups, 2026-11-24). On the middle
// weekend of the month the schoolhouse yard has a judging table with the month's three judges by it; tapping either
// opens the programme. The sheet then follows the show's day: booking in (one vegetable a class from the garden, on a
// show plate), tidying up (brushing the soil off), the judging (a sheet a class), and prize-giving. The rules are
// src/rpg/pastimes/produce.js; entering picks nothing, the plants stay in their beds.

const SOURCE = "ministry-produce";
const STEPS = ["book", "tidy", "judge", "prize"];
const LINE_MS = 800;
const JUDGE_MS = 900;
const CONFER_MS = 1800;
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const MAX_ENTERING = 2;
const MARK_WORDS = ["showCommended", "showVeryGood", "showExcellent"];
const ROSETTE_PLACE = ["commended", "second", "first"];
// Where things stand in the schoolhouse yard, in metres from the spot (along, back): two judging tables side by side
// (the owner's fete kit, `judging-table`, as at the car show; owner, 2026-12-01), yours on the left and the town's (or a
// rival's) on the right, a plate a class along each, and the judges behind. The table is fitted to TABLE_TOP's height
// (its cloth is its top: nothing of it stands higher), so the plates sit on the cloth.
const TABLES = Object.freeze([
  [-1.3, 1.6],
  [1.3, 1.6],
]);
const PLATE_ALONG = Object.freeze([-0.55, 0, 0.55]);
const TABLE_TOP = 0.86;
const PLATE_HEIGHT = 0.3;
// The plates a size up from the garden (the yard is seen from further off), so they read on the table: a Giant still
// spills over.
const PLATE_SCALE = 1.1;
const JUDGE_AT = Object.freeze([
  [-1.6, 2.7],
  [0, 2.9],
  [1.6, 2.7],
]);

const classWord = (cls, lang) => t(`produceClass_${cls}`, lang);
const rosetteWord = (r, lang) => t(`produceRosette_${r}`, lang);
const dayWords = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

// The accessories held, for what a plate's vegetable wears (phase 4b): set by the yard as it draws.
const PLATE_HELD = { list: [] };

// A garden vegetable as it stands on its show plate today: off the plant, laid on the dish.
export function platePicture(entry, today, held = PLATE_HELD.list) {
  const spec = PLANTS[entry?.plant];
  const crop = spec ? cropOf(entry, today, "") : null;
  if (!crop) return null;
  const dress = dressOf(entry, held);
  return { kind: "model", asset: spec.asset, params: plantParams(entry, today), crop: { ...crop, plate: true, ...(dress ? { dress } : {}) } };
}

// The month's show, its judges and the rivals entering: everything the yard and the sheet need.
function useProduce(state, today) {
  const show = produceOn(today);
  const judges = useMemo(() => (show ? produceJudgesOf(show.month) : []), [show?.month]);
  const judging = new Set(judges.map((j) => j.person));
  const rivals =
    show && isPlaying(state)
      ? rivalsOf(state.ledger)
          .filter((r) => !judging.has(r.person))
          .slice(0, MAX_ENTERING)
          .map((r) => produceRivalEntry(r.person, show, judges))
      : [];
  return { show, judges, rivals };
}

// The first pick for each class: the heaviest for Heaviest, the strangest left for Most Peculiar, a face or a
// moustache left for Best Dressed. A vegetable enters one class.
export function firstPicks(entrants) {
  const used = new Set();
  const take = (score) => {
    const best = entrants.filter((e) => !used.has(e.spot)).sort((a, b) => score(b) - score(a))[0];
    if (!best) return null;
    used.add(best.spot);
    return best.spot;
  };
  const heaviest = take((e) => e.veg.kilos);
  const peculiar = take((e) => (e.veg.strange ? 10 : 0) + (e.veg.signature ? 3 : 0) + e.veg.tonics);
  const dressed = take((e) => (e.veg.face ? 10 : 0) + (e.veg.moustache ? 5 : 0) + (e.veg.onlyDressed ? 2 : 0));
  return { heaviest, peculiar, dressed };
}

// ---------------------------------------------------------------------------------------------------------------
// The schoolhouse yard on show weekend (slot "town.overlay")
// ---------------------------------------------------------------------------------------------------------------

export function TownProduce({ errands, lang }) {
  const state = useMinistryState();
  const today = dayKey();
  const { show, judges, rivals } = useProduce(state, today);
  const playing = isPlaying(state) && Boolean(show) && hasHome(state);
  const [view, setView] = useState(null); // { at: "programme" | "rival", person? }
  const [entered, setEntered] = useState(null); // the picks entered this visit
  const record = show ? produceOf(state, show.month) : null;
  const garden = state.garden || emptyGarden();
  const { held: things } = useHeld(state);
  PLATE_HELD.list = things;
  // Your plates: what was entered this visit, or, once entered this month, the garden's picks as they stand.
  const mine = useMemo(() => {
    if (!playing || !(entered || record)) return [];
    const entrants = [...entrantsOf(garden, today), ...basketEntrants(garden, today)];
    const by = Object.fromEntries(entrants.map((e) => [e.spot, e]));
    const picks = entered || firstPicks(entrants);
    return CLASSES.map((cls) => (picks[cls] && by[picks[cls]] ? { cls, spot: by[picks[cls]].entry } : null)).filter(Boolean);
  }, [playing, entered, Boolean(record), garden, today]);
  // The other table: the first rival's entries, or the town's own.
  const theirs = useMemo(() => (show ? rivals[0] || produceRivalEntry("town", show, judges) : null), [show?.month, rivals.map((r) => r.person).join(","), judges]);

  const placed = useMemo(() => {
    if (!playing) return [];
    const out = TABLES.map((at, i) => ({
      id: `table:${i}`,
      place: PUTTINGTON,
      spot: "school",
      asset: "own-fete-kit",
      height: TABLE_TOP,
      tap: true,
      params: { offset: at, color: "#8A5A2B", cap: COLOR.paper, model: { kind: "judging-table", colorway: "village" } },
    }));
    const plate = (id, table, n, spot) => {
      const crop = cropOf(spot, today, "");
      if (!crop) return null;
      return {
        id,
        place: PUTTINGTON,
        spot: "school",
        asset: PLANTS[spot.plant].asset,
        height: PLATE_HEIGHT,
        tap: true,
        crop: { ...crop, plate: true, ...(dressOf(spot, things) ? { dress: dressOf(spot, things) } : {}) },
        params: { offset: [TABLES[table][0] + PLATE_ALONG[n], TABLES[table][1]], lift: TABLE_TOP, fixedScale: (PLANTS[spot.plant].fit?.fixedScale || 0.7) * PLATE_SCALE, color: COLOR.paper, cap: COLOR.turf, model: plantParams(spot, today) },
      };
    };
    mine.forEach((m) => {
      const n = CLASSES.indexOf(m.cls);
      out.push(plate(`mine:${m.cls}`, 0, n, m.spot));
      const won = record?.[m.cls];
      if (won)
        out.push({
          id: `rosette:${m.cls}`,
          place: PUTTINGTON,
          spot: "school",
          asset: ROSETTE_ASSET,
          height: 0.32,
          params: { offset: [TABLES[0][0] + PLATE_ALONG[n], TABLES[0][1] - 0.38], lift: TABLE_TOP, color: COLOR.gold, cap: COLOR.popDeep, model: rosetteLook(ROSETTE_PLACE[won.best]) },
        });
    });
    if (theirs) CLASSES.forEach((cls, n) => out.push(plate(`theirs:${cls}`, 1, n, theirs.spots[cls])));
    judges.forEach((j, i) => {
      const person = personByKey(j.person);
      if (person?.id)
        out.push({
          id: `judge:${j.person}`,
          place: PUTTINGTON,
          spot: "school",
          height: 1.7,
          tap: true,
          params: { offset: JUDGE_AT[i] },
          figure: { id: person.id, params: { ...citizenParams(person.id), ...(person.params || {}) } },
        });
    });
    return out.filter(Boolean);
  }, [playing, judges, mine, theirs, record, today, things]);
  useEffect(() => setPlaced(SOURCE, placed), [placed]);
  useEffect(() => () => setPlaced(SOURCE, []), []);
  // Development only: open the programme, or walk to the schoolhouse, from the console.
  useEffect(() => {
    if (!import.meta.env?.DEV || !devConsole()) return undefined;
    window.ministryProduce = { open: () => setView({ at: "programme" }), walk: () => errands?.walkTo?.("school") };
    return () => delete window.ministryProduce;
  }, [errands]);
  useEffect(
    () =>
      onPlacedTap((id, from) => {
        if (from === SOURCE) setView({ at: "programme" });
      }),
    []
  );

  if (!playing || !view) return null;
  return <ProduceSheet view={view} setView={setView} show={show} judges={judges} rivals={rivals} onEntered={setEntered} onClose={() => setView(null)} lang={lang} />;
}

// ---------------------------------------------------------------------------------------------------------------
// The sheet
// ---------------------------------------------------------------------------------------------------------------

export function ProduceSheet({ view, setView, show, judges, rivals, onEntered, onClose, lang }) {
  const wide = useWideScreen();
  const state = useMinistryState();
  const { profile } = usePuttlandiaSession();
  const today = dayKey();
  const garden = state.garden || emptyGarden();
  // The garden's ripe vegetables, then the basket's (phase 5): a player who has picked everything can still enter.
  const entrants = useMemo(() => [...entrantsOf(garden, today), ...basketEntrants(garden, today)], [garden, today]);
  const [picks, setPicks] = useState(() => firstPicks(entrants));
  const [step, setStep] = useState(null); // null (the view's own screen), "book", "tidy", "judge", "called", "pinned"
  const [clean, setClean] = useState(0);
  const [sheet, setSheet] = useState(0);
  const [result, setResult] = useState(null);
  const [walk, setWalk] = useState({ k: 0, lines: 0, asked: false });
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const skipRef = useRef(null);
  const sheetRef = useRef(null);
  const readyRef = useRef(null);
  const number = produceNumber(show.month, JSON.stringify(profile?.name_parts || ""));
  const had = produceOf(state, show.month);
  const name = (who) => speakerName(who, lang);
  const band = (who) => regardOf(state.ledger, who, { day: today }).band;
  const at = step || view.at;
  const tidied = clean >= 100;
  const byspot = useMemo(() => Object.fromEntries(entrants.map((e) => [e.spot, e])), [entrants]);
  const entered = CLASSES.filter((cls) => picks[cls] && byspot[picks[cls]]);

  useEffect(() => {
    if (sheetRef.current) sheetRef.current.scrollTop = 0;
  }, [at]);
  useEffect(() => {
    if (at === "tidy" && tidied) readyRef.current?.focus();
  }, [at, tidied]);
  // The round: each class's judge at its table, their lines written one by one, the one ask when it is theirs, then
  // the next table (the car show's walk-round, one judge a class).
  const ask = result ? (result.entered.includes("heaviest") ? { cls: "heaviest", key: "produceAsk_scales" } : { cls: result.entered[0], key: "produceAsk_turn" }) : null;
  useEffect(() => {
    if (at !== "walk" || !result) return undefined;
    const s = result.sheets[walk.k];
    const waiting = walk.lines >= s.lines.length && ask.cls === s.cls && !walk.asked;
    if (waiting) return undefined;
    timer.current = setTimeout(
      () => {
        if (walk.lines < s.lines.length) {
          soundFX.playPaper("pencil");
          setWalk((w) => ({ ...w, lines: w.lines + 1 }));
        } else if (walk.k < result.sheets.length - 1) setWalk({ k: walk.k + 1, lines: 0, asked: walk.asked });
        else setStep("judge");
      },
      walk.lines < s.lines.length ? LINE_MS : JUDGE_MS
    );
    return () => clearTimeout(timer.current);
  }, [at, result, walk]);
  useEffect(() => {
    if (at !== "confer") return undefined;
    timer.current = setTimeout(() => setStep("called"), reduced() ? 0 : CONFER_MS);
    return () => clearTimeout(timer.current);
  }, [at]);
  useEffect(() => {
    if (at !== "pinned" || !result) return;
    soundFX.playCrowd(1.2);
    soundFX.playPaper("pin");
    buzz(BUZZ.rosette);
  }, [at, result]);

  const brushed = useRef(0);
  const rub = (amount) => {
    if (tidied) return;
    setClean((n) => Math.min(100, n + amount));
    const now = Date.now();
    if (now - brushed.current > 280) {
      brushed.current = now;
      soundFX.playPaper("brush");
    }
  };

  // Change a class's vegetable: the next ripe one not in another class, then none.
  const change = (cls) => {
    const others = new Set(CLASSES.filter((c) => c !== cls).map((c) => picks[c]));
    const free = entrants.filter((e) => !others.has(e.spot)).map((e) => e.spot);
    const order = [...free, null];
    const i = order.indexOf(picks[cls] ?? null);
    setPicks((p) => ({ ...p, [cls]: order[(i + 1) % order.length] }));
  };

  const present = () => {
    // A sheet left open past the weekend presents nothing.
    if (!produceOn(dayKey())) {
      onClose();
      return;
    }
    const vegs = Object.fromEntries(CLASSES.map((cls) => [cls, entered.includes(cls) ? byspot[picks[cls]].veg : null]));
    const judged = judgeShow(judges, vegs);
    const entries = Object.fromEntries(entered.map((cls) => [cls, byspot[picks[cls]].basket ? {} : { spot: picks[cls], sown: byspot[picks[cls]].entry.day }]));
    const before = produceOf(getState(), show.month);
    updateState((current) => withProduce(current, { show, day: today, judged, entries }));
    let paid = 0;
    updateSave((current) => {
      const written = withDayClaims(current, produceClaimsFor(show, judged));
      paid = written.paid.reduce((n, [, , coins]) => n + coins, 0);
      return written.save;
    });
    // A class's First Prize wins its tonic once a month: the ones new this time.
    const prizes = entered.filter((cls) => judged.classes[cls].rosette === 2 && !(before?.[cls]?.best === 2));
    // Each judge's best mark of the day warms them as the car show's do; that day's match with each rival entering.
    const ledger = getState().ledger;
    const marks = judges.map((j, i) => Math.max(0, ...entered.map((cls) => judged.classes[cls].marks[i].mark)));
    const matches = rivals.filter((r) => !playedToday(ledger, r.person, today)).map((r) => ({ person: r.person, result: produceRivalResult(judged, r.result) }));
    reportFacts([
      ...judges.map((j, i) => ({ kind: "show.judged", data: { person: j.person, mark: marks[i] } })),
      ...matches.map((m) => ({ kind: "rival.played", data: { person: m.person, kind: "produce", result: m.result } })),
    ]);
    // A sheet a class: its lead judge's (one judge a class, in turn), with the other two marks under it.
    const sheets = entered.map((cls, k) => {
      const lead = CLASSES.indexOf(cls) % judges.length;
      const c = judged.classes[cls];
      const low = c.marks.reduce((lo, m, i) => (m.mark < c.marks[lo].mark ? i : lo), 0);
      return { cls, lead, lines: produceSheetOf(judges[lead].temperament, cls, vegs[cls]), low, k };
    });
    // The class read out from the stage: the best rosette, then the best sum.
    const top = [...entered].sort((a, b) => judged.classes[b].rosette - judged.classes[a].rosette || judged.classes[b].sum - judged.classes[a].sum)[0];
    setResult({ ...judged, sheets, paid, prizes, top, entered, vegs, better: Boolean(before) });
    setSheet(0);
    setWalk({ k: 0, lines: 0, asked: false });
    onEntered?.(picks);
    soundFX.playFlag();
    buzz(BUZZ.flag);
    // With reduced motion the round is the sheets themselves.
    setStep(reduced() ? "judge" : "walk");
  };
  const again = () => {
    setResult(null);
    setClean(0);
    setStep("book");
  };

  const rival = view.at === "rival" ? rivals.find((r) => r.person === view.person) : null;
  const titleKey = { programme: "produceTitle", book: "produceYourEntries", tidy: "produceTidyTitle", walk: "produceLooking", judge: wide ? "produceSheetsTitle" : "produceJudging", confer: "produceConfer", called: "produceFromStage" }[at];
  const title =
    at === "rival" && rival ? tf("produceRivalEntered", lang, { name: name(rival.person) }) : at === "pinned" && result ? (result.best ? t("produceBestRosette", lang) : rosetteWord(result.classes[result.top].rosette, lang)) : t(titleKey || "produceTitle", lang);

  let liveLine = "";
  if (at === "walk" && result) {
    const s = result.sheets[walk.k];
    const l = walk.lines > 0 ? s.lines[walk.lines - 1] : null;
    const asking = ask.cls === s.cls && walk.lines >= s.lines.length && !walk.asked;
    liveLine = asking ? t(ask.key, lang) : l ? `${t(l.look, lang)}: ${foundText(l.found, lang)}, ${t(l.ok ? "showMet" : "showNotMet", lang)}.` : tf("produceWalking", lang, { name: name(judges[s.lead].person), cls: classWord(s.cls, lang) });
  }
  if (at === "tidy") liveLine = tidied ? t("produceTidied", lang) : clean > 0 ? tf("produceTidyLive", lang, { n: Math.round(clean) }) : "";
  else if (at === "judge" && result && !wide) liveLine = tf("produceSheetOf", lang, { n: sheet + 1, total: result.sheets.length });
  else if (at === "pinned" && result) liveLine = result.entered.map((cls) => `${classWord(cls, lang)}: ${rosetteWord(result.classes[cls].rosette, lang)}.`).join(" ");

  let body;
  if (at === "programme") body = <Programme show={show} judges={judges} rivals={rivals} entrants={entrants} first={!had} name={name} onRival={(person) => setView({ at: "rival", person })} lang={lang} />;
  else if (at === "rival" && rival) body = <RivalEntries rival={rival} entered={Boolean(had)} lang={lang} />;
  else if (at === "book") body = <BookIn number={number} picks={picks} byspot={byspot} change={change} today={today} lang={lang} />;
  else if (at === "tidy") body = <TidyUp entered={entered} picks={picks} byspot={byspot} today={today} clean={clean} rub={rub} lang={lang} />;
  else if (at === "walk" && result) {
    const s = result.sheets[walk.k];
    body = (
      <WalkRound
        entry={byspot[picks[s.cls]].entry}
        today={today}
        cls={s.cls}
        judge={judges[s.lead]}
        index={walk.k}
        total={result.sheets.length}
        lines={s.lines.slice(0, walk.lines)}
        writing={walk.lines < s.lines.length}
        ask={ask.cls === s.cls && walk.lines >= s.lines.length && !walk.asked ? ask : null}
        onAsk={() => {
          soundFX.playPaper("brush");
          setWalk((w) => ({ ...w, asked: true }));
          setTimeout(() => skipRef.current?.focus(), 0);
        }}
        name={name}
        lang={lang}
      />
    );
  } else if (at === "confer") body = <Confer number={number} lang={lang} />;
  else if (at === "judge" && result) body = <Judging judges={judges} result={result} picks={picks} byspot={byspot} today={today} index={sheet} number={number} name={name} wide={wide} lang={lang} />;
  else if (at === "called" && result) body = <Called result={result} judges={judges} number={number} name={name} band={band} lang={lang} />;
  else if (at === "pinned" && result) body = <Pinned result={result} picks={picks} byspot={byspot} today={today} wide={wide} lang={lang} />;

  const order = { book: 0, tidy: 1, walk: 2, judge: 2, confer: 2, called: 3, pinned: 3 }[at];
  const lastSheet = result && (wide || sheet >= result.sheets.length - 1);
  const keys = (
    <div className="grid gap-2.5 pt-1">
      {at === "programme" && (
        <button
          type="button"
          data-main
          aria-disabled={!entrants.length}
          onClick={() => entrants.length && setStep("book")}
          className={cn("btn btn-primary", !entrants.length && "opacity-60")}
        >
          {t(had ? "produceEnterAgain" : "produceEnter", lang)}
        </button>
      )}
      {at === "book" && (
        <button type="button" data-main aria-disabled={!entered.length} onClick={() => entered.length && setStep("tidy")} className={cn("btn btn-primary", !entered.length && "opacity-60")}>
          {t("produceBookIn", lang)}
        </button>
      )}
      {at === "tidy" && (
        <button type="button" data-main ref={readyRef} onClick={present} className="btn btn-primary">
          {t("produceReady", lang)}
        </button>
      )}
      {at === "judge" && (
        <button type="button" data-main autoFocus onClick={() => (lastSheet ? setStep("confer") : setSheet((n) => n + 1))} className="btn btn-primary">
          {t(lastSheet ? "produceToPrize" : "produceNextSheet", lang)}
        </button>
      )}
      {at === "walk" && (
        <button type="button" ref={skipRef} autoFocus onClick={() => setStep("judge")} className="btn btn-secondary">
          {t("produceSkipWalk", lang)}
        </button>
      )}
      {at === "confer" && (
        <button type="button" autoFocus onClick={() => setStep("called")} className="btn btn-secondary">
          {t("produceToStage", lang)}
        </button>
      )}
      {at === "called" && (
        <button type="button" data-main autoFocus onClick={() => setStep("pinned")} className="btn btn-primary">
          {t("produceCollect", lang)}
        </button>
      )}
      {at === "pinned" && (
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={again} className="btn btn-secondary">
            {t("produceEnterAgain", lang)}
          </button>
          <button type="button" data-main onClick={onClose} autoFocus className="btn btn-primary">
            {t("produceDone", lang)}
          </button>
        </div>
      )}
      {at === "rival" && (
        <button type="button" onClick={() => setView({ at: "programme" })} className="btn btn-secondary">
          {t("produceBackProgramme", lang)}
        </button>
      )}
      {(at === "programme" || at === "rival") && (
        <button type="button" onClick={onClose} className="btn btn-secondary">
          {t("close", lang)}
        </button>
      )}
      {at === "book" && (
        <button
          type="button"
          onClick={() => {
            setStep(null);
            setView({ at: "programme" });
          }}
          className="btn btn-secondary"
        >
          {t("produceBackProgramme", lang)}
        </button>
      )}
    </div>
  );
  const top = order != null ? <DaySteps now={order} lang={lang} /> : null;
  const live = (
    <p aria-live="polite" className="sr-only">
      {liveLine}
    </p>
  );
  if (wide)
    return (
      <DeskStage open onClose={onClose} title={title} lang={lang} testid="ministry-produce" width={["judge", "pinned", "tidy", "walk"].includes(at) ? 980 : 560}>
        <section className="flex flex-col gap-4 rounded-sheet bg-paper p-6">
          <p aria-hidden="true" className="m-0 font-display text-title font-bold">{title}</p>
          {top}
          {body}
          {live}
          {keys}
        </section>
      </DeskStage>
    );
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "rgba(31,27,77,0.6)" }} />
        <Dialog.Content
          ref={sheetRef}
          data-testid="ministry-produce"
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[92vh] max-w-[460px] flex-col gap-3 overflow-y-auto rounded-t-sheet bg-paper px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink outline-none"
        >
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="m-0 font-display text-title font-bold">{title}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-white shadow-lip">
              <X className="h-5 w-5" strokeWidth={2.8} />
            </Dialog.Close>
          </div>
          {top}
          {body}
          {live}
          {keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DaySteps({ now, lang }) {
  return (
    <ol aria-label={t("produceSteps", lang)} className="m-0 flex list-none p-0">
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === now ? "step" : undefined} className="flex flex-1 flex-col items-center gap-1">
          <span className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink text-fine font-extrabold", i === now ? "bg-gold" : i < now ? "bg-tint-mint" : "bg-white")}>
            {i < now ? <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" /> : i + 1}
          </span>
          <span className={cn("text-fine font-extrabold", i === now ? "text-ink" : "text-dim")}>{t(`produceStep_${s}`, lang)}</span>
        </li>
      ))}
    </ol>
  );
}

// The programme: the weekend, the classes, Best in Show, the judges and their tastes, the prizes, the rivals.
function Programme({ show, judges, rivals, entrants, first, name, onRival, lang }) {
  return (
    <>
      <span className="text-note font-extrabold uppercase tracking-wide text-dim">{tf("produceWhen", lang, { date: dayWords(show.sat), date2: dayWords(show.sun) })}</span>
      <p className="m-0 font-news text-read font-bold">{t("produceWhere", lang)}</p>
      <b className="font-display text-title font-bold">{t("produceClasses", lang)}</b>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {CLASSES.map((cls) => (
          <li key={cls} className="flex flex-col rounded-2xl bg-white px-3.5 py-2.5">
            <b className="text-read">{classWord(cls, lang)}</b>
            <span className="text-note font-bold leading-snug text-dim">{t(`produceClassAbout_${cls}`, lang)}</span>
          </li>
        ))}
        <li className="flex items-start gap-2.5 rounded-2xl bg-white px-3.5 py-2.5">
          <ShowRosette lang={lang} place="best" width={28} />
          <span className="flex flex-col">
            <b className="text-read">{t("produceBestRosette", lang)}</b>
            <span className="text-note font-bold leading-snug text-dim">{t("produceBestAbout", lang)}</span>
          </span>
        </li>
      </ul>
      <b className="font-display text-title font-bold">{t("produceJudges", lang)}</b>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {judges.map((j) => (
          <li key={j.person} className="flex flex-col rounded-2xl bg-white px-3.5 py-2.5">
            <b className="text-read">{name(j.person)}</b>
            <span className="text-note font-bold leading-snug text-dim">{t(produceTasteKey(j.temperament), lang)}</span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-note font-bold text-dim">
        {tf("producePrizeNote", lang, { a: tonicName(PRIZE_TONICS.heaviest, lang), b: tonicName(PRIZE_TONICS.peculiar, lang), c: tonicName(PRIZE_TONICS.dressed, lang) })}
      </p>
      {rivals.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-note font-bold text-dim">{tf("produceRivalsIn", lang, { names: rivals.map((r) => name(r.person)).join(", ") })}</span>
          {rivals.map((r) => (
            <button key={r.person} type="button" onClick={() => onRival(r.person)} className="btn btn-secondary px-3 py-1 text-note">
              {tf("produceRivalEntered", lang, { name: name(r.person) })}
            </button>
          ))}
        </div>
      )}
      {!entrants.length && <p className="m-0 font-hand text-head font-bold leading-tight text-pen">{t("produceNothingRipe", lang)}</p>}
      {first && entrants.length > 0 && <p className="m-0 font-hand text-head font-bold leading-tight text-pen">{t("produceEnteringNote", lang)}</p>}
    </>
  );
}

// A vegetable on its plate, with soil on it until tidied (`dirt` 0 to 1).
function Plate({ entry, today, label, dirt = 0, rosette = null, className, lang }) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-white", className)}>
      <ModelPicture spec={platePicture(entry, today)} className="h-full w-full" fallback={<span className="absolute inset-[22%] rounded-full bg-tint-mint" />} />
      {dirt > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity"
          style={{ opacity: dirt, background: "radial-gradient(circle at 40% 60%, rgba(110,72,40,0.55) 0 18%, transparent 19%), radial-gradient(circle at 62% 45%, rgba(110,72,40,0.5) 0 12%, transparent 13%), radial-gradient(circle at 52% 70%, rgba(90,60,32,0.45) 0 10%, transparent 11%)" }}
        />
      )}
      {label && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-fine font-extrabold">{label}</span>}
      {rosette != null && (
        <span className="absolute right-1 top-1 motion-safe:animate-[pin-on_0.5s_ease-out_1]">
          <ShowRosette lang={lang} place={rosette === "best" ? "best" : ROSETTE_PLACE[rosette]} label={rosette === "best" ? t("produceBestRosette", lang) : rosetteWord(rosette, lang)} width={40} rotate={8} />
        </span>
      )}
    </div>
  );
}

// The entry card: the exhibitor's number and the class line.
function EntryCard({ number, lang }) {
  return (
    <div className="inline-flex -rotate-3 flex-col items-start gap-0.5 self-start rounded-md border-2 border-ink bg-white px-3 py-2 shadow-[0_3px_0_rgba(31,27,77,0.25)]">
      <span className="text-page font-bold leading-none" style={{ fontFamily: "'Courier Prime', 'Courier New', monospace" }}>
        {tf("produceNumber", lang, { n: number })}
      </span>
      <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{t("produceCardClass", lang)}</span>
    </div>
  );
}

// Booking in: the card, then a vegetable for each class, each changeable.
function BookIn({ number, picks, byspot, change, today, lang }) {
  return (
    <>
      <div className="flex items-start gap-3">
        <EntryCard number={number} lang={lang} />
        <span className="pt-2 font-hand text-head font-bold leading-tight text-pen">{t("produceSteward", lang)}</span>
      </div>
      <span className="text-note font-extrabold uppercase tracking-wide text-dim">{t("produceOnePerClass", lang)}</span>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {CLASSES.map((cls) => {
          const e = picks[cls] ? byspot[picks[cls]] : null;
          return (
            <li key={cls} className="flex items-center gap-3 rounded-2xl bg-white p-2.5" data-testid={`produce-class-${cls}`}>
              {e ? <Plate entry={e.entry} today={today} className="h-16 w-16 flex-none bg-paper" lang={lang} /> : <span className="h-16 w-16 flex-none rounded-2xl bg-paper" />}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{classWord(cls, lang)}</span>
                <b className="text-read leading-tight">{e ? variantName(e.entry.plant, e.veg.treat, lang) : t("produceNoEntry", lang)}</b>
                <span className="text-note font-bold text-dim">{e ? `${tf("produceKilos", lang, { n: e.veg.kilos })}${e.basket ? ` · ${t("produceFromBasket", lang)}` : ""}` : t("produceNoEntryLine", lang)}</span>
              </span>
              <button type="button" onClick={() => change(cls)} className="btn btn-secondary flex-none px-3">
                {t("produceChange", lang)}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="m-0 text-note font-bold text-dim">{t("produceEnteringNote", lang)}</p>
    </>
  );
}

// Tidying up: rub along the plates to brush the soil off.
function TidyUp({ entered, picks, byspot, today, clean, rub, lang }) {
  const last = useRef(null);
  const onMove = (event) => {
    if (event.pointerType !== "touch" && !event.buttons) return;
    const at = { x: event.clientX, y: event.clientY };
    if (last.current) {
      const gone = Math.hypot(at.x - last.current.x, at.y - last.current.y);
      if (gone > 24) {
        rub(Math.min(10, gone / 12));
        last.current = at;
      }
    } else last.current = at;
  };
  const tidied = clean >= 100;
  return (
    <>
      <div onPointerMove={onMove} onPointerLeave={() => (last.current = null)} onPointerUp={() => (last.current = null)} className="grid touch-pan-y select-none grid-cols-3 gap-2.5">
        {entered.map((cls) => (
          <Plate key={cls} entry={byspot[picks[cls]].entry} today={today} label={classWord(cls, lang)} dirt={1 - clean / 100} className="h-32 sm:h-44" lang={lang} />
        ))}
      </div>
      <div className="flex flex-col gap-2.5 rounded-2xl bg-white p-3.5">
        <div className="flex items-baseline justify-between">
          <b className="text-read">{t("produceTidyLabel", lang)}</b>
          <span className={cn("text-note font-extrabold", tidied ? "text-turf-dark" : "text-dim")}>{tidied ? t("produceTidied", lang) : tf("produceTidyPct", lang, { n: Math.round(clean) })}</span>
        </div>
        <div role="progressbar" aria-label={t("produceTidyLabel", lang)} aria-valuenow={Math.round(clean)} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-lip">
          <div className="h-full bg-gradient-to-r from-turf to-tint-mint transition-[width]" style={{ width: `${clean}%` }} />
        </div>
        <button type="button" autoFocus={!tidied} aria-disabled={tidied} onClick={() => rub(34)} className={cn("btn btn-secondary", tidied && "opacity-60")}>
          {t(tidied ? "produceTidied" : "produceTidyRub", lang)}
        </button>
        <span className="text-fine font-bold text-dim">{t("produceTidyHint", lang)}</span>
        <span className="text-note font-bold text-dim">{t("produceTidyNote", lang)}</span>
      </div>
    </>
  );
}

// The plate beside its panel on a computer; one above the other on a phone (the car show's Beside).
function Beside({ plate, children }) {
  const wide = useWideScreen();
  if (!wide)
    return (
      <>
        {plate}
        {children}
      </>
    );
  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-5">
      <div className="min-w-0">{plate}</div>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </div>
  );
}

// The judges' round: one class's judge at its table, their sheet filling line by line, and the one ask of the
// exhibitor.
function WalkRound({ entry, today, cls, judge, index, total, lines, writing, ask, onAsk, name, lang }) {
  const wide = useWideScreen();
  return (
    <Beside plate={<Plate entry={entry} today={today} label={classWord(cls, lang)} className={wide ? "h-80" : "h-44"} lang={lang} />}>
      <div className="flex flex-col gap-2 rounded-2xl bg-white p-3.5">
        <span className="flex flex-col">
          <b className="text-read">{tf("produceWalking", lang, { name: name(judge.person), cls: classWord(cls, lang) })}</b>
          <span className="text-note font-bold text-dim">{tf("produceClassOf", lang, { n: index + 1, total })}</span>
        </span>
        <ul className="m-0 list-none p-0">
          {lines.map((line) => (
            <SheetLine key={line.look} line={line} lang={lang} />
          ))}
          {writing && <li className="py-1.5 text-note font-bold text-dim">{t("produceWriting", lang)}</li>}
        </ul>
        {ask && (
          <>
            <Said who={judge.person} text={t(ask.key, lang)} className="m-0 rounded-[14px_14px_14px_4px] bg-paper px-3 py-2 font-hand text-head font-bold leading-tight text-ink" />
            <button type="button" autoFocus onClick={onAsk} className="btn btn-primary">
              {t(ask.key.replace("produceAsk_", "produceAskDo_"), lang)}
            </button>
          </>
        )}
        <span className="text-fine font-bold text-dim">{t("produceOwnerNote", lang)}</span>
      </div>
    </Beside>
  );
}

// The judges confer by the tea urn.
function Confer({ number, lang }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-3.5">
      <span className="font-hand text-head font-bold leading-tight text-pen">{tf("produceOverheard", lang, { n: number })}</span>
      <span className="text-read font-bold leading-snug">{t("produceConferLine", lang)}</span>
    </div>
  );
}

// What a judge found, in words.
function foundText(found, lang) {
  if (found.key === "produceFound_tonics") return [...found.treat.map((id) => tonicName(id, lang)), ...(found.dress ? [t(`compAcc_${found.dress}`, lang).toLowerCase()] : [])].join(", ");
  return tf(found.key, lang, { n: found.n ?? "" });
}

function SheetLine({ line, lang }) {
  return (
    <li className="grid grid-cols-[1fr_auto_18px] items-baseline gap-2 border-b border-dashed border-[#C9CDD6] py-1.5">
      <span className="text-note font-extrabold">{t(line.look, lang)}</span>
      <span className="font-hand text-name font-bold leading-tight text-pen">{foundText(line.found, lang)}</span>
      <span className="self-center">
        {line.ok ? <Check className="h-4 w-4 text-pen" strokeWidth={3.5} aria-hidden="true" /> : <X className="h-4 w-4 text-pop-deep" strokeWidth={3.5} aria-hidden="true" />}
        <span className="sr-only">{t(line.ok ? "showMet" : "showNotMet", lang)}</span>
      </span>
    </li>
  );
}

// A class's sheet: its lead judge's lines, mark and remark, and the other two judges' marks under it.
function ClassSheet({ judges, result, s, number, name, rotate = 0, lang }) {
  const c = result.classes[s.cls];
  const lead = judges[s.lead];
  const mark = c.marks[s.lead].mark;
  return (
    <article className="flex flex-col gap-2 rounded-md bg-white p-3 shadow-[0_6px_16px_rgba(31,27,77,0.25)]" style={{ transform: `rotate(${rotate}deg)` }}>
      <div className="flex items-start justify-between gap-2 border-b-2 border-ink pb-1.5">
        <span className="flex flex-col">
          <span className="font-news text-fine font-extrabold uppercase tracking-[1.4px]">{t("produceJudgesSheet", lang)}</span>
          <b className="text-read leading-tight">{name(lead.person)}</b>
        </span>
        <span className="text-head font-bold" style={{ fontFamily: "'Courier Prime', 'Courier New', monospace" }}>
          {tf("produceNumber", lang, { n: number })}
        </span>
      </div>
      <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{t("produceLookedFor", lang)}</span>
      <ul className="m-0 list-none p-0">
        {s.lines.map((line) => (
          <SheetLine key={line.look} line={line} lang={lang} />
        ))}
      </ul>
      <div className="flex gap-1">
        {MARK_WORDS.map((key, i) => (
          <span key={key} className={cn("flex-1 rounded-full py-1 text-center text-fine font-extrabold", i === mark ? "-rotate-2 border-[2.5px] border-pen text-pen" : "border-2 border-transparent text-[#8C8AA8]")}>
            {t(key, lang)}
            {i === mark && <span className="sr-only">{t("showTicked", lang)}</span>}
          </span>
        ))}
      </div>
      <p className="m-0 font-hand text-head font-bold leading-tight text-pen">{t(produceRemarkKey(lead.temperament, mark), lang)}</p>
      <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{t("produceOthers", lang)}</span>
      <ul className="m-0 grid list-none grid-cols-2 gap-1.5 p-0">
        {judges.map((j, i) =>
          i === s.lead ? null : (
            <li key={j.person} className="flex flex-col rounded-lg bg-paper px-2 py-1">
              <span className="text-fine font-extrabold leading-tight">{name(j.person)}</span>
              <span className="text-fine font-bold text-pen">{t(MARK_WORDS[c.marks[i].mark], lang)}</span>
            </li>
          )
        )}
      </ul>
    </article>
  );
}

// The judging: a class at a time on a phone, all of them side by side on a computer, and the tip for the weakest mark.
function Judging({ judges, result, picks, byspot, today, index, number, name, wide, lang }) {
  const shown = wide ? result.sheets : [result.sheets[index]];
  const tipOf = wide ? [...result.sheets].sort((a, b) => result.classes[a.cls].sum - result.classes[b.cls].sum)[0] : result.sheets[index];
  const tipMark = result.classes[tipOf.cls].marks[tipOf.low].mark;
  const tipJudge = judges[tipOf.low];
  return (
    <>
      {!wide && <span className="text-note font-extrabold uppercase tracking-wide text-dim">{tf("produceSheetOf", lang, { n: index + 1, total: result.sheets.length })}</span>}
      <div className={wide ? `grid gap-3 ${shown.length === 3 ? "grid-cols-3" : shown.length === 2 ? "grid-cols-2" : "grid-cols-1"}` : "flex flex-col gap-3"}>
        {shown.map((s) => (
          <div key={s.cls} className="flex flex-col gap-2">
            <Plate entry={byspot[picks[s.cls]].entry} today={today} label={classWord(s.cls, lang)} className="h-36" lang={lang} />
            <ClassSheet judges={judges} result={result} s={s} number={number} name={name} rotate={[-1.5, 1, 2][s.k % 3]} lang={lang} />
          </div>
        ))}
      </div>
      {tipMark < 2 && (
        <div className="flex flex-col gap-1 rounded-2xl bg-white p-3.5">
          <span className="text-note font-extrabold uppercase tracking-wide text-dim">{t("produceBeforeNext", lang)}</span>
          <span className="text-read font-bold leading-snug">{tf(produceTipKey(tipJudge.temperament, tipOf.cls), lang, { name: name(tipJudge.person) })}</span>
        </div>
      )}
    </>
  );
}

// From the stage: the best class read out, a judge's words, and your number.
function Called({ result, judges, number, name, band, lang }) {
  const c = result.classes[result.top];
  const hi = c.marks.reduce((h, m, i) => (m.mark > c.marks[h].mark ? i : h), 0);
  const veg = result.vegs[result.top];
  const quote = c.marks[hi].mark > 0 && band(judges[hi].person) !== "cool";
  const said = quote
    ? tf("produceCalled", lang, {
        cls: classWord(result.top, lang),
        veg: t(`plant_${veg.plant}`, lang).toLowerCase(),
        name: name(judges[hi].person),
        remark: t(produceRemarkKey(judges[hi].temperament, c.marks[hi].mark), lang).replace(/[.!?…]+$/u, ""),
      })
    : t("produceCalledPlain", lang);
  const rosette = result.best ? t("produceBestRosette", lang) : rosetteWord(c.rosette, lang);
  return (
    <div className="flex flex-col gap-1.5 rounded-card bg-ink px-4 py-4 text-paper shadow-[0_6px_0_#0E0B2E]">
      <span className="font-news text-fine font-extrabold uppercase tracking-[1.5px] text-gold">{t("produceFromStage", lang)}</span>
      <span className="text-read font-bold leading-snug">{said}</span>
      <span className="font-display text-title font-bold leading-tight text-gold">{tf("produceCalledNumber", lang, { rosette, n: number })}</span>
      <span className="text-note font-bold text-paper/80">{t("produceApplause", lang)}</span>
    </div>
  );
}

// Prize-giving: the best vegetable with its rosette, the pay, each class's rosette, the tonics won and the band.
function Pinned({ result, picks, byspot, today, wide, lang }) {
  const top = result.top;
  const summary = (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-3.5">
      {result.paid > 0 && <b className="text-read">{tf("producePays", lang, { coins: result.paid })}</b>}
      {result.prizes.map((cls) => (
        <b key={cls} className="text-read">
          {tf("producePrize", lang, { tonic: tonicName(PRIZE_TONICS[cls], lang), cls: classWord(cls, lang) })}
        </b>
      ))}
      {result.best && <b className="text-read">{tf("produceBand", lang, { band: t(`produceBand_${result.band}`, lang) })}</b>}
      <ul className="m-0 grid list-none grid-cols-3 gap-1.5 p-0">
        {result.entered.map((cls) => (
          <li key={cls} className="flex flex-col items-center gap-0.5 rounded-xl bg-paper px-1 py-1.5 text-center">
            <span className="text-fine font-extrabold leading-tight">{classWord(cls, lang)}</span>
            <span className="text-fine font-bold text-pen">{rosetteWord(result.classes[cls].rosette, lang)}</span>
          </li>
        ))}
      </ul>
      {result.paid === 0 && <span className="text-note font-bold text-dim">{t("produceSameOrLess", lang)}</span>}
      <span className="text-note font-bold text-dim">{t("produceRosetteHome", lang)}</span>
      {!result.best && <span className="text-note font-bold text-dim">{t("produceBestNeeds", lang)}</span>}
      <span className="text-fine font-bold text-dim">{tf("producePayScale", lang, { a: PRODUCE_PAY[0], b: PRODUCE_PAY[1], c: PRODUCE_PAY[2], d: PRODUCE_BEST_PAY })}</span>
    </div>
  );
  const plate = <Plate entry={byspot[picks[top]].entry} today={today} label={classWord(top, lang)} rosette={result.best ? "best" : result.classes[top].rosette} className={wide ? "h-80" : "h-48"} lang={lang} />;
  if (!wide)
    return (
      <>
        {plate}
        {summary}
      </>
    );
  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-5">
      <div className="min-w-0">{plate}</div>
      <div className="flex min-w-0 flex-col gap-3">{summary}</div>
    </div>
  );
}

// A rival's entries: their three vegetables and how each class went.
function RivalEntries({ rival, entered, lang }) {
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {CLASSES.map((cls) => {
          const v = rival.entries[cls];
          const c = rival.result.classes[cls];
          return (
            <li key={cls} className="flex flex-col rounded-2xl bg-white px-3.5 py-2.5">
              <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{classWord(cls, lang)}</span>
              <b className="text-read">{variantName(v.plant, v.treat, lang)}</b>
              <span className="text-note font-bold text-pen">{rosetteWord(c.rosette, lang)}</span>
            </li>
          );
        })}
      </ul>
      <p className="m-0 text-note font-bold text-dim">{t(entered ? "produceRivalNote" : "produceRivalYet", lang)}</p>
    </>
  );
}

// The Gazette's notice in show week: the judges named in the week, the schoolhouse on the weekend.
export function produceNotices(state, { day = dayKey(), lang } = {}) {
  const show = produceNoticeOn(day);
  if (!show || !isPlaying(state) || !hasHome(state)) return [];
  const names = produceJudgesOf(show.month).map((j) => speakerName(j.person, lang));
  const dayOf = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", timeZone: "UTC" });
  const weekend = day === show.sat || day === show.sun;
  const key = weekend ? "produceGazetteOn" : "produceGazetteWeek";
  return [{ id: `produce:${show.month}:${key}`, kind: "line", text: tf(key, lang, { sat: dayOf(show.sat), sun: dayOf(show.sun), a: names[0] || "", b: names[1] || "", c: names[2] || "" }) }];
}
