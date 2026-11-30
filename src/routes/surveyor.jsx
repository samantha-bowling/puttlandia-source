import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import DeskShell from "@/components/game/desk/DeskShell";
import { KitDeal, ReleaseQueue } from "@/components/game/desk/Provinces";
import WalkPreview from "@/components/game/desk/WalkPreview";
import { useDesk } from "@/components/game/desk/useDesk";
import { EmptyState, Screen, ScreenHeader, Spinner } from "@/components/game/ui";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/lib/i18n";
import { holdMusic } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { usePuttlandiaSession } from "@/lib/player-session";

export { KitDeal, ReleaseQueue };

// The owner's desk (docs/owners-desk.md): the surveyor's office grown up, where the game is run each month. Laptop
// first; every area also reads on a phone. Its areas, their groups and tabs are one list: src/components/game/desk/areas.jsx.
// The lock is the data rules (base44/entities/TerrainCandidate.jsonc, DeskMark.jsonc, PlayerProfile.jsonc): only an
// admin can read or change what this page shows. This page hiding itself from other people is a courtesy.
export const Route = createFileRoute("/surveyor")({
  ssr: false,
  validateSearch: (search) => ({
    ...(typeof search.area === "string" && /^[a-z]{1,20}$/.test(search.area) ? { area: search.area } : {}),
    ...(typeof search.tab === "string" && /^[a-z]{1,20}$/.test(search.tab) ? { tab: search.tab } : {}),
  }),
  head: () => ({ meta: [{ title: "The Owner's Desk: Puttlandia" }] }),
  component: DeskScreen,
});

function DeskScreen() {
  const { lang, accessibility } = usePuttlandiaSession();
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const isAdmin = user?.role === "admin";
  const { area, tab } = Route.useSearch();
  const desk = useDesk({ isAdmin, lang });
  const { data, loadError, walking, setWalking } = desk;
  // The desk is for listening to voices, not the game's music: it pauses while the desk is open, and comes back on the
  // way out if it was playing.
  useEffect(() => {
    const was = soundFX.musicPlaying;
    holdMusic(true);
    soundFX.stopMusic();
    return () => {
      holdMusic(false);
      if (was) soundFX.startMusic();
    };
  }, []);

  if (isLoadingAuth || !isAdmin) {
    return (
      <Screen>
        <ScreenHeader title={t("deskTitle", lang)} lang={lang} backTo="/town" />
        {isLoadingAuth ? (
          <Spinner label={t("loading", lang)} />
        ) : (
          <EmptyState
            action={
              !user && (
                <button type="button" onClick={() => navigateToLogin()} className="btn btn-primary">
                  {t("surveyorSignIn", lang)}
                </button>
              )
            }
          >
            {t("surveyorDenied", lang)}
          </EmptyState>
        )}
      </Screen>
    );
  }

  return (
    <Screen className="lg:max-w-[1200px]">
      <ScreenHeader title={t("deskTitle", lang)} subtitle={t("deskSub", lang)} lang={lang} backTo="/town" />
      {loadError && <EmptyState>{t("surveyorError", lang)}</EmptyState>}
      {!data && !loadError && <Spinner label={t("loading", lang)} />}
      {data && (
        <>
          {!data.marksLive && <p className="rounded-control bg-tint-butter px-3.5 py-3 text-sm font-extrabold">{t("deskMarksOff", lang)}</p>}
          <DeskShell desk={desk} areaId={area} tabId={tab} />
        </>
      )}
      {walking && <WalkPreview district={walking.district} name={walking.name} accessibility={accessibility} lang={lang} onClose={() => setWalking(null)} />}
    </Screen>
  );
}
