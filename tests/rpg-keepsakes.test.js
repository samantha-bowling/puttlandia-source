import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emptyState } from "@/rpg/store";
import { accept } from "@/rpg/runtime";
import { markStory, mergeLedgers } from "@/rpg/ledger";
import { CATALOGUE, catalogueItem } from "@/economy/catalogue";
import { kindOf } from "@/economy/kinds";
import { KEEPSAKE_ITEMS } from "@/economy/ministry-items";
import { HOME, HOME_GIFT, HOME_PIECES, homeAssetIds, trayOf } from "@/game/home-layout";
import { WEAR, WEAR_MODELS, upgradeWear, wearPiece } from "@/game/wear";
import { citizenWear, refreshCitizenWear, setCitizenWear, withWear } from "@/lib/citizen-wear";
import { heldPieces, keepsakesOf, pencilOnSill, wearOf } from "@/rpg/keepsakes";
import { VOLUME_ONE } from "@/rpg/quests/data";
import { TRANSLATIONS } from "@/lib/strings";

const { en } = TRANSLATIONS;

// Volume One's keepsakes (docs/design/m4-volume-one.md 3.4 and 8; build step 7): Catalogue rows, granted once by each
// chapter's mark, never sold; the garden pieces, the pencil on the sill and the satchel the citizen wears.

const AT = Date.parse("2026-11-17T12:00:00Z");
const playing = () => accept(emptyState(), AT);
const withMarks = (state, marks) => ({ ...state, ledger: marks.reduce((ledger, mark) => markStory(ledger, mark), state.ledger) });
const V1 = ["keepsake-v1-sprinkle-jar", "keepsake-v1-sail-scrap", "keepsake-v1-moon-milk-bottle", "keepsake-v1-pencil", "keepsake-v1-satchel"];
// Milestone 5's, appended after Volume One's (m5 5.11).
const M5 = ["keepsake-m5-hammer-picture", "keepsake-m5-sponge-recipe", "keepsake-m5-rosette-board"];
// Milestone 7's, appended after milestone 5's (m7 B19): tested in tests/compendium-keepsakes.test.js.
const M7 = ["keepsake-m7-curio-cabinet", "keepsake-m7-framed-card"];
// Volume Two's, appended after milestone 7's (m8 6.2): tested in tests/volume-two.test.js.
const V2 = ["keepsake-v2-case-file", "keepsake-v2-lock-key", "keepsake-v2-photo", "keepsake-v2-bunting", "keepsake-v2-bell", "keepsake-v2-buoy", "keepsake-v2-sash", "keepsake-v2-recipe", "keepsake-v2-race-ribbons"];
const IDS = [...V1, ...M5, ...M7, ...V2];

describe("the Catalogue's keepsakes", () => {
  it("has Volume One's five, milestone 5's three, milestone 7's two, then Volume Two's nine, by hyphen ids, at the very end (append only)", () => {
    expect(KEEPSAKE_ITEMS.map((item) => item.id)).toEqual(IDS);
    expect(CATALOGUE.slice(-IDS.length).map((item) => item.id)).toEqual(IDS);
  });
  it("are keepsakes: earned, never sold, only with the layer", () => {
    for (const id of IDS) {
      const item = catalogueItem(id);
      expect(item.kind).toBe("keepsake");
      expect(kindOf(item.kind).sold).toBe(false);
      expect(kindOf(item.kind).layer).toBe("ministry");
      expect(item.price).toBeUndefined();
    }
  });
  it("each is granted by one of Volume One's chapter marks", () => {
    const marks = new Set([...VOLUME_ONE.chapters.filter((id) => id !== "atoll").map((id) => `volume-one:${id}`), VOLUME_ONE.filed]);
    for (const item of KEEPSAKE_ITEMS.filter((row) => V1.includes(row.id))) expect(marks.has(item.mark), item.id).toBe(true);
  });
  it("milestone 5's: the two written strings' marks, and the show record for the board", () => {
    const rows = Object.fromEntries(KEEPSAKE_ITEMS.map((row) => [row.id, row]));
    expect(rows["keepsake-m5-hammer-picture"].mark).toBe("keepsake:chain:hammer");
    expect(rows["keepsake-m5-sponge-recipe"].mark).toBe("keepsake:chain:recipe");
    expect(rows["keepsake-m5-rosette-board"]).toMatchObject({ mark: null, show: true, piece: "rosetteboard" });
  });
  it("milestone 5's are garden pieces on Polyfork models, dressed, with their own picture for the tray", () => {
    for (const item of KEEPSAKE_ITEMS.filter((row) => M5.includes(row.id))) {
      const def = HOME_PIECES[item.piece];
      expect(def?.kind, item.piece).toBe("keepsake");
      expect(def.thumb).toBe(`/keepsakes/${item.piece}.png`);
      expect([def.dress, ...(def.parts || []).map((part) => part.dress)].filter(Boolean).length, item.piece).toBe(1);
      expect(en[`homePiece_${item.piece}`]).toBeTruthy();
      expect(en[`look_${item.piece}`] || item.piece === "rosetteboard").toBeTruthy();
    }
  });
  it("each of Volume One's garden keepsakes is a piece of the garden, with a name and flat art for the tray", () => {
    for (const item of KEEPSAKE_ITEMS.filter((row) => row.piece && V1.includes(row.id))) {
      expect(HOME_PIECES[item.piece]?.kind, item.piece).toBe("keepsake");
      expect(en[`homePiece_${item.piece}`]).toBeTruthy();
      // The tray and a tour's card show its own picture, rendered from its model (npm run model:pictures).
      expect(existsSync(`public${HOME_PIECES[item.piece].thumb}`), item.piece).toBe(true);
      // Tapped in the garden, it says something (final review M5F-05: these showed the raw key).
      expect(en[`look_${item.piece}`], item.piece).toBeTruthy();
      expect(HOME_GIFT[item.piece]).toBeUndefined();
    }
  });
  it("asks the CDN for nothing for a piece with no model", () => {
    const pieces = KEEPSAKE_ITEMS.filter((row) => row.piece).map((row, n) => ({ id: `k-${n}`, piece: row.piece, at: [0, n * 2], turn: 0 }));
    expect(homeAssetIds(pieces).every(Boolean)).toBe(true);
  });
});

describe("granted once by each mark", () => {
  it("none before the chapters, none for someone who has not taken up the Ministry", () => {
    expect(keepsakesOf(playing())).toEqual([]);
    expect(keepsakesOf(withMarks(emptyState(), ["volume-one:fondant"]))).toEqual([]);
    expect(wearOf(playing())).toEqual([]);
    expect(pencilOnSill(playing())).toBe(false);
    expect(heldPieces(playing())).toEqual(HOME_GIFT);
  });
  it("one keepsake per chapter, the pencil and the satchel with the filing", () => {
    let state = withMarks(playing(), ["volume-one:atoll", "volume-one:fondant"]);
    expect(keepsakesOf(state).map((item) => item.id)).toEqual(["keepsake-v1-sprinkle-jar"]);
    state = withMarks(state, ["volume-one:canton", "volume-one:dairy"]);
    expect(wearOf(state)).toEqual([]);
    state = withMarks(state, [VOLUME_ONE.filed]);
    expect(keepsakesOf(state).map((item) => item.id)).toEqual(V1);
    expect(wearOf(state)).toEqual(["satchel"]);
    expect(pencilOnSill(state)).toBe(true);
    expect(heldPieces(state)).toMatchObject({ sprinklejar: 1, sailscrap: 1, moonmilk: 1 });
  });
  it("two devices that both finish a chapter hold one keepsake", () => {
    const a = withMarks(playing(), ["volume-one:fondant", "volume-one:canton"]);
    const b = withMarks(playing(), ["volume-one:fondant"]);
    const both = { ...a, ledger: mergeLedgers(a.ledger, b.ledger) };
    expect(keepsakesOf(both).map((item) => item.id)).toEqual(["keepsake-v1-sprinkle-jar", "keepsake-v1-sail-scrap"]);
    expect(heldPieces(both).sprinklejar).toBe(1);
  });
  it("waits in the tray once earned", () => {
    const state = withMarks(playing(), ["volume-one:dairy"]);
    const row = trayOf([], heldPieces(state)).find((entry) => entry.piece === "moonmilk");
    expect(row).toMatchObject({ held: 1, spare: 1, tab: "garden" });
    expect(trayOf([], HOME_GIFT).some((entry) => entry.piece === "moonmilk")).toBe(false);
  });
});

describe("what the citizen wears", () => {
  it("draws only the names it knows", () => {
    expect(WEAR).toEqual(["satchel", "sash"]);
    const off = setCitizenWear("test", () => ["satchel", "jetpack"]);
    expect(citizenWear()).toEqual(["satchel"]);
    off();
    expect(citizenWear()).toEqual([]);
  });
  it("skips a source that throws, and with no layer wears nothing", () => {
    const off = setCitizenWear("broken", () => {
      throw new Error("no");
    });
    expect(citizenWear()).toEqual([]);
    off();
    refreshCitizenWear();
    expect(citizenWear()).toEqual([]);
  });
  it("hands back the same spec while nothing changes, and the spec itself with nothing to wear", () => {
    const spec = { id: "villager-40255c" };
    expect(withWear(spec, [])).toBe(spec);
    const worn = withWear(spec, ["satchel"]);
    expect(worn).toEqual({ id: "villager-40255c", wear: ["satchel"] });
    expect(withWear(spec, ["satchel"])).toBe(worn);
  });
  it("builds the satchel from primitives, and nothing for an unknown name", () => {
    // three.js comes from the CDN in the game, so a stand-in that records what is made.
    class Node {
      constructor() {
        this.children = [];
        this.position = { set() {} };
        this.rotation = { z: 0 };
        this.name = "";
      }
      add(...nodes) {
        this.children.push(...nodes);
      }
    }
    const THREE = { Group: Node, BoxGeometry: class {} };
    const kit = { standard: (color) => ({ color }), mesh: () => new Node() };
    const satchel = wearPiece(THREE, kit, "satchel", 1.72);
    expect(satchel.name).toBe("wear:satchel");
    expect(satchel.children.length).toBeGreaterThan(2);
    expect(wearPiece(THREE, kit, "jetpack", 1.72)).toBe(null);
  });
  it("wears Polyfork's satchel once it arrives, the primitives standing in until then", async () => {
    class Node {
      constructor() {
        this.children = [];
        this.position = { set: (...xyz) => (this.at = xyz) };
        this.rotation = { y: 0, z: 0 };
        this.scale = { multiplyScalar: (k) => (this.k = k) };
        this.name = "";
        this.visible = true;
        this.parent = null;
      }
      add(...nodes) {
        for (const node of nodes) node.parent = this;
        this.children.push(...nodes);
      }
      getObjectByName(name) {
        if (this.name === name) return this;
        for (const child of this.children) {
          const found = child.getObjectByName?.(name);
          if (found) return found;
        }
        return null;
      }
    }
    const THREE = { Group: Node, BoxGeometry: class {} };
    const kit = { standard: () => ({}), mesh: () => new Node() };
    const root = new Node();
    const satchel = wearPiece(THREE, kit, "satchel", 1.72);
    root.add(satchel);
    const asked = [];
    const ok = await upgradeWear(THREE, satchel, "satchel", 1.72, {
      load: (id) => (asked.push(id), { id }),
      spawn: (mod, params) => ({ mod, params }),
      fit: () => new Node(),
    });
    expect(ok).toBe(true);
    expect(asked).toEqual([WEAR_MODELS.satchel.asset]);
    expect(satchel.getObjectByName("wear:satchel:bag").visible).toBe(false);
    expect(satchel.children.length).toBeGreaterThan(3);
    // The CDN out of reach: the primitives stay.
    const other = wearPiece(THREE, kit, "satchel", 1.72);
    root.add(other);
    expect(await upgradeWear(THREE, other, "satchel", 1.72, { load: () => null, spawn: () => null, fit: () => new Node() })).toBe(false);
    expect(other.getObjectByName("wear:satchel:bag").visible).toBe(true);
  });
  it("the sail scrap, the moon-milk bottle and the pencil are Polyfork's models; the jar is our own", () => {
    expect(HOME_PIECES.sailscrap.asset).toBe("survey-flag-fa500f");
    expect(HOME_PIECES.moonmilk.asset).toBe("bottle-ca0f79");
    expect(HOME_PIECES.sprinklejar.asset).toBe("own-sweet-jar");
    expect(HOME.pencil.asset).toBe("graphite-pencil-041893");
  });
});

describe("milestone 5's keepsakes, held", () => {
  const base = () => accept(emptyState(), "2026-11-01");
  it("the strings' come with their mark; the board with a show judged, its rosettes newest first, six at most", async () => {
    const { boardRosettes } = await import("@/rpg/keepsakes");
    let state = base();
    expect(keepsakesOf(state).map((k) => k.id)).not.toContain("keepsake-m5-rosette-board");
    state = { ...state, ledger: markStory(state.ledger, "keepsake:chain:hammer") };
    expect(heldPieces(state).hammerpic).toBe(1);
    const show = {};
    ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].forEach((m, i) => (show[m] = { best: i % 4, at: `${m}-25` }));
    state = { ...state, show };
    expect(heldPieces(state).rosetteboard).toBe(1);
    const rows = boardRosettes(state);
    expect(rows.length).toBe(6);
    expect(rows[0]).toEqual({ month: "2026-10", place: "first" });
    expect(rows.map((r) => r.place)).toEqual(["first", "second", "commended", "best", "first", "second"]);
  });
});
