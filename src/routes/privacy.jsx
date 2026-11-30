import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "@/components/game/legal/LegalPage";
import { PRIVACY } from "@/lib/legal";
import { useSettings } from "@/lib/settings";

// The small print, from Settings (docs/terms-and-privacy.md). Readable by anyone, signed in or not.
export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: `${PRIVACY.title}: Puttlandia` }] }),
  component: PrivacyScreen,
});

function PrivacyScreen() {
  const { lang } = useSettings();
  return <LegalPage page={PRIVACY} lang={lang} />;
}
