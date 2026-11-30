import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import { useFinePointer } from "@/design/hooks";
import { radioKeys, radioTab } from "@/design/radio";
import { applyLabels, SceneSign } from "@/design/scene";
import { dealApplicants } from "@/game/citizens";
import { choiceNames, startPick } from "@/lib/citizen-choice";
import { strokesText, t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { chooseCitizen, updateSave } from "@/lib/player-store";
import { withName } from "@/lib/save";
import { cn } from "@/lib/utils";

// The one picker for who a citizen is (owner's mockups, 2026-11-28): three applicants stand in the 3D scene, name
// tags over their heads, and this dock says whose papers these are, deals a name, and grants citizenship. Used in two
// places, with the same rules:
//   the entry hole's cup, after the first hole (src/components/game/play/CupLineup.jsx; and a newcomer who arrived by
//     a challenge link), where it replaced the old papers sheet;
//   Puttington's square, by the fountain (src/routes/town.jsx): a player who has not chosen yet, and anyone changing
//     citizen at the Records Office.
// The applicants themselves are drawn by the scene's engine (src/game/lineup.js, shared by the hole and the town).
//
// Both choices are dealt, never typed: the applicants from the approved pool (src/game/citizens.js), the names from
// src/lib/names.js. The middle applicant and the first name start picked, so Grant is never grey. There is no "Decide
// later": what is dealt is kept, and can be changed any time at the Records Office.

// The picker's state, held by the screen so its 3D scene can follow it: who is dealt and picked, which name, and once
// granted, who.
//   seed      the device's seed (the save's `device`)
//   start     the applicant to start with (the Records Office's photo); the middle one otherwise
//   current   the player's name now, offered first, so changing citizen never renames anyone by surprise
export function useCitizenChoice({ seed, start = null, current = null }) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState(() => startPick(start));
  const [nameRound, setNameRound] = useState(0);
  const [name, setName] = useState(0);
  const [granted, setGranted] = useState(null); // { index, citizen, name } once granted
  const applicants = useMemo(() => dealApplicants(seed, round), [seed, round]);
  const names = useMemo(() => choiceNames(seed, nameRound, current), [seed, nameRound, current]);

  const more = useCallback(() => {
    setRound((n) => n + 1);
    setPicked(startPick(null));
  }, []);
  const moreNames = useCallback(() => {
    setNameRound((n) => n + 1);
    setName(0);
  }, []);
  // Grant keeps both, as the papers always did: the name in the save on this device (`withName`), the citizen too.
  const grant = useCallback(() => {
    const citizen = applicants[picked];
    const parts = names[name];
    if (!citizen || !parts) return null;
    updateSave((save) => withName(save, parts));
    chooseCitizen(citizen.id);
    const done = { index: picked, citizen, name: renderName(parts) };
    setGranted(done);
    return done;
  }, [applicants, picked, names, name]);

  // From the start again, the next time the picker opens (Puttington keeps one picker for every visit).
  const restart = useCallback((from = null) => {
    setRound(0);
    setPicked(startPick(from));
    setNameRound(0);
    setName(0);
    setGranted(null);
  }, []);

  return { applicants, picked, setPicked, more, names, name, setName, moreNames, granted, grant, restart };
}

// The dock. `place` is "hole" or "square". On the hole `arrival` says how they got in ("ace", "strokes", "waved",
// "challenge"), with `strokes`. Once granted, the gold key is `onward` (the hole: on to the next thing; the square:
// close; `onwardLabel` another key in strings.js for it). `onKeep` (the square, for a player who already has a citizen): keep the one they have, named `keepName`.
export const CitizenPicker = forwardRef(function CitizenPicker({ choice, place = "hole", arrival = "strokes", strokes = 0, onOnward, onwardLabel = null, onKeep = null, keepName = "", lang, className }, ref) {
  const onHole = place === "hole";
  // With a mouse, the line says click rather than tap.
  const click = useFinePointer();
  const { applicants, picked, more, names, name, setName, moreNames, granted, grant } = choice;
  const grantRef = useRef(null);
  const onwardRef = useRef(null);
  // The gold key takes focus as the dock arrives and again once granted (without a ring for a tap, src/lib/input-modality.js).
  useEffect(() => {
    (granted ? onwardRef : grantRef).current?.focus({ preventScroll: true });
  }, [granted]);

  const sub = onHole
    ? `${arrival === "waved" ? t("arrivalSubWaved", lang) : arrival === "challenge" ? t("arrivalSubChallenge", lang) : arrival === "ace" ? t("arrivalSubAce", lang) : tf("arrivalSub", lang, { strokes: strokesText(strokes, lang) })} ${t(click ? "arrivalTapYouClick" : "arrivalTapYou", lang)}`
    : t(click ? "citizenSubSquareClick" : "citizenSubSquare", lang);
  const chosen = applicants[picked];

  return (
    <section
      ref={ref}
      aria-labelledby="citizen-title"
      data-testid={granted ? "citizen-granted" : "citizen-picker"}
      className={cn(
        "absolute inset-x-0 bottom-0 z-hud mx-auto flex max-h-[calc(100dvh-4rem)] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-sheet bg-paper px-5 pt-5 shadow-sheet safe-bottom no-scrollbar short:gap-2 short:pt-4",
        "md:bottom-8 md:left-8 md:right-auto md:mx-0 md:w-[400px] md:rounded-sheet md:pb-5",
        className
      )}
    >
      {granted ? (
        <>
          <h2 id="citizen-title" className="sr-only">
            {t("arrivalWelcome", lang)}
          </h2>
          {/* The passport, stamped: the player's own name and the citizen's job. */}
          <div className="relative mb-2 rounded-3xl bg-tint-mint p-[18px] shadow-lip-mint short:p-3.5">
            <p className="eyebrow text-turf-dark">{t("arrivalPassport", lang)}</p>
            <p className="mt-1 font-display text-head font-bold leading-[1.1]">{granted.name}</p>
            <p className="text-note font-extrabold text-turf-dark">{granted.citizen.title}</p>
            <span
              aria-hidden="true"
              className="absolute -bottom-4 -right-1 -rotate-[14deg] rounded-tile border-4 border-pop bg-paper/80 px-3 py-0.5 font-display text-2xl font-bold text-pop-deep motion-safe:animate-pop-in"
            >
              {t("arrivalStamp", lang)}
            </span>
          </div>
          <p role="status" className="text-read font-bold text-dim">
            {tf("citizenGranted", lang, { name: granted.name })}
          </p>
          <button ref={onwardRef} type="button" data-autofocus data-testid="citizen-onward" onClick={onOnward} className="btn btn-primary mb-1.5 mt-1 whitespace-nowrap px-4 text-head roomy:text-key">
            {t(onwardLabel || (onHole ? "arrivalOnward" : "citizenOffYou"), lang)}
          </button>
          {onHole && <p className="-mt-1 text-center text-note font-bold text-dim">{t("arrivalCarryOn", lang)}</p>}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-0.5">
            <p className="eyebrow short:sr-only">{t("citizenEyebrow", lang)}</p>
            <h2 id="citizen-title" className="font-display text-page font-bold leading-[1.1] short:text-2xl">
              {t(onHole ? "arrivalTitle" : "citizenTitle", lang)}
            </h2>
            <p className={cn("text-read font-bold text-dim short:text-note", !onHole && "short:sr-only")}>{sub}</p>
            {/* The name tags over their heads are cut short on a narrow phone; the one picked is said here too. */}
            {chosen && (
              <p data-testid="citizen-picked" aria-live="polite" className="sr-only">
                {tf("citizenPicked", lang, { name: chosen.title })}
              </p>
            )}
          </div>

          <section aria-labelledby="citizen-name" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 id="citizen-name" className="eyebrow">
                {t("arrivalName", lang)}
              </h3>
              <button type="button" onClick={moreNames} className="btn mb-1 h-11 shrink-0 gap-1.5 whitespace-nowrap rounded-tile bg-white px-3 text-read font-semibold shadow-lip">
                <Shuffle aria-hidden="true" size={16} strokeWidth={2.6} />
                {t("arrivalMore", lang)}
              </button>
            </div>
            <div role="radiogroup" aria-labelledby="citizen-name" onKeyDown={(event) => radioKeys(event, names.length, name, setName)} className="flex flex-wrap gap-2">
              {names.map((parts, i) => (
                <button
                  key={parts.join(".")}
                  type="button"
                  role="radio"
                  aria-checked={name === i}
                  tabIndex={radioTab(i, name, names.length)}
                  onClick={() => setName(i)}
                  className={cn("btn mb-1 h-11 rounded-control px-3.5 font-body text-read font-extrabold short:px-2.5 short:text-note", name === i ? "bg-tint-mint shadow-lip-mint" : "bg-white shadow-lip")}
                >
                  {renderName(parts)}
                </button>
              ))}
            </div>
          </section>

          <div className="flex items-stretch gap-2.5">
            <button type="button" aria-label={t("citizenMore", lang)} title={t("citizenMore", lang)} onClick={more} className="btn mb-1.5 h-14 w-14 shrink-0 rounded-full bg-white shadow-lip short:h-12 short:w-12">
              <Shuffle aria-hidden="true" size={24} strokeWidth={2.6} />
            </button>
            <button ref={grantRef} type="button" data-autofocus data-testid="citizen-grant" onClick={grant} className="btn btn-primary mb-1.5 min-w-0 flex-1 whitespace-nowrap px-4 text-head roomy:text-key short:h-12">
              {t("citizenGrant", lang)}
            </button>
          </div>
          {onHole && <p className="-mt-1 text-center text-note font-bold text-dim">{t("arrivalChange", lang)}</p>}
          {onKeep && (
            <button type="button" onClick={onKeep} className="btn btn-quiet -mt-1">
              {tf("citizenKeep", lang, { name: keepName })}
            </button>
          )}
        </>
      )}
    </section>
  );
});

// A name tag over an applicant, here and in the square (TownViewport's `compact` signs): a long job title wraps (up to
// three lines on the narrowest phones) rather than being cut short, and the tag stays 44px or more to tap. A single
// long word ("Groundskeeper", "Maintenance") is hyphenated, or broken if it must be, rather than ending in an ellipsis,
// and below 390px the type steps down a size so three tags fit across (sweep of 2026-11-29). An arbitrary media
// variant, because `max-[..]:` makes no CSS with this project's object screens (tailwind.config.js).
export const LINEUP_TAG =
  "h-auto min-h-11 max-w-[31vw] rounded-tile px-2.5 py-1 text-center text-note leading-tight [@media(max-width:389px)]:px-2 [@media(max-width:389px)]:text-fine [&>.truncate]:line-clamp-3 [&>.truncate]:whitespace-normal [&>.truncate]:hyphens-auto [&>.truncate]:[overflow-wrap:anywhere]";

// The name tags over the applicants on the hole, placed every frame from the engine's `lineupTags` (written straight
// to each element, no React render per frame: applyLabels in src/design/scene.jsx). A radio group: one Tab stop, the
// arrow keys move the pick. `listen(fn)` hands the screen a function the engine's labels go to.
export function LineupTags({ applicants, picked, onPick, listen, hidden = false, lang }) {
  const els = useRef(new Map());
  useEffect(
    () =>
      listen((labels) => {
        applyLabels(
          labels.map((label) => {
            // Kept whole on screen: a tag over someone near the edge slides in rather than being cut off.
            const el = els.current.get(label.id);
            const half = el ? el.offsetWidth / 2 : 0;
            const width = el?.offsetParent?.clientWidth || window.innerWidth;
            const x = half ? Math.max(half + 8, Math.min(width - half - 8, label.x)) : label.x;
            return { id: label.id, x, y: label.y, pin: false, shown: label.visible && !hidden };
          }),
          els.current
        );
      }),
    [listen, hidden]
  );
  if (hidden) return null;
  return (
    <div role="radiogroup" aria-label={t("citizenTitle", lang)} onKeyDown={(event) => radioKeys(event, applicants.length, picked, onPick)} className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">
      {applicants.map((entry, i) => (
        <SceneSign
          key={entry.id}
          signRef={(el) => {
            if (el) els.current.set(`applicant:${i}`, el);
            else els.current.delete(`applicant:${i}`);
          }}
          id={`applicant:${i}`}
          text={entry.title}
          // Gold when picked, as the square's tags are; a radio here, so the pressed state is the radio's own.
          pressed={picked === i}
          role="radio"
          aria-pressed={undefined}
          aria-checked={picked === i}
          tabIndex={radioTab(i, picked, applicants.length)}
          aria-label={tf("citizenTag", lang, { n: i + 1, name: entry.title })}
          onClick={() => onPick(i)}
          // A long job wraps to a second line rather than being cut short (still 44px or more to tap).
          className={LINEUP_TAG}
        />
      ))}
    </div>
  );
}
