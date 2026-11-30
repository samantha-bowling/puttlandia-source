import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { KitDeal, ReleaseQueue } from "@/routes/surveyor";

describe("the surveyor's office", () => {
  it("shows a dealt kit and the month it arrives", () => {
    const html = renderToStaticMarkup(
      createElement(KitDeal, { candidate: { assetId: "picnic-meadow-terrain-1a2b3c", title: "Picnic Meadow terrain", theme: "garden" }, kit: { theme: "garden", round: 0 }, onChange: () => {}, arrives: "2027-02", index: 0, lang: "en" })
    );
    expect(html).toContain("Deal again");
    expect(html).toMatch(/The [A-Z][a-z]+( [A-Z][a-z]+)? [A-Z][a-z]+/);
    expect(html).toContain("1 February 2027");
  });

  it("lists the queue, newest first, and warns of an empty month", () => {
    const html = renderToStaticMarkup(
      createElement(ReleaseQueue, { candidates: [{ status: "approved", inGame: false, releases: "2099-01", name: "Brass Band Bay", title: "x" }], lang: "en" })
    );
    expect(html).toContain("Brass Band Bay");
    expect(html).toContain("Line to add");
    expect(html).toContain("has no province yet");
  });
});

describe("the Gazette's Border Crossing page", () => {
  it("prints an arrival and an admission in the Ministry's voice", async () => {
    const { default: GazetteBorder } = await import("@/components/game/GazetteBorder");
    const arrival = renderToStaticMarkup(createElement(GazetteBorder, { news: { kind: "arrival", name: "Lantern Quay", championship: "The High Tide Inquiry", settles: "2027-01" }, lang: "en" }));
    // The Welcome Gate: the first-session pass renamed the Border Crossing in players' words (2026-11-10).
    expect(arrival).toContain("Lantern Quay Arrives at the Welcome Gate");
    expect(arrival).toContain("The High Tide Inquiry");
    expect(arrival).toContain("1 January");
    const admitted = renderToStaticMarkup(createElement(GazetteBorder, { news: { kind: "admitted", name: "Lantern Quay", welcomed: true }, lang: "en" }));
    expect(admitted).toContain("Welcomed After Only Four Weeks of Bunting");
    expect(admitted).toContain("You welcomed it in person");
  });
});

describe("the trophy cabinet and the champion's front page", () => {
  it("shows a crown per championship won, empty places for open ones, and nothing of locked provinces", async () => {
    const { default: TrophyCabinet } = await import("@/components/game/TrophyCabinet");
    const provinces = [
      { id: "a", state: "open", shortName: "Fondant Hills", boss: { finish: "holo", state: "open", starsNeeded: 0 } },
      { id: "b", state: "open", shortName: "Lunar Dairy", boss: { finish: null, state: "open", starsNeeded: 0 } },
      { id: "c", state: "open", shortName: "Pink-Beak Atoll", boss: { finish: null, state: "locked", starsNeeded: 6 } },
      { id: "d", state: "locked", shortName: "Cinder Parish", boss: { finish: null, state: "locked", starsNeeded: 18 } },
    ];
    const html = renderToStaticMarkup(createElement(TrophyCabinet, { provinces, par: 5, lang: "en" }));
    expect(html).toContain("Holographic");
    expect(html).toContain("Open, par 5");
    expect(html).toContain("6 stars to go");
    expect(html).not.toContain("Cinder Parish");
    expect(html).toContain("trophy-cabinet-e963ac");
  });

  it("prints the champion, the ball and the next finish", async () => {
    const { default: GazetteChampion } = await import("@/components/game/GazetteChampion");
    const news = { poiId: "fondant-hills:boss", championship: "The Sugar Tax Audit", province: "Fondant Hills", finish: "silver", ball: "The Bonbon Laureate", strokes: 5, par: 5, at: 1 };
    const html = renderToStaticMarkup(createElement(GazetteChampion, { news, name: "Dappled Bandstand", lang: "en" }));
    expect(html).toContain("The Sugar Tax Audit");
    expect(html).toContain("Dappled Bandstand");
    expect(html).toContain("A silver finish, and The Bonbon Laureate goes home with the champion.");
    expect(html).toContain("gold remains available at 4");
  });
});
