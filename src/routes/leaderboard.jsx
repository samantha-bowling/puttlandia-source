import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DeskScreen, useWideScreen } from "@/design/desk";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { BlankBoard, InviteCard } from "@/components/game/empty-states";
import { timeUntilNextDaily } from "@/lib/holes";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { strokesText, t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { cn } from "@/lib/utils";
import { dispensationWords } from "@/components/game/DispensationMark";

// Today's hole: the player's score against everyone who has challenged them on it. It is all in the player's
// own save (challenges arrive by link), so it needs no account and no network, and nobody else's records
// are ever read (docs/player-data.md).
export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Today's board: Puttlandia" }] }),
  component: BoardScreen,
});

const MEDALS = ["bg-gold", "bg-[#D5D9E6]", "bg-[#E9B48C]"];

function BoardScreen() {
  const calendar = useMemo(() => getDeterministicCalendar(), []);
  const { profile, lang } = usePuttlandiaSession();
  // The countdown is read from the clock after mount, so the server and browser never disagree about it.
  const [countdown, setCountdown] = useState("");
  useEffect(() => setCountdown(timeUntilNextDaily()), []);

  const seed = calendar.dailySeed;
  const mine = profile.results[seed];
  const rows = [
    ...(mine ? [{ key: "me", me: true, strokes: mine.best, d: mine.d || 0 }] : []),
    ...profile.challenges.filter((c) => c.seed === seed).map((c) => ({ key: c.from.join("-"), name: renderName(c.from), strokes: c.target, d: c.d || 0 })),
  ].sort((a, b) => a.strokes - b.strokes || (a.me ? -1 : b.me ? 1 : 0));

  const wide = useWideScreen();
  const Shell = wide ? DeskScreen : Screen;
  return (
    <Shell className="gap-4">
      <ScreenHeader
        title={t("ranksTitle", lang)}
        subtitle={countdown ? tf("ranksSub", lang, { hole: calendar.activeTheme.shortName, time: countdown }) : calendar.activeTheme.shortName}
        lang={lang}
      />

      {wide ? (
        // On a computer, where the player stands and the rule on the left, the ranks on the right.
        <div className="grid grid-cols-[380px_minmax(0,1fr)] items-start gap-14">
          <div className="flex flex-col gap-4">
            {!mine && (
              <div className="flex flex-col gap-3 rounded-key bg-tint-butter p-4">
                <p className="text-read font-extrabold">{t("ranksNotPlayed", lang)}</p>
                <Link to="/play" search={{ mode: "daily" }} className="btn btn-primary mb-1.5 h-14 text-xl">
                  {t("ranksPlay", lang)}
                </Link>
              </div>
            )}
            <p className="text-read font-bold text-dim">{t("ranksRule", lang)}</p>
          </div>
          <div className="flex flex-col gap-4">
            {rows.length > 0 && (
              <ol className="flex flex-col gap-2">
                {rows.map((row, i) => (
                  <li key={row.key} className={cn("surface flex h-14 items-center gap-3 pl-2.5 pr-4", row.me && "shadow-[inset_0_0_0_3px_rgb(var(--pl-ink))]")}>
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-label font-bold", MEDALS[i] || "bg-tint-dune")}>{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-base font-extrabold">{row.me ? t("ranksYou", lang) : row.name}</span>
                    {row.d ? (
                      // Set with dispensations (docs/design/m3a-ground.md 2.5): the small ticket, its words for screen readers.
                      <span role="img" aria-label={dispensationWords(row.d, lang)} className="text-pen" data-testid="board-dispensed">
                        <svg aria-hidden="true" width="20" height="14" viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                          <path d="M2 2h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z" />
                          <path d="M8 2v12" strokeDasharray="1.5 2" />
                        </svg>
                      </span>
                    ) : null}
                    <span className="font-display text-xl font-bold" aria-label={strokesText(row.strokes, lang)}>
                      {row.strokes}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {/* The not-played box on the left says it already: the blank board here has no "You" row. */}
            {rows.length === 0 && <BlankBoard heading={calendar.activeTheme.shortName} you={false} lang={lang} />}
            {rows.every((row) => row.me) && (
              <InviteCard
                action={
                  <Link to="/friends" className="btn btn-secondary mb-1 px-6">
                    {t("ranksAddFriends", lang)}
                  </Link>
                }
              >
                {t("ranksNoRivals", lang)}
              </InviteCard>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Nobody on the board yet: the board itself, blank, with the player's row waiting and the key under it. */}
          {!mine && rows.length === 0 && (
            <>
              <BlankBoard heading={calendar.activeTheme.shortName} lang={lang} />
              <p className="sr-only">{t("ranksNotPlayed", lang)}</p>
              <Link to="/play" search={{ mode: "daily" }} className="btn btn-primary mb-1.5 h-14 text-xl">
                {t("ranksPlay", lang)}
              </Link>
            </>
          )}
          {!mine && rows.length > 0 && (
            <div className="flex flex-col gap-3 rounded-key bg-tint-butter p-4">
              <p className="text-read font-extrabold">{t("ranksNotPlayed", lang)}</p>
              <Link to="/play" search={{ mode: "daily" }} className="btn btn-primary mb-1.5 h-14 text-xl">
                {t("ranksPlay", lang)}
              </Link>
            </div>
          )}
          {rows.length > 0 && (
            <ol className="flex flex-col gap-2">
              {rows.map((row, i) => (
                <li key={row.key} className={cn("surface flex h-14 items-center gap-3 pl-2.5 pr-4", row.me && "shadow-[inset_0_0_0_3px_rgb(var(--pl-ink))]")}>
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-label font-bold", MEDALS[i] || "bg-tint-dune")}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-base font-extrabold">{row.me ? t("ranksYou", lang) : row.name}</span>
                  {row.d ? (
                    // Set with dispensations (docs/design/m3a-ground.md 2.5): the small ticket, its words for screen readers.
                    <span role="img" aria-label={dispensationWords(row.d, lang)} className="text-pen" data-testid="board-dispensed">
                      <svg aria-hidden="true" width="20" height="14" viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                        <path d="M2 2h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z" />
                        <path d="M8 2v12" strokeDasharray="1.5 2" />
                      </svg>
                    </span>
                  ) : null}
                  <span className="font-display text-xl font-bold" aria-label={strokesText(row.strokes, lang)}>
                    {row.strokes}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {rows.every((row) => row.me) && (
            <InviteCard
              action={
                <Link to="/friends" className="btn btn-secondary mb-1 px-6">
                  {t("ranksAddFriends", lang)}
                </Link>
              }
            >
              {t("ranksNoRivals", lang)}
            </InviteCard>
          )}
          <p className="text-center text-note font-bold text-dim">{t("ranksRule", lang)}</p>
        </>
      )}
    </Shell>
  );
}
