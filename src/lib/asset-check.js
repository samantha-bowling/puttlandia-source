// The Surveyor's Office checks a model before it goes into the world (docs/province-continuity.md, step 4):
// each one is fetched and built through the same pipeline the engines use (loadAssetModule and spawnAsset in
// src/game/polyfork.js), then measured. Nothing here draws a scene. A model that fails is still covered by its
// stand-in in the game; the check is so the owner sees it before release.
import { loadAssetModule, loadHelperModule, loadThree, spawnAsset } from "@/game/polyfork";
import { POLYFORK_PUBLIC_BASE } from "@/game/cdn";
import { residentParams } from "@/game/district-layout";
import { ageVerdict, citizenChecks } from "@/lib/desk";

// Every model a district builds, once each, with the knobs it is first built with, plus the clips helper
// its residents walk with.
export function districtAssets(district) {
  const seen = new Map();
  const add = (asset, params, where) => {
    if (asset && !seen.has(asset)) seen.set(asset, { asset, params: params || {}, where });
  };
  add(district.fence.asset, district.fence.params, "fence");
  add(district.landmark.asset, district.landmark.params, "landmark");
  for (const building of district.buildings) add(building.asset, building.params, "building");
  for (const prop of district.props) add(prop.asset, prop.params, "prop");
  for (const resident of district.residents) add(resident.asset, residentParams(resident), "resident");
  for (const creature of district.creatures) add(creature.asset, creature.params, "creature");
  const list = [...seen.values()];
  if (district.residents.length) list.push({ asset: "clips.mjs", params: {}, where: "helper" });
  return list;
}

// One model: "ok" with its size in metres, "missing" (could not be fetched) or "broken" (fetched, would not
// build, or built to nothing).
export async function checkAsset(item) {
  if (item.where === "helper") {
    const helper = await loadHelperModule(item.asset);
    return { ...item, verdict: helper ? "ok" : "missing" };
  }
  const THREE = await loadThree();
  const mod = await loadAssetModule(item.asset);
  if (!mod) return { ...item, verdict: "missing" };
  const model = spawnAsset(mod, item.params);
  if (!model) return { ...item, verdict: "broken" };
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const dims = [size.x, size.y, size.z];
  if (!dims.every(Number.isFinite) || Math.max(...dims) < 0.01) return { ...item, verdict: "broken" };
  return { ...item, verdict: "ok", size: { w: round(size.x), h: round(size.y), d: round(size.z) } };
}

const round = (n) => Math.round(n * 100) / 100;

// The whole list, a few at a time, telling `onEach` as each one is done.
export async function checkAssets(items, onEach) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await checkAsset(items[index]).catch(() => ({ ...items[index], verdict: "broken" }));
      onEach?.(results[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
  return results;
}

// A citizen candidate's three checks (docs/npc-engine.md, decision 11), all from data Polyfork publishes: the age knob
// from its settings file, the height and the skeleton from the catalogue row. The candidate's own code is not run.
export async function checkCitizenBody(row) {
  let schema = null;
  try {
    const res = await fetch(`${POLYFORK_PUBLIC_BASE}${row.key}-params.json`, { headers: { Accept: "application/json" } });
    if (res.ok) schema = await res.json();
  } catch {
    // No knobs read: the age check says so.
  }
  return citizenChecks({ age: ageVerdict(schema), height: row.data.height ?? null, rigged: row.data.rigged });
}
