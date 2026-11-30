import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { THREE_MODULE_URL } from "@/game/cdn";
import { FRAME_KINDS, TALK_LENS, TALK_SIDES, cleanFrame, clearTalk, frameGoal, speakingPoint, talkShot } from "@/game/framing";

// The game's own three.js, as the engines test loads it.
const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

// The conversation's shots (Ministry Permits milestone 6, step 6.1; docs/design/m6-companions-conversations-desk.md
// 2.1): one lens for Puttington and every district, and nothing that frames a conversation unless a layer asks.

const person = { x: 0, z: 0, h: 0 };
const citizen = { x: 0, z: 1.35 };
const goal = (frame) => {
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  frameGoal(cleanFrame(frame), { yaw: 0, zoom: 1, tilt: 1 }, pos, look);
  return { pos, look };
};

describe("the talk frame", () => {
  it("is a frame kind, cleaned like the others", () => {
    expect(FRAME_KINDS).toContain("talk");
    expect(cleanFrame({ kind: "talk", person, citizen })).toEqual({ kind: "talk", person: { x: 0, z: 0, h: 0 }, citizen, shot: "two", far: false });
    expect(cleanFrame({ kind: "talk", person, citizen, shot: "nonsense", far: 1 })).toMatchObject({ shot: "two", far: true });
    expect(cleanFrame({ kind: "talk", person: { x: NaN, z: 0 }, citizen })).toBe(null);
    expect(cleanFrame({ kind: "talk", person })).toBe(null);
    expect(cleanFrame({ kind: "talk", person: { x: 0, z: 0, h: 99 }, citizen }).person.h).toBe(6);
  });

  it("takes the two-shot over the citizen's shoulder, looking at the person's face", () => {
    const { pos, look } = goal({ kind: "talk", person, citizen });
    expect(look.x).toBeCloseTo(0);
    expect(look.z).toBeCloseTo(0);
    expect(look.y).toBeCloseTo(TALK_LENS.face);
    // Behind the citizen, to one side, at eye height: about three metres from the person.
    expect(pos.z).toBeGreaterThan(citizen.z);
    expect(Math.abs(pos.x)).toBeCloseTo(TALK_LENS.shoulder);
    expect(pos.y).toBeCloseTo(TALK_LENS.eye);
    expect(Math.hypot(pos.x - look.x, pos.z - look.z)).toBeGreaterThan(2.3);
    expect(Math.hypot(pos.x - look.x, pos.z - look.z)).toBeLessThan(3.4);
  });

  it("mirrors for the reverse, and stands further back for a stand-in", () => {
    const reverse = goal({ kind: "talk", person, citizen, shot: "reverse" });
    expect(reverse.look.z).toBeCloseTo(citizen.z);
    expect(reverse.pos.z).toBeLessThan(person.z);
    const near = goal({ kind: "talk", person, citizen });
    const far = goal({ kind: "talk", person, citizen, far: true });
    expect(far.pos.distanceTo(far.look)).toBeGreaterThan(near.pos.distanceTo(near.look));
  });

  it("tries left, right, then higher, and keeps a shot whose line is clear", () => {
    expect(TALK_SIDES).toHaveLength(3);
    const frame = cleanFrame({ kind: "talk", person, citizen });
    const scene = new THREE.Scene();
    // A post right where the first try's line runs, just in front of the camera, behind the citizen (a lamp post, say).
    const first = talkShot(frame, TALK_SIDES[0]);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 0.2), new THREE.MeshBasicMaterial());
    const t = 0.93;
    post.position.set(first.look.x + (first.pos.x - first.look.x) * t, 1.5, first.look.z + (first.pos.z - first.look.z) * t);
    scene.add(post);
    scene.updateMatrixWorld(true);
    const clear = clearTalk(THREE, scene, frame);
    expect(clear.clear).toEqual(talkShot(frame, TALK_SIDES[1]));
    expect(clearTalk(THREE, new THREE.Scene(), frame).clear).toEqual(first);
  });

  it("holds the two-shot when the reverse has no clear line (a keeper with their back to a wall)", () => {
    const scene = new THREE.Scene();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 0.3), new THREE.MeshBasicMaterial());
    wall.position.set(0, 2, -1.2);
    scene.add(wall);
    scene.updateMatrixWorld(true);
    const reverse = clearTalk(THREE, scene, cleanFrame({ kind: "talk", person, citizen, shot: "reverse" }));
    expect(reverse.shot).toBe("two");
    expect(reverse.clear).toEqual(talkShot(reverse, TALK_SIDES[0]));
  });

  it("stands the citizen at speaking distance, on the side they came from", () => {
    expect(speakingPoint({ x: 0, z: 0 }, { x: 10, z: 0 })).toEqual({ x: TALK_LENS.speaking, z: 0 });
    expect(speakingPoint({ x: 1, z: 1 }, { x: 1, z: 1 })).toEqual({ x: 1, z: 1 + TALK_LENS.speaking });
  });
});

describe("who can start a conversation's camera", () => {
  it("is only a layer, through the errands' talk(): the engines never frame one by themselves", () => {
    for (const file of ["src/game/town.js", "src/game/district.js"]) {
      const text = readFileSync(file, "utf8");
      // The talk frame is set in one place in each engine, talkFrame(), reached only from talkWith().
      expect(text.match(/kind: "talk"/g), file).toHaveLength(1);
      expect(text.match(/talkFrame\(\)/g).length, file).toBe(2);
      expect(text).toMatch(/talkWith: \(key, options\) => talkWith\(key, options\)/);
    }
    const errands = readFileSync("src/lib/scene-errands.js", "utf8");
    expect(errands).toMatch(/talk: \(personKey, options\) => go\("talkWith"/);
    // Nothing outside the layer asks for one: the game's own screens never call talk().
    const callers = ["src/routes/town.jsx", "src/routes/district.$districtId.jsx", "src/routes/world.jsx"].filter((file) => /errands\.talk\(|\.talkWith\(/.test(readFileSync(file, "utf8")));
    expect(callers).toEqual([]);
  });
});
