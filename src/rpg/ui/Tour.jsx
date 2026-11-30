import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Copy, Fence, Store, X } from "lucide-react";
import { Sheet } from "@/components/game/ui";
import { DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";
import { HOME_GIFT, HOME_PIECES, pieceThumb } from "@/game/home-layout";
import { dayKey } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { getSave } from "@/lib/player-store";
import { lastOpenDay, tourCode, tourUrl } from "@/rpg/tour";
import { useCardFocus } from "@/rpg/ui/focus";

// House tours (docs/home.md 8, src/rpg/tour.js): sending one from the garden, and the cards a tour shows (what a
// piece is and where to find one; a tour that has closed; a link that arrived broken). The tour itself is the home
// screen opened read-only (src/rpg/ui/Home.jsx, `tour`).

// "10 Nov", for a day key.
export function shortDay(day) {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function gardenName(parts, lang) {
  return tf("tourGarden", lang, { name: renderName(parts) || t("tourAnon", lang) });
}

function summaryOf(layout, lang) {
  const n = layout.pieces.length;
  const fence = t(`fence_${layout.fence}`, lang);
  const colour = t(`colourway_${String(layout.cottage?.colorway || "sand-cottage").replace(/-/g, "_")}`, lang);
  return n === 1 ? tf("tourSummaryOne", lang, { fence, colour }) : tf("tourSummary", lang, { n, fence, colour });
}

// Send a tour: the garden as it is now, in a link. `preview` is a picture of it (the postcard just taken), or none.
export function TourSendSheet({ open, onClose, layout, preview, lang }) {
  const [link, setLink] = useState(null); // { url } | { problem }
  const wide = useWideScreen();
  const name = getSave()?.name;
  const today = dayKey();

  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setLink(null);
    if (typeof CompressionStream !== "function") {
      setLink({ problem: "tourNoLinks" });
      return undefined;
    }
    tourCode(layout, name, today).then((code) => live && setLink(code ? { url: tourUrl(code) } : { problem: "tourTooBig" }));
    return () => {
      live = false;
    };
  }, [open, layout, name, today]);

  const copy = async () => {
    if (!link?.url) return;
    try {
      await navigator.clipboard?.writeText(link.url);
      toast(t("tourCopied", lang));
    } catch {
      toast(t("tourNoLinks", lang));
    }
  };
  const share = async () => {
    if (!link?.url) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: gardenName(name, lang), text: t("tourShareText", lang), url: link.url });
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
    copy();
  };

  const keys = link?.problem ? (
    <p role="status" className="rounded-tile bg-tint-butter px-4 py-3 text-read font-bold">
      {t(link.problem, lang)}
    </p>
  ) : (
    <div className="flex flex-col gap-3">
      <button type="button" data-autofocus disabled={!link} onClick={share} className="btn btn-primary">
        {t("tourShare", lang)}
      </button>
      <button type="button" disabled={!link} onClick={copy} className="btn btn-secondary">
        <Copy aria-hidden="true" size={20} strokeWidth={2.4} />
        {t("tourCopy", lang)}
      </button>
      <p className="text-center text-note font-bold text-dim">{tf("tourOpenFor", lang, { date: shortDay(lastOpenDay(today)) })}</p>
    </div>
  );
  // On a computer (C17, approved 2026-11-16): the garden as the friend will see it on the left, the link on a panel.
  if (wide) {
    if (!open) return null;
    return (
      <DeskPanel
        onClose={onClose}
        title={t("tourSendTitle", lang)}
        lang={lang}
        testid="tour-send"
        panelWidth={420}
        left={
          <div className="flex w-full max-w-[500px] rotate-[1.5deg] flex-col gap-3 rounded-[6px] bg-white p-3.5 pb-4 shadow-paper-lift">
            {preview ? (
              <img src={preview} alt="" className="h-[280px] w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="flex h-[280px] w-full items-center justify-center bg-tint-mint">
                <Fence size={64} strokeWidth={2} />
              </span>
            )}
            <span className="flex flex-col gap-0.5">
              <b className="font-display text-name">{gardenName(name, lang)}</b>
              <span className="text-read font-bold text-dim">
                {summaryOf(layout, lang)} · {tf("tourAsOf", lang, { date: shortDay(today) })}
              </span>
            </span>
          </div>
        }
        panel={
          <>
            <DeskPanelHead title={t("tourSendTitle", lang)} />
            <p className="text-speech font-bold leading-relaxed">{t("tourWhat", lang)}</p>
            <div className="mt-2">{keys}</div>
          </>
        }
      />
    );
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title={t("tourSendTitle", lang)} lang={lang} className="pb-7">
      <div className="flex items-center gap-3.5 rounded-control bg-white p-2.5 shadow-lip">
        {preview ? (
          <img src={preview} alt="" className="h-[104px] w-[104px] shrink-0 rounded-[12px] object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-[104px] w-[104px] shrink-0 items-center justify-center rounded-[12px] bg-tint-mint">
            <Fence size={40} strokeWidth={2.2} />
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="font-display text-read font-semibold">{gardenName(name, lang)}</span>
          <span className="text-sm font-bold leading-snug text-dim">{summaryOf(layout, lang)}</span>
          <span className="text-note font-extrabold text-dim">{tf("tourAsOf", lang, { date: shortDay(today) })}</span>
        </div>
      </div>
      <p className="text-read font-bold leading-relaxed">{t("tourWhat", lang)}</p>
      {link?.problem ? (
        <p role="status" className="rounded-tile bg-tint-butter px-4 py-3 text-read font-bold">
          {t(link.problem, lang)}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <button type="button" data-autofocus disabled={!link} onClick={share} className="btn btn-primary">
            {t("tourShare", lang)}
          </button>
          <button type="button" disabled={!link} onClick={copy} className="btn btn-secondary">
            <Copy aria-hidden="true" size={20} strokeWidth={2.4} />
            {t("tourCopy", lang)}
          </button>
          <p className="text-center text-note font-bold text-dim">{tf("tourOpenFor", lang, { date: shortDay(lastOpenDay(today)) })}</p>
        </div>
      )}
    </Sheet>
  );
}

// A piece tapped on a tour: whose it is, and where the viewer would find one.
export function TourPieceCard({ piece, owner, viewerHasHome, onClose, lang }) {
  const card = useRef(null);
  useCardFocus(card, onClose, Boolean(piece));
  if (!piece) return null;
  const gift = (HOME_GIFT[piece] || 0) > 0;
  const keepsake = HOME_PIECES[piece]?.kind === "keepsake";
  const has = viewerHasHome && gift;
  const where = keepsake ? "tourWhereKeepsake" : has ? "tourWhereYours" : gift ? "tourWhereCottage" : "tourWhereLater";
  return (
    <div ref={card} role="dialog" aria-label={t(`homePiece_${piece}`, lang)} className="pointer-events-auto flex w-full flex-col gap-3.5 rounded-sheet bg-paper p-4 shadow-paper">
      <div className="flex items-center gap-3.5">
        <img src={pieceThumb(piece)} alt="" className="h-[76px] w-[76px] shrink-0 rounded-tile bg-white object-contain p-1" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="eyebrow">{tf("tourPieceOf", lang, { name: owner })}</span>
          <span className="font-display text-head font-bold leading-tight">{t(`homePiece_${piece}`, lang)}</span>
          {!keepsake && <span className="text-sm font-bold text-dim">{t(has ? "tourYouHave" : "tourYouHaveNone", lang)}</span>}
        </div>
        <button type="button" onClick={onClose} aria-label={t("close", lang)} className="btn btn-icon self-start">
          <X aria-hidden="true" size={20} strokeWidth={3} />
        </button>
      </div>
      <p className="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-3 text-read font-bold leading-snug">
        <Store aria-hidden="true" size={26} strokeWidth={2.2} className="shrink-0" />
        <span>
          <strong className="font-extrabold">{t("tourWhere", lang)}</strong> {t(where, lang)}
        </span>
      </p>
    </div>
  );
}

// A tour that has closed, or a link that arrived broken: what happened, and the way into the game.
export function TourGate({ status, tour, lang }) {
  const closed = status === "closed";
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-sky p-5">
      <div className="flex w-full max-w-sm flex-col gap-3.5 rounded-sheet bg-paper px-5 pb-5 pt-6 text-center shadow-paper">
        <span aria-hidden="true" className="mx-auto flex h-[76px] w-[76px] items-center justify-center rounded-full bg-tint-butter">
          <Fence size={40} strokeWidth={2.2} />
        </span>
        {closed && <p className="eyebrow text-pop">{t("tourClosedEyebrow", lang)}</p>}
        <h1 className="font-display text-page font-bold leading-tight">{t(closed ? "tourClosedTitle" : "tourBadTitle", lang)}</h1>
        <p className="text-read font-bold leading-relaxed">
          {closed ? tf("tourClosedLine", lang, { name: renderName(tour?.name) || t("tourAnon", lang), date: shortDay(tour.sent) }) : t("tourBadLine", lang)}
        </p>
        <Link to="/" className="btn btn-primary mt-1.5">
          {t("tourClosedGo", lang)}
        </Link>
      </div>
    </div>
  );
}
