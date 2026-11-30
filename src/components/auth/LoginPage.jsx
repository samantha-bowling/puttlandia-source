import { useState } from "react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, AuthField, AuthLink, AuthTabs, GoogleButton, OrDivider, SubmitButton } from "@/components/auth/parts";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { MfaFlow } from "@/components/auth/MfaFlow";
import { MfaScreen } from "@/components/auth/MfaParts";
import { loginWithMfa } from "@/lib/authMfa";
import { safeReturnTo } from "@/lib/authReturnTo";
import { authErrorText } from "@/lib/authErrors";
import { t, tf } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

const isUnverifiedEmail = (err) => err?.status === 400 && /verify your email/i.test(err?.message ?? "");

// The /login page. ?returnTo= (or the platform's ?from_url=) is where the visitor
// goes after signing in — the login gate and the MCP consent page send people here with it.
export function LoginPage() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [needsOtp, setNeedsOtp] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [resending, setResending] = useState(false);
  const { lang } = useSettings();

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await loginWithMfa(email, password);
      if (result.mfa_required) {
        setMfaChallenge(result);
        return;
      }
      // A hard redirect: the app re-initializes with the new session.
      window.location.href = returnTo;
    } catch (err) {
      if (isUnverifiedEmail(err)) {
        setNeedsOtp(true);
        setBusy(false);
        return;
      }
      setError(authErrorText(err, "authErrCredentials", lang));
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await base44.auth.verifyOtp({ email, otpCode });
      if (result?.mfa_required) {
        setMfaChallenge(result);
        return;
      }
      if (result?.access_token) base44.auth.setToken(result.access_token);
      window.location.href = returnTo;
    } catch (err) {
      setError(authErrorText(err, "authErrCode", lang));
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    setResending(true);
    try {
      await base44.auth.resendOtp(email);
      toast(t("authCodeSent", lang), { description: t("authCodeSentSub", lang) });
    } catch (err) {
      setError(authErrorText(err, "authResendFailed", lang));
    } finally {
      setResending(false);
    }
  }

  function changeEmail() {
    setError("");
    setOtpCode("");
    setNeedsOtp(false);
  }

  // The second sign-in step (authenticator app or text message) replaces the whole page.
  if (mfaChallenge) return <MfaScreen><MfaFlow challenge={mfaChallenge} returnTo={returnTo} /></MfaScreen>;

  if (needsOtp) {
    return (
      <AuthLayout title={t("authVerifyTitle", lang)} subtitle={t("authVerifySub", lang)} returnTo={returnTo} lang={lang}>
        <form onSubmit={verify} className="flex flex-col gap-3">
          <p className="text-read font-bold text-dim [overflow-wrap:anywhere]">{tf("authSentTo", lang, { email })}</p>
          <AuthError>{error}</AuthError>
          <div className="flex justify-center">
            <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} autoFocus autoComplete="one-time-code">
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <SubmitButton busy={busy} busyLabel={t("authVerifying", lang)} disabled={otpCode.length < 6}>
            {t("authVerifyKey", lang)}
          </SubmitButton>
          <p className="text-center text-note font-bold text-dim">{t("authCodeHint", lang)}</p>
          <p className="text-center text-read font-bold text-dim">
            {t("authNoCode", lang)}{" "}
            <button type="button" onClick={resend} disabled={resending} className="inline-flex min-h-11 items-center font-extrabold text-ink underline disabled:opacity-50">
              {resending ? t("authResending", lang) : t("authResend", lang)}
            </button>
          </p>
          <p className="text-center text-read">
            <button type="button" onClick={changeEmail} className="inline-flex min-h-11 items-center font-extrabold text-ink underline">
              {t("authChangeEmail", lang)}
            </button>
          </p>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("authTitle", lang)} subtitle={t("authSub", lang)} returnTo={returnTo} lang={lang}>
      <AuthTabs current="/login" returnTo={returnTo} lang={lang} />
      <GoogleButton returnTo={returnTo} onError={setError} lang={lang} />
      <OrDivider lang={lang} />
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <AuthField id="login-email" label={t("authEmail", lang)} type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} required />
        <AuthField id="login-password" label={t("authPassword", lang)} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required>
          <AuthLink to="/forgot-password" returnTo={returnTo} className="text-read">
            {t("authForgot", lang)}
          </AuthLink>
        </AuthField>
        <SubmitButton busy={busy} busyLabel={t("authSigningIn", lang)}>
          {t("authSignInKey", lang)}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
