import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { Screen } from "@/components/game/ui";
import { openMinistryDoor } from "@/lib/ministry-door";
import { t } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";
import { Slot, useSlot } from "@/lib/slots";

// The player's cottage and garden: Ministry Permits' home screen (docs/home.md). The screen itself is the layer's
// (slot "home.screen", filled once the cottage is the player's); without the layer, or before the cottage is theirs,
// the plot is simply to let, and the village is a tap away.
// A friend's garden arrives as `?tour=` (src/rpg/tour.js): the layer shows it (slot "home.tour"), checking it on open.
// The Pro Shop's Home & Garden counter sends `?try=<shop piece id>` ("Try it in my garden"): the garden opens in Arrange
// with that furnishing in hand, before a coin is spent.
export const Route = createFileRoute("/home")({
  validateSearch: (search) => ({
    ...(typeof search.tour === "string" && /^[A-Za-z0-9_-]{1,6000}$/.test(search.tour) ? { tour: search.tour } : {}),
    ...(typeof search.try === "string" && /^shop-home-[a-z0-9-]{1,60}$/.test(search.try) ? { try: search.try } : {}),
  }),
  head: () => ({ meta: [{ title: "Your cottage: Puttlandia" }] }),
  component: HomeRoute,
});

function HomeRoute() {
  const { lang } = usePuttlandiaSession();
  const { tour, try: tryPiece } = Route.useSearch();
  const filled = useSlot("home.screen").length > 0;
  const touring = useSlot("home.tour").length > 0;
  const [asked, setAsked] = useState(false);

  // The layer opens with the page; this waits for it once (it answers at once with the flag off).
  useEffect(() => {
    let live = true;
    openMinistryDoor().then(() => live && setAsked(true));
    return () => {
      live = false;
    };
  }, []);

  if (tour && touring) return <Slot name="home.tour" code={tour} />;
  if (filled && !tour) return <Slot name="home.screen" tryPiece={tryPiece || null} />;
  if (!asked) return <div className="fixed inset-0 bg-sky" />;
  return (
    <Screen>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {/* A friend's garden tour without the layer (a tester shared it with someone who has no key): not a broken
            page, the story it belongs to, coming. */}
        <h1 className="wordmark text-page">{t(tour ? "homeTourSoon" : "homeNotYours", lang)}</h1>
        <p className="text-read font-bold text-dim">{t(tour ? "homeTourSoonLine" : "homeNotYoursLine", lang)}</p>
        <Link to="/town" className="btn btn-primary">
          <ChevronLeft aria-hidden="true" size={22} strokeWidth={2.8} />
          {t("homeLeave", lang)}
        </Link>
      </div>
    </Screen>
  );
}
