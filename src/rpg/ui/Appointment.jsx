// The Crown's Letters of Appointment (docs/design/m4-volume-one.md 8.2; the canvas's FinAppoint): sent by the finale's
// mark, waiting at the Post Office until filed. The promotion letter's look and fanfare (src/rpg/ui/Promotion.jsx): it
// comes sealed in wax, opens on the appointment with the Clerk's compliments slip clipped to it, and filing presses
// the appointment into the passport.
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { focusMainAction } from "@/components/game/ui";
import { TYPE } from "@/components/game/passport/Booklet";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { getSave, usePageStopped } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useDeviceReducedMotion } from "@/design/hooks";
import { DeskCard, useWideScreen } from "@/design/desk";
import { APPOINTMENT_ID, appointmentWaiting } from "@/rpg/afterwards";
import { readLetter } from "@/rpg/letters";
import { updateState, useMinistryState } from "@/rpg/store";
import { trackOf } from "@/rpg/tracks";
import { FiledLine, PassportBeside, SealedLetter } from "@/rpg/ui/Promotion";
import { COLOR, VAR } from "@/design/tokens";

// The Crown's letters are read on their own: a full scrim of ink, nothing of the Post Office showing through
// (mobile review R11). Ink's variable, so high contrast reaches it.
const FULL_SCRIM = Object.freeze({ background: VAR.ink });
import { pileIntoView } from "@/rpg/ui/pile";

const SEPIA = "#6B4A2B";
const PEN = COLOR.pen;

// On the pile: the Crown's envelope, above everything else, until it is filed.
export function PostOfficeAppointment({ onClose, lang }) {
  const state = useMinistryState();
  const waiting = appointmentWaiting(state);
  const [open, setOpen] = useState(false);
  const top = useRef(null);
  useEffect(() => {
    if (waiting) pileIntoView(top.current);
  }, [waiting]);
  if (!waiting && !open) return null;
  return (
    <section ref={top} aria-label={t("promoLetterFor", lang)} data-testid="post-appointment" className="flex scroll-mt-4 flex-col gap-3">
      <p className="text-read font-extrabold leading-snug">{t("promoLetterFor", lang)}</p>
      <button
        type="button"
        data-autofocus
        data-testid="appointment-envelope"
        onClick={() => {
          soundFX.playPaper("rustle");
          setOpen(true);
        }}
        className="relative w-full rounded-[10px] border-2 border-ink bg-[#F3EBD3] text-left shadow-[0_4px_0_#D8CDB2]"
      >
        <span className="flex min-h-16 items-center gap-3 rounded-[8px] bg-paper px-3.5 py-3">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-fine font-extrabold uppercase tracking-[0.08em]" style={{ ...TYPE, color: SEPIA }}>
              {t("promoEnvelope", lang)}
            </span>
            <span className="font-news text-speech font-extrabold leading-tight">{t("apptHeading", lang)}</span>
          </span>
          <span aria-hidden="true" className="h-10 w-10 shrink-0 rounded-full" style={{ background: "#B8233F", boxShadow: "inset 0 -3px 0 #8E1530" }} />
        </span>
        {!open && <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full bg-pop ring-[3px] ring-white" />}
      </button>
      {open && (
        <AppointmentLetter
          state={state}
          onClose={() => setOpen(false)}
          onFiled={() => {
            setOpen(false);
            onClose?.();
          }}
          lang={lang}
        />
      )}
    </section>
  );
}

export function AppointmentLetter({ state, onClose, onFiled, lang }) {
  const wide = useWideScreen();
  const { calmCamera } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const [phase, setPhase] = useState(calm ? "open" : "sealed");
  const frozen = usePageStopped();
  const name = renderName(getSave()?.name) || null;
  const grade = state?.ledger ? trackOf(state.ledger, "grade").step : 1;
  const passport = { grade };
  const breakSeal = () => {
    soundFX.playPaper("crimp");
    soundFX.playFanfare();
    buzz(BUZZ.tear);
    setPhase("open");
  };
  const file = () => {
    soundFX.playPaper("stamp");
    updateState((s) => readLetter(s, APPOINTMENT_ID));
    setPhase("filed");
  };
  const done = () => onFiled?.();
  const filedLine = <FiledLine letter={passport} words={t("apptTitle", lang)} lang={lang} />;
  const main =
    phase === "sealed" ? (
      <SealedLetter name={name} office="apptHeading" lang={lang} />
    ) : phase === "filed" ? (
      wide ? (
        <div className="flex flex-col gap-4">
          {filedLine}
          <AppointmentPaper name={name} lang={lang} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <PassportBeside state={state} letter={passport} name={name} pressed={!calm} appointment lang={lang} />
          {filedLine}
        </div>
      )
    ) : (
      <AppointmentPaper name={name} lang={lang} />
    );
  const key =
    phase === "sealed" ? (
      <button type="button" data-autofocus data-testid="appointment-break" onClick={breakSeal} className="btn btn-primary w-full">
        {t("promoBreakSeal", lang)}
      </button>
    ) : phase === "filed" ? (
      <button type="button" data-autofocus data-testid="appointment-done" onClick={done} className="btn btn-primary w-full">
        {t("promoFiledDone", lang)}
      </button>
    ) : (
      <button type="button" data-autofocus data-testid="appointment-file" onClick={file} className="btn btn-primary w-full">
        {t("apptFile", lang)}
      </button>
    );
  const title = t("apptHeading", lang);
  if (wide) {
    return (
      <DeskCard
        onClose={phase === "filed" ? done : onClose}
        title={title}
        lang={lang}
        testid="appointment-letter"
        scrimStyle={FULL_SCRIM}
        className="w-[min(1040px,94vw)] grid-cols-[minmax(300px,380px)_1fr]"
        left={<PassportBeside key={phase === "filed" ? "pressed" : "before"} state={state} letter={passport} name={name} pressed={phase === "filed" && !calm} appointment={phase === "filed"} lang={lang} />}
        right={
          <div className="flex flex-col gap-5 pt-14" data-phase={phase}>
            {main}
            {key}
          </div>
        }
      />
    );
  }
  return (
    <Dialog.Root open={!frozen} onOpenChange={(next) => !next && (phase === "filed" ? done() : onClose?.())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-dialog animate-fade-in" style={FULL_SCRIM} />
        <Dialog.Content data-testid="appointment-letter" data-phase={phase} aria-describedby={undefined} onOpenAutoFocus={focusMainAction} className="fixed inset-0 z-dialog flex flex-col gap-3 overflow-y-auto px-[max(14px,env(safe-area-inset-left))] pb-[max(18px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] focus:outline-none">
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-ink px-3 py-1.5 font-display text-note font-bold text-letter">{t("townPost", lang)}</span>
            <Dialog.Close aria-label={t("close", lang)} className="btn btn-icon flex-none">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          <div key={phase} className={cn("mx-auto my-auto w-full max-w-[420px]", !calm && "motion-safe:animate-pop-in")}>
            {main}
          </div>
          <div className="sticky bottom-0 mx-auto w-full max-w-[420px]">{key}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The appointment: the Crown's heading, the title, the body, the duties, the rule, the Clerk's slip clipped on, the seal.
function AppointmentPaper({ name, lang }) {
  return (
    <article aria-label={`${t("apptHeading", lang)}: ${t("apptTitle", lang)}`} className="relative flex flex-col gap-2.5 bg-letter px-5 pb-4 pt-5 text-ink" style={{ boxShadow: "0 4px 0 rgb(var(--pl-lip)), 0 14px 28px rgba(0,0,0,0.35)" }}>
      {["33%", "66%"].map((at) => (
        <span key={at} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t" style={{ top: at, borderColor: "rgba(107,74,43,0.13)" }} />
      ))}
      <div className="flex items-center gap-2.5">
        <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="#D8CDB2" strokeWidth="2.4">
          <path d="M17 3 29 8v8c0 8-5 13-12 15C10 29 5 24 5 16V8z" />
          <path d="M11 14l3 3 6-7" />
        </svg>
        <div className="flex flex-col">
          <span className="font-news text-fine font-extrabold uppercase tracking-[0.14em]" style={{ color: SEPIA }}>
            {t("promoHeading", lang)}
          </span>
          <span className="text-fine font-bold" style={{ ...TYPE, color: SEPIA }}>
            {t("apptHeading", lang)}
          </span>
        </div>
      </div>
      <h2 className="m-0 font-news text-[23px] font-extrabold uppercase leading-[1.08] tracking-[0.03em]">{t("apptTitle", lang)}</h2>
      <p className="m-0 font-news text-read leading-[1.45]">{name ? `${tf("apptTo", lang, { name })}.` : t("promoToBearer", lang)}</p>
      <p className="m-0 font-news text-read leading-[1.45]">{t("apptBody", lang)}</p>
      <p className="m-0 font-news text-read leading-[1.45]">{t("apptDuties", lang)}</p>
      <p className="m-0 font-news text-[14px] italic leading-[1.4] text-dim">{t("apptRule", lang)}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div role="note" aria-label={t("apptSlipLabel", lang)} className="relative w-[210px] -rotate-3 bg-tint-butter px-3 py-2.5 shadow-[0_2px_4px_rgba(0,0,0,0.2)]">
          <span aria-hidden="true" className="absolute -top-2.5 left-[90px] h-[26px] w-3 rounded-[6px] border-[3px] border-[#8E8A80]" />
          <span className="font-hand text-[18px] font-bold leading-[1.05]" style={{ color: PEN }}>
            {t("apptSlip", lang)}
          </span>
        </div>
        <span className="relative block h-[108px] w-[82px] shrink-0">
          <span aria-hidden="true" className="absolute left-[15px] top-[46px] h-[46px] w-[18px] rotate-[14deg] bg-pop-deep [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]" />
          <span aria-hidden="true" className="absolute right-[15px] top-[46px] h-[46px] w-[18px] -rotate-[14deg] bg-pop-deep [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]" />
          <span role="img" aria-label={t("apptSealLabel", lang)} className="absolute left-1.5 top-0 flex h-[70px] w-[70px] items-center justify-center rounded-full bg-gold shadow-[0_4px_0_theme(colors.gold.lip)]">
            <span className="flex h-[52px] w-[52px] flex-col items-center justify-center rounded-full border-2 border-gold-lip text-center font-display font-bold">
              <span className="text-[21px] leading-none">{t("apptSealVolume", lang)}</span>
              <span className="text-fine" style={TYPE}>
                {t("apptSealRealm", lang)}
              </span>
            </span>
          </span>
        </span>
      </div>
    </article>
  );
}
