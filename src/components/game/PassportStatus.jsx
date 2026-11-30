import { writesAccount } from "@/lib/data-mode";
import { t } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";

// Where this passport is kept, said plainly, with the way to sign in for a guest. Shown in Settings and on the Account.
// Nothing while sign-in is still being checked, or when the game keeps everything on the device (src/lib/data-mode.js).
export default function PassportStatus() {
  const { signedIn, isLoadingAuth, navigateToLogin, account, lang } = usePuttlandiaSession();
  // A sign-in being closed or a passport deleted elsewhere is said by the passport's own line, until sign-out.
  if (!writesAccount() || isLoadingAuth || account.status === "closed" || account.status === "removed") return null;
  const offline = signedIn && account.status === "offline";
  return (
    <section aria-labelledby="passport-status" data-testid="passport-status" className={signedIn ? "flex flex-col gap-1.5 rounded-card bg-tint-mint p-4" : "flex flex-col gap-1.5 rounded-card bg-tint-butter p-4"}>
      <p className="eyebrow">
        {t("statusLabel", lang)} <span className="text-ink">{t(signedIn ? "statusCitizen" : "statusGuest", lang)}</span>
      </p>
      <h2 id="passport-status" className="font-display text-name font-bold leading-tight">
        {t(signedIn ? "statusSavedAccount" : "statusSavedDevice", lang)}
      </h2>
      <p aria-live="polite" className="text-read font-bold">{t(signedIn ? (offline ? "statusOffline" : "statusFollows") : "statusSignInWhy", lang)}</p>
      {!signedIn && (
        <button type="button" onClick={() => navigateToLogin()} className="btn btn-primary mb-1.5 mt-1.5 h-12 text-xl">
          {t("statusSignIn", lang)}
        </button>
      )}
    </section>
  );
}
