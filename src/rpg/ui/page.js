import { useMemo } from "react";
import { tf } from "@/lib/i18n";
import { playerStats } from "@/lib/player-stats";
import { useSave } from "@/lib/player-store";

// The storybook's pages (docs/rpg-design.md 10.3): a chapter's opening and closing narration, on the Docket.

// A page of narration: a line chosen by how many holes the player has played, where it says so.
export function pageLines(page, { holes = 0 } = {}) {
  return (page || []).map((line) => (line.atLeast && holes < line.atLeast.holes ? line.otherwise : line.key));
}

export function usePageWords(quest, keys, lang) {
  const save = useSave();
  const holes = useMemo(() => playerStats({ save }).holes, [save]);
  return keys.map((key) => tf(key, lang, { holes: holes.toLocaleString("en-GB") }));
}

