import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Send } from "lucide-react";
import { toast } from "sonner";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { ChallengeRack } from "@/components/game/empty-states";
import { DeskScreen, useWideScreen } from "@/design/desk";
import { Envelope, Postcard, Postmark, Stamp } from "@/components/game/post/paper";
import DispensationMark from "@/components/game/DispensationMark";
import { formatDate } from "@/lib/clock";
import { GENERATOR_VERSION, LAUNCH_VERSION } from "@/game/version";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { strokesText, t, tf } from "@/lib/i18n";
import { shareLink } from "@/lib/share";
import { nameToParam, renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";

// The Post Office: challenges by link. Send today's hole with your score to beat; every challenge someone
// sends you is kept in your save and listed here. There are no friend lists or accounts to look up: players
// never read each other's records (docs/player-data.md), so a challenge carries everything it needs: the
// hole, the score, and the sender's name as two numbers.
export const Route = createFileRoute("/friends")({
  head: () => ({ meta: [{ title: "Post Office: Puttlandia" }] }),
  component: PostOfficeScreen,
});

function PostOfficeScreen() {
  const { profile, save, lang } = usePuttlandiaSession();
  const calendar = useMemo(() => getDeterministicCalendar(), []);
  const today = calendar.dailySeed;
  const mine = profile.results[today];
  // Links are built from the browser's address after mount, so the server and browser agree on the first render.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const unopened = profile.challenges.filter((challenge) => !profile.results[challenge.seed]?.best).length;

  const send = () => {
    const from = nameToParam(save.name);
    const url = `${origin}/play?mode=duel&seed=${encodeURIComponent(today)}&target=${mine?.best || ""}&v=${GENERATOR_VERSION}${from ? `&from=${from}` : ""}${mine?.best && mine.d ? `&d=${mine.d}` : ""}`.replace("&target=&", "&");
    const text = mine?.best ? tf("shareChallengeToday", lang, { strokes: mine.best }) : t("shareChallengeTodayOpen", lang);
    shareLink({ title: t("shareChallengeTitle", lang), text, url }).then((outcome) => {
      if (outcome === "copied") toast(t("resultCopied", lang));
      else if (outcome === "failed") toast(t("shareCopyFailed", lang));
    });
  };

  const wide = useWideScreen();
  const Shell = wide ? DeskScreen : Screen;
  return (
    <Shell>
      <ScreenHeader title={t("friendsTitle", lang)} lang={lang} />

      {wide ? (
        // On a computer, the postcard with room to be one, and both ways to challenge someone under it, on the left;
        // what has arrived on the right.
        <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start gap-14">
          <div className="flex flex-col gap-5">
            {/* Sending: a postcard with today's hole on it, and the score to beat if there is one. */}
            <Postcard
              footer={
                <button type="button" onClick={send} disabled={!origin} className="btn btn-primary h-[52px] gap-2 text-label">
                  <Copy aria-hidden="true" size={18} strokeWidth={2.6} />
                  {t("postSendCopy", lang)}
                </button>
              }
            >
              <h2 className="font-body text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("postSendTitle", lang)}</h2>
              <p className="font-hand text-key font-semibold leading-tight text-pen">{t("postcardLine", lang)}</p>
              <p className="text-note font-bold text-dim">{mine ? tf("postSendWith", lang, { strokes: strokesText(mine.best, lang) }) : t("postSendWithout", lang)}</p>
            </Postcard>
            <Link to="/play" search={{ mode: "duel" }} className="btn btn-secondary mb-1">
              {t("townPostDuel", lang)}
            </Link>
          </div>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h2 className="font-display text-head font-bold">{t("postReceivedTitle", lang)}</h2>
              {unopened > 0 && <span className="whitespace-nowrap text-note font-extrabold text-dim">{unopened === 1 ? t("postUnopenedOne", lang) : tf("postUnopened", lang, { n: unopened })}</span>}
            </div>
            {profile.challenges.length === 0 ? (
              <ChallengeRack>{t("postReceivedEmpty", lang)}</ChallengeRack>
            ) : (
              <ul className="flex flex-col gap-3">
                {profile.challenges.map((challenge) => {
                  const best = profile.results[challenge.seed]?.best;
                  // A challenge from an older version of the holes was set on another course: never won or lost here.
                  const status = (challenge.v || LAUNCH_VERSION) < GENERATOR_VERSION ? "postRebuilt" : !best ? "postToPlay" : best < challenge.target ? "postWon" : best === challenge.target ? "postTied" : "postLost";
                  const day = postedOn(challenge.day || challenge.seed);
                  return (
                    <li key={`${challenge.seed}|${challenge.from.join("-")}`}>
                      <Envelope>
                        <div className="flex items-start gap-3 pb-3">
                          <div className="flex min-w-0 flex-1 flex-col pr-4">
                            <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("postFrom", lang)}</span>
                            <span className="break-words font-hand text-page font-bold leading-[1.05]">{renderName(challenge.from)}</span>
                          </div>
                          {/* The postmark is struck over the stamp's edge, as it would be. */}
                          <span className="relative shrink-0">
                            <Stamp label={t("postToBeat", lang)}>{challenge.target}</Stamp>
                            <span className="absolute -bottom-3 -left-9">
                              <Postmark town={t("postPostmark", lang)} day={day} />
                            </span>
                          </span>
                        </div>
                        <p className="text-read font-bold text-dim">
                          {tf(challenge.seed === today ? "postTodayTarget" : "postTarget", lang, { n: challenge.target })} {tf(status, lang, { n: best || 0 })}
                        </p>
                        {challenge.d ? <DispensationMark n={challenge.d} lang={lang} className="self-start" /> : null}
                        <Link
                          to="/play"
                          search={{ mode: "duel", seed: challenge.seed, target: challenge.target, from: nameToParam(challenge.from), ...(challenge.d ? { d: challenge.d } : {}), ...(challenge.v ? { v: challenge.v } : {}) }}
                          className={best ? "btn btn-secondary" : "btn h-12 gap-2 rounded-control bg-tint-sky text-label font-semibold shadow-lip"}
                        >
                          <Send aria-hidden="true" size={16} strokeWidth={2.6} />
                          {t(best ? "postPlayAgain" : "postOpenPlay", lang)}
                        </Link>
                      </Envelope>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <>
          {/* Sending: a postcard with today's hole on it, and the score to beat if there is one. */}
          <Postcard
            footer={
              <button type="button" onClick={send} disabled={!origin} className="btn btn-primary h-[52px] gap-2 text-label">
                <Copy aria-hidden="true" size={18} strokeWidth={2.6} />
                {t("postSendCopy", lang)}
              </button>
            }
          >
            <h2 className="font-body text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("postSendTitle", lang)}</h2>
            <p className="font-hand text-key font-semibold leading-tight text-pen">{t("postcardLine", lang)}</p>
            <p className="text-note font-bold text-dim">{mine ? tf("postSendWith", lang, { strokes: strokesText(mine.best, lang) }) : t("postSendWithout", lang)}</p>
          </Postcard>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h2 className="font-display text-head font-bold">{t("postReceivedTitle", lang)}</h2>
              {unopened > 0 && <span className="whitespace-nowrap text-note font-extrabold text-dim">{unopened === 1 ? t("postUnopenedOne", lang) : tf("postUnopened", lang, { n: unopened })}</span>}
            </div>
            {profile.challenges.length === 0 ? (
              <ChallengeRack>{t("postReceivedEmpty", lang)}</ChallengeRack>
            ) : (
              <ul className="flex flex-col gap-3">
                {profile.challenges.map((challenge) => {
                  const best = profile.results[challenge.seed]?.best;
                  // A challenge from an older version of the holes was set on another course: never won or lost here.
                  const status = (challenge.v || LAUNCH_VERSION) < GENERATOR_VERSION ? "postRebuilt" : !best ? "postToPlay" : best < challenge.target ? "postWon" : best === challenge.target ? "postTied" : "postLost";
                  const day = postedOn(challenge.day || challenge.seed);
                  return (
                    <li key={`${challenge.seed}|${challenge.from.join("-")}`}>
                      <Envelope>
                        <div className="flex items-start gap-3 pb-3">
                          <div className="flex min-w-0 flex-1 flex-col pr-4">
                            <span className="text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("postFrom", lang)}</span>
                            <span className="break-words font-hand text-page font-bold leading-[1.05]">{renderName(challenge.from)}</span>
                          </div>
                          {/* The postmark is struck over the stamp's edge, as it would be. */}
                          <span className="relative shrink-0">
                            <Stamp label={t("postToBeat", lang)}>{challenge.target}</Stamp>
                            <span className="absolute -bottom-3 -left-9">
                              <Postmark town={t("postPostmark", lang)} day={day} />
                            </span>
                          </span>
                        </div>
                        <p className="text-read font-bold text-dim">
                          {tf(challenge.seed === today ? "postTodayTarget" : "postTarget", lang, { n: challenge.target })} {tf(status, lang, { n: best || 0 })}
                        </p>
                        {challenge.d ? <DispensationMark n={challenge.d} lang={lang} className="self-start" /> : null}
                        <Link
                          to="/play"
                          search={{ mode: "duel", seed: challenge.seed, target: challenge.target, from: nameToParam(challenge.from), ...(challenge.d ? { d: challenge.d } : {}), ...(challenge.v ? { v: challenge.v } : {}) }}
                          className={best ? "btn btn-secondary" : "btn h-12 gap-2 rounded-control bg-tint-sky text-label font-semibold shadow-lip"}
                        >
                          <Send aria-hidden="true" size={16} strokeWidth={2.6} />
                          {t(best ? "postPlayAgain" : "postOpenPlay", lang)}
                        </Link>
                      </Envelope>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </Shell>
  );
}

// The day a challenge arrived, for its postmark ("10 Nov"): its day, or the date in its seed.
function postedOn(seed) {
  const match = /(\d{4}-\d{2}-\d{2})/.exec(seed || "");
  return match ? formatDate(new Date(`${match[1]}T12:00:00Z`), { day: "numeric", month: "short" }) : "";
}

