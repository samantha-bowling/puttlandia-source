// What is true on a day, for anyone who speaks: the tags a topical line can name (chatterTags in
// src/dialogue/engine.js, plus the day's weather and its whimsical day) and the weather itself. PURE.
import { chatterTags } from "@/dialogue/engine";
import { weatherOn } from "@/weather/weather";
import { temperamentOf } from "@/people/web";

// `day` is "YYYY-MM-DD" (UTC). `player` is what chatterTags reads ({ calendar, save, profile, now, hour }); leave
// it out for the Chronicle's townsfolk, who only need the day. `now` defaults to midday on `day`.
// Returns { day, tags, weather }. Given `player.person` (a person key), also says who is speaking: a
// `temperament:<kind>` tag and `temperament`, which picks that person's variant of a line (docs/social-web.md).
export function contextOn(day, player = {}) {
  const now = player.now || new Date(`${day}T12:00:00Z`);
  const tags = chatterTags({ ...player, now });
  const weather = weatherOn(day);
  tags.add(`weather:${weather.kind}`);
  if (weather.event) tags.add(`whimsy:${weather.event}`);
  if (!player.person) return { day, tags, weather };
  const temperament = temperamentOf(player.person);
  tags.add(`temperament:${temperament}`);
  return { day, tags, weather, temperament };
}
