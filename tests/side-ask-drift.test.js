import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/game/district-layout";
import { PUTTINGTON } from "@/lib/story-places";
import { favourOf, giversOn, SIDE_ASKS_FROM } from "@/rpg/pastimes/favours";

// Final review M5F-07: a choice favour (the `side` ask) is worked out again from its id, and which person asks it,
// about which feud, depends on the cast of the place and the feud web. A change to either can turn a note already
// pinned into a different favour under the same id. This records who asks what on each day from SIDE_ASKS_FROM, so
// a change that moves them fails here first.
//
// If it fails: a pinned note can be up to a week or so old, so days already past matter. Either keep the change from
// moving them (append people, do not reorder or remove), or, if the move is meant and the owner has agreed, write the
// record again with SIDE_ASKS_WRITE=1 and say so in the commit.
const FIXTURE = "tests/fixtures/side-asks.json";
const DAYS = 120;
const places = [PUTTINGTON, ...Object.keys(DISTRICTS).sort()];

function dayAfter(day, n) {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + n);
  return at.toISOString().slice(0, 10);
}

function sideAsks() {
  const out = {};
  for (let i = 0; i < DAYS; i++) {
    const day = dayAfter(SIDE_ASKS_FROM, i);
    const row = [];
    for (const { person, place } of giversOn(day, { provinces: places.slice(1) })) {
      const favour = favourOf(day, person);
      if (favour?.ask?.ask === "side") row.push(`${place} ${person} ${favour.ask.feud}`);
    }
    if (row.length) out[day] = row.sort();
  }
  return out;
}

describe("choice favours stay put (M5F-07)", () => {
  it("who asks which side favour on each day has not moved", () => {
    const now = sideAsks();
    if (process.env.SIDE_ASKS_WRITE) writeFileSync(FIXTURE, `${JSON.stringify(now, null, 1)}\n`);
    expect(now).toEqual(JSON.parse(readFileSync(FIXTURE, "utf8")));
  });
});
