// The weather's words. PURE DATA plus `weatherReport`.
//
// Everything except the weather's own name in the town's top bar, which is a UI label and lives in
// src/lib/strings.js.
//
// VOICE: the Gazette is the Ministry (dry, deadpan, never cheeky). Its forecast is always "Breezy": the
// Gazette's keeper has been saying so for a while ("Our weather section is just the word 'breezy'. It has never
// been wrong."), and the joke is that it never changes. What actually happened goes underneath. Residents are
// townsfolk, clean. Nothing here is ever frightening or harmful: weather in Puttlandia is an inconvenience at
// worst. Every line is checked by tests/weather.test.js.

export const FORECAST = "Breezy.";
export const TOMORROW = "Tomorrow: Breezy. The day after: also Breezy.";

// What the Ministry observed, by kind of weather.
export const OBSERVED = {
  fair: ["Observed: sunshine, and a great deal of it. The Ministry stands by its forecast.", "Observed: a lovely day, which the Ministry considers broadly breezy."],
  overcast: ["Observed: cloud, from one side of the sky to the other. The Ministry stands by its forecast.", "Observed: grey. A sort of committed grey."],
  showers: ["Observed: showers, then more showers. The Ministry stands by its forecast.", "Observed: rain on and off, mostly on."],
  downpour: ["Observed: a proper downpour. The giant duck reports no complaints.", "Observed: rain in quantities the Ministry has had to estimate."],
  fog: ["Observed: fog. The Ministry could not see far enough to observe anything else.", "Observed: fog, with occasional glimpses of the fountain."],
  breezy: ["Observed: breezy. The Ministry is delighted.", "Observed: a breeze. For once, the forecast and the weather agree."],
  snow: ["Observed: snow, gently. The snail has been asked to slow down for safety.", "Observed: snow on the Big Loop and a snowman on the Green, who has not given a name."],
  heat: ["Observed: heat haze over the Big Loop. The fountain is very popular.", "Observed: a hot one. The donut is reported to be softening. It is not a real donut."],
};

// The whimsical days: a story of their own in the Gazette, under the weather box.
export const STORIES = {
  rainbow: { headline: "Rainbow over Puttington", text: "A rainbow appeared over the square this morning and has declined to leave. The Ministry has measured it and confirms all seven colours are present and in order." },
  lostWindmill: { headline: "Windmill reported missing", text: "The windmill on the Big Loop was reported missing at nine. A search was called off at ten, on account of the fog. A sign has been put up where it was. The Ministry expects it back when the weather clears, and asks residents not to look for it in the meantime." },
  bubbleBreeze: { headline: "Bubbles from the fountain", text: "Soap bubbles have been drifting from the fountain since breakfast. Nobody has admitted to anything. The Ministry has decided to enjoy it." },
  leafParade: { headline: "Leaves take the Big Loop", text: "Every leaf in town set off round the Big Loop at once this morning. Residents are asked to give way. The snail has been overtaken for the first time on record." },
};

// What residents say about the day's weather (said once a day, before anything else they say).
export const SAYINGS = {
  fair: ["Lovely day. I've decided to take full credit for it.", "Sun's out. The duck looks very pleased with itself."],
  overcast: ["Bit grey. I'm wearing my cheerful hat to make up for it.", "Cloudy. Good weather for thinking. I've thought of nothing so far."],
  showers: ["Rain again. The duck is thrilled. I am mostly damp.", "I brought an umbrella. It's the first time it's been out since spring."],
  downpour: ["I've never seen rain like it. The fountain's overflowing and it's not even trying.", "Proper rain. I've given up on staying dry and gone for brave."],
  fog: ["Can't see a thing. I've said hello to a lamp post twice.", "Lovely fog. Everyone sounds much closer than they are."],
  breezy: ["Breezy! The Gazette was right. Somebody tell them.", "Hold on to your hat. I didn't, and now it's in Windmill Canton."],
  snow: ["Snow! I've built half a snowman. The other half is a work in progress.", "Mind the paving, it's slippery. I've found that out personally."],
  heat: ["Too hot to golf. I'm going to stand near the fountain and look thoughtful.", "It's so hot the giant donut looks fresh."],
};
export const EVENT_SAYINGS = {
  rainbow: ["Have you seen the rainbow? I've counted the colours. They're all there.", "A rainbow over the square. I'm not leaving until it does."],
  lostWindmill: ["Has anyone seen the windmill? It was there yesterday. It was very big.", "The windmill's gone. I'm not saying it was me. I'm not saying anything."],
  bubbleBreeze: ["Bubbles! From the fountain! I've caught three. They didn't last.", "Nobody knows where the bubbles are coming from. I suspect the duck."],
  leafParade: ["The leaves are all going round the Big Loop. I tried to join in. They were faster.", "Mind the leaves. They're in a hurry today."],
};

// The world map's card line for the day's weather, where the system is (decided: one system for the nation).
export const MAP_LINES = {
  fair: "Fair across Puttlandia.",
  overcast: "Cloud over the middle of the map, moving east.",
  showers: "Showers, moving east. Wipers on.",
  downpour: "A downpour over the middle of the map. Puddles ahead.",
  fog: "Fog over Puttington. Headlights on.",
  breezy: "Breezy across Puttlandia.",
  snow: "Snow over the middle of the map. Drive gently.",
  heat: "Heat haze on the roads. The car is fine. The car has always been fine.",
};
export const MAP_EVENT_LINES = {
  rainbow: "A rainbow over Puttington, visible from most provinces.",
  lostWindmill: "Fog over Puttington. The windmill is said to be missing.",
  bubbleBreeze: "Bubbles drifting east from Puttington.",
  leafParade: "Leaves on the roads, all heading the same way.",
};

function pick(list, salt) {
  let h = 0;
  for (let i = 0; i < salt.length; i += 1) h = (Math.imul(h, 31) + salt.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

// The Gazette's weather box for a day's weather (src/weather/weather.js weatherOn): { forecast, observed,
// tomorrow, story (a whimsical day's, or null) }.
export function weatherReport(weather) {
  return {
    forecast: FORECAST,
    observed: pick(OBSERVED[weather.kind], weather.day),
    tomorrow: TOMORROW,
    story: weather.event ? STORIES[weather.event] : null,
  };
}

// What a resident says about the day's weather.
export function weatherSaying(weather, salt) {
  return pick(weather.event ? EVENT_SAYINGS[weather.event] : SAYINGS[weather.kind], `${weather.day}|${salt}`);
}

// The world map's line about the day's weather.
export function mapLine(weather) {
  return weather.event ? MAP_EVENT_LINES[weather.event] : MAP_LINES[weather.kind];
}