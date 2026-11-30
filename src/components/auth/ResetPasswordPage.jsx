import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, AuthField, AuthLink, SubmitButton } from "@/components/auth/parts";
import { authErrorText } from "@/lib/authErrors";
import { safeReturnTo } from "@/lib/authReturnTo";
import { t } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

// The /reset-password page; the reset email links here with ?token=.
export function ResetPasswordPage() {
  const returnTo = safeReturnTo();
  // Read raw: the router's search parser would turn an all-digit token into a number.
  const token = new URLSearchParams(window.location.search).get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { lang } = useSettings();

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(t("authErrMatch", lang));
      return;
    }
    setBusy(true);
    try {
      await base44.auth.resetPassword({ resetToken: token, newPassword: password });
      setPassword("");
      setConfirm("");
      window.location.href = returnTo !== "/" ? `/login?returnTo=${encodeURIComponent(returnTo)}` : "/login";
    } catch (err) {
      setError(authErrorText(err, "authErrReset", lang));
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout title={t("authBadLinkTitle", lang)} subtitle={t("authBadLinkSub", lang)} returnTo={returnTo} lang={lang}>
        <p className="text-center text-read">
          <AuthLink to="/forgot-password" returnTo={returnTo}>
            {t("authNewLink", lang)}
          </AuthLink>
        </p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title={t("authNewTitle", lang)} subtitle={t("authNewSub", lang)} returnTo={returnTo} lang={lang}>
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <AuthField id="reset-password" label={t("authNewTitle", lang)} type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} required />
        <AuthField id="reset-confirm" label={t("authConfirm", lang)} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <SubmitButton busy={busy} busyLabel={t("authResetting", lang)}>
          {t("authResetKey", lang)}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
