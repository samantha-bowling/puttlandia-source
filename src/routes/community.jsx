import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { GameIcon } from "@/components/game/icons";
import { DeskScreen, useWideScreen } from "@/design/desk";
import { BlueprintArt } from "@/components/game/town/Workshop";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { useDrawer } from "@/lib/hole-drawer";
import { lookById } from "@/lib/holes";
import { t, tf } from "@/lib/i18n";
import { shareLink } from "@/lib/share";
import { nameToParam } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { IconTile } from "@/design/primitives";
import { cn } from "@/lib/utils";
import { HeroArt, heroName } from "@/components/game/course-builder/HeroKit";

// Citizen-built holes on this device: the ones the player built and shared, and the ones sent to them.
// A hole travels inside its own link (src/lib/holes.js), so there is no shared gallery and no account
// needed to share one (docs/player-data.md).
export const Route = createFileRoute("/community")({
  head: () => ({ meta: [{ title: "Citizen-built holes: Puttlandia" }] }),
  component: CommunityScreen,
});

function CommunityScreen() {
  const { save, lang } = usePuttlandiaSession();
  const holes = useDrawer();

  const copy = (code, title) => {
    const from = nameToParam(save.name);
    const url = `${window.location.origin}/play?mode=custom&h=${code}${from ? `&from=${from}` : ""}`;
    shareLink({ title: t("shareChallengeTitle", lang), text: tf("shareBuiltHole", lang, { title }), url }).then((outcome) => {
      if (outcome === "copied") toast(t("resultCopied", lang));
      else if (outcome === "failed") toast(t("shareCopyFailed", lang));
    });
  };

  const build = (
    <Link to="/builder" className="btn btn-secondary mb-1 gap-1.5">
      <Plus aria-hidden="true" size={18} strokeWidth={3} />
      {t("communityBuild", lang)}
    </Link>
  );

  const wide = useWideScreen();
  const Shell = wide ? DeskScreen : Screen;
  return (
    <Shell>
      <ScreenHeader title={t("communityTitle", lang)} subtitle={t("communitySub", lang)} lang={lang} backTo="/modes" action={wide && holes.length > 0 ? build : null} />

      {holes.length === 0 && wide ? (
        // On a computer, an empty shelf is one wide invitation with a blueprint.
        <section className="grid grid-cols-[240px_minmax(0,1fr)] items-center gap-10 rounded-sheet bg-tint-sand p-10">
          <BlueprintArt className="w-full rounded-card" />
          <div className="flex max-w-md flex-col gap-4">
            <p className="text-label font-bold leading-snug">{t("communityEmpty", lang)}</p>
            <div className="w-64">{build}</div>
          </div>
        </section>
      ) : holes.length === 0 ? (
        // On a phone, the same blueprint in a card, the key to build under it.
        <section className="flex flex-col gap-4 rounded-card bg-white p-4 text-center shadow-lip">
          <BlueprintArt className="mx-auto w-full max-w-[280px] rounded-tile" />
          <p className="m-0 text-read font-bold leading-snug">{t("communityEmpty", lang)}</p>
          <Link to="/builder" className="btn btn-primary mb-1.5 gap-1.5">
            <Plus aria-hidden="true" size={18} strokeWidth={3} />
            {t("communityBuild", lang)}
          </Link>
        </section>
      ) : (
        <>
          <ul className={cn("gap-3", wide ? "grid grid-cols-3 gap-5" : "flex flex-col")}>
            {holes.map(({ code, hole, mine }) => {
              const theme = lookById(hole.themeId);
              return (
                <li key={code} className="flex items-center gap-2">
                  <Link
                    to="/play"
                    search={{ mode: "custom", h: code }}
                    className="btn mb-1 min-w-0 flex-1 items-center justify-start gap-3.5 rounded-3xl bg-white p-3.5 text-left font-body shadow-lip"
                  >
                    <IconTile className="text-white" style={{ background: theme.turfColor, boxShadow: `inset 0 0 0 4px ${theme.wallColor}` }}>
                      <GameIcon name={theme.icon} size={24} />
                    </IconTile>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="line-clamp-2 font-display text-name font-bold leading-tight">{hole.title}</span>
                      {/* A hole with a hero says which (owner, 2026-11-27): the piece a player remembers. */}
                      {hole.hero && (
                        <span className="flex items-center gap-1.5 text-note font-extrabold text-ink">
                          <HeroArt id={hole.hero.k} size={22} className="rounded-md" />
                          {heroName(hole.hero.k, lang)}
                        </span>
                      )}
                      <span className="text-note font-bold text-dim">
                        {tf("parN", lang, { n: hole.par })}. {t(mine ? "communityMine" : "communitySent", lang)}
                      </span>
                    </span>
                  </Link>
                  <button type="button" onClick={() => copy(code, hole.title)} aria-label={tf("communityShare", lang, { title: hole.title })} className="btn btn-icon mb-1 shrink-0">
                    <Send aria-hidden="true" size={18} strokeWidth={2.6} />
                  </button>
                </li>
              );
            })}
          </ul>
          {!wide && build}
        </>
      )}
    </Shell>
  );
}
