import { Link } from "@tanstack/react-router";
import { t } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

export function NotFound() {
  const { lang } = useSettings();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-paper px-8 text-center">
      <p className="wordmark text-7xl">404</p>
      <h1 className="font-display text-3xl font-bold">{t("notFoundTitle", lang)}</h1>
      <p className="max-w-xs text-base font-bold text-dim">{t("notFoundBody", lang)}</p>
      <Link to="/" className="btn btn-primary">
        {t("backToMenu", lang)}
      </Link>
    </div>
  );
}
