import { getSave } from "@/lib/player-store";
import { papersOf } from "@/lib/papers";
// A Provincial companion's certificate, reserved in the player's name (docs/design/m6-companions-conversations-desk.md
// 1.3, milestone 6 step 6.10): a letter from the province's delegate for as long as it waits (open and not yet
// adopted), and the crate at the garden gate (src/rpg/ui/Home.jsx). Worked out, never stored; it goes when the
// companion is collected. Registered as a letter source by the mount (src/rpg/letters.js setLetterSource).
import { worldState } from "@/lib/world";
import { getWorldProgress } from "@/lib/world-store";
import { heldKind, mayAdopt, openKinds } from "@/rpg/companions/care";
import { progressOf } from "@/rpg/progress";
import { packOf, provincesOf } from "@/rpg/provinces";

// The certificates waiting: [{ id: "pedigree|<kind>", day, from: the delegate, province: its name, key, vars }].
// `provinces` (for Standing) default to the map's own, read as the screens read them.
export function pedigreeLetters(state, today, provinces = worldProvinces()) {
  if (!mayAdopt(state)) return [];
  const progress = progressOf(state, { provinces });
  return openKinds(progress, "provincial")
    .filter((kind) => !heldKind(state, kind.id))
    .map((kind) => {
      const pack = packOf(kind.province);
      if (!pack?.delegate) return null;
      const province = provinces.find((p) => p.id === kind.province)?.name || kind.province;
      return { id: `pedigree|${kind.id}`, day: today, from: pack.delegate, province, key: "compPedigreeLetter", vars: { province } };
    })
    .filter(Boolean);
}

// The provinces as the map has them now (standings for Freedom of a Province, the letters' delegates). Exported for the
// layer's cues, which must count the same progress the papers do (review A5).
export function worldProvinces() {
  try {
    return provincesOf(worldState(getWorldProgress(), { papers: papersOf(getSave()) }));
  } catch {
    return [];
  }
}
