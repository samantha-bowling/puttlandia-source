import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "@/components/game/legal/LegalPage";
import { TERMS } from "@/lib/legal";
import { useSettings } from "@/lib/settings";

// The small print, from Settings (docs/terms-and-privacy.md). Readable by anyone, signed in or not.
export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: `${TERMS.title}: Puttlandia` }] }),
  component: TermsScreen,
});

function TermsScreen() {
  const { lang } = useSettings();
  return <LegalPage page={TERMS} lang={lang} />;
}
