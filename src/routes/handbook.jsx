import { createFileRoute } from "@tanstack/react-router";
import Handbook from "@/components/game/handbook/Handbook";
import { useSettings } from "@/lib/settings";

// The Visitor's Handbook, from Settings and the BETA card (src/lib/handbook.js, planning doc handbook). Readable by anyone.
export const Route = createFileRoute("/handbook")({
  head: () => ({ meta: [{ title: "The Visitor's Handbook: Puttlandia" }] }),
  component: HandbookScreen,
});

function HandbookScreen() {
  const { lang } = useSettings();
  return <Handbook lang={lang} />;
}
