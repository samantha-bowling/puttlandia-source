import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { FACT_KINDS } from "@/lib/facts";
import { markStory, remember, subjectsOf } from "@/lib/ledger";
import { everyone, personByKey } from "@/people/registry";
import { isClean, temperamentOf } from "@/people/temperament";
import { answer, openConversation, raiseTopic } from "@/dialogue/conversation";
import { handleFact } from "@/rpg/runtime";
import { trackOf } from "@/rpg/tracks";
import { lettersFor } from "@/rpg/letters";
import {
  ASK_AGAIN_DAYS,
  DECLINED,
  MAX_RIVALS,
  activeRivals,
  declineMark,
  challengeOf,
  duelCard,
  duelsFrom,
  mayAskBack,
  mayBeRival,
  playedToday,
  raceTime,
  racesFrom,
  resultOf,
  rivalOf,
  rivalPostcards,
  seeksOut,
} from "@/rpg/rivals";
import { rivalTopics } from "@/rpg/ui/Rivals";
import { TRANSLATIONS } from "@/lib/strings";
import { needleProblems } from "@/dialogue/voice";

// Milestone 6, step 6.8: rivals. Only a fact or two, no save field, no coins; nothing touches a hole.

const ANGLER = "walker:angler";
const GARAGE = "keeper:garage";
const PROSHOP = "keeper:proshop";
const needles = (key) => personByKey(key).needles;
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
const day = (n) => new Date(Date.parse("2026-12-01T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const at = (d, device = "a") => ({ device, now: Date.parse(`${d}T10:00:00Z`) });
const fact = (state, kind, data, d, device) => handleFact(state, { kind, data }, at(d, device));
const talked = (state, person, n) => fact(state, "town.talked", { person }, day(n));
const agree = (state, person, n = 0) => fact(state, "rival.agreed", { person }, day(n));
const play = (state, person, n, result = "lost", device = "a") => fact(state, "rival.played", { person, kind: "duel", result }, day(n), device);

describe("who may be a rival", () => {
  it("is only a prickly or mischief person with needles written, never anyone clean", () => {
    const rivals = everyone().filter((p) => mayBeRival(p.key, p.needles));
    expect(rivals.map((p) => p.key).sort()).toEqual([GARAGE, PROSHOP, "keeper:gazette", "walker:angler", "walker:magician", "walker:pirate-captain"].sort());
    for (const p of rivals) {
      expect(isClean(p.key), p.key).toBe(false);
      expect(["prickly", "mischief"]).toContain(temperamentOf(p.key));
    }
    // The student is prickly and clean: never, whatever needles were written.
    expect(mayBeRival("walker:student", ["rivalNeedleAngler1"])).toBe(false);
    expect(mayBeRival("keeper:records", ["rivalNeedleAngler1"])).toBe(false);
    expect(mayBeRival(ANGLER, [])).toBe(false);
  });

  it("files a rival's fact only for someone who may be one, and a match only with its kind and result", () => {
    let state = agree(playing(), "walker:student");
    expect(rivalOf(state.ledger, "walker:student")).toBe(null);
    state = agree(state, ANGLER);
    state = fact(state, "rival.played", { person: ANGLER, kind: "darts", result: "won" }, day(1));
    state = fact(state, "rival.played", { person: ANGLER, kind: "duel", result: "triumph" }, day(1));
    expect(rivalOf(state.ledger, ANGLER).played).toBe(0);
  });

  it("appends its two fact kinds at the end, after town.sided", () => {
    const ids = FACT_KINDS.map((k) => k.id);
    // Milestone 5's favour.done was appended after them.
    const sided = ids.indexOf("town.sided");
    expect(ids.slice(sided, sided + 3)).toEqual(["town.sided", "rival.agreed", "rival.played"]);
  });
});

describe("when they seek the player out", () => {
  const ready = (person = ANGLER) => talked(talked(playing(), person, 0), person, 1);

  it("after two days chatting, at Grade 4 or more", () => {
    expect(seeksOut(talked(playing(), ANGLER, 0).ledger, ANGLER, { needles: needles(ANGLER), grade: 4, day: day(2) })).toBe(false);
    expect(seeksOut(ready().ledger, ANGLER, { needles: needles(ANGLER), grade: 3, day: day(2) })).toBe(false);
    expect(seeksOut(ready().ledger, ANGLER, { needles: needles(ANGLER), grade: 4, day: day(2) })).toBe(true);
  });

  it("asks again a week after a no, never after two until the player asks about it", () => {
    let state = ready();
    state = { ...state, ledger: remember(state.ledger, ANGLER, { day: day(2), quest: DECLINED, choice: "no", at: 1 }) };
    const opts = (n) => ({ needles: needles(ANGLER), grade: 4, day: day(n) });
    expect(seeksOut(state.ledger, ANGLER, opts(3))).toBe(false);
    expect(seeksOut(state.ledger, ANGLER, opts(2 + ASK_AGAIN_DAYS))).toBe(true);
    state = { ...state, ledger: remember(state.ledger, ANGLER, { day: day(10), quest: DECLINED, choice: "no", at: 2 }) };
    expect(seeksOut(state.ledger, ANGLER, opts(40))).toBe(false);
    expect(mayAskBack(state.ledger, ANGLER, { needles: needles(ANGLER) })).toBe(true);
  });

  it("reads a no filed as a fact as the marks were read (2026-11-19)", () => {
    const opts = (n) => ({ needles: needles(ANGLER), grade: 4, day: day(n) });
    let state = fact(ready(), "rival.declined", { person: ANGLER }, day(2));
    expect(seeksOut(state.ledger, ANGLER, opts(3))).toBe(false);
    expect(seeksOut(state.ledger, ANGLER, opts(2 + ASK_AGAIN_DAYS))).toBe(true);
    state = fact(state, "rival.declined", { person: ANGLER }, day(10));
    for (let n = 0; n < 8; n++) state = { ...state, ledger: remember(state.ledger, ANGLER, { day: day(11 + n), quest: `conv:hello:${n}`, choice: "warm", at: 10 + n }) };
    expect(seeksOut(state.ledger, ANGLER, opts(400))).toBe(false);
    expect(mayAskBack(state.ledger, ANGLER, { needles: needles(ANGLER) })).toBe(true);
    // An older copy's mark and a fact on another day are two noes.
    const mixed = fact({ ...ready(), ledger: markStory(ready().ledger, declineMark(ANGLER, day(2))) }, "rival.declined", { person: ANGLER }, day(9));
    expect(mayAskBack(mixed.ledger, ANGLER, { needles: needles(ANGLER) })).toBe(true);
    // One day's no said on two devices is one no.
    const twice = fact(fact(ready(), "rival.declined", { person: ANGLER }, day(4), "a"), "rival.declined", { person: ANGLER }, day(4), "b");
    expect(mayAskBack(twice.ledger, ANGLER, { needles: needles(ANGLER) })).toBe(false);
    expect(seeksOut(twice.ledger, ANGLER, opts(4 + ASK_AGAIN_DAYS))).toBe(true);
    // Nobody who could never be a rival is filed.
    const clean = everyone().find((p) => isClean(p.key));
    if (clean) expect(subjectsOf(fact(ready(), "rival.declined", { person: clean.key }, day(2)).ledger, "rival.declined")).toEqual([]);
  });

  it("keeps two noes for good, however much the player chats with them after (review A2)", () => {
    let state = ready();
    const opts = (n) => ({ needles: needles(ANGLER), grade: 4, day: day(n) });
    state = { ...state, ledger: markStory(markStory(state.ledger, declineMark(ANGLER, day(2))), declineMark(ANGLER, day(10))) };
    // Eight ordinary chat replies fill the person's memories; the noes are not among them.
    for (let n = 0; n < 8; n++) state = { ...state, ledger: remember(state.ledger, ANGLER, { day: day(11 + n), quest: `conv:hello:${n}`, choice: "warm", at: 10 + n }) };
    expect(seeksOut(state.ledger, ANGLER, opts(40))).toBe(false);
    expect(mayAskBack(state.ledger, ANGLER, { needles: needles(ANGLER) })).toBe(true);
    // A no on another person's mark is not a no to this one.
    expect(seeksOut({ ...ready().ledger, story: [declineMark(GARAGE, day(2)), declineMark(GARAGE, day(9))] }, ANGLER, opts(40))).toBe(true);
  });

  it("is one or two at a time; a third waits until one reaches Grudging Respect", () => {
    let state = talked(talked(ready(), PROSHOP, 0), PROSHOP, 1);
    state = agree(agree(state, GARAGE), ANGLER);
    expect(activeRivals(state.ledger)).toHaveLength(MAX_RIVALS);
    expect(seeksOut(state.ledger, PROSHOP, { needles: needles(PROSHOP), grade: 9, day: day(3) })).toBe(false);
    for (let n = 1; n <= 7; n++) state = play(state, ANGLER, n);
    expect(rivalOf(state.ledger, ANGLER).step).toBe("respect");
    expect(seeksOut(state.ledger, PROSHOP, { needles: needles(PROSHOP), grade: 9, day: day(9) })).toBe(true);
  });

  it("raises no topic before Grade 4", () => {
    expect(rivalTopics(ready(), ANGLER, { day: day(2) })).toEqual([]);
  });
});

describe("matches", () => {
  it("count once a day per rival, and once on two devices", () => {
    let a = agree(playing(), ANGLER);
    a = play(play(a, ANGLER, 1), ANGLER, 1);
    let b = play(agree(playing(), ANGLER, 0), ANGLER, 1, "won", "b");
    expect(rivalOf(a.ledger, ANGLER).played).toBe(1);
    const joined = mergeMinistry(sanitizeMinistry(a), sanitizeMinistry(b));
    expect(rivalOf(joined.ledger, ANGLER).played).toBe(1);
    expect(playedToday(joined.ledger, ANGLER, day(1))).toBe(true);
    b = play(b, ANGLER, 2, "won", "b");
    expect(rivalOf(mergeMinistry(sanitizeMinistry(a), sanitizeMinistry(b)).ledger, ANGLER).played).toBe(2);
  });

  it("move the step by matches played, lost as well as won: Old Rival after 3, Grudging Respect after 7", () => {
    let state = agree(playing(), ANGLER);
    expect(rivalOf(state.ledger, ANGLER).step).toBe("rival");
    for (let n = 1; n <= 3; n++) state = play(state, ANGLER, n, "lost");
    expect(rivalOf(state.ledger, ANGLER).step).toBe("old");
    for (let n = 4; n <= 7; n++) state = play(state, ANGLER, n, "lost");
    expect(rivalOf(state.ledger, ANGLER).step).toBe("respect");
  });

  it("pay merit as a quest once a day per rival, and no coins", () => {
    const before = trackOf(agree(playing(), ANGLER).ledger, "grade", null).points;
    let state = play(play(agree(playing(), ANGLER), ANGLER, 1), ANGLER, 1);
    expect(trackOf(state.ledger, "grade", null).points - before).toBe(20);
    state = play(agree(state, GARAGE), GARAGE, 1);
    expect(trackOf(state.ledger, "grade", null).points - before).toBe(40);
    // Nothing of the rivals' touches the economy.
    for (const file of ["src/rpg/rivals.js", "src/rpg/ui/Rivals.jsx"]) expect(readFileSync(file, "utf8")).not.toMatch(/withDayClaim|updateSave|addCoins|payOwed/);
  });

  it("deal the rival's side from the person and the day, the same for everyone, never touching a hole", () => {
    for (let n = 0; n < 40; n++) {
      const card = duelCard(ANGLER, day(n), 3);
      expect(card).toBe(duelCard(ANGLER, day(n), 3));
      expect([2, 3, 4]).toContain(card);
      expect(challengeOf(ANGLER, day(n))).toBe(challengeOf(ANGLER, day(n)));
      const time = raceTime(ANGLER, day(n), 300);
      expect(time).toBeGreaterThanOrEqual(258);
      expect(time).toBeLessThanOrEqual(291);
    }
    const kinds = new Set(Array.from({ length: 60 }, (_, n) => challengeOf(ANGLER, day(n))));
    expect([...kinds].sort()).toEqual(["duel", "race"]);
    for (const file of ["src/rpg/rivals.js", "src/rpg/ui/Rivals.jsx"]) expect(readFileSync(file, "utf8")).not.toMatch(/@\/game\/(engine|physics|generator|hole)/);
  });

  it("settle a duel from today's daily round only, by the card, once a day", () => {
    const state = agree(playing(), ANGLER);
    const duelDay = Array.from({ length: 40 }, (_, n) => day(n)).find((d) => challengeOf(ANGLER, d) === "duel");
    expect(duelsFrom(state.ledger, { mode: "weekly", strokes: 2, par: 3 }, { day: duelDay })).toEqual([]);
    const [match] = duelsFrom(state.ledger, { mode: "daily", strokes: 2, par: 3 }, { day: duelDay });
    expect(match).toMatchObject({ person: ANGLER, kind: "duel", mine: 2, theirs: duelCard(ANGLER, duelDay, 3), ...resultOf(2, duelCard(ANGLER, duelDay, 3)) });
    const after = handleFact(state, { kind: "rival.played", data: { person: ANGLER, kind: "duel", result: match.result } }, { device: "a", now: Date.parse(`${duelDay}T10:00:00Z`) });
    expect(duelsFrom(after.ledger, { mode: "daily", strokes: 2, par: 3 }, { day: duelDay })).toEqual([]);
  });

  it("settle a race by seconds, and a round driven for the player never wins", () => {
    const state = agree(playing(), ANGLER);
    const raceDay = Array.from({ length: 60 }, (_, n) => day(n)).find((d) => challengeOf(ANGLER, d) === "race");
    expect(racesFrom(state.ledger, { secs: 10, target: 300, helped: false }, { day: raceDay })[0].result).toBe("won");
    expect(racesFrom(state.ledger, { secs: 10, target: 300, helped: true }, { day: raceDay })[0].result).toBe("lost");
    expect(resultOf(3, 3)).toEqual({ result: "halved", by: 0 });
  });
});

describe("Grudging Respect", () => {
  it("keep Grudging Respect after a month away, the matches folded into the Ledger's months (review A1)", () => {
    let state = agree(playing(), ANGLER);
    for (let n = 1; n <= 7; n++) state = play(state, ANGLER, n);
    // Fifty days later, a chat folds the old days away.
    state = talked(state, GARAGE, 60);
    expect(rivalOf(state.ledger, ANGLER)).toMatchObject({ played: 7, step: "respect" });
    expect(activeRivals(state.ledger).map((r) => r.person)).not.toContain(ANGLER);
    expect(rivalPostcards(state.ledger, day(60))).toEqual([]);
  });

  it("sends a grudging postcard a week after it is reached, worked out and never stored", () => {
    let state = agree(playing(), ANGLER);
    for (let n = 1; n <= 7; n++) state = play(state, ANGLER, n);
    expect(rivalPostcards(state.ledger, day(13))).toEqual([]);
    expect(rivalPostcards(state.ledger, day(14))).toEqual([{ id: `rival-postcard|${ANGLER}`, day: day(14), from: ANGLER }]);
    expect(rivalPostcards(state.ledger, day(14 + 14))).toEqual([]);
    const letters = lettersFor(state, { today: day(15) });
    expect(letters.some((l) => l.id === `rival-postcard|${ANGLER}` && l.text.length > 0)).toBe(true);
  });
});

describe("the words", () => {
  it("are needles that rib the play, never the player, from the six who may be rivals", () => {
    const en = TRANSLATIONS.en;
    const keys = everyone().flatMap((p) => p.needles || []);
    expect(keys).toHaveLength(18);
    for (const key of keys) expect(needleProblems(en[key]), key).toEqual([]);
  });

  it("answer the challenge through the conversation", () => {
    const topic = {
      id: `rival:${ANGLER}`,
      kind: "rival",
      ask: { key: "rivalAsk" },
      lines: [{ key: "rivalAskLine" }],
      replies: [
        { id: "yes", manner: "warm", line: { key: "rivalYes" }, rival: "yes" },
        { id: "no", manner: "wry", line: { key: "rivalNo" }, rival: "no" },
      ],
    };
    const conv = openConversation({ person: { key: ANGLER }, temperament: "prickly", day: day(1), topics: [topic], seed: "x" });
    const raised = raiseTopic(conv, topic.id);
    expect(answer(raised.conv, "yes").rival).toBe("yes");
    expect(answer(raised.conv, "no").rival).toBe("no");
    const forged = openConversation({ person: { key: ANGLER }, temperament: "prickly", day: day(1), topics: [{ ...topic, replies: topic.replies.map((r) => ({ ...r, rival: "maybe" })) }], seed: "x" });
    expect(answer(raiseTopic(forged, topic.id).conv, "yes").rival).toBeUndefined();
  });
});
