import { describe, expect, it } from "vitest";
import { createHouseAdapter } from "@/lib/ads/adapters/house";
import { resolveAdsConfig } from "@/lib/ads/flag";
import { createAdGovernor } from "@/lib/ads/governor";
import { PIN_LIMITS, containScale, pinAd } from "@/lib/ads/pin";
import { placeBillboards } from "@/lib/ads/placement";
import { AD_SLOTS, SIGN_SLOT_IDS, sizeFor } from "@/lib/ads/slots";
import { TRANSLATIONS } from "@/lib/strings";

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|\u{FE0F}|\u{200D}/u;

describe("the ads flag", () => {
  it("is off by default and in every unset case", () => {
    expect(resolveAdsConfig().enabled).toBe(false);
    expect(resolveAdsConfig({ env: {}, search: "" }).enabled).toBe(false);
    expect(resolveAdsConfig({ env: { VITE_ADS: "nonsense" } }).enabled).toBe(false);
  });

  it("previews house art from the URL, but never a real provider", () => {
    expect(resolveAdsConfig({ search: "?ads=house" })).toMatchObject({ enabled: true, provider: "house" });
    expect(resolveAdsConfig({ search: "?ads=nitro", env: {} }).enabled).toBe(false);
  });

  it("needs a site id before Nitro is used", () => {
    expect(resolveAdsConfig({ env: { VITE_ADS: "nitro" } }).provider).toBe("house");
    expect(resolveAdsConfig({ env: { VITE_ADS: "nitro", VITE_NITRO_SITE_ID: "123" } })).toMatchObject({ provider: "nitro", siteId: "123" });
  });
});

describe("slots", () => {
  it("gives every slot a size for every viewport", () => {
    for (const slot of Object.values(AD_SLOTS)) {
      for (const width of [320, 1280]) {
        const [w, h] = sizeFor(slot, width);
        expect(w).toBeGreaterThan(0);
        expect(h).toBeGreaterThan(0);
      }
    }
  });

  it("gives every sign slot a face to scale into", () => {
    for (const id of SIGN_SLOT_IDS) expect(AD_SLOTS[id].face).toHaveLength(2);
  });
});

describe("the scaled pin", () => {
  const size = [300, 250];
  const base = { x: 400, y: 300, w: 150, h: 125, facing: 0.95, distance: 60, inView: true };

  it("fits a creative inside the face without stretching it", () => {
    expect(containScale([970, 250], 485, 250)).toBeCloseTo(0.5);
    expect(containScale([300, 250], 300, 100)).toBeCloseTo(0.4);
    expect(containScale([300, 250], 0, 100)).toBe(0);
  });

  it("centres the ad on the face", () => {
    const pin = pinAd(base, size);
    expect(pin.visible).toBe(true);
    expect(pin.scale).toBeCloseTo(0.5);
    expect(pin.left + (size[0] * pin.scale) / 2).toBeCloseTo(base.x);
    expect(pin.top + (size[1] * pin.scale) / 2).toBeCloseTo(base.y);
  });

  it("hides when the sign is off-angle, far, off-screen, too small or too big", () => {
    expect(pinAd({ ...base, facing: PIN_LIMITS.minFacing - 0.05 }, size).visible).toBe(false);
    expect(pinAd({ ...base, distance: PIN_LIMITS.maxDistance + 1 }, size).visible).toBe(false);
    expect(pinAd({ ...base, inView: false }, size).visible).toBe(false);
    expect(pinAd({ ...base, w: 20, h: 20 }, size).visible).toBe(false);
    expect(pinAd({ ...base, w: 900, h: 900 }, size).visible).toBe(false);
    expect(pinAd(null, size).visible).toBe(false);
  });
});

describe("sign placement", () => {
  const segments = [
    { from: "a", to: "b", ax: 0, az: 0, bx: 200, bz: 0 },
    { from: "b", to: "c", ax: 400, az: 0, bx: 400, bz: 150 },
    { from: "c", to: "d", ax: 0, az: 0, bx: 20, bz: 0 },
  ];
  const flat = () => 1;

  it("is deterministic and skips roads too short to be seen from", () => {
    const first = placeBillboards(segments, flat);
    expect(placeBillboards(segments, flat)).toEqual(first);
    expect(first.length).toBe(2);
    expect(first.every((spot) => spot.road !== "c>d")).toBe(true);
  });

  it("stands each sign beside the road, facing it", () => {
    for (const spot of placeBillboards(segments, flat)) {
      const seg = segments.find((entry) => `${entry.from}>${entry.to}` === spot.road);
      const cx = (seg.ax + seg.bx) / 2;
      const cz = (seg.az + seg.bz) / 2;
      const toRoad = [cx - spot.x, cz - spot.z];
      expect(toRoad[0] * spot.normal[0] + toRoad[1] * spot.normal[1]).toBeGreaterThan(0);
      expect(Math.hypot(toRoad[0], toRoad[1])).toBeGreaterThan(4);
    }
  });

  it("keeps signs off the water and apart, and never exceeds the slots", () => {
    expect(placeBillboards(segments, flat, { isDry: () => false })).toEqual([]);
    const many = Array.from({ length: 10 }, (_, i) => ({ from: `p${i}`, to: `q${i}`, ax: i * 500, az: 0, bx: i * 500 + 200, bz: 0 }));
    expect(placeBillboards(many, flat).length).toBe(SIGN_SLOT_IDS.length);
  });
});

describe("the governor", () => {
  it("allows one live ad at a time, with a rest between", () => {
    let t = 0;
    const governor = createAdGovernor({ now: () => t, gapMs: 1000 });
    expect(governor.acquire("a")).toBe(true);
    expect(governor.acquire("b")).toBe(false);
    expect(governor.acquire("a")).toBe(true);
    governor.release("a");
    t = 500;
    expect(governor.acquire("b")).toBe(false);
    t = 1500;
    expect(governor.acquire("b")).toBe(true);
  });

  it("shows nothing when the player is not idle", () => {
    const governor = createAdGovernor({ now: () => 0 });
    expect(governor.acquire("a", { idle: false })).toBe(false);
    expect(governor.liveCount()).toBe(0);
  });
});

describe("house art and words", () => {
  it("labels itself and fills the slot's size", () => {
    // A small stand-in for a DOM node: the adapter only appends children and sets text and size.
    const node = (owner) => ({ ownerDocument: owner, className: "", textContent: "", style: {}, children: [], append(...kids) { this.children.push(...kids); this.textContent = kids.map((kid) => kid.textContent).join(" "); } });
    const doc = { createElement: () => node(doc) };
    const el = node(doc);
    createHouseAdapter({ label: "Advertisement", line: "Hello" }).mount(el, AD_SLOTS["road-sign-2"], [300, 250]);
    expect(el.textContent).toContain("Advertisement");
    expect(el.style.width).toBe("300px");
  });

  it("has the ad strings, with no emoji", () => {
    for (const lang of ["en"]) {
      for (const key of ["adLabel", "adHouseLine", "adGazetteTitle"]) {
        expect(TRANSLATIONS[lang][key], `${lang}.${key}`).toBeTruthy();
        expect(EMOJI.test(TRANSLATIONS[lang][key])).toBe(false);
      }
    }
  });
});

describe("roadside signs on the real map", () => {
  // The lanes wind, so signs go on their straight runs (straightRuns), clear of every lane and of the water.
  it("stands a few signs beside the lanes, never on one", async () => {
    const { mapOf, worldState } = await import("@/lib/world");
    const { emptyProgress } = await import("@/lib/world-progress");
    const { ROAD_HALF_WIDTH, createGround } = await import("@/game/overworld-ground");
    const { signSpots } = await import("@/game/overworld-ads");
    const ground = createGround(mapOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2026, 10, 6)) })));
    const spots = signSpots(ground);
    expect(spots.length).toBeGreaterThan(0);
    for (const spot of spots) expect(ground.distRoad(spot.x, spot.z)).toBeGreaterThan(ROAD_HALF_WIDTH + 3);
  });
});