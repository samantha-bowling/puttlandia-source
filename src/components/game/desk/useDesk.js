import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { monthLabel } from "@/components/game/desk/parts";
import { dayKey, daysBetween, monthKey } from "@/lib/clock";
import { closureRequests, deskChecklist, deskDecisions, findMark, outboxMessage, whatPlayersSay } from "@/lib/desk";
import { finishClosure, loadDesk, reloadMarks, scanForCitizens, setMark } from "@/lib/desk-data";
import { lookCounts, lookMark, lookPlaces, lookStates } from "@/lib/desk-looks";
import { t, tf } from "@/lib/i18n";
import { nextFreeMonth } from "@/lib/province-kit";
import { decideTerrainCandidate, scanForNewTerrain, takenMonths } from "@/lib/surveyor";
import { SHOP_OPENS } from "@/economy/config";
import { DEAL_THROUGH, freshDeal, monthsToDeal, reservedFor, shopDecisions, withNewSlots, withPartyBlocks, withPieceAgain } from "@/economy/desk-shop";
import { readDeskShop, writeDeskShop } from "@/lib/desk-shop-store";
import { deskReserved, deskSeasons, freshSeason, seasonDecisions, seasonKey, seasonsToDeal } from "@/lib/desk-home-seasons";
import { readDeskSeasons, writeDeskSeasons } from "@/lib/desk-seasons-store";
import { builderBrief, cleanCredits, creditsFor, digest, newTheme, nextOrderId, ordersFrom, themesFrom } from "@/lib/feedback";
import { copyText } from "./parts";
import { CARRY_ON, ballotBox, ballotDecisions, ballotFacts, ballotTally, cleanDraft, draftProblems } from "@/lib/desk-ballot";
import { companionDecisions, waitingCompanions } from "@/lib/desk-companions";
import { pacingReport } from "@/lib/desk-pacing";
import { storyFacts, volumeState, volumesReport, withVolumeChange } from "@/lib/desk-story";
import { scanForCompanions, scanForHomeGarden } from "@/lib/desk-data";
import { homeDecisions } from "@/lib/desk-home-garden";
import { voiceCounts, voiceMark, voiceRoster, voiceStates, voiceDecisions } from "@/lib/desk-voices";

// A new theme's key: "t-" and eight letters or digits, from the browser's random numbers.
const themeKey = () => `t-${[...crypto.getRandomValues(new Uint8Array(8))].map((n) => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("")}`;

// Everything the desk knows and can do, as one object (`desk`) handed to every area (./areas.jsx). Loading waits for
// `isAdmin`, but that is a courtesy: the data rules are what stop anyone else (base44/entities/).
export function useDesk({ isAdmin, lang }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [scanning, setScanning] = useState(null);
  const [scanNote, setScanNote] = useState(null);
  const [citizenNote, setCitizenNote] = useState(null);
  // Each waiting terrain's entry as the owner is choosing it: { name, kit, overrides, checked }.
  const [entryState, setEntryState] = useState({});
  const [picked, setPicked] = useState(null);
  // Each citizen candidate as the owner is working on it: { title, checks }, by its key.
  const [citizenDrafts, setCitizenDrafts] = useState({});
  const onCitizenDraft = (key, patch) => setCitizenDrafts((all) => ({ ...all, [key]: { ...all[key], ...patch } }));
  const [busy, setBusy] = useState(null);
  const [walking, setWalking] = useState(null);
  // The work order being written: { theme, cls, key, text, number, value, screen, change, gazette }. Kept here so it
  // survives moving between Players and the Outbox.
  const [orderDraft, setOrderDraft] = useState(null);
  const now = useMemo(() => new Date(), []);
  // The shop's deals waiting on this device (src/lib/desk-shop-store.js): each month dealt once, when first shown.
  const shopMonths = useMemo(() => monthsToDeal(dayKey(now.getTime()), { through: DEAL_THROUGH }), [now]);
  const [shopStore, setShopStore] = useState({});
  // The Home & Garden counter's seasons (phase 4, src/lib/desk-home-seasons.js): every season the Seasons card shows,
  // and those dealt and kept on this device, each dealt once, when first shown, with the months reserved and the months
  // dealt with them reserved, so no combination is dealt twice.
  const seasonRows = useMemo(() => deskSeasons(), []);
  const seasonsDue = useMemo(() => seasonsToDeal(seasonRows, dayKey(now.getTime())).map((row) => row.key), [seasonRows, now]);
  const [seasonStore, setSeasonStore] = useState({});
  useEffect(() => {
    if (!isAdmin) return;
    // Only the seasons being dealt for now: one the code holds, or whose turn has come, is done with.
    const keptSeasons = readDeskSeasons();
    let seasons = Object.fromEntries(Object.entries(keptSeasons).filter(([key]) => seasonsDue.includes(key)));
    // Only the months being dealt for now: one the code holds, or whose 1st has passed, is done with.
    const kept = readDeskShop();
    let store = Object.fromEntries(Object.entries(kept).filter(([month]) => shopMonths.includes(month)).map(([month, entry]) => [month, withPartyBlocks(entry)]));
    // A month kept from before its recipe grew (the Home & Garden slots, from 2027-02) gets its new slots dealt.
    for (const month of Object.keys(store)) store = { ...store, [month]: withNewSlots(store[month], deskReserved({ shop: store, seasons, except: month })) };
    for (const month of shopMonths) if (!store[month]) store = { ...store, [month]: freshDeal(month, { reserved: deskReserved({ shop: store, seasons, except: month }) }) };
    for (const row of seasonRows) {
      if (!seasonsDue.includes(row.key) || seasons[row.key]) continue;
      seasons = { ...seasons, [row.key]: freshSeason({ year: row.year, season: row.season, reserved: deskReserved({ shop: store, seasons, except: `season:${row.key}` }) }) };
    }
    setShopStore(writeDeskShop(store));
    setSeasonStore(writeDeskSeasons(seasons));
  }, [isAdmin, shopMonths, seasonRows, seasonsDue]);
  // what: "status" (value: waiting, approved or held), "theme" (value: a theme), "round" (the month again) or "piece"
  // (value: a slot). An approved month changes only by being taken back.
  const changeShop = (month, what, value) =>
    setShopStore((store) => {
      const entry = store[month];
      if (!entry || (entry.status === "approved" && what !== "status")) return store;
      const reserved = deskReserved({ shop: store, seasons: seasonStore, except: month });
      const next =
        what === "status"
          ? { ...entry, status: value }
          : what === "theme"
            ? { ...freshDeal(month, { theme: value, reserved }), status: entry.status }
            : what === "round"
              ? { ...freshDeal(month, { theme: entry.theme, round: entry.round + 1, reserved }), status: entry.status }
              : withPieceAgain(entry, value, reserved);
      return writeDeskShop({ ...store, [month]: next });
    });
  // A season: what is "status" (value: waiting, approved or held) or "round" (the season dealt again). An approved
  // season changes only by being taken back.
  const changeSeason = (key, what, value) =>
    setSeasonStore((store) => {
      const entry = store[key];
      if (!entry || (entry.status === "approved" && what !== "status")) return store;
      const next =
        what === "status"
          ? { ...entry, status: value }
          : { ...freshSeason({ year: entry.year, season: entry.season, round: entry.round + 1, reserved: deskReserved({ shop: shopStore, seasons: store, except: `season:${seasonKey(entry)}` }) }), status: entry.status };
      return writeDeskSeasons({ ...store, [key]: next });
    });
  // What else is taken for a month or a season on the desk, for its checks and its Outbox lines.
  const reservedOf = (except) => deskReserved({ shop: shopStore, seasons: seasonStore, except });

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setData(await loadDesk());
    } catch (err) {
      console.error("[puttlandia] Could not open the owner's desk", err);
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const refreshMarks = async () => {
    const marks = await reloadMarks();
    setData((was) => ({ ...was, marks }));
  };

  const fail = (err) => {
    console.error("[puttlandia] The desk could not save that", err);
    toast(t("surveyorError", lang));
  };

  const mark = async (payload) => {
    try {
      await setMark(data.marks, payload);
      await refreshMarks();
    } catch (err) {
      fail(err);
    }
  };

  const scanTerrain = async () => {
    setScanning("terrain");
    setScanNote(null);
    try {
      const res = await scanForNewTerrain();
      setScanNote(res.problem ? tf("surveyorScanFailed", lang, { problem: res.problem }) : tf("surveyorScanResult", lang, { found: res.found, added: res.added }));
      if (res.added) await load();
    } catch (err) {
      setScanNote(tf("surveyorScanFailed", lang, { problem: String(err?.message || err).slice(0, 120) }));
    } finally {
      setScanning(null);
    }
  };

  const scanCitizens = async () => {
    setScanning("citizens");
    setCitizenNote(null);
    try {
      const res = await scanForCitizens(data.marks, new Date());
      setCitizenNote(res.problem ? tf("surveyorScanFailed", lang, { problem: res.problem }) : tf("deskScanResult", lang, { found: res.found, added: res.added }));
      await refreshMarks();
    } catch (err) {
      setCitizenNote(tf("surveyorScanFailed", lang, { problem: String(err?.message || err).slice(0, 120) }));
    } finally {
      setScanning(null);
    }
  };

  // The whole entry, approved or not: the cast's overrides first, so a failed write cannot leave an approved province
  // without them.
  const decideEntry = async (candidate, decision, pinned = {}) => {
    setBusy(candidate.id);
    try {
      const state = entryState[candidate.id] || {};
      const kit = state.kit || { theme: candidate.theme, round: 0 };
      // An entry taken back and approved again must not keep its old overrides, so an existing mark is always rewritten.
      if (decision === "approved" && (Object.keys(pinned).length || findMark(data.marks, "cast", candidate.assetId))) await setMark(data.marks, { kind: "cast", key: candidate.assetId, data: { overrides: pinned } });
      await decideTerrainCandidate({ id: candidate.id, decision, name: (state.name || "").trim() || undefined, theme: kit.theme, round: kit.round, releases: nextFreeMonth(takenMonths(data.candidates), now) });
      setPicked(null);
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const decideCitizen = async (row, status, patch) => {
    setBusy(row.key);
    await mark({ kind: "citizen", key: row.key, status, data: { ...row.data, ...patch, decidedOn: dayKey(Date.now()) } });
    setBusy(null);
    // Approved, they leave the candidates for "Waiting to send" at the top: say where they went.
    if (status === "approved") toast(tf("deskCitizenApprovedToast", lang, { name: patch.title || row.data.title || row.key }));
  };

  const closeRecord = async (id) => {
    setBusy(id);
    try {
      const removed = await finishClosure(id);
      toast(t(removed ? "deskClosureGone" : "deskClosureChanged", lang));
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const month = monthKey(now);
  const citizens = data ? data.marks.filter((row) => row.kind === "citizen") : [];
  const scannedOn = data ? findMark(data.marks, "scan", "citizens")?.data.on || null : null;
  const looks = useMemo(() => (data ? lookStates(lookPlaces(now.getFullYear()), data.marks) : []), [data, now]);
  const said = data ? whatPlayersSay({ letters: data.letters, rows: data.report.rows, marks: data.marks }) : null;
  // Everyone with a voice, worked out once a sitting (the roster reads every district).
  const loaded = Boolean(data);
  const roster = useMemo(() => (loaded ? voiceRoster() : []), [loaded]);
  const rosterKeys = useMemo(() => new Set(roster.map((row) => row.key)), [roster]);
  const decisions = data ? [...deskDecisions({ candidates: data.candidates, marks: data.marks, now }), ...shopDecisions(shopStore, { today: dayKey(now.getTime()), reservedOf }), ...seasonDecisions(seasonStore, { today: dayKey(now.getTime()), reservedOf: (key) => reservedOf(`season:${key}`) }), ...ballotDecisions(data.marks), ...companionDecisions(data.marks), ...homeDecisions(data.marks), ...voiceDecisions(data.marks, undefined, rosterKeys)] : [];
  const sent = data ? Object.fromEntries(data.marks.filter((row) => row.kind === "sent").map((row) => [row.key, row.data])) : {};
  const checklist = data ? deskChecklist({ taken: takenMonths(data.candidates), citizens, scannedOn, unread: said.unread, freshHoles: said.freshHoles, looksWaiting: lookCounts(looks).waiting, decisions, sent, shop: [...shopMonths.map((month) => shopStore[month]?.status || "waiting"), ...seasonsDue.map((key) => seasonStore[key]?.status || "waiting")], ballot: ballotFacts(now, data.marks), story: storyFacts(data.marks, now), companions: waitingCompanions(data.marks).length }, now) : null;
  const message = outboxMessage(monthLabel(month), decisions);
  const closures = data ? closureRequests(data.closures, data.marks) : [];

  const decideLook = (row, status, note) => mark(lookMark(row, status, note, dayKey(Date.now())));

  // Voices (docs/owners-desk.md, section 10): each one's state from the marks.
  const voices = useMemo(() => (data ? voiceStates(roster, data.marks) : []), [roster, data]);
  const decideVoice = (row, status, { note, choice } = {}) => mark(voiceMark(row, status, { note, choice: choice === undefined ? row.choice : choice, day: dayKey(Date.now()) }));

  const copiedMessage = () => {
    if (data.marksLive) mark({ kind: "sent", key: month, data: { ids: decisions.filter((decision) => !decision.landed).map((decision) => decision.id), text: message, on: dayKey(Date.now()), at: Number(sent[month]?.at) || Date.now() } });
  };

  // The feedback loop (planning doc feedback-loop): themes, the month's credits, work orders.
  const today = dayKey(now.getTime());
  const feedback = data && said ? themesFrom({ letters: said.letters, from: data.from, marks: data.marks, today }) : null;
  const orders = data ? ordersFrom(data.marks) : [];
  const sentAt = Number(sent[month]?.at) || (sent[month]?.on ? Date.parse(`${sent[month].on}T00:00:00Z`) : 0);
  const credits = creditsFor({ entry: data ? findMark(data.marks, "credits", month)?.data : null, sentAt, copiedAt: orders.filter((order) => order.id.startsWith(`WO-${month}-`) && order.sentAt).map((order) => order.sentAt) });
  const themeData = (theme) => ({ title: theme.title, kind: theme.kind, weight: theme.weight, size: theme.size, why: theme.why, match: theme.match, letters: theme.letters, ...(theme.doneOn ? { doneOn: theme.doneOn } : {}) });
  const saveTheme = (theme, patch = {}) => {
    const next = { ...theme, ...patch };
    return mark({ kind: "theme", key: theme.key, status: patch.tray !== undefined ? patch.tray || "" : theme.proposed ? "" : theme.tray, data: themeData(next) });
  };
  const makeTheme = (letters, title) => mark({ kind: "theme", key: themeKey(), status: "", data: newTheme(letters, title) });
  const addToTheme = (theme, letters) => saveTheme(theme, { letters: [...new Set([...theme.letters, ...letters.map((letter) => letter.id)])] });
  const takeFromTheme = (theme, id) => saveTheme(theme, { letters: theme.letters.filter((letterId) => letterId !== id) });
  // The owner's "Mark done" (2026-11-16): folded away until someone writes about it again. And back onto the board.
  const markThemeDone = (theme) => saveTheme(theme, { doneOn: today });
  const reopenTheme = (theme) => saveTheme(theme, { doneOn: "" });

  // What Players shows (owner, 2026-11-16): the last 30 or 90 days, or everything (0), and whether letters that are
  // dealt with (fixed, noted, or in a done theme) are shown. Nothing is deleted; this is only the view.
  const [range, setRange] = useState(30);
  const [showDone, setShowDone] = useState(false);
  const inRange = (day) => !range || (typeof day === "string" && day.length === 10 && daysBetween(day, today) <= range);
  const doneLetters = new Set((feedback?.themes || []).filter((theme) => theme.tray === "done").flatMap((theme) => theme.own.map((letter) => letter.id)));
  const letterDone = (letter) => letter.mark === "fixed" || letter.mark === "noted" || doneLetters.has(letter.id);
  const setCredits = (value, plan) => {
    const left = cleanCredits(value, plan);
    if (left === null) return false;
    mark({ kind: "credits", key: month, data: { left, plan, at: Date.now(), on: dayKey(Date.now()) } });
    return true;
  };
  // The Builder month's brief: reconcile, then the trays' list, then the bug letters no theme holds yet.
  const copyBrief = async () => {
    const text = builderBrief({ feedback, orders, today, monthName: monthLabel(month) });
    toast(t((await copyText(text)) ? "feedbackBriefCopied" : "feedbackBriefNotCopied", lang));
  };
  const copyDigest = () => {
    copyText(digest(feedback, monthLabel(month)));
    toast(t("feedbackDigestCopied", lang));
  };
  // An order is kept first and copied after, in two presses. Kept: recorded from the table as it is now (another tab
  // may have used the number), so an order never reaches the agent without the desk knowing and a number is never
  // used twice. Copied: from the list, in the owner's own press, which Safari needs before it lets a page write the
  // clipboard. Copying counts as sending, as with the monthly message: the desk cannot see the paste.
  const keepOrder = async (order) => {
    if (busy) return toast(t("feedbackBusy", lang));
    setBusy("order");
    let kept = false;
    try {
      const fresh = await reloadMarks();
      const had = findMark(fresh, "order", order.id);
      if (had && had.data.text !== order.text) {
        setData((was) => ({ ...was, marks: fresh }));
        toast(t("feedbackOrderTaken", lang));
        return;
      }
      if (!had) await setMark(fresh, { kind: "order", key: order.id, status: "kept", data: { theme: order.theme, cls: order.cls, day: order.day, at: Date.now(), text: order.text } });
      kept = true;
      setOrderDraft(null);
      toast(t("feedbackOrderKept", lang));
    } catch (err) {
      fail(err);
    } finally {
      // Read the table again whatever happened: a failure here after the order was kept must not look like a failure
      // to keep it.
      try {
        await refreshMarks();
      } catch (err) {
        if (kept) console.error("[puttlandia] The desk kept the order but could not read the table again", err);
      }
      setBusy(null);
    }
  };
  // Copy an order already kept: the first time, or again. A copy marks it as sent, once, for the month's credits.
  const copyOrder = async (order) => {
    const copied = await copyText(order.text);
    toast(t(copied ? "feedbackOrderCopied" : "feedbackOrderNotCopied", lang));
    if (copied && !order.sentAt) {
      const row = findMark(data.marks, "order", order.id);
      if (row) await mark({ kind: "order", key: order.id, status: "copied", data: { ...row.data, sentAt: Date.now() } });
    }
  };
  const orderId = data ? nextOrderId(month, data.marks) : null;

  // Milestone 6 (step 6.12): the Ballot box, the volume, Pacing and companion candidates. Pacing is worked out only
  // when read: it reads every save, and gives totals of five or more.
  const ballot = useMemo(() => (data ? { box: ballotBox(now, data.marks), tally: ballotTally(data.ministry || [], monthKey(now)) } : null), [data, now]);
  const pacing = useMemo(() => (data ? pacingReport(data.ministry || [], dayKey(now.getTime())) : null), [data, now]);
  const volumes = data ? volumesReport(data.marks) : null;
  const companions = data ? data.marks.filter((row) => row.kind === "companion") : [];
  const companionScan = data ? findMark(data.marks, "scan", "companions")?.data.on || null : null;
  const [companionNote, setCompanionNote] = useState(null);
  const chooseBallot = (option) => {
    const split = option === CARRY_ON ? null : ballot?.tally.split;
    return mark({ kind: "ballot", key: ballot.box.month, status: "chosen", data: { option, split, on: dayKey(Date.now()) } });
  };
  const takeBackBallot = () => mark({ kind: "ballot", key: ballot.box.month, status: "", data: {} });
  // Next month's question, as typed: kept only when the voice rules pass.
  const draftBallot = (month, raw) => {
    const draft = cleanDraft(raw);
    if (draftProblems(draft).length) return false;
    mark({ kind: "ballot", key: month, status: "drafted", data: draft });
    return true;
  };
  const changeVolume = (volume, change) => mark({ kind: "story", key: `volume:${volume.id}`, status: "production", data: withVolumeChange(volumeState(volume, data.marks), change, new Date()) });
  const scanCompanions = async () => {
    setScanning("companions");
    setCompanionNote(null);
    try {
      const res = await scanForCompanions(data.marks, new Date());
      setCompanionNote(res.problem ? tf("surveyorScanFailed", lang, { problem: res.problem }) : tf("deskScanResult", lang, { found: res.found, added: res.added }));
      await refreshMarks();
    } catch (err) {
      setCompanionNote(tf("surveyorScanFailed", lang, { problem: String(err?.message || err).slice(0, 120) }));
    } finally {
      setScanning(null);
    }
  };
  const decideCompanion = async (row, status, patch) => {
    setBusy(row.key);
    await mark({ kind: "companion", key: row.key, status, data: { ...row.data, ...patch, decidedOn: dayKey(Date.now()) } });
    setBusy(null);
  };

  // The Home & Garden catalogue check (owner, 2026-11-23): the companions' check, for garden pieces, plants and Odd Seeds.
  const homeGarden = data ? data.marks.filter((row) => row.kind === "homegarden") : [];
  const homeScan = data ? findMark(data.marks, "scan", "homegarden")?.data.on || null : null;
  const [homeNote, setHomeNote] = useState(null);
  const scanHomeGarden = async () => {
    setScanning("homegarden");
    setHomeNote(null);
    try {
      const res = await scanForHomeGarden(data.marks, new Date());
      setHomeNote(res.problem ? tf("surveyorScanFailed", lang, { problem: res.problem }) : tf("deskHomeScanResult", lang, { found: res.found, added: res.added }));
      await refreshMarks();
    } catch (err) {
      setHomeNote(tf("surveyorScanFailed", lang, { problem: String(err?.message || err).slice(0, 120) }));
    } finally {
      setScanning(null);
    }
  };
  const decideHome = async (row, status, patch) => {
    setBusy(row.key);
    await mark({ kind: "homegarden", key: row.key, status, data: { ...row.data, ...patch, decidedOn: dayKey(Date.now()) } });
    setBusy(null);
  };

  return {
    data,
    loadError,
    now,
    month,
    lang,
    citizens,
    scannedOn,
    said,
    decisions,
    sent,
    checklist,
    message,
    closures,
    busy,
    scanning,
    scanNote,
    citizenNote,
    entryState,
    setEntryState,
    picked,
    setPicked,
    citizenDrafts,
    onCitizenDraft,
    walking,
    setWalking,
    looks,
    decideLook,
    voices,
    voicesWaiting: voiceCounts(voices).waiting,
    decideVoice,
    mark,
    scanTerrain,
    scanCitizens,
    decideEntry,
    decideCitizen,
    closeRecord,
    copiedMessage,
    shopMonths,
    shopStore,
    changeShop,
    shopOpens: SHOP_OPENS,
    seasonRows,
    seasonsDue,
    seasonStore,
    changeSeason,
    reservedOf,
    today,
    feedback,
    orders,
    credits,
    orderId,
    orderDraft,
    setOrderDraft,
    saveTheme,
    markThemeDone,
    reopenTheme,
    range,
    setRange,
    showDone,
    setShowDone,
    inRange,
    letterDone,
    makeTheme,
    addToTheme,
    takeFromTheme,
    setCredits,
    copyDigest,
    copyBrief,
    keepOrder,
    copyOrder,
    isAdmin,
    ballot,
    chooseBallot,
    takeBackBallot,
    draftBallot,
    pacing,
    volumes,
    changeVolume,
    companions,
    companionScan,
    companionNote,
    scanCompanions,
    decideCompanion,
    homeGarden,
    homeScan,
    homeNote,
    scanHomeGarden,
    decideHome,
  };
}
