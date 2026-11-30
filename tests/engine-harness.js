// A stand-in browser for building the four 3D engines in Node (tests/engines.test.js): just enough window,
// document, canvas and WebGLRenderer for each engine to start, run frames and be disposed, with no GL.
// Everything an engine would draw still goes into a real three.js scene (the game's own copy), so the scene
// can be counted and its geometries and materials checked after dispose. Polyfork is never reached: the test
// stubs the loader so every model stays an understudy, as on a machine that cannot reach polyfork.dev.

// ---------------------------------------------------------------------------------------------------------
// Events: a minimal EventTarget that also counts what is still listening, so dispose can be checked.
// ---------------------------------------------------------------------------------------------------------
class Target {
  constructor() {
    this.listeners = new Map();
  }
  addEventListener(type, fn) {
    if (!fn) return;
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }
  removeEventListener(type, fn) {
    this.listeners.get(type)?.delete(fn);
  }
  dispatchEvent(event) {
    for (const fn of [...(this.listeners.get(event.type) || [])]) fn.call(this, event);
    return true;
  }
  listening() {
    let n = 0;
    for (const set of this.listeners.values()) n += set.size;
    return n;
  }
}

// A 2D context that accepts every call. Gradients take colour stops; text has a width; image data has pixels.
function fake2d(canvas) {
  const state = { canvas, font: "10px sans-serif", fillStyle: "#000", strokeStyle: "#000", lineWidth: 1, globalAlpha: 1, textAlign: "left", textBaseline: "alphabetic" };
  const special = {
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createPattern: () => ({}),
    measureText: (text) => ({ width: String(text).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  };
  return new Proxy(state, {
    get(target, key) {
      if (key in special) return special[key];
      if (key in target) return target[key];
      if (typeof key === "symbol") return undefined;
      return () => {};
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  });
}

class FakeStyle {
  constructor() {
    this.cssText = "";
  }
  setProperty(key, value) {
    this[key] = value;
  }
  removeProperty(key) {
    delete this[key];
  }
}

class FakeClassList {
  constructor() {
    this.set = new Set();
  }
  add(...names) {
    for (const n of names) this.set.add(n);
  }
  remove(...names) {
    for (const n of names) this.set.delete(n);
  }
  toggle(name, force) {
    const on = force === undefined ? !this.set.has(name) : force;
    if (on) this.set.add(name);
    else this.set.delete(name);
    return on;
  }
  contains(name) {
    return this.set.has(name);
  }
}

export class FakeElement extends Target {
  constructor(tag = "div", size = { width: 390, height: 844 }) {
    super();
    this.tagName = String(tag).toUpperCase();
    this.nodeName = this.tagName;
    this.size = size;
    this.children = [];
    this.parentNode = null;
    this.style = new FakeStyle();
    this.dataset = {};
    this.attributes = {};
    this.classList = new FakeClassList();
    this.textContent = "";
    this.tabIndex = -1;
    this.width = 300;
    this.height = 150;
  }
  get clientWidth() {
    return this.size.width;
  }
  get clientHeight() {
    return this.size.height;
  }
  get offsetWidth() {
    return this.size.width;
  }
  get offsetHeight() {
    return this.size.height;
  }
  get parentElement() {
    return this.parentNode;
  }
  get isConnected() {
    return Boolean(this.parentNode);
  }
  getBoundingClientRect() {
    const { width, height } = this.size;
    return { left: 0, top: 0, x: 0, y: 0, right: width, bottom: height, width, height };
  }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  prepend(child) {
    child.parentNode = this;
    this.children.unshift(child);
  }
  append(...nodes) {
    for (const n of nodes) if (typeof n === "object") this.appendChild(n);
  }
  removeChild(child) {
    this.children = this.children.filter((c) => c !== child);
    child.parentNode = null;
    return child;
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  contains(node) {
    for (let n = node; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  setAttribute(key, value) {
    this.attributes[key] = String(value);
  }
  getAttribute(key) {
    return key in this.attributes ? this.attributes[key] : null;
  }
  removeAttribute(key) {
    delete this.attributes[key];
  }
  hasAttribute(key) {
    return key in this.attributes;
  }
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
  focus() {}
  blur() {}
  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture() {
    return false;
  }
  getContext(kind) {
    if (kind !== "2d") return null;
    if (!this.context) this.context = fake2d(this);
    return this.context;
  }
  toDataURL() {
    return "data:image/png;base64,";
  }
}

// ---------------------------------------------------------------------------------------------------------
// The renderer: no GL. `render` counts what WebGL would draw (visible meshes, sprites, points and lines whose
// every ancestor is visible) into `info.render.calls`, as a stand-in for the real draw-call count.
// ---------------------------------------------------------------------------------------------------------
const DRAWN = new Set(["Mesh", "SkinnedMesh", "InstancedMesh", "BatchedMesh", "Sprite", "Points", "Line", "LineSegments", "LineLoop"]);

export function drawCount(scene) {
  let calls = 0;
  const walk = (object) => {
    if (!object.visible) return;
    if (DRAWN.has(object.type) || object.isMesh || object.isSprite || object.isPoints || object.isLine) {
      const materials = Array.isArray(object.material) ? object.material.length : 1;
      calls += object.isInstancedMesh && object.count === 0 ? 0 : materials;
    }
    for (const child of object.children) walk(child);
  };
  walk(scene);
  return calls;
}

export function makeRendererClass(size, record) {
  return class FakeWebGLRenderer {
    constructor(options = {}) {
      this.options = options;
      this.domElement = new FakeElement("canvas", size);
      this.shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
      this.info = { render: { calls: 0, triangles: 0, points: 0, lines: 0, frame: 0 }, memory: { geometries: 0, textures: 0 }, programs: [], autoReset: true, reset() {} };
      this.pixelRatio = 1;
      this.toneMapping = 0;
      this.outputColorSpace = "srgb";
      this.target = null;
      this.disposed = false;
      record.renderers.push(this);
    }
    setPixelRatio(ratio) {
      this.pixelRatio = ratio;
    }
    getPixelRatio() {
      return this.pixelRatio;
    }
    setSize(width, height) {
      this.width = width;
      this.height = height;
    }
    getSize(target) {
      return target.set(this.width || size.width, this.height || size.height);
    }
    getDrawingBufferSize(target) {
      return target.set((this.width || size.width) * this.pixelRatio, (this.height || size.height) * this.pixelRatio);
    }
    setClearColor() {}
    setClearAlpha() {}
    setAnimationLoop() {}
    setRenderTarget(target) {
      this.target = target;
    }
    getRenderTarget() {
      return this.target;
    }
    readRenderTargetPixels() {}
    clear() {}
    clearDepth() {}
    compile() {}
    compileAsync() {
      return Promise.resolve();
    }
    render(scene) {
      this.info.render.frame += 1;
      this.info.render.calls = drawCount(scene);
      if (!this.target) {
        record.renders += 1;
        record.scene = scene;
      }
    }
    getContext() {
      return { getExtension: () => null, isContextLost: () => false };
    }
    forceContextLoss() {}
    dispose() {
      this.disposed = true;
    }
  };
}

// ---------------------------------------------------------------------------------------------------------
// window and document. Installed on globalThis for the length of one test; `restore` takes them away again.
// ---------------------------------------------------------------------------------------------------------
export function installBrowser({ width = 390, height = 844, coarse = true, pixelRatio = 3 } = {}) {
  const saved = {};
  const set = (key, value) => {
    saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  };

  const win = new Target();
  const doc = new Target();
  const storage = () => {
    const map = new Map();
    return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), clear: () => map.clear(), key: (i) => [...map.keys()][i] ?? null, get length() {
      return map.size;
    } };
  };
  const body = new FakeElement("body", { width, height });
  const head = new FakeElement("head", { width, height });
  Object.assign(doc, {
    body,
    head,
    documentElement: new FakeElement("html", { width, height }),
    hidden: false,
    visibilityState: "visible",
    baseURI: "http://localhost/",
    fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]), check: () => true, addEventListener() {}, removeEventListener() {} },
    createElement: (tag) => new FakeElement(tag, { width, height }),
    createElementNS: (ns, tag) => new FakeElement(tag, { width, height }),
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    activeElement: null,
  });
  Object.assign(win, {
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: pixelRatio,
    sessionStorage: storage(),
    localStorage: storage(),
    location: { href: "http://localhost/", origin: "http://localhost", pathname: "/", search: "" },
    matchMedia: (query) => ({ matches: coarse && /pointer:\s*coarse|hover:\s*none/.test(query), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    getComputedStyle: () => new FakeStyle(),
    document: doc,
  });
  // The timers stay vitest's fakes on globalThis; the window reaches them through its own names.
  for (const key of ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"]) {
    Object.defineProperty(win, key, { get: () => globalThis[key], configurable: true });
  }

  class FakeResizeObserver {
    constructor(callback) {
      this.callback = callback;
      this.targets = new Set();
    }
    observe(target) {
      this.targets.add(target);
    }
    unobserve(target) {
      this.targets.delete(target);
    }
    disconnect() {
      this.targets.clear();
    }
  }

  set("window", win);
  set("document", doc);
  set("navigator", { userAgent: "puttlandia-harness", maxTouchPoints: coarse ? 5 : 0, hardwareConcurrency: 4, vibrate: () => true, language: "en" });
  set("ResizeObserver", FakeResizeObserver);
  set("localStorage", win.localStorage);
  set("sessionStorage", win.sessionStorage);

  return {
    window: win,
    document: doc,
    body,
    restore() {
      for (const [key, desc] of Object.entries(saved)) {
        if (desc) Object.defineProperty(globalThis, key, desc);
        else delete globalThis[key];
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------------------
// Counting the scene, and checking what dispose left behind.
// ---------------------------------------------------------------------------------------------------------

// How many of each kind of object is in the scene, and how many distinct geometries, materials and textures.
export function census(scene) {
  const kinds = {};
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((object) => {
    kinds[object.type] = (kinds[object.type] || 0) + 1;
    if (object.geometry) geometries.add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const m of list) {
      materials.add(m);
      for (const value of Object.values(m)) if (value && value.isTexture) textures.add(value);
    }
  });
  const sorted = Object.fromEntries(Object.entries(kinds).sort(([a], [b]) => a.localeCompare(b)));
  return { kinds: sorted, geometries: geometries.size, materials: materials.size, textures: textures.size, draws: drawCount(scene) };
}

// Every geometry, material and texture in the scene now, each listening for its own "dispose".
export function watchDisposal(scene) {
  const watched = [];
  const add = (resource) => {
    if (!resource || watched.some((w) => w.resource === resource)) return;
    const entry = { resource, disposed: false };
    resource.addEventListener("dispose", () => {
      entry.disposed = true;
    });
    watched.push(entry);
  };
  scene.traverse((object) => {
    add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const m of list) {
      add(m);
      for (const value of Object.values(m)) if (value && value.isTexture) add(value);
    }
  });
  return () => {
    const left = { geometries: 0, materials: 0, textures: 0 };
    for (const { resource, disposed } of watched) {
      if (disposed) continue;
      if (resource.isBufferGeometry) left.geometries += 1;
      else if (resource.isMaterial) left.materials += 1;
      else if (resource.isTexture) left.textures += 1;
    }
    return { watched: watched.length, left };
  };
}
