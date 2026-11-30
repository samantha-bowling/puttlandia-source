import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Screen, ScreenHeader, Spinner } from "@/components/game/ui";
import ProvinceBuilder from "@/components/game/builder/ProvinceBuilder";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";

// The Province Builder, at the owner's desk (docs/province-builder.md). Owner only: the drafts it keeps are
// admin-only by their data rules (base44/entities/ProvinceDraft.jsonc); this page hiding itself is a courtesy.
// Players never load it: nothing in the game imports the builder.
export const Route = createFileRoute("/surveyor_/builder")({
  ssr: false,
  head: () => ({ meta: [{ title: "Province Builder: Puttlandia" }] }),
  component: BuilderScreen,
});

function BuilderScreen() {
  const { lang } = usePuttlandiaSession();
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  if (isLoadingAuth || user?.role !== "admin") {
    return (
      <Screen>
        <ScreenHeader title={t("builderTitle", lang)} lang={lang} backTo="/surveyor" />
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
  return <ProvinceBuilder lang={lang} />;
}