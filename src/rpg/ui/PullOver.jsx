import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { getChosenCar } from "@/lib/garage";
import { weatherLabel, weatherOn } from "@/weather/weather";
import { timeOfDay } from "@/dialogue/engine";
import { DeskStage, useWideScreen } from "@/design/desk";
import { alongCompanion } from "@/rpg/companions/care";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { CAMPER, STILL_SPEED, camperCare, mayPullOver, momentOf } from "@/rpg/pastimes/pullover";
import { isPlaying } from "@/rpg/runtime";
import { getState, useMinistryState } from "@/rpg/store";
import { useSlot } from "@/lib/slots";
import { COLOR } from "@/design/tokens";
import { cn } from "@/lib/utils";

// Pulling over (slot "world.overlay"; reconciliation O2): the key once the car has stood still on the open road, and
// the quiet moment. The rules are src/rpg/pastimes/pullover.js.

const PINK = COLOR.popDeep;
const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };

// How many moments today, on this device (only so the next one has a different line).
let today = { day: "", n: 0 };

export function PullOver({ errands, near, looking, lang }) {
  const state = useMinistryState();
  const playing = isPlaying(state);
  const [offer, setOffer] = useState(false);
  const [moment, setMoment] = useState(null);
  const still = useRef({ since: null });
  const nearRef = useRef(near);
  nearRef.current = near;

  // Watching the car: still long enough, away from everything, driven by hand. A fare aboard pulls over too.
  useEffect(() => {
    if (!playing || !errands?.motion) return undefined;
    const id = setInterval(() => {
      const at = errands.motion();
      const now = performance.now();
      // (Not out in the boat: the car is only parked.)
      if (!at || at.afloat || at.speed > STILL_SPEED || at.auto) still.current.since = null;
      else if (still.current.since == null) still.current.since = now;
      const stillFor = still.current.since == null ? 0 : (now - still.current.since) / 1000;
      const ok = mayPullOver({ stillFor, near: nearRef.current, auto: Boolean(at?.auto) });
      setOffer((was) => (was === ok ? was : ok));
      // Driving off ends a moment.
      if (at && at.speed > 1.5) setMoment((was) => (was ? null : was));
    }, 250);
    return () => clearInterval(id);
  }, [playing, errands]);

  // Not while a moment of the map's is up (a parcel handed over, a passenger set down).
  const busy = useSlot("world.moment").length > 0;
  const wide = useWideScreen();
  if (!playing) return null;
  const open = () => {
    const day = dayKey();
    if (today.day !== day) today = { day, n: 0 };
    // A companion along is in the car even with a fare aboard (in the back): it is still there for the moment.
    const companion = alongCompanion(getState());
    const car = getChosenCar();
    const hour = new Date().getHours();
    const weather = weatherOn(day);
    const words = momentOf({ day, time: timeOfDay(hour), kind: weather.kind, n: today.n, companion: companion?.id || null, car });
    today.n += 1;
    // The camper's trait: once a day, the day's care for the companion along.
    let cared = false;
    if (companion) {
      let already = false;
      try {
        already = recentDays(getState().ledger, "companion.cared", companion.id).some(({ day: d }) => d === dayNumber(day));
      } catch {
        already = false;
      }
      const fact = camperCare({ car, companion: companion.id, caredToday: already });
      if (fact) {
        reportFact(fact.kind, fact.data);
        cared = true;
      }
    }
    buzz(BUZZ.pin);
    setMoment({ ...words, time: timeOfDay(hour), weather, name: companion?.name || "", camper: car === CAMPER ? words.camper : null, cared });
  };

  return (
    <>
      {offer && !busy && !moment && !looking && (
        // Beside the map's camera keys on the right, out of the way of the road ahead and the card: under them on a
        // computer, above them on a phone, where they sit in the thumb's reach over the card (the map sets
        // `--world-card-top`, and `--world-keys-clear` for how tall the camera keys stand, taller with a mouse's zoom keys;
        // src/routes/world.jsx).
        <div className={cn("pointer-events-none fixed right-3 z-hud flex justify-end", wide ? "top-[calc(max(0.75rem,env(safe-area-inset-top))+19rem)]" : "bottom-[calc(var(--world-card-top,0px)+var(--world-keys-clear,8.5rem))]")}>
          <button type="button" data-testid="pull-over" onClick={open} className="pointer-events-auto flex h-12 items-center gap-2 rounded-full bg-paper px-4 font-display text-speech font-bold text-ink shadow-[0_5px_0_rgba(31,27,77,0.25)]">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20 C 8 14, 10 10, 10 4" />
              <path d="M14 4 c0 6 2 10 6 16" />
              <circle cx="12" cy="13" r="1.6" fill="currentColor" />
            </svg>
            {t("pullKey", lang)}
          </button>
        </div>
      )}
      {moment && <Moment moment={moment} onClose={() => setMoment(null)} lang={lang} />}
    </>
  );
}

function Moment({ moment, onClose, lang }) {
  const wide = useWideScreen();
  const time = t(`pullTime_${moment.time}`, lang);
  const body = (
    <div className="flex flex-col gap-3.5">
      <span className="text-note font-extrabold uppercase tracking-[0.08em] text-dim">{tf("pullEyebrow", lang, { time, weather: t(weatherLabel(moment.weather), lang).toLowerCase() })}</span>
      <p className="m-0 text-[21px] leading-[1.35]" style={NEWS}>
        {t(moment.camper || moment.line, lang)}
      </p>
      {moment.pet && moment.name && (
        <p className="m-0 text-key font-bold leading-tight" style={{ ...HAND, color: COLOR.pen }}>
          {tf(moment.pet, lang, { name: moment.name })}
        </p>
      )}
      {moment.cared && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#FFE3EC] p-3">
          <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21 C 4 15, 2 11, 2 8 a5 5 0 0 1 10 -1 a5 5 0 0 1 10 1 c0 3 -2 7 -10 13 z" fill={PINK} />
          </svg>
          <span className="flex flex-col">
            <b className="text-read text-[#8A1C40]">{tf("pullCare", lang, { time })}</b>
            <span className="text-note font-bold text-dim">{t("pullCareNote", lang)}</span>
          </span>
        </div>
      )}
      <button type="button" data-main onClick={onClose} className="btn btn-primary">
        {t("pullBack", lang)}
      </button>
    </div>
  );
  if (wide)
    return (
      <DeskStage open onClose={onClose} title={t("pullKey", lang)} lang={lang} testid="pull-moment" width={460}>
        <section className="rounded-sheet bg-paper p-6">{body}</section>
      </DeskStage>
    );
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "linear-gradient(180deg, rgba(31,27,77,0.1), rgba(31,27,77,0.55))" }} />
        <Dialog.Content data-testid="pull-moment" aria-describedby={undefined} className="fixed inset-x-3 top-[max(5rem,env(safe-area-inset-top))] z-dialog mx-auto max-w-[440px] rounded-sheet bg-paper p-5 text-ink outline-none">
          <Dialog.Title className="sr-only">{t("pullKey", lang)}</Dialog.Title>
          {body}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
