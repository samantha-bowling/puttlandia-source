// Rivals on screen (docs/design/m6-companions-conversations-desk.md 3, milestone 6 step 6.8): the challenge (a topic in
// their next chat, or with conversations off a slip pinned on the Clubhouse board and a line in their bubble), the
// match strip on the tee, the match card in the result sheet, the race beside the delivery slip, and the ladder.
//
// The rules are src/rpg/rivals.js. Nothing here changes a ball, a hole or the generator: the rival's side is worked
// out from the day and the person. No coins: a rival is a relationship (its merit is Grade's own feed).
import { useEffect, useMemo, useRef, useState } from "react";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { readFlags } from "@/lib/flags";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { soundFX } from "@/lib/sound";
import { speakerName } from "@/dialogue/engine";
import { everyone, personByKey } from "@/people/registry";
import { progressOf } from "@/rpg/progress";
import { MAX_RIVALS, challengeOf, duelsFrom, racesFrom, mayAskBack, needleOf, playedToday, rivalOf, rivalsOf, seeksOut, stepReached } from "@/rpg/rivals";
import { isPlaying } from "@/rpg/runtime";
import { getState, useMinistryState } from "@/rpg/store";
import { carriedOf } from "@/rpg/permits/index";
import { useSave } from "@/lib/player-store";
import { cn } from "@/lib/utils";
import { COLOR, VAR } from "@/design/tokens";

const nameOf = (personKey, lang) => {
  const person = personByKey(personKey);
  return person ? speakerName(person, (key) => t(key, lang)) : "";
};
const needlesOf = (personKey) => personByKey(personKey)?.needles || null;

// "You're on" or "Not today", from a chat or the board.
export function answerChallenge(personKey, yes, now = Date.now()) {
  if (yes) {
    reportFact("rival.agreed", { person: personKey }, now);
    soundFX.playPaper("pin");
    buzz(BUZZ.pin);
    return;
  }
  // Kept as a fact, which lasts: a memory of the person would be pushed out by chatting (review A2), and a story mark
  // a day would in time fill the story list (docs/design/m6-companions-conversations-desk.md section 12).
  reportFact("rival.declined", { person: personKey }, now);
}

// Who seeks the player out today, from everyone in town with needles written.
export function seekingToday(state, day = dayKey()) {
  if (!isPlaying(state)) return [];
  const grade = progressOf(state).grade || 1;
  return everyone()
    .filter((person) => person.needles?.length)
    .filter((person) => seeksOut(state.ledger, person.key, { needles: person.needles, grade, day }))
    .map((person) => person.key);
}

// --- With conversations on: a topic in their next chat ---

export function rivalTopics(state, personKey, { day, lang = "en" }) {
  const needles = needlesOf(personKey);
  if (!isPlaying(state)) return [];
  const grade = progressOf(state).grade || 1;
  const due = seeksOut(state.ledger, personKey, { needles, grade, day });
  const back = !due && mayAskBack(state.ledger, personKey, { needles });
  if (!due && !back) return [];
  const race = challengeOf(personKey, day) === "race";
  return [
    {
      id: `rival:${personKey}`.slice(0, 80),
      kind: "rival",
      ask: { key: back ? "rivalAskBack" : "rivalAsk" },
      lines: [{ key: back ? "rivalAskBackLine" : race ? "rivalAskLineRace" : "rivalAskLine" }],
      replies: [
        { id: "yes", manner: "warm", line: { key: "rivalYes" }, then: [{ key: "rivalYesThen" }], rival: "yes" },
        { id: "no", manner: "wry", line: { key: "rivalNo" }, then: [{ key: "rivalNoThen" }], rival: "no" },
      ],
    },
  ];
}

// --- With conversations off: a line in their bubble ---

export function rivalOffers(state, { day = dayKey() } = {}) {
  if (readFlags().ministry.conversations) return [];
  return seekingToday(state, day).map((person) => ({ id: `rival:${person}`, to: person, key: "rivalBubble" }));
}

// --- The Clubhouse board: slips pinned (conversations off), and the ladder ---

export function RivalBoard({ lang }) {
  const state = useMinistryState();
  const day = dayKey();
  const ladder = isPlaying(state) ? rivalsOf(state.ledger) : [];
  // Never more slips than there is room for rivals (one or two at a time).
  const room = Math.max(0, MAX_RIVALS - ladder.filter((r) => r.step !== "respect").length);
  const slips = readFlags().ministry.conversations ? [] : seekingToday(state, day).slice(0, room);
  const first = !ladder.length;
  if (!isPlaying(state)) return null;
  return (
    <section data-testid="rival-board" className="flex flex-col gap-2 rounded-tile p-3 text-left" style={{ background: "#6B4A2B", boxShadow: "inset 0 -3px 0 rgba(0,0,0,0.25)" }}>
      <h3 className="font-display text-read font-bold uppercase tracking-[0.06em] text-gold">{t("rivalBoard", lang)}</h3>
      {ladder.map((r) => (
        <div key={r.person} className="flex items-center justify-between rounded-sm px-2.5 py-1.5 font-display text-note font-bold uppercase" style={{ background: COLOR.gold, boxShadow: `0 2px 0 ${COLOR.goldLip}` }}>
          <span>{nameOf(r.person, lang)}</span>
          <span>{t(r.step === "respect" ? "rivalTagRespect" : r.step === "old" ? "rivalTagOld" : "rivalStepRival", lang)}</span>
        </div>
      ))}
      {/* The cork strip, slips pinned. */}
      <div className="flex flex-col gap-2 rounded-sm p-2" style={{ background: "radial-gradient(#B98F66 1px, transparent 1.4px) 0 0 / 7px 7px, #C9A27A" }}>
        {slips.length ? (
          slips.map((person, i) => <Slip key={person} person={person} day={day} first={first && i === 0} lang={lang} />)
        ) : (
          // With rivals on the ladder already, the strip says no one new has asked, not that the ladder is empty.
          <p className="text-note font-bold text-ink/80">{t(ladder.length ? "rivalBoardNoneNew" : "rivalBoardEmpty", lang)}</p>
        )}
      </div>
    </section>
  );
}

function Slip({ person, day, first, lang }) {
  const name = nameOf(person, lang);
  const needle = needleOf(needlesOf(person), person, day);
  const race = challengeOf(person, day) === "race";
  return (
    <article className="relative flex flex-col gap-2 bg-news px-3 pb-2.5 pt-3 shadow-paper-lift motion-safe:animate-[pin-on_0.4s_ease-out_1]">
      <span aria-hidden="true" className="absolute left-1/2 top-1 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#E04B5A] shadow-[0_1px_0_rgba(0,0,0,0.35)]" />
      <p className="font-hand text-[21px] font-bold leading-tight text-pen">{tf(race ? "rivalSlipRace" : "rivalSlipDuel", lang, { name })}</p>
      {/* voice: silent, written on the slip in their own hand */}
      {needle && <p className="font-hand text-lg leading-tight text-pen/80">{t(needle, lang)}</p>}
      {first && <p className="text-fine font-bold text-dim">{t("rivalKeeperFirst", lang)}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => answerChallenge(person, true)} className="btn btn-primary h-11 flex-[3] whitespace-nowrap px-3 text-read">
          {t("rivalYes", lang)}
        </button>
        <button type="button" onClick={() => answerChallenge(person, false)} className="btn btn-secondary h-11 flex-[2] whitespace-nowrap px-3 text-read">
          {t("rivalNo", lang)}
        </button>
      </div>
    </article>
  );
}

// --- The tee: the hole's one match line, before the first putt only (reconciliation C11) ---

export function HoleRival({ strokes = 0, moving = false, mode, practice = false, lang }) {
  const state = useMinistryState();
  const save = useSave();
  const day = dayKey();
  if (!isPlaying(state) || mode !== "daily" || practice || strokes > 0 || moving) return null;
  const permitsShown = carriedOf(state, save, progressOf(state)).length > 0;
  const rival = rivalsOf(state.ledger).find((r) => challengeOf(r.person, day) === "duel" && !playedToday(state.ledger, r.person, day));
  if (!rival) return null;
  const name = nameOf(rival.person, lang);
  // Under the permits' strip when there is one (it sits at the same place, src/rpg/ui/Tee.jsx), so the two never cover.
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 z-hud flex justify-center px-4", permitsShown ? "top-[calc(max(1rem,env(safe-area-inset-top))+128px)]" : "top-[calc(max(1rem,env(safe-area-inset-top))+76px)]")}>
      <div data-testid="rival-tee" className="flex items-center gap-2 rounded-full bg-news px-3.5 py-1.5 text-note font-extrabold text-[#6B4A2B] shadow-lip">
        <span>{tf("rivalTee", lang, { name })}</span>
        <span aria-hidden="true" className="h-5 w-4 rounded-[3px] border-2 border-[#6B4A2B] bg-[repeating-linear-gradient(45deg,#6B4A2B_0_2px,rgb(var(--pl-news))_2px_5px)]" />
        <span className="sr-only">{tf("rivalCardTheirs", lang, { name })}</span>
      </div>
    </div>
  );
}

// --- The result sheet: the match card turns over ---

// `result` and `hole` are the result sheet's; `mode` the round's.
export function HoleRivalCard({ result, hole, mode, lang }) {
  const state = getState();
  const day = dayKey();
  // Worked out once, when the sheet opens: the matches this round settles.
  const [matches] = useState(() => {
    if (!isPlaying(state) || result?.practice || result?.draft || !Number.isFinite(result?.strokes)) return [];
    const before = Object.fromEntries(rivalsOf(state.ledger).map((r) => [r.person, r.step]));
    return duelsFrom(state.ledger, { mode, strokes: result.strokes, par: result.par ?? hole?.par }, { day }).map((m) => ({ ...m, before: before[m.person] }));
  });
  const reported = useRef(false);
  const [steps, setSteps] = useState({});
  useEffect(() => {
    if (reported.current || !matches.length) return;
    reported.current = true;
    for (const m of matches) reportFact("rival.played", { person: m.person, kind: "duel", result: m.result });
    const after = getState();
    const reached = {};
    for (const m of matches) {
      const step = stepReached(m.before, rivalOf(after.ledger, m.person)?.step);
      if (step) reached[m.person] = step;
    }
    setSteps(reached);
    soundFX.playBell(matches.some((m) => m.result === "won"));
    buzz(BUZZ.bell);
    if (Object.keys(reached).length) {
      setTimeout(() => {
        soundFX.playSlide();
        buzz(BUZZ.slide);
      }, 700);
    }
  }, [matches]);
  if (!matches.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {matches.map((m) => (
        <MatchCard key={m.person} match={m} step={steps[m.person]} day={day} lang={lang} />
      ))}
    </div>
  );
}

export function MatchCard({ match, step, day, lang, race = false }) {
  const name = nameOf(match.person, lang);
  const needle = needleOf(needlesOf(match.person), match.person, day);
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
  const show = (n) => (race ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}` : n);
  const line = match.result === "won" ? tf("rivalWon", lang, { n: match.by }) : match.result === "lost" ? tf("rivalLost", lang, { name, n: match.by }) : t("rivalHalved", lang);
  return (
    <div data-testid="rival-card" className="flex flex-col gap-1.5 rounded-[8px] px-3.5 py-2.5 text-left text-[#6B4A2B]" style={{ background: VAR.news, boxShadow: "inset 0 0 0 1px #D8CCAA" }}>
      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em]">{t("rivalCardHead", lang)}</span>
      <div className="grid grid-cols-2 gap-2 font-mono text-note">
        <span className="flex items-baseline justify-between border-b border-dashed border-[#6B4A2B]/50">
          {t(race ? "rivalRaceMine" : "rivalCardYou", lang)} <b className="font-hand text-[26px] leading-none text-pen">{show(match.mine)}</b>
        </span>
        <span className="flex items-baseline justify-between border-b border-dashed border-[#6B4A2B]/50">
          <span className="truncate">{race ? tf("rivalRaceTheirs", lang, { name }) : name}</span>
          <b className="font-hand text-[26px] leading-none text-pen">{show(match.theirs)}</b>
        </span>
      </div>
      <p className="text-read font-extrabold leading-snug text-ink">{line}</p>
      {needle && (
        <p className="font-hand text-lg leading-tight text-pen">
          {t(needle, lang)} <span className="text-[#6B4A2B]">{initials}</span>
        </p>
      )}
      {step && <p className="text-note font-extrabold text-ink">{step === "respect" ? tf("rivalStepRespect", lang, { name }) : t("rivalStepOld", lang)}</p>}
      <p className="text-fine font-bold text-dim">{t("rivalAgainToday", lang)}</p>
    </div>
  );
}

// --- The race, beside the delivery slip ---

// The races a finished delivery round settles, reported once. `round`: the round as it finished ({ secs, target,
// helped }). Returns the matches for the slip.
export function settleRaces(round, day = dayKey()) {
  const state = getState();
  if (!isPlaying(state) || !round) return [];
  const matches = racesFrom(state.ledger, round, { day });
  for (const m of matches) reportFact("rival.played", { person: m.person, kind: "race", result: m.result });
  if (matches.length) {
    soundFX.playBell(matches.some((m) => m.result === "won"));
    buzz(BUZZ.bell);
  }
  return matches;
}

export function RaceCards({ matches = [], lang }) {
  const day = dayKey();
  const shown = useMemo(() => matches.filter(Boolean), [matches]);
  if (!shown.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {shown.map((m) => (
        <MatchCard key={m.person} match={m} day={day} race lang={lang} />
      ))}
    </div>
  );
}
