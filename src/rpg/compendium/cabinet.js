// The compendium's keepsakes (docs/design/m7-compendium.md B19; the canvas, row "Keepsakes from the compendium"):
// the cabinet of curiosities, one curio for every dealt province the player has counted, and the champion's framed
// card on the windowsill, the newest champion met. Worked out from the quests' progress, never stored. PURE.

import { ALMANAC } from "@/lib/chapters/almanac";
import { curioOf } from "@/lib/chapters/curios";
import { cleanPack } from "@/lib/chapters/deal";
import { PACKS } from "@/lib/chapters/packs";
import { provinceOfEpilogue } from "@/rpg/champions";
import { championOf } from "@/rpg/compendium/build";
import { BOSS_PAR } from "@/lib/world-progress";
import { isPlaying } from "@/rpg/runtime";

// The cabinet shows the newest dozen on its shelves (the owner's model has twelve slots); its card lists every one.
export const CABINET_SHOWS = 12;

const newestFirst = (a, b) => (a.done < b.done ? 1 : a.done > b.done ? -1 : b.n - a.n);

// [{ n, province, key, curio }], newest counted first: n the part's number, key the keepsake's words (a string key),
// curio what stands for it on the shelf. Only dealt monthly parts give one (Volume One's chapters have their own).
export function cabinetOf(state, { packs = PACKS } = {}) {
  if (!isPlaying(state)) return [];
  const out = [];
  packs.forEach((raw, i) => {
    const pack = cleanPack(raw);
    const done = state.quests?.[`chapter-${raw?.province}`]?.done;
    if (!pack || !done) return;
    const position = pack.almanac[4];
    const keepsake = position === null ? null : ALMANAC[pack.theme].keepsakes[position];
    if (!keepsake) return;
    out.push({ n: i + 1, province: pack.province, key: keepsake.key, curio: curioOf(pack.theme, position), done });
  });
  return out.sort(newestFirst).map(({ done, ...item }) => item);
}

// The champion whose framed card stands on the windowsill: the newest whose epilogue is done, as
// { province, key, since, card }, or null. `card` is the number on their card (the championship's par).
export function framedChampionOf(state, { packs = PACKS, par = BOSS_PAR } = {}) {
  if (!isPlaying(state)) return null;
  let newest = null;
  for (const [id, entry] of Object.entries(state.quests || {})) {
    const province = entry?.done ? provinceOfEpilogue(id) : null;
    if (!province) continue;
    if (!newest || entry.done > newest.done || (entry.done === newest.done && province > newest.province)) newest = { province, done: entry.done };
  }
  const champ = newest ? championOf(newest.province, packs) : null;
  return champ ? { province: newest.province, key: champ.key, since: champ.since, card: par } : null;
}
