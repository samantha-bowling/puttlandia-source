import { useState } from "react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { MfaFlow } from "@/components/auth/MfaFlow";
import { MfaScreen } from "@/components/auth/MfaParts";
import { AuthError, AuthField, AuthLink, AuthTabs, GoogleButton, OrDivider, SubmitButton } from "@/components/auth/parts";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { safeReturnTo } from "@/lib/authReturnTo";
import { authErrorText } from "@/lib/authErrors";
import { t, tf } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

const isAlreadyVerified = (err) => err?.status === 400 && /already verified/i.test(err?.message ?? "");

/**
 * The /register page: register → OTP → verifyOtp → setToken. Registration alone
 * does not sign the user in (the account is unverified), so the code step is never
 * skipped and loginViaEmailPassword is never called right after register.
 */
export function RegisterPage() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState("form");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [resending, setResending] = useState(false);
  const { lang } = useSettings();

  async function register(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(t("authErrMatch", lang));
      return;
    }
    setBusy(true);
    try {
      await base44.auth.register({ email, password });
      setStep("otp");
    } catch (err) {
      setError(authErrorText(err, "authErrRegister", lang));
    } finally {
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
      // Verified server-side but the answer never arrived: the code is spent and
      // there is no token, so the only way forward is a normal sign-in.
      if (isAlreadyVerified(err)) setStep("already_verified");
      else setError(authErrorText(err, "authErrCode", lang));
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
      if (isAlreadyVerified(err)) setStep("already_verified");
      else setError(authErrorText(err, "authResendFailed", lang));
    } finally {
      setResending(false);
    }
  }

  function changeEmail() {
    setError("");
    setOtpCode("");
    setStep("form");
  }

  // The account is verified; the second sign-in step replaces the whole page and finishes signing in.
  if (mfaChallenge) return <MfaScreen><MfaFlow challenge={mfaChallenge} returnTo={returnTo} /></MfaScreen>;

  if (step === "already_verified") {
    return (
      <AuthLayout title={t("authVerifyTitle", lang)} returnTo={returnTo} lang={lang}>
        <p className="text-read font-bold [overflow-wrap:anywhere]">{tf("authAlready", lang, { email })}</p>
        <AuthLink to="/login" returnTo={returnTo} className="btn btn-primary mb-1.5 w-full justify-center text-2xl no-underline">
          {t("authSignInKey", lang)}
        </AuthLink>
      </AuthLayout>
    );
  }

  if (step === "otp") {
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
      <AuthTabs current="/register" returnTo={returnTo} lang={lang} />
      <GoogleButton returnTo={returnTo} onError={setError} lang={lang} />
      <OrDivider lang={lang} />
      <AuthError>{error}</AuthError>
      <form onSubmit={register} className="flex flex-col gap-3">
        <AuthField id="register-email" label={t("authEmail", lang)} type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} required />
        <AuthField id="register-password" label={t("authPassword", lang)} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <AuthField id="register-confirm" label={t("authConfirm", lang)} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <SubmitButton busy={busy} busyLabel={t("authCreating", lang)}>
          {t("authCreateKey", lang)}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
