// Speakers' own portraits (the owner, 2026-11-24, option A with the face and build tweaks): each person who speaks on
// a card or a drive's bubble is pictured as their own figure, their Polyfork body built with their own knobs (the
// colours, age and build they have in the world), not the body's stock photograph, which several people shared (the
// Records Clerk, the Clerk of the Tribunal and the Head Judge all wore the Professor's).
//
// The pictures are rendered once, ahead of time, by `npm run portraits` (scripts/portraits.mjs) into
// public/portraits/<slug>.webp, and listed with the look each was made from in src/rpg/portraits.json. A picture is
// used only while it matches the look the person has now; a look changed and not yet rendered again falls back to the
// body's stock photograph (and tests/portraits.test.js says so). Nothing is drawn on the player's device.
import { QUESTS, SPEAKERS } from "@/rpg/quests/data";
import { DRIVES, LAGOON_LINE, ROADSIDE } from "@/rpg/pastimes/story-drives";
import { championByKey } from "@/rpg/champion-people";
import { personByKey } from "@/people/registry";
import { hashString } from "@/game/rng";
import MADE from "@/rpg/portraits.json";

// The body's stock photograph on Polyfork (as src/design/scene.jsx portraitOf).
const stockPhoto = (body) => `https://polyfork.dev/files/${body}/renders/hero.png`;

// A speaker's look: { body, params } (the knobs on top of the body's own), or null for the narrator and anyone
// with no figure.
export function lookOf(who) {
  if (!who || who === "narrator") return null;
  if (SPEAKERS[who]) return SPEAKERS[who].body ? { body: SPEAKERS[who].body, params: {} } : null;
  const champ = championByKey(who);
  if (champ) return champ.body ? { body: champ.body, params: {} } : null;
  const person = personByKey(who);
  return person?.id ? { body: person.id, params: { ...(person.params || {}) } } : null;
}

// A file name for a speaker's key ("local:pink-beak-atoll:kiosk-keeper" -> "local_pink-beak-atoll_kiosk-keeper").
export const portraitSlug = (who) => String(who).replace(/[^a-z0-9-]+/gi, "_");

// What a look is known by: its body and its knobs, in a fixed order.
export function lookHash(look) {
  const params = Object.entries(look?.params || {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return (hashString(JSON.stringify([look?.body || null, params])) >>> 0).toString(36);
}

// Everyone who speaks on a card or a drive: the scenes' speakers, the drives' passengers and roadside, and the
// Ministry's own. Sorted, each once.
export function speakersWithPortraits() {
  const who = new Set(Object.keys(SPEAKERS));
  for (const quest of QUESTS) for (const step of quest.steps || []) for (const line of step.scene || []) if (line?.who) who.add(line.who);
  for (const drive of Object.values(DRIVES)) {
    for (const key of [].concat(drive.who || [])) who.add(key);
    for (const key of Object.values(drive.by || {})) who.add(key);
  }
  for (const line of [...ROADSIDE, LAGOON_LINE]) if (line?.who) who.add(line.who);
  return [...who].filter((key) => typeof key === "string" && lookOf(key)).sort();
}

// The looks to render, for the script: [{ who, slug, body, params, hash }].
export function portraitLooks() {
  return speakersWithPortraits().map((who) => {
    const look = lookOf(who);
    return { who, slug: portraitSlug(who), body: look.body, params: look.params, hash: lookHash(look) };
  });
}

// A speaker's photograph: their own portrait while it is current, else their body's stock photograph; null for the
// narrator and anyone with no figure.
export function photoOf(who) {
  const look = lookOf(who);
  if (!look) return null;
  const slug = portraitSlug(who);
  const hash = lookHash(look);
  return MADE[slug] === hash ? `/portraits/${slug}.webp?v=${hash}` : stockPhoto(look.body);
}
