import { THEME_IDS, cleanMonth, dealKit, suggestTheme } from "@/lib/province-kit";
import {
  allProfiles,
  allTerrainCandidates,
  createTerrainCandidate,
  getTerrainCandidate,
  readProfile,
  updateTerrainCandidate,
} from "@/lib/player-data";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { telemetryRows } from "@/lib/save";
import { GENERATOR_VERSION } from "@/game/version";
import { BOSS_LAYOUT_IDS, LAYOUT_IDS } from "@/game/generator";
import { screenTerrain, terrainsFromCatalogue } from "@/lib/terrain-screen";
import { BUILT_IN_FRONTIER, builtInArrivals, knownTerrainIds } from "@/lib/world";

// The surveyor's office, run in the owner's own browser. Every call here is an ordinary entity read or
// write made as the signed-in owner; the rules on TerrainCandidate and PlayerProfile let only an admin
// through, so this file does not need to check, and a non-admin who calls it simply gets nothing back.

const POLYFORK_TERRAIN_URLS = ["https://polyfork.dev/api/assets?class=terrain&per_page=100", "https://polyfork.dev/api/assets?q=terrain&per_page=100"];

// Ask Polyfork what terrain it has, and file anything new as a pending candidate with the automatic first
// look attached. Nothing joins the world from here: the owner approves each one.
export async function scanForNewTerrain() {
  let found = [];
  let source = null;
  let problem = null;
  for (const url of POLYFORK_TERRAIN_URLS) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) {
        problem = `Polyfork answered ${res.status}`;
        continue;
      }
      found = terrainsFromCatalogue(await res.json());
      if (found.length) {
        source = url;
        break;
      }
      problem = "Polyfork's answer listed no terrain";
    } catch (err) {
      // Most often the browser refusing a cross-site request.
      problem = String(err?.message || err).slice(0, 200);
    }
  }
  if (!found.length) return { found: 0, added: 0, problem: problem || "No terrain found" };

  const known = new Set([...knownTerrainIds(), ...APPROVED_TERRAIN.map((entry) => entry.assetId)]);
  for (const row of await allTerrainCandidates()) known.add(row.asset_id);
  let added = 0;
  for (const terrain of found) {
    if (known.has(terrain.id)) continue;
    const look = screenTerrain(terrain);
    await createTerrainCandidate({
      asset_id: terrain.id,
      title: terrain.title,
      kit: terrain.kit,
      status: "pending",
      screen_verdict: look.verdict,
      screen_reasons: look.reasons.join("; "),
    });
    known.add(terrain.id);
    added += 1;
  }
  return { found: found.length, added, source };
}

export async function listTerrainCandidates() {
  const rows = await allTerrainCandidates();
  return {
    builtIn: BUILT_IN_FRONTIER,
    candidates: rows.map((row) => ({
      id: row.id,
      assetId: row.asset_id,
      title: row.title,
      kit: row.kit || "",
      status: row.status,
      verdict: row.screen_verdict || "",
      reasons: row.screen_reasons || "",
      name: row.province_name || "",
      // The kit chosen at approval (src/lib/province-kit.js): its theme and which deal, and the month it arrives.
      theme: THEME_IDS.includes(row.kit_theme) ? row.kit_theme : suggestTheme(row.title),
      round: Math.max(0, Math.floor(Number(row.kit_round) || 0)),
      releases: cleanMonth(row.releases) || "",
      inGame: inGame(row.asset_id),
    })),
  };
}

// Record the owner's decision on the worklist. Approving does not change the map by itself: the terrain joins
// the world once its line is in src/lib/approved-terrain.js (`terrainLine`).
export async function decideTerrainCandidate({ id, decision, name, theme, round, releases }) {
  const row = await getTerrainCandidate(id);
  if (row.status === "approved" && inGame(row.asset_id)) return { ok: false, reason: "already_in_the_game" };
  const patch = { status: decision, decided_at: new Date().toISOString() };
  const clean = String(name || "").trim().slice(0, 40);
  if (decision === "approved" && clean) patch.province_name = clean;
  if (decision === "approved") {
    patch.kit_theme = THEME_IDS.includes(theme) ? theme : suggestTheme(row.title);
    patch.kit_round = Math.max(0, Math.floor(Number(round) || 0));
    if (cleanMonth(releases)) patch.releases = cleanMonth(releases);
  }
  await updateTerrainCandidate(row.id, patch);
  return { ok: true };
}

export const inGame = (assetId) => APPROVED_TERRAIN.some((entry) => entry.assetId === assetId);

// The line to add to the end of APPROVED_TERRAIN for an approved candidate.
// It carries the kit dealt at approval, as positions in the kit's lists, so it is never dealt again, and the
// month the province arrives.
export function terrainLine(candidate) {
  const text = (value, max) => JSON.stringify(String(value || "").slice(0, max));
  const deal = dealKit(candidate.assetId, candidate.theme, candidate.round);
  const kit = `{ theme: ${text(deal.theme, 20)}, championship: [${deal.championship.join(", ")}], ball: [${deal.ball.join(", ")}] }`;
  const month = cleanMonth(candidate.releases);
  return `  { assetId: ${text(candidate.assetId, 80)}, kit: ${text(candidate.kit, 80)}, title: ${text(candidate.title, 60)}, name: ${text(candidate.name, 40)}, deal: ${kit}${month ? `, releases: ${text(month, 7)}` : ""} },`;
}

// The months already taken: the built-in provinces' (the province calendar), every approved line in the game, and
// every approval still waiting to be added.
export function takenMonths(candidates) {
  const months = [...builtInArrivals().map((entry) => entry.month), ...APPROVED_TERRAIN.map((entry) => cleanMonth(entry.releases)).filter(Boolean)];
  for (const candidate of candidates || []) if (candidate.status === "approved" && !candidate.inGame && candidate.releases) months.push(candidate.releases);
  return months;
}

// How the holes are playing, by layout: what the robot expected against what people did and said. Every
// signed-in player's save carries their rounds folded into one row per layout (src/lib/save.js,
// `recordPlay`); this adds them up across every profile.
export async function getHoleReport() {
  return holeReportFrom(await allProfiles());
}

// A player can write any key and any count into their own save. Only real layouts reach the report (and the text the
// owner copies from it), and a row no real player could have made is left out rather than left to skew the average.
// Shaped holes play as "route", and the tester pack names each kind of shaped round.
const REAL_LAYOUTS = new Set([...LAYOUT_IDS, ...BOSS_LAYOUT_IDS, "route", "route-steady", "route-testing", "route-feature"]);
const MAX_PLAYS_A_LAYOUT = 2000;
const isRealLayout = (layout) => REAL_LAYOUTS.has(layout.startsWith("TESTPACK-") ? layout.slice(9).replace(/-\d+$/, "") : layout);

export function holeReportFrom(profiles) {
  const rows = new Map();
  const rowFor = (layout) => {
    const key = layout || "unknown";
    if (!rows.has(key)) rows.set(key, { layout: key, plays: 0, finished: 0, overPar: 0, strokes: 0, robot: 0, robotCount: 0, seconds: 0, water: 0, resets: 0, tooEasy: 0, aboutRight: 0, tooHard: 0, replayYes: 0, replayNo: 0, by: new Set() });
    return rows.get(key);
  };
  let plays = 0;
  let feedback = 0;
  for (const [index, profile] of profiles.entries()) {
    const { plays: played, answers } = telemetryRows(readProfile(profile).save);
    for (const [key, play] of Object.entries(played)) {
      // Only rounds on this version's holes: older ones were played on different holes.
      const [layout, version] = key.split("@");
      if (parseInt(version, 10) !== GENERATOR_VERSION || !isRealLayout(layout) || play.plays > MAX_PLAYS_A_LAYOUT) continue;
      // Tester pack rows keep their mark of which holes they were played on (src/lib/holes.js, testPackKey).
      const row = rowFor(layout.startsWith("TESTPACK-") ? key : layout);
      plays += play.plays;
      row.by.add(index);
      row.plays += play.plays;
      row.finished += play.finished;
      row.strokes += play.strokes;
      row.overPar += play.over_par;
      row.seconds += play.seconds;
      row.water += play.water;
      row.resets += play.resets;
      row.robot += play.robot;
      row.robotCount += play.robot_n;
    }
    for (const [key, answer] of Object.entries(answers)) {
      // Answers are filed by layout and version too; older answers (no version) were about older holes.
      const [layout, version] = key.split("@");
      const given = answer.too_easy + answer.about_right + answer.too_hard + answer.replay_yes + answer.replay_no;
      if (parseInt(version, 10) !== GENERATOR_VERSION || !isRealLayout(layout) || given > MAX_PLAYS_A_LAYOUT) continue;
      const row = rowFor(layout);
      row.by.add(index);
      feedback += answer.too_easy + answer.about_right + answer.too_hard + answer.replay_yes + answer.replay_no;
      row.tooEasy += answer.too_easy;
      row.aboutRight += answer.about_right;
      row.tooHard += answer.too_hard;
      row.replayYes += answer.replay_yes;
      row.replayNo += answer.replay_no;
    }
  }
  const mean = (sum, n) => (n ? Number((sum / n).toFixed(2)) : null);
  return {
    plays,
    feedback,
    rows: [...rows.values()]
      .map((row) => ({
        layout: row.layout,
        plays: row.plays,
        finishRate: row.plays ? Math.round((row.finished / row.plays) * 100) : null,
        avgStrokes: mean(row.strokes, row.finished),
        avgOverPar: mean(row.overPar, row.finished),
        robotAverage: mean(row.robot, row.robotCount),
        avgSeconds: mean(row.seconds, row.finished),
        waterPerPlay: mean(row.water, row.finished),
        resetsPerPlay: mean(row.resets, row.finished),
        tooEasy: row.tooEasy,
        aboutRight: row.aboutRight,
        tooHard: row.tooHard,
        replayYes: row.replayYes,
        replayNo: row.replayNo,
        // How many players the row is from (milestone 6: a prompt pack gives a hole only from five or more).
        players: row.by.size,
      }))
      .sort((a, b) => b.plays - a.plays),
  };
}
