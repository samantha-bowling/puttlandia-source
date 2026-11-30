// Example championships: a three-leg shaped route in the championship band, with the province's signature.
// Writes qa/out/champ-holes.json (for qa/view/shaped.html) and qa/out/champ-examples.svg.
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { composeHole } from "@/game/composer";
import { SIGNATURES } from "@/game/beats";
import { allProvinces } from "@/lib/world";
import { atlasSvg, holeSvg } from "../atlas";

const PICKS = ["milk-geyser", "phantom-walls", "wave-machine", "gear-turnstile"];

it("makes example championships", { timeout: 3600000 }, () => {
  const provinces = allProvinces({ now: new Date(Date.UTC(2026, 10, 8)) });
  const holes = [];
  const cards = [];
  for (const id of PICKS) {
    const province = provinces.find((p) => p.id === SIGNATURES[id].province);
    for (let i = 0; i < 6; i++) {
      const made = composeHole(`CHAMP-${id}-${i}`, { band: "championship", course: { version: 1, signature: { beat: id } } });
      if (!made) continue;
      const { hole, rating } = made;
      hole.theme = province.theme;
      hole.world = { provinceId: province.id, provinceName: province.name, boss: true, poiId: `${province.id}:boss`, tier: 1 };
      hole.title = `${province.name} Championship`;
      holes.push({ ...hole, par: rating.par, rating, signature: id });
      cards.push(holeSvg(hole, [`${province.name}: ${id}`, `${hole.shape} · par ${rating.par} · avg ${rating.average.toFixed(2)} · luck ${rating.luck.toFixed(2)}`]));
      console.log(id, hole.shape, rating.par, rating.average, hole.sections.map((s) => s.beat).join(","));
      break;
    }
  }
  writeFileSync(new URL("../out/champ-holes.json", import.meta.url), JSON.stringify(holes));
  writeFileSync(new URL("../out/champ-examples.svg", import.meta.url), atlasSvg(cards, 4, "Championships: three legs round a set piece, with the province's signature"));
});
