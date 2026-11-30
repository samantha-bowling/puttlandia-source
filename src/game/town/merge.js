// Part of Puttington's engine (src/game/town.js), which wires these together. three.js is injected, never
// imported (cdn.js says why).
//
// Every Polyfork model is drawn on its own, and most of the square's never move: shops, homes, fences,
// trees, lamps, benches. Once a batch of models has loaded, those are baked together with Polyfork's
// merge helper (merge.mjs: models that share a material become one mesh), which takes the square from well
// over a hundred draws to a handful. What moves stays as it is: anything with a motion (sails, a turning
// donut, a bobbing duck), anything that animates itself (bunting, flags), the people, the daily exhibit,
// the arch (it stands down while choosing). A shop keeps its own model too, hidden, so a tap still finds it.
  const merged = []; // { group } per batch
import { loadHelperModule } from "../polyfork";

export function createMerger({ scene, tickers, coarsePointer, disposeTree, isDisposed, buildingSlots, propSlots }) {
  let mergeRunning = false;
  let mergeAgain = false;
  function staticSlots() {
    const out = [];
    for (const entry of buildingSlots.values()) {
      if (!entry.slot.userData.upgraded || entry.slot.userData.merged) continue;
      if (!coarsePointer && entry.slot.children.some((child) => child.userData.moves)) continue;
      out.push({ slot: entry.slot, keep: true });
    }
    for (const { prop, slot, motion } of propSlots) {
      // The plot's board (`own`) comes down for its owner, and a piece a layer can clear away (`aside`) stands down
      // for a while, so each stays a model of its own.
      if (!slot.userData.upgraded || slot.userData.merged || motion || prop.arch || prop.sky || prop.own || prop.aside) continue;
      // Many models sway a little by themselves (leaves, awnings, flowers). On a computer they keep swaying; on a
      // phone they hold still and are merged with the rest, which is most of the saving there.
      if (!coarsePointer && slot.children.some((child) => child.userData.moves)) continue;
      out.push({ slot, keep: false });
    }
    return out;
  }
  async function mergeStatic() {
    if (mergeRunning) {
      mergeAgain = true;
      return;
    }
    mergeRunning = true;
    try {
      const mod = await loadHelperModule("merge.mjs");
      if (isDisposed() || !mod || typeof mod.mergeAssets !== "function") return;
      const list = staticSlots();
      if (list.length < 2) return;
      const result = mod.mergeAssets(list.map(({ slot }) => slot), { keepDynamic: true });
      const group = result && result.merged;
      if (!group) return;
      group.traverse((node) => {
        if (!node.isMesh) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        // As fitModel does: glass casts no shadow; nothing here receives one (the ground does).
        node.castShadow = !materials.some((m) => m && m.transparent);
        node.receiveShadow = false;
      });
      group.name = "merged-static";
      scene.add(group);
      for (const part of result.dynamic || []) scene.add(part);
      for (const { slot, keep } of list) {
        slot.userData.merged = true;
        // A merged model no longer moves: stop its own animation.
        slot.traverse((node) => {
          const ticker = node.userData && node.userData.ticker;
          if (!ticker) return;
          const at = tickers.indexOf(ticker);
          if (at >= 0) tickers.splice(at, 1);
        });
        if (keep) {
          // Still there for taps (a raycast finds hidden meshes), no longer drawn.
          slot.traverse((node) => {
            if (node.isMesh) node.visible = false;
          });
        } else {
          slot.parent?.remove(slot);
          disposeTree(slot, { withMaterials: false });
        }
      }
      merged.push({ group, count: list.length });
    } catch (err) {
      // Nothing is lost: the models are still in the scene, one draw each.
      console.warn("[puttlandia] Could not merge the square's models; drawing them one by one.", err);
    } finally {
      mergeRunning = false;
      if (mergeAgain && !isDisposed()) {
        mergeAgain = false;
        mergeStatic();
      }
    }
  }

  return {
    mergeStatic,
    count: () => merged.reduce((n, batch) => n + batch.count, 0),
  };
}
