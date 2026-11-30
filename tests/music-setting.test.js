import { beforeEach, describe, expect, it, vi } from "vitest";

// Sound effects and music are separate switches (owner, 2026-11-16): either can be on without the other, from the
// pause menu or Settings (src/lib/settings.js, setMusic; src/lib/sound.js, setMuted).

beforeEach(() => {
  vi.resetModules();
  const store = new Map();
  vi.stubGlobal("window", { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("localStorage", globalThis.window.localStorage);
  vi.stubGlobal("document", { documentElement: { classList: { toggle() {} }, lang: "en" }, addEventListener() {}, visibilityState: "visible" });
});

describe("setMusic", () => {
  it("keeps music and sound effects apart", async () => {
    const settings = await import("@/lib/settings");
    const { soundFX } = await import("@/lib/sound");
    const start = vi.spyOn(soundFX, "startMusic").mockImplementation(() => {});
    const stop = vi.spyOn(soundFX, "stopMusic").mockImplementation(() => {});
    const saved = () => JSON.parse(globalThis.window.localStorage.getItem("puttlandia_settings_v1"));
    // Effects off: the music is left playing.
    settings.updateSetting("sound", false);
    expect(saved()).toMatchObject({ sound: false, music: true });
    expect(stop).not.toHaveBeenCalled();
    expect(soundFX.muted).toBe(true);
    // Music off and on again: the effects stay off.
    settings.setMusic(false);
    expect(saved()).toMatchObject({ sound: false, music: false });
    expect(stop).toHaveBeenCalled();
    settings.setMusic(true);
    expect(saved()).toMatchObject({ sound: false, music: true });
    expect(start).toHaveBeenCalled();
    // Effects on: the music is not touched.
    start.mockClear();
    settings.updateSetting("sound", true);
    expect(saved()).toMatchObject({ sound: true, music: true });
    expect(start).not.toHaveBeenCalled();
  });

  it("is on for a new player (owner, 2026-11-16)", async () => {
    const { DEFAULT_SETTINGS } = await import("@/lib/settings");
    expect(DEFAULT_SETTINGS).toMatchObject({ sound: true, music: true });
  });
});

// Each part's own level (owner, 2026-11-16): sliders under the switches, apart from the device's volume.
describe("levels", () => {
  it("keep effects, music and nature apart, in steps of 5%, and silence effects at 0 without a switch", async () => {
    const settings = await import("@/lib/settings");
    const { soundFX } = await import("@/lib/sound");
    expect(settings.DEFAULT_SETTINGS).toMatchObject({ effectsLevel: 1, musicLevel: 1, natureLevel: 1 });
    expect(settings.level(0.42)).toBe(0.4);
    expect(settings.level("nope")).toBe(1);
    expect(settings.level(7)).toBe(1);
    settings.updateSetting("musicLevel", 0.5);
    expect(soundFX.levels).toMatchObject({ effects: 1, music: 0.5, nature: 1 });
    expect(soundFX.musicVolume()).toBeCloseTo(0.32 * 0.7 * 0.5, 6);
    settings.updateSetting("effectsLevel", 0);
    expect(soundFX.muted).toBe(true);
    expect(settings.useSettings).toBeTypeOf("function");
    settings.updateSetting("effectsLevel", 0.6);
    expect(soundFX.muted).toBe(false);
    expect(soundFX.volume).toBeCloseTo(0.7 * 0.6, 6);
  });
});

// Voices (owner, 2026-11-18; docs/voices.md): their own switch and level, on at a gentle level from the first visit,
// and silent with the sound effects. Rule 6: the two fields are sanitized as read and merged over the defaults.
describe("voices", () => {
  it("are on at a gentle level for a new player and for a device from before voices", async () => {
    // A device from before voices: its saved settings have neither field.
    globalThis.window.localStorage.setItem("puttlandia_settings_v1", JSON.stringify({ sound: true, music: false, effectsLevel: 0.8 }));
    const settings = await import("@/lib/settings");
    expect(settings.DEFAULT_SETTINGS).toMatchObject({ voices: true, voicesLevel: 0.6 });
    expect(settings.getSettings()).toMatchObject({ effectsLevel: 0.8, music: false, voices: true, voicesLevel: 0.6 });
  });

  it("keep a saved level and switch as they were", async () => {
    globalThis.window.localStorage.setItem("puttlandia_settings_v1", JSON.stringify({ sound: true, voices: false, voicesLevel: 0.25 }));
    const settings = await import("@/lib/settings");
    const { soundFX } = await import("@/lib/sound");
    expect(settings.getSettings()).toMatchObject({ voices: false, voicesLevel: 0.25 });
    expect(soundFX.levels.voices).toBe(0.25);
    expect(soundFX.voicesOn).toBe(false);
  });

  it("keep a broken saved value from becoming a voice", async () => {
    const { sanitizeVoices } = await import("@/lib/settings");
    expect(sanitizeVoices({ voices: "yes", voicesLevel: "loud" })).toMatchObject({ voices: true, voicesLevel: 0.6 });
    expect(sanitizeVoices({ voices: false, voicesLevel: 0.33 })).toMatchObject({ voices: false, voicesLevel: 0.35 });
    expect(sanitizeVoices({ voices: true, voicesLevel: 9 })).toMatchObject({ voicesLevel: 1 });
    expect(sanitizeVoices({ voices: true, voicesLevel: null })).toMatchObject({ voicesLevel: 0.6 });
    expect(sanitizeVoices({ voices: true, voicesLevel: 0 })).toMatchObject({ voicesLevel: 0 });
  });

  it("follow their switch and slider, apart from the effects' level", async () => {
    const settings = await import("@/lib/settings");
    const { soundFX } = await import("@/lib/sound");
    settings.updateSetting("voicesLevel", 0.25);
    expect(soundFX.levels).toMatchObject({ effects: 1, voices: 0.25 });
    settings.updateSetting("voices", false);
    expect(soundFX.voicesOn).toBe(false);
    expect(soundFX.muted).toBe(false);
    settings.updateSetting("voices", true);
    settings.updateSetting("sound", false);
    expect(soundFX.voicesOn).toBe(true);
    expect(soundFX.muted).toBe(true);
  });
});
