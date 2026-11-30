// Builds each repeated Polyfork model once per scene (src/game/polyfork.js spawnAsset does the building).
import { spawnAsset } from "./polyfork";

// Many scenes place the same model again and again: Puttington's 222 pieces are 85 builds (18 picket fences,
// 14 apple trees). Polyfork builds each one in JavaScript, and that is most of a scene's loading on a phone
// (docs/mobile-performance.md). A scene's cache builds each asset with each set of params once and hands out
// copies: three.js clones, sharing the one build's geometry and materials. Polyfork's models are deterministic (no
// randomness, checked on every model the town and the menu place, 2026-11-23), so a copy is what a fresh build
// would be. A model that animates itself (userData.tick), is rigged, or keeps anything a copy cannot carry is built
// fresh every time, as before. One cache per scene; nothing outlives it.
//
// `holdStill`: the scene holds swaying models still anyway (Puttington and the menu on a phone, where they are merged
// with the rest). There a model that only sways by itself (userData.tick, tickLoop) is shared too, and its copies come
// without the sway: three.js's copy leaves functions behind.
export function createSpawnCache({ holdStill = false } = {}) {
  let built = new WeakMap(); // module -> Map(params as text -> the pristine build, or null if it cannot be shared)
  let builds = 0;
  let copies = 0;
  return {
    spawn(mod, params) {
      if (!mod) return null;
      let byParams = built.get(mod);
      if (!byParams) built.set(mod, (byParams = new Map()));
      const key = params && Object.keys(params).length ? JSON.stringify(params) : "";
      const kept = byParams.get(key);
      if (kept) {
        copies += 1;
        return kept.clone();
      }
      builds += 1;
      const model = spawnAsset(mod, params);
      if (!model || kept === null) return model;
      if (!shareable(model, { holdStill })) {
        byParams.set(key, null);
        return model;
      }
      // The build itself is never placed, so no scene moves, fits or merges it: every copy starts from it as built.
      byParams.set(key, model);
      copies += 1;
      return model.clone();
    },
    stats: () => ({ builds, copies }),
    clear() {
      built = new WeakMap();
    },
  };
}

// Whether copies of a model behave as the model would: nothing rigged or animated, and every node's userData
// plain data (three.js copies userData through JSON, so a function or a cycle would be lost).
export function shareable(model, { holdStill = false } = {}) {
  if (Array.isArray(model.animations) && model.animations.length) return false;
  let ok = true;
  model.traverse((node) => {
    if (!ok) return;
    if (node.isSkinnedMesh || node.isBone) {
      ok = false;
      return;
    }
    // What three.js's copy leaves behind: a shadow material of its own (a see-through net that casts none), a
    // render hook, or a property pinned with defineProperty (glass that never casts a shadow).
    if (node.customDepthMaterial || node.customDistanceMaterial) {
      ok = false;
      return;
    }
    if (Object.prototype.hasOwnProperty.call(node, "onBeforeRender") || Object.prototype.hasOwnProperty.call(node, "onAfterRender")) {
      ok = false;
      return;
    }
    if (Object.getOwnPropertyNames(node).some((name) => typeof Object.getOwnPropertyDescriptor(node, name)?.get === "function")) {
      ok = false;
      return;
    }
    if (!plainData(holdStill ? withoutSway(node.userData) : node.userData)) ok = false;
  });
  return ok;
}

// Whether three.js's copy (through JSON) keeps this as it is: numbers, strings, booleans, null, and arrays and plain
// objects of those, with no cycles. Not a function, a three.js object (a part kept by reference) or anything else.
function plainData(value, seen = new Set()) {
  if (value === null || value === undefined || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object") return false;
  if (seen.has(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return false;
  seen.add(value);
  const ok = Object.values(value).every((item) => plainData(item, seen));
  seen.delete(value);
  return ok;
}

// A node's userData without its own sway (the functions the copy leaves behind, held still).
function withoutSway(data) {
  if (!data || (typeof data.tick !== "function" && typeof data.tickLoop !== "function")) return data;
  const rest = { ...data };
  if (typeof rest.tick === "function") delete rest.tick;
  if (typeof rest.tickLoop === "function") delete rest.tickLoop;
  return rest;
}
