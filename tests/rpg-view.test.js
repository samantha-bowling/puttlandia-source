import { afterEach, describe, expect, it } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";
import { CHATTER_TAGS, chatterTags } from "@/dialogue/engine";
import { STORY_TAGS, layerTags, setTagSource } from "@/dialogue/layer-tags";
import { refreshWorldView, setWorldView, viewDistrict } from "@/lib/world-view";
import { districtFor } from "@/game/district-layout";
import { QUESTS } from "@/rpg/quests/data";
import { floatMissing, viewFor, volumeOneOpen } from "@/rpg/view";
import { activitiesFor, homeWaits } from "@/rpg/mount";
import { CAST } from "@/people/cast";
import { TRANSLATIONS } from "@/lib/strings";

// The player's own view of the world as Ministry Permits changes it (step 2.9, src/rpg/view.js): the Atoll's float off
// the lagoon while it is missing, the hints of the first enumerator once Volume One is open, and the cottage's pink
// dot. The hooks are main's (src/lib/world-view.js, src/dialogue/layer-tags.js) and take only what they know.

const DAY = "2026-12-01";
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, ...over });
const ATOLL = QUESTS.find((quest) => quest.id === "atoll");
const at = (step) => ({ s: ATOLL.steps.findIndex((s) => s.id === step), step, at: DAY, n: 0 });
const stops = [];
afterEach(() => stops.splice(0).forEach((stop) => stop()));

describe("the Atoll's float", () => {
  it("is missing from the chapter's start until it is brought home, and only then", () => {
    expect(floatMissing(playing())).toBe(false);
    expect(floatMissing(playing({ quests: { atoll: at("travel") } }))).toBe(true);
    expect(floatMissing(playing({ quests: { atoll: at("bring") } }))).toBe(true);
    expect(floatMissing(playing({ quests: { atoll: at("postcard") } }))).toBe(false);
    expect(floatMissing(playing({ quests: { atoll: { ...at("read"), done: DAY } } }))).toBe(false);
    expect(floatMissing({ ...playing({ quests: { atoll: at("travel") } }), optIn: "off" })).toBe(false);
  });

  it("leaves the float out of the Atoll only, through the player's view", () => {
    const atoll = districtFor("pink-beak-atoll");
    expect(atoll.follies.some((f) => f.kind === "flamingo-float")).toBe(true);
    const view = viewFor(playing({ quests: { atoll: at("travel") } }));
    expect(view(atoll).follies.some((f) => f.kind === "flamingo-float")).toBe(false);
    expect(view(districtFor("windmill-canton"))).toBe(districtFor("windmill-canton"));
    expect(viewFor(playing())(atoll)).toBe(atoll);
    stops.push(setWorldView("test", view));
    expect(viewDistrict(atoll).follies.some((f) => f.kind === "flamingo-float")).toBe(false);
  });

  it("never lets a view swap one place for another, or break the drawing when it throws", () => {
    const atoll = districtFor("pink-beak-atoll");
    stops.push(setWorldView("swap", () => districtFor("windmill-canton")));
    stops.push(setWorldView("broken", () => {
      throw new Error("oops");
    }));
    expect(viewDistrict(atoll)).toBe(atoll);
    refreshWorldView();
  });
});

describe("the hints of the first enumerator", () => {
  it("are said once Volume One is open, by the four residents who keep one", () => {
    expect(volumeOneOpen(playing())).toBe(false);
    expect(volumeOneOpen(playing({ quests: { prologue: { s: 99, step: "done", done: DAY, at: DAY } } }))).toBe(true);
    expect(CHATTER_TAGS).toContain("story:volume-one");
    const hints = Object.values(CAST.locals || {}).flatMap((district) => Object.values(district)).filter((who) => (who.topical || []).some(([tag]) => tag === "story:volume-one"));
    expect(hints).toHaveLength(4);
    for (const who of hints) for (const [tag, key] of who.topical) if (tag === "story:volume-one") expect(TRANSLATIONS.en[key]).toBeTruthy();
  });

  it("takes only the story tags the game knows from a layer, and survives one that throws", () => {
    stops.push(setTagSource("test", () => ["story:volume-one", "event:anything", "admin"]));
    stops.push(setTagSource("broken", () => {
      throw new Error("oops");
    }));
    expect(layerTags()).toEqual(["story:volume-one"]);
    expect(STORY_TAGS).toEqual(["story:volume-one"]);
    expect(chatterTags({ now: new Date(`${DAY}T12:00:00Z`) }).has("story:volume-one")).toBe(true);
    stops.splice(0).forEach((stop) => stop());
    expect(chatterTags({ now: new Date(`${DAY}T12:00:00Z`) }).has("story:volume-one")).toBe(false);
  });
});

describe("the cottage's pink dot", () => {
  const home = { quests: { prologue: { s: 99, step: "done", done: DAY, at: DAY, c: { companion: "yes" } } } };

  it("shows when something is ripe or a companion waits, after any quest's place", () => {
    expect(homeWaits(playing(home), DAY)).toBe(false);
    const ripe = playing({ ...home, garden: { spots: { "bed-1:0": { plant: "turnip", day: "2026-11-20" } }, sown: {}, basket: {} } });
    expect(homeWaits(ripe, DAY)).toBe(true);
    const picked = playing({ ...home, garden: { spots: { "bed-1:0": { plant: "turnip", day: "2026-11-20", picked: true } }, sown: {}, basket: {} } });
    expect(homeWaits(picked, DAY)).toBe(false);
    const companion = playing({ ...home, companions: { list: [{ id: "c00000001", kind: "dog", name: "Biscuit" }] } });
    expect(homeWaits(companion, DAY)).toBe(true);
    const list = activitiesFor(ripe, { today: DAY });
    if (list.length) expect(list[list.length - 1]).toEqual({ id: "home", place: "plot", kind: "home" });
  });
});
