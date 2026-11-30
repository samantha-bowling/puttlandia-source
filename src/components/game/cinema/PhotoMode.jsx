import { useEffect, useState } from "react";
import { Camera, Eye, EyeOff, RotateCcw, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { stageFor } from "@/lib/cinema";
import { isMinistryOn } from "@/lib/flags";
import { keepGardenPostcard } from "@/lib/garden-postcards";
import { POSTCARD_PICTURE, composePostcard, sendPostcard } from "@/lib/postcard";
import { soundFX } from "@/lib/sound";
import { t, tf } from "@/lib/i18n";

// Photo mode in Puttington and the districts (docs/cinema.md, moment 7): the HUD steps back, a postcard frame shows
// what the picture will hold, the player turns and zooms the view as always (drag, pinch, wheel), "Hide me" takes
// their citizen out of the picture, and the shutter makes a postcard in the ace postcard's frame (src/lib/postcard.js).
// Where the postcard goes (owner, 2026-11-27): with Ministry Permits on, into its postcards (the passport's Postcards,
// src/lib/garden-postcards.js, the store that is only written with the layer on); otherwise it is shared or saved
// straight away. Nothing new is stored. The garden keeps its own Photo at the cottage (src/rpg/ui/Photo.jsx).
//
// `engineRef` the town's or a district's engine (capture, hideCitizen); `place` the postcard's greeting; `name` the
// player's name for the signature; `screen` the stage ("town" or "district"); `onClose` back to walking.
// The box capturePicture crops from a canvas whose box on screen is `rect`: the largest `aspect` box in its middle, and
// the canvas's own box to clip the frame's shade to. PURE.
export function cropBox(rect, aspect) {
  let width = rect.width;
  let height = width / aspect;
  if (height > rect.height) {
    height = rect.height;
    width = height * aspect;
  }
  return {
    left: rect.left + (rect.width - width) / 2,
    top: rect.top + (rect.height - height) / 2,
    width,
    height,
    clipLeft: rect.left,
    clipTop: rect.top,
    clipWidth: rect.width,
    clipHeight: rect.height,
  };
}

export default function PhotoMode({ engineRef, place, name, screen, lang, onClose }) {
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState(null); // { blob, url, kept }

  // One moment at a time: photo mode holds the screen's stage while it is open.
  useEffect(() => {
    const release = stageFor(screen).claim("photo");
    if (!release) onClose();
    return () => release?.();
    // Once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    engineRef.current?.hideCitizen?.(hidden);
  }, [engineRef, hidden]);
  // The citizen stays put while a picture is framed: taps, keys and the stick walk nobody (the engine's holdWalk); a
  // drag, a pinch or the wheel still turn and zoom the view.
  useEffect(() => {
    engineRef.current?.holdWalk?.(true);
    return () => {
      engineRef.current?.holdWalk?.(false);
      engineRef.current?.hideCitizen?.(false);
    };
  }, [engineRef]);
  // The frame is drawn over the canvas exactly where capturePicture (src/game/framing.js) crops: the largest
  // POSTCARD_PICTURE box in the middle of the canvas, measured from the canvas itself.
  const [frame, setFrame] = useState(null);
  useEffect(() => {
    const canvas = engineRef.current?.canvas;
    if (!canvas) return undefined;
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      setFrame(cropBox(r, POSTCARD_PICTURE));
    };
    fit();
    if (typeof ResizeObserver !== "function") return undefined;
    const watch = new ResizeObserver(fit);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [engineRef]);
  useEffect(() => () => card?.url && URL.revokeObjectURL(card.url), [card]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const picture = await engineRef.current?.capture?.(POSTCARD_PICTURE);
      if (!picture) throw new Error("no picture");
      soundFX.playShutter();
      const now = new Date();
      const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase();
      // With Ministry Permits on the card is the Ministry's (plain, never cheeky); without it, a plain postcard line.
      const layer = isMinistryOn();
      const message = t(layer ? "cinemaPhotoMessageMinistry" : "cinemaPhotoMessage", lang);
      const blob = await composePostcard(picture, {
        greeting: tf("cinemaPhotoGreeting", lang, { place }),
        message,
        signature: `${name || t("tourAnon", lang)} · ${date}`,
        stampWord: t("cinemaPhotoStamp", lang),
        stampLine: place,
      });
      if (!blob) throw new Error("no card");
      const kept = layer ? Boolean(await keepGardenPostcard(blob, { title: place, caption: message })) : false;
      setCard({ blob, url: URL.createObjectURL(blob), kept });
    } catch {
      toast(t("photoFailed", lang));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!card) return;
    const outcome = await sendPostcard(card.blob, { title: tf("cinemaPhotoGreeting", lang, { place }), text: t("cinemaPhotoShareText", lang), url: typeof window !== "undefined" ? window.location.origin : "", filename: "puttlandia-postcard.jpg" });
    if (outcome === "saved") toast(t("postcardSaved", lang));
    else if (outcome === "failed") toast(t(card.kept ? "photoSendFailed" : "cinemaPhotoSendFailed", lang));
  };

  const keyRound = "btn btn-icon pointer-events-auto h-14 w-14";
  return (
    <div data-testid="photo-mode" className="pointer-events-none absolute inset-0 z-cover">
      <h2 className="sr-only">{t("cinemaPhotoTitle", lang)}</h2>
      {!card && (
        <>
          {/* The postcard's frame, exactly what the picture will hold (cropBox, as capturePicture crops the canvas). */}
          {frame && (
            <div aria-hidden="true" className="fixed overflow-hidden" style={{ left: frame.clipLeft, top: frame.clipTop, width: frame.clipWidth, height: frame.clipHeight }}>
              <div className="absolute rounded-tile border-4 border-paper shadow-[0_0_0_9999px_rgba(31,27,77,0.28)]" style={{ left: frame.left - frame.clipLeft, top: frame.top - frame.clipTop, width: frame.width, height: frame.height }} />
            </div>
          )}
          <div className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))]">
            <button type="button" onClick={onClose} aria-label={t("cinemaPhotoClose", lang)} title={t("cinemaPhotoClose", lang)} className={keyRound}>
              <X aria-hidden="true" size={26} strokeWidth={2.6} />
            </button>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {/* One label, its state in aria-pressed (and the icon): pressed means the citizen is out of the picture. */}
            <button type="button" onClick={() => setHidden((on) => !on)} aria-pressed={hidden} className={`btn pointer-events-auto min-h-[44px] gap-2 rounded-full px-4 py-2 text-note font-extrabold shadow-lip ${hidden ? "bg-ink text-paper" : "bg-white text-ink"}`}>
              {hidden ? <EyeOff aria-hidden="true" size={20} strokeWidth={2.6} /> : <Eye aria-hidden="true" size={20} strokeWidth={2.6} />}
              {t("cinemaPhotoHideMe", lang)}
            </button>
            <button type="button" onClick={shoot} disabled={busy} aria-label={t("cinemaPhotoShutter", lang)} title={t("cinemaPhotoShutter", lang)} className="btn btn-primary pointer-events-auto h-20 w-20 rounded-full p-0">
              <Camera aria-hidden="true" size={34} strokeWidth={2.4} />
            </button>
          </div>
          <p className="absolute inset-x-0 top-[max(1.4rem,calc(env(safe-area-inset-top)+0.4rem))] text-center text-note font-extrabold text-paper [text-shadow:0_1px_0_rgba(0,0,0,0.4)]">{t("cinemaPhotoHint", lang)}</p>
        </>
      )}
      {card && (
        <div role="dialog" aria-modal="true" aria-label={t("cinemaPhotoTitle", lang)} className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-5 bg-scrim px-5 py-8">
          <img src={card.url} alt={tf("photoPicture", lang, { title: place })} className="max-h-[60dvh] w-full max-w-[560px] rounded-tile object-contain shadow-sheet" style={{ transform: "rotate(-1.5deg)" }} />
          <p className="max-w-sm text-center text-read font-bold text-paper">{card.kept ? t("photoSaved", lang) : t("cinemaPhotoNotKept", lang)}</p>
          <div className="flex w-full max-w-sm flex-col gap-3">
            <button type="button" onClick={send} className="btn btn-primary gap-2">
              <Share2 aria-hidden="true" size={22} strokeWidth={2.6} />
              {t("photoSend", lang)}
            </button>
            <button type="button" onClick={() => setCard(null)} className="btn btn-secondary gap-2">
              <RotateCcw aria-hidden="true" size={22} strokeWidth={2.6} />
              {t("cinemaPhotoAgain", lang)}
            </button>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              {t("cinemaPhotoDone", lang)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
