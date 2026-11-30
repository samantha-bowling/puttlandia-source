import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthField, AuthLink, SubmitButton } from "@/components/auth/parts";
import { safeReturnTo } from "@/lib/authReturnTo";
import { t } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

// The /forgot-password page. Always ends in the generic "if an account exists"
// message: the API does not reveal whether the email is registered, and neither should the UI.
export function ForgotPasswordPage() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const { lang } = useSettings();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await base44.auth.resetPasswordRequest(email);
    } catch {
      // Same outcome either way.
    } finally {
      setBusy(false);
      setSent(true);
    }
  }

  return (
    <AuthLayout title={t("authResetTitle", lang)} subtitle={t("authResetSub", lang)} returnTo={returnTo} lang={lang}>
      {sent ? (
        <div role="status" className="flex flex-col items-center gap-3 text-center text-read font-bold">
          <p>{t("authResetSent", lang)}</p>
          <p className="text-dim">{t("authResetHelp", lang)}</p>
          <button type="button" onClick={() => setSent(false)} className="inline-flex min-h-11 items-center font-extrabold text-ink underline">
            {t("authResetAgain", lang)}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <AuthField id="forgot-email" label={t("authEmail", lang)} type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <SubmitButton busy={busy} busyLabel={t("authSending", lang)}>
            {t("authSendLink", lang)}
          </SubmitButton>
        </form>
      )}
      <p className="text-center text-read">
        <AuthLink to="/login" returnTo={returnTo}>
          {t("authBackSignIn", lang)}
        </AuthLink>
      </p>
    </AuthLayout>
  );
}
