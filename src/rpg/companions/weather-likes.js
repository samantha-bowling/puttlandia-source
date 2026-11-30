// A weather it loves (owner, 2026-11-30; rpg-design 12.2's "a weather it loves (the duck and puddles after rain)"). PURE.
//
// Each companion loves one kind of weather, seeded from its own id and never listed: the player learns it by seeing
// the garden on such a day, when it greets the weather with hearts, hops and, for some, a lap of the pond, now and
// then while they are there. It only ever adds delight: no bond, nothing counted, nothing stored. Kinds at home in
// the wet love a wet day; the cold ones, snow; the desert ones, the heat; everyone else draws from the lot.
import { hashString } from "@/game/rng";

// The weathers worth loving: a fair or overcast day is just a day (src/weather/weather.js KINDS).
export const LOVABLE_WEATHER = Object.freeze(["showers", "downpour", "fog", "breezy", "snow", "heat"]);

const WET = ["duck", "mallard", "swan", "puffin", "penguin", "frog", "giant-frog", "hermit-crab", "shore-crab", "reef-crab", "sea-turtle", "koi", "atoll-gull", "stork", "snail", "turbo-snail"];
const COLD = ["reindeer", "mountain-hare", "ibex", "hill-sheep"];
const WARM = ["camel", "tortoise", "red-fire-dragonling", "compsognathus"];
const KIND_LIKES = {
  ...Object.fromEntries(WET.map((k) => [k, ["showers", "downpour"]])),
  ...Object.fromEntries(COLD.map((k) => [k, ["snow"]])),
  ...Object.fromEntries(WARM.map((k) => [k, ["heat"]])),
};

// The weather a companion loves: { id, kind } in, a weather kind out (null for one with no id).
export function lovedWeather(entry) {
  if (!entry?.id) return null;
  const from = KIND_LIKES[entry.kind] || LOVABLE_WEATHER;
  return from[hashString(`weather-like|${entry.id}`) % from.length];
}

// Whether today's weather (weatherOn(day), src/weather/weather.js) is the one it loves.
export const lovesWeather = (entry, weather) => Boolean(weather?.kind) && lovedWeather(entry) === weather.kind;
