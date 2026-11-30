import { describe, expect, it } from "vitest";
import { declutterSigns, placeBubble, placeSigns } from "@/lib/sign-layout";

const sign = (id, x, y, depth, pinned = false) => ({ id, x, y, width: 120, height: 44, depth, pinned });

describe("building signs that would pile up", () => {
  it("leaves signs that do not touch alone", () => {
    const out = declutterSigns([sign("a", 100, 100, 10), sign("b", 300, 100, 20)]);
    expect(out.get("a").pin).toBe(false);
    expect(out.get("b").pin).toBe(false);
  });

  it("keeps the nearest building's sign and pins the farther one", () => {
    const out = declutterSigns([sign("far", 140, 110, 30), sign("near", 100, 100, 12)]);
    expect(out.get("near").pin).toBe(false);
    expect(out.get("far").pin).toBe(true);
  });

  it("does not flicker: a pin grows back only with room to spare", () => {
    // 4 px clear of the other sign: enough to stay a sign, not enough to stop being a pin.
    const gapOf4 = [sign("near", 100, 100, 10), sign("far", 100 + 120 + 4 + 1, 100, 20)];
    expect(declutterSigns(gapOf4).get("far").pin).toBe(false);
    expect(declutterSigns(gapOf4.map((s) => (s.id === "far" ? { ...s, pinned: true } : s))).get("far").pin).toBe(true);
    const roomy = [sign("near", 100, 100, 10), sign("far", 100 + 120 + 20, 100, 20, true)];
    expect(declutterSigns(roomy).get("far").pin).toBe(false);
  });

  it("never lets two full signs overlap, whatever the order", () => {
    const signs = Array.from({ length: 8 }, (_, i) => sign(`s${i}`, 100 + i * 37, 100 + (i % 3) * 20, 8 - i));
    const out = declutterSigns(signs);
    const full = signs.filter((s) => !out.get(s.id).pin);
    for (let i = 0; i < full.length; i++) {
      for (let j = i + 1; j < full.length; j++) {
        const a = full[i];
        const b = full[j];
        const apart = Math.abs(a.x - b.x) >= 120 || Math.abs(a.y - b.y) >= 44;
        expect(apart, `${a.id} and ${b.id}`).toBe(true);
      }
    }
    expect(full.length).toBeGreaterThan(1);
  });
});

describe("the speech bubble", () => {
  const bounds = { left: 8, right: 1272, top: 80 };
  const bubble = { x: 400, y: 300, width: 240, height: 80 };
  const hits = (spot, box) =>
    spot.x - 120 < box.right && box.left < spot.x + 120 && spot.y - 80 < box.bottom && box.top < spot.y;

  it("stays over the speaker when no sign is in the way", () => {
    expect(placeBubble(bubble, [{ left: 900, right: 940, top: 280, bottom: 320 }], bounds)).toEqual({ x: 400, y: 300, dx: 0, dy: 0 });
  });

  it("moves off the sign of the door the speaker stands at", () => {
    const door = { left: 380, right: 420, top: 250, bottom: 290 };
    const spot = placeBubble(bubble, [door], bounds);
    expect(hits(spot, door)).toBe(false);
  });

  it("does not climb onto the next sign up, and never leaves the screen or goes under the title", () => {
    const door = { left: 380, right: 420, top: 250, bottom: 290 };
    const above = { left: 360, right: 440, top: 150, bottom: 190 };
    const spot = placeBubble(bubble, [door, above], bounds);
    expect(hits(spot, door)).toBe(false);
    expect(hits(spot, above)).toBe(false);
    const corner = placeBubble({ ...bubble, x: 20, y: 90 }, [], bounds);
    expect(corner.x - 120).toBeGreaterThanOrEqual(8);
    expect(corner.y - 80).toBeGreaterThanOrEqual(80);
  });

  it("keeps last frame's spot while it is still clear, so it does not hop about", () => {
    const door = { left: 380, right: 420, top: 250, bottom: 290 };
    const first = placeBubble(bubble, [door], bounds);
    const moved = placeBubble({ ...bubble, x: 404 }, [door], bounds, first);
    expect(moved.dx).toBe(first.dx);
    expect(moved.dy).toBe(first.dy);
    // And back over the speaker once nothing is in the way.
    expect(placeBubble(bubble, [], bounds, first)).toMatchObject({ dx: 0, dy: 0 });
  });

  it("never goes down past the buttons at the bottom", () => {
    const below = { left: 380, right: 420, top: 330, bottom: 370 };
    expect(placeBubble({ ...bubble, y: 300 }, [below], { ...bounds, bottom: 640 })).toMatchObject({ x: 400, y: 300 });
    const door = { left: 380, right: 420, top: 250, bottom: 290 };
    const kept = placeBubble({ ...bubble, y: 630 }, [{ ...door, top: 580, bottom: 620 }], { ...bounds, bottom: 638 }, { dx: 0, dy: 96 });
    expect(kept.y).toBeLessThanOrEqual(638);
  });
});

describe("placing the labels over a scene", () => {
  const view = { width: 390, height: 844, top: 100, bottom: 160 };
  const item = (id, x, y, extra = {}) => ({ id, x, y, visible: true, depth: 10, width: 120, height: 44, pinned: false, ...extra });
  const byId = (out) => Object.fromEntries(out.labels.map((label) => [label.id, label]));

  it("keeps a sign on screen and clear of the title and the buttons at the bottom", () => {
    const out = byId(placeSigns([item("building:a", -50, 20), item("building:b", 600, 700)], view, { pinSize: 40 }));
    expect(out["building:a"]).toMatchObject({ x: 68, y: 150, pin: false, shown: true });
    expect(out["building:b"]).toMatchObject({ x: 322, y: 678, shown: true });
  });

  it("drops a sign below a key that stands under the title (the legend key), and leaves others be (mobile review T1)", () => {
    const legend = { left: 326, right: 374, top: 104, bottom: 152 };
    const keyed = { ...view, keepOut: [legend] };
    // The Post Office's sign, under the legend key on a narrow phone: it drops to just below the key.
    const under = byId(placeSigns([item("building:post", 300, 170)], keyed, { pinSize: 40 }))["building:post"];
    expect(under.y - 44).toBeGreaterThanOrEqual(legend.bottom);
    // A sign clear of the key stays where it was.
    const clear = byId(placeSigns([item("building:shop", 80, 170)], keyed, { pinSize: 40 }))["building:shop"];
    expect(clear.y).toBe(170);
    // Never pushed past the buttons at the bottom.
    const tall = { ...keyed, keepOut: [{ left: 0, right: 390, top: 100, bottom: 700 }] };
    expect(byId(placeSigns([item("building:post", 200, 300)], tall, { pinSize: 40 }))["building:post"].y).toBeLessThanOrEqual(844 - 160 - 6);
  });

  it("tests the key against what is drawn: a pin under the key drops, a pin only near it stays (T1 review)", () => {
    const legend = { left: 326, right: 374, top: 104, bottom: 152 };
    const keyed = { ...view, keepOut: [legend] };
    // A quiet sign at the right edge is drawn as a 40px pin over the key: it drops to just below it.
    const quiet = new Set(["building:post"]);
    const under = byId(placeSigns([item("building:post", 400, 170)], keyed, { pinSize: 40, quiet }))["building:post"];
    expect(under).toMatchObject({ pin: true, y: legend.bottom + 4 + 40 });
    // Its full sign would reach the key, but its pin does not: it stays over its door.
    const near = byId(placeSigns([item("building:records", 270, 170)], keyed, { pinSize: 40, quiet: new Set(["building:records"]) }))["building:records"];
    expect(near).toMatchObject({ pin: true, y: 170 - 20 + 4 });
  });

  it("keeps the speech bubble off the key too", () => {
    const legend = { left: 140, right: 260, top: 104, bottom: 200 };
    const out = placeSigns([item("talk", 200, 190, { width: 100, height: 60 })], { ...view, keepOut: [legend] }, { pinSize: 40, bubble: true });
    const talk = byId(out).talk;
    const clear = talk.x + 50 + 4 <= legend.left || legend.right + 4 <= talk.x - 50 || talk.y - 60 >= legend.bottom + 4 || talk.y + 4 <= legend.top;
    expect(clear).toBe(true);
  });

  it("hides a sign whose building is well behind the buttons", () => {
    const out = byId(placeSigns([item("building:a", 200, 844)], view, { pinSize: 40 }));
    expect(out["building:a"].shown).toBe(false);
  });

  it("shows a quiet sign as its icon, anchored over the door, unless the mouse is on it", () => {
    const quiet = new Set(["building:a"]);
    const icon = byId(placeSigns([item("building:a", 200, 400)], view, { pinSize: 40, quiet }))["building:a"];
    expect(icon).toMatchObject({ pin: true, y: 384 });
    const hovered = byId(placeSigns([item("building:a", 200, 400)], view, { pinSize: 40, quiet, hovered: "building:a" }))["building:a"];
    expect(hovered).toMatchObject({ pin: false, y: 384 });
  });

  it("pins the farther of two signs that would overlap, and never a name tag", () => {
    const out = byId(
      placeSigns([item("building:near", 200, 400, { depth: 5 }), item("building:far", 230, 410, { depth: 9 }), item("applicant:0", 210, 405)], view, { pinSize: 34 })
    );
    expect(out["building:near"].pin).toBe(false);
    expect(out["building:far"]).toMatchObject({ pin: true, y: 410 - 17 + 4 });
    expect(out["applicant:0"].pin).toBe(false);
  });

  it("moves the speech bubble off a sign only when asked to, and says how far", () => {
    const list = [item("building:a", 200, 400), item("talk", 200, 410, { width: 200, height: 70 })];
    const left = placeSigns(list, view, { pinSize: 40 });
    expect(byId(left).talk).toMatchObject({ x: 200, y: 410 });
    expect(left.bubbleMove).toBeNull();
    const moved = placeSigns(list, view, { pinSize: 40, bubble: true });
    expect(byId(moved).talk.y).toBeLessThan(410);
    expect(moved.bubbleMove.dy).toBe(byId(moved).talk.y - 410);
  });

  // Two locals chatting near a keeper's door: their little bubble steps off the business's sign, and hides with them.
  it("keeps a chatting pair's bubble off the signs", () => {
    const sign = item("building:kiosk", 200, 400);
    const chat = item("chat:local:x:y", 200, 405, { width: 60, height: 30 });
    const out = byId(placeSigns([sign, chat], view, { pinSize: 40 }));
    const box = { left: 200 - 60, right: 200 + 60, top: 400 - 44, bottom: 400 };
    const c = out["chat:local:x:y"];
    const overlaps = c.x + 30 > box.left && c.x - 30 < box.right && c.y > box.top && c.y - 30 < box.bottom;
    expect(c.shown).toBe(true);
    expect(overlaps).toBe(false);
    expect(byId(placeSigns([sign, { ...chat, visible: false }], view, { pinSize: 40 }))["chat:local:x:y"].shown).toBe(false);
  });
});
