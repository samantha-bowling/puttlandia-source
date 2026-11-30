import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { IdCard } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/game/ui";
import { guestOfferLine } from "@/components/game/passport/Account";
import { t } from "@/lib/i18n";
import { clearGuestAside, clearGuestBrought, dismissGuestProgress, importGuestProgress, useAccount } from "@/lib/player-session";
import { useSettings } from "@/lib/settings";

// Screens that must not be interrupted by this. The question waits, and the passport carries it too.
const NOT_HERE = ["/play", "/surveyor"];

// What happens to a guest's passport after signing in, said out loud wherever the player lands: a note when it came
// across by itself, the question when the account has progress of its own, and a note when a restored passport was set
// aside (it is never asked about: docs/player-data.md, section 10).
export default function GuestPrompt() {
  const { guestOffer: offer, guestBrought: brought, guestAside: aside, status } = useAccount();
  const { logout } = useAuth();
  const { lang } = useSettings();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [later, setLater] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!brought) return;
    toast(t("papersGuestBrought", lang));
    clearGuestBrought();
  }, [brought, lang]);

  useEffect(() => {
    if (!aside) return;
    toast(t("papersRestoredAside", lang), { duration: 10000 });
    clearGuestAside();
  }, [aside, lang]);

  // Signed in to an account that is being closed, or whose passport was deleted elsewhere: say why, then sign out.
  useEffect(() => {
    if (status !== "closed" && status !== "removed") return undefined;
    toast(t(status === "closed" ? "papersClosedOut" : "papersRemovedOut", lang));
    const timer = setTimeout(logout, 2500);
    return () => clearTimeout(timer);
  }, [status, lang, logout]);

  // Until the account has answered, bringing the passport in cannot be saved.
  if (status !== "synced" || !offer || later || NOT_HERE.some((prefix) => path.startsWith(prefix))) return null;

  const bring = async () => {
    setBusy(true);
    const done = await importGuestProgress();
    setBusy(false);
    toast(t(done ? "papersGuestImported" : "papersGuestImportFailed", lang));
  };
  return (
    <Modal
      open
      onOpenChange={(open) => !open && setLater(true)}
      icon={IdCard}
      tint="bg-tint-mint"
      title={t("papersGuestOfferTitle", lang)}
      subtitle={guestOfferLine(offer, lang)}
      compact
    >
      <div className="flex flex-col gap-1.5 text-note font-bold text-dim">
        <p>{t("papersGuestOfferImportNote", lang)}</p>
        <p>{t("papersGuestOfferKeepNote", lang)}</p>
      </div>
      <button type="button" data-autofocus disabled={busy} onClick={bring} className="btn btn-primary mb-1.5">
        {t("papersGuestOfferImport", lang)}
      </button>
      <button type="button" disabled={busy} onClick={dismissGuestProgress} className="btn btn-secondary mb-1">
        {t("papersGuestOfferKeep", lang)}
      </button>
    </Modal>
  );
}
