// A finished round, settled. Pure: no storage, no React, no network. `keepRound` (src/lib/round-store.js) hands in the
// round and the player's records as they are stored, and keeps what comes back; the play screen (src/routes/play.jsx)
// keeps the championship's news, shows the result and starts the sheet's timer.
import { championParadeKind } from "@/lib/ace";
import { ALL_COSMETICS as COSMETICS_CATALOG } from "@/lib/cosmetics";
import { resultKind } from "@/lib/holes";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { coinsForResult } from "@/lib/game-data/economy";
import { dayKey, playerView, recordRound } from "@/lib/save";
import { applyWorldResult } from "@/lib/world";
import { papersOf } from "@/lib/papers";
import { firstRoundOf, firstRoundOpens } from "@/lib/first-round";
import { bossFinish, championBallId, tierRecord } from "@/lib/world-progress";

// What goes on the card for a round as it was played: the one place that says so, so the sheet, the stars,
// challenges, the Hall of Aces and coins all agree (telemetry keeps the ball's own strokes). `swung` is every stroke the
// engine counted, penalties in; `waived` is the round's dispensations (Ministry Permits, docs/design/m3a-ground.md 2):
//   { kind: "mulligan", penalty }   a stroke taken back, with any penalty it took: the card loses 1 + penalty
//   { kind: "wings" }               a water penalty waived: the card loses 1
//   { kind: "gimme" }               the ball walked in: the card gains the 1 stroke the gimme counts
//   { kind: "lie" }                 the ball placed: the card is unchanged
// An ace is the first swing holed with nothing waived; an appeal is a card of 1 that is not an ace (only a Mulligan can
// make one). A dispensation changes the card, never the ball. With nothing waived every output is today's.
export const WAIVED_KINDS = Object.freeze(["mulligan", "wings", "gimme", "lie"]);

export function cleanWaived(waived) {
  if (!Array.isArray(waived)) return [];
  return waived
    .filter((entry) => entry && WAIVED_KINDS.includes(entry.kind))
    .slice(0, 12)
    .map((entry) =>
      entry.kind === "mulligan"
        ? { kind: "mulligan", penalty: Math.min(3, Math.max(0, Math.floor(Number(entry.penalty) || 0))) }
        : // Water Wings keeps the stroke whose splash it waived (the engine's number), so a Mulligan of that stroke
          // never strikes the penalty off twice, however the screen was redrawn in between.
          entry.kind === "wings" && Number.isInteger(entry.stroke) && entry.stroke >= 1 && entry.stroke <= 50
          ? { kind: "wings", stroke: entry.stroke }
          : { kind: entry.kind }
    );
}

// The card so far, while the hole is played: the same sum, never below 0 (a Mulligan on the first swing is a clean
// card again, "Stroke 1"). A finished card is never below 1.
export function cardSoFar({ swung, waived = [] }) {
  let card = swung;
  for (const entry of cleanWaived(waived)) {
    if (entry.kind === "mulligan") card -= 1 + entry.penalty;
    if (entry.kind === "wings") card -= 1;
    if (entry.kind === "gimme") card += 1;
  }
  return Math.max(0, card);
}

export function scoreCard({ swung, penalties = 0, waived = [] }) {
  const entries = cleanWaived(waived);
  const card = Math.max(1, cardSoFar({ swung, waived: entries }));
  const ace = swung === 1 && entries.length === 0;
  return { swung, card, penalties, ace, appeal: card === 1 && !ace, waived: entries };
}

// Everything a finished round settles:
//   result        what the result sheet shows
//   save          the save with the round counted (the same object when nothing is counted: a draft, practice)
//   worldProgress the world's stars with this round in (the same object off the map, or in practice)
//   coins, stamps what the round earned
//   championNews  the Gazette's news of a championship won, or won better (or null)
//   champion      { parade, finish } when the champion's celebration is on (or null)
//   sheetDelay    how long the celebration has before the sheet covers it, in ms
// `sections`: on a championship, the strokes each section took this time.
export function settleRound({
  mode,
  hole,
  strokes,
  par,
  seed,
  obstaclesHit,
  penalties = 0,
  waived = [],
  practice: practiceAsked = false,
  calendar,
  province,
  extras,
  save,
  worldProgress,
  sections = null,
  reducedMotion = false,
  now = Date.now(),
  // The map's second lock (src/lib/world.js `worldHoleOpen`): the play screen's rounds ask for it.
  gate = false,
}) {
  let practice = practiceAsked;
  const card = scoreCard({ swung: strokes, penalties, waived });
  const taken = card.card;

  // A championship: the finish held before this round, and whether this round earns the celebration.
  const bossPoi = hole.world?.boss && !practice ? hole.world.poiId : null;
  const finish = bossFinish(taken, par);
  const championBefore = bossPoi ? bossFinish(tierRecord(worldProgress, bossPoi, 1)?.best) : null;
  const parade = bossPoi ? championParadeKind(championBefore, finish) : null;
  const championNews = parade
    ? {
        poiId: bossPoi,
        championship: hole.title || hole.name,
        province: hole.theme?.shortName || hole.world.provinceName,
        finish,
        ball: COSMETICS_CATALOG.find((item) => item.id === championBallId(hole.world.provinceId))?.name || "",
        strokes: taken,
        par,
      }
    : null;

  // A world hole's stars.
  let world = null;
  let progress = worldProgress;
  if (mode === "world" && hole.world && !practice) {
    // With the survey papers held, as every other reading of the map, so its news is the map the player sees (the
    // milestone 3 review, 3.9: without them a province papers opened never announced its next hole).
    // The first round's acts are open to it while it is under way (src/lib/first-round.js), as the play screen's own lock says.
    const opens = firstRoundOpens(firstRoundOf(save, worldProgress, dayKey(now)));
    const outcome = applyWorldResult(worldProgress, hole.world.poiId, hole.world.tier, taken, par, { extras, ace: card.ace, papers: papersOf(save), gate, opens });
    // A place not open on the map (reached by a link alone) counts as practice: no stars, coins or plaque.
    if (outcome.closed) practice = true;
    progress = outcome.progress;
    world = { stars: outcome.stars, aced: outcome.aced, total: outcome.totalStars, news: outcome.news, ...(hole.world.encore ? { encore: hole.world.encore } : {}) };
    // A championship: the best round so far, and the strokes each section took this time.
    if (hole.world.boss)
      world.boss = { best: tierRecord(progress, hole.world.poiId, 1)?.best || taken, sections: hole.sections && sections ? [...sections] : null };
  }

  // The round counted on this device (src/lib/save.js).
  let next = save;
  let coins = 0;
  let bonus = 0;
  let repeat = false;
  let dayFull = false;
  let stamps = [];
  if (mode !== "draft" && !practice) {
    const outcome = recordRound(
      save,
      {
        mode,
        seed,
        strokes: taken,
        par,
        obstaclesHit,
        remixId: mode === "remix" ? calendar.activeRemix.id : undefined,
        coinMultiplier: calendar.specialEvent.coinMultiplier,
        // A hole in one gets a plaque in the Hall of Aces; an Ace on Appeal never does (`aced` says which).
        ace: card.ace ? { title: hole.title || hole.name, province, poi: hole.world?.poiId, tier: hole.world?.tier } : undefined,
        aced: card.ace,
        // How many dispensations changed this card: kept with the best, so every challenge link carries it.
        dispensed: card.waived.length,
      },
      now,
    );
    next = outcome.save;
    // A hole finished again today pays a token and says so (docs/economy.md, decision 42).
    repeat = Boolean(outcome.repeat);
    dayFull = Boolean(outcome.dayFull);
    coins = outcome.coins ?? coinsForResult(taken, par, calendar.specialEvent.coinMultiplier, mode, repeat, card.ace);
    // The daily bonus, once the shop is open: its own line on the result sheet ("First hole today").
    bonus = outcome.bonus || 0;
    stamps = (outcome.earned || []).map((id) => ACHIEVEMENT_RULES.find((rule) => rule.id === id)).filter(Boolean);
  }

  const result = {
    strokes: taken,
    par,
    world,
    kind: resultKind(taken, par, { ace: card.ace, appeal: card.appeal }),
    // The card's dispensations, for the scorecard strip: only when there were any, so with none the result is today's.
    ...(card.waived.length ? { waived: card.waived } : {}),
    coins,
    bonus,
    repeat,
    dayFull,
    streak: playerView(next, dayKey(now)).current_streak,
    stamps,
    draft: mode === "draft",
    practice,
  };
  // Let the celebration land before the sheet covers it. A hole-in-one parade says when it is over (its "done"
  // beat); this is only in case it never does.
  const paradeOn = (card.ace || (Boolean(parade) && !practice)) && !reducedMotion;
  // An Ace on Appeal's stamp has its moment before the sheet, calm or not (docs/design/m3a-ground.md 2.4).
  const sheetDelay = card.appeal && !paradeOn ? (reducedMotion ? 1200 : 1800) : reducedMotion ? 350 : paradeOn ? 7000 : 1500;

  // What happened, for anything listening (src/lib/facts.js). A practice round or a draft is not a round played.
  const facts =
    mode === "draft" || practice
      ? []
      : [
          {
            kind: "round.finished",
            data: {
              mode,
              province: province || null,
              tier: hole.world?.tier ?? null,
              poi: hole.world?.poiId ?? null,
              strokes: taken,
              swung: strokes,
              par,
              ace: Boolean(card.ace),
              result: result.kind,
              // The card, as dispensations wrote it (docs/design/m3a-ground.md 2.1): how many, and whether on appeal.
              // Only when there were any, so with none the fact is today's.
              ...(card.waived.length ? { card: taken, waived: card.waived.length, appeal: Boolean(card.appeal) } : {}),
              // The hole was finished already today on this device: anything that pays for rounds can weigh it.
              repeat,
            },
          },
        ];

  // A championship not open counts nothing, so it has no news and no champion's celebration either.
  const counted = !practice;
  return { result, save: next, worldProgress: progress, coins, stamps, championNews: counted ? championNews : null, champion: parade && counted ? { parade, finish } : null, sheetDelay, facts };
}
