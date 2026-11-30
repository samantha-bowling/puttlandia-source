import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { GoogleIcon } from "./GoogleIcon";
import { signInWithProvider } from "@/lib/authMfaFlow";
import { returnToSearch } from "@/lib/authReturnTo";
import { authErrorText } from "@/lib/authErrors";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Small pieces the auth pages share.

export function AuthError({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="rounded-tile bg-tint-blush px-3.5 py-2.5 text-read font-bold">
      {children}
    </div>
  );
}

export function SubmitButton({ busy, busyLabel, children, disabled, ...props }) {
  return (
    <button type="submit" className="btn btn-primary mb-1.5 w-full gap-2 text-2xl" disabled={busy || disabled} {...props}>
      {busy ? (
        <>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function GoogleButton({ returnTo, onError, lang }) {
  return (
    <button
      type="button"
      className="btn btn-secondary mb-1 w-full gap-2.5 font-body text-speech font-extrabold"
      onClick={() => signInWithProvider("google", returnTo).catch((err) => onError(authErrorText(err, "authErrGoogle", lang)))}
    >
      <GoogleIcon className="h-5 w-5" />
      {t("authGoogle", lang)}
    </button>
  );
}

export function OrDivider({ lang }) {
  return <p className="text-center text-note font-bold text-dim">{t("authOr", lang)}</p>;
}

// One labelled box. `children` sits beside the label (the "forgot password" link), and comes before the box when tabbing.
export function AuthField({ id, label, children, ...input }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <label htmlFor={id} className="text-note font-extrabold">
          {label}
        </label>
        {children}
      </div>
      <input id={id} className="field selectable" {...input} />
    </div>
  );
}

// A link between auth screens that carries the way back (?returnTo=) along. Readable, and at least 44px to press.
export function AuthLink({ to, returnTo, className, children }) {
  return (
    <Link to={to} search={returnToSearch(returnTo)} className={cn("inline-flex min-h-11 items-center font-extrabold text-ink underline", className)}>
      {children}
    </Link>
  );
}

// Sign in, or create an account: both offered up front.
export function AuthTabs({ current, returnTo, lang }) {
  const tab = (to, key) => (
    <Link to={to} search={returnToSearch(returnTo)} aria-current={to === current ? "page" : undefined} className={cn("flex min-h-11 items-center justify-center rounded-tile font-display text-label font-semibold", to === current ? "bg-ink text-paper" : "text-ink")}>
      {t(key, lang)}
    </Link>
  );
  return (
    <nav aria-label={t("authEyebrow", lang)} className="grid grid-cols-2 gap-1 rounded-control bg-tint-dune p-1">
      {tab("/login", "authTabSignIn")}
      {tab("/register", "authTabRegister")}
    </nav>
  );
}
