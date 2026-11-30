import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, LocateFixed, RotateCw, X } from "lucide-react";
import { Spinner } from "@/components/game/ui";
import { localHour } from "@/lib/clock";
import { keepGardenPostcard } from "@/lib/garden-postcards";
import { t, tf } from "@/lib/i18n";
import { POSTCARD_PICTURE, composePostcard, sendPostcard } from "@/lib/postcard";
import { cn } from "@/lib/utils";
import { captionFor } from "@/rpg/caption";
import { DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";

// Photo at the cottage (docs/home.md 4.3): everything but the garden hides, drag and pinch to frame, the light can be
// borrowed for the shot (golden hour, night), the citizen can step out of the picture, and the shutter makes a
// postcard in the ace postcard's frame (src/lib/postcard.js) with a dealt caption (src/rpg/caption.js). It is saved
// on the device at once (src/lib/garden-postcards.js) and shown in the passport's Postcards.
//
// `engine` the home engine; `borrowed` a ref the screen reads before it puts its own hour back on the light;
// `moment()` what the caption is dealt from ({ phase, weather, visitor, enormous }); `title` the postcard's greeting
// (a tour's is the friend's garden); `onSendTour` opens Send a tour (none on a tour); `onLeave` back to the garden.

const LIGHTS = [
  ["now", "photoLightNow", null],
  ["golden", "photoLightGolden", 17],
  ["night", "photoLightNight", 22],
];

function signature(name, lang, date) {
  return `${name || t("tourAnon", lang)} · ${date}`;
}

// `covered`: Send a tour is open over the postcard (on a computer the postcard steps aside until it closes).
export default function Photo({ engine, borrowed, moment, title, stampWord, name, onSendTour, onLeave, lang, reducedMotion = false, covered = false }) {
  const [light, setLight] = useState("now");
  const [meIn, setMeIn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState(null); // { blob, url, kept, title }
  const dockRef = useRef(null);
  const [clear, setClear] = useState({ top: 88, bottom: 240 });
  const wide = useWideScreen();

  // The garden is framed between the bar at the top and the controls at the foot.
  useEffect(() => {
    const dock = dockRef.current;
    if (!engine || !dock) return undefined;
    const fit = () => {
      const bottom = dock.offsetHeight + 16;
      setClear({ top: 88, bottom });
      engine.setInsets(88, bottom, 0);
    };
    fit();
    if (typeof ResizeObserver !== "function") return undefined;
    const watch = new ResizeObserver(fit);
    watch.observe(dock);
    return () => watch.disconnect();
  }, [engine, card]);

  // Borrowed light, and the citizen in or out of the picture; both put back on leaving.
  useEffect(() => {
    const hour = LIGHTS.find(([id]) => id === light)?.[2];
    borrowed.current = hour != null;
    engine?.setHour(hour != null ? hour : localHour());
  }, [engine, light, borrowed]);
  useEffect(() => {
    engine?.setCitizenShown(meIn);
  }, [engine, meIn]);
  useEffect(
    () => () => {
      borrowed.current = false;
      engine?.setHour(localHour());
      engine?.setCitizenShown(true);
    },
    [engine, borrowed]
  );
  useEffect(
    () => () => {
      if (card?.url) URL.revokeObjectURL(card.url);
      if (card?.picture) URL.revokeObjectURL(card.picture);
    },
    [card]
  );

  const shoot = async () => {
    if (!engine || busy) return;
    setBusy(true);
    try {
      const picture = await engine.capture(POSTCARD_PICTURE);
      if (!picture) throw new Error("no picture");
      const now = new Date();
      const at = moment();
      const dealt = captionFor({ ...at, seed: now.getTime() });
      const plant = dealt.vars.plant ? t(`plant_${dealt.vars.plant}`, lang).toLowerCase() : "";
      const caption = tf(dealt.caption, lang, { name: dealt.vars.name, plant });
      const greeting = title || t(dealt.title, lang);
      const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase();
      const blob = await composePostcard(picture, {
        greeting,
        message: caption,
        signature: signature(name, lang, date),
        stampWord: stampWord || t("photoStamp", lang),
        stampLine: t("photoStampLine", lang),
        postage: "house",
      });
      if (!blob) throw new Error("no card");
      const kept = await keepGardenPostcard(blob, { title: t(dealt.short, lang), caption });
      setCard({ blob, url: URL.createObjectURL(blob), picture: URL.createObjectURL(picture), kept: Boolean(kept), title: greeting, caption });
    } catch {
      toast(t("photoFailed", lang));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!card) return;
    const outcome = await sendPostcard(card.blob, { title: card.title, text: t("photoShareText", lang), url: typeof window !== "undefined" ? window.location.origin : "", filename: "puttlandia-garden.jpg" });
    if (outcome === "saved") toast(t("postcardSaved", lang));
    else if (outcome === "failed") toast(t("photoSendFailed", lang));
  };

  // On a computer (C17, approved 2026-11-16): the postcard on the left, what became of it and the keys on a panel beside.
  if (card && wide) {
    if (covered) return null;
    return (
      <DeskPanel
        onClose={() => setCard(null)}
        title={tf("photoPicture", lang, { title: card.title })}
        lang={lang}
        testid="photo-card"
        panelWidth={380}
        left={<img src={card.url} alt={tf("photoPicture", lang, { title: card.title })} className="w-full max-w-[520px] rounded-tile shadow-paper" style={{ transform: "rotate(-2deg)" }} />}
        panel={
          <>
            <DeskPanelHead title={card.kept ? t("photoSaved", lang) : t("photoNotSaved", lang)} />
            <div className="mt-2 flex flex-col gap-3">
              <button type="button" data-autofocus onClick={send} className="btn btn-primary">
                {t("photoSend", lang)}
              </button>
              {onSendTour && (
                <button type="button" onClick={() => onSendTour(card.picture)} className="btn btn-secondary">
                  {t("photoSendTour", lang)}
                </button>
              )}
              <button type="button" onClick={() => setCard(null)} className="h-11 text-read font-extrabold text-ink underline underline-offset-4">
                {t("photoAnother", lang)}
              </button>
            </div>
          </>
        }
      />
    );
  }
  if (card) {
    return (
      <div className="fixed inset-0 z-sign flex flex-col items-center gap-5 overflow-y-auto bg-ink/60 px-6 pb-8 pt-7 safe-bottom">
        <p role="status" className="flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-read font-extrabold text-ink shadow-lip">
          {card.kept ? t("photoSaved", lang) : t("photoNotSaved", lang)}
        </p>
        <img
          src={card.url}
          alt={tf("photoPicture", lang, { title: card.title })}
          className={cn("w-full max-w-[330px] rounded-tile shadow-paper", !reducedMotion && "animate-pop-in")}
          style={{ transform: "rotate(-2deg)" }}
        />
        <div className="flex w-full max-w-[342px] flex-col gap-3">
          <button type="button" data-autofocus onClick={send} className="btn btn-primary">
            {t("photoSend", lang)}
          </button>
          {onSendTour && (
            <button type="button" onClick={() => onSendTour(card.picture)} className="btn btn-secondary">
              {t("photoSendTour", lang)}
            </button>
          )}
          <button type="button" onClick={() => setCard(null)} className="h-11 text-read font-extrabold text-paper underline underline-offset-4">
            {t("photoAnother", lang)}
          </button>
        </div>
      </div>
    );
  }

  // The frame: the postcard's picture, as large as fits in the clear part of the screen.
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 flex items-center justify-center" style={{ top: clear.top, bottom: clear.bottom }}>
        <div className="max-h-full w-full rounded-[12px] border-[3px] border-paper shadow-[0_0_0_9999px_rgb(var(--pl-ink)/0.35)]" style={{ aspectRatio: String(POSTCARD_PICTURE), maxWidth: `calc((100dvh - ${clear.top + clear.bottom}px) * ${POSTCARD_PICTURE})` }} />
      </div>

      <div className="pointer-events-none fixed inset-x-0 top-0 grid grid-cols-[48px_1fr_48px] items-center gap-2 px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <button type="button" onClick={onLeave} aria-label={t("photoLeave", lang)} title={t("photoLeave", lang)} className="btn btn-icon pointer-events-auto">
          <X aria-hidden="true" size={22} strokeWidth={3} />
        </button>
        <p className="justify-self-center rounded-full bg-paper px-3 py-1 text-note font-extrabold text-ink shadow-lip">{t("photoHint", lang)}</p>
        <button type="button" onClick={() => engine?.recenterCamera()} aria-label={t("homeRecenter", lang)} title={t("homeRecenter", lang)} className="btn btn-icon pointer-events-auto">
          <LocateFixed aria-hidden="true" size={22} strokeWidth={2.6} />
        </button>
      </div>

      {/* On a computer (C17, approved 2026-11-16) the keys sit in one row, so the frame keeps its height. */}
      <div ref={dockRef} className={cn("pointer-events-none fixed inset-x-0 bottom-0 mx-auto flex w-full gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))]", wide ? "max-w-none flex-row items-center justify-center gap-5 pb-8" : "max-w-md flex-col")}>
        <div className={cn("pointer-events-auto flex items-center justify-center rounded-control bg-paper p-2 shadow-lip", wide && "w-[380px]")}>
          <div role="radiogroup" aria-label={t("photoLight", lang)} className="flex w-full justify-between gap-1">
            {LIGHTS.map(([id, key]) => (
              <button key={id} type="button" role="radio" aria-checked={light === id} onClick={() => setLight(id)} className={cn("h-11 flex-1 whitespace-nowrap rounded-full px-2 text-note font-extrabold", light === id ? "bg-ink text-paper" : "text-ink")}>
                {t(key, lang)}
              </button>
            ))}
          </div>
        </div>
        <div className="pointer-events-auto flex items-center justify-center gap-5">
          <button type="button" role="switch" aria-checked={meIn} onClick={() => setMeIn((v) => !v)} className={cn("h-14 w-24 shrink-0 whitespace-nowrap rounded-full text-note font-extrabold shadow-lip", meIn ? "bg-tint-mint text-ink" : "bg-white text-dim")}>
            {t("photoMeIn", lang)}
          </button>
          <button type="button" onClick={shoot} disabled={busy} aria-label={t("photoShutter", lang)} title={t("photoShutter", lang)} className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-paper bg-gold shadow-lip-gold-sm disabled:opacity-70">
            {busy ? <Spinner /> : <Camera aria-hidden="true" size={34} strokeWidth={2.4} className="text-ink" />}
            {busy && <span className="sr-only">{t("photoDeveloping", lang)}</span>}
          </button>
          <button type="button" onClick={() => engine?.turnCamera(Math.PI / 4)} className="btn h-14 w-24 shrink-0 gap-1.5 rounded-full bg-white text-note font-extrabold shadow-lip">
            <RotateCw aria-hidden="true" size={20} strokeWidth={2.6} />
            {t("photoTurn", lang)}
          </button>
        </div>
      </div>
    </>
  );
}
