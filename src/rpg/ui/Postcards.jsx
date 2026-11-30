import { useCallback, useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { ChevronLeft, Pin } from "lucide-react";
import { Sheet } from "@/components/game/ui";
import { useWideScreen } from "@/design/desk";
import { aceAlbum, onAcePhoto } from "@/lib/ace-photo";
import { formatDate } from "@/lib/clock";
import { MAX_KEPT, MAX_RECENT, gardenPostcards, setPostcardKept } from "@/lib/garden-postcards";
import { shownTitle } from "@/lib/hole-titles";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { useSave, useSaveLoaded } from "@/lib/player-store";
import { POSTCARD_PICTURE, composePostcard, sendPostcard } from "@/lib/postcard";
import { cn } from "@/lib/utils";
import { provinceShortName } from "@/lib/world";
import { hasHome } from "@/rpg/home";
import { useMinistryState } from "@/rpg/store";
import { focusMain } from "@/rpg/ui/focus";

// The garden's postcards in the passport (slot "passport.postcards"; docs/home.md 4.3, src/lib/garden-postcards.js):
// a row in the passport, and the page it opens. Kept for good at the top (up to MAX_KEPT, never dropped), the recent
// ones below (the latest MAX_RECENT, the oldest going first). A postcard opened can be kept for good, or let go back
// to the recent ones; keeping one past MAX_KEPT asks which kept one goes back. Nothing is ever dropped unasked.
//
// Above them, the holes in one (owner, 2026-11-23; mockup "Ace photos on the Postcards page"): every ace in the Hall
// of Aces, newest first, with the picture of its parade where this device kept one (src/lib/ace-photo.js, the
// album: full size for the newest twelve, a small copy for the rest), and a pencil-hatched card where it did not (an
// ace on another device, or from before the album). Nothing to choose or pin: the album follows the Hall.

const TILTS = [-1.5, 1.2, 0.8, -1, 1.4, -0.8];

function dayOf(at) {
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// Object URLs for a list of rows, freed when the list changes.
function useUrls(rows) {
  const urls = useMemo(() => new Map(rows.map((row) => [row.id, URL.createObjectURL(row.blob)])), [rows]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);
  return urls;
}

function useCards(open) {
  const [rows, setRows] = useState(null);
  const reload = useCallback(() => gardenPostcards().then(setRows), []);
  useEffect(() => {
    if (open) reload();
  }, [open, reload]);
  return [rows, reload];
}

// The Hall's aces, each with its picture from the album where this device has one: [{ ace, row }], newest first.
function useAces(open) {
  const save = useSave();
  const loaded = useSaveLoaded();
  const aces = useMemo(() => (Array.isArray(save?.aces) ? save.aces : []), [save?.aces]);
  // A re-ace (the same hole, a new `at`) reads the album again too.
  const keys = useMemo(() => aces.map((ace) => `${ace.key}@${ace.at || ""}`).join("|"), [aces]);
  const [album, setAlbum] = useState(null);
  const [fresh, setFresh] = useState(0);
  // A picture arriving while the page is open (an ace's, or the account's copy): read again.
  useEffect(() => onAcePhoto(() => setFresh((n) => n + 1)), []);
  useEffect(() => {
    // Not before the save is read: the Hall it holds decides which pictures stay.
    if (!open || !loaded) return undefined;
    let live = true;
    // The album is filed a moment after the news (its small copy takes a canvas), so read once more shortly after.
    const read = () => aceAlbum(aces.map((ace) => ({ key: ace.key, at: ace.at }))).then((rows) => live && setAlbum(rows));
    read();
    const again = fresh ? setTimeout(read, 1500) : null;
    return () => {
      live = false;
      clearTimeout(again);
    };
  }, [open, loaded, keys, fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    if (!album) return null;
    const byKey = new Map(album.map((row) => [row.key, row]));
    const at = (ace) => byKey.get(ace.key)?.at || ace.at || Date.parse(`${ace.day}T12:00:00Z`) || 0;
    return [...aces].sort((a, b) => at(b) - at(a)).map((ace) => ({ id: ace.key, ace, row: byKey.get(ace.key) || null, blob: byKey.get(ace.key)?.blob || null }));
  }, [album, aces]);
}

// The date is the picture's (the latest time the hole was aced), else the plaque's latest, else its first day.
function aceWords(item, lang) {
  const { ace, row } = item;
  const when = row?.at || ace.at || null;
  return {
    title: shownTitle(ace.title) || t("hallUntitled", lang),
    province: provinceShortName(ace.province) || null,
    date: (() => {
      try {
        return formatDate(when ? new Date(when) : new Date(`${ace.day}T00:00:00Z`), { day: "numeric", month: "short" });
      } catch {
        return ace.day;
      }
    })(),
  };
}

// An ace in the album: gold-edged, with the ACE stamp on its corner; hatched in pencil where there is no picture.
function AceThumb({ item, url, index, onOpen, lang }) {
  const words = aceWords(item, lang);
  const line = [words.province, words.date].filter(Boolean).join(" · ");
  const body = (
    <>
      {url ? (
        <img src={url} alt="" className="block aspect-[4/3] w-full rounded-paper bg-tint-sky object-cover" />
      ) : (
        <span className="flex aspect-[4/3] w-full items-center justify-center rounded-paper p-2 text-center text-note font-extrabold leading-snug text-dim" style={{ background: "repeating-linear-gradient(135deg,#F3EEDD 0 6px,#EBE4CC 6px 7px)" }}>
          {t("aceAlbumElsewhere", lang)}
        </span>
      )}
      <span className="mt-2 block truncate font-display text-sm font-semibold">{words.title}</span>
      <span className="block truncate text-note font-bold text-dim">{line}</span>
      {url && (
        <span aria-hidden="true" className="absolute -right-2 -top-2.5 flex h-11 w-11 rotate-12 items-center justify-center rounded-full border-2 border-dashed border-ink/30 bg-gold font-extrabold tracking-wide shadow-lip-gold" style={{ fontFamily: "Newsreader, serif", fontSize: 12 }}>
          {t("aceStampWord", lang)}
        </span>
      )}
    </>
  );
  const shell = "relative flex flex-col rounded-tile bg-[#FFFDF5] p-[7px] pb-2.5 text-left shadow-[inset_0_0_0_2px_theme(colors.gold.DEFAULT),0_4px_0_theme(colors.gold.lip)]";
  const style = { transform: `rotate(${TILTS[index % TILTS.length]}deg)` };
  // A card with no picture has nothing more to show: it is not a button.
  if (!url) return <div className={shell} style={style}>{body}</div>;
  return (
    <button type="button" onClick={() => onOpen(item.id)} aria-label={tf("aceAlbumOpen", lang, { hole: words.title })} className={shell} style={style}>
      {body}
    </button>
  );
}

// Just the picture of a postcard (the card is 1080 by 1350, its picture POSTCARD_PICTURE wide over high, 44 in from
// the top and the side), for the thumbnails: the words are too small to read there.
function Picture({ url, className }) {
  return (
    <span className={cn("relative block w-full overflow-hidden bg-tint-sky", className)} style={{ aspectRatio: String(POSTCARD_PICTURE) }}>
      {url && <img src={url} alt="" className="absolute block max-w-none" style={{ width: `${(1080 / 992) * 100}%`, left: `${(-44 / 992) * 100}%`, top: `${(-44 / 800) * 100}%` }} />}
    </span>
  );
}

function Thumb({ row, url, index, onOpen, lang }) {
  return (
    <button type="button" onClick={() => onOpen(row.id)} className="relative flex flex-col rounded-[12px] bg-white p-[7px] pb-2.5 text-left shadow-lip" style={{ transform: `rotate(${TILTS[index % TILTS.length]}deg)` }}>
      <Picture url={url} className="rounded-[7px]" />
      <span className="mt-2 block truncate font-display text-sm font-semibold">{row.title}</span>
      <span className="block text-note font-bold text-dim">{dayOf(row.at)}</span>
      {row.kept && (
        <span className="absolute -right-1.5 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-pop text-paper shadow-lip">
          <Pin aria-label={t("postcardKeptOn", lang)} size={16} strokeWidth={2.6} />
        </span>
      )}
    </button>
  );
}

// The row in the passport: the newest few, and the way to all of them. Nothing at all for a player with no cottage
// and no postcards.
export function PassportPostcards({ lang }) {
  const state = useMinistryState();
  const [rows, reload] = useCards(true);
  const aces = useAces(true);
  const [open, setOpen] = useState(false);
  const home = hasHome(state);
  const pictured = useMemo(() => (aces || []).filter((item) => item.blob), [aces]);
  const some = useMemo(() => rows?.slice(0, Math.max(0, 3 - pictured.length)) || [], [rows, pictured.length]);
  const someAces = useMemo(() => pictured.slice(0, 3), [pictured]);
  const urls = useUrls(some);
  const aceUrls = useUrls(someAces);
  if (!rows || !aces || (!rows.length && !pictured.length && !home)) return null;
  const count = rows.length + pictured.length;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-head font-bold">{t("postcardsTitle", lang)}</h2>
        {count > 0 && <span className="text-sm font-extrabold text-dim">{count}</span>}
      </div>
      {count ? (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            {someAces.map((item, i) => (
              <AceThumb key={item.id} item={item} url={aceUrls.get(item.id)} index={i} onOpen={() => setOpen(true)} lang={lang} />
            ))}
            {some.map((row, i) => (
              <Thumb key={row.id} row={row} url={urls.get(row.id)} index={i} onOpen={() => setOpen(true)} lang={lang} />
            ))}
          </div>
          <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary">
            {t("postcardsOpen", lang)}
          </button>
        </>
      ) : (
        <p className="rounded-tile bg-white px-4 py-3 text-read font-bold text-dim">{t("postcardsNone", lang)}</p>
      )}
      {open && (
        <PostcardsPage
          onClose={() => {
            setOpen(false);
            reload();
          }}
          lang={lang}
        />
      )}
    </section>
  );
}

// Every garden postcard: kept for good, then the recent ones.
export function PostcardsPage({ onClose, lang }) {
  const wide = useWideScreen();
  const [rows, reload] = useCards(true);
  const aces = useAces(true);
  const [opened, setOpened] = useState(null);
  const [openedAce, setOpenedAce] = useState(null);
  const urls = useUrls(rows || []);
  const pictured = useMemo(() => (aces || []).filter((item) => item.blob), [aces]);
  const aceUrls = useUrls(pictured);
  const kept = (rows || []).filter((row) => row.kept);
  const recent = (rows || []).filter((row) => !row.kept);
  const row = opened && rows?.find((r) => r.id === opened);
  const ace = openedAce && pictured.find((item) => item.id === openedAce);
  const hasAces = Boolean(aces?.length);
  const hasGarden = Boolean(rows?.length);
  // To the Hall of Aces, on the passport's same spread: both pages closed, and the Hall brought into view.
  const behavior = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  // Focus goes where the eye does: the Hall's heading, or the section jumped to.
  const go = (id) => {
    const at = document.getElementById(id);
    at?.focus({ preventScroll: true });
    at?.scrollIntoView({ behavior, block: "start" });
  };
  const toHall = () => {
    setOpenedAce(null);
    onClose();
    setTimeout(() => go("hall-of-aces-title"), 60);
  };
  const jump = go;

  // Real dialogs (review, 2026-11-13): focus moves in and stays, and Escape closes the innermost (a postcard, then the
  // list).
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} className="fixed inset-0 z-dialog overflow-y-auto bg-paper text-ink outline-none safe-bottom">
      <Dialog.Title className="sr-only">{t("postcardsTitle", lang)}</Dialog.Title>
      <div className={cn("mx-auto flex w-full flex-col gap-2 px-4 pb-10 pt-[max(22px,env(safe-area-inset-top))]", wide ? "max-w-5xl px-10" : "max-w-md")}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onClose} aria-label={t("postcardsBack", lang)} className="btn btn-icon" data-autofocus>
            <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.8} />
          </button>
          <h1 className="font-display text-page font-bold">{t("postcardsTitle", lang)}</h1>
        </div>
        {/* On a phone, with both kinds, two keys jump between them; on a computer it all fits in one scroll. */}
        {!wide && hasAces && hasGarden && (
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => jump("postcards-aces")} className="rounded-full bg-ink px-3.5 py-2 text-sm font-extrabold text-paper shadow-lip">
              {t("aceAlbumTab", lang)}
            </button>
            <button type="button" onClick={() => jump("postcards-garden")} className="rounded-full bg-white px-3.5 py-2 text-sm font-extrabold shadow-lip">
              {t("postcardsGarden", lang)}
            </button>
          </div>
        )}
        {hasAces && (
          <>
            <p id="postcards-aces" tabIndex={-1} className="eyebrow mt-4 scroll-mt-4 text-pop-deep outline-none">
              {tf("aceAlbumCount", lang, { n: aces.length })}
            </p>
            <p className="-mt-1 mb-1 text-sm font-bold text-dim">{t("aceAlbumRule", lang)}</p>
            <div className={cn("grid gap-3.5", wide ? "grid-cols-4" : "grid-cols-2")}>
              {aces.map((item, i) => (
                <AceThumb key={item.id} item={item} url={aceUrls.get(item.id)} index={i} onOpen={setOpenedAce} lang={lang} />
              ))}
            </div>
          </>
        )}
        {hasAces && hasGarden && (
          <p id="postcards-garden" tabIndex={-1} className="eyebrow mt-6 scroll-mt-4 text-pop-deep outline-none">
            {t("postcardsGarden", lang)}
          </p>
        )}
        {rows && !rows.length && !hasAces && <p className="mt-4 text-read font-bold text-dim">{t("postcardsNone", lang)}</p>}
        {kept.length > 0 && (
          <>
            <p className="eyebrow mt-4 flex items-center gap-1.5 text-pop">
              <Pin aria-hidden="true" size={14} strokeWidth={2.6} />
              {tf("postcardsKept", lang, { n: kept.length, max: MAX_KEPT })}
            </p>
            <div className={cn("grid gap-3.5", wide ? "grid-cols-4" : "grid-cols-2")}>
              {kept.map((r, i) => (
                <Thumb key={r.id} row={r} url={urls.get(r.id)} index={i} onOpen={setOpened} lang={lang} />
              ))}
            </div>
          </>
        )}
        {recent.length > 0 && (
          <>
            <p className="eyebrow mt-5 text-pop">{tf("postcardsRecent", lang, { n: Math.min(recent.length, MAX_RECENT), max: MAX_RECENT })}</p>
            <p className="-mt-1 mb-1 text-sm font-bold text-dim">{tf("postcardsRule", lang, { max: MAX_RECENT })}</p>
            <div className={cn("grid gap-3.5", wide ? "grid-cols-4" : "grid-cols-2")}>
              {recent.map((r, i) => (
                <Thumb key={r.id} row={r} url={urls.get(r.id)} index={i + 1} onOpen={setOpened} lang={lang} />
              ))}
            </div>
          </>
        )}
      </div>
      {row && <PostcardView row={row} url={urls.get(row.id)} rows={rows} urls={urls} onChanged={reload} onClose={() => setOpened(null)} lang={lang} />}
      {ace && <AceView item={ace} url={aceUrls.get(ace.id)} wide={wide} onHall={toHall} onClose={() => setOpenedAce(null)} lang={lang} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// One postcard, large: keep it for good (or let it go back), or send it.
function PostcardView({ row, url, rows, urls, onChanged, onClose, lang }) {
  const [choosing, setChoosing] = useState(false);
  const keptCount = rows.filter((r) => r.kept).length;

  const toggle = async () => {
    if (row.kept) {
      const out = await setPostcardKept(row.id, false);
      if (out) toast(t("postcardUnkept", lang));
      onChanged();
      return;
    }
    const out = await setPostcardKept(row.id, true);
    if (out === "full") setChoosing(true);
    else onChanged();
  };
  const send = async () => {
    const outcome = await sendPostcard(row.blob, { title: row.title, text: t("photoShareText", lang), url: window.location.origin, filename: "puttlandia-garden.jpg" });
    if (outcome === "saved") toast(t("postcardSaved", lang));
    else if (outcome === "failed") toast(t("photoSendFailed", lang));
  };

  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-dialog overflow-y-auto bg-paper outline-none safe-bottom">
      <Dialog.Title className="sr-only">{row.title}</Dialog.Title>
      <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pb-10 pt-[max(22px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onClose} aria-label={t("postcardBackTo", lang)} className="btn btn-icon">
            <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.8} />
          </button>
          <span className="eyebrow">{tf(row.kept ? "postcardKeptOnDate" : "postcardRecentOn", lang, { date: dayOf(row.at) })}</span>
        </div>
        <img src={url} alt={row.caption} className="mx-auto w-full max-w-[330px] rounded-tile shadow-paper" style={{ transform: "rotate(1.5deg)" }} />
        <div className="flex flex-col gap-3">
          <button type="button" aria-pressed={row.kept} onClick={toggle} className={cn("btn btn-secondary", row.kept ? "bg-pop text-paper" : "shadow-[inset_0_0_0_2px_theme(colors.pop.DEFAULT),0_4px_0_rgb(var(--pl-lip))]")}>
            <Pin aria-hidden="true" size={20} strokeWidth={2.6} />
            {t(row.kept ? "postcardKeptOn" : "postcardKeep", lang)}
          </button>
          <p className="-mt-1 text-center text-sm font-bold text-dim">{tf("postcardKeptCount", lang, { n: keptCount, max: MAX_KEPT })}</p>
          <button type="button" onClick={send} className="btn btn-primary">
            {t("photoSend", lang)}
          </button>
        </div>
      </div>
      <KeepFullSheet
        open={choosing}
        incoming={row}
        kept={rows.filter((r) => r.kept)}
        urls={urls}
        onDone={async (instead) => {
          setChoosing(false);
          if (instead) await setPostcardKept(row.id, true, instead);
          onChanged();
        }}
        lang={lang}
      />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// One ace, large: the picture, the hole and when, sent as the ace postcard (src/lib/postcard.js), or back to the Hall.
function AceView({ item, url, wide, onHall, onClose, lang }) {
  const save = useSave();
  const words = aceWords(item, lang);
  const [sending, setSending] = useState(false);
  const send = async () => {
    if (sending) return;
    setSending(true);
    try {
      const card = await composePostcard(item.blob, {
        greeting: t("postcardGreeting", lang),
        message: tf("postcardMessagePlain", lang, { hole: words.title, par: item.ace.par }),
        signature: renderName(save?.name) || "",
        stampWord: t("aceStampWord", lang),
        stampLine: t("postcardStampLine", lang),
      }).catch(() => null);
      const outcome = await sendPostcard(card || item.blob, { title: t("postcardGreeting", lang), text: tf("postcardMessagePlain", lang, { hole: words.title, par: item.ace.par }), url: window.location.origin });
      if (outcome === "saved") toast(t("postcardSaved", lang));
      else if (outcome === "failed") toast(t("aceAlbumSendFailed", lang));
    } finally {
      setSending(false);
    }
  };
  const meta = [words.province, tf("hallPar", lang, { par: item.ace.par })].filter(Boolean).join(" · ");
  const picture = (
    <div className="relative mx-auto w-full max-w-[420px] rotate-[1.5deg] bg-white p-3 pb-12 shadow-paper">
      <img src={url} alt={tf("postcardAlt", lang, { hole: words.title })} className="block aspect-[4/3] w-full object-cover" />
      <span className="absolute bottom-3 left-3.5 font-extrabold" style={{ fontFamily: "Newsreader, serif", fontSize: 18 }}>
        {words.title}
      </span>
      <span aria-hidden="true" className="absolute -right-2.5 -top-3.5 flex h-16 w-16 rotate-12 items-center justify-center rounded-full border-2 border-dashed border-ink/30 bg-gold font-extrabold tracking-wide shadow-lip-gold" style={{ fontFamily: "Newsreader, serif", fontSize: 15 }}>
        {t("aceStampWord", lang)}
      </span>
    </div>
  );
  const details = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5 rounded-tile bg-white px-4 py-3 shadow-lip">
        <b className="font-display text-head">{words.title}</b>
        {meta && <span className="text-sm font-bold text-dim">{meta}</span>}
        <span className="text-sm font-bold text-dim">{tf("aceAlbumAced", lang, { date: words.date })}</span>
      </div>
      {/* Sent only from the full picture: a small copy stretched to a postcard comes out blurred (review, 2026-11-23). */}
      {item.row?.full ? (
        <button type="button" onClick={send} disabled={sending} className="btn btn-primary">
          {t("aceAlbumSend", lang)}
        </button>
      ) : (
        <p className="m-0 text-sm font-bold text-dim">{t("aceAlbumSmallOnly", lang)}</p>
      )}
      <button type="button" onClick={onHall} className="btn btn-secondary">
        {t("aceAlbumHall", lang)}
      </button>
    </div>
  );
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-dialog overflow-y-auto bg-paper outline-none safe-bottom">
          <Dialog.Title className="sr-only">{words.title}</Dialog.Title>
          <div className={cn("mx-auto flex w-full flex-col gap-5 px-4 pb-10 pt-[max(22px,env(safe-area-inset-top))]", wide ? "max-w-4xl px-10" : "max-w-md")}>
            <div className="flex items-center gap-3">
              <button type="button" onClick={onClose} aria-label={t("postcardBackTo", lang)} className="btn btn-icon" data-autofocus>
                <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.8} />
              </button>
              <span className="eyebrow text-pop-deep">{tf("aceAlbumOn", lang, { date: words.date })}</span>
            </div>
            {wide ? (
              <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start gap-10 pt-4">
                {picture}
                {details}
              </div>
            ) : (
              <>
                {picture}
                {details}
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// All MAX_KEPT kept: which one goes back with the recent ones, so this one can be kept.
function KeepFullSheet({ open, incoming, kept, urls, onDone, lang }) {
  const [out, setOut] = useState(null);
  useEffect(() => {
    if (open) setOut(null);
  }, [open]);
  const leaving = kept.find((r) => r.id === out);
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onDone(null)} title={t("keepFullTitle", lang)} lang={lang} className="pb-7">
      <p className="eyebrow -mt-2 text-pop">{tf("keepFullEyebrow", lang, { max: MAX_KEPT })}</p>
      <div role="radiogroup" aria-label={t("keepFullPick", lang)} className="grid grid-cols-4 gap-2">
        {kept.map((r) => (
          <button key={r.id} type="button" role="radio" aria-checked={out === r.id} aria-label={r.title} onClick={() => setOut(r.id)} className={cn("overflow-hidden rounded-[10px] border-[3px] p-0", out === r.id ? "border-pop" : "border-transparent")}>
            <Picture url={urls.get(r.id)} />
          </button>
        ))}
      </div>
      <p className="text-read font-bold leading-snug text-dim">{leaving ? tf("keepFullLine", lang, { out: leaving.title, in: incoming.title }) : t("keepFullPick", lang)}</p>
      <button type="button" disabled={!leaving} onClick={() => onDone(out)} className="btn btn-primary">
        {t("keepFullGo", lang)}
      </button>
      <button type="button" onClick={() => onDone(null)} className="h-11 text-read font-extrabold underline underline-offset-4">
        {t("keepFullCancel", lang)}
      </button>
    </Sheet>
  );
}
