import { describe, expect, it, vi } from "vitest";

// The device's picture of the newest ace (src/lib/ace-photo.js). Here, as in a private window or an old browser, there
// is no IndexedDB: nothing is kept, and nobody is told a picture arrived. (Told of one that was not kept, the account's
// sync fetched it again and again: the second review of 2026-11-20.)
describe("keeping an ace's picture where pictures cannot be kept", () => {
  it("keeps nothing and tells nobody", async () => {
    vi.resetModules();
    const photo = await import("@/lib/ace-photo");
    const heard = vi.fn();
    photo.onAcePhoto(heard);
    expect(await photo.keepAcePhoto("DAILY-2026-11-20", new Blob(["x"], { type: "image/jpeg" }))).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    expect(await photo.acePhoto("DAILY-2026-11-20")).toBeNull();
  });

  it("reads back only a JPEG data URL from the account", async () => {
    const { blobFromDataUrl } = await import("@/lib/ace-photo");
    expect(blobFromDataUrl("data:image/jpeg;base64,QUJD")).toBeInstanceOf(Blob);
    for (const bad of ["data:image/png;base64,QUJD", "javascript:alert(1)", "data:image/jpeg;base64,QU JD", null]) expect(blobFromDataUrl(bad)).toBeNull();
  });
});

// The album of every ace's picture (owner, 2026-11-23, option A): a small copy of every ace still in the Hall, the full
// picture for the newest ALBUM_FULL; a row let go only when surely unwanted (adversarial review, 2026-11-23).
describe("the ace album's rule", () => {
  const row = (key, at, full = true, thumb = true) => ({ key, at, full, thumb });
  const hallOf = (n, from = 1000) => Array.from({ length: n }, (_, i) => ({ key: `H${i}`, at: from + i }));

  it("keeps the full picture for the newest twelve and lets the rest go to their small copy", async () => {
    const { albumPlan, ALBUM_FULL } = await import("@/lib/ace-photo");
    expect(ALBUM_FULL).toBe(12);
    const rows = Array.from({ length: 15 }, (_, i) => row(`K${i}`, 1000 + i));
    const plan = albumPlan(rows, null);
    expect(plan.drop).toEqual([]);
    expect(plan.shrink.sort()).toEqual(["K0", "K1", "K2"]);
  });

  it("drops nothing for a Hall that is not full: read early, out of date, or mid-way through a sign-in", async () => {
    const { albumPlan } = await import("@/lib/ace-photo");
    const rows = [row("A", 3), row("B", 2), row("C", 1)];
    expect(albumPlan(rows, [{ key: "A", at: 3 }]).drop).toEqual([]);
    expect(albumPlan(rows, []).drop).toEqual([]);
    expect(albumPlan(rows, null).drop).toEqual([]);
  });

  it("with the Hall full, drops a row it let go only when older than its oldest plaque", async () => {
    const { albumPlan, HALL_FULL } = await import("@/lib/ace-photo");
    expect(HALL_FULL).toBe(60);
    const hall = hallOf(60);
    const rows = [row("H59", 1059), row("EVICTED", 500), row("NEWER-NOT-YET-IN-HALL", 5000)];
    expect(albumPlan(rows, hall).drop).toEqual(["EVICTED"]);
  });

  it("never holds more than ALBUM_MAX rows, oldest going first, however seldom the page is opened", async () => {
    const { albumPlan, ALBUM_MAX } = await import("@/lib/ace-photo");
    const rows = Array.from({ length: ALBUM_MAX + 3 }, (_, i) => row(`R${i}`, i));
    expect(albumPlan(rows, null).drop.sort()).toEqual(["R0", "R1", "R2"]);
  });

  it("never lets a full picture go without a small copy to fall back on, nor shrinks one twice", async () => {
    const { albumPlan } = await import("@/lib/ace-photo");
    const rows = [...Array.from({ length: 12 }, (_, i) => row(`N${i}`, 100 + i)), row("OLD-NO-THUMB", 1, true, false), row("OLD-SMALL", 2, false, true)];
    expect(albumPlan(rows, null).shrink).toEqual([]);
  });

  it("is empty where pictures cannot be kept", async () => {
    const { aceAlbum } = await import("@/lib/ace-photo");
    expect(await aceAlbum([{ key: "A" }])).toEqual([]);
  });
});
