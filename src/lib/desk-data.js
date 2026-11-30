import { allDeskMarks, allGuestLetters, allProfiles, createDeskMark, deleteAcePhotos, deleteProfile, getProfile, readProfile, updateDeskMark } from "@/lib/player-data";
import { citizenById } from "@/game/citizens";
import { closureRequests, collectLetters, citizensFromCatalogue, findMark, playerRows, readMark } from "@/lib/desk";
import { holeReportFrom, listTerrainCandidates } from "@/lib/surveyor";
import { screenTerrain } from "@/lib/terrain-screen";
import { dayKey } from "@/lib/clock";
import { senders } from "@/lib/feedback";
import { guestLetters } from "@/lib/guest-letters";
import { companionsFromCatalogue, newCandidates } from "@/lib/desk-companions";
import { HOME_QUERIES, homeFromCatalogue, newHomeCandidates } from "@/lib/desk-home-garden";

// The owner's desk's reading and writing, run in the owner's own browser as the signed-in admin. The rules on the
// entities let nobody else through, so a non-admin who calls this simply gets nothing back.

const closureFacts = (row) => {
  const { save, world, balls } = readProfile(row);
  return { id: row.id, userId: row.created_by_id, email: row.created_by, save, world, balls };
};

// Everything the desk shows. `marksLive` is false until the DeskMark entity exists in Base44: the rest of the desk
// still opens, and whatever needs a mark says so.
export async function loadDesk() {
  const [terrain, profiles, marks, guestRows] = await Promise.all([
    listTerrainCandidates(),
    allProfiles(),
    allDeskMarks().then(
      (rows) => ({ live: true, rows: rows.map(readMark) }),
      () => ({ live: false, rows: [] })
    ),
    // Guests' letters from the beta (src/lib/guest-letters.js). The desk still opens if the table cannot be read.
    allGuestLetters().catch(() => []),
  ]);
  const players = playerRows(profiles);
  const report = holeReportFrom(players);
  const read = players.map((row) => ({ row, save: readProfile(row).save }));
  const closures = players.map(closureFacts);
  const saves = read.map(({ save }) => save);
  // `from`: who wrote each letter, as a row's position, so a theme counts a player once. Never shown or copied.
  // `ministry`: each save's days played and Ministry Permits' record only, for the ballot's tally and Pacing (milestone 6),
  // which give totals of five or more and never a row.
  const ministry = saves.map((save) => ({ days: save.days, ministry: save.ministry }));
  // A guest's letters count as one more writer each, after the signed-in players: by their browser's code, never shown.
  const guests = guestLetters(guestRows);
  const from = senders(saves);
  const guestIndex = new Map();
  for (const letter of guests) {
    if (!guestIndex.has(letter.sender)) guestIndex.set(letter.sender, saves.length + guestIndex.size);
    from.set(letter.id, guestIndex.get(letter.sender));
  }
  const letters = collectLetters([...saves, { letters: guests.map(({ sender, ...letter }) => letter) }]);
  return { ...terrain, report, letters, from, closures, marks: marks.rows, marksLive: marks.live, ministry };
}

// The owner has removed the sign-in: the last record of it goes too. Read again first, so a player who came back and
// played since the desk opened keeps everything.
export async function finishClosure(id) {
  const fresh = await getProfile(id);
  const [request] = closureRequests([closureFacts(fresh)]);
  if (!request || request.played) return false;
  // Any picture of an ace sent by a device that was still signed in when the request was filed goes with it.
  if (fresh?.created_by_id) await deleteAcePhotos(fresh.created_by_id);
  await deleteProfile(id);
  return true;
}

export const reloadMarks = async () => (await allDeskMarks()).map(readMark);

// One mark per kind and key: added, or the one there changed.
export async function setMark(marks, { kind, key, status = "done", data = {} }) {
  const fields = { status, data_json: JSON.stringify(data) };
  const had = findMark(marks, kind, key);
  if (had) await updateDeskMark(had.id, fields);
  else await createDeskMark({ kind, key, ...fields });
}

const CATALOGUE = (page) => `https://polyfork.dev/api/assets?class=character&per_page=100&page=${page}`;
const MAX_PAGES = 30;
// Polyfork lists far more characters than a sitting can look at, and each candidate is a row: the first check would
// otherwise file hundreds. The rest wait for the next check, which moves on past everyone already decided.
export const MAX_NEW_CITIZENS = 12;

// The periodic check (docs/npc-engine.md, decision 11): ask Polyfork for humanoids nobody has seen, and file each as a
// pending candidate with the automatic first look. Nothing joins the pool from here. A button, as the terrain scan is:
// the Free plan has no scheduled jobs.
export async function scanForCitizens(marks, now = new Date()) {
  const found = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(CATALOGUE(page), { headers: { Accept: "application/json" } });
      if (!res.ok) return { found: 0, added: 0, problem: `Polyfork answered ${res.status}` };
      const rows = citizensFromCatalogue(await res.json());
      found.push(...rows);
      if (!rows.length) break;
    }
  } catch (err) {
    return { found: 0, added: 0, problem: String(err?.message || err).slice(0, 200) };
  }
  let added = 0;
  for (const body of found) {
    if (citizenById(body.id) || findMark(marks, "citizen", body.id)) continue;
    if (added >= MAX_NEW_CITIZENS) break;
    const look = screenTerrain({ id: body.id, title: body.title, kit: body.kit });
    if (look.verdict === "likely_misfit") continue;
    await createDeskMark({ kind: "citizen", key: body.id, status: "pending", data_json: JSON.stringify({ title: body.title, kit: body.kit, height: body.height, rigged: body.rigged, verdict: look.verdict, reasons: look.reasons.join("; ") }) });
    added += 1;
  }
  await setMark(marks, { kind: "scan", key: "citizens", data: { on: dayKey(now.getTime()), found: found.length, added } });
  return { found: found.length, added };
}

// Companion candidates (milestone 6, step 6.12; docs/design/m6-companions-conversations-desk.md 4.5): ask Polyfork for
// animals nobody has seen, from its published catalogue facts only, and file each as a pending candidate. Nothing
// joins the pool from here. A button, as the citizens' check is.
const ANIMALS = (page) => `https://polyfork.dev/api/assets?class=animal&per_page=100&page=${page}`;

export async function scanForCompanions(marks, now = new Date()) {
  const found = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(ANIMALS(page), { headers: { Accept: "application/json" } });
      if (!res.ok) return { found: 0, added: 0, problem: `Polyfork answered ${res.status}` };
      const payload = await res.json();
      found.push(...companionsFromCatalogue(payload));
      const listed = Array.isArray(payload) ? payload : payload?.assets || [];
      if (!Array.isArray(listed) || !listed.length) break;
    }
  } catch (err) {
    return { found: 0, added: 0, problem: String(err?.message || err).slice(0, 200) };
  }
  const fresh = newCandidates(found, marks);
  for (const body of fresh) await createDeskMark({ kind: "companion", key: body.id, status: "pending", data_json: JSON.stringify({ title: body.title, height: body.height, size: body.size, rigged: body.rigged, cls: body.cls }) });
  await setMark(marks, { kind: "scan", key: "companions", data: { on: dayKey(now.getTime()), found: found.length, added: fresh.length } });
  return { found: found.length, added: fresh.length };
}

// The Home & Garden catalogue check (owner, 2026-11-23; src/lib/desk-home-garden.js): ask Polyfork for props a garden
// might hold, by the words they would carry, and file each one nobody has seen as a pending candidate. Nothing joins the
// counter from here. A button, as the other checks are.
const HOME_SEARCH = (q, page) => `https://polyfork.dev/api/assets?q=${encodeURIComponent(q)}&per_page=100&page=${page}`;
const HOME_PAGES = 2;

export async function scanForHomeGarden(marks, now = new Date()) {
  const found = [];
  try {
    for (const q of HOME_QUERIES) {
      for (let page = 1; page <= HOME_PAGES; page++) {
        const res = await fetch(HOME_SEARCH(q, page), { headers: { Accept: "application/json" } });
        if (!res.ok) return { found: 0, added: 0, problem: `Polyfork answered ${res.status}` };
        const payload = await res.json();
        found.push(...homeFromCatalogue(payload));
        const listed = Array.isArray(payload) ? payload : payload?.assets || [];
        if (!Array.isArray(listed) || listed.length < 100) break;
      }
    }
  } catch (err) {
    return { found: 0, added: 0, problem: String(err?.message || err).slice(0, 200) };
  }
  const fresh = newHomeCandidates(found, marks);
  for (const body of fresh) await createDeskMark({ kind: "homegarden", key: body.id, status: "pending", data_json: JSON.stringify({ title: body.title, kit: body.kit, size: body.size, role: body.role, season: body.season }) });
  await setMark(marks, { kind: "scan", key: "homegarden", data: { on: dayKey(now.getTime()), found: found.length, added: fresh.length } });
  return { found: found.length, added: fresh.length };
}
