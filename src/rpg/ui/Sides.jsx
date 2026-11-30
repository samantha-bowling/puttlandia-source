import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import * as Dialog from "@radix-ui/react-dialog";
import { ScrollText, X } from "lucide-react";
import { DISTRICT_FEUD_SUBJECTS, FEUD_SUBJECTS } from "@/chronicle/words";
import { DeskCard, useWideScreen } from "@/design/desk";
import { useDeviceReducedMotion } from "@/design/hooks";
import { sayInBubble } from "@/lib/bubble-say";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { useSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { feudIdOf } from "@/rpg/conversation/feuds";
import { remember } from "@/rpg/ledger";
import { speakerName } from "@/dialogue/engine";
import { townResidents } from "@/people/registry";
import { personName } from "@/rpg/quests/index";
import { coolLineKey } from "@/rpg/regard";
import { isPlaying } from "@/rpg/runtime";
import { boardAsks, keptOutQuest, liveFeudFor, petitionsOf } from "@/rpg/sides";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { focusMain } from "@/rpg/ui/focus";
import { sayAloud } from "@/rpg/ui/Moments";
import { VAR } from "@/design/tokens";

// Taking sides (docs/design/m3a-ground.md 5.3, milestone 3 step 3.7; the canvas, SideBoard): a person in a live feud
// has a "Read the petitions" key at their bubble (slot "town.bubbleKeys"). The parish notice board: the two petitions
// pinned side by side, each in its author's voice, the person's case in a line, and three choices: sign theirs, sign
// the other's, or keep out of it (always there, costing nothing). A signature goes on in the player's hand, with the
// pen's scratch; the side signed warms, the other cools and fades (Regard). Once a feud. On a computer, a DeskCard.

const PAPER = "#FFFDF5";
// Opened from a pinned note, the board stands over the corkboard: a darker scrim, so the corkboard reads as behind it.
const OVER_SHEET = Object.freeze({ background: "rgba(31,27,77,0.72)" });
const CORK = { background: "#B98A4E", backgroundImage: "radial-gradient(circle, rgba(0,0,0,0.12) 1px, transparent 1.5px)", backgroundSize: "7px 7px", boxShadow: "inset 0 0 0 6px #8A5A2E" };

let open = null; // { person, name, feud, place } from a bubble, or { feud, place, note: { person, name, text } } from a favour
const listeners = new Set();
function setOpen(next) {
  open = next;
  for (const listener of listeners) listener();
}
// Opened from a pinned choice favour (src/rpg/ui/Favours.jsx): the asker is in neither side, so the board carries
// their note in place of a side's case, and both petitions' names on the keys (m5 5.3; the canvas, SideBoard).
export function openBoardFromNote({ feud, place, note }) {
  if (feud && note?.person) setOpen({ person: null, name: "", feud, place, note });
}
function useOpen() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => null
  );
}

// A person's name to say: anyone in the registry, or a Chronicle resident out today (feuds are mostly theirs).
// Today's residents by key, worked out once a day (townResidents with every resident is not free).
let residentsOn = { day: "", byKey: new Map() };
function residentOf(key) {
  const day = dayKey();
  if (residentsOn.day !== day) residentsOn = { day, byKey: new Map(townResidents(day, { max: 999 }).map((p) => [p.key, p])) };
  return residentsOn.byKey.get(key) || null;
}

export function sayName(key, lang) {
  const known = personName(key, lang);
  if (known) return known;
  try {
    const resident = residentOf(key);
    if (resident) return speakerName(resident, (k) => t(k, lang));
  } catch {
    // Not out today: their name from the register is not to hand.
  }
  return t("sideNeighbour", lang);
}

export const subjectWords = (subject, lang) => FEUD_SUBJECTS[subject] || DISTRICT_FEUD_SUBJECTS[subject] || t("sideSubjectPlain", lang);

// --- The key at a bubble ---
export function PetitionKey({ person, speaker, district = null, lang }) {
  const state = useMinistryState();
  const board = useOpen();
  if (!isPlaying(state) || board) return null;
  const feud = liveFeudFor(person, dayKey(), { district: district?.id || null });
  if (!feud || !boardAsks(state.ledger, feud)) return null;
  const place = district?.name ? t(district.name, lang) : t("sidePlaceTown", lang);
  return (
    <button
      type="button"
      data-testid="petition-key"
      onClick={() => setOpen({ person, name: speaker, feud, place })}
      className="pointer-events-auto flex min-h-12 w-full items-center gap-2.5 rounded-full bg-paper py-1 pl-4 pr-4 text-left text-speech font-extrabold shadow-lip ring-2 ring-ink"
    >
      <span className="min-w-0 flex-1 truncate">{t("sideKey", lang)}</span>
      <ScrollText aria-hidden="true" size={22} strokeWidth={2.4} className="shrink-0" />
    </button>
  );
}

// --- The board ---
export function NoticeBoardHost() {
  const board = useOpen();
  const state = useMinistryState();
  if (!board || !isPlaying(state)) return null;
  return <NoticeBoard key={feudIdOf(board.feud)} board={board} />;
}

function NoticeBoard({ board }) {
  const { lang, calmCamera } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const wide = useWideScreen();
  const save = useSave();
  const me = save?.name ? renderName(save.name) : "";
  const [signed, setSigned] = useState(null); // the person whose petition was signed
  const { person, name, feud, place, note = null } = board;
  const petitions = petitionsOf(feud);
  // From a note: the two sides in the feud's order; from a bubble: theirs first.
  const other = note ? feud.b : feud.a === person ? feud.b : feud.a;
  const first = note ? feud.a : person;
  const subject = subjectWords(feud.subject, lang);
  const nameOf = (key) => (key === person ? name : sayName(key, lang));
  const close = () => setOpen(null);

  const sign = (side) => {
    if (signed) return;
    const day = dayKey();
    if (!boardAsks(getState().ledger, feud)) return close();
    setSigned(side);
    soundFX.playPaper("pencil");
    buzz(BUZZ.tick ?? BUZZ.bow);
    reportFact("town.sided", { feud: feudIdOf(feud), person: side });
    // From a note: the board closes on the signature; the note's "Done" (src/rpg/ui/Favours.jsx) says the rest.
    if (note) {
      setTimeout(close, calm ? 400 : 1300);
      return;
    }
    // What the speaker says when the board closes: thanks for their side, or a cool word for the other's.
    const line = side === person ? t("regardThanksSide", lang) : t(coolLineKey(person, { band: "cool", step: 0 }, { day }), lang);
    setTimeout(
      () => {
        close();
        sayInBubble(person, line);
        sayAloud(`${name}: ${line}`);
      },
      calm ? 400 : 1300
    );
  };
  const keepOut = () => {
    const day = dayKey();
    // Remembered with one side, as a conversation would: boardAsks reads either.
    updateState((record) => ({ ...record, ledger: remember(record.ledger, person || feud.a, { day, quest: keptOutQuest(feud), choice: "out", at: Date.now() }) }));
    close();
    // From a note: keeping out answers it too (no fact is filed, so the note's "Done" is said here).
    if (note) {
      toast(tf("favMet", lang, { name: note.name }));
      return;
    }
    const line = t("sideOutSaid", lang);
    sayInBubble(person, line);
    sayAloud(`${name}: ${line}`);
  };

  const pinned = (
    <div className="flex gap-3 rounded-xl px-3.5 py-4" style={CORK} data-testid="notice-board">
      {petitions.map(({ person: who, slogan }, i) => (
        <article
          key={who}
          aria-label={tf("sidePetitionSaid", lang, { name: nameOf(who), slogan: t(slogan, lang) })}
          className="flex min-h-40 flex-1 flex-col p-2.5 font-news text-label font-extrabold leading-tight"
          style={{ background: PAPER, transform: `rotate(${i ? 2 : -3}deg)`, boxShadow: "0 4px 8px rgba(0,0,0,0.3)" }}
        >
          <span aria-hidden="true">{t(slogan, lang)}</span>
          <span aria-hidden="true" className="mt-2 font-hand text-[20px] font-bold leading-[1.1] text-pen">
            {nameOf(who)}
          </span>
          {signed === who && (
            <span aria-hidden="true" data-testid="petition-signature" className={cn("mt-auto -rotate-3 border-t border-dashed pt-1 font-hand text-head font-bold leading-none", !calm && "motion-safe:animate-[fade-in_0.6s_ease-out]")} style={{ color: VAR.ink, borderColor: "#8DA5C4" }}>
              {me}
            </span>
          )}
        </article>
      ))}
    </div>
  );
  const head = (
    <div className="flex flex-col pr-12">
      <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{tf("sideBoardPlace", lang, { place })}</span>
      <span className="font-display text-key font-bold leading-tight">{tf("sideQuarrel", lang, { subject })}</span>
    </div>
  );
  const plea = note ? (
    <div className="flex flex-col gap-1">
      <p className="m-0 rounded-xl bg-white px-3.5 py-2.5 leading-snug" data-testid="side-note" style={{ boxShadow: "inset 4px 0 0 #D8E1EE" }}>
        <span className="block text-fine font-extrabold uppercase text-dim">{tf("sideNoteFrom", lang, { name: note.name })}</span>
        <span className="font-hand text-[21px] font-bold leading-[1.1] text-pen">{note.text}</span>
      </p>
      <p className="m-0 text-[14px] font-bold text-dim">{t("sideNoteWarn", lang)}</p>
    </div>
  ) : (
    <p className="m-0 text-read font-bold leading-snug">
      <span className="block text-fine font-extrabold uppercase text-dim">{name}</span>
      {tf("sideCase", lang, { other: nameOf(other), subject })}
    </p>
  );
  const choices = (
    <div className="mt-auto grid gap-2.5">
      {[first, other].map((side, i) => (
        <button key={side} type="button" data-autofocus={i === 0 || undefined} disabled={Boolean(signed)} onClick={() => sign(side)} className="btn btn-secondary w-full" data-testid={i === 0 ? "sign-theirs" : "sign-other"}>
          {tf("sideSign", lang, { name: nameOf(side) })}
        </button>
      ))}
      <button type="button" disabled={Boolean(signed)} onClick={keepOut} className="min-h-[52px] rounded-2xl font-display text-label font-bold text-ink" style={{ boxShadow: "inset 0 0 0 2px rgb(var(--pl-lip))" }} data-testid="keep-out">
        {t("sideOut", lang)}
      </button>
    </div>
  );

  if (wide) {
    return (
      <DeskCard title={tf("sideQuarrel", lang, { subject })} onClose={close} scrimStyle={note ? OVER_SHEET : undefined} lang={lang} testid="side-board" surfaceClassName="bg-paper" left={pinned} right={<>{head}{plea}{choices}</>} />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className={cn("fixed inset-0 animate-fade-in bg-scrim", note ? "z-dialog" : "z-scrim")} style={note ? OVER_SHEET : undefined} />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} data-testid="side-board" className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[88dvh] max-w-[560px] flex-col gap-3 overflow-y-auto rounded-t-[28px] bg-paper px-4 pb-5 pt-4 text-ink outline-none">
          <div className="relative">
            <Dialog.Title asChild>{head}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-lip">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          {pinned}
          {plea}
          {choices}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
