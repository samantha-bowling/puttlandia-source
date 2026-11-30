import { describe, expect, it } from "vitest";
import { createShotHolder, poseAround } from "@/game/camera-shot";
import { UNVEIL_TIMES, chapterCloseShot, establishShot, unveilShot } from "@/components/game/cinema/shots";
import { momentOf } from "@/lib/cinema";
import { TOWN, statuePosition } from "@/game/town-layout";
import { pageOfPlace } from "@/rpg/ui/Census";

const HERE = { eye: { x: 0, y: 10, z: 10 }, look: { x: 0, y: 0, z: 0 } };
const TO = { eye: { x: 5, y: 2, z: 0 }, look: { x: 1, y: 0, z: 1 } };

describe("a shot held over a walking camera", () => {
  it("starts from where the camera is, plays, then hands the camera back", async () => {
    const shots = createShotHolder();
    const done = shots.play({ to: TO, seconds: 1, hold: 0.5 });
    expect(shots.playing).toBe(true);
    expect(shots.step(0, HERE).eye).toEqual(HERE.eye);
    expect(shots.step(0.5, HERE).eye.x).toBeCloseTo(2.5);
    expect(shots.step(0.5, HERE).eye).toEqual(TO.eye);
    expect(shots.step(0.5, HERE)).not.toBeNull();
    expect(shots.playing).toBe(false);
    expect(shots.step(0.1, HERE)).toBeNull();
    expect(await done).toBe(true);
  });

  it("goes to a given pose to start from, and to 'current' at the end", () => {
    const shots = createShotHolder();
    shots.play({ from: TO, to: "current", seconds: 2 });
    expect(shots.step(0, HERE).eye).toEqual(TO.eye);
    expect(shots.step(2, HERE).eye).toEqual(HERE.eye);
  });

  it("settles false when stopped or replaced, and jumps to the end on a skip", async () => {
    const shots = createShotHolder();
    const first = shots.play({ to: TO, seconds: 3 });
    const second = shots.play({ to: TO, seconds: 3 });
    expect(await first).toBe(false);
    shots.step(0, HERE);
    expect(shots.stop(true).eye).toEqual(TO.eye);
    expect(await second).toBe(false);
    expect(shots.playing).toBe(false);
    expect(shots.stop()).toBeNull();
  });

  it("is a cut under Calm camera", () => {
    const shots = createShotHolder();
    shots.play({ to: TO, seconds: 3, hold: 0.2, calm: true });
    expect(shots.step(0, HERE).eye).toEqual(TO.eye);
  });

  it("never throws on a pose that is not one", async () => {
    const shots = createShotHolder();
    const done = shots.play({ to: { eye: { x: 1 } } });
    expect(shots.step(0, HERE)).toBeNull();
    expect(await done).toBe(false);
  });
});

describe("the town's and the districts' camera moves", () => {
  it("frame a point from a bearing, height and distance", () => {
    const pose = poseAround({ x: 1, z: 2 }, { distance: 10, height: 4, bearing: 0 });
    expect(pose.eye).toEqual({ x: 1, y: 4, z: 12 });
    expect(pose.look).toEqual({ x: 1, y: 0, z: 2 });
  });

  it("start the establishing shot high over the landmark and fit the moment's time", () => {
    const shot = establishShot({ x: 4, z: -6 });
    expect(shot.from.eye.y).toBeGreaterThanOrEqual(60);
    expect(shot.from.look).toMatchObject({ x: 4, z: -6 });
    expect(shot.via.eye.y).toBeLessThan(shot.from.eye.y);
    expect(shot.seconds + shot.hold).toBeLessThanOrEqual(momentOf("establish").seconds);
  });

  it("draw back and up for a chapter's close, within the moment", () => {
    const shot = chapterCloseShot({ x: 0, z: 0 }, { x: 10, z: 0 });
    expect(shot.to.look).toMatchObject({ x: 5, z: 0 });
    expect(shot.to.eye.y).toBeGreaterThan(20);
    expect(shot.seconds + shot.hold).toBeLessThanOrEqual(momentOf("chapter-close").seconds);
  });

  it("push towards the statue from the way into town, and reveal it inside the moment", () => {
    const at = statuePosition();
    const shot = unveilShot({ x: at.x, y: 0, z: at.z }, TOWN.spawn);
    const toSpawn = Math.hypot(TOWN.spawn.x - at.x, TOWN.spawn.z - at.z);
    const end = Math.hypot(TOWN.spawn.x - shot.to.eye.x, TOWN.spawn.z - shot.to.eye.z);
    expect(end).toBeLessThan(toSpawn + 7.6);
    expect(Math.hypot(shot.from.eye.x - at.x, shot.from.eye.z - at.z)).toBeGreaterThan(Math.hypot(shot.to.eye.x - at.x, shot.to.eye.z - at.z));
    expect(UNVEIL_TIMES.lift).toBeGreaterThan(UNVEIL_TIMES.push);
    expect(shot.seconds + shot.hold).toBeLessThanOrEqual(momentOf("unveil").seconds);
  });
});

describe("the Census Book opened at a place", () => {
  const sheets = [{ kind: "contents" }, { kind: "enumerator" }, { kind: "folio", folio: { place: "puttington" }, n: 1 }, { kind: "folio", folio: { place: "fondant-hills" }, n: 2 }];
  it("turns to that place's folio, or the first page", () => {
    expect(pageOfPlace(sheets, "fondant-hills")).toBe(3);
    expect(pageOfPlace(sheets, "nowhere")).toBe(0);
    expect(pageOfPlace(sheets, null)).toBe(0);
  });
});

import { GATHER, gatherRing } from "@/game/town-nav";
import { enqueueClose, hostAdd, hostRemove, hostedAt, takeFor } from "@/rpg/chapter-close-queue";
import { cropBox } from "@/components/game/cinema/PhotoMode";

describe("a gathering's ring", () => {
  const point = { x: 0, z: 0 };
  const camera = { x: 0, z: 10 };
  it("stands nobody between the camera and the point, and accepts fewer when crowded", () => {
    const spots = gatherRing({ ...point, count: 20, avoid: camera });
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.length).toBeLessThan(20);
    for (const at of spots) {
      // Straight behind the point (away from the camera) is +pi from the camera's bearing; never further round than
      // the cap, so never on the camera's side.
      const fromBehind = Math.abs(Math.atan2(Math.sin(Math.atan2(at.x, at.z) - Math.PI), Math.cos(Math.atan2(at.x, at.z) - Math.PI)));
      expect(fromBehind).toBeLessThanOrEqual(GATHER.maxOffset + 1e-9);
      expect(Math.hypot(at.x, at.z)).toBeCloseTo(GATHER.radius);
      expect(at.z).toBeLessThan(camera.z);
    }
  });
  it("keeps only spots a citizen may stand on, and none without a point or a count", () => {
    const spots = gatherRing({ ...point, count: 6, avoid: camera, canStand: (at) => at.x > 0 });
    expect(spots.every((at) => at.x > 0)).toBe(true);
    expect(gatherRing({ x: NaN, z: 0, count: 3 })).toEqual([]);
    expect(gatherRing({ ...point, count: 0 })).toEqual([]);
  });
});

describe("the chapter closes waiting", () => {
  it("keep every chapter once, in order, and hand each to its own place", () => {
    let list = [];
    list = enqueueClose(list, { quest: "fondant", place: "fondant-hills" });
    list = enqueueClose(list, { quest: "atoll", place: "pink-beak-atoll" });
    list = enqueueClose(list, { quest: "fondant", place: "fondant-hills" });
    list = enqueueClose(list, { quest: 3 });
    expect(list.map((e) => e.quest)).toEqual(["fondant", "atoll"]);
    const { entry, rest } = takeFor(list, "pink-beak-atoll");
    expect(entry.quest).toBe("atoll");
    expect(rest.map((e) => e.quest)).toEqual(["fondant"]);
    expect(takeFor(rest, "lunar-dairy").entry).toBeNull();
  });
  it("know which places have a host on screen", () => {
    let hosts = new Map();
    hosts = hostAdd(hosts, "fondant-hills");
    hosts = hostAdd(hosts, "fondant-hills");
    hosts = hostRemove(hosts, "fondant-hills");
    expect(hostedAt(hosts, "fondant-hills")).toBe(true);
    expect(hostedAt(hosts, "puttington")).toBe(false);
    hosts = hostRemove(hosts, "fondant-hills");
    expect(hostedAt(hosts, "fondant-hills")).toBe(false);
  });
});

describe("photo mode's frame", () => {
  it("is the box capturePicture crops: the largest at that shape in the middle of the canvas", () => {
    const tall = cropBox({ left: 0, top: 0, width: 390, height: 844 }, 1.24);
    expect(tall.width).toBe(390);
    expect(tall.height).toBeCloseTo(390 / 1.24);
    expect(tall.top).toBeCloseTo((844 - 390 / 1.24) / 2);
    const wide = cropBox({ left: 10, top: 20, width: 1280, height: 800 }, 1.24);
    expect(wide.height).toBe(800);
    expect(wide.width).toBeCloseTo(992);
    expect(wide.left).toBeCloseTo(10 + (1280 - 992) / 2);
  });
});
