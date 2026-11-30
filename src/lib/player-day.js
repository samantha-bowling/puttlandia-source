// The player on a day: one read-only view of what is open and what is waiting for them, like townDay
// (src/lib/town-day.js) for the town. PURE and stores nothing: screens pass in what they already read (the
// player's view of their save, their world progress and the provinces on the register), and the menu,
// Puttington and the passport all read the same answers.
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { weeklyHoleSeeds } from "@/lib/holes";
import { isFirstDay, menuState, nextOnMap, waitingChallenges, weeklyStanding } from "@/lib/front-door";
import { worldState } from "@/lib/world";
import { firstRoundState } from "@/lib/first-round";
import { dayKey } from "@/lib/clock";

//   profile   the save as the screens read it (playerView in src/lib/save.js)
//   world     the world progress (src/lib/world-store.js)
//   extras    the provinces on the register; `now` the moment the map is drawn for (both as worldState takes)
//   loaded    whether this device's save has been read yet (until then the menu is the one most players get)
// Returns:
//   day          "YYYY-MM-DD"; calendar the day's calendar
//   map          worldState: provinces, holes and championships, open or locked
//   next         the hole the map points at next, with its province, or null
//   playedToday  today's hole is done
//   menu         "first" | "today" | "done" (menuState in src/lib/front-door.js)
//   firstDay     papers stamped, no star on the map yet (isFirstDay), or the first round under way: the menu leads with
//                the first province hole, or the round's next act
//   firstRound   the first round (src/lib/first-round.js firstRoundState): { active, nextAct, ... }
//   waiting      challenges received and not yet played
//   weekly       this week's holes: { finished, total, next }
// `papers`: the sets of survey papers held (src/lib/papers.js), which open frontier gates as stars do.
export function playerDay({ profile, world, extras, now, loaded = true, calendar = getDeterministicCalendar(), papers = 0 }) {
  const map = worldState(world, { now, extras, papers });
  const playedToday = Boolean(profile.results[calendar.dailySeed]);
  const next = nextOnMap(map);
  const firstRound = firstRoundState({ holes: profile.holes_played, results: profile.results, progress: world, days: profile.days || [], today: dayKey(now || Date.now()) });
  return {
    day: calendar.dateKey,
    calendar,
    map,
    next,
    playedToday,
    menu: loaded ? menuState({ holesPlayed: profile.holes_played, playedToday }) : "today",
    firstDay: loaded && Boolean(next) && (firstRound.active || isFirstDay({ holesPlayed: profile.holes_played, stars: map.stars, next })),
    firstRound: loaded ? firstRound : { active: false, complete: false, nextAct: null, acts: [] },
    waiting: waitingChallenges(profile.challenges, profile.results),
    weekly: weeklyStanding(weeklyHoleSeeds(calendar), profile.weekly_completed_seeds),
  };
}
