import { Download, Link2, LogOut, Trash2, Upload, UserX } from "lucide-react";
import { writesAccount } from "@/lib/data-mode";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";

// What is waiting on this device from before signing in, in a line.
export function guestOfferLine(offer, lang) {
  const name = renderName(offer.name) || t("passportGuestName", lang);
  if (offer.holes < 1) return tf("papersGuestOfferSubNone", lang, { name });
  const holes = offer.holes === 1 ? t("papersGuestOfferHolesOne", lang) : tf("papersGuestOfferHolesMany", lang, { n: offer.holes });
  return tf("papersGuestOfferSub", lang, { name, holes });
}

// Where the passport is kept, in a line.
function papersLine(account, signedIn) {
  if (account.status === "newer") return "papersNewer";
  if (account.status === "closed") return "papersClosedOut";
  if (account.status === "removed") return "papersRemovedOut";
  if (!writesAccount() && account.status !== "device") return "papersWindingDown";
  if (account.status === "device") return "papersDevice";
  if (!signedIn) return "papersGuest";
  if (account.status === "syncing" || account.status === "saving" || account.status === "loading") return "papersSaving";
  if (account.status === "offline") return "papersOffline";
  return "papersSynced";
}

// Where the passport is kept, a way to sign in when there is one (`onSignIn`, or none), and an explicit
// choice when guest progress was kept separate on sign-in.
export function PapersLine({ account, signedIn, onSignIn, onImportGuest, onDismissGuest, lang }) {
  const offer = signedIn ? account.guestOffer : null;
  // The everyday states are said by the status banner (src/components/game/PassportStatus.jsx); this line is for the rest.
  const line = !writesAccount() || account.status === "closed" || account.status === "removed";
  if (!line && !offer) return null;
  return (
    <div className="flex flex-col gap-3">
      {line && (
        <div data-testid="papers-line" className="flex items-center justify-between gap-3 rounded-card bg-tint-sand px-4 py-3">
          <p aria-live="polite" className="text-note font-bold text-dim">
            {t(papersLine(account, signedIn), lang)}
          </p>
          {onSignIn && (
            <button type="button" onClick={onSignIn} className="btn h-11 shrink-0 rounded-tile bg-white px-4 text-read font-semibold shadow-lip">
              {t("passportSignIn", lang)}
            </button>
          )}
        </div>
      )}
      {offer && (
        <div data-testid="guest-offer" className="flex flex-col gap-2.5 rounded-card bg-tint-butter p-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-name font-bold leading-tight">{t("papersGuestOfferTitle", lang)}</h2>
            <p className="text-note font-bold text-dim">
              {guestOfferLine(offer, lang)}
            </p>
            <p className="text-note font-bold text-dim">{t("papersGuestOfferImportNote", lang)}</p>
            <p className="text-note font-bold text-dim">{t("papersGuestOfferKeepNote", lang)}</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onImportGuest}
              className="btn mb-1 h-11 rounded-tile bg-gold px-3 text-read font-bold shadow-lip-gold-sm"
            >
              {t("papersGuestOfferImport", lang)}
            </button>
            <button
              type="button"
              onClick={onDismissGuest}
              className="btn mb-1 h-11 rounded-tile bg-white px-3 text-read font-semibold shadow-lip"
            >
              {t("papersGuestOfferKeep", lang)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Papers: a copy of the passport to keep, the ways to bring one back, signing out and deleting.
//   fileRef, onFile   the hidden file input a passport file is read from
//   busy              "" or what is under way ("delete", ...): sign-out waits for it
export function Papers({ onDownload, fileRef, onFile, onCopyLink, signedIn, closable, busy, onSignOut, onDelete, onClose, lang }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-head font-bold">{t("papersTitle", lang)}</h2>
        <p className="text-sm font-bold text-dim">{t("papersSub", lang)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onDownload} className="btn btn-secondary mb-1 gap-2 px-2 text-read roomy:text-label">
          <Download aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("papersSave", lang)}
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary mb-1 gap-2 px-2 text-read roomy:text-label">
          <Upload aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("papersRestore", lang)}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
      <button type="button" onClick={onCopyLink} className="btn btn-quiet gap-2">
        <Link2 aria-hidden="true" size={18} strokeWidth={2.6} />
        {t("papersLink", lang)}
      </button>
      <div className="flex flex-col gap-2 border-t-2 border-lip pt-3">
        {signedIn && (
          <button type="button" disabled={busy !== ""} onClick={onSignOut} className="btn btn-quiet gap-2">
            <LogOut aria-hidden="true" size={18} strokeWidth={2.6} />
            {t("papersSignOut", lang)}
          </button>
        )}
        <button type="button" onClick={onDelete} className="btn btn-quiet gap-2 text-dim">
          <Trash2 aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("papersDelete", lang)}
        </button>
        {closable && (
          <button type="button" disabled={busy !== ""} onClick={onClose} className="btn btn-quiet gap-2 text-dim">
            <UserX aria-hidden="true" size={18} strokeWidth={2.6} />
            {t("papersClose", lang)}
          </button>
        )}
      </div>
    </section>
  );
}