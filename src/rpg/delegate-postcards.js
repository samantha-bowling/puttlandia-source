// The delegate's postcard (docs/design/m7-compendium.md 9.1; the canvas, ArrPostcard): a week before a dealt
// province arrives (from the 24th of the month before, UTC; a monthly built-in or an approved terrain), its delegate
// writes from beyond the frontier: who they are, what home is like, one thing to look for. It waits at the Post Office until the province docks, read or not,
// and never blocks anything. Nothing is stored. PURE.

import { EXTRAS } from "@/lib/world-register";
import { ALMANAC } from "@/lib/chapters/almanac";
import { cleanPack } from "@/lib/chapters/deal";
import { PACKS } from "@/lib/chapters/packs";
import { POSTCARDS } from "@/lib/chapters/words";
import { arrivalLines } from "@/lib/world";

export const POSTCARD_DAY = 24;

const nextMonthOf = (day) => {
  const [y, m] = day.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

// The postcards in the post on `day` ("YYYY-MM-DD"): [{ province, delegate, lines: [3 keys], oddity }]. Every province
// arriving next month (main's `arrivalLines`: the monthly built-ins and approved terrain alike) whose pack reads.
export function postcardsOn(day, { packs = PACKS, terrain = EXTRAS } = {}) {
  if (Number(day.slice(8, 10)) < POSTCARD_DAY) return [];
  const coming = nextMonthOf(day);
  const out = [];
  for (const line of arrivalLines(terrain)) {
    if (line.month !== coming) continue;
    const pack = cleanPack(packs.find((p) => p.province === line.id));
    if (!pack || pack.postcard === null || pack.almanac[1] === null) continue;
    out.push({
      province: pack.province,
      delegate: `local:${pack.province}:${pack.chapter.cast.greeter}`,
      lines: POSTCARDS[pack.theme][pack.postcard],
      oddity: ALMANAC[pack.theme].oddities[pack.almanac[1]].key,
    });
  }
  return out;
}
