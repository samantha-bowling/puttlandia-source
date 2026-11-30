// Version 4's heroes, as the generator really makes them: one sheet per hero (each variant on a straight lane and on
// a shaped route) and a sheet of real daily holes with their weather. For the owner to look over before the switch
// (docs/generator-v4.md). `npx vitest run --config vitest.qa.config.js qa/heroes.qa.js`; pictures in qa/out/.
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { generateHole } from "@/game/generator";
import { HEROES } from "@/game/heroes";
import { getDailyHole } from "@/lib/holes";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { atlasSvg, holeSvg } from "./atlas";

const OUT = new URL("./out/", import.meta.url).pathname;

const caption = (hole, label) => [
  label,
  `${hole.hero ? `${hole.hero.hero} · ${hole.hero.variant}` : "no hero"} · par ${hole.par}`,
  `perfect ${hole.rating.pro} · club ${Number(hole.rating.average).toFixed(1)}${hole.weather?.twist ? ` · ${hole.weather.twist}` : ""}`,
];

it("draws the heroes", { timeout: 7200000 }, () => {
  mkdirSync(OUT, { recursive: true });
  const all = [];
  for (const hero of HEROES) {
    const cards = [];
    hero.variants.forEach((variant, i) => {
      const deal = { hero: hero.id, variant: variant.id };
      const straight = generateHole(`QA-HERO-${hero.id}-${variant.id}-lane`, { hero: deal, layout: ["promenade", "bank", "plaza", "funnel"][i % 4], noWeather: true });
      const shaped = generateHole(`QA-HERO-${hero.id}-${variant.id}-route`, { hero: deal, layout: "route", band: i % 2 ? "testing" : "steady", noWeather: true });
      cards.push(holeSvg(straight, caption(straight, `${variant.id}: straight lane`)));
      cards.push(holeSvg(shaped, caption(shaped, `${variant.id}: shaped route`)));
      all.push(straight, shaped);
    });
    writeFileSync(`${OUT}hero-${hero.id}.svg`, atlasSvg(cards, Math.min(4, cards.length), `Version 4: ${hero.id}`));
  }
  const days = [];
  for (let d = 0; d < 14; d++) {
    const hole = getDailyHole(getDeterministicCalendar(new Date(Date.UTC(2026, 11, 1 + d))));
    days.push(holeSvg(hole, caption(hole, `Daily ${1 + d} December`)));
    all.push(hole);
  }
  writeFileSync(`${OUT}hero-days.svg`, atlasSvg(days, 7, "Version 4: the first fortnight of December's daily holes"));
  const pars = {};
  for (const hole of all) pars[hole.par] = (pars[hole.par] || 0) + 1;
  writeFileSync(`${OUT}hero-summary.json`, JSON.stringify({ holes: all.length, pars, noHero: all.filter((h) => !h.hero).length, fallbacks: all.filter((h) => h.rating.fallback).length }, null, 1));
});
