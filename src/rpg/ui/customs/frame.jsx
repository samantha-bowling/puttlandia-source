import { useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { DeskCard } from "@/design/desk";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { t, tf } from "@/lib/i18n";
import { withCustomFinish } from "@/lib/ministry-record";
import { getSave, updateSave } from "@/lib/player-store";
import { withDayClaim } from "@/lib/save";
import { cn } from "@/lib/utils";
import { CUSTOM_PAY } from "@/economy/sources";
import { customClaims, pastimeOf, wayOf } from "@/rpg/customs/index";
import { getState, updateState } from "@/rpg/store";

// The custom frame (docs/design/m3b-customs.md 1; milestone 3, step 3.8): what the three founding customs share.
// Which custom is open, the finish (pay, record, fact), the object's sheet on a phone and card on a computer, and the
// custodian's Order of Proceedings (the customs canvas, JudgBrief).

// --- Which custom is open (one at a time) ---
let open = null; // { province, chapter, day }
const listeners = new Set();
export function openCustom(province, { chapter = false } = {}) {
  open = { province, chapter: Boolean(chapter), day: dayKey() };
  for (const listener of listeners) listener();
}
export function closeCustom() {
  open = null;
  for (const listener of listeners) listener();
}

// A custom's object going away by any road (Back, another page) closes it, so it does not reopen on the next visit
// (review, 3.8). For the object's own mount effect: `useEffect(() => closeOnLeave(province), [])`. The scene may remount
// the object while it stays open (its overlay re-rendered), so it closes only if no copy is back by the next tick.
const alive = new Map();
export function closeOnLeave(province) {
  alive.set(province, (alive.get(province) || 0) + 1);
  return () => {
    alive.set(province, (alive.get(province) || 1) - 1);
    setTimeout(() => {
      if (!alive.get(province) && open?.province === province) closeCustom();
    }, 0);
  };
}

export function useOpenCustom() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => null
  );
}

// Pay, record and report a finish: the day claims by how it went, the record's outcome, the fact. `extra` and `call`
// are the custom's own (the record's rules); `feud` the Fondant chapter's ranking. Returns { paid, topped, isNew }.
export function finishCustom({ province, outcome, extra = 0, call = 0, feud = null, chapter = false }) {
  const day = dayKey();
  const way = wayOf(province, outcome);
  let paid = 0;
  let wrote = [];
  const before = getSave();
  const after = updateSave((save) =>
    customClaims(province, way, { base: CUSTOM_PAY.charmingly, fine: CUSTOM_PAY.beautifully - CUSTOM_PAY.charmingly }).reduce((next, [source, coins]) => {
      const after = withDayClaim(next, source, day, coins);
      if (after !== next) {
        paid += coins;
        wrote = [...wrote, source];
      }
      return after;
    }, save)
  );
  // Nothing was kept (a newer save elsewhere froze this one): nothing was paid, so the card must not say so.
  if (after === before) {
    paid = 0;
    wrote = [];
  }
  const isNew = !(getState().customs?.[province]?.seen || []).includes(outcome);
  updateState((record) => withCustomFinish(record, { province, outcome, day, extra, call }));
  reportFact("pastime.finished", { pastime: pastimeOf(province), outcome, ...(feud ? { feud } : {}), ...(chapter ? { chapter: true } : {}) });
  return { paid, topped: paid > 0 && !wrote.some((source) => !source.endsWith("_fine")), isNew };
}

// The fee's line on the end card: paid, topped up, or today's already paid.
export function feeLine(end, { fee, again }, lang) {
  if (end.paid === 0) return tf("customFeePaid", lang, { again: t(again, lang) });
  return end.topped ? tf("customFeeTopped", lang, { fee: t(fee, lang), coins: end.paid }) : tf("customFee", lang, { fee: t(fee, lang), coins: end.paid });
}

// Whether a custom has been finished at least once (until then its start gives the Order of Proceedings first).
export const playedBefore = (state, province) => (state?.customs?.[province]?.n || 0) > 0;

// The object over the place: a bottom sheet on a phone (the object scrolls, the keys stay put), a landscape card on a
// computer (DeskCard, C17). `left`: the object; `right`: the custodian's words and the keys.
export function CustomShell({ wide, title, where, onClose, left, right, lang, testid, maxHeight = "72dvh" }) {
  if (wide) {
    return <DeskCard title={title} onClose={onClose} lang={lang} testid={testid} left={left} right={<div className="flex flex-1 flex-col gap-4 pr-12">{right}</div>} />;
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} data-testid={testid} className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-w-[560px] flex-col gap-3 rounded-t-[28px] bg-paper px-4 pb-5 pt-4 text-ink shadow-sheet outline-none" style={{ maxHeight }}>
          <div className="flex items-center gap-3">
            <Dialog.Close aria-label={t("customLeave", lang)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-lip">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
            <div className="flex min-w-0 flex-col">
              <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{where}</span>
              <Dialog.Title className="m-0 font-display text-[20px] font-bold leading-tight">{title}</Dialog.Title>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{left}</div>
          {right}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The custodian's Order of Proceedings: why you are here (dropped in the chapter, whose scene card says it), three
// numbered steps, and the promise that nothing fails. `steps`: [[head key, body key], ...].
export function OrderOfProceedings({ why, steps, promise, lang, className }) {
  return (
    <div data-testid="custom-brief" className={cn("flex flex-col gap-2.5 text-ink", className)}>
      {why && <p className="m-0 text-read font-bold leading-snug">{why}</p>}
      <div className={cn("flex flex-col gap-2", why && "border-t-2 border-dashed pt-2.5")} style={{ borderColor: "#CDBFA0" }}>
        <h3 className="m-0 text-center font-news text-name font-extrabold italic">{t("customOrder", lang)}</h3>
        <ol className="m-0 grid list-none gap-2 p-0">
          {steps.map(([head, body], i) => (
            <li key={head} className="grid grid-cols-[30px_1fr] items-start gap-2.5">
              <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-gold font-display text-[14px] font-bold">
                {i + 1}
              </span>
              <span className="text-note leading-snug">
                <b>{t(head, lang)}</b> {t(body, lang)}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="m-0 text-center font-news text-read italic leading-snug text-dim">{t(promise, lang)}</p>
    </div>
  );
}

// The How it works key on a custom's object.
export function HowKey({ onClick, lang }) {
  return (
    <button type="button" onClick={onClick} data-testid="custom-how" className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-1 text-[14px] font-extrabold">
      <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-paper font-news text-speech italic">
        i
      </span>
      {t("customHow", lang)}
    </button>
  );
}
