import { existsSync, readFileSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KEEPSAKE_ITEMS } from "@/economy/ministry-items";
import { HOME_PIECES, pieceThumb } from "@/game/home-layout";
import { TRANSLATIONS } from "@/lib/strings";
import { VisaPage } from "@/rpg/ui/Moments";
import { summerFete } from "@/game/districts/summer-fete";
import { districtStops } from "@/game/district-walkers";
import { standingIn } from "@/game/district-layout";

// The owner's models that had no place yet, given one (owner, 2026-12-01): the sash on its stand in the garden, the ink
// pad on the visa page while a stamp lands, the old boot on the fishing card, and the fete kit's judging table at the
// car show. Their pictures come from `npm run model:pictures -- props`.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const small = (path) => {
  const file = new URL(`../${path}`, import.meta.url);
  expect(existsSync(file), path).toBe(true);
  expect(statSync(file).size, path).toBeLessThan(40 * 1024);
};

describe("the marshal's sash on its stand", () => {
  const row = KEEPSAKE_ITEMS.find((item) => item.id === "keepsake-v2-sash");
  it("is still worn, and is a garden piece as well", () => {
    expect(row).toMatchObject({ mark: "volume-two:raced", wear: "sash", piece: "sashstand" });
    expect(HOME_PIECES.sashstand).toMatchObject({ tab: "garden", kind: "keepsake", asset: "own-ministry-props", params: { kind: "sash" } });
  });
  it("has its own picture for the tray, a name and a line when looked at", () => {
    expect(pieceThumb("sashstand")).toBe("/keepsakes/sashstand.png");
    small("public/keepsakes/sashstand.png");
    for (const key of ["homePiece_sashstand", "homePieceMid_sashstand", "look_sashstand"]) expect(TRANSLATIONS.en[key], key).toBeTruthy();
  });
});

describe("the ink pad on the visa page", () => {
  const stamp = (id) => ({ id, words: "stampWords_appointed", colour: "#C2185B", shape: "round" });
  it("has its picture: a strip of its lid opening, eight frames, which the page steps through", async () => {
    small("public/ministry/ink-pad.png");
    const png = readFileSync(new URL("../public/ministry/ink-pad.png", import.meta.url));
    // A PNG's width and height, from its header.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([160 * 8, 140]);
    expect(read("src/rpg/ui/Moments.jsx")).toContain("steps(8,jump-none)");
  });
  it("sits on the page's last empty place while a stamp lands", () => {
    const html = renderToStaticMarkup(createElement(VisaPage, { stamps: [stamp("a"), stamp("b")], landing: stamp("c"), lang: "en" }));
    expect(html.match(/data-testid="visa-ink-pad"/g)).toHaveLength(1);
    expect(html).toContain('src="/ministry/ink-pad.png"');
  });
  it("is never on a stamp's place: with the page full, it is not there", () => {
    const eight = Array.from({ length: 8 }, (_, i) => stamp(`s${i}`));
    const html = renderToStaticMarkup(createElement(VisaPage, { stamps: eight, landing: stamp("last"), lang: "en" }));
    expect(html).not.toContain("visa-ink-pad");
  });
  it("is not on the passport's own page, where nothing is landing", () => {
    const html = renderToStaticMarkup(createElement(VisaPage, { stamps: [stamp("a")], lang: "en" }));
    expect(html).not.toContain("visa-ink-pad");
  });
});

describe("the old boot on the fishing card", () => {
  it("has its picture, which the card shows for the boot", () => {
    small("public/fishing/boot.png");
    expect(read("src/rpg/ui/Fishing.jsx")).toContain('boot: "/fishing/boot.png"');
  });
});

describe("the judging table at the car show", () => {
  it("is the fete kit's judging table, with no marquee", () => {
    const show = read("src/rpg/ui/Show.jsx");
    expect(show).toContain('model: { kind: "judging-table", colorway: "village" }');
    expect(show).not.toContain('kind: "marquee"');
  });
});

describe("the judging tables at the Produce Show", () => {
  it("are the fete kit's, fitted to the height the plates sit at", () => {
    const produce = read("src/rpg/ui/Produce.jsx");
    expect(produce).not.toContain("heavy-timber-picnic-table-1ac060");
    expect(produce).toMatch(/asset: "own-fete-kit",\s+height: TABLE_TOP,/);
    expect(produce).toContain('model: { kind: "judging-table", colorway: "village" }');
  });
});

describe("the marquee at the Summer Fete", () => {
  const fete = summerFete("summer-fair-2027");
  const marquee = fete.props.find((p) => p.asset === "own-fete-kit" && p.params?.kind === "marquee");
  it("stands on the Fete Lawn", () => {
    const lawn = fete.features.find((f) => f.id === "green");
    expect(marquee).toBeTruthy();
    expect(Math.hypot(marquee.x - lawn.x, marquee.z - lawn.z)).toBeLessThan(lawn.r);
  });
  it("leaves the lawn somewhere to gather: only its centre pole is solid", () => {
    expect(marquee.solid).toBeLessThanOrEqual(0.3);
    expect(districtStops(fete, standingIn(fete)).some((s) => s.id === "feature:green")).toBe(true);
  });
});

describe("the pictures' script", () => {
  it("makes each of them", () => {
    const script = read("scripts/model-pictures.mjs");
    for (const out of ["public/ministry/ink-pad.png", "public/fishing/boot.png", "public/keepsakes/sashstand.png"]) expect(script).toContain(`out: "${out}"`);
  });
});
