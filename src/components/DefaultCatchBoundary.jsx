import { Link, useRouter } from "@tanstack/react-router";
import { t } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

export function DefaultCatchBoundary({ error }) {
  const router = useRouter();
  const { lang } = useSettings();
  console.error("[puttlandia] Page error", error);
  // With no signal, the likely cause is a part of the game not yet on this device: say so plainly.
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;

  return (
    <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-paper px-8 text-center">
      <h1 className="font-display text-3xl font-bold">{t(offline ? "offlineTitle" : "errorTitle", lang)}</h1>
      <p className="max-w-xs text-base font-bold text-dim">{t(offline ? "offlineBody" : "errorBody", lang)}</p>
      <button type="button" onClick={() => router.invalidate()} className="btn btn-primary">
        {t("errorRetry", lang)}
      </button>
      <Link to="/" className="btn btn-quiet">
        {t("backToMenu", lang)}
      </Link>
    </div>
  );
}
