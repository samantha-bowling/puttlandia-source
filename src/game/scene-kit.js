// The small kit the four 3D engines (the hole, Puttington, the map and the key art) build their scenes with:
// the renderer as every one of them sets it up, cached materials, meshes, decals, canvas textures and freeing
// what is no longer drawn. three.js is injected, never imported (cdn.js says why).
//
// Each engine keeps what is its own: its palette, how its models are sized (`fitModel`), what it does on resize.

// A live build does not ask the GPU whether each shader compiled: three.js would read every compile's log, which
// makes the browser wait for that compile right then, a hitch each time a new model's material first draws on a
// phone (docs/mobile-performance.md). A development build still checks, so a broken shader shows in the console.
export function quietShaderChecks(renderer) {
  const dev = Boolean(import.meta.env?.DEV);
  if (renderer?.debug) renderer.debug.checkShaderErrors = dev;
  return renderer;
}

// The renderer, set up the same way everywhere. Polyfork's colours are authored for no tone mapping: ACES
// would turn the candy palette muddy. Context loss is caught so the browser restores the context, and three.js
// uploads the scene again: a phone that drops it in the background comes back to a drawn scene, not a blank one.
export function createRenderer(THREE, { antialias, pixelRatio, shadows, testid }) {
  const renderer = new THREE.WebGLRenderer({ antialias, powerPreference: "high-performance" });
  quietShaderChecks(renderer);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatio));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.dataset.testid = testid;
  const onContextLost = (event) => event.preventDefault();
  canvas.addEventListener("webglcontextlost", onContextLost);
  return {
    renderer,
    canvas,
    // Frees the renderer and takes its canvas off the page.
    release() {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      renderer.dispose();
      canvas.remove();
    },
  };
}

// A texture drawn on a canvas by `draw(ctx, width, height)`, in sRGB.
export function canvasTexture(THREE, width, height, draw) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A rectangle with rounded corners, w by h, centred on the origin, as a shape to extrude or fill.
export function roundedRect(THREE, w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

// `roughness`: each engine's matte finish. `disposeMaterials`: whether `disposeTree` frees materials unless told
// otherwise (the map shares its materials widely, so it frees geometry only by default).
export function createSceneKit(THREE, { roughness, disposeMaterials = true }) {
  const materials = new Map();
  // One material per colour and options, shared by everything that asks for it.
  function standard(color, options = {}) {
    const key = `${color}|${JSON.stringify(options)}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, flatShading: true, ...options }));
    return materials.get(key);
  }
  function mesh(geometry, material, { cast = true, receive = false } = {}) {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
  // Something flat lying on the ground at height y, that never fights the ground for depth.
  function decal(geometry, material, y, order = 1) {
    const m = new THREE.Mesh(geometry, material);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = order;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -order;
    material.polygonOffsetUnits = -order;
    return m;
  }
  // Stand-ins share cached materials with the rest of the scene, so swapping one out frees its geometry only.
  function disposeTree(root, { withMaterials = disposeMaterials } = {}) {
    root.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (!withMaterials) return;
      const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  }
  return { materials, standard, mesh, decal, disposeTree };
}
