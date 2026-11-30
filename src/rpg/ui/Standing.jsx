import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useRouterState } from "@tanstack/react-router";
import { dayKey } from "@/lib/clock";
import { useDeviceReducedMotion } from "@/design/hooks";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { withStandingSeen } from "@/lib/ministry-record";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { useCurtainUp } from "@/lib/scene-hold";
import { crestOf } from "@/rpg/provinces/index";
import { isPlaying } from "@/rpg/runtime";
import { STANDING_STEPS, freeholderBrings, standings } from "@/rpg/standing";
import { updateState, useMinistryState } from "@/rpg/store";
import Crest from "@/rpg/ui/Crest";
import { useLayerProvinces } from "@/rpg/ui/world-read";
import LiveLandmark from "@/rpg/ui/LiveLandmark";
import { setStampOpen, useStampOpen } from "@/rpg/ui/Moments";
import { COLOR } from "@/design/tokens";

// Standing's moment (docs/design/m3a-ground.md 4.3, milestone 3 step 3.6; the canvas, ProvStanding): when a province
// counts the player a step higher, the visa page comes up, the crest's next quarter is painted in with a brush's
// swish, and the step's stamp lands in the province's tincture, with one line on what the step brings. Once a step,
// the first time the player is somewhere quiet (never mid-hole), and the day goes in the record for the civic roll.
// A device new to the record takes what it already has as seen, quietly, so nobody is greeted by a pile of stamps.

const QUIET = /^\/(play|builder|surveyor|login|register|mfa|forgot-password|reset-password)/;
// Freedom draws a model of its own, so it waits for a screen whose 3D scene holds still for it (the map and the town
// read the hold; the passport has none). Never over a district, the home, the garage or the main menu's live scene.
const FREEDOM_PLACES = /^\/(world|town|passport)\/?$/;
const BRINGS = { 1: "provBrings_regular", 2: "provBrings_local", 3: "provBrings_freeholder", 4: "provBrings_freedom" };

// What is new: the first province (in the map's order) at a step above every step its record has seen, and that step
// (a province two steps up at once lands its top step only; the steps between are marked seen with it).
export function nextStanding(provinces, now, seen) {
  for (const province of provinces) {
    const step = now[province.id]?.step || 0;
    const had = Object.keys(seen?.[province.id] || {}).map(Number);
    const top = had.length ? Math.max(...had) : -1;
    if (step > Math.max(0, top)) return { province, step };
  }
  return null;
}

export function StandingMoment() {
  const { lang } = useSettings();
  const state = useMinistryState();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const stamping = useStampOpen();
  const curtain = useCurtainUp();
  const [landing, setLanding] = useState(null);
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(useSettings()?.calmCamera) || reduced;
  const mine = useRef(false);
  // Gone with a moment up (the layer switched off, say): the stamp desk is let go.
  useEffect(
    () => () => {
      if (mine.current) setStampOpen(false);
    },
    []
  );

  const provinces = useLayerProvinces();
  const now = useMemo(() => (state?.ledger ? standings(state.ledger, provinces) : {}), [state, provinces]);

  useEffect(() => {
    if (landing || stamping || curtain || QUIET.test(path) || !isPlaying(state)) return;
    const today = dayKey();
    // First time on this record: what is already there is taken as seen.
    if (!state.standingAt) {
      updateState((record) => provinces.reduce((r, p) => withStandingSeen(r, p.id, now[p.id]?.step || 0, today), { ...record, standingAt: {} }));
      return;
    }
    const next = nextStanding(provinces, now, state.standingAt);
    if (!next) return;
    if (next.step === STANDING_STEPS.length - 1 && !FREEDOM_PLACES.test(path)) return;
    mine.current = true;
    setStampOpen(true);
    setLanding({ ...next, day: today });
    // Freedom's stamp comes down after its landmark has turned (FreedomMoment).
    if (next.step < STANDING_STEPS.length - 1) {
      soundFX.playPaper("stamp");
      buzz(BUZZ.stamp);
    }
  }, [landing, stamping, curtain, path, state, provinces, now]);

  if (!landing) return null;
  const { province, step, day } = landing;
  const crest = crestOf(province.id, province.colors);
  const stepName = t(`provStanding_${STANDING_STEPS[step]}`, lang);
  const close = () => {
    updateState((record) => withStandingSeen(record, province.id, step, day));
    setLanding(null);
    mine.current = false;
    setStampOpen(false);
  };
  if (step === STANDING_STEPS.length - 1) return <FreedomMoment province={province} crest={crest} day={day} calm={calm} lang={lang} close={close} />;
  const date = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).toUpperCase();
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby="standing-line" data-testid="moment-standing" className="fixed inset-x-3 top-1/2 z-dialog mx-auto flex max-w-[420px] -translate-y-1/2 flex-col gap-4 outline-none">
          <article
            className="relative flex flex-col rounded-[10px] p-4"
            style={{ background: "#EEF3FB", backgroundImage: "repeating-linear-gradient(0deg, transparent 0 22px, rgba(42,63,143,0.08) 22px 23px)", boxShadow: "0 14px 30px rgba(15,12,40,0.45)" }}
          >
            <Dialog.Title className="font-news text-fine font-extrabold uppercase tracking-[0.13em] text-pen">{t("provVisas", lang)}</Dialog.Title>
            <div className="mt-4 flex justify-center">
              <Crest crest={crest} step={step} name={province.name} size={140} lang={lang} painting={calm ? -1 : step - 1} />
            </div>
            <span
              role="img"
              aria-label={tf("provStampLabel", lang, { step: stepName, province: province.name })}
              className={`absolute right-4 top-[56%] -rotate-[10deg] border-[5px] px-3.5 py-1.5 text-center font-news text-[26px] font-extrabold uppercase leading-none tracking-[0.08em] ${calm ? "" : "ace-stamp"}`}
              style={{ borderColor: crest.tincture, color: crest.tincture }}
            >
              {stepName.split(" ")[0]}
              <span className="block text-[11px] tracking-[0.06em]">
                {province.name} · {date}
              </span>
            </span>
            <p className="mt-20 text-center font-news text-[21px] font-extrabold italic leading-snug">{tf("provStepLine", lang, { province: province.name, step: stepName })}</p>
          </article>
          <p id="standing-line" className="rounded-card bg-paper px-4 py-3 text-center text-read font-bold leading-snug text-ink shadow-lip">
            {t(step === 3 ? freeholderBrings(province.id) : BRINGS[step], lang)}
          </p>
          <Dialog.Close className="btn btn-primary mb-1" data-autofocus>
            {t("provSplendid", lang)}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Freedom of the Province (the canvas, ProvFreedom): the rarest step gets the 3D moment. The province's landmark turns
// once on a lit plinth above the full crest, then the stamp comes down. The map or the town behind holds still while it
// turns (LiveLandmark). With no model (no CDN, no WebGL), the crest stands on the plinth instead and the stamp comes at
// once.
const FREEDOM_LINE = { "fondant-hills": "provFreedomTurn_fondant", "windmill-canton": "provFreedomTurn_canton", "pink-beak-atoll": "provFreedomTurn_atoll", "lunar-dairy": "provFreedomTurn_dairy" };

function FreedomMoment({ province, crest, day, calm, lang, close }) {
  const [turned, setTurned] = useState(false);
  // The stage is drawn at 320 px and shrinks to fit a narrower screen.
  const fit = typeof window === "undefined" ? 1 : Math.min(1, (window.innerWidth - 24) / 320);
  const stamp = () => {
    setTurned(true);
    soundFX.playPaper("stamp");
    buzz(BUZZ.stamp);
  };
  const date = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).toUpperCase();
  const stepName = t("provStanding_freedom", lang);
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "rgba(31,27,77,0.9)" }} />
        <Dialog.Content aria-describedby="freedom-line" data-testid="moment-freedom" className="fixed inset-x-3 top-1/2 z-dialog mx-auto flex max-w-[420px] -translate-y-1/2 flex-col items-center gap-3 text-center outline-none">
          <span className="text-fine font-extrabold uppercase tracking-[0.08em]" style={{ color: COLOR.tint.sky }}>
            {province.name}
          </span>
          <Dialog.Title className="m-0 font-display text-page font-bold leading-tight text-paper">{stepName}</Dialog.Title>
          <div className="relative h-[300px] w-[320px] origin-top" style={{ transform: `scale(${fit})`, marginBottom: -300 * (1 - fit) }}>
            <span aria-hidden="true" className="absolute left-[90px] top-0 h-[270px] w-[140px]" style={{ background: "rgba(255,248,231,0.2)", clipPath: "polygon(35% 0, 65% 0, 100% 100%, 0 100%)" }} />
            <span aria-hidden="true" className="absolute bottom-[10px] left-[50px] h-11 w-[220px] rounded-[50%]" style={{ background: COLOR.tint.butter, boxShadow: `0 8px 0 ${COLOR.goldLip}` }} />
            <span className="absolute bottom-[32px] left-[10px]">
              <LiveLandmark provinceId={province.id} width={300} height={250} calm={calm} onTurned={stamp} fallback={<Crest crest={crest} step={4} name={province.name} size={150} lang={lang} />} />
            </span>
            <span className="absolute -right-1 bottom-[30px]">
              <Crest crest={crest} step={4} name={province.name} size={92} lang={lang} />
            </span>
            {turned && (
              <span
                role="img"
                aria-label={tf("provStampLabel", lang, { step: stepName, province: province.name })}
                className={`absolute left-0 top-6 -rotate-[10deg] border-[5px] bg-paper/90 px-3 py-1.5 font-news text-head font-extrabold uppercase leading-none tracking-[0.08em] ${calm ? "" : "ace-stamp"}`}
                style={{ borderColor: crest.tincture, color: crest.tincture }}
                data-testid="freedom-stamp"
              >
                {t("provFreedomStamp", lang)}
                <span className="block text-[11px] tracking-[0.06em]">
                  {province.name} · {date}
                </span>
              </span>
            )}
          </div>
          <p id="freedom-line" className="m-0 w-full rounded-card bg-paper px-4 py-3 text-read font-bold leading-snug text-ink shadow-lip">
            {t(FREEDOM_LINE[province.id] || "provFreedomTurn", lang)} {tf("provFreedomOwn", lang, { province: province.name })}
          </p>
          <Dialog.Close className="btn btn-primary mt-1 w-full" data-autofocus>
            {t("provSplendid", lang)}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// On the passport's visa page: a full-colour seal for each province that has granted the Freedom (the crest, all four
// quarters, the crown and the ribbon). Nothing until the first.
export function FreedomSeals({ lang }) {
  const state = useMinistryState();
  const provinces = useLayerProvinces();
  const free = useMemo(() => {
    if (!isPlaying(state) || !state?.ledger) return [];
    const now = standings(state.ledger, provinces);
    return provinces.filter((p) => (now[p.id]?.step || 0) === STANDING_STEPS.length - 1);
  }, [state, provinces]);
  if (!free.length) return null;
  return (
    <div className="mt-3 border-t border-dashed pt-3" style={{ borderColor: COLOR.dash }} data-testid="freedom-seals">
      <p className="m-0 mb-1.5 font-news text-label font-extrabold uppercase tracking-[0.18em]" style={{ color: "#1B2F5E" }}>
        {t("provFreedomSeals", lang)}
      </p>
      <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
        {free.map((province) => (
          <li key={province.id}>
            <Crest crest={crestOf(province.id, province.colors)} step={STANDING_STEPS.length - 1} name={province.name} size={96} lang={lang} />
          </li>
        ))}
      </ul>
    </div>
  );
}
