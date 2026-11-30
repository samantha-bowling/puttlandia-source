import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { hatLiftFor, headFitFor, jointAxes, placeWorn } from "@/game/companion-rig";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// The wear placement pass (2026-11-23): a worn piece keeps its own proportions on a reshaped companion, whose bones are
// stretched (the swan's neck) and, under a stretched bone, skewed (its bowed head).
function chain({ neckScale = [1, 1, 1], headTurn = 0, modelScale = 1 } = {}) {
  const model = new THREE.Group();
  model.scale.setScalar(modelScale);
  const neck = new THREE.Bone();
  neck.name = "Neck";
  neck.position.set(0, 0.3, 0.1);
  neck.scale.set(...neckScale);
  const head = new THREE.Bone();
  head.name = "Head";
  head.position.set(0, 0.1, 0);
  head.rotateX(headTurn);
  neck.add(head);
  model.add(neck);
  model.updateMatrixWorld(true);
  return { model, neck, head };
}
// A matrix's three axes: their lengths and whether they are square to one another.
const axesOf = (m) => {
  const cols = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(m, i));
  return { lengths: cols.map((c) => c.length()), square: [cols[0].dot(cols[1]), cols[1].dot(cols[2]), cols[0].dot(cols[2])].map((d) => Math.abs(d) < 1e-6) };
};

describe("where a worn piece goes", () => {
  it("keeps a piece in the garden's metres on a plain joint, at the fit's place", () => {
    const { model, neck } = chain({ modelScale: 0.5 });
    const fit = { position: new THREE.Vector3(0, 0.05, 0.02), quaternion: new THREE.Quaternion(), rx: 0.04, rz: 0.04 };
    const piece = new THREE.Group();
    const holder = placeWorn(THREE, piece, { slot: "neck", node: neck, neckFit: fit, size: 0.6 });
    neck.add(holder);
    model.updateMatrixWorld(true);
    const { lengths, square } = axesOf(piece.matrixWorld);
    lengths.forEach((l) => expect(l).toBeCloseTo(1, 5));
    expect(square).toEqual([true, true, true]);
    const at = piece.getWorldPosition(new THREE.Vector3());
    const want = fit.position.clone().applyMatrix4(neck.matrixWorld);
    expect(at.distanceTo(want)).toBeLessThan(1e-6);
  });

  it("undoes a stretched neck and a skewed head: the piece is neither stretched nor skewed", () => {
    const { model, neck, head } = chain({ neckScale: [0.85, 2.2, 0.85], headTurn: 0.5 });
    expect(jointAxes(THREE, neck).y).toBeCloseTo(2.2, 5);
    const collar = new THREE.Group();
    neck.add(placeWorn(THREE, collar, { slot: "neck", node: neck, neckFit: { position: new THREE.Vector3(0, 0.05, 0), quaternion: new THREE.Quaternion(), rx: 0.03, rz: 0.03 }, size: 0.75 }));
    const hat = new THREE.Group();
    head.add(placeWorn(THREE, hat, { slot: "head", node: head, headFit: { position: new THREE.Vector3(0, 0.06, 0), quaternion: new THREE.Quaternion(), width: 0.06 }, size: 0.75 }));
    model.updateMatrixWorld(true);
    for (const piece of [collar, hat]) {
      const { lengths, square } = axesOf(piece.matrixWorld);
      // Even: the hat's own brim scale is the same on every axis.
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(1e-5);
      expect(square).toEqual([true, true, true]);
    }
    // The bowed head's hat is tipped back to within 15 degrees of level.
    const up = new THREE.Vector3(0, 1, 0).transformDirection(hat.matrixWorld);
    expect(up.angleTo(new THREE.Vector3(0, 1, 0))).toBeLessThanOrEqual((15 * Math.PI) / 180 + 1e-6);
  });

  it("lifts a hat above the joint where a kind has no head fit, by the kind's own lift", () => {
    expect(hatLiftFor("reindeer-base")).toBe(0.12);
    expect(hatLiftFor("parasaurolophus-base")).toBe(0.05);
    expect(hatLiftFor("dog-base")).toBe(0.12);
    expect(headFitFor(THREE, new THREE.Group(), "parasaurolophus-base")).toBe(null);
    expect(headFitFor(THREE, new THREE.Group(), "reindeer-base")).toBe(null);
    const { model, head } = chain();
    const hat = new THREE.Group();
    head.add(placeWorn(THREE, hat, { slot: "head", node: head, size: 1, lift: 0.05 }));
    model.updateMatrixWorld(true);
    const rise = hat.getWorldPosition(new THREE.Vector3()).y - head.getWorldPosition(new THREE.Vector3()).y;
    expect(rise).toBeCloseTo(0.05, 6);
  });
});
