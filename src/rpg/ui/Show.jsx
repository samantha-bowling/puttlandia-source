import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, X } from "lucide-react";
import { dayKey } from "@/lib/clock";
import { reportFact, reportFacts } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { dateLocale, t, tf } from "@/lib/i18n";
import { hasHome } from "@/rpg/home";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { usePuttlandiaSession } from "@/lib/player-session";
import { updateSave, useSave } from "@/lib/player-store";
import { dayClaimed, withDayClaims, withGained } from "@/lib/save";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON } from "@/lib/story-places";
import { CARS, carById, carStatus, finishedCar, garageFinishOpen, garagePartsOpen, motorPoolStats, firstDayOf, paintKnob, useChosenCar } from "@/lib/garage";
import { useLostBalls } from "@/lib/lost-balls";
import { ministryCarKeys } from "@/lib/ministry-record";
import { POIS_PER_PROVINCE } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { decalById, paintById, trimById } from "@/lib/cosmetics";
import { personByKey } from "@/people/registry";
import { citizenParams } from "@/game/citizens";
import { createSeededRng } from "@/game/rng";
import { showPrizeFor } from "@/economy/prizes";
import { SHOW_PAY } from "@/economy/sources";
import { DeskStage, useWideScreen } from "@/design/desk";
import { Said } from "@/design/scene";
import { useSpokenLine } from "@/lib/voices";
import LiveCar from "@/components/game/town/LiveCar";
import { PART } from "@/rpg/car/stats";
import { alongCompanion } from "@/rpg/companions/care";
import {
  PRIZE_FROM,
  PRIZE_PARTS,
  ROSETTES,
  SHOW_CLAIMS,
  askOf,
  bestOf,
  claimsFor,
  entryNumber,
  entryOf,
  judge,
  judgesOf,
  nextShow,
  noticeOn,
  rowRosette,
  ROW_SLOTS,
  GREEN_CLEARS,
  plaquesOf,
  remarkKey,
  rivalEntry,
  rivalResult,
  sheetOf,
  showOn,
  specialOf,
  specialWon,
  tasteKey,
  tipKey,
  withShown,
} from "@/rpg/pastimes/show";
import { cn } from "@/lib/utils";
import { ROSETTE_ASSET, rosetteLook } from "@/lib/rosette";
import { coolOnes, regardOf } from "@/rpg/regard";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { playedToday, rivalsOf } from "@/rpg/rivals";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { companionSpec, nameOf as companionName } from "@/rpg/ui/Companion";
import { useHeld } from "@/rpg/ui/useHeld";
import { wornOf } from "@/rpg/companions/accessories";
import { ShowRosette } from "@/rpg/ui/ShowRosette";
import { KeepsakeGift, KeepsakeSpot } from "@/rpg/ui/Keepsakes";
import { speakerName } from "@/rpg/ui/Scene";
import { COLOR, VAR } from "@/design/tokens";
import { devConsole } from "@/rpg/dev-volumes";

// The car show's screens (docs/design/m5-pastimes.md 7; the boards "The car show, on milestone 3's rosette", 2026-11-17):
// on the show's weekend Puttington Green has a judging table, three judges by it and a row of townsfolk's cars; the
// programme opens from the table or a judge, your car joins the row once you enter it, and an agreed rival's car stands
// beside it with its own rosette. The sheet then follows a show's day (below, ShowSheet): booking in, polishing, the
// judges' walk-round, their sheets handed back, prize-giving at the bandstand. The rules are src/rpg/pastimes/show.js.

const SOURCE = "ministry-show";
const INK = VAR.ink;
// The rosette's place on the shared Rosette, by the show's rosettes.
const ROSETTE_PLACE = Object.freeze({
  hc: "commended",
  second: "second",
  first: "first",
  best: "best",
});
const MARK_WORDS = ["showCommended", "showVeryGood", "showExcellent"];
// The townsfolk's cars in the row: three of milestone 3's, recoloured, the same all weekend.
const ROW_COLOURS = [COLOR.pen, COLOR.popDeep, COLOR.turf, COLOR.gold, "#F7F5EF", "#F2622E"];
// The townsfolk park milestone 3's cars, never the bus or the rover (too big for the row).
const ROW_CARS = ["hatchback", "kei-van", "camper", "convertible", "wedge"];
// Rivals entering at once: the row's two places beside your car and the townsfolk's.
const MAX_ENTERING = 2;

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const rosetteWord = (r) => `show${["HC", "Second", "First", "Best"][r]}`;

// The show today, its judges, the rivals entering, and what the Garage has open: everything the Green and the sheet need.
function useShow(state, today, open) {
  const show = showOn(today);
  const judges = useMemo(() => (show ? judgesOf(show.month) : []), [show?.month]);
  const judging = new Set(judges.map((j) => j.person));
  // Agreed rivals enter (owner, 2026-11-18); one dealt as a judge that month judges instead. Judged by what is on sale
  // that day, as the player is (review S-01). The row has room for two (review S-06): the first two agreed.
  const rivals =
    show && isPlaying(state)
      ? rivalsOf(state.ledger)
          .filter((r) => !judging.has(r.person))
          .slice(0, MAX_ENTERING)
          .map((r) => rivalEntry(r.person, show, judges, open))
      : [];
  return { show, judges, rivals };
}

function useEntry() {
  const { profile } = usePuttlandiaSession();
  const carId = useChosenCar();
  const progress = useWorldProgress();
  const lostBalls = useLostBalls();
  const showSave = useSave();
  const issued = ministryCarKeys(showSave).join("|");
  const firstDay = firstDayOf(showSave);
  const today = dayKey();
  // The car the map drives: the chosen one if it has been issued, else the first (review S-04; as src/routes/world.jsx).
  const car = useMemo(() => {
    const chosen = carById(carId);
    const stats = motorPoolStats(progress, { balls: lostBalls.total, issued: issued ? issued.split("|") : [], firstDay });
    return chosen && carStatus(chosen, stats, POIS_PER_PROVINCE).unlocked ? chosen : CARS[0];
  }, [carId, progress, lostBalls.total, issued, firstDay]);
  const paintOpen = garageFinishOpen(today, car);
  const partsOpen = garagePartsOpen(today);
  const paint = paintOpen ? paintById(profile.equipped_car_paint) : null;
  const decal = partsOpen ? decalById(profile.equipped_car_decal) : null;
  const trim = partsOpen ? trimById(profile.equipped_car_trim) : null;
  // The entry number is the player's for the month: from their name, so each device shows the same one (a new name
  // mid-month draws a new number: accepted, review S-14).
  return {
    car,
    paint,
    decal,
    trim,
    open: { paint: paintOpen, finish: partsOpen },
    device: JSON.stringify(profile.name_parts || ""),
  };
}

// Where things stand on the Green, in metres from the spot (src/game/placed-scene.js `offset`: along the row, back):
// the table with the judges in front of it, and the cars parked nose out in a row behind it, either side of the path
// to the bandstand (clear of the park's roundabout, slide and sandpit; checked on the Green, 2026-11-18).
const devParam = (name) => (import.meta.env?.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get(name) : null);
const slotAt = (slot) => ROW_SLOTS[slot % ROW_SLOTS.length];
// The Green dressed for the weekend (m5 7.5; gap review 2026-11-23, item 5): bunting strung between globe lamps behind
// the row, as the square's own is between its lamps, and each car's rosette pinned to its side facing the table.
// The lamps stand behind the fan, before the bandstand, so the bunting runs across behind the cars.
const GREEN_LAMPS = Object.freeze([-9.0, -4.5, 0, 4.5, 9.0]);
const LAMPS_BACK = 10.6;
const LAMP_HEIGHT = 4;
const BUNTING = { asset: "bunting-run-2ac207", height: 1.05, lift: 2.0, params: { colorway: "fete-warm", piece: "straight" } };
// The rosette on a car: stood on the bonnet by the windscreen, facing the table (the cars park nose to it).
const ROSETTE_AT = { forward: 1.75, lift: 0.86, height: 0.5 };
const JUDGE_AT = Object.freeze([
  [-1.3, -1.2],
  [0, -1.4],
  [1.3, -1.2],
]);

// A placed car: a Polyfork car in a colour, or with the player's whole Finish on, side on in its place in the row.
// `rider`: a companion's spec (companionSpec) at its passenger window, or null.
function placedCar(id, car, { slot, colour = null, finished = null, tap = true, rider = null }) {
  const knob = paintKnob(car);
  const params = finished ? finished.params : colour && knob ? { ...car.params, [knob]: colour } : car.params;
  const entry = {
    id,
    place: PUTTINGTON,
    spot: "green",
    asset: car.asset,
    height: car.id === "school-bus" ? 2.6 : 1.4,
    tap,
    params: {
      color: colour || finished?.standIn?.color || "#F7F5EF",
      cap: COLOR.ink,
      offset: [slotAt(slot)[0], slotAt(slot)[1]],
      turn: (slotAt(slot)[2] * Math.PI) / 180,
      model: params || {},
    },
  };
  if (rider) entry.rider = { asset: rider.asset, params: rider.params, size: rider.size, kind: rider.kind, worn: rider.worn || [] };
  if (finished && (finished.decal || finished.trim))
    entry.finish = {
      decal: finished.decal || null,
      trim: finished.trim || null,
      band: finished.band || null,
    };
  return entry;
}

// ---------------------------------------------------------------------------------------------------------------
// The Green on show weekend (slot "town.overlay")
// ---------------------------------------------------------------------------------------------------------------

// A car's rosette, pinned on in the row: its place by the show's rosettes (0 to 3).
function placedRosette(id, slot, rosette) {
  const place = ROSETTE_PLACE[ROSETTES[rosette]] || "commended";
  return {
    id: `rosette:${id}`,
    place: PUTTINGTON,
    spot: "green",
    asset: ROSETTE_ASSET,
    height: ROSETTE_AT.height,
    params: (() => {
      // Along the car's nose, however it is turned.
      const [side, back, deg] = slotAt(slot);
      const turn = (deg * Math.PI) / 180;
      return { offset: [side + Math.sin(turn) * ROSETTE_AT.forward, back - Math.cos(turn) * ROSETTE_AT.forward], turn, lift: ROSETTE_AT.lift, color: COLOR.gold, cap: COLOR.popDeep, model: rosetteLook(place) };
    })(),
  };
}

export function TownShow({ errands, lang }) {
  const state = useMinistryState();
  const today = dayKey();
  const entry = useEntry();
  const { show, judges, rivals } = useShow(state, today, entry.open);
  const playing = isPlaying(state) && Boolean(show);
  const best = show ? bestOf(state, show.month) : null;
  const [view, setView] = useState(null); // { at: "programme" | "enter" | "rival", person? }
  const [entered, setEntered] = useState(false);
  const inRow = Boolean(best) || entered;

  const alongNow = playing ? alongCompanion(state) : null;
  const { held } = useHeld(state);
  const alongSpec = alongNow ? companionSpec(alongNow, { worn: wornOf(alongNow, held) }) : null;
  const alongKey = alongSpec ? JSON.stringify([alongSpec.kind, alongSpec.params, alongSpec.worn]) : "";
  const placed = useMemo(() => {
    if (!playing) return [];
    const out = [
      {
        // The judges' table: the owner's fete kit (public/models/fete-kit.mjs, `judging-table`; owner, 2026-12-01), its
        // cloth in the village colours. Its marquee is left off: from above it hid the judges.
        id: "table",
        place: PUTTINGTON,
        spot: "green",
        asset: "own-fete-kit",
        height: 0.95,
        tap: true,
        clears: GREEN_CLEARS,
        params: { color: "#8A5A2B", cap: COLOR.paper, model: { kind: "judging-table", colorway: "village" } },
      },
    ];
    judges.forEach((j, i) => {
      const person = personByKey(j.person);
      if (person?.id)
        out.push({
          id: `judge:${j.person}`,
          place: PUTTINGTON,
          spot: "green",
          height: 1.7,
          tap: true,
          params: { offset: JUDGE_AT[i] },
          // A walker judges in person, brought to the table where the town has them out today; a keeper stays at their
          // counter and this figure stands in for them (owner, 2026-11-24), as it does for a walker left out.
          ...(standsInPerson(j.person) ? { stands: j.person } : {}),
          figure: {
            id: person.id,
            params: { ...citizenParams(person.id), ...(person.params || {}) },
          },
        });
    });
    // The bunting: globe lamps behind the row, strung between.
    const lamps = GREEN_LAMPS;
    lamps.forEach((side, i) => {
      out.push({ id: `lamp:${i}`, place: PUTTINGTON, spot: "green", asset: "globe-lamp-346cb6", height: LAMP_HEIGHT, params: { offset: [side, LAMPS_BACK], color: COLOR.pen, cap: COLOR.paper, model: { colorway: "harbor-blue" } } });
      const next = lamps[i + 1];
      if (next !== undefined)
        out.push({
          id: `bunting:${i}`,
          place: PUTTINGTON,
          spot: "green",
          asset: BUNTING.asset,
          height: BUNTING.height,
          params: { offset: [(side + next) / 2, LAMPS_BACK], lift: BUNTING.lift, color: COLOR.gold, cap: COLOR.popDeep, model: { ...BUNTING.params, length: next - side } },
        });
    });
    const rng = createSeededRng(`rpg|show|${show.month}|row`);
    const row = CARS.filter((c) => ROW_CARS.includes(c.id));
    // Rivals entering take the inner places (1 and 2), the townsfolk's cars the next free ones.
    const entering = rivals.length + (devParam("showFill") ? 2 : 0);
    const townSlot = (i) => 1 + Math.min(entering, MAX_ENTERING) + i;
    for (let i = 0; i < 2; i += 1) {
      const car = row[Math.floor(rng() * row.length) % row.length];
      out.push(
        placedCar(`row:${i}`, car, {
          slot: townSlot(i),
          colour: ROW_COLOURS[Math.floor(rng() * ROW_COLOURS.length) % ROW_COLOURS.length],
          tap: false,
        })
      );
      out.push(placedRosette(`row:${i}`, townSlot(i), rowRosette(show.month, i)));
    }
    rivals.forEach((r, i) => {
      const car = carById(r.car);
      if (car)
        out.push(
          placedCar(`rival:${r.person}`, car, {
            slot: 1 + i,
            finished: rivalCar(r),
          }),
          placedRosette(`rival:${r.person}`, 1 + i, r.result.rosette)
        );
    });
    if (inRow)
      out.push(
        placedCar("mine", entry.car, {
          slot: 0,
          // The companion along sits at your car's window on the Green (2026-11-30).
          rider: alongSpec,
          finished: finishedCar(entry.car, {
            paint: entry.paint,
            decal: entry.decal,
            trim: entry.trim,
          }),
        })
      );
    // Your car's rosette once it has one: the month's best.
    if (inRow && best) out.push(placedRosette("mine", 0, best.best));
    // Development only: the row full (your car and two rivals), to judge a layout by eye.
    if (devParam("showFill")) {
      const pick = (id) => CARS.find((c) => c.id === id) || CARS[0];
      const filled = [["mine", 0, "hatchback", COLOR.gold, 3], ["rival:a", 1, "convertible", COLOR.popDeep, 2], ["rival:b", 2, "kei-van", COLOR.turf, 1]];
      filled.forEach(([id, slot, car, colour, r]) => {
        if (out.some((e) => e.id === id)) return;
        out.push(placedCar(id, pick(car), { slot, colour, tap: false }), placedRosette(id, slot, r));
      });
    }
    return out;
  }, [playing, show?.month, judges, rivals.map((r) => r.person).join(","), inRow, entry.car, entry.paint, entry.decal, entry.trim, best?.best, alongKey]);
  useEffect(() => setPlaced(SOURCE, placed), [placed]);
  useEffect(() => () => setPlaced(SOURCE, []), []);
  useEffect(() => {
    if (import.meta.env?.DEV && typeof window !== "undefined" && window.ministryShow) window.ministryShow.walk = () => errands?.walkTo?.("green");
  }, [errands]);
  useEffect(
    () =>
      onPlacedTap((id, from) => {
        if (from !== SOURCE) return;
        if (id.startsWith("rival:")) setView({ at: "rival", person: id.slice(6) });
        else setView({ at: id === "mine" ? "enter" : "programme" });
      }),
    []
  );

  if (!playing || !view) return null;
  return <ShowSheet view={view} setView={setView} show={show} judges={judges} rivals={rivals} entry={entry} best={best} onEnter={() => setEntered(true)} onClose={() => setView(null)} lang={lang} />;
}

// ---------------------------------------------------------------------------------------------------------------
// The sheet: the programme, your entry, the judging, the rosette, a rival's entry
// ---------------------------------------------------------------------------------------------------------------

// The show's sheet, in the order of a real show's day (owner, 2026-11-18; the canvas row "The car show, as a real
// show"): the programme (from the table or a judge), booking in (the card for the windscreen and the dash plaque, the
// month's first entry), polishing (the chamois and the turn-out), the walk-round (each judge at your car in turn, their
// sheet filled line by line, one thing asked of the owner), the sheets handed back, the judges conferring, your number
// called from the bandstand, and the rosette pinned on. Enter again starts over at the polishing; the best counts.
const STEPS = ["book", "polish", "walk", "prize"];
const LINE_MS = 800;
const JUDGE_MS = 900;
const CONFER_MS = 1800;

function ShowSheet({ view, setView, show, judges, rivals, entry, best, onEnter, onClose, lang }) {
  const wide = useWideScreen();
  const state = useMinistryState();
  const today = dayKey();
  const along = alongCompanion(state);
  const [step, setStep] = useState(null); // null (the view's own screen), "book", "polish", "walk", "sheets", "confer", "called", "pinned"
  const [shine, setShine] = useState(0);
  const [seat, setSeat] = useState(Boolean(along));
  const [result, setResult] = useState(null);
  const [walk, setWalk] = useState({ judge: 0, lines: 0, asked: false });
  const [sheet, setSheet] = useState(0);
  const [entries, setEntries] = useState(0); // presentations this time the sheet is open, for the owner's ask
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const skipRef = useRef(null);
  const readyRef = useRef(null);
  const sheetRef = useRef(null);
  const number = entryNumber(show.month, entry.device);
  const waxed = shine >= 100;
  const name = (who) => speakerName(who, lang);
  const band = (who) => regardOf(state.ledger, who, { day: today }).band;
  const names = { paint: entry.paint?.name || null, decal: entry.decal?.name || null, trim: entry.trim?.name || null, companion: along ? companionName(along, lang) : null };
  const at = step || (view.at === "enter" ? (best ? "polish" : "book") : view.at);
  const ask = useMemo(() => askOf(show.month, entries), [show.month, entries]);
  // Each step starts at its top: the sheet keeps no scroll from the last (review T-05).
  useEffect(() => {
    if (sheetRef.current) sheetRef.current.scrollTop = 0;
  }, [at]);
  // Waxed: focus moves to Ready for judging (review T-06).
  useEffect(() => {
    if (at === "polish" && waxed) readyRef.current?.focus();
  }, [at, waxed]);

  // The walk-round: each judge's lines one by one, the owner's ask when it is theirs, then the next judge.
  useEffect(() => {
    if (at !== "walk" || !result) return undefined;
    const lines = result.sheets[walk.judge].lines.length;
    const waiting = walk.lines >= lines && ask.judge === walk.judge && !walk.asked;
    if (waiting) return undefined;
    timer.current = setTimeout(
      () => {
        if (walk.lines < lines) {
          soundFX.playPaper("pencil");
          setWalk((w) => ({ ...w, lines: w.lines + 1 }));
        } else if (walk.judge < judges.length - 1) setWalk({ judge: walk.judge + 1, lines: 0, asked: walk.asked });
        else setStep("sheets");
      },
      walk.lines < lines ? LINE_MS : JUDGE_MS
    );
    return () => clearTimeout(timer.current);
  }, [at, result, walk, ask, judges.length]);
  // The judges confer for a moment, then the bandstand.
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
    if (waxed) return;
    setShine((n) => Math.min(100, n + amount));
    // One stroke's sound at a time, not one for every little way the finger goes (review T-07).
    const now = Date.now();
    if (now - brushed.current > 280) {
      brushed.current = now;
      soundFX.playPaper("brush");
    }
  };

  const present = () => {
    // A sheet left open past the weekend presents nothing (review S-13).
    if (!showOn(dayKey())) {
      onClose();
      return;
    }
    const judgedEntry = entryOf({ ...entry, car: entry.car.id, waxed, companion: Boolean(along && seat) });
    const judged = judge(judges, judgedEntry);
    const before = bestOf(getState(), show.month);
    updateState((current) => withShown(current, { show, day: today, rosette: judged.rosette }));
    // The pay: one claim per rosette up to this one; the prize once, with the claim for First Prize.
    let paid = 0;
    let prize = null;
    updateSave((current) => {
      const hadFirst = dayClaimed(current, SHOW_CLAIMS[PRIZE_FROM], show.sat);
      const written = withDayClaims(current, claimsFor(show, judged.rosette));
      paid = written.paid.reduce((n, [, , coins]) => n + coins, 0);
      let next = written.save;
      if (judged.rosette >= PRIZE_FROM && !hadFirst && dayClaimed(next, SHOW_CLAIMS[PRIZE_FROM], show.sat)) {
        // The decal is held by the First Prize claim itself (src/lib/save.js `won`); the parts through `gained`.
        next = withGained(next, PART, PRIZE_PARTS);
        prize = { piece: showPrizeFor(show.month), parts: PRIZE_PARTS };
      }
      return next;
    });
    // The judges' marks (a judge who gave 1 or more warms, once a day), the month's first presentation, and that day's
    // match with each rival entering who has not played one today.
    const ledger = getState().ledger;
    const matches = rivals.filter((r) => !playedToday(ledger, r.person, today)).map((r) => ({ person: r.person, result: rivalResult(judged.rosette, r.result.rosette) }));
    reportFacts([
      ...judged.marks.map((m) => ({ kind: "show.judged", data: { person: m.person, mark: m.mark } })),
      ...matches.map((m) => ({ kind: "rival.played", data: { person: m.person, kind: "show", result: m.result } })),
    ]);
    if (!before) reportFact("pastime.finished", { pastime: "show", outcome: ROSETTES[judged.rosette] });
    const sheets = judges.map((j, i) => ({ lines: sheetOf(j.temperament, judgedEntry, names), mark: judged.marks[i].mark }));
    // The weakest judge's taste is the tip for next time; the warmest remark is the one read out at the bandstand.
    const low = judged.marks.reduce((lo, m, i) => (m.mark < judged.marks[lo].mark ? i : lo), 0);
    // Ties go to the judge who stands warmest with the player (review T-04).
    const warmth = { warm: 2, neutral: 1, cool: 0 };
    const high = judged.marks.reduce(
      (hi, m, i) => (m.mark > judged.marks[hi].mark || (m.mark === judged.marks[hi].mark && warmth[band(m.person)] > warmth[band(judged.marks[hi].person)]) ? i : hi),
      0
    );
    // The Rosette Board is handed over once: on the presentation that first wrote a month to the record (review M5F-08).
    const boardNew = !before && plaquesOf(getState()).length === 1;
    setResult({ ...judged, sheets, low, high, open: entry.open, special: specialWon(show.month, judgedEntry), paid, prize, better: Boolean(before && judged.rosette > before.best), boardNew });
    setWalk({ judge: 0, lines: 0, asked: false });
    setSheet(0);
    onEnter();
    soundFX.playFlag();
    buzz(BUZZ.flag);
    // With reduced motion the walk-round is the sheets themselves.
    setStep(reduced() ? "sheets" : "walk");
  };
  const again = () => {
    setResult(null);
    setShine(0);
    setEntries((n) => n + 1);
    setStep("polish");
  };

  const rival = view.at === "rival" ? rivals.find((r) => r.person === view.person) : null;
  const remark = (i) => t(remarkKey(judges[i].temperament, result.marks[i].mark, band(judges[i].person)), lang);
  const special = t(`showSpecial_${specialOf(show.month)}`, lang);
  const titleKey = { programme: "showTitle", book: "showYourEntry", polish: "showTurnOut", walk: "showLooking", sheets: "showSheetsTitle", confer: "showConfer", called: "showFromBandstand" }[at];
  const title = at === "rival" && rival ? tf("showRivalEntered", lang, { name: name(rival.person) }) : at === "pinned" ? t(rosetteWord(result.rosette), lang) : t(titleKey || "showTitle", lang);

  // What the screen reader hears at each turn of the day.
  let liveLine = "";
  if (at === "walk" && result) {
    // Only what is new: the judge as they come round, then each line as it is written, then their ask (review T-09).
    const j = judges[walk.judge];
    const lines = result.sheets[walk.judge].lines;
    const asking = ask.judge === walk.judge && walk.lines >= lines.length && !walk.asked;
    const l = walk.lines > 0 ? lines[walk.lines - 1] : null;
    liveLine = asking ? t(ask.key, lang) : l ? `${t(l.look, lang)}: ${foundText(l.found, lang)}, ${t(l.ok ? "showMet" : "showNotMet", lang)}.` : tf("showWalking", lang, { name: name(j.person) });
  } else if (at === "sheets" && result && !wide) liveLine = tf("showSheetOf", lang, { n: sheet + 1, total: judges.length });
  else if (at === "polish") liveLine = waxed ? t("showWaxed", lang) : shine > 0 ? tf("showShineLive", lang, { n: Math.round(shine) }) : "";
  else if (at === "called" && result) liveLine = tf("showCalledNumber", lang, { rosette: t(rosetteWord(result.rosette), lang), n: number });
  else if (at === "pinned" && result) liveLine = [t(rosetteWord(result.rosette), lang), ...judges.map((j, i) => `${name(j.person)}: ${t(MARK_WORDS[result.marks[i].mark], lang)}.`)].join(" ");

  let body;
  if (at === "programme") body = <Programme show={show} judges={judges} entry={entry} first={!best} rivals={rivals} special={special} name={name} lang={lang} />;
  else if (at === "rival" && rival) body = <RivalEntry rival={rival} name={name} lang={lang} />;
  else if (at === "book") body = <BookIn number={number} show={show} lang={lang} />;
  else if (at === "polish") body = <Polish entry={entry} number={number} shine={shine} rub={rub} along={along} seat={seat} setSeat={setSeat} best={best} lang={lang} />;
  else if (at === "walk")
    body = (
      <WalkRound
        entry={entry}
        number={number}
        judge={judges[walk.judge]}
        index={walk.judge}
        total={judges.length}
        lines={result.sheets[walk.judge].lines.slice(0, walk.lines)}
        writing={walk.lines < result.sheets[walk.judge].lines.length}
        ask={ask.judge === walk.judge && walk.lines >= result.sheets[walk.judge].lines.length && !walk.asked ? ask : null}
        onAsk={() => {
          soundFX.playPaper(ask.sound);
          setWalk((w) => ({ ...w, asked: true }));
          // The ask's key goes; focus goes back to Skip, not to the dialog itself (review T-05).
          setTimeout(() => skipRef.current?.focus(), 0);
        }}
        name={name}
        lang={lang}
      />
    );
  else if (at === "sheets") body = <Sheets judges={judges} result={result} index={sheet} number={number} remark={remark} name={name} wide={wide} lang={lang} />;
  else if (at === "confer") body = <Confer number={number} lang={lang} />;
  else if (at === "called")
    body = (
      <Called
        result={result}
        number={number}
        quote={result.marks[result.high].mark > 0 && band(judges[result.high].person) !== "cool" ? { name: name(judges[result.high].person), remark: remark(result.high) } : null}
        lang={lang}
      />
    );
  else if (at === "pinned") body = <Pinned judges={judges} result={result} entry={entry} number={number} remark={remark} name={name} special={special} month={show.month} wide={wide} lang={lang} />;

  const order = { book: 0, polish: 1, walk: 2, sheets: 2, confer: 3, called: 3, pinned: 3 }[at];
  const keys = (
    <div className="grid gap-2.5 pt-1">
      {at === "programme" && (
        <button
          type="button"
          data-main
          onClick={() => {
            setStep(null);
            setView({ at: "enter" });
          }}
          className="btn btn-primary"
        >
          {t(best ? "showEnterAgain" : "showEnterCar", lang)}
        </button>
      )}
      {at === "book" && (
        <button type="button" data-main autoFocus onClick={() => setStep("polish")} className="btn btn-primary">
          {t("showUnderWiper", lang)}
        </button>
      )}
      {at === "polish" && (
        <button type="button" data-main ref={readyRef} onClick={present} className="btn btn-primary">
          {t("showReady", lang)}
        </button>
      )}
      {at === "walk" && (
        <button type="button" ref={skipRef} autoFocus onClick={() => setStep("sheets")} className="btn btn-secondary">
          {t("showSkipWalk", lang)}
        </button>
      )}
      {at === "sheets" && (
        <button type="button" data-main autoFocus onClick={() => (wide || sheet >= judges.length - 1 ? setStep("confer") : setSheet((n) => n + 1))} className="btn btn-primary">
          {t(wide || sheet >= judges.length - 1 ? "showToPrize" : "showNextSheet", lang)}
        </button>
      )}
      {at === "confer" && (
        <button type="button" autoFocus onClick={() => setStep("called")} className="btn btn-secondary">
          {t("showToBandstand", lang)}
        </button>
      )}
      {at === "called" && (
        <button type="button" data-main autoFocus onClick={() => setStep("pinned")} className="btn btn-primary">
          {t("showCollect", lang)}
        </button>
      )}
      {at === "pinned" && (
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={again} className="btn btn-secondary">
            {t("showEnterAgain", lang)}
          </button>
          <button type="button" data-main onClick={onClose} autoFocus className="btn btn-primary">
            {t("showDone", lang)}
          </button>
        </div>
      )}
      {(at === "programme" || at === "rival") && (
        <button type="button" onClick={onClose} className="btn btn-secondary">
          {t("close", lang)}
        </button>
      )}
      {at === "polish" && (
        <button
          type="button"
          onClick={() => {
            setStep(null);
            setView({ at: "programme" });
          }}
          className="btn btn-secondary"
        >
          {t("showBackProgramme", lang)}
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
  const twoUp = wide && ["polish", "walk", "sheets", "pinned"].includes(at);
  if (wide)
    return (
      <DeskStage open onClose={onClose} title={title} lang={lang} testid="ministry-show" width={twoUp ? 980 : 560}>
        <section className="flex flex-col gap-4 rounded-sheet bg-paper p-6">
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
          data-testid="ministry-show"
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

// What a judge found, in words (src/rpg/pastimes/show.js `sheetOf`).
function foundText(found, lang) {
  if (found.families) return found.families.map((key) => t(key, lang)).join(", ");
  return tf(found.key, lang, { name: found.name || "", tone: found.tone ? t(found.tone, lang) : "" });
}

// The day's order along the top: booking in, polishing, the walk-round, prize-giving.
function DaySteps({ now, lang }) {
  return (
    <ol aria-label={t("showSteps", lang)} className="m-0 flex list-none p-0">
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === now ? "step" : undefined} className="flex flex-1 flex-col items-center gap-1">
          <span className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink text-fine font-extrabold", i === now ? "bg-gold" : i < now ? "bg-tint-mint" : "bg-white")}>
            {i < now ? <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" /> : i + 1}
          </span>
          <span className={cn("text-fine font-extrabold", i === now ? "text-ink" : "text-dim")}>{t(`showStep_${s}`, lang)}</span>
        </li>
      ))}
    </ol>
  );
}

// The programme: the weekend, the class, the three judges and what each looks for, the month's special award, and the
// Clerk's note the first time.
function Programme({ show, judges, entry, first, rivals, special, name, lang }) {
  const day = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <>
      <span className="text-note font-extrabold uppercase tracking-wide text-dim">{tf("showWhen", lang, { date: day(show.sat), date2: day(show.sun) })}</span>
      <p className="m-0 font-news text-read font-bold">
        {t("showWhere", lang)} · {t("showClass", lang)}
      </p>
      <b className="font-display text-title font-bold">{t("showJudges", lang)}</b>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {judges.map((j) => (
          <li key={j.person} className="flex flex-col rounded-2xl bg-white px-3.5 py-2.5">
            <b className="text-read">{name(j.person)}</b>
            <span className="text-note font-bold leading-snug text-dim">{t(tasteKey(j.temperament, entry.open), lang)}</span>
          </li>
        ))}
      </ul>
      {entry.open.paint && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-white px-3.5 py-2.5">
          <Ribbon size={30} />
          <span className="flex flex-col">
            <b className="text-read">{tf("showSpecialProgramme", lang, { award: special })}</b>
            <span className="text-note font-bold text-dim">{t("showSpecialTaste", lang)}</span>
          </span>
        </div>
      )}
      {!entry.open.paint && <p className="m-0 text-note font-bold text-dim">{t("showBeforePaint", lang)}</p>}
      {rivals.length > 0 && <p className="m-0 text-note font-bold text-dim">{tf("showRivalsIn", lang, { names: rivals.map((r) => name(r.person)).join(", ") })}</p>}
      {first && <p className="m-0 font-hand text-[21px] font-bold leading-tight text-pen">{t("showFirstTip", lang)}</p>}
    </>
  );
}

// The month's special award: a ribbon, pink with a sun tail.
function Ribbon({ size = 30, label }) {
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 30 39" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"} className="flex-none">
      <path d="M9 18 L4 37 L10 33 L13 38 L15 20Z" fill="#FFC533" stroke="#1F1B4D" strokeWidth="1.4" />
      <path d="M21 18 L26 37 L20 33 L17 38 L15 20Z" fill="#FFC533" stroke="#1F1B4D" strokeWidth="1.4" />
      <circle cx="15" cy="13" r="11" fill="#CC2A5C" stroke="#1F1B4D" strokeWidth="1.6" />
      <circle cx="15" cy="13" r="6" fill="#FFFFFF" stroke="#1F1B4D" strokeWidth="1.2" />
    </svg>
  );
}

// The dash plaque: brass, every exhibitor's, rosette or not.
export function DashPlaque({ month, width = 150, lang }) {
  const gradient = `brass-${useId().replace(/:/g, "")}`;
  const words = new Date(`${month}-15T12:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <svg width={width} height={width * 0.42} viewBox="0 0 230 96" role="img" aria-label={tf("showPlaqueSaid", lang, { month: words })} className="flex-none">
      <defs>
        <linearGradient id={gradient} x1="0" x2="1">
          <stop offset="0" stopColor="#C9952B" />
          <stop offset="0.5" stopColor="#F3D27A" />
          <stop offset="1" stopColor="#B07E1E" />
        </linearGradient>
      </defs>
      <ellipse cx="115" cy="48" rx="112" ry="45" fill={`url(#${gradient})`} stroke="#1F1B4D" strokeWidth="2.5" />
      <ellipse cx="115" cy="48" rx="100" ry="36" fill="none" stroke="#7A5512" strokeWidth="1.2" />
      <circle cx="22" cy="48" r="3" fill="#7A5512" />
      <circle cx="208" cy="48" r="3" fill="#7A5512" />
      <text x="115" y="36" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="13" fontWeight="800" letterSpacing="1.5" fill="#3A2808">
        PUTTINGTON
      </text>
      <text x="115" y="55" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="15" fontWeight="800" letterSpacing="1" fill="#3A2808">
        MOTOR SHOW
      </text>
      <text x="115" y="72" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="10" fontWeight="700" letterSpacing="2" fill="#3A2808">
        {words.toUpperCase()}
      </text>
    </svg>
  );
}

// Booking in: the marshal's card for the windscreen, and the dash plaque.
function BookIn({ number, show, lang }) {
  return (
    <>
      <span className="text-note font-extrabold uppercase tracking-wide text-dim">{t("showMarshal", lang)}</span>
      <div className="flex items-start gap-3">
        <EntryCard number={number} lang={lang} />
        <span className="pt-2 font-hand text-[20px] font-bold leading-tight text-pen">{t("showMarshalSays", lang)}</span>
      </div>
      <div className="flex items-center gap-3 rounded-2xl bg-white p-3">
        <DashPlaque month={show.month} width={140} lang={lang} />
        <span className="text-note font-bold leading-snug">{t("showPlaqueLine", lang)}</span>
      </div>
    </>
  );
}

// On a computer the car stands beside its panel, so a step fits the window rather than running off its top and bottom
// (owner, 2026-11-18); on a phone, one above the other.
function Beside({ car, children }) {
  const wide = useWideScreen();
  if (!wide)
    return (
      <>
        {car}
        {children}
      </>
    );
  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-5">
      <div className="min-w-0">{car}</div>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </div>
  );
}

// Polishing: rub the car with the chamois to wax it, and see what the judges will see.
function Polish({ entry, number, shine, rub, along, seat, setSeat, best, lang }) {
  const last = useRef(null);
  const word = (piece, none) => (piece ? piece.name : t(none, lang));
  // Rubbing along the car: every little way the finger goes buffs a little more.
  const onMove = (event) => {
    // A finger on the glass, or a mouse or pen pressed down: hovering is not rubbing (review T-07).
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
  return (
    <Beside
      car={
        // Rubbing is along the car; a drag up or down still scrolls the sheet (review T-07).
        <div onPointerMove={onMove} onPointerLeave={() => (last.current = null)} onPointerUp={() => (last.current = null)} className="touch-pan-y select-none">
          <CarStage entry={entry} number={number} rosette={best ? best.best : null} lang={lang} />
        </div>
      }
    >
      <div className="flex flex-col gap-2.5 rounded-2xl bg-white p-3.5">
        <div className="flex items-baseline justify-between">
          <b className="text-read">{t("showShineLabel", lang)}</b>
          <span className={cn("text-note font-extrabold", shine >= 100 ? "text-turf-dark" : "text-dim")}>{shine >= 100 ? t("showWaxed", lang) : tf("showShine", lang, { n: Math.round(shine) })}</span>
        </div>
        <div
          role="progressbar"
          aria-label={t("showShineLabel", lang)}
          aria-valuenow={Math.round(shine)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-3 overflow-hidden rounded-full bg-[#E4DCC6]"
        >
          <div className="h-full bg-gradient-to-r from-gold to-[#FFF4C2] transition-[width]" style={{ width: `${shine}%` }} />
        </div>
        <button type="button" autoFocus={shine < 100} aria-disabled={shine >= 100} onClick={() => rub(34)} className={cn("btn btn-secondary", shine >= 100 && "opacity-60")}>
          {t(shine >= 100 ? "showWaxed" : "showRub", lang)}
        </button>
        <span className="text-fine font-bold text-dim">{t("showRubHint", lang)}</span>
        <span className="text-note font-extrabold uppercase tracking-wide text-dim">{t("showJudgesSee", lang)}</span>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-read font-bold">
          <dt>{t("showPaint", lang)}</dt>
          <dd className="m-0 text-right">{entry.open.paint ? word(entry.paint, "showFactory") : t("showNotYet", lang)}</dd>
          <dt>{t("showDecal", lang)}</dt>
          <dd className="m-0 text-right">{entry.open.finish ? word(entry.decal, "showNone") : t("showNotYet", lang)}</dd>
          <dt>{t("showTrim", lang)}</dt>
          <dd className="m-0 text-right">{entry.open.finish ? word(entry.trim, "showNone") : t("showNotYet", lang)}</dd>
        </dl>
        {along ? (
          <button type="button" aria-pressed={seat} onClick={() => setSeat((on) => !on)} className={seat ? "btn btn-secondary bg-tint-mint" : "btn btn-secondary"}>
            {tf(seat ? "showCompanion" : "showSeatEmpty", lang, { name: companionName(along, lang) })}
          </button>
        ) : (
          <span className="text-note font-bold text-dim">{t("showNoCompanion", lang)}</span>
        )}
        {entry.car.id === "convertible" && <span className="text-note font-bold text-dim">{t("showConvertible", lang)}</span>}
        <span className="text-note font-bold text-dim">{t("showPolishNote", lang)}</span>
      </div>
    </Beside>
  );
}

// A line on a judge's sheet: what they looked for, what they found, a tick or a cross.
function SheetLine({ line, lang }) {
  return (
    <li className="grid grid-cols-[1fr_auto_18px] items-baseline gap-2 border-b border-dashed border-[#C9CDD6] py-1.5">
      <span className="text-note font-extrabold">{t(line.look, lang)}</span>
      <span className="font-hand text-[18px] font-bold leading-tight text-pen">{foundText(line.found, lang)}</span>
      <span className="self-center">
        {line.ok ? <Check className="h-4 w-4 text-pen" strokeWidth={3.5} aria-hidden="true" /> : <X className="h-4 w-4 text-pop-deep" strokeWidth={3.5} aria-hidden="true" />}
        <span className="sr-only">{t(line.ok ? "showMet" : "showNotMet", lang)}</span>
      </span>
    </li>
  );
}

// The walk-round: one judge at your car, their sheet filling line by line, and their one ask of the owner.
function WalkRound({ entry, number, judge, index, total, lines, writing, ask, onAsk, name, lang }) {
  return (
    <Beside car={<CarStage entry={entry} number={number} lang={lang} />}>
      <div className="flex flex-col gap-2 rounded-2xl bg-white p-3.5">
        <span className="flex flex-col">
          <b className="text-read">{tf("showWalking", lang, { name: name(judge.person) })}</b>
          <span className="text-note font-bold text-dim">{tf("showJudgeOf", lang, { n: index + 1, total })}</span>
        </span>
        <ul className="m-0 list-none p-0">
          {lines.map((line) => (
            <SheetLine key={line.look} line={line} lang={lang} />
          ))}
          {writing && <li className="py-1.5 text-note font-bold text-dim">{t("showWriting", lang)}</li>}
        </ul>
        {ask && (
          <>
            <Said who={judge.person} text={t(ask.key, lang)} className="m-0 rounded-[14px_14px_14px_4px] bg-paper px-3 py-2 font-hand text-[21px] font-bold leading-tight text-ink" />
            <button type="button" autoFocus onClick={onAsk} className="btn btn-primary">
              {t(ask.key.replace("showAsk_", "showAskDo_"), lang)}
            </button>
          </>
        )}
        <span className="text-fine font-bold text-dim">{t("showOwnerNote", lang)}</span>
      </div>
    </Beside>
  );
}

// One judge's sheet as handed back: the lines, the mark circled, the remark and their name.
function SheetCard({ judgeOf, sheet, number, remark, name, rotate = 0, lang }) {
  return (
    <article className="flex flex-col gap-2 rounded-md bg-white p-3 shadow-[0_6px_16px_rgba(31,27,77,0.25)]" style={{ transform: `rotate(${rotate}deg)` }}>
      <div className="flex items-start justify-between gap-2 border-b-2 border-ink pb-1.5">
        <span className="flex flex-col">
          <span className="font-news text-[10px] font-extrabold uppercase tracking-[1.4px]">{t("showJudgesSheet", lang)}</span>
          <b className="text-read leading-tight">{name(judgeOf.person)}</b>
        </span>
        <span className="text-[20px] font-bold" style={{ fontFamily: "'Courier Prime', 'Courier New', monospace" }}>
          {tf("showNumber", lang, { n: number })}
        </span>
      </div>
      <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{t("showLookedFor", lang)}</span>
      <ul className="m-0 list-none p-0">
        {sheet.lines.map((line) => (
          <SheetLine key={line.look} line={line} lang={lang} />
        ))}
      </ul>
      <div className="flex gap-1">
        {MARK_WORDS.map((key, i) => (
          <span
            key={key}
            className={cn(
              "flex-1 rounded-full py-1 text-center text-fine font-extrabold",
              i === sheet.mark ? "-rotate-2 border-[2.5px] border-pen text-pen" : "border-2 border-transparent text-[#8C8AA8]"
            )}
          >
            {t(key, lang)}
            {i === sheet.mark && <span className="sr-only">{t("showTicked", lang)}</span>}
          </span>
        ))}
      </div>
      <div className="flex items-end justify-between gap-2">
        <p className="m-0 font-hand text-[21px] font-bold leading-tight text-pen">{remark}</p>
        <span className="flex flex-none flex-col items-end">
          <span className="font-hand text-[18px] leading-none">{name(judgeOf.person)}</span>
          <span className="text-[10px] font-extrabold text-dim">{t("showSigned", lang).toUpperCase()}</span>
        </span>
      </div>
    </article>
  );
}

// The sheets handed back: one at a time on a phone, all three on a computer, and what would turn the weakest mark.
function Sheets({ judges, result, index, number, remark, name, wide, lang }) {
  const shown = wide ? judges.map((_, i) => i) : [index];
  // The tip: on a phone, this sheet's judge's taste if they gave less than Excellent; on a computer, the lowest mark's.
  const tipFor = wide ? result.low : index;
  const low = judges[tipFor];
  return (
    <>
      {!wide && <span className="text-note font-extrabold uppercase tracking-wide text-dim">{tf("showSheetOf", lang, { n: index + 1, total: judges.length })}</span>}
      <div className={wide ? "grid grid-cols-3 gap-3" : "flex flex-col"}>
        {shown.map((i) => (
          <SheetCard key={judges[i].person} judgeOf={judges[i]} sheet={result.sheets[i]} number={number} remark={remark(i)} name={name} rotate={[-1.5, 1, 2][i % 3]} lang={lang} />
        ))}
      </div>
      {result.marks[tipFor].mark < 2 && (
        <div className="flex flex-col gap-1 rounded-2xl bg-white p-3.5">
          <span className="text-note font-extrabold uppercase tracking-wide text-dim">{t("showBeforeNext", lang)}</span>
          <span className="text-read font-bold leading-snug">{tf(tipKey(low.temperament, result.open || {}), lang, { name: name(low.person) })}</span>
        </div>
      )}
    </>
  );
}

// The judges confer at the table.
function Confer({ number, lang }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-3.5">
      <span className="font-hand text-[20px] font-bold leading-tight text-pen">{tf("showOverheard", lang, { n: number })}</span>
      <span className="text-read font-bold leading-snug">{t("showConferLine", lang)}</span>
    </div>
  );
}

// Whoever calls the prizes from the bandstand: one voice for every show, not one of the judges.
export const BANDSTAND = "show:bandstand";

// From the bandstand: the class, the judges' words, and your number, called out (the words show at once).
function Called({ result, number, quote, lang }) {
  const said = quote ? tf("showCalled", lang, { name: quote.name, remark: quote.remark.replace(/[.!?…]+$/u, "") }) : t("showCalledPlain", lang);
  const numberLine = tf("showCalledNumber", lang, { rosette: t(rosetteWord(result.rosette), lang), n: number });
  useSpokenLine(`${said} ${numberLine}`, BANDSTAND, { reveal: false });
  return (
    <div className="flex flex-col gap-1.5 rounded-[20px] bg-ink px-4 py-4 text-paper shadow-[0_6px_0_#0E0B2E]">
      <span className="font-news text-fine font-extrabold uppercase tracking-[1.5px] text-gold">{t("showFromBandstand", lang)}</span>
      <span className="text-read font-bold leading-snug">{said}</span>
      <span className="font-display text-[28px] font-bold leading-tight text-gold">{numberLine}</span>
      <span className="text-note font-bold text-paper/80">{t("showApplause", lang)}</span>
    </div>
  );
}

// The rosette pinned on: the car and its card, the three marks, the pay and the prize, the plaque, and the tip.
function Pinned({ judges, result, entry, number, remark, name, special, month, wide, lang }) {
  const prizeName = result.prize?.piece?.name;
  // The Rosette Board (m5 5.11): handed over with the first show judged, then each month's rosette goes on it. Its
  // tray line only when there is a garden to keep it in.
  const garden = hasHome(useMinistryState());
  // The show's month (its Sunday can fall on the next month's 1st).
  const monthName = new Date(`${month}-15T12:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", timeZone: "UTC" });
  const low = judges[result.low];
  const summary = (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-3.5">
      {wide && <b className="font-display text-title font-bold">{t(rosetteWord(result.rosette), lang)}</b>}
      {result.paid > 0 && <b className="text-read">{tf("showPays", lang, { coins: result.paid })}</b>}
      <span className="text-read font-bold">{tf("showPinnedBy", lang, { name: name(judges[result.high].person) })}</span>
      <ul className="m-0 grid list-none grid-cols-3 gap-1.5 p-0">
        {judges.map((j, i) => (
          <li key={j.person} className="flex flex-col items-center gap-0.5 rounded-xl bg-paper px-1 py-1.5 text-center">
            <span className="text-fine font-extrabold leading-tight">{name(j.person)}</span>
            <span className="text-fine font-bold text-pen">{t(MARK_WORDS[result.marks[i].mark], lang)}</span>
          </li>
        ))}
      </ul>
      {result.paid === 0 && <span className="text-note font-bold text-dim">{t("showSameOrLess", lang)}</span>}
      {result.better && <span className="text-note font-bold text-dim">{t("showBetter", lang)}</span>}
      {result.special && (
        <span className="flex items-center gap-2 text-read font-bold">
          <Ribbon size={26} label={special} />
          {tf("showSpecialWon", lang, { award: special })}
        </span>
      )}
      {result.prize && (
        <span className="text-read font-bold">{prizeName ? tf("showPrize", lang, { name: prizeName, n: result.prize.parts }) : tf("showPrizeParts", lang, { n: result.prize.parts })}</span>
      )}
      {result.boardNew ? (
        <KeepsakeGift piece="rosetteboard" line={tf(garden ? "keepShowNew" : "keepShowNewNoGarden", lang, { month: monthName })} lang={lang} />
      ) : (
        <span className="flex items-center gap-2 text-read font-bold" data-testid="keepsake-board-on">
          <KeepsakeSpot piece="rosetteboard" size={56} />
          {tf("keepShowOn", lang, { month: monthName })}
        </span>
      )}
      {result.rosette < 3 && <span className="text-note font-bold text-dim">{tf("showBestNeeds", lang, { tip: tf(tipKey(low.temperament, entry.open), lang, { name: name(low.person) }) })}</span>}
      <span className="text-fine font-bold text-dim">{tf("showPayScale", lang, { a: SHOW_PAY[0], b: SHOW_PAY[1], c: SHOW_PAY[2], d: SHOW_PAY[3] })}</span>
    </div>
  );
  // On a computer the sheets were on the step before; here the car and what it won, side by side.
  return <Beside car={<CarStage entry={entry} number={number} rosette={result.rosette} lang={lang} />}>{summary}</Beside>;
}

// The entry card under the wiper: the exhibitor's number and the class.
function EntryCard({ number, rosette = null, lang }) {
  return (
    <div className="relative inline-flex -rotate-3 flex-col items-start gap-0.5 self-start rounded-md border-2 border-ink bg-white px-3 py-2 shadow-[0_3px_0_rgba(31,27,77,0.25)]">
      <span className="text-[30px] font-bold leading-none" style={{ fontFamily: "'Courier Prime', 'Courier New', monospace" }}>
        {tf("showNumber", lang, { n: number })}
      </span>
      <span className="text-fine font-extrabold uppercase tracking-wide text-dim">{t("showClass", lang)}</span>
      {rosette != null && (
        <span className="absolute -right-11 -top-10 motion-safe:animate-[pin-on_0.5s_ease-out_1]">
          <ShowRosette lang={lang} place={ROSETTE_PLACE[ROSETTES[rosette]]} label={tf("showRosetteSaid", lang, { rosette: t(rosetteWord(rosette), lang) })} width={48} rotate={8} />
        </span>
      )}
    </div>
  );
}

// Your car as it will be judged, turning, with the entry card under the wiper (and the rosette, once pinned).
function CarStage({ entry, number, rosette = null, lang }) {
  const wide = useWideScreen();
  const car = useMemo(
    () =>
      finishedCar(entry.car, {
        paint: entry.paint,
        decal: entry.decal,
        trim: entry.trim,
      }),
    [entry.car, entry.paint, entry.decal, entry.trim]
  );
  return (
    <div className="relative flex flex-col items-center">
      <LiveCar car={car} width={wide ? 420 : 340} height={wide ? 170 : 150} />
      <div className="-mt-6 self-start pl-2">
        <EntryCard number={number} rosette={rosette} lang={lang} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The Garage's Show tab (slot "garage.tab"): the dash plaques on the wall, and the next show
// ---------------------------------------------------------------------------------------------------------------

// "This month's special award: {award}." on two lines: the words before the award, then the award (strings.js keeps
// the one sentence).
function SpecialAwardWords({ award, lang }) {
  const [before, after = ""] = t("showSpecialProgramme", lang).split("{award}");
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-note font-bold">{before.trim()}</span>
      <b className="font-display text-label font-bold leading-tight lg:text-name">
        {award}
        {after}
      </b>
    </span>
  );
}

// The months a plaque board shows: the plaques won, then the coming shows' months engraved, to fill the row of three
// (and always the next show's month, while it is not won).
export function boardMonths(won, nextMonth, per = 3) {
  const out = won.map((month) => ({ month, won: true }));
  const have = new Set(won);
  let month = nextMonth;
  while (month && (out.length % per !== 0 || !out.some((m) => !m.won)) && out.length < won.length + per) {
    if (!have.has(month)) out.push({ month, won: false });
    const [y, m] = month.split("-").map(Number);
    month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return out;
}

// The Garage's Show tab (UI pass round 4; the mockup "The motor show tab"): the show's bill pinned to the Garage wall,
// its dates on a band and this month's special award by its ribbon; and the plaques won on a varnished board, each a
// brass plate, with the months still to come engraved. Side by side on a computer.
// The month's judges on the Garage's bill: each name and their taste, for what the Garage sells today.
function BillJudges({ month, today, lang }) {
  const open = openToday(today);
  return (
    <div className="flex flex-col gap-1.5 border-t-2 border-dashed border-ink/25 pt-3 text-left" data-testid="show-bill-judges">
      <b className="text-center font-display text-read font-bold uppercase tracking-wide">{t("showJudges", lang)}</b>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {judgesOf(month).map((j) => (
          <li key={j.person} className="flex flex-col">
            <b className="font-news text-read">{speakerName(j.person, lang)}</b>
            <span className="text-note font-bold leading-snug text-dim">{t(tasteKey(j.temperament, open), lang)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ShowTab({ lang }) {
  const state = useMinistryState();
  if (!isPlaying(state)) return null;
  const today = dayKey();
  const next = nextShow(today);
  const plaques = plaquesOf(state);
  const locale = dateLocale();
  const dayOf = (key, opts) => new Date(`${key}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const month = (key, opts = { month: "long", year: "numeric" }) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const best = new Map(plaques.map((p) => [p.month, p.best]));
  const months = boardMonths(
    plaques.map((p) => p.month),
    next?.month || null
  );
  return (
    <section className="mx-4 mt-4 grid max-w-[1040px] gap-5 pb-6 lg:mx-auto lg:grid-cols-[1fr_1.1fr] lg:items-start" data-testid="show-tab">
      {next && (
        <article
          className="relative flex -rotate-[0.6deg] flex-col gap-2 rounded-paper bg-[#FBF3DE] px-4 pb-4 pt-5 text-center text-ink shadow-[0_10px_20px_rgba(0,0,0,0.35)]"
          aria-label={t("showTitle", lang)}
          data-testid="show-bill"
        >
          {/* The two drawing pins holding the bill to the wall. */}
          <span aria-hidden="true" className="absolute left-3 top-[-6px] h-3.5 w-3.5 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.4)]" style={{ background: "radial-gradient(circle at 35% 35%, #f3f3f3, #9aa0a6)" }} />
          <span aria-hidden="true" className="absolute right-3 top-[-6px] h-3.5 w-3.5 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.4)]" style={{ background: "radial-gradient(circle at 35% 35%, #f3f3f3, #9aa0a6)" }} />
          <span className="font-mono text-fine font-semibold uppercase tracking-[0.14em] text-[#B3214F]">{t("showBillLeave", lang)}</span>
          <h3 className="m-0 font-display text-title font-bold uppercase leading-[0.95] roomy:text-[34px]">{t("showTitle", lang)}</h3>
          <p className="-mx-4 m-0 bg-pop-deep px-3 py-2 text-read font-bold text-white">
            {tf("showBillDates", lang, { sat: dayOf(next.sat, { weekday: "long", day: "numeric" }), sun: dayOf(next.sun, { weekday: "long", day: "numeric", month: "long" }) })}
          </p>
          {showOn(today) && <p className="m-0 text-note font-extrabold text-turf-dark">{t("showBillOn", lang)}</p>}
          <p className="m-0 font-news text-speech italic">{t("showBillWhere", lang)}</p>
          {/* From the Monday before, the programme names the judges and what each likes (m5 7.6). */}
          {noticeOn(today)?.month === next.month && <BillJudges month={next.month} today={today} lang={lang} />}
          {/* The month's special award as a badge: a large rosette (decoration; the award is in the words), the line on
              one row and the award's name on the next, centred under the rule. */}
          <div className="flex justify-center border-t-2 border-dashed border-ink/25 pt-3">
            <p className="m-0 flex items-center gap-3 text-left">
              <ShowRosette lang={lang} place="best" plain width={48} className="lg:!w-14" />
              <SpecialAwardWords award={t(`showSpecial_${specialOf(next.month)}`, lang)} lang={lang} />
            </p>
          </div>
        </article>
      )}
      <div className="flex flex-col gap-3 rounded-tile p-3.5 text-[#FFF3DC] shadow-[inset_0_0_0_4px_#3E2614,0_6px_0_#2B1A0E]" style={{ background: "linear-gradient(180deg, #6E4527, #5A3820)" }} data-testid="show-plaques">
        <b className="font-display text-head font-bold">{t("showPlaquesTitle", lang)}</b>
        <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0">
          {months.map(({ month: m, won }) =>
            won ? (
              <li key={m} className="flex min-w-0 flex-col items-center gap-1 text-center [&_svg]:h-auto [&_svg]:w-full">
                <DashPlaque month={m} width={150} lang={lang} />
                <span className="text-fine font-bold">{tf("showPlaqueBest", lang, { month: month(m, { month: "short" }), rosette: t(rosetteWord(best.get(m)), lang) })}</span>
              </li>
            ) : (
              // A plaque still to win: its outline engraved, the plate's own shape.
              <li key={m} className="flex aspect-[230/96] min-w-0 items-center justify-center self-start rounded-[50%] border-2 border-dashed border-[#FFF3DC]/45 text-center">
                <span className="font-mono text-fine font-semibold uppercase tracking-[0.08em] text-[#FFF3DC]/80">
                  <span aria-hidden="true">{month(m, { month: "short" })}</span>
                  <span className="sr-only">{tf("showPlaqueToCome", lang, { month: month(m) })}</span>
                </span>
              </li>
            )
          )}
        </ul>
        <p className="m-0 text-note font-bold opacity-90">{t(plaques.length ? "showPlaquesEvery" : "showPlaquesNone", lang)}</p>
      </div>
    </section>
  );
}

// A rival's car as entered: their paint (or factory colours), decal and trim.
function rivalCar(rival) {
  const base = carById(rival.car);
  if (!base) return null;
  return finishedCar(base, { paint: rival.colour ? { id: `rival-${rival.colour.slice(1)}`, color: rival.colour } : null, decal: rival.decal, trim: rival.trim });
}

// A rival's entry: their car's own rosette, judged by the same three. Never set beside yours.
function RivalEntry({ rival, name, lang }) {
  const r = rival.result.rosette;
  const car = useMemo(() => rivalCar(rival), [rival]);
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-3.5">
      {car && (
        <div className="flex justify-center">
          <LiveCar car={car} width={300} height={120} />
        </div>
      )}
      <div className="flex items-center gap-3">
        <ShowRosette lang={lang} place={ROSETTE_PLACE[ROSETTES[r]]} label={tf("showRosetteSaid", lang, { rosette: t(rosetteWord(r), lang) })} width={42} rotate={-6} />
        <span className="flex flex-col">
          <b className="text-read">{name(rival.person)}</b>
          <span className="text-note font-bold text-dim">{t(rosetteWord(r), lang)}</span>
        </span>
      </div>
      <p className="m-0 font-hand text-[22px] font-bold leading-tight text-pen">{t("showRivalSays", lang)}</p>
      <span className="text-note font-bold text-dim">{t("showRivalNote", lang)}</span>
    </div>
  );
}

// A hook for checking the show by hand in development (never in a build).
if (import.meta.env?.DEV && devConsole()) {
  window.ministryShow = {
    getState,
    updateState,
    reportFact,
    tap: (id) => import("@/lib/placed").then((m) => m.tapPlaced(SOURCE, id)),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Show week in town (m5 7.2 and 7.5; gap review 2026-11-23, item 5): from the Monday before the show to its Sunday,
// the Gazette carries a notice and each judge says in town what they like; the Garage has its pink dot and the
// programme (ShowTab). Words only: nothing here is stored.
// ---------------------------------------------------------------------------------------------------------------

// Who judges at the table in person: walkers only. Keepers keep their counters (their door, scenes at their business).
export const standsInPerson = (person) => typeof person === "string" && person.startsWith("walker:");

// What the Garage sells today, as the judges read it (the hatchback's paint counter stands for the town's).
const openToday = (day) => ({ paint: garageFinishOpen(day, CARS[0]), finish: garagePartsOpen(day) });

// The key of what a judge says in town in show week: their taste in their own words, for what is on sale.
export function judgeSaysKey(temperament, open = {}) {
  const t = ["proper", "mischief", "sunny", "shy", "prickly"].includes(temperament) ? temperament : "proper";
  if (!open.paint) return "showJudgeSays_early";
  return `showJudgeSays_${t}_${open.finish ? "all" : "paint"}`;
}

// The judges' lines, as offers to say when tapped in town (src/dialogue/offers.js), in show week only: once a day each,
// the first time the player talks with them that day, so a judge's own lines and other layers' (a favour's note, a
// chain) are heard the rest of the time; never from a judge who is cool with the player (as the arrivals' news).
export function judgeOffers(state, day = dayKey()) {
  const show = noticeOn(day);
  if (!show || !isPlaying(state)) return [];
  const open = openToday(day);
  const cool = new Set(coolOnes(state.ledger, { day }).map((entry) => entry.person));
  const today = dayNumber(day);
  const talkedToday = (person) => recentDays(state.ledger, "town.talked", person).some((entry) => entry.day === today && entry.count > 0);
  return judgesOf(show.month)
    .filter((j) => !cool.has(j.person) && !talkedToday(j.person))
    .map((j) => ({ id: `show-judge:${show.month}:${j.person}`, to: j.person, key: judgeSaysKey(j.temperament, open) }));
}

// The Gazette's notice in show week (src/lib/gazette-notices.js): the judges named in the week, the Green on the
// weekend.
export function showNotices(state, { day = dayKey(), lang } = {}) {
  const show = noticeOn(day);
  if (!show || !isPlaying(state)) return [];
  const names = judgesOf(show.month).map((j) => speakerName(j.person, lang));
  const dayOf = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", timeZone: "UTC" });
  const weekend = day === show.sat || day === show.sun;
  const key = weekend ? "showGazetteOn" : createSeededRng(`rpg|show|${day}|gazette`)() < 0.5 ? "showGazetteWeek" : "showGazetteJudges";
  return [{ id: `show:${show.month}:${key}`, kind: "line", text: tf(key, lang, { sat: dayOf(show.sat), sun: dayOf(show.sun), a: names[0] || "", b: names[1] || "", c: names[2] || "" }) }];
}

