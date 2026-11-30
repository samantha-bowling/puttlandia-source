import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useWideScreen } from "@/design/desk";
import { dayKey } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { align, fill, isOpen } from "@/rpg/quests/engine";
import { defsFor } from "@/rpg/quests/index";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { SceneCard } from "@/rpg/ui/Scene";
import { useVisitRunning } from "@/lib/scene-visit";

// Scenes at a story place in a district (docs/design/m7-compendium.md 4.6, R2; milestone 7): a dealt chapter's
// custom, its trouble and its counting, and a champion's card, each played at a spot rather than a counter. Where
// one waits, a sign stands at the spot (as the founding customs' signs do, milestone 3b); a tap walks the citizen
// there and plays the scene on the usual card. Slot "district.overlay". Draws nothing when no scene waits here.
const SOURCE = "ministry-spot-scenes";
const SIGN = "signpost-8287c3";

// The spots in `districtId` where an open quest's scene waits: [{ quest, spot }]. PURE.
export function spotScenesIn(quests, defs, districtId) {
  const out = [];
  for (const [id, stored] of Object.entries(quests || {})) {
    const quest = defs(id);
    const entry = align(stored, quest);
    const step = isOpen(entry) ? quest?.steps[entry.s] : null;
    if (!step?.scene || !step.at?.spot) continue;
    if (fill(step.at.district, entry.cast) !== districtId) continue;
    out.push({ quest: id, spot: fill(step.at.spot, entry.cast) });
  }
  return out;
}

export default function SpotScenes({ errands, district, lang }) {
  const state = useMinistryState();
  const day = dayKey();
  const playing = isPlaying(state);
  const defs = useMemo(() => defsFor(state.quests, day), [state.quests, day]);
  const waiting = useMemo(() => (playing && district ? spotScenesIn(state.quests, defs, district.id) : []), [playing, state.quests, defs, district]);
  const key = waiting.map((w) => w.spot).join(",");
  const [open, setOpen] = useState(null);
  const wide = useWideScreen();

  useEffect(() => {
    if (!district) return undefined;
    const spots = [...new Set(key ? key.split(",") : [])];
    setPlaced(SOURCE, spots.map((spot) => ({ id: `scene-${spot}`, place: district.id, spot, nudge: 6, asset: SIGN, height: 1.1, tap: true, glint: 6 })));
    return () => setPlaced(SOURCE, []);
  }, [district, key]);
  useEffect(
    () =>
      onPlacedTap((id, source) => {
        if (source !== SOURCE) return;
        const spot = String(id).replace(/^scene-/, "");
        errands?.walkTo?.(spot, { nudge: 6 });
        setOpen(spot);
      }),
    [errands]
  );
  // On a computer (the canvas, DeskSpotScene) the camera frames the spot and the district stays in view; the view is
  // handed back on the way out, by any road.
  useEffect(() => {
    if (!open || !wide || !errands) return undefined;
    errands.frame?.(open, "photo");
    return () => errands.frame?.(null);
  }, [open, wide, errands]);
  // The scene played out (its step moved on): the card closes on its own.
  // A reply still playing after a choice keeps it open until its last beat (src/lib/scene-visit.js).
  const running = useVisitRunning("spot.");
  useEffect(() => {
    if (open && !running && !waiting.some((w) => w.spot === open)) setOpen(null);
  }, [open, waiting, running]);

  if (!open || !district) return null;
  if (wide) {
    return (
      <Dialog.Root open modal={false} onOpenChange={(next) => !next && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Content data-testid="spot-scene" aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} className="fixed bottom-10 right-10 top-24 z-dialog flex w-[480px] flex-col justify-center text-ink outline-none">
            <div className="relative flex flex-col gap-3 rounded-sheet bg-paper p-6 shadow-sheet">
              <Dialog.Title className="sr-only">{t("chdSpotScene", lang)}</Dialog.Title>
              <Dialog.Close aria-label={t("close", lang)} className="absolute right-5 top-5 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lip">
                <X className="h-5 w-5" strokeWidth={2.8} />
              </Dialog.Close>
              <div className="pr-14">
                <SceneCard district={district.id} spot={open} lang={lang} />
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && setOpen(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "rgba(31,27,77,0.45)" }} />
        <Dialog.Content data-testid="spot-scene" aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-w-[520px] flex-col gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink outline-none">
          <div className="flex justify-end">
            <Dialog.Title className="sr-only">{t("chdSpotScene", lang)}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
              <X className="h-5 w-5" strokeWidth={2.8} />
            </Dialog.Close>
          </div>
          <SceneCard district={district.id} spot={open} lang={lang} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
