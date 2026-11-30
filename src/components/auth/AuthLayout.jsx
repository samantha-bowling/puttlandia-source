import { ChevronLeft } from "lucide-react";
import { t } from "@/lib/i18n";

// The sign-in screens, dressed as the game's own. Signing in is optional, so every one has a way back to the game.
//   returnTo   where "back" goes (already checked by safeReturnTo)
export function AuthLayout({ title, subtitle, returnTo = "/", lang, children }) {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 pb-8 safe-top">
        <div className="flex items-center gap-3">
          <a href={returnTo} aria-label={t("authBack", lang)} className="btn btn-icon shrink-0">
            <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.8} />
          </a>
          <p className="eyebrow">{t("authEyebrow", lang)}</p>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-page font-bold leading-[1.1]">{title}</h1>
          {subtitle && <p className="text-read font-bold text-dim">{subtitle}</p>}
        </div>
        {children}
        <a href={returnTo} className="mt-auto flex min-h-12 items-center justify-center pt-2 font-display text-label font-semibold text-dim">
          {t("authGuest", lang)}
        </a>
      </main>
    </div>
  );
}
