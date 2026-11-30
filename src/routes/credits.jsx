import { createFileRoute } from "@tanstack/react-router";
import Credits from "@/components/game/handbook/Credits";
import { useSettings } from "@/lib/settings";

// The credits, from Settings and the end of the handbook (src/lib/handbook.js). Readable by anyone.
export const Route = createFileRoute("/credits")({
  head: () => ({ meta: [{ title: "Credits: Puttlandia" }] }),
  component: CreditsScreen,
});

function CreditsScreen() {
  const { lang } = useSettings();
  return <Credits lang={lang} />;
}
