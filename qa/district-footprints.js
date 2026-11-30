// Re-measuring the district landmarks behind tests/district-footprints.test.js. A checking tool, not part of the
// game.
//
// When a district's landmark changes (a new model, a new fit, a shape knob such as `sails` or `fins`), the
// footprint test says which one it has no measurement for. To measure them:
//   1. `measurementList()` gives every landmark the districts place, keyed as the fixture is.
//   2. Run `measureFootprints(list)` from qa/town-footprints.js on it, in a browser on https://polyfork.dev
//      (or in Node, with "three" pointed at public/vendor/three-0.180.0/three.module.min.js).
//   3. Merge what it returns into tests/fixtures/district-footprints.json under "models".
import { DISTRICTS, allDistricts } from "@/game/district-layout";
import { LANDMARK_MODELS } from "@/game/districts/landmarks";

// The fixture's key for a landmark: its model, its fit and its shape knobs (colours do not change a shape).
export function landmarkKey({ asset, fit, params = {} }) {
  const knobs = Object.entries(params)
    .filter(([key, value]) => key !== "colorway" && !(typeof value === "string" && value.startsWith("#")))
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const [[kind, value]] = Object.entries(fit);
  return `${asset}|${kind}:${value}|${knobs.map(([k, v]) => `${k}=${v}`).join(",")}`;
}

export function measurementList() {
  const seen = new Map();
  const landmarks = [...Object.values(DISTRICTS), ...allDistricts()].map((district) => district.landmark);
  for (const asset of Object.keys(LANDMARK_MODELS)) landmarks.push({ asset, fit: LANDMARK_MODELS[asset].fit, params: {} });
  for (const landmark of landmarks) {
    const key = landmarkKey(landmark);
    if (!seen.has(key)) seen.set(key, { key, asset: landmark.asset, params: landmark.params || {}, fit: landmark.fit });
  }
  return [...seen.values()];
}