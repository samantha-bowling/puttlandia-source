// Finishes on a Polyfork model (owner, 2026-11-23; docs/design/home-garden-counter.md, decision 20): a surface over
// the whole model, kept in the model's own colours. Five are sold (glitter, glazed, velvet, frosted, glow); the three
// championship bands (silver, gold, holographic) are won, and only a festival champion's Odd Seed wears one.
//
// The game's scenes have no environment map, so nothing here is real metal: each surface is the model's material with
// its roughness set and a few lines added to its shader (a sparkle from the world position, a rim from the view, a glow
// from its own colour, a hue that turns with the view for the holographic band). One derived material per original and
// surface, cached, so a garden of the same finished piece compiles one program.

export const SURFACE_IDS = Object.freeze(["glitter", "glazed", "velvet", "frosted", "glow", "silver", "gold", "holo"]);
// The vegetables' own finishes (the Produce Show's tonics, phase 4a): drawn only on a plant's vegetables, never sold as a
// piece's surface.
export const VEG_SURFACES = Object.freeze(["prism", "polka", "marble", "choc", "pearl"]);

// Each surface's roughness and the GLSL it adds where emissive light is gathered: there `diffuseColor` (the vertex
// colours already in), `normal`, `vViewPosition` and `totalEmissiveRadiance` are all in scope, and `vSurfWorld` is the
// fragment's world position (added below). `fres` is a rim term, `lum` the colour's lightness, `fleck` a per-cell hash.
export const SURFACE_LOOKS = Object.freeze({
  glitter: { roughness: 0.35, glsl: "if (fleck > 0.93) totalEmissiveRadiance += vec3(0.85) * (0.6 + 0.4 * fres);" },
  glazed: { roughness: 0.12, glsl: "totalEmissiveRadiance += vec3(0.22) * fres;" },
  velvet: { roughness: 1, glsl: "totalEmissiveRadiance += diffuseColor.rgb * fres * 0.85;" },
  frosted: { roughness: 0.85, glsl: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 1.0), 0.3 + 0.3 * fres); if (fleck > 0.96) totalEmissiveRadiance += vec3(0.6);" },
  glow: { roughness: 0.6, glsl: "totalEmissiveRadiance += diffuseColor.rgb * 0.55;" },
  silver: { roughness: 0.25, glsl: "diffuseColor.rgb = mix(vec3(0.55, 0.58, 0.63), vec3(0.95), lum * 0.5 + fres * 0.5); totalEmissiveRadiance += vec3(0.15) * fres;" },
  gold: { roughness: 0.25, glsl: "diffuseColor.rgb = mix(vec3(0.72, 0.5, 0.08), vec3(1.0, 0.86, 0.4), lum * 0.6 + fres * 0.4); totalEmissiveRadiance += vec3(0.2, 0.15, 0.03) * fres;" },
  // Vegetable finishes (the Produce Show's tonics, phase 4a): an oily rainbow sheen, white spots, veined stone, chocolate,
  // and a soft pearl. Spots and veins come from the world position, so they hold still as the camera moves.
  prism: {
    roughness: 0.2,
    glsl: "float hue = fract(fres * 2.2 + vSurfWorld.y * 3.0 + dot(normal, vec3(0.2, 0.3, 0.1))); vec3 rb = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, rb, 0.3 + 0.45 * fres); totalEmissiveRadiance += rb * 0.12 * fres;",
  },
  polka: {
    roughness: 0.5,
    glsl: "vec3 cell = fract(vSurfWorld * 26.0) - 0.5; float spot = 1.0 - smoothstep(0.24, 0.3, length(cell)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.96, 0.9), spot * 0.92);",
  },
  marble: {
    roughness: 0.3,
    glsl: "float v = sin(vSurfWorld.x * 30.0 + vSurfWorld.y * 22.0 + sin(vSurfWorld.z * 18.0 + vSurfWorld.y * 9.0) * 3.0); float vein = smoothstep(0.86, 1.0, abs(v)); vec3 stone = mix(vec3(0.93, 0.91, 0.88), diffuseColor.rgb, 0.2); diffuseColor.rgb = mix(stone, diffuseColor.rgb * 0.5, vein);",
  },
  choc: {
    roughness: 0.15,
    glsl: "diffuseColor.rgb = mix(vec3(0.27, 0.14, 0.07), vec3(0.48, 0.28, 0.15), lum); totalEmissiveRadiance += vec3(0.3, 0.2, 0.14) * pow(fres, 1.6) * 0.6;",
  },
  pearl: {
    roughness: 0.25,
    glsl: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.95, 0.92), 0.7); float hue = fract(fres * 0.9 + 0.55); vec3 rb = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); totalEmissiveRadiance += (rb * 0.14 + vec3(0.1)) * fres;",
  },
  holo: {
    roughness: 0.3,
    glsl: "float hue = fract(fres * 1.6 + dot(normal, vec3(0.3, 0.5, 0.2)) + lum * 0.5); vec3 rainbow = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); diffuseColor.rgb = mix(rainbow, vec3(1.0), 0.25); totalEmissiveRadiance += rainbow * 0.18;",
  },
});

const cache = new WeakMap();

// The material a surface puts on one of the model's own: a MeshStandardMaterial in its colours (vertex colours, colour,
// map, flat shading, transparency kept), with the surface's roughness and shader lines.
export function surfaceMaterial(THREE, base, surface) {
  const look = SURFACE_LOOKS[surface];
  if (!look || !base) return base;
  let bySurface = cache.get(base);
  if (!bySurface) cache.set(base, (bySurface = new Map()));
  if (bySurface.has(surface)) return bySurface.get(surface);
  const mat = new THREE.MeshStandardMaterial({
    color: base.color ? base.color.clone() : new THREE.Color(1, 1, 1),
    vertexColors: Boolean(base.vertexColors),
    map: base.map || null,
    flatShading: Boolean(base.flatShading),
    transparent: Boolean(base.transparent),
    opacity: base.opacity ?? 1,
    side: base.side ?? THREE.FrontSide,
    roughness: look.roughness,
    metalness: 0,
  });
  mat.name = `${base.name || "material"}~${surface}`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSurfWorld;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSurfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSurfWorld;")
      .replace(
        "#include <emissivemap_fragment>",
        [
          "#include <emissivemap_fragment>",
          "{",
          "  float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);",
          "  float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));",
          "  float fleck = fract(sin(dot(floor(vSurfWorld * 60.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);",
          `  ${look.glsl}`,
          "}",
        ].join("\n"),
      );
  };
  mat.customProgramCacheKey = () => `surface:${surface}`;
  bySurface.set(surface, mat);
  return mat;
}

// Puts a surface on every mesh of a model. Unknown or empty surface: the model as it was.
export function applySurface(THREE, root, surface) {
  if (!root || !SURFACE_LOOKS[surface]) return root;
  root.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    node.material = Array.isArray(node.material) ? node.material.map((m) => surfaceMaterial(THREE, m, surface)) : surfaceMaterial(THREE, node.material, surface);
  });
  return root;
}
