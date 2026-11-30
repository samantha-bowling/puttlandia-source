import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { Clapperboard, MapPin } from "lucide-react";
import CitizenPortrait from "@/components/game/CitizenPortrait";
import LiveCitizen from "@/components/game/LiveCitizen";
import { Bunting } from "@/components/game/LoadingCurtain";
import { citizenById } from "@/game/citizens";
import { IntroInterlude, calmNow, introInvited, introPrimed, primeIntro, warmPlayer } from "@/components/game/intro/IntroHost";
import { ACT_NUMERALS, DRIVE_CARD_MS, firstRoundOf, interludeBeats } from "@/lib/first-round";
import { introWay } from "@/lib/intro";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { getSave } from "@/lib/player-store";
import { introSeenNow } from "@/lib/settings";
import { getWorldProgress } from "@/lib/world-store";

// THE INTRO FILM (src/lib/intro.js, docs/intro.md). `<FILM onDone={...} calm={calm} />` waits for the film, which is drawn
// full screen on the page by its own starter (`primeIntro`), and calls `onDone` when it has finished, been skipped or failed; the drive card follows it (src/lib/first-round.js
// `interludeBeats` says the order). Whether it plays is the film's own rule (`introWay`): once on a device, never by
// itself under Calm camera or reduced motion, where the drive card offers it as a key instead.
const FILM = IntroInterlude;

// The interlude between Act I (the entry hole and its papers) and Act II of the first round, drawn by the play screen
// over Act II while it loads behind (src/routes/play.jsx, `?interlude=1`): the film, once there is one, then the drive
// card. `onDone` is called once, when the last beat has finished or been skipped.
//   hole      Act II's hole once it is made (its title and par), or null while it is still being made
//   province  the province's short name
export default function FirstRoundInterlude({ hole = null, province, act = 2, onDone }) {
  const { lang, accessibility } = usePuttlandiaSession();
  const calm = Boolean(accessibility?.reducedMotion);
  // Decided once, as the interlude opens: a film already begun in the step that led here plays whatever else is true.
  // Otherwise it is for a new citizen on the way to Act II only (an address typed by anyone else gets the drive card),
  // and Calm camera is read here and now (`calmNow`), not from this screen's copy, which is not yet true while a page
  // loaded from the server is coming to life.
  // With no film already begun it is decided just after the first drawing, before anything is shown: a page loaded from
  // the server at this address must first draw what the server drew (the drive card), which knows none of this.
  const [way, setWay] = useState(() => (introPrimed() ? "play" : null));
  useLayoutEffect(() => {
    if (way !== null) return;
    const round = firstRoundOf(getSave(), getWorldProgress());
    setWay(round.active && round.nextAct === 2 ? introWay({ introSeen: introSeenNow(), calm: calm || calmNow() }) : "none");
  }, [way, calm]);
  // The player took the drive card's offer: the film, and then straight on. Remembered with the film itself, so it holds
  // if this screen is drawn afresh under it (the hole arriving).
  const [asked, setAsked] = useState(() => introInvited());
  const beats = interludeBeats({ film: way === "play" });
  const [at, setAt] = useState(0);
  const next = useCallback(() => setAt((n) => n + 1), []);
  useEffect(() => {
    if (at >= beats.length) onDone?.();
  }, [at, beats.length, onDone]);
  const beat = beats[at];
  const watch = useCallback(() => {
    // Begun inside the tap, so it may have sound.
    if (primeIntro({ invited: true })) setAsked(true);
  }, []);
  if (asked) return <FILM onDone={() => onDone?.()} lang={lang} calm={calm} invited />;
  if (beat === "film") return <FILM onDone={next} lang={lang} calm={calm} />;
  if (beat === "drive") return <DriveCard hole={hole} province={province} act={act} calm={calm} onDone={next} onWatch={way === "offer" ? watch : null} lang={lang} />;
  return null;
}

// The drive card (owner's mockup, 2026-11-28): "On the road to Fondant Hills", the hole's name and par, the player's
// citizen at the wheel, and the loading curtain's ball rolling its bar to the cup in DRIVE_CARD_MS. A tap, any key or Skip
// carries on at once; it carries on by itself when the ball is in. Under Calm camera or reduced motion nothing moves: the
// card stands still for the same time, and a tap still carries on.
// `onWatch`: the intro film is on offer (Calm camera, where it never plays by itself): a "Watch the intro" key under the
// card's own, and the card waits twice as long before carrying on, so there is time to choose. Going on is the default.
export function DriveCard({ hole, province, act, calm, onDone, onWatch = null, lang }) {
  const { save, settings } = usePuttlandiaSession();
  const name = renderName(save?.name) || t("passportGuestName", lang);
  const citizen = citizenById(settings?.citizen) ? settings.citizen : null;
  const [progress, setProgress] = useState(0);

  // Once only, however it ends.
  const [done, setDone] = useState(false);
  const finish = useCallback(() => setDone(true), []);
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  useEffect(() => {
    const started = Date.now();
    const timer = setTimeout(finish, onWatch ? DRIVE_CARD_MS * 2 : DRIVE_CARD_MS);
    // The ball's roll, a step every tenth of a second (the bar eases between steps). Nothing moves when calm.
    const roll = calm ? null : setInterval(() => setProgress(Math.min(1, (Date.now() - started) / DRIVE_CARD_MS)), 100);
    return () => {
      clearTimeout(timer);
      if (roll) clearInterval(roll);
    };
  }, [calm, finish, onWatch]);
  useEffect(() => {
    const onKey = (event) => {
      // With the film on offer, Enter and Space belong to whichever key has the focus.
      if (event.key === "Tab" || event.key === "Shift" || (onWatch && (event.key === "Enter" || event.key === " "))) return;
      finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, onWatch]);

  const numeral = ACT_NUMERALS[act] || String(act);
  const holeLine = hole ? tf("driveHole", lang, { act: numeral, hole: hole.title || hole.name, par: hole.par }) : tf("driveHoleWait", lang, { act: numeral });
  return (
    <div
      data-testid="drive-card"
      role="dialog"
      aria-modal="true"
      aria-label={tf("driveSpoken", lang, { province, name })}
      onClick={finish}
      className="fixed inset-0 z-cover flex cursor-pointer flex-col bg-paper text-ink"
    >
      <Bunting className="pointer-events-none absolute inset-x-0 top-0" />
      <div className="absolute right-4 top-[calc(max(1rem,env(safe-area-inset-top))+2.75rem)] z-hud">
        <button
          type="button"
          autoFocus
          data-testid="drive-skip"
          onClick={(event) => {
            event.stopPropagation();
            finish();
          }}
          className="btn btn-secondary h-11 px-5 text-read"
        >
          {t("driveSkip", lang)}
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-24 text-center short:gap-3 short:pt-20 md:gap-7">
        <div className="flex flex-col items-center gap-1">
          <p className="eyebrow flex items-center gap-1.5 md:text-note">
            <MapPin aria-hidden="true" size={15} strokeWidth={2.6} />
            {t("driveEyebrow", lang)}
          </p>
          <h1 className="font-display text-page font-bold leading-[1.1] short:text-title">{province}</h1>
          <p className="min-h-[1.4em] text-read font-bold text-dim md:text-label">{holeLine}</p>
        </div>

        {calm ? null : (
          <div className="curtain-block" role="progressbar" aria-label={t("loadingProgress", lang)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} style={{ "--p": progress }}>
            <div className="curtain-track" />
            <div className="curtain-fill" />
            <div className="curtain-ring" />
            <div className="curtain-cup" />
            <div className="curtain-move">
              <div className="curtain-ball">
                <div className="curtain-dimples">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            </div>
            <div className="curtain-pole" />
            <svg aria-hidden="true" className="curtain-flag" width="40" height="26" viewBox="0 0 40 26">
              <path d="M40 1 L2 13 L40 25 Z" className="fill-pop" />
            </svg>
          </div>
        )}

        <div className="flex w-full max-w-[340px] items-center gap-3 rounded-card bg-tint-mint py-2 pl-2 pr-4 text-left shadow-lip-mint md:max-w-[400px]">
          <span className="h-14 w-14 shrink-0 overflow-hidden rounded-tile bg-gradient-to-b from-photo-top to-photo-bottom">
            {citizen ? <LiveCitizen id={citizen} snapshot close backdrop="bg-transparent" className="h-full w-full" /> : <CitizenPortrait id="citizen" backdrop="bg-transparent" className="h-full w-full" />}
          </span>
          <p className="min-w-0 flex-1 font-display text-label font-bold leading-tight">{tf("driveWheel", lang, { name })}</p>
        </div>

        {onWatch && (
          <button
            type="button"
            data-testid="drive-intro"
            onPointerDown={warmPlayer}
            onFocus={warmPlayer}
            onClick={(event) => {
              event.stopPropagation();
              onWatch();
            }}
            className="btn btn-secondary gap-2"
          >
            <Clapperboard aria-hidden="true" size={20} strokeWidth={2.4} />
            {t("introWatch", lang)}
          </button>
        )}
      </div>
    </div>
  );
}
