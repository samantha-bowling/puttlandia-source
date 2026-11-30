import { useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useNavigate } from "@tanstack/react-router";
import { Crest, Envelope, Postmark } from "@/components/game/post/paper";
import { SwitchRow } from "@/components/game/ui";
import { speak } from "@/dialogue/engine";
import { t } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { townKeepers } from "@/people/registry";
import { useSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { useSpokenLine } from "@/lib/voices";
import { dayKey, formatDate } from "@/lib/clock";
import { accept, decline, switchOff, switchOn } from "@/rpg/runtime";
import { updateState, useMinistryState } from "@/rpg/store";
import { DeskStage, useWideScreen } from "@/design/desk";

// The invitation, in the town's paper (docs/paper-look.md; the mockups are row 5 of the "Ministry Permits: second round"
// canvas). The letter is the Ministry's letterhead: print in Newsreader, the clerk's hand in Caveat, stamps thumped
// on at a slant. The keys under it are the game's own: paper is paper, keys are keys.
//
// One letter, opened from three places (the Post Office's pile, the clerk at the Records Office, Settings), drawn once
// by InvitationHost in the app's overlay slot so that it outlives the dialog it was opened from.

// --- Which letter is open ---

let shown = null; // { answer: null | "yes" | "no", onGo } while the letter is up
const listeners = new Set();
const setShown = (next) => {
  shown = next;
  for (const listener of [...listeners]) listener();
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Open the letter. `onGo(building)` walks the player to a building in Puttington, where the screen offers it.
export function openInvitation({ onGo } = {}) {
  setShown({ answer: null, onGo: onGo || null });
}

export function closeInvitation() {
  setShown(null);
}

// --- The letter ---

function Letterhead({ day, lang }) {
  return (
    <header className="flex items-center gap-2.5 border-b-2 border-ink pb-2.5">
      <Crest />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-news text-label font-extrabold uppercase leading-tight tracking-[0.08em]">{t("letterheadName", lang)}</span>
        <span className="font-news text-note italic">{t("inviteDept", lang)}</span>
      </div>
      {day && <span className="self-start font-news text-note italic">{longDate(day)}</span>}
    </header>
  );
}

// A day as the Ministry dates its letters ("10 November"), and as the Post Office's postmark strikes it ("10 NOV").
// The calendar is UTC (src/lib/clock.js), so the date is the same day everywhere.
const asDate = (day) => new Date(`${day}T12:00:00Z`);
const longDate = (day) => formatDate(asDate(day), { day: "numeric", month: "long" });
const shortDate = (day) => formatDate(asDate(day), { day: "numeric", month: "short" });

// A stamp thumped on at a slant: pink when the Ministry is pleased, grey when it has filed something.
function Thump({ tone, children }) {
  return (
    <p
      data-testid="invite-stamp"
      className={cn(
        "absolute right-4 top-[88px] -rotate-12 rounded-tile border-[3px] bg-letter/60 px-3 py-1.5 text-center font-display text-label font-bold uppercase leading-tight",
        tone === "yes" ? "border-pop-deep text-pop-deep" : "border-dim text-dim"
      )}
    >
      {children}
    </p>
  );
}

function Letter({ answer, day, lang }) {
  return (
    <article className="relative flex -rotate-1 flex-col gap-3 rounded-paper bg-letter px-5 pb-5 pt-[18px] text-ink shadow-paper-lift md:px-8 md:pt-6">
      <Letterhead day={day} lang={lang} />
      {answer ? (
        // Answered: the opening lines, and the stamp over them.
        <p className="font-news text-speech leading-[1.45] text-dim">
          {t("inviteDear", lang)} {t("inviteMatter", lang)}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 font-news text-speech leading-[1.45] md:text-label">
          <p>{t("inviteDear", lang)}</p>
          <p>{t("inviteMatter", lang)}</p>
          <p>{t("inviteBody", lang)}</p>
          <p>{t("inviteNoNeed", lang)}</p>
          <p>{t("inviteSignOff", lang)}</p>
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between md:gap-4">
        <div className="flex flex-col">
          <span className="font-hand text-[32px] font-bold leading-none text-pen">{t("inviteClerk", lang)}</span>
          {!answer && <span className="font-news text-note italic">{t("inviteOffice", lang)}</span>}
        </div>
        {!answer && <p className="mt-2 -rotate-1 font-hand text-head font-semibold leading-[1.15] text-pen md:mt-0 md:max-w-[230px] md:text-right">{t("invitePs", lang)}</p>}
      </div>
      {answer === "yes" && <Thump tone="yes">{t("inviteStampYes", lang)}</Thump>}
      {answer === "no" && <Thump tone="no">{t("inviteStampNo", lang)}</Thump>}
    </article>
  );
}

// The clerk: the Records Office's own keeper (src/game/town-layout.js), called the Clerk in the Ministry's business,
// saying a line through the one call for every line (`speak`, as an offer).
function clerkSays(key, lang) {
  const keeper = townKeepers().find((entry) => entry.key === "keeper:records");
  if (!keeper) return { id: "", name: t("inviteClerk", lang), text: t(key, lang) };
  const said = speak({ person: { ...keeper, displayName: t("inviteClerk", lang) }, tags: new Set(), offers: [{ id: key, to: keeper.key, key }], translate: (word) => t(word, lang) });
  return { id: keeper.id, name: said?.name || t("inviteClerk", lang), text: said?.text || t(key, lang) };
}

// The clerk, saying something: their face and a bubble, in the Clerk's even voice (src/lib/voices.js); the words show at once.
function Clerk({ line, lang }) {
  const said = clerkSays(line, lang);
  useSpokenLine(said.text, "keeper:records", { reveal: false });
  return (
    <div className="flex items-end gap-3">
      <span className="relative h-[76px] w-16 shrink-0 overflow-hidden rounded-tile bg-tint-lilac">
        {said.id && (
          <img
            src={`https://polyfork.dev/files/${said.id}/renders/hero.png`}
            alt={said.name}
            loading="lazy"
            className="h-full w-full object-cover"
            onError={(event) => (event.currentTarget.style.visibility = "hidden")}
          />
        )}
      </span>
      {/* voice: said by useSpokenLine(said.text) above */}
      <p className="flex flex-1 flex-col rounded-[18px_18px_18px_4px] bg-paper px-3.5 py-3 shadow-lip">
        <span className="font-display text-read font-bold text-pop-deep">{said.name}</span>
        <span className="text-speech font-bold leading-snug">{said.text}</span>
      </p>
    </div>
  );
}

// Drawn once, in the app's overlay slot: the letter, over a dimmed screen, and its keys.
export function InvitationHost() {
  const open = useSyncExternalStore(subscribe, () => shown, () => null);
  const { lang } = useSettings();
  const navigate = useNavigate();
  const state = useMinistryState();
  const answer = open?.answer || null;
  const wide = useWideScreen();

  const yes = () => {
    updateState((state) => accept(state));
    setShown({ ...open, answer: "yes" });
  };
  const no = () => {
    updateState((state) => decline(state));
    setShown({ ...open, answer: "no" });
  };
  const toRecords = () => {
    const onGo = open?.onGo;
    closeInvitation();
    if (onGo) onGo("records");
    else navigate({ to: "/town" });
  };

  // On a computer (C17, approved 2026-11-16): the letter up close, its keys underneath at the letter's width.
  if (wide) {
    return (
      <DeskStage
        open={Boolean(open)}
        onClose={closeInvitation}
        title={t("inviteEnvelope", lang)}
        lang={lang}
        testid="invitation"
        width={640}
        keys={
          <div className="flex items-end gap-4">
            {!answer && (
              <>
                <button type="button" onClick={no} className="btn btn-secondary mb-1 h-16 flex-1">
                  {t("inviteNo", lang)}
                </button>
                <button type="button" data-autofocus onClick={yes} className="btn btn-primary mb-1.5 flex-[1.6]">
                  {t("inviteYes", lang)}
                </button>
              </>
            )}
            {answer === "yes" && (
              <>
                <button type="button" onClick={closeInvitation} className="btn btn-secondary mb-1 h-16 flex-1">
                  {t("inviteLater", lang)}
                </button>
                <button type="button" data-autofocus onClick={toRecords} className="btn btn-primary mb-1.5 flex-[1.6]">
                  {t("inviteToRecords", lang)}
                </button>
              </>
            )}
            {answer === "no" && (
              <button type="button" data-autofocus onClick={closeInvitation} className="btn btn-secondary mb-1 h-16 flex-1">
                {t("close", lang)}
              </button>
            )}
          </div>
        }
      >
        <Letter answer={answer} day={state.invited || dayKey()} lang={lang} />
        {answer === "yes" && <Clerk line="inviteYesLine" lang={lang} />}
        {answer === "no" && (
          <p className="flex flex-col rounded-card bg-paper px-4 py-3.5">
            <span className="text-read font-extrabold leading-snug">{t("inviteNoLine", lang)}</span>
            <span className="text-note font-bold text-dim">{t("inviteNoSub", lang)}</span>
          </p>
        )}
      </DeskStage>
    );
  }
  return (
    <Dialog.Root open={Boolean(open)} onOpenChange={(next) => !next && closeInvitation()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          data-testid="invitation"
          onOpenAutoFocus={(event) => {
            const main = event.currentTarget?.querySelector?.("[data-autofocus]");
            if (main) {
              event.preventDefault();
              main.focus();
            }
          }}
          className="fixed inset-0 z-dialog flex flex-col items-center overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))] focus:outline-none md:justify-center"
        >
          <Dialog.Title className="sr-only">{t("inviteEnvelope", lang)}</Dialog.Title>
          <div className="flex w-full max-w-md animate-pop-in flex-col gap-5 md:max-w-[520px]">
            <Letter answer={answer} day={state.invited || dayKey()} lang={lang} />
            {answer === "yes" && <Clerk line="inviteYesLine" lang={lang} />}
            {answer === "no" && (
              <p className="flex flex-col rounded-card bg-paper px-4 py-3.5">
                <span className="text-read font-extrabold leading-snug">{t("inviteNoLine", lang)}</span>
                <span className="text-note font-bold text-dim">{t("inviteNoSub", lang)}</span>
              </p>
            )}
            <div className={cn("mt-auto flex flex-col gap-2.5", !answer && "md:flex-row-reverse md:items-end")}>
              {!answer && (
                <>
                  <button type="button" data-autofocus onClick={yes} className="btn btn-primary mb-1.5 md:flex-[1.6]">
                    {t("inviteYes", lang)}
                  </button>
                  <button type="button" onClick={no} className="btn btn-secondary mb-1 md:flex-1">
                    {t("inviteNo", lang)}
                  </button>
                </>
              )}
              {answer === "yes" && (
                <>
                  <button type="button" data-autofocus onClick={toRecords} className="btn btn-primary mb-1.5">
                    {t("inviteToRecords", lang)}
                  </button>
                  <button type="button" onClick={closeInvitation} className="btn btn-secondary mb-1">
                    {t("inviteLater", lang)}
                  </button>
                </>
              )}
              {answer === "no" && (
                <button type="button" data-autofocus onClick={closeInvitation} className="btn btn-secondary mb-1">
                  {t("close", lang)}
                </button>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// --- Where it is offered ---

// The Post Office (slot "post.letters"): the Ministry's envelope on the pile, addressed by hand. Tapping it opens the
// letter in place of the Post Office's dialog.
export function PostOfficeLetter({ onClose, onGo, lang }) {
  const save = useSave();
  const { invited } = useMinistryState();
  const name = renderName(save?.name);
  const open = () => {
    onClose?.();
    openInvitation({ onGo });
  };
  return (
    <button type="button" onClick={open} data-testid="invite-envelope" className="rotate-1 text-left">
      <Envelope>
        <span className="flex items-center gap-2">
          <Crest />
          <span className="font-news text-read font-extrabold uppercase tracking-[0.08em]">{t("letterheadName", lang)}</span>
        </span>
        <span className="flex items-end justify-between gap-3 pl-11">
          <span className="flex min-w-0 flex-col">
            <span className="font-news text-note italic">{t("inviteTo", lang)}</span>
            <span className="font-hand text-key font-bold leading-none text-pen [overflow-wrap:anywhere]">{name || t("inviteEnvelopeLine", lang)}</span>
          </span>
          <Postmark town={t("townName", lang)} day={invited ? shortDate(invited) : ""} />
        </span>
        <span className="flex items-center justify-between gap-2 border-t-[1.5px] border-dash pt-2">
          <span className="text-note font-bold text-dim">{t("inviteEnvelope", lang)}</span>
          <span className="text-read font-extrabold underline decoration-2 underline-offset-4">{t("inviteOpen", lang)}</span>
        </span>
      </Envelope>
    </button>
  );
}

// The Records Office's line in the town's key and under its name (slot "place.line.records", the owner, 2026-11-23):
// before the answer, that the Clerk has a matter (once the papers are stamped, when the Clerk can raise it); after a
// yes, that the office is the Ministry's. Text only: the screen sets it.
export function ClerkMatterLine({ lang }) {
  const settings = useSettings();
  return settings?.citizen ? t("recordsClerkMatter", lang) : null;
}
export function MinistryOfficeLine({ lang }) {
  return t("recordsMinistryLine", lang);
}

// The Records Office (slot "records.clerk", filled only while the player has not answered and drawn once their
// papers are stamped): the clerk raises the matter, with the letter on the counter.
export function RecordsClerk({ onClose, onGo, lang }) {
  const open = () => {
    onClose?.();
    openInvitation({ onGo });
  };
  return (
    <section aria-label={t("inviteEnvelope", lang)} data-testid="invite-clerk" className="flex flex-col gap-3">
      <Clerk line="inviteMatter" lang={lang} />
      <div className="ml-10 mr-2.5 flex rotate-2 items-center gap-2.5 rounded-paper bg-letter px-3.5 py-3 text-ink shadow-paper">
        <Crest />
        <span className="flex flex-col">
          <span className="eyebrow">{t("inviteOnCounter", lang)}</span>
          <span className="font-news text-read font-bold">{t("inviteOnCounterLine", lang)}</span>
        </span>
      </div>
      <button type="button" data-autofocus onClick={open} className="btn btn-primary mb-1.5">
        {t("inviteGoOn", lang)}
      </button>
      <button type="button" onClick={() => updateState((state) => decline(state))} className="btn btn-secondary mb-1">
        {t("inviteNo", lang)}
      </button>
    </section>
  );
}

// Settings (slot "settings.ministry", filled once the player has answered): "Take it up" for a player who said no,
// and the switch for one who said yes.
export function SettingsMinistry({ onClose, onGo, lang }) {
  const state = useMinistryState();
  if (state.optIn === "declined") {
    return (
      <section className="flex flex-col gap-1.5" data-testid="settings-ministry">
        <h2 className="eyebrow">{t("ministryGroup", lang)}</h2>
        <div className="surface flex flex-col gap-3 px-4 py-3">
          <span className="flex flex-col">
            <span className="text-read font-extrabold leading-tight">{t("ministryTitle", lang)}</span>
            <span className="text-xs font-bold leading-tight text-dim">{t("ministryNotTaken", lang)}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              openInvitation({ onGo });
            }}
            className="min-h-11 rounded-xl bg-tint-sand text-read font-extrabold text-ink"
          >
            {t("ministryTakeUp", lang)}
          </button>
        </div>
      </section>
    );
  }
  if (state.optIn !== "accepted" && state.optIn !== "off") return null;
  return (
    <section className="flex flex-col gap-1.5" data-testid="settings-ministry">
      <h2 className="eyebrow">{t("ministryGroup", lang)}</h2>
      <SwitchRow
        label={t("ministryTitle", lang)}
        hint={t("ministrySwitchSub", lang)}
        checked={state.optIn === "accepted"}
        onChange={(on) => updateState((current) => (on ? switchOn(current) : switchOff(current)))}
        compact
      />
    </section>
  );
}
