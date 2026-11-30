import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { noShadowParts } from "@/game/polyfork";

// Polyfork's ticket booth keeps its glass out of the shadows with a shadow material whose shader throws every fragment
// away; WebGL reports that as an error on every shadow pass (2026-11-24). The same, done plainly: no shadow cast.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

describe("parts kept out of the shadows", () => {
  it("cast no shadow, with no shadow material that discards", () => {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    glass.castShadow = true;
    const clear = new THREE.MeshDepthMaterial();
    clear.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "void main() {\n\tdiscard;");
    };
    glass.customDepthMaterial = clear;
    // A shadow material that only moves the shadow (the booth's own walls) is left as it is.
    const wall = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    wall.castShadow = true;
    const push = new THREE.MeshDepthMaterial();
    push.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", "gl_Position = vec4(0.0);");
    };
    wall.customDepthMaterial = push;
    const model = new THREE.Group().add(glass, wall);
    noShadowParts(model);
    expect(glass.castShadow).toBe(false);
    expect(glass.customDepthMaterial).toBeUndefined();
    expect(wall.castShadow).toBe(true);
    expect(wall.customDepthMaterial).toBe(push);
  });
});
