import { describe, expect, it } from "vitest";
import { ADS_OFF, FLAGS_OFF, MINISTRY_OFF, PREVIEW_KEY_MIN, isMinistryOn, resolveAdsConfig, resolveFlags, resolveMinistryConfig, testerKeyChange } from "@/lib/flags";
import * as ads from "@/lib/ads";
import * as adsFlag from "@/lib/ads/flag";

// The game's flags in one place (src/lib/flags.js). The ads flag's own behaviour is tested in tests/ads.test.js.

describe("the Ministry flag", () => {
  it("is off unless the build or this browser turns it on", () => {
    expect(resolveMinistryConfig()).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ env: { VITE_MINISTRY: "off" } })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ env: { VITE_MINISTRY: "maybe" } })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ search: "?ministry=on" })).toBe(MINISTRY_OFF);
  });

  it("turns on for the build", () => {
    expect(resolveMinistryConfig({ env: { VITE_MINISTRY: "on" } })).toEqual({ enabled: true, preview: false, conversations: false });
    expect(resolveMinistryConfig({ env: { VITE_MINISTRY: "ON" } }).enabled).toBe(true);
  });

  const DEV = { DEV: true };
  const PUBLISHED = { DEV: false, PROD: true };
  const KEY = "tea-and-two-putts";

  it("previews for one browser in a development server, where Base44's preview and local work run", () => {
    expect(resolveMinistryConfig({ search: "?ministry=preview", env: DEV })).toEqual({ enabled: true, preview: true, conversations: false });
    expect(resolveMinistryConfig({ search: "?ministry=on", env: DEV })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ search: "", env: DEV })).toBe(MINISTRY_OFF);
  });

  // The layer writes to the player's real save and pays coins, and is released whole or not at all
  // (planning doc engines-adversarial-review, E1): an address anyone could type must open nothing in a published build.
  it("cannot be switched on by the address alone in a published build", () => {
    for (const env of [PUBLISHED, {}, { DEV: "true" }, { DEV: 1 }, { VITE_MINISTRY: "off", DEV: false }]) {
      for (const search of ["?ministry=preview", "?ministry=on", "?ministry=true", "?ministry=", "?ministry=preview&conversations=preview", "?ministry=undefined", "?ministry=null"]) {
        expect(resolveMinistryConfig({ search, env }), `${search} ${JSON.stringify(env)}`).toBe(MINISTRY_OFF);
      }
    }
  });

  it("previews on a published build only with that build's own key", () => {
    const env = { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: KEY };
    expect(resolveMinistryConfig({ search: `?ministry=${KEY}`, env })).toEqual({ enabled: true, preview: true, conversations: false });
    expect(resolveMinistryConfig({ search: `?ministry=${KEY}&conversations=preview`, env }).conversations).toBe(true);
    for (const search of ["?ministry=preview", `?ministry=${KEY}x`, `?ministry=${KEY.slice(0, -1)}`, `?ministry=${KEY.toUpperCase()}`, "?ministry=", `?conversations=${KEY}`]) {
      expect(resolveMinistryConfig({ search, env }), search).toBe(MINISTRY_OFF);
    }
  });

  it("keeps a tester going on a later visit only while the kept key is still the build's own", () => {
    const env = { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: KEY };
    const on = { enabled: true, preview: true, conversations: false };
    // A reload, a sign-in's return trip, the home-screen icon: no key in the address, the kept one counts.
    for (const search of ["", "?ministry=", "/?hole=3"]) expect(resolveMinistryConfig({ search, env, remembered: KEY }), search).toEqual(on);
    // A changed key, a kept key on a build without one, a careless build key, a kept guess: nothing.
    expect(resolveMinistryConfig({ search: "", env: { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: "another-key-1" }, remembered: KEY })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ search: "", env: PUBLISHED, remembered: KEY })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ search: "", env: { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: "undefined" }, remembered: "undefined" })).toBe(MINISTRY_OFF);
    for (const remembered of ["preview", `${KEY}x`, "", null, 42, { toString: () => KEY }]) {
      expect(resolveMinistryConfig({ search: "", env, remembered }), String(remembered)).toBe(MINISTRY_OFF);
    }
    // The address still decides when it says something: off, or a wrong key.
    expect(resolveMinistryConfig({ search: "?ministry=off", env, remembered: KEY })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ search: "?ministry=wrong-key-1", env, remembered: KEY })).toBe(MINISTRY_OFF);
    // A built-on layer is not a preview, kept key or not.
    expect(resolveMinistryConfig({ search: "", env: { ...env, VITE_MINISTRY: "on" }, remembered: KEY })).toEqual({ enabled: true, preview: false, conversations: false });
  });

  it("keeps the build's key from the link, and forgets it on ?ministry=off or once the key has changed", () => {
    const env = { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: KEY };
    expect(testerKeyChange({ search: `?ministry=${KEY}`, env })).toBe("keep");
    expect(testerKeyChange({ search: `?ministry=${KEY}`, env, remembered: KEY })).toBeNull();
    expect(testerKeyChange({ search: `?ministry=${KEY}`, env, remembered: "old-key-123" })).toBe("keep");
    expect(testerKeyChange({ search: "?ministry=wrong-key-1", env })).toBeNull();
    expect(testerKeyChange({ search: "", env })).toBeNull();
    expect(testerKeyChange({ search: "", env, remembered: KEY })).toBeNull();
    expect(testerKeyChange({ search: "?ministry=off", env, remembered: KEY })).toBe("forget");
    expect(testerKeyChange({ search: "?ministry=off", env })).toBeNull();
    expect(testerKeyChange({ search: "", env: { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: "another-key-1" }, remembered: KEY })).toBe("forget");
    expect(testerKeyChange({ search: "", env: PUBLISHED, remembered: KEY })).toBe("forget");
    // A development server's word is never kept: it would count nowhere else.
    expect(testerKeyChange({ search: "?ministry=preview", env: { DEV: true } })).toBeNull();
  });

  it("ignores a key too short to be one, an empty one, and the word everyone would try", () => {
    expect(PREVIEW_KEY_MIN).toBeGreaterThanOrEqual(8);
    // "undefined" and "null" are what an unset variable becomes when a build script writes it out as words.
    const careless = ["", " ", "short", "1234567", "preview", "        ", "undefined", "UNDEFINED", "nullnull", "undefined-null", "true-false", "previewpreview", "--------", "key with spaces", "tea&two=putts", "caf\u00E9-au-lait", "x".repeat(65), undefined, null, 12345678, true];
    for (const key of careless) {
      const env = { ...PUBLISHED, VITE_MINISTRY_PREVIEW_KEY: key };
      for (const search of [`?ministry=${key}`, `?ministry=${encodeURIComponent(String(key))}`, "?ministry=preview", "?ministry=", "?ministry"]) {
        expect(resolveMinistryConfig({ search, env }), `${JSON.stringify(key)} ${search}`).toBe(MINISTRY_OFF);
      }
    }
  });

  it("only allows conversations with the layer on, and by address only where a preview is allowed", () => {
    expect(resolveMinistryConfig({ env: { VITE_CONVERSATIONS: "on" } })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ search: "?conversations=preview", env: DEV })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ env: { VITE_MINISTRY: "on", VITE_CONVERSATIONS: "on" } }).conversations).toBe(true);
    expect(resolveMinistryConfig({ search: "?ministry=preview&conversations=preview", env: DEV }).conversations).toBe(true);
    expect(resolveMinistryConfig({ search: "?conversations=preview", env: { ...DEV, VITE_MINISTRY: "on" } }).conversations).toBe(true);
    // Once the layer is released, a player cannot switch on conversations that are not.
    expect(resolveMinistryConfig({ search: "?conversations=preview", env: { ...PUBLISHED, VITE_MINISTRY: "on" } })).toEqual({ enabled: true, preview: false, conversations: false });
  });

  it("is never on during the server render", () => {
    expect(typeof window).toBe("undefined");
    expect(isMinistryOn()).toBe(false);
  });
});

describe("all the flags", () => {
  it("are off by default", () => {
    expect(resolveFlags()).toEqual(FLAGS_OFF);
    expect(FLAGS_OFF).toEqual({ ads: ADS_OFF, ministry: MINISTRY_OFF });
  });

  it("are worked out independently", () => {
    const flags = resolveFlags({ search: "?ads=house&ministry=preview", env: { DEV: true } });
    expect(flags.ads.provider).toBe("house");
    expect(flags.ministry.enabled).toBe(true);
    // The same address on a published build: house art still previews (it can never be a real provider), the layer does not.
    const published = resolveFlags({ search: "?ads=house&ministry=preview", env: { DEV: false } });
    expect(published.ads.provider).toBe("house");
    expect(published.ministry).toBe(MINISTRY_OFF);
  });

  it("keep the ads flag's rule in its own file, and its old import paths", () => {
    expect(resolveAdsConfig).toBe(adsFlag.resolveAdsConfig);
    expect(ADS_OFF).toBe(adsFlag.ADS_OFF);
    for (const name of ["resolveAdsConfig", "readAdsConfig", "useAdsConfig", "ADS_OFF"]) expect(ads[name], name).toBeDefined();
  });
});

// The release by date (owner, 2026-11-22): the layer and conversations open for everyone at 00:00 UTC on
// MINISTRY_OPENS_ON, with no deploy; VITE_MINISTRY=hold keeps it shut.
describe("the release day", () => {
  it("opens the layer and conversations for everyone from 00:00 UTC that day, and not a moment before", async () => {
    const { MINISTRY_OPENS_ON, MINISTRY_RELEASED } = await import("@/lib/flags");
    const at = Date.parse(`${MINISTRY_OPENS_ON}T00:00:00Z`);
    expect(resolveMinistryConfig({ now: at - 1 })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ now: at })).toBe(MINISTRY_RELEASED);
    expect(MINISTRY_RELEASED).toEqual({ enabled: true, preview: false, conversations: true });
    // Released, the address and keys change nothing.
    for (const search of ["", "?ministry=off", "?ministry=preview", "?conversations=off"]) expect(resolveMinistryConfig({ search, now: at + 1 }), search).toBe(MINISTRY_RELEASED);
    expect(resolveFlags({ now: at }).ministry).toBe(MINISTRY_RELEASED);
  });

  it("is held shut by VITE_MINISTRY=hold, and never decided without a time", async () => {
    const { MINISTRY_OPENS_ON } = await import("@/lib/flags");
    const later = Date.parse(`${MINISTRY_OPENS_ON}T12:00:00Z`);
    expect(resolveMinistryConfig({ now: later, env: { VITE_MINISTRY: "hold" } })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ now: later, env: { VITE_MINISTRY: "HOLD" } })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({ now: later, env: { VITE_MINISTRY: " hold " } })).toBe(MINISTRY_OFF);
    expect(resolveMinistryConfig({})).toBe(MINISTRY_OFF);
  });

  it("is no earlier than the owner's ruling allows, with SAVE_FORMAT 9 standing in for R4, and is the frontier parts' final day", async () => {
    const { MINISTRY_OPENS_ON } = await import("@/lib/flags");
    const { FRONTIER_PARTS_FINAL_ON } = await import("@/lib/chapters/packs");
    const { SAVE_FORMAT } = await import("@/lib/save");
    // R4's four weeks would have run to 2026-12-17 (the record's last shape change 2026-11-18, its last fact kind
    // 2026-11-19). The owner waived them on 2026-11-22 and released on 2026-11-23, with SAVE_FORMAT 9 so a build from
    // before the release stops writing instead of dropping the layer's fields (tests/save.test.js pins the record).
    expect(MINISTRY_OPENS_ON >= "2026-11-23").toBe(true);
    expect(SAVE_FORMAT).toBeGreaterThanOrEqual(9);
    expect(FRONTIER_PARTS_FINAL_ON).toBe(MINISTRY_OPENS_ON);
  });
});

describe("the desk's switches on the release day", () => {
  it("read off before the day and on from it, conversations with the layer", async () => {
    const { switchesFor } = await import("@/components/game/desk/Settings");
    const { MINISTRY_OPENS_ON } = await import("@/lib/flags");
    const at = Date.parse(`${MINISTRY_OPENS_ON}T00:00:00Z`);
    const on = (now) => Object.fromEntries(switchesFor({}, now).map((r) => [r.id, r.on]));
    expect(on(at - 1)).toEqual({ ads: false, ministry: false, conversations: false });
    expect(on(at)).toEqual({ ads: false, ministry: true, conversations: true });
  });
});
