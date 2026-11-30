import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/game/district-layout";
import { favourOf, giversOn } from "@/rpg/pastimes/favours";

// Every favour is worked out again from its id (`day|person`), and a template's ask is drawn from lists that grow:
// the day's gnomes (castOn), the plants (PLANTS), a place's views (viewsIn), the fish. Adding to one of them can turn a
// note a player has already pinned into a different ask under the same id (the first M5 review's "Not covered"; the
// final review's sweep). This records, for each day from FROM, a fingerprint of every favour dealt in Puttington and
// every province, so a change that moves one fails here and names the days.
//
// If it fails: a pinned note can be old, so every recorded day matters. Grow a list so that days already dealt keep
// their asks (a date gate, as FISH_ASKS_FROM and SIDE_ASKS_FROM do), or, if the move is meant and the owner has
// agreed, write the record again with FAVOURS_WRITE=1 and say so in the commit.
const FIXTURE = "tests/fixtures/favour-asks.json";
const FROM = "2026-11-10";
const DAYS = 180;
const provinces = Object.keys(DISTRICTS).sort();

function dayAfter(day, n) {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + n);
  return at.toISOString().slice(0, 10);
}

// The record keeps, for each day, who was dealt a favour then and a fingerprint of their favours. The check works the
// same people's favours out again, so a change to who gives favours (a new walker) does not count as a move: only a
// change to what a note already dealt would say.
const said = (day, person) => {
  const favour = favourOf(day, person);
  return favour ? `${person} ${favour.note} ${favour.pay} ${JSON.stringify(favour.ask)}` : `${person} -`;
};
const fingerprint = (day, people) => createHash("sha256").update(people.map((person) => said(day, person)).join("\n")).digest("hex").slice(0, 16);

function record() {
  const out = {};
  for (let i = 0; i < DAYS; i++) {
    const day = dayAfter(FROM, i);
    const people = giversOn(day, { provinces }).map(({ person }) => person).sort();
    out[day] = { people, print: fingerprint(day, people) };
  }
  return out;
}

describe("favours stay put as lists grow", () => {
  it("every favour dealt on a recorded day has the same ask", () => {
    if (process.env.FAVOURS_WRITE) writeFileSync(FIXTURE, `${JSON.stringify(record())}\n`);
    const was = JSON.parse(readFileSync(FIXTURE, "utf8"));
    expect(Object.keys(was).length).toBe(DAYS);
    const moved = Object.keys(was).filter((day) => fingerprint(day, was[day].people) !== was[day].print);
    expect(moved, `favours changed on ${moved.length} recorded days`).toEqual([]);
  });
});
