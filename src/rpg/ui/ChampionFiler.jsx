import { useEffect } from "react";
import { reportFact } from "@/lib/facts";
import { useWorldProgress } from "@/lib/world-store";
import { championsDue } from "@/rpg/champions";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";

// Files a champion beaten (docs/design/m7-compendium.md 6.4): whenever the quests' progress or the world's changes,
// every province whose epilogue is done and whose card is matched, and that is not yet filed, is reported once as a
// `champion.beaten` fact. In either order: a golfer who won the ball before opting in is recognised at the epilogue.
// Draws nothing, and is silent: the gilt line is heard where it is seen, on the honours board (HonoursBoard.jsx).
// Mounted once, app-wide (app.overlay).
export default function ChampionFiler() {
  const state = useMinistryState();
  const world = useWorldProgress();
  const due = isPlaying(state) ? championsDue({ quests: state.quests, world, ledger: state.ledger }) : [];
  const key = due.join(",");
  useEffect(() => {
    if (!key) return;
    for (const province of key.split(",")) reportFact("champion.beaten", { province });
  }, [key]);
  return null;
}
