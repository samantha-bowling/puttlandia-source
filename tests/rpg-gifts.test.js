import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { PLANTS } from "@/game/home-layout";
import { GIFTS, lovedTag, tasteTags, tastesOf, verdictOf } from "@/rpg/gifts";

// Milestone 3 step 3.7 (docs/design/m3a-ground.md 5.2): what can be given, tastes, and verdicts.

const DAY = "2026-11-16";

describe("tastes", () => {
  it("are two loved and one puzzling, never overlapping, from the tags anyone can have", () => {
    const tags = tasteTags(DAY);
    for (const key of ["keeper:records", "walker:trainspotter", "local:lunar-dairy:moon-farmer", "anyone"]) {
      const { loves, puzzle } = tastesOf(key, { day: DAY });
      expect(loves).toHaveLength(2);
      expect(new Set([...loves, puzzle]).size).toBe(3);
      for (const tag of [...loves, puzzle]) expect(tags).toContain(tag);
    }
  });

  it("are dealt once by the person's key: the same every time", () => {
    expect(tastesOf("keeper:records", { day: DAY })).toEqual(tastesOf("keeper:records", { day: "2027-03-01" }));
  });

  it("are written by hand where the packs know the person", () => {
    expect(tastesOf("local:fondant-hills:head-judge")).toEqual({ loves: ["sweet", "pie"], puzzle: "flamingos" });
  });

  it("are a Chronicle resident's own", () => {
    const resident = residentsOn(DAY)[0];
    if (!resident) return;
    expect(tastesOf(residentKey(resident.id), { day: DAY })).toEqual({ loves: resident.likes, puzzle: resident.puzzle });
  });
});

describe("gifts and verdicts", () => {
  it("are the garden's plants, each with a model to turn", () => {
    for (const [id, gift] of Object.entries(GIFTS)) {
      if (gift.from === "basket") expect(PLANTS[id], id).toBeTruthy();
      // A Polyfork model, or (since 2026-11-23, the garden oddities) one of the owner's own in public/models/.
      expect(gift.asset).toMatch(/^([a-z0-9-]+-[0-9a-f]{6}|own-[a-z0-9-]+)$/);
      if (gift.asset.startsWith("own-")) expect(existsSync(`public/models/${gift.asset.slice(4)}.mjs`), gift.asset).toBe(true);
    }
  });

  it("are loved for a tag they love, puzzling for their puzzle, and liked otherwise", () => {
    const judge = tastesOf("local:fondant-hills:head-judge");
    expect(verdictOf(judge, "strawberry")).toBe("loved");
    expect(lovedTag(judge, "strawberry")).toBe("sweet");
    expect(verdictOf(judge, "pumpkin")).toBe("loved");
    expect(verdictOf(judge, "sunflower")).toBe("liked");
    expect(verdictOf({ loves: ["tea", "maps"], puzzle: "flowers" }, "sunflower")).toBe("puzzled");
    expect(lovedTag(judge, "sunflower")).toBeNull();
    // Produce with no tags: always liked, never loved, never puzzling.
    for (const id of ["tomato", "turnip", "corn"]) expect(verdictOf({ loves: ["sweet", "pie"], puzzle: "rain" }, id)).toBe("liked");
    expect(verdictOf(judge, "unknown-thing")).toBe("liked");
  });
});

import { emptyMinistry, mergeMinistry, sanitizeMinistry, withGiftGiven, withSouvenir } from "@/lib/ministry-record";
import { handleFact } from "@/rpg/runtime";
import { regardOf } from "@/rpg/regard";
import { friendships, trackOf } from "@/rpg/tracks";
import { giftsHeld, givenToday, souvenirFor } from "@/rpg/gifts";

describe("what the player holds to give", () => {
  const withBasket = (basket) => ({ ...emptyMinistry(), garden: { spots: {}, sown: {}, basket } });

  it("is the basket less what the gift log has given, and the souvenirs kept less those given", () => {
    let record = withBasket({ strawberry: 2, tomato: 1 });
    record = withSouvenir(record, { day: "2026-11-15", gift: "cupcake" });
    expect(giftsHeld(record)).toEqual([{ id: "tomato", n: 1 }, { id: "strawberry", n: 2 }, { id: "cupcake", n: 1 }]);
    record = withGiftGiven(record, { day: DAY, person: "keeper:records", gift: "strawberry" });
    record = withGiftGiven(record, { day: DAY, person: "keeper:post", gift: "cupcake" });
    expect(giftsHeld(record)).toEqual([{ id: "tomato", n: 1 }, { id: "strawberry", n: 1 }]);
    expect(givenToday(record, "keeper:records", DAY)).toBe(true);
    expect(givenToday(record, "keeper:records", "2026-11-17")).toBe(false);
  });

  it("gives one gift a person a day, and a souvenir a day", () => {
    let record = withGiftGiven(emptyMinistry(), { day: DAY, person: "keeper:records", gift: "tomato" });
    expect(withGiftGiven(record, { day: DAY, person: "keeper:records", gift: "turnip" })).toBe(record);
    record = withSouvenir(record, { day: DAY, gift: "cupcake" });
    expect(withSouvenir(record, { day: DAY, gift: "moon-milk" })).toBe(record);
    expect(withGiftGiven(record, { day: "today", person: "keeper:records", gift: "tomato" })).toBe(record);
    expect(withGiftGiven(record, { day: DAY, person: "a|b", gift: "tomato" })).toBe(record);
  });

  it("joins two devices' logs by union, the same either way round, never giving a gift back", () => {
    const base = withBasket({ strawberry: 2 });
    const a = withGiftGiven(base, { day: DAY, person: "keeper:records", gift: "strawberry" });
    const b = withGiftGiven(base, { day: DAY, person: "keeper:post", gift: "strawberry" });
    const ab = mergeMinistry(a, b);
    expect(ab.gifts).toEqual(mergeMinistry(b, a).gifts);
    expect(Object.keys(ab.gifts)).toHaveLength(2);
    expect(giftsHeld(ab)).toEqual([]);
    // A clash on one key (the same person, the same day, two devices): the smaller id, either way round.
    const c = withGiftGiven(withBasket({ tomato: 1, turnip: 1 }), { day: DAY, person: "keeper:records", gift: "turnip" });
    const d = withGiftGiven(withBasket({ tomato: 1, turnip: 1 }), { day: DAY, person: "keeper:records", gift: "tomato" });
    expect(mergeMinistry(c, d).gifts).toEqual(mergeMinistry(d, c).gifts);
    expect(mergeMinistry(c, d).gifts[`${DAY}|keeper:records`]).toBe("tomato");
  });

  it("is cleaned on the way in, and keeps the newest by count", () => {
    const raw = { ...emptyMinistry(), gifts: { [`${DAY}|keeper:records`]: "tomato", "bad|x": "tomato", [`${DAY}|keeper:post`]: "Bad Id", [`${DAY}|a|b`]: "tomato" }, souvenirs: { [DAY]: "cupcake", nope: "cupcake" } };
    const clean = sanitizeMinistry(raw);
    expect(clean.gifts).toEqual({ [`${DAY}|keeper:records`]: "tomato" });
    expect(clean.souvenirs).toEqual({ [DAY]: "cupcake" });
    // An old gift is kept (a day window would let a future-dated key wipe the log); the newest GIFT_DAYS_KEPT souvenirs.
    const old = sanitizeMinistry({ ...emptyMinistry(), gifts: { "2025-01-01|keeper:records": "tomato", [`${DAY}|keeper:post`]: "tomato" } });
    expect(Object.keys(old.gifts)).toEqual(["2025-01-01|keeper:records", `${DAY}|keeper:post`]);
    const many = Object.fromEntries(Array.from({ length: 420 }, (_, i) => [new Date(Date.UTC(2025, 0, 1) + i * 86400000).toISOString().slice(0, 10), "cupcake"]));
    // Souvenirs still held are all kept (milestone 4's review, M4-01: trimming them alone took them from the player);
    // past GIFT_DAYS_KEPT, only given ones go, each with the gift that gave it.
    expect(Object.keys(sanitizeMinistry({ ...emptyMinistry(), souvenirs: many }).souvenirs)).toHaveLength(420);
    const gave = Object.fromEntries(Object.keys(many).slice(0, 30).map((day, i) => [`${day}|keeper:k${i}`, "cupcake"]));
    const settled = sanitizeMinistry({ ...emptyMinistry(), souvenirs: many, gifts: gave });
    expect(Object.keys(settled.souvenirs)).toHaveLength(400);
    expect(Object.keys(settled.gifts)).toHaveLength(10);
  });
});

describe("a souvenir from the round's last stop", () => {
  const stop = (n, id) => ({ n, target: id === "town" ? { kind: "town" } : { kind: "poi", id }, who: "x", fragile: false });
  const round = (done) => ({ stops: [stop("01", "fondant-hills:1"), stop("02", "lunar-dairy:2"), stop("03", "town"), stop("04", "cinder-parish:1")], done });

  it("is from the last founding province delivered to, in the order delivered", () => {
    expect(souvenirFor(round(["01", "02", "03", "04"]))).toBe("moon-milk");
    expect(souvenirFor(round(["02", "01", "04", "03"]))).toBe("cupcake");
    expect(souvenirFor(round(["03", "04"]))).toBeNull();
    expect(souvenirFor({ ...round(["01"]), prologue: true })).toBeNull();
    expect(souvenirFor(null)).toBeNull();
  });
});

describe("a gift's verdict in the Ledger", () => {
  const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
  const give = (state, to, verdict, n) => handleFact(state, { kind: "item.given", data: { to, item: "strawberry", verdict } }, { device: "a", now: Date.parse(`2026-11-${10 + n}T10:00:00Z`) });

  it("counts a loved gift three times for friendship, and is never a friend of its own", () => {
    const liked = give(playing(), "keeper:records", "liked", 0);
    const loved = give(playing(), "keeper:records", "loved", 0);
    expect(trackOf(loved.ledger, "friendship", "keeper:records").points).toBe(3 * trackOf(liked.ledger, "friendship", "keeper:records").points);
    expect(friendships(loved.ledger).map((f) => f.key)).toEqual(["keeper:records"]);
  });

  it("cools a little at a puzzling gift, from the day after it fades as any coolness does", () => {
    const state = give(playing(), "keeper:clubhouse", "puzzled", 0);
    expect(regardOf(state.ledger, "keeper:clubhouse", { day: "2026-11-10" }).cool).toBeGreaterThan(0);
    expect(regardOf(give(playing(), "keeper:clubhouse", "liked", 0).ledger, "keeper:clubhouse", { day: "2026-11-10" }).cool).toBe(0);
    // A person key with a bar is not filed at all.
    expect(friendships(give(playing(), "a|b", "loved", 0).ledger)).toEqual([]);
  });
});

import { t } from "@/lib/i18n";
describe("the gifts' words", () => {
  it("name every gift", () => {
    for (const id of Object.keys(GIFTS)) expect(t(`gift_${id}`, "en"), id).not.toBe(`gift_${id}`);
    expect(t("giftSouvenir", "en")).toContain("{item}");
  });
});

describe("a gift dated in the future (adversarial review)", () => {
  it("never lets the real gifts go, and the day's gift still counts", () => {
    let record = withGiftGiven(emptyMinistry(), { day: "2026-11-20", person: "keeper:records", gift: "tomato" });
    const crafted = sanitizeMinistry({ ...record, gifts: { ...record.gifts, "2099-01-01|keeper:post": "corn" }, souvenirs: { "2099-01-01": "cupcake", "2026-11-20": "moon-milk" } });
    expect(crafted.gifts["2026-11-20|keeper:records"]).toBe("tomato");
    expect(crafted.souvenirs["2026-11-20"]).toBe("moon-milk");
    const merged = mergeMinistry(record, crafted);
    expect(merged.gifts["2026-11-20|keeper:records"]).toBe("tomato");
    const next = withGiftGiven(crafted, { day: "2026-11-21", person: "keeper:records", gift: "turnip" });
    expect(givenToday(next, "keeper:records", "2026-11-21")).toBe(true);
  });
});
