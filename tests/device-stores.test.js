import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEVICE_STORES, isRegistered } from "@/lib/device-stores";

const root = join(__dirname, "..");
function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(js|jsx)$/.test(name) ? [path] : [];
  });
}

describe("the register of device stores", () => {
  it("holds every puttlandia_ key in src/", () => {
    const strays = [];
    for (const path of files(join(root, "src"))) {
      const text = readFileSync(path, "utf8");
      // Quoted strings only: a key, or the start of a family of keys. The sweep's bare "puttlandia_" is the prefix.
      for (const [, key] of text.matchAll(/["'`](puttlandia_[^"'`$]*)/g)) {
        if (key !== "puttlandia_" && !isRegistered(key)) strays.push(`${path.slice(root.length + 1)}: ${key}`);
      }
    }
    expect(strays).toEqual([]);
  });

  // M5-04: a versioned key outside the prefix was missed by Delete; one may appear only where it is removed.
  it("keeps no versioned key outside the puttlandia_ prefix", () => {
    const strays = [];
    for (const path of files(join(root, "src"))) {
      for (const line of readFileSync(path, "utf8").split("\n")) {
        for (const [, key] of line.matchAll(/["'`]([a-z][a-z0-9_]*_v\d+)["'`]/g)) {
          if (!key.startsWith("puttlandia_") && !line.includes(`removeItem("${key}")`)) strays.push(`${path.slice(root.length + 1)}: ${key}`);
        }
      }
    }
    expect(strays).toEqual([]);
    expect(isRegistered("puttlandia_ministry_gnome_ranger_v1")).toBe(true);
  });

  it("names each key once, in its owner's file and in docs/player-data.md", () => {
    const keys = DEVICE_STORES.map((entry) => entry.key || entry.prefix);
    expect(new Set(keys).size).toBe(keys.length);
    const doc = readFileSync(join(root, "docs/player-data.md"), "utf8");
    for (const entry of DEVICE_STORES) {
      const key = entry.key || entry.prefix;
      expect(readFileSync(join(root, entry.owner), "utf8"), entry.owner).toContain(key);
      expect(doc, key).toContain(key.replace(/:$/, ""));
      expect(["local", "session", "indexedDB"]).toContain(entry.store);
      expect(["fresh", "cleared", "kept"]).toContain(entry.signOut);
      expect(["all", "total", "none"]).toContain(entry.carried);
    }
  });
});

describe("Delete my data and Base44's visit code", () => {
  // The privacy page (src/lib/legal.js, "Your choices") promises Delete my data removes the visit code from this device.
  it("removes the visit code with the game's keys, and keeps a visitor's decline", async () => {
    const make = (entries) => {
      const map = new Map(entries);
      return {
        get length() { return map.size; },
        key: (i) => [...map.keys()][i] ?? null,
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        removeItem: (k) => map.delete(k),
        has: (k) => map.has(k),
      };
    };
    const before = globalThis.window;
    const beforeDoc = globalThis.document;
    globalThis.document = { documentElement: { classList: { toggle() {} }, lang: "en", style: { setProperty() {} }, setAttribute() {}, dataset: {} } };
    const local = make([["puttlandia_save_v1", "{}"], ["base44_analytics_session_id", "abc"], ["base44_analytics_denied", "1"]]);
    globalThis.window = { localStorage: local, sessionStorage: make([]) };
    try {
      const { clearDevice, BASE44_VISIT_CODE } = await import("@/lib/device-stores");
      expect(BASE44_VISIT_CODE).toBe("base44_analytics_session_id");
      clearDevice();
      expect(local.has("base44_analytics_session_id")).toBe(false);
      expect(local.has("puttlandia_save_v1")).toBe(false);
      expect(local.has("base44_analytics_denied")).toBe(true);
    } finally {
      globalThis.window = before;
      globalThis.document = beforeDoc;
    }
  });
});
