// The shared lines of a conversation (docs/rpg-design.md 19.3, docs/design/m6-companions-conversations-desk.md 2.5):
// authored templates by topic and by temperament, never generated prose. DATA ONLY: every value is a key in
// src/lib/strings.js. A hand-written person's own lines (src/people/cast.js, `chat`) are said before these.
//
// Every line here is the townsfolk's register, always clean (the cheek in a conversation is only ever the player's,
// and only from a person's own hand-written set). tests/conversation.test.js holds every key to the voice rules.

import { hashString } from "@/game/rng";

export const BANDS = ["warm", "neutral", "cool"];

// The greeting, by temperament and by how the person regards the player (the layer's Regard, never shown). "again" is
// a second chat the same day; "back" is the first after a week or more away (the `back` tag).
export const GREETINGS = {
  sunny: { warm: "convHi_sunny_warm", neutral: "convHi_sunny_neutral", cool: "convHi_sunny_cool", again: "convAgain_sunny", back: "convBack_sunny" },
  prickly: { warm: "convHi_prickly_warm", neutral: "convHi_prickly_neutral", cool: "convHi_prickly_cool", again: "convAgain_prickly", back: "convBack_prickly" },
  shy: { warm: "convHi_shy_warm", neutral: "convHi_shy_neutral", cool: "convHi_shy_cool", again: "convAgain_shy", back: "convBack_shy" },
  proper: { warm: "convHi_proper_warm", neutral: "convHi_proper_neutral", cool: "convHi_proper_cool", again: "convAgain_proper", back: "convBack_proper" },
  mischief: { warm: "convHi_mischief_warm", neutral: "convHi_mischief_neutral", cool: "convHi_mischief_cool", again: "convAgain_mischief", back: "convBack_mischief" },
};

// The topics the town can always offer, with the player's way of raising each (`ask`), the person's answer by
// temperament (or, for someone they know, by how they know them), and the player's three replies, one per manner.
export const TOPIC_LINES = {
  weather: {
    ask: "convAskWeather",
    answer: { sunny: "convWeather_sunny", prickly: "convWeather_prickly", shy: "convWeather_shy", proper: "convWeather_proper", mischief: "convWeather_mischief" },
    replies: { warm: "convReply_weather_warm", curious: "convReply_weather_curious", wry: "convReply_weather_wry" },
  },
  place: {
    ask: "convAskPlace",
    answer: { sunny: "convPlace_sunny", prickly: "convPlace_prickly", shy: "convPlace_shy", proper: "convPlace_proper", mischief: "convPlace_mischief" },
    replies: { warm: "convReply_place_warm", curious: "convReply_place_curious", wry: "convReply_place_wry" },
  },
  someone: {
    ask: "convAskSomeone",
    // By the tie's kind (src/people/web.js TIE_KINDS), whoever is asked.
    answer: { neighbour: "convTie_neighbour", "old-friends": "convTie_oldFriends", kindred: "convTie_kindred", rival: "convTie_rival", feud: "convTie_feud", "golf-rival": "convTie_golfRival" },
    replies: { warm: "convReply_someone_warm", curious: "convReply_someone_curious", wry: "convReply_someone_wry" },
  },
  intro: {
    ask: "convAskIntro",
    answer: { sunny: "convIntro_sunny", prickly: "convIntro_prickly", shy: "convIntro_shy", proper: "convIntro_proper", mischief: "convIntro_mischief" },
    replies: { warm: "convReply_intro_warm", curious: "convReply_intro_curious", wry: "convReply_intro_wry" },
  },
};

// How a reply landed with them, by temperament: they liked the manner, took it in their stride, or did not care for it.
export const REACTIONS = {
  sunny: { likes: "convReact_sunny_likes", neutral: "convReact_sunny_neutral", dislikes: "convReact_sunny_dislikes" },
  prickly: { likes: "convReact_prickly_likes", neutral: "convReact_prickly_neutral", dislikes: "convReact_prickly_dislikes" },
  shy: { likes: "convReact_shy_likes", neutral: "convReact_shy_neutral", dislikes: "convReact_shy_dislikes" },
  proper: { likes: "convReact_proper_likes", neutral: "convReact_proper_neutral", dislikes: "convReact_proper_dislikes" },
  mischief: { likes: "convReact_mischief_likes", neutral: "convReact_mischief_neutral", dislikes: "convReact_mischief_dislikes" },
};

// More ways to say the same thing (owner, 2026-11-23): a shared line above and the keys that may stand in for it, so
// two people of one temperament seldom answer alike. Which one a person says is `variantOf`: fixed for that person on
// that day, so a conversation reads the same if reopened, and different from the next person's. The line above stays
// the first choice; APPEND-ONLY, like any list of words. Every key here is held to the same rules as the line it
// stands in for (tests/conversation.test.js). Only the person's own words vary; the player's replies and the asks
// stay as they are, so the player always knows what they are choosing.
export const VARIANTS = {
  convHi_sunny_warm: ["convHi_sunny_warm_2"],
  convHi_sunny_neutral: ["convHi_sunny_neutral_2"],
  convHi_sunny_cool: ["convHi_sunny_cool_2"],
  convAgain_sunny: ["convAgain_sunny_2"],
  convBack_sunny: ["convBack_sunny_2"],
  convHi_prickly_warm: ["convHi_prickly_warm_2"],
  convHi_prickly_neutral: ["convHi_prickly_neutral_2"],
  convHi_prickly_cool: ["convHi_prickly_cool_2"],
  convAgain_prickly: ["convAgain_prickly_2"],
  convBack_prickly: ["convBack_prickly_2"],
  convHi_shy_warm: ["convHi_shy_warm_2"],
  convHi_shy_neutral: ["convHi_shy_neutral_2"],
  convHi_shy_cool: ["convHi_shy_cool_2"],
  convAgain_shy: ["convAgain_shy_2"],
  convBack_shy: ["convBack_shy_2"],
  convHi_proper_warm: ["convHi_proper_warm_2"],
  convHi_proper_neutral: ["convHi_proper_neutral_2"],
  convHi_proper_cool: ["convHi_proper_cool_2"],
  convAgain_proper: ["convAgain_proper_2"],
  convBack_proper: ["convBack_proper_2"],
  convHi_mischief_warm: ["convHi_mischief_warm_2"],
  convHi_mischief_neutral: ["convHi_mischief_neutral_2"],
  convHi_mischief_cool: ["convHi_mischief_cool_2"],
  convAgain_mischief: ["convAgain_mischief_2"],
  convBack_mischief: ["convBack_mischief_2"],
  convWeather_sunny: ["convWeather_sunny_2", "convWeather_sunny_3"],
  convWeather_prickly: ["convWeather_prickly_2", "convWeather_prickly_3"],
  convWeather_shy: ["convWeather_shy_2", "convWeather_shy_3"],
  convWeather_proper: ["convWeather_proper_2", "convWeather_proper_3"],
  convWeather_mischief: ["convWeather_mischief_2", "convWeather_mischief_3"],
  convPlace_sunny: ["convPlace_sunny_2", "convPlace_sunny_3"],
  convPlace_prickly: ["convPlace_prickly_2", "convPlace_prickly_3"],
  convPlace_shy: ["convPlace_shy_2", "convPlace_shy_3"],
  convPlace_proper: ["convPlace_proper_2", "convPlace_proper_3"],
  convPlace_mischief: ["convPlace_mischief_2", "convPlace_mischief_3"],
  convTie_neighbour: ["convTie_neighbour_2"],
  convTie_oldFriends: ["convTie_oldFriends_2"],
  convTie_kindred: ["convTie_kindred_2"],
  convTie_rival: ["convTie_rival_2"],
  convTie_feud: ["convTie_feud_2"],
  convTie_golfRival: ["convTie_golfRival_2"],
  convReact_sunny_likes: ["convReact_sunny_likes_2"],
  convReact_sunny_neutral: ["convReact_sunny_neutral_2"],
  convReact_sunny_dislikes: ["convReact_sunny_dislikes_2"],
  convReact_prickly_likes: ["convReact_prickly_likes_2"],
  convReact_prickly_neutral: ["convReact_prickly_neutral_2"],
  convReact_prickly_dislikes: ["convReact_prickly_dislikes_2"],
  convReact_shy_likes: ["convReact_shy_likes_2"],
  convReact_shy_neutral: ["convReact_shy_neutral_2"],
  convReact_shy_dislikes: ["convReact_shy_dislikes_2"],
  convReact_proper_likes: ["convReact_proper_likes_2"],
  convReact_proper_neutral: ["convReact_proper_neutral_2"],
  convReact_proper_dislikes: ["convReact_proper_dislikes_2"],
  convReact_mischief_likes: ["convReact_mischief_likes_2"],
  convReact_mischief_neutral: ["convReact_mischief_neutral_2"],
  convReact_mischief_dislikes: ["convReact_mischief_dislikes_2"],
};

// The key to say for `key`, for one person on one day (`salt`: "<person key>|<day>").
export function variantOf(key, salt) {
  const more = VARIANTS[key];
  if (!more?.length) return key;
  const options = [key, ...more];
  return options[hashString(`${salt}|${key}`) % options.length];
}

// Every key above, for the tests.
export function templateKeys() {
  const keys = [];
  for (const set of Object.values(GREETINGS)) keys.push(...Object.values(set));
  for (const topic of Object.values(TOPIC_LINES)) keys.push(topic.ask, ...Object.values(topic.answer), ...Object.values(topic.replies));
  for (const set of Object.values(REACTIONS)) keys.push(...Object.values(set));
  for (const more of Object.values(VARIANTS)) keys.push(...more);
  return keys;
}

// --- Hand-written sets (milestone 6, step 6.4; the owner's answer to question 3) ---------------------------------
// The eight Puttington keepers and the six rival candidates (the Garage's keeper, the Angler, the Pro Shop's keeper,
// the Gazette's editor, the Pirate Captain, the Magician) have their own words beside their quips: `chat: "<Stem>"`
// in src/people/cast.js, and every key below in strings.js as `chat<Stem>_<part>`. Their own words replace the
// temperament's for these parts; the rest stay shared, for the reasons given.
export const CHAT_STEM = /^[A-Z][A-Za-z]{1,30}$/;
export const CHAT_PARTS = Object.freeze([
  "hi", // the greeting, warm or neutral (the again, back and cool greetings stay their temperament's)
  "weather", // their answer to "Some weather we're having."
  "place", // their answer to "What do you make of {place}?"
  "ownAsk", // their own topic: what the player asks
  "own", // their answer
  "own_warm", // the player's three replies
  "own_curious",
  "own_wry",
  "ownThen_warm", // what they say back to each
  "ownThen_curious",
  "ownThen_wry",
]);
// The topic kinds a hand-written set leaves to the shared templates, and why.
export const SHARED_FOR_EVERYONE = Object.freeze({
  someone: "the answer turns on the kind of tie (friends, a feud, a golf rival), which the web deals per player",
  intro: "an introduction is the web's, from two people's shared interests, and reads the same from anyone",
});
export const chatKey = (stem, part) => `chat${stem}_${part}`;
export const chatKeys = (stem) => CHAT_PARTS.map((part) => chatKey(stem, part));
