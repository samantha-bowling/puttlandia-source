import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useMinistryConfig } from "@/lib/flags";
import { chatDue, chatNudgeDue } from "@/rpg/conversation/nudge";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Flag, Mail, MessageCircle, ScrollText } from "lucide-react";
import { Envelope, Crest, Postmark } from "@/components/game/post/paper";
import { Sheet } from "@/components/game/ui";
import { dayKey, formatDate } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { t, tf } from "@/lib/i18n";
import { getSave, useSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { townDay } from "@/lib/town-day";
import { cn } from "@/lib/utils";
import { weatherLabel } from "@/weather/weather";
import { TOWN } from "@/game/town-layout";
import { MAX_OPEN, canResume, docketOf, openCount, resume, setAsideOf } from "@/rpg/quests/engine";
import { defsFor, personName, personOf, questLine } from "@/rpg/quests/index";
import { SPEAKERS } from "@/rpg/quests/data";
import { favoursOpen } from "@/rpg/pastimes/favours";
import { DeskBoard, DeskCloseKey, DeskStage, DeskTab, useWideScreen } from "@/design/desk";
import { Corkboard, FavoursDesk } from "@/rpg/ui/Favours";
import { questChoice, questSetAside } from "@/rpg/quests/runtime";
import { lettersFor, readLetter, unreadLetters } from "@/rpg/letters";
import { pageLines, usePageWords } from "@/rpg/ui/page";
import { ChapterPapersLine } from "@/rpg/ui/Papers";
import { townPlaceOf } from "@/rpg/home";
import { playerStats } from "@/lib/player-stats";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { drivesDue } from "@/rpg/pastimes/story-drives";
import { slipForQuest } from "@/rpg/ui/StoryDrive";
import { weeksQuarrel } from "@/rpg/sides";
import { waitingFounding } from "@/rpg/census";
import { provinceShortName } from "@/lib/world";
import { VAR } from "@/design/tokens";
import { sayName, subjectWords } from "@/rpg/ui/Sides";

const dateOf = (day, options) => formatDate(new Date(`${day}T12:00:00Z`), options);

// The Docket and the Post Office's letters (docs/rpg-design.md 9.4; mockups: "The Docket" and "A favour chain" on the
// second-round canvas). The Docket is the quest log: at most three things, nothing timed, each with what to do next.
// One sheet, drawn once in the app's overlay slot, opened from the Post Office, from the quiet line in town, or from a
// letter. Keys are the game's own; letters are paper.

// --- What is open ---

let shown = null; // { view: "docket" | "quest" | "letter", id, onGo, onFind, back }
const listeners = new Set();
const setShown = (next) => {
  shown = next;
  for (const listener of [...listeners]) listener();
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// `onGo(building)` walks to a building and `onFind(person)` to a townsperson, where the screen can (Puttington).
// `back()`: where closing the Docket returns to (the Post Office it was opened from; mobile sweep, new 5). Going
// somewhere from it never returns.
// `here`: the building it was opened in ("post"), so it offers no way to the place the player is already in.
export function openDocket({ onGo, onFind, back, here } = {}) {
  setShown({ view: "docket", id: null, onGo: onGo || null, onFind: onFind || null, back: back || null, here: here || null });
}
// The corkboard, the Docket's second tab (milestone 5's favours, src/rpg/ui/Favours.jsx). From a tab, the way back is
// kept.
export function openFavours() {
  setShown({ onGo: null, onFind: null, back: null, ...(shown || {}), view: "favours", id: null });
}
// The Post Office's letters, from anywhere (the mailbox at the cottage's gate).
export function openLetters() {
  setShown({ view: "letters", id: null, onGo: null, onFind: null });
}
export function openLetter(id, { onGo, onFind, back } = {}) {
  setShown({ view: "letter", id, onGo: onGo || null, onFind: onFind || null, back: back || null });
  updateState((state) => readLetter(state, id));
}
// Closed: back to where it was opened from, if anywhere. Left for somewhere else: no way back.
const closeAll = () => {
  const back = shown?.back;
  setShown(null);
  back?.();
};
const leave = () => setShown(null);

// Puttington's own ways to walk (its Docket line registers them), for a Docket opened where the screen has none of its
// own (the Post Office's dialog, the garden, a district). Away from Puttington, the way is carried there (`pending`)
// and walked once the town's Docket line is up (mobile sweep #19).
let townWays = null;
let pending = null; // { go: town place } | { find: townsperson }, with when it was set
// A way carried into town is walked only on arrival: one older than this (the town never showed its line, or the
// player went elsewhere first) is dropped rather than walked at some unrelated later moment.
const PENDING_MS = 20000;
const inTown = (person) => typeof person === "string" && !person.startsWith("local:");

// Somewhere the Docket sends the player: a building of Puttington's, or a townsperson. False if there is no way there.
function canTravel(open, way) {
  // Already in the garden: no key that walks back out to the cottage's gate.
  if (way?.building === "cottage" && typeof window !== "undefined" && window.location.pathname.startsWith("/home")) return false;
  if (way?.building) return Boolean(open?.onGo || townWays?.onGo || open?.travel);
  // Only townsfolk can be walked to: Puttington has no one from a province's district (`local:...`).
  if (way?.person) return inTown(way.person) && Boolean(open?.onFind || townWays?.onFind || open?.travel);
  return false;
}
function travel(open, way) {
  const onGo = open?.onGo || townWays?.onGo;
  const onFind = open?.onFind || townWays?.onFind;
  leave();
  if (way.building && onGo) return onGo(townPlaceOf(way.building));
  if (way.person && !inTown(way.person)) return;
  if (way.person && onFind) return onFind(way.person);
  if (!open?.travel) return;
  pending = { ...(way.building ? { go: townPlaceOf(way.building) } : { find: way.person }), at: Date.now() };
  open.travel();
}

// A chapter's closing page, opened when it is finished.
export function openPage(questId) {
  setShown({ view: "page", id: questId, onGo: null, onFind: null });
}

// What to do now, for an entry: its step's Docket line, or the first part of it not yet done.
export const doingOf = (entry) => entry.doing || entry.parts?.find((part) => !part.done)?.docket || null;

// The Docket's entries for the state, today.
export function useDocket() {
  const state = useMinistryState();
  const day = dayKey();
  return useMemo(() => docketOf(state.quests, defsFor(state.quests, day)), [state.quests, day]);
}

export function useLetters() {
  const state = useMinistryState();
  const { lang } = useSettings();
  const day = dayKey();
  return useMemo(() => lettersFor(state, { today: day, lang }), [state, day, lang]);
}

// Where to go for a step: a keeper's building, a building to visit, or a walker to find.
export function wayFor(entry, quest) {
  const step = quest?.steps?.[entry.step];
  if (entry.at?.building && !entry.at.district) return { building: entry.at.building };
  if (entry.to?.startsWith("keeper:")) return { building: entry.to.slice("keeper:".length) };
  if (entry.to) return { person: entry.to };
  const conds = Array.isArray(step?.when?.any) ? step.when.any : step?.when ? [step.when] : [];
  const visit = conds.find((cond) => cond.fact === "town.visited" && cond.building);
  if (visit) {
    const building = visit.building.startsWith("{") ? entry.cast[visit.building.slice(1, -1)] : visit.building;
    if (building) return { building };
  }
  // A step done somewhere it does not name: where that is done (the release candidate, 2026-11-22: "Meet your companion
  // in the garden" had no way there, unlike the cottage step before it).
  for (const cond of conds) {
    const building = DONE_AT[cond.fact === "pastime.finished" ? `pastime:${cond.pastime}` : cond.fact];
    if (building) return { building };
  }
  return null;
}

// Where a fact a step waits on is done in Puttington: the cottage (its garden), the Post Office (the day's round).
const DONE_AT = Object.freeze({ "companion.cared": "cottage", "pastime:deliveries": "post" });

const buildingName = (id, lang) => {
  const building = TOWN.buildings.find((entry) => entry.id === id);
  return building ? t(building.label, lang) : id;
};

// Where a scene's question is answered: at the building in Puttington, in the province, or wherever it is asked.
function answeredWhere(entry, way, lang) {
  if (way?.building) return tf("docketAnsweredAt", lang, { place: buildingName(way.building, lang) });
  const province = entry.at?.district && provinceShortName(entry.at.district);
  return province ? tf("docketAnsweredIn", lang, { place: province }) : t("docketAnsweredInPerson", lang);
}

// --- Pieces ---

// The week's quarrel (m3a-ground.md 5.3, step 3.7): "A quarrel on the green", once a week, pinned under the Docket's
// entries like a notice. Tapping it walks to one of the two, where the petitions are read at their bubble.
function QuarrelOnTheGreen({ state, open, lang }) {
  const feud = weeksQuarrel(state.ledger, dayKey());
  if (!feud) return null;
  const a = sayName(feud.a, lang);
  const b = sayName(feud.b, lang);
  const line = tf("docketQuarrelLine", lang, { a, b, subject: subjectWords(feud.subject, lang) });
  // Walked to from wherever the Docket was opened (mobile sweep #19), to whichever of the two is out in town today
  // (the town engine can only walk to someone it has out; registry townResidents brings a feud's two out first). If
  // neither is, the notice stays without its key rather than a key that does nothing.
  // The first of them in the day's order, so a phone that takes fewer out still has them.
  const who = (townDay(dayKey()).out || []).find((person) => person.key === feud.a || person.key === feud.b)?.key || null;
  const find = who && canTravel(open, { person: who }) ? () => travel(open, { person: who }) : null;
  const body = (
    <>
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tint-sand">
        <ScrollText size={24} strokeWidth={2.4} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="eyebrow text-pop-deep">{t("docketQuarrel", lang)}</span>
        <span className="text-note font-bold leading-snug">{line}</span>
        {find && <span className="text-fine font-extrabold text-pop-deep">{tf("docketQuarrelFind", lang, { name: who === feud.b ? b : a })}</span>}
      </span>
      {find && <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} className="shrink-0" />}
    </>
  );
  // A parish notice, pinned to the desk: dashed, not clipped.
  const look = "flex w-full items-center gap-3 rounded-paper border-2 border-dashed border-manila-ink/35 bg-[#FFF6D8] px-4 py-3 text-left";
  return find ? (
    <button type="button" data-testid="docket-quarrel" onClick={find} className={look}>
      {body}
    </button>
  ) : (
    <p data-testid="docket-quarrel" className={cn(look, "m-0")}>
      {body}
    </p>
  );
}

// A person's face, from their Polyfork citizen, on a tint.
function Face({ person, size = "h-12 w-12", tint = "bg-tint-lilac" }) {
  // A person in the registry, or a speaker the Ministry dresses in a citizen's body (Inspector Fold).
  const id = person ? personOf(person)?.id || SPEAKERS[person]?.body : null;
  return (
    <span aria-hidden="true" className={cn("relative shrink-0 overflow-hidden rounded-full", size, tint)}>
      {id && (
        <img
          src={`https://polyfork.dev/files/${id}/renders/hero.png`}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover object-top"
          onError={(event) => (event.currentTarget.style.visibility = "hidden")}
        />
      )}
    </span>
  );
}

// A quest with no giver (Inspector Fold's interludes, `start: "given"`): the face of the first speaker at its step who
// is one of the Ministry's own speakers with a body (SPEAKERS: Fold, Peregrine), so the card is never an empty circle.
function bodiedSpeaker(quest, entry) {
  const step = quest?.steps?.[entry.step] || quest?.steps?.[0];
  return (step?.scene || []).map((line) => line.who).find((who) => SPEAKERS[who]?.body) || null;
}

// How far along: a dot for each step, filled once done.
function Steps({ entry, lang }) {
  return (
    <span role="img" className="flex items-center gap-1.5" aria-label={tf("docketStepOf", lang, { n: entry.n, of: entry.of })}>
      {entry.steps.map((step, i) =>
        step.skipped ? null : <span key={step.id} aria-hidden="true" className={cn("h-3 w-3 rounded-full border-2", i < entry.step ? "border-turf-dark bg-tint-mint" : i === entry.step ? "border-gold bg-tint-butter" : "border-dash border-dashed")} />
      )}
    </span>
  );
}

function TodaysHole({ onGo, lang }) {
  const save = useSave();
  const today = dayKey();
  if ((save?.days || []).includes(today)) return null;
  const inner = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-paper">
        <Flag aria-hidden="true" size={22} strokeWidth={2.4} />
      </span>
      <span className="flex flex-col text-left">
        <span className="eyebrow text-ink">{t("docketTodaysHole", lang)}</span>
        <span className="font-display text-name font-bold leading-tight">{t("docketTodaysHoleWhere", lang)}</span>
      </span>
    </>
  );
  const className = "flex min-h-16 w-full items-center gap-3 rounded-card bg-gold px-4 py-3 text-left shadow-lip-gold-sm";
  return onGo ? (
    <button
      type="button"
      onClick={() => {
        leave();
        onGo("booth");
      }}
      className={className}
    >
      {inner}
    </button>
  ) : (
    <Link to="/play" search={{ mode: "daily" }} onClick={leave} className={className}>
      {inner}
    </Link>
  );
}

// --- The views ---

// The Docket's quiet line: with nothing open and a founding page still blank, the places waiting (milestone 4, 2.2).
function quietLine(state, lang) {
  const waiting = waitingFounding(state);
  if (!waiting.length) return t("docketEmptyLine", lang);
  return tf("docketBlankPages", lang, { places: waiting.map((w) => provinceShortName(w.place) || w.place).join(", ") });
}

function DocketList({ entries, defs, open, lang }) {
  const state = useMinistryState();
  const { conversations } = useMinistryConfig();
  const chatShown = conversations && chatDue(state);
  return (
    <div className="flex flex-col gap-3">
      <TodaysHole onGo={open.onGo} lang={lang} />
      <h2 className="eyebrow" style={{ color: MANILA_INK }}>
        {t("docketSuggested", lang)}
      </h2>
      {chatShown && <ChatCard lang={lang} />}
      {entries.length === 0 && !chatShown && (
        <p className="flex flex-col rounded-paper bg-letter px-4 py-3 shadow-paper">
          <span className="text-read font-extrabold leading-snug">{t("docketEmpty", lang)}</span>
          <span className="text-note font-bold text-dim">{quietLine(state, lang)}</span>
        </p>
      )}
      {/* Each line on the Docket an index card clipped to the desk (the owner, 2026-11-18: round 3). */}
      {entries.map((entry, i) => {
        const quest = defs(entry.id);
        const doing = questLine(quest, doingOf(entry), entry.cast, lang);
        return (
          <button
            key={entry.id}
            type="button"
            data-testid="docket-entry"
            onClick={() => setShown({ ...open, view: "quest", id: entry.id })}
            className={cn("relative flex w-full items-center gap-3 rounded-paper bg-letter px-4 py-3 text-left shadow-[0_3px_8px_rgba(74,55,18,0.3)]", i % 2 ? "rotate-[0.5deg]" : "-rotate-[0.6deg]")}
          >
            <CardClip />
            <Face person={entry.giver || bodiedSpeaker(quest, entry)} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-news text-label font-bold leading-tight">{questLine(quest, quest.title, entry.cast, lang)}</span>
              <span className="text-note font-bold leading-snug text-dim">{doing}</span>
              {entry.of > 1 && (
                <span className="flex items-center gap-2">
                  {entry.of <= 6 && <Steps entry={entry} lang={lang} />}
                  <span className="text-fine font-extrabold text-pop-deep">{tf("docketStepOf", lang, { n: entry.n, of: entry.of })}</span>
                </span>
              )}
            </span>
            <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} className="shrink-0" />
          </button>
        );
      })}
      {Object.values(state.quests || {}).filter((q) => !q.done && !q.aside).length > entries.length && (
        <p className="text-note font-bold" style={{ color: MANILA_INK }}>
          {t("docketFull", lang)}
        </p>
      )}
      <QuarrelOnTheGreen state={state} open={open} lang={lang} />
      <SetAside defs={defs} lang={lang} />
      <p className="rounded-sm bg-letter px-3.5 py-2.5 font-mono text-note leading-snug shadow-paper-low">
        <span className="block text-fine font-semibold uppercase tracking-[0.1em] text-dim">{t("docketMinistryNotes", lang)}</span>
        {t("docketNotes", lang)}
      </p>
    </div>
  );
}

// The chat the town's strip asks for, as the Docket's first card (the gap review's follow-up, 2026-11-22): what the
// strip says is on the Docket it opens, with how to do it. Until the first proper chat, conversations on only. A note,
// not a card to tap: a dashed edge, unclipped, as the quarrel's notice is.
function ChatCard({ lang }) {
  return (
    <p data-testid="docket-chat" className="flex w-full items-center gap-3 rounded-paper border-2 border-dashed border-dash bg-letter px-4 py-3 text-left">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint-butter">
        <MessageCircle size={20} strokeWidth={2.4} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-news text-label font-bold leading-tight">{t("docketChatTitle", lang)}</span>
        <span className="text-note font-bold leading-snug text-dim">{t("docketChatHow", lang)}</span>
      </span>
    </p>
  );
}

// A small paper clip over an index card's top edge.
function CardClip() {
  return (
    <svg aria-hidden="true" width="14" height="30" viewBox="0 0 14 30" className="absolute -top-2.5 right-11">
      <path d="M4 26 V6 a3 3 0 0 1 6 0 V23 a1.6 1.6 0 0 1 -3.2 0 V9" fill="none" stroke="#8C93A0" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// What was set aside, to take up again while there is room.
function SetAside({ defs, lang }) {
  const state = useMinistryState();
  const aside = setAsideOf(state.quests, defs);
  if (!aside.length) return null;
  const room = openCount(state.quests) < MAX_OPEN;
  return (
    <section className="flex flex-col gap-2" aria-labelledby="docket-aside">
      <h2 id="docket-aside" className="eyebrow" style={{ color: MANILA_INK }}>
        {t("docketAsideTitle", lang)}
      </h2>
      {aside.map((item) => {
        const quest = defs(item.id);
        return (
          <div key={item.id} className="flex min-h-14 items-center gap-3 rounded-paper bg-letter px-4 py-2 shadow-paper">
            <span className="min-w-0 flex-1 text-read font-extrabold leading-tight">{questLine(quest, item.title, item.cast, lang)}</span>
            <button
              type="button"
              disabled={!room || !canResume(state.quests, quest, defs)}
              onClick={() => updateState((current) => ({ ...current, quests: resume(current.quests, quest, defs) }))}
              className="min-h-11 shrink-0 rounded-xl bg-tint-sand px-3 text-note font-extrabold text-ink disabled:opacity-50"
            >
              {t("docketTakeUpAgain", lang)}
            </button>
          </div>
        );
      })}
    </section>
  );
}

// `paper`: on a phone, the chapter on clipped paper on the desk, its keys beneath it (round 3).
function QuestView({ entry, defs, open, lang, desk = false, paper = false }) {
  const quest = defs(entry.id);
  // A way to the place the Docket is open in is no way at all (the Post Office's own Docket, the release's review).
  const found = wayFor(entry, quest);
  const way = found?.building && found.building === open?.here ? null : found;
  const go = () => travel(open, way);
  const canGo = canTravel(open, way);
  const drives = drivesDue(getState(), entry.id);
  const Body = paper ? PaperSheet : "div";
  const bodyProps = paper ? { entry, quest, lang } : { className: "contents" };
  return (
    <div className="flex flex-col gap-3">
      <Body {...bodyProps}>
      {quest.page && <Page quest={quest} lines={quest.page} title="docketOpening" lang={lang} flat={desk || paper} />}
      <ol className="flex flex-col">
        {/* What is done, what is now, and one mark for whatever comes after: the rest is not told in advance. */}
        {/* Steps a choice jumped past were never done, so they are not listed (mobile sweep #20). */}
        {entry.steps
          .map((step, i) => ({ ...step, i }))
          .slice(0, Math.min(entry.steps.length, entry.step + 2))
          .filter((step) => !step.skipped)
          .map((step, n, shown) => {
          const i = step.i;
          const current = i === entry.step;
          const later = i > entry.step;
          return (
            <li key={step.id} className="flex gap-3">
              <span className="flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px]",
                    step.done ? "border-turf-dark bg-tint-mint" : current ? "border-gold bg-tint-sky" : "border-dashed border-dash text-dim"
                  )}
                >
                  {/* A tick, so done is not told from now by colour alone (mobile sweep, new 6). */}
                  {step.done && <Check size={22} strokeWidth={3.2} className="text-turf-dark" />}
                  {current && <span className="h-3 w-3 rounded-full bg-gold" />}
                </span>
                {n < shown.length - 1 && <span aria-hidden="true" className={cn("w-[3px] flex-1", step.done ? "bg-turf-dark" : "bg-dash")} />}
              </span>
              <span className={cn("flex min-w-0 flex-1 flex-col pb-4 pt-1.5", later && "text-dim")}>
                {!later && <span className="sr-only">{t(step.done ? "docketStepDoneSr" : "docketStepNowSr", lang)}</span>}
                {later ? (
                  <span className="text-read font-bold">{t("docketSomeone", lang)}</span>
                ) : (
                  <>
                    {step.to && <span className="text-read font-extrabold leading-tight">{personName(step.to, lang)}</span>}
                    {current && entry.parts ? (
                      <ul className="flex flex-col gap-1">
                        {entry.parts.map((part) => (
                          <li key={part.docket} className={cn("text-read font-bold leading-snug", part.done && "text-dim line-through")}>
                            {questLine(quest, part.docket, entry.cast, lang)}
                          </li>
                        ))}
                      </ul>
                    ) : step.done && step.said ? (
                      <span className="text-read font-bold leading-snug text-dim">{tf("docketQuoted", lang, { line: questLine(quest, step.said, entry.cast, lang) })}</span>
                    ) : (
                      <span className="text-read font-bold leading-snug">{questLine(quest, step.docket || doingOf(entry), entry.cast, lang)}</span>
                    )}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {/* A scene's question is asked in person, so the Docket never answers it: the key below goes there (mobile sweep
          #2: answering here skipped the Clerk's companion conversation). Only a step asked on the Docket itself, with
          its question as the line above, is answered here. */}
      {entry.choices && entry.scene && (
        <p data-testid="docket-in-person" className="text-note font-bold leading-snug text-dim">
          {answeredWhere(entry, way, lang)}
        </p>
      )}
      {entry.choices && !entry.scene && (
        <fieldset className="flex flex-col gap-2">
          <legend className="eyebrow mb-1.5">{t("docketChoose", lang)}</legend>
          {entry.choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              onClick={() => {
                let chose = false;
                updateState((state) => {
                  const out = questChoice(state, entry.id, choice.id, { device: getSave()?.device });
                  chose = out.events.length > 0;
                  return out.state;
                });
                // Counted only when it was a choice (not a second tap on one already made).
                if (chose) reportFact("dialogue.chose", { quest: entry.id, choice: choice.id });
                // A chapter finished by a choice on the Docket opens its closing page.
                if (chose && quest.finish?.page && getState().quests[entry.id]?.done) openPage(entry.id);
              }}
              className="btn btn-secondary mb-1"
            >
              {t(choice.key, lang)}
            </button>
          ))}
        </fieldset>
      )}
      </Body>
      <div className={desk ? "mt-auto flex flex-wrap items-end justify-end gap-3 pt-2" : "contents"}>
      {/* A chapter's drive (milestone 8): its start slip, from wherever the Docket is open. */}
      {drives.length > 0 && (
        <button
          type="button"
          data-autofocus
          data-testid="docket-set-off"
          onClick={() => {
            leave();
            slipForQuest(entry.id);
          }}
          className={cn("btn btn-primary mb-1.5", desk && "min-w-[300px]")}
        >
          {t("drvSetOff", lang)}
        </button>
      )}
      {canGo && !drives.length && (
        <button type="button" data-autofocus onClick={go} className={cn("btn btn-primary mb-1.5", desk && "min-w-[300px]")}>
          {way.building ? tf("docketGoTo", lang, { place: buildingName(way.building, lang) }) : tf("docketFind", lang, { name: personName(way.person, lang) })}
        </button>
      )}
      {entry.canSetAside && (
        <button
          type="button"
          onClick={() => {
            updateState((state) => questSetAside(state, entry.id));
            setShown({ ...open, view: "docket", id: null });
          }}
          className="btn btn-secondary mb-1"
        >
          {t("docketSetAside", lang)}
        </button>
      )}
      {!desk && !paper && (
        <button type="button" onClick={() => setShown({ ...open, view: "docket", id: null })} className="btn btn-quiet">
          {t("docketBack", lang)}
        </button>
      )}
      </div>
    </div>
  );
}

// The open chapter on a phone: clipped paper on the desk, its kind and step typed at the top.
function PaperSheet({ entry, quest, lang, children }) {
  return (
    <article data-testid="docket-open" className="relative flex flex-col gap-3 rounded-paper bg-letter px-4 pb-4 pt-5 text-ink shadow-[0_6px_14px_rgba(74,55,18,0.35)]">
      <CardClip />
      <div className="flex items-baseline justify-between gap-2">
        <span className="eyebrow text-pop-deep">{t(`questKind_${entry.kind}`, lang)}</span>
        {entry.of > 1 && <span className="font-mono text-fine font-semibold uppercase text-dim">{tf("docketStepOf", lang, { n: entry.n, of: entry.of })}</span>}
      </div>
      <h3 className="-mt-1.5 font-news text-head font-bold leading-tight">{questLine(quest, quest.title, entry.cast, lang)}</h3>
      {children}
    </article>
  );
}

// No letters: the empty rack, and a card in it to say so (round 3).
function EmptyRack({ lang, big = false }) {
  return (
    <div data-testid="letters-none" className={cn("mx-auto flex flex-col items-center", big ? "w-[360px]" : "mt-6 w-[280px] max-w-full")}>
      <span aria-hidden="true" className={cn("relative w-full rounded-t-md rounded-b-sm bg-gradient-to-b from-[#8A5A36] to-[#6E4527] shadow-[0_6px_0_#3B2410]", big ? "h-[150px]" : "h-[120px]")}>
        <span className="absolute inset-x-3.5 top-[28%] h-2.5 rounded-sm bg-[#3B2410]" />
        <span className="absolute inset-x-3.5 top-[62%] h-2.5 rounded-sm bg-[#3B2410]" />
      </span>
      <p className={cn("relative -rotate-2 flex flex-col gap-1 rounded-paper bg-letter px-3.5 py-3 text-center shadow-paper-lift", big ? "-mt-[104px] w-[270px]" : "-mt-[84px] w-[220px] max-w-[85%]")}>
        <span className="font-news text-label font-bold">{t("lettersNone", lang)}</span>
        <span className="font-news text-note italic text-dim">{t("lettersRackLine", lang)}</span>
      </p>
      <span aria-hidden="true" className="mt-6 rotate-6 rounded-full border-2 border-baize-on/75 px-2.5 py-1.5 font-mono text-fine font-bold uppercase tracking-[0.1em] text-baize-on/85">
        {tf("lettersPostmark", lang, { date: dateOf(dayKey(), { day: "numeric", month: "short" }) })}
      </span>
    </div>
  );
}

// Every letter waiting, unread first, each opened in turn.
function LetterList({ letters, open, lang }) {
  const sorted = [...letters].sort((a, b) => Number(a.read) - Number(b.read));
  return (
    <div className="flex flex-col gap-2.5">
      {sorted.length === 0 && <EmptyRack lang={lang} />}
      {sorted.map((letter) => (
        <LetterEnvelope key={letter.id} letter={letter} onOpen={() => openLetter(letter.id, open)} lang={lang} />
      ))}
    </div>
  );
}

// A letter on the pile: who it is from, and "Read" while it is unread.
function LetterEnvelope({ letter, onOpen, lang }) {
  return (
    <button type="button" data-testid="post-letter" onClick={onOpen} className={cn("min-h-11 text-left", letter.read ? "opacity-70" : "rotate-1")}>
      <Envelope>
        <span className="flex items-center gap-2.5">
          <Mail aria-hidden="true" size={18} strokeWidth={2.4} className="shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-news text-note italic">{t("lettersFromLabel", lang)}</span>
            {/* A sender's name wraps to a second line rather than being cut short (mobile review T3). */}
            <span className="line-clamp-2 font-hand text-name font-bold leading-[1.05] text-pen roomy:text-key">{letter.name}</span>
            {/* On the narrowest phones "Read" goes under the name, to leave the name its width. */}
            {!letter.read && <span className="mt-1 self-start text-note font-extrabold underline decoration-2 underline-offset-4 roomy:hidden">{t("lettersRead", lang)}</span>}
          </span>
          {!letter.read && <span className="hidden text-note font-extrabold underline decoration-2 underline-offset-4 roomy:inline">{t("lettersRead", lang)}</span>}
          <Postmark day={dateOf(letter.day, { day: "numeric", month: "short" })} />
        </span>
      </Envelope>
    </button>
  );
}

// A page of the storybook: narration on paper, in print.
function Page({ quest, lines, title, lang, flat = false, ruled = true }) {
  const save = useSave();
  const keys = pageLines(lines, { holes: playerStats({ save }).holes });
  const words = usePageWords(quest, keys, lang);
  return (
    <article className={cn("flex flex-col gap-2 text-ink", flat ? ruled && "border-b-2 border-ink pb-4" : "-rotate-1 rounded-paper bg-letter px-5 py-4 shadow-paper")}>
      <span className="eyebrow">{t(title, lang)}</span>
      {words.map((text, i) => (
        <p key={keys[i]} className={cn("font-news leading-snug", i === 0 ? "text-label font-extrabold" : "text-speech")}>
          {text}
        </p>
      ))}
    </article>
  );
}

function LetterView({ letter, open, lang }) {
  // A Chronicle letter older than a fortnight has gone from the pile: back to the list.
  if (!letter) return <LetterList letters={[]} open={open} lang={lang} />;
  return (
    <div className="flex flex-col gap-4">
      <article className="relative flex -rotate-1 flex-col gap-3 rounded-paper bg-letter px-5 pb-5 pt-4 text-ink shadow-paper-lift">
        <header className="flex items-center gap-2.5 border-b-2 border-ink pb-2.5">
          <Face person={letter.from} size="h-10 w-10" tint="bg-tint-sky" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-news text-label font-extrabold leading-tight">{tf("lettersFrom", lang, { name: letter.name })}</span>
            <span className="font-news text-note italic">{dateOf(letter.day, { day: "numeric", month: "long" })}</span>
          </span>
        </header>
        <p className="font-hand text-key font-semibold leading-tight text-pen">{letter.text}</p>
        <p className="self-end font-hand text-key font-bold leading-none text-pen">{letter.name}</p>
      </article>
      <button type="button" data-autofocus onClick={closeAll} className="btn btn-secondary mb-1">
        {t("lettersPutAway", lang)}
      </button>
    </div>
  );
}

// Drawn once, in the app's overlay slot.
export function DocketHost() {
  const stored = useSyncExternalStore(subscribe, () => shown, () => null);
  const navigate = useNavigate();
  // Away from Puttington, the way to a building or a townsperson starts with the walk into town.
  const open = useMemo(() => (stored ? { ...stored, travel: () => navigate({ to: "/town" }) } : null), [stored, navigate]);
  const { lang } = useSettings();
  const state = useMinistryState();
  const day = dayKey();
  const defs = useMemo(() => defsFor(state.quests, day), [state.quests, day]);
  const entries = useMemo(() => docketOf(state.quests, defs), [state.quests, defs]);
  const letters = useLetters();
  const entry = open?.view === "quest" ? entries.find((e) => e.id === open.id) : null;
  // A quest that finished while it was open goes back to the list.
  const view = open?.view === "quest" && !entry ? "docket" : open?.view;
  const quest = entry ? defs(entry.id) : null;
  const weather = townDay(day).weather;
  const date = dateOf(day, { weekday: "long" });
  const wide = useWideScreen();

  // On a computer (C17, desktop first): the corkboard is its own wide board (milestone 5); the Docket and the letters are
  // one wide board with tabs, the list beside what is open (the owner, 2026-11-16); a chapter's closing page is one page
  // with its key underneath.
  if (wide && view === "favours") return <FavoursDesk onClose={closeAll} onDocket={() => setShown({ ...(shown || {}), view: "docket", id: null })} tabs={<DeskTabs view="favours" letters={letters} lang={lang} />} lang={lang} />;
  if (wide && view === "page") return <ClosingPage quest={defs(open.id)} lang={lang} />;
  if (wide && open) return <DocketDesk open={open} view={view} entries={entries} defs={defs} letters={letters} lang={lang} />;
  // On a phone (round 3, the owner 2026-11-18): the same surfaces as the computer's boards. The Docket and an open
  // chapter on the manila desk, the letters on the baize; the tabs and the close key in place of a title. The favours
  // board brings its own wooden frame; a chapter's closing page stays on the sheet's own paper.
  const surface = view === "docket" || view === "quest" ? "bg-manila" : view === "letters" || view === "letter" ? "bg-baize" : "";
  const tabbed = view === "docket" || view === "favours" || view === "letters" || view === "letter";
  return (
    <Sheet
      open={Boolean(open)}
      onOpenChange={(next) => !next && closeAll()}
      title={view === "favours" ? t("favBoardTitle", lang) : view === "page" ? questLine(defs(open.id), defs(open.id)?.title, null, lang) : view === "letter" || view === "letters" ? t("lettersTitle", lang) : view === "quest" ? questLine(quest, quest.title, entry.cast, lang) : t("docketTitle", lang)}
      hideTitle={tabbed || view === "quest"}
      lang={lang}
      // One height for the desk's tabs and an open chapter, so switching between them never jumps (mobile sweep #19).
      className={cn("gap-3 pb-4", surface, view !== "page" && "h-[88dvh]")}
    >
      {tabbed && (
        <div className="flex items-center justify-between gap-2">
          <PhoneTabs view={view} letters={letters} lang={lang} />
          <DeskCloseKey lang={lang} />
        </div>
      )}
      {view === "quest" && (
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setShown({ ...open, view: "docket", id: null })} aria-label={t("docketBack", lang)} className="btn btn-icon">
            <ChevronLeft aria-hidden="true" size={24} strokeWidth={3} />
          </button>
          <DeskCloseKey lang={lang} />
        </div>
      )}
      {view === "favours" && <Corkboard lang={lang} />}
      {view === "docket" && (
        <p className="-mt-1 font-mono text-fine font-semibold uppercase tracking-[0.1em]" style={{ color: MANILA_INK }}>
          {tf("docketDateLine", lang, { day: date, weather: t(weatherLabel(weather), lang) })}
        </p>
      )}
      {view === "docket" && <DocketList entries={entries} defs={defs} open={open} lang={lang} />}
      {view === "quest" && <QuestView entry={entry} defs={defs} open={open} lang={lang} paper />}
      {view === "letter" && <LetterView letter={letters.find((l) => l.id === open.id)} open={open} lang={lang} />}
      {view === "letters" && <LetterList letters={letters} open={open} lang={lang} />}
      {view === "page" && defs(open.id)?.finish?.page && (
        <div className="flex flex-col gap-4">
          <Page quest={defs(open.id)} lines={defs(open.id).finish.page} title="docketClosing" lang={lang} />
          <ChapterPapersLine mark={defs(open.id).finish.mark} lang={lang} />
          <button type="button" data-autofocus onClick={closeAll} className="btn btn-primary mb-1.5">
            {t("docketPageClose", lang)}
          </button>
        </div>
      )}
    </Sheet>
  );
}

// The phone's tabs over its desk, as on a computer: the Docket, the favours pinned (once favours are open) and the
// letters, with how many are unread.
function PhoneTabs({ view, letters, lang }) {
  const state = useMinistryState();
  const on = view === "letter" ? "letters" : view;
  const unread = unreadLetters(letters);
  const tab = (id, key, onClick, extra = null) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={on === id}
      data-testid={`docket-tab-${id}`}
      onClick={onClick}
      className={cn("flex min-h-11 min-w-0 items-center justify-center whitespace-nowrap rounded-full px-1.5 text-note font-extrabold roomy:px-4 roomy:text-read", on === id ? "bg-ink text-white shadow-lip-ink-sm" : "bg-white text-ink shadow-[0_3px_0_rgba(0,0,0,0.18)]")}
    >
      {t(key, lang)}
      {extra}
    </button>
  );
  return (
    <div role="tablist" className="grid min-w-0 flex-1 auto-cols-fr grid-flow-col gap-1 roomy:flex roomy:flex-none roomy:gap-1.5">
      {tab("docket", "favTabDocket", () => setShown({ ...(shown || {}), view: "docket", id: null }))}
      {favoursOpen(state, dayKey()) && tab("favours", "favBoardTitle", openFavours)}
      {tab(
        "letters",
        "lettersTitle",
        () => setShown({ ...(shown || {}), view: "letters", id: null }),
        unread > 0 ? (
          <>
            {/* Below 380px a dot, so the three tabs fit beside the close key; the count is said either way. */}
            <span aria-hidden="true" className="ml-1 h-2.5 w-2.5 shrink-0 rounded-full bg-pop roomy:hidden" />
            <span aria-hidden="true" className="ml-1.5 hidden h-5 min-w-5 items-center justify-center rounded-full bg-pop px-1 text-fine font-extrabold text-ink roomy:inline-flex">
              {unread}
            </span>
            <span className="sr-only">, {tf("lettersWaiting", lang, { n: unread })}</span>
          </>
        ) : null
      )}
    </div>
  );
}

// How many things the Docket holds, in words of its own, so it is never read as a chapter's "7 of 12" (mobile sweep
// #18): what the Docket itself lists.
function docketCount(entries, lang) {
  if (!entries.length) return t("docketEmpty", lang);
  return entries.length === 1 ? t("docketHoldsOne", lang) : tf("docketHolds", lang, { n: entries.length, of: MAX_OPEN });
}

// --- Where it is found ---

// Puttington (slot "town.docket"): one quiet line, what to do next, over the thumb zone. Tapping it opens the Docket.
// `here`: the building the screen is at (the garden passes "cottage"): a scene waiting right here is already on the
// card above, so the line names the next thing instead (mobile sweep #8).
export function TownDocketLine({ onGo, onFind, here = null, lang }) {
  const entries = useDocket();
  const state = useMinistryState();
  const { conversations } = useMinistryConfig();
  // Puttington's line lends the town's ways to a Docket opened elsewhere, and walks a way carried in from away.
  useEffect(() => {
    if (!onGo && !onFind) return undefined;
    const ways = { onGo, onFind };
    townWays = ways;
    if (pending) {
      const way = pending;
      pending = null;
      if (Date.now() - way.at > PENDING_MS) return;
      if (way.go) onGo?.(way.go);
      else if (way.find) onFind?.(way.find);
    }
    return () => {
      if (townWays === ways) townWays = null;
    };
  }, [onGo, onFind]);
  const first = entries.find((entry) => !(here && entry.scene && entry.at?.building === here && !entry.at?.district));
  if (!first) return null;
  // One line, never two (the gap review of 2026-11-22, 5): in Puttington itself (where the town's ways are given),
  // while the chat nudge is due (conversations on), the line says it, still opening the Docket; the step comes back
  // after the first chat, and the Docket itself still lists it. Elsewhere the step stays.
  const nudge = Boolean(onGo) && conversations && chatNudgeDue(state);
  const quest = defsFor(state.quests, dayKey())(first.id);
  return (
    <button
      type="button"
      data-testid="town-docket-line"
      onClick={() => openDocket({ onGo, onFind })}
      className="pointer-events-auto flex min-h-11 max-w-full items-center gap-2 self-center rounded-full bg-paper py-1.5 pl-3 pr-2 text-left text-sm font-extrabold shadow-lip"
    >
      <span className="eyebrow shrink-0 text-pop-deep">{t("docketOpen", lang)}</span>
      {/* The words and the chevron keep together: where the line wraps (at street level, its name over its words), the
          chevron stays at the end of the words rather than falling to a line of its own (the owner, 2026-11-23). */}
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {/* Two lines before it is cut short (mobile sweep #8); three on the narrowest phones (mobile review T2). */}
        <span className="line-clamp-3 min-w-0 flex-1 leading-tight roomy:line-clamp-2" data-nudge={nudge ? "chat" : undefined}>
          {nudge ? t("convDocket", lang) : questLine(quest, doingOf(first), first.cast, lang)}
        </span>
        <ChevronRight aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0" />
      </span>
    </button>
  );
}

// The Post Office (slot "post.letters", for a player who has said yes): the Docket, and the letters on the pile.
export function PostOfficeMinistry({ onClose, onGo, lang }) {
  const entries = useDocket();
  const letters = useLetters();
  // Closing what was opened here comes back to the counter (mobile sweep, new 5): the walk to the Post Office from
  // where the player stands, which opens it again.
  const back = onGo ? () => onGo("post") : null;
  const unread = unreadLetters(letters);
  // Unread first, then the newest; the rest are a tap away.
  const shownLetters = [...letters].sort((a, b) => Number(a.read) - Number(b.read)).slice(0, 3);
  return (
    <div className="flex flex-col gap-2.5" data-testid="post-ministry">
      <button
        type="button"
        onClick={() => {
          onClose?.();
          openDocket({ onGo, back, here: "post" });
        }}
        className="surface flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left"
      >
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-tile bg-tint-butter text-ink">
          <Crest />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-read font-extrabold leading-tight">{t("docketTitle", lang)}</span>
          <span className="text-note font-bold text-dim">{docketCount(entries, lang)}</span>
        </span>
        <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} className="shrink-0" />
      </button>
      {shownLetters.map((letter) => (
        <LetterEnvelope
          key={letter.id}
          letter={letter}
          onOpen={() => {
            onClose?.();
            openLetter(letter.id, { onGo, back });
          }}
          lang={lang}
        />
      ))}
      {letters.length > shownLetters.length && (
        <button
          type="button"
          onClick={() => {
            onClose?.();
            setShown({ view: "letters", id: null, onGo: onGo || null, onFind: null, back });
          }}
          className="btn btn-quiet"
        >
          {tf("lettersAll", lang, { n: letters.length, unread })}
        </button>
      )}
    </div>
  );
}

// --- On a computer (C17; the canvas "Ministry Permits: milestone 2 on a computer", approved 2026-11-16) ---------------

// The tab keys over the board: the Docket, the favours pinned (once favours are open) and the letters.
function DeskTabs({ view, letters, lang }) {
  const state = useMinistryState();
  const tab = view === "letters" || view === "letter" ? "letters" : view === "favours" ? "favours" : "docket";
  return (
    <>
      <DeskTab selected={tab === "docket"} onClick={() => setShown({ ...(shown || {}), view: "docket", id: null })} testid="docket-tab-docket">
        {t("docketTitle", lang)}
      </DeskTab>
      {favoursOpen(state, dayKey()) && (
        <DeskTab selected={tab === "favours"} onClick={openFavours} testid="docket-tab-favours">
          {t("favBoardTitle", lang)}
        </DeskTab>
      )}
      <DeskTab selected={tab === "letters"} onClick={() => setShown({ ...(shown || {}), view: "letters", id: null })} testid="docket-tab-letters">
        {t("lettersTitle", lang)}
        {unreadLetters(letters) > 0 && <span className="ml-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-pop px-1.5 text-fine font-extrabold text-ink">{unreadLetters(letters)}</span>}
      </DeskTab>
    </>
  );
}

// The Docket as one wide board: on its manila folder, the list on the left and the open entry beside it on clipped
// paper; on the letters tab, the pile beside the open letter.
function DocketDesk({ open, view, entries, defs, letters, lang }) {
  const lettersTab = view === "letters" || view === "letter";
  const unread = unreadLetters(letters);
  return (
    <DeskBoard
      onClose={closeAll}
      title={lettersTab ? t("lettersTitle", lang) : t("docketTitle", lang)}
      lang={lang}
      testid="docket-desk"
      tabs={<DeskTabs view={view} letters={letters} lang={lang} />}
      status={lettersTab ? (unread ? tf("lettersWaiting", lang, { n: unread }) : null) : docketCount(entries, lang)}
      surfaceClassName="rounded-[16px]"
      surfaceStyle={{ background: lettersTab ? VAR.baize : VAR.manila }}
    >
      {lettersTab ? <LettersDesk open={open} letters={letters} lang={lang} /> : <DocketDeskList open={open} view={view} entries={entries} defs={defs} lang={lang} />}
    </DeskBoard>
  );
}

// The desk's own ink: black on white in high contrast.
const MANILA_INK = VAR.manilaInk;

function DocketDeskList({ open, view, entries, defs, lang }) {
  const state = useMinistryState();
  const day = dayKey();
  const entry = (view === "quest" && entries.find((e) => e.id === open.id)) || entries[0] || null;
  const quest = entry ? defs(entry.id) : null;
  const weather = townDay(day).weather;
  return (
    <div className="grid min-h-full flex-1 grid-cols-[360px_minmax(0,1fr)] gap-10 px-7 py-6">
      <div className="flex flex-col gap-3">
        <p className="text-note font-bold" style={{ color: MANILA_INK }}>
          {tf("docketDateLine", lang, { day: dateOf(day, { weekday: "long" }), weather: t(weatherLabel(weather), lang) })}
        </p>
        <TodaysHole onGo={open.onGo} lang={lang} />
        <h2 className="eyebrow mt-1.5" style={{ color: MANILA_INK }}>
          {t("docketSuggested", lang)}
        </h2>
        {entries.length === 0 && (
          <p className="flex flex-col rounded-md bg-letter px-4 py-3">
            <span className="text-read font-extrabold leading-snug">{t("docketEmpty", lang)}</span>
            <span className="text-note font-bold text-dim">{quietLine(getState(), lang)}</span>
          </p>
        )}
        {entries.map((item) => {
          const q = defs(item.id);
          const chosen = item.id === entry?.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid="docket-entry"
              aria-pressed={chosen}
              onClick={() => setShown({ ...open, view: "quest", id: item.id })}
              className={cn(
                "relative flex w-full items-center gap-3 rounded-md bg-letter px-4 py-3 text-left transition-transform",
                chosen ? "translate-x-3.5 shadow-[0_6px_14px_rgba(74,55,18,0.35)]" : "shadow-[0_3px_0_rgba(110,70,30,0.35)]"
              )}
            >
              {chosen && <span aria-hidden="true" className="absolute -left-3 top-3.5 h-10 w-3 rounded-l-md bg-pop-deep" />}
              <Face person={item.giver} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-read font-extrabold leading-tight">{questLine(q, q.title, item.cast, lang)}</span>
                <span className="text-note font-bold leading-snug text-dim">{questLine(q, doingOf(item), item.cast, lang)}</span>
                {item.of > 1 && <span className="text-fine font-extrabold text-pop-deep">{tf("docketStepOf", lang, { n: item.n, of: item.of })}</span>}
              </span>
              <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} className="shrink-0" />
            </button>
          );
        })}
        {Object.values(state.quests || {}).filter((q) => !q.done && !q.aside).length > entries.length && <p className="text-note font-bold text-dim">{t("docketFull", lang)}</p>}
        {/* The week's quarrel, as on a phone (mobile sweep #19: the same row from every entry point). */}
        <QuarrelOnTheGreen state={state} open={open} lang={lang} />
        <SetAside defs={defs} lang={lang} />
        <p className="mt-auto rounded-md bg-letter/60 px-4 py-3">
          <span className="eyebrow block" style={{ color: MANILA_INK }}>
            {t("docketMinistryNotes", lang)}
          </span>
          <span className="text-note font-bold">{t("docketNotes", lang)}</span>
        </p>
      </div>
      {entry && quest ? (
        <article data-testid="docket-open" className="relative flex -rotate-[0.6deg] flex-col gap-3.5 self-start rounded-paper bg-letter px-9 py-8 shadow-[0_10px_24px_rgba(74,55,18,0.35)]">
          <PaperClip />
          <div className="flex items-baseline justify-between">
            <span className="eyebrow text-dim">{t(`questKind_${entry.kind}`, lang)}</span>
            {entry.of > 1 && <span className="text-note font-bold text-dim" style={{ fontFamily: "'Courier Prime', monospace" }}>{tf("docketStepOf", lang, { n: entry.n, of: entry.of })}</span>}
          </div>
          <h3 className="-mt-1.5 font-display text-page font-bold leading-tight">{questLine(quest, quest.title, entry.cast, lang)}</h3>
          <QuestView entry={entry} defs={defs} open={open} lang={lang} desk />
        </article>
      ) : (
        <div aria-hidden="true" className="rounded-md border-2 border-dashed" style={{ borderColor: "rgba(74,55,18,0.35)" }} />
      )}
    </div>
  );
}

function PaperClip() {
  return (
    <svg aria-hidden="true" width="34" height="74" viewBox="0 0 34 74" className="absolute -top-[22px] left-14">
      <path d="M10 64 V14 a7 7 0 0 1 14 0 V58 a4 4 0 0 1 -8 0 V20" fill="none" stroke="#8C93A0" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

// The letters tab: the pile on the left, the open letter beside it. Opening the tab opens the first unread letter
// (or the newest), so the board is never a pile beside an empty table.
function LettersDesk({ open, letters, lang }) {
  const sorted = [...letters].sort((a, b) => Number(a.read) - Number(b.read));
  const letter = open.id ? letters.find((l) => l.id === open.id) : null;
  const first = sorted[0]?.id;
  useEffect(() => {
    if (!open.id && first) openLetter(first, open);
  }, [open, first]);
  // Nothing in: the empty rack in the middle of the baize, not a chip in its corner (round 3).
  if (!sorted.length) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center px-10 py-9">
        <EmptyRack lang={lang} big />
      </div>
    );
  }
  return (
    <div className="grid min-h-full flex-1 grid-cols-[340px_minmax(0,1fr)] gap-10 px-10 py-9">
      <div className="flex flex-col gap-4">
        {sorted.map((item, i) => (
          <button
            key={item.id}
            type="button"
            data-testid="post-letter"
            aria-pressed={item.id === letter?.id}
            onClick={() => openLetter(item.id, open)}
            className={cn("min-h-11 text-left transition-transform", item.id !== letter?.id && item.read && "opacity-75")}
            style={{ transform: `${item.id === letter?.id ? "translateX(16px) " : ""}rotate(${i % 2 ? 1 : -1}deg)` }}
          >
            <Envelope>
              <span className="flex items-center gap-2.5">
                <Mail aria-hidden="true" size={18} strokeWidth={2.4} className="shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-news text-note italic">{t("lettersFromLabel", lang)}</span>
                  <span className="truncate font-hand text-key font-bold leading-none text-pen">{item.name}</span>
                </span>
                {!item.read && <span className="text-note font-extrabold underline decoration-2 underline-offset-4">{t("lettersRead", lang)}</span>}
              </span>
            </Envelope>
          </button>
        ))}
      </div>
      {letter && (
        <article className="relative flex -rotate-[0.8deg] flex-col gap-4 self-start rounded-paper bg-letter px-10 pb-8 pt-8 text-ink shadow-paper-lift">
          <header className="flex items-center gap-3 border-b-2 border-ink pb-3">
            <Face person={letter.from} size="h-11 w-11" tint="bg-tint-sky" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-news text-name font-extrabold leading-tight">{tf("lettersFrom", lang, { name: letter.name })}</span>
              <span className="font-news text-read italic">{dateOf(letter.day, { day: "numeric", month: "long" })}</span>
            </span>
          </header>
          <p className="font-hand text-[34px] font-semibold leading-tight text-pen">{letter.text}</p>
          <p className="self-end font-hand text-[34px] font-bold leading-none text-pen">{letter.name}</p>
          <button type="button" data-autofocus onClick={closeAll} className="btn btn-secondary mt-2 self-end px-10">
            {t("lettersPutAway", lang)}
          </button>
        </article>
      )}
    </div>
  );
}

// A chapter's closing page: the page, its papers line on it, and its key underneath.
function ClosingPage({ quest, lang }) {
  if (!quest?.finish?.page) return null;
  return (
    <DeskStage
      onClose={closeAll}
      title={questLine(quest, quest.title, null, lang)}
      lang={lang}
      testid="docket-page"
      width={640}
      keys={
        <button type="button" data-autofocus onClick={closeAll} className="btn btn-primary">
          {t("docketPageClose", lang)}
        </button>
      }
    >
      <div className="flex -rotate-[0.8deg] flex-col gap-3.5 rounded-paper bg-letter px-9 py-8 shadow-paper-lift">
        <Page quest={quest} lines={quest.finish.page} title="docketClosing" lang={lang} flat ruled={false} />
        <ChapterPapersLine mark={quest.finish.mark} lang={lang} />
      </div>
    </DeskStage>
  );
}
