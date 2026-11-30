import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The account mirror (src/lib/player-session.js and src/lib/player-data.js) against a stand-in for Base44:
// an in-memory database that applies the same ownership and visibility rules as base44/entities/*.jsonc.
// Each "device" is a fresh copy of the modules with its own localStorage, so devices share only the database.

const db = { tables: {}, next: 1, user: null };

function rows(name) {
  return db.tables[name] || (db.tables[name] = []);
}

function matches(row, query) {
  return Object.entries(query).every(([key, want]) => {
    const value = row[key];
    if (want && typeof want === "object" && "$in" in want) return want.$in.includes(value);
    return value === want;
  });
}

// What the rules let the current user read, per entity.
function canRead(name, row) {
  const me = db.user?.id;
  if (db.user?.role === "admin") return true;
  if (name === "PlayerProfile" || name === "AcePhoto") return row.created_by_id === me;
  return false;
}

function canWrite(name, row, op) {
  const me = db.user?.id;
  if (!me) return false;
  if (db.user.role === "admin") return true;
  return op === "create" ? name === "PlayerProfile" || name === "AcePhoto" : row.created_by_id === me;
}

const refuse = () => Object.assign(new Error("forbidden"), { status: 403 });

function entity(name) {
  const visible = () => rows(name).filter((row) => canRead(name, row));
  const sorted = (list, sort) => (sort === "-created_date" || sort === "-updated_date" ? [...list].reverse() : list);
  return {
    filter: async (query, sort, limit) => {
      db.filters = { ...db.filters, [name]: (db.filters?.[name] || 0) + 1 };
      if (db.failFilter?.[name]) throw db.failFilter[name];
      return sorted(visible().filter((row) => matches(row, query)), sort).slice(0, limit || 5000).map((row) => ({ ...row }));
    },
    list: async (sort, limit = 5000, skip = 0) => sorted(visible(), sort).slice(skip, skip + limit).map((row) => ({ ...row })),
    get: async (id) => {
      const row = visible().find((r) => r.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      return { ...row };
    },
    create: async (data) => {
      if (!db.user || !canWrite(name, {}, "create")) throw refuse();
      const row = { ...data, id: `r${db.next++}`, created_by_id: db.user.id, created_date: new Date().toISOString() };
      rows(name).push(row);
      return { ...row };
    },
    update: async (id, patch) => {
      const row = rows(name).find((r) => r.id === id);
      if (!row || !canWrite(name, row, "update")) throw refuse();
      Object.assign(row, patch);
      return { ...row };
    },
    delete: async (id) => {
      const list = rows(name);
      const at = list.findIndex((r) => r.id === id);
      if (at < 0 || !canWrite(name, list[at], "delete")) throw refuse();
      list.splice(at, 1);
      return { success: true };
    },
  };
}

// `auth.me` answers as the browser's visitor of the moment, as the entities do; a signed-out browser has no token.
vi.mock("@/api/base44Client", () => ({
  base44: {
    entities: new Proxy({}, { get: (_, name) => entity(name) }),
    auth: {
      hasToken: () => Boolean(db.user),
      me: async () => {
        db.asked = (db.asked || 0) + 1;
        if (!db.user) throw Object.assign(new Error("unauthorized"), { status: 401 });
        return { ...db.user };
      },
    },
  },
}));
vi.mock("@/lib/AuthContext", () => ({ useAuth: () => ({}) }));
// The browser's picture store (IndexedDB) for each device, in memory; the thumbnail is a fixed small JPEG.
vi.mock("@/lib/ace-photo", async () => {
  const actual = await vi.importActual("@/lib/ace-photo");
  // One store per device: each device has its own localStorage object, so that names the device.
  const stores = new WeakMap();
  const mine = () => {
    const ls = globalThis.window?.localStorage;
    if (!stores.has(ls)) stores.set(ls, { latest: null, listeners: new Set() });
    return stores.get(ls);
  };
  const row = (key) => {
    const { latest } = mine();
    return latest && latest.key === String(key) ? latest : null;
  };
  return {
    ...actual,
    onAcePhoto: (fn) => {
      const { listeners } = mine();
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // `globalThis.__aceStoreBroken`: a browser that cannot keep pictures (no IndexedDB), set by a test.
    keepAcePhoto: async (key, blob, at = Date.now()) => {
      if (globalThis.__aceStoreBroken) return null;
      const store = mine();
      store.latest = { key: String(key), blob, at };
      // `globalThis.__aceHoldNotice`: kept without telling anyone (as if the parade's picture landed after the last save).
      if (!globalThis.__aceHoldNotice) for (const fn of [...store.listeners]) fn(String(key));
      return store.latest;
    },
    acePhotoRow: async (key) => (row(key) ? { blob: row(key).blob, at: row(key).at } : null),
    acePhoto: async (key) => row(key)?.blob || null,
    forgetAcePhoto: async () => {
      mine().latest = null;
    },
    acePhotoThumb: async (blob) => (blob ? `data:image/jpeg;base64,${"B".repeat(200)}` : null),
  };
});

function storage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
    keys: () => [...map.keys()],
  };
}

// A device: its own browser storage and its own copy of the game's modules.
async function device() {
vi.resetModules();
const localStorage = storage();
const sessionStorage = storage();
const docListeners = {};
const winListeners = {};
globalThis.window = {
  localStorage,
  sessionStorage,
  addEventListener(type, fn) {
    (winListeners[type] || (winListeners[type] = [])).push(fn);
  },
  location: { origin: "https://puttlandia.test" },
};
globalThis.document = {
  addEventListener(type, fn) {
    (docListeners[type] || (docListeners[type] = [])).push(fn);
  },
  visibilityState: "visible",
  documentElement: { classList: { toggle() {} } },
};
const session = await import("@/lib/player-session");
const store = await import("@/lib/player-store");
const settings = await import("@/lib/settings");
const save = await import("@/lib/save");
const balls = await import("@/lib/lost-balls");
const world = await import("@/lib/world-store");
  const play = (n, start = Date.parse("2026-11-02T12:00:00Z")) => {
    for (let i = 0; i < n; i++) {
      store.updateSave((s) => save.recordRound(s, { mode: "daily", seed: `DAILY-${save.dayKey(start + i * 86400000)}`, strokes: 3, par: 3 }, start + i * 86400000).save);
    }
  };
  const holes = () => save.playerView(store.getSave()).holes_played;
  // Each device remembers its own globals; switch to them before acting on it.
  const use = () => {
    globalThis.window.localStorage = localStorage;
    globalThis.window.sessionStorage = sessionStorage;
  };
  const kept = () => [...localStorage.keys(), ...globalThis.window.sessionStorage.keys()].filter((key) => key.startsWith("puttlandia_"));
  const hidePage = () => {
    globalThis.document.visibilityState = "hidden";
    for (const fn of docListeners.visibilitychange || []) fn();
  };
  const showPage = () => {
    globalThis.document.visibilityState = "visible";
    for (const fn of docListeners.visibilitychange || []) fn();
  };
  const goOnline = () => {
    for (const fn of winListeners.online || []) fn();
  };
  const fire = (type, event) => {
    for (const fn of winListeners[type] || []) fn(event);
  };
  return { session, store, settings, save, balls, world, play, holes, use, kept, hidePage, showPage, goOnline, fire, localStorage };
}

const as = (id, role = "user") => {
  db.user = { id, role };
  return db.user;
};

// An account that already holds 4 holes, played on another device.
async function accountWithProgress(id) {
  const laptop = await device();
  laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
  await laptop.session.connectAccount(as(id));
}

beforeEach(() => {
  db.tables = {};
  db.next = 1;
  db.user = null;
});

// Every test's pages share one `window`, and a page left over from the test before can still have its save timer
// running: a moment later it writes its markers into the storage of whichever test is running by then. (Seen as one
// test failing now and then on a busy machine.) So no timer outlives the test that set it.
const realSetTimeout = globalThis.setTimeout;
const liveTimers = new Set();
globalThis.setTimeout = (...args) => {
  const id = realSetTimeout(...args);
  liveTimers.add(id);
  return id;
};
afterEach(() => {
  for (const id of liveTimers) clearTimeout(id);
  liveTimers.clear();
});

describe("the account mirror", () => {
  it("brings a guest's progress into their account the first time they sign in, once", async () => {
    const phone = await device();
    phone.play(3);
    expect(phone.holes()).toBe(3);

    await phone.session.connectAccount(as("sam"));
    expect(rows("PlayerProfile")).toHaveLength(1);
    expect(phone.session.getAccount().status).toBe("synced");
    expect(phone.store.getSave().owner).toBe("sam");

    // Signing in again on the same device adds nothing.
    await phone.session.saveToAccountNow();
    const stored = JSON.parse(rows("PlayerProfile")[0].save_json);
    expect(phone.save.playerView(phone.save.sanitizeSave(stored)).holes_played).toBe(3);
  });

  it("sends nothing to the account while a volume is forced open on a development server (m8 14b, 5)", async () => {
    const phone = await device();
    phone.play(2);
    await phone.session.connectAccount(as("sam"));
    const sent = () => phone.save.playerView(phone.save.sanitizeSave(JSON.parse(rows("PlayerProfile")[0].save_json))).holes_played;
    expect(sent()).toBe(2);
    const hold = await import("@/lib/account-hold");
    hold.holdAccountSync("dev-volume");
    phone.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await phone.session.saveToAccountNow();
    expect(phone.holes()).toBe(3);
    expect(sent()).toBe(2);
    // Signing in again while held reads the account but writes nothing to it.
    await phone.session.connectAccount(as("sam"));
    expect(sent()).toBe(2);
    expect(rows("PlayerProfile")).toHaveLength(1);
  });

  it("joins a second device's rounds to the first's, and neither is counted twice", async () => {
    const phone = await device();
    phone.play(2);
    await phone.session.connectAccount(as("sam"));

    const laptop = await device();
    laptop.play(4, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.connectAccount(as("sam"));
    expect(laptop.holes()).toBe(6);
    expect(rows("PlayerProfile")).toHaveLength(1);

    // The phone plays one more and sends it; the account then holds all seven.
    phone.use();
    phone.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await phone.session.saveToAccountNow();
    const stored = phone.save.sanitizeSave(JSON.parse(rows("PlayerProfile")[0].save_json));
    expect(phone.save.playerView(stored).holes_played).toBe(7);
  });

  it("never mixes one player's passport into another's account", async () => {
    const shared = await device();
    shared.play(5);
    await shared.session.connectAccount(as("sam"));
    // Someone else signs in on the same browser (without Sam signing out first).
    await shared.session.connectAccount(as("kev"));
    expect(shared.holes()).toBe(0);
    const kev = rows("PlayerProfile").find((row) => row.created_by_id === "kev");
    expect(shared.save.playerView(shared.save.sanitizeSave(JSON.parse(kev.save_json))).holes_played).toBe(0);

    // Even if the network is unreachable when a third player signs in on the same browser, the previous
    // account's progress is cleared immediately so they never see or play on it.
    shared.play(3);
    await shared.session. saveToAccountNow();
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "ownProfiles").mockRejectedValueOnce(new Error("offline"));
    await shared.session.connectAccount(as("lin"));
    spy.mockRestore();
    expect(shared.holes()).toBe(0);
    expect(shared.store.getSave().owner).toBe("lin");
  });

  it("schedules an account save when lost balls or world progress change", async () => {
    const phone = await device();
    await phone.session.connectAccount(as("sam"));
    phone.balls.collectBall("ball-1", true);
    phone.world.saveWorldProgress({ v: 1, pois: { "fondant-hills:0": { 1: { stars: 3, best: 2, aced: false, plays: 1 } } }, welcomed: [] });
    phone.hidePage();
    await new Promise((r) => setTimeout(r, 20));
    expect(rows("PlayerProfile")[0].balls).toBe(5);
    expect(JSON.parse(rows("PlayerProfile")[0].world_json).pois["fondant-hills:0"][1].stars).toBe(3);
  });

  it("never lets one player read another's passport", async () => {
    const sam = await device();
    sam.play(2);
    await sam.session.connectAccount(as("sam"));
    const data = await import("@/lib/player-data");
    as("kev");
    expect(await data.ownProfiles("sam")).toEqual([]);
    as("stranger");
    await expect(data.getProfile(rows("PlayerProfile")[0].id)).rejects.toThrow();
    as("owner", "admin");
    expect(await data.allProfiles()).toHaveLength(1);
  });

  it("deletes everything a player wrote, and leaves a fresh guest", async () => {
    const phone = await device();
    phone.play(2);
    await phone.session.connectAccount(as("sam"));
    // A change right before deleting must not fire later and recreate the deleted profile.
    phone.play(1, Date.parse("2026-11-10T12:00:00Z"));
    let loggedOut = false;
    await phone.session.deleteMyData(() => {
      loggedOut = true;
    });
    phone.hidePage();
    await new Promise((r) => setTimeout(r, 20));
    expect(rows("PlayerProfile")).toHaveLength(0);
    expect(phone.holes()).toBe(0);
    expect(loggedOut).toBe(true);
  });

  it("forgets the player's own things on sign-out, and keeps the device's", async () => {
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    const local = globalThis.window.localStorage;
    local.setItem("puttlandia_chatter_v1", JSON.stringify({ heard: { "walker:1": ["a"] } }));
    // The owner's decision (docs/player-data.md, section 13): the car, the built holes and the Gazette's read
    // marker go too, so a shared device's next player starts clean.
    for (const key of ["puttlandia_car_v1", "puttlandia_holes_v1", "puttlandia_gazette_read_v1"]) local.setItem(key, "1");
    local.setItem("puttlandia_settings_v1", JSON.stringify({ citizen: "villager-40255c" }));
    await phone.session.signOut(() => {});
    for (const key of ["puttlandia_chatter_v1", "puttlandia_car_v1", "puttlandia_holes_v1", "puttlandia_gazette_read_v1"]) expect(local.getItem(key), key).toBeNull();
    // Sign-out leaves the device's own things (docs/player-data.md lists them).
    expect(local.getItem("puttlandia_settings_v1")).not.toBeNull();
  });

  it("leaves nothing of the game on the device after delete, guest or signed in", async () => {
    for (const signedIn of [false, true]) {
      const phone = await device();
      phone.play(2);
      if (signedIn) await phone.session.connectAccount(as("sam"));
      const { localStorage: local, sessionStorage: session } = globalThis.window;
      for (const key of ["puttlandia_chatter_v1", "puttlandia_car_v1", "puttlandia_quick_v1", "puttlandia_holes_v1", "puttlandia_settings_v1", "puttlandia_gazette_read_v1", "puttlandia_hole:3.abc:DAILY"]) local.setItem(key, "1");
      for (const key of ["puttlandia_draft_hole_v1", "puttlandia_car_at_v2", "puttlandia_graphics_tier"]) session.setItem(key, "1");
      local.setItem("someone_else", "kept");
      expect(phone.kept().length).toBeGreaterThan(5);
      await phone.session.deleteMyData(() => {});
      expect(phone.kept()).toEqual([]);
      expect(local.getItem("someone_else")).toBe("kept");
      expect(phone.holes()).toBe(0);
    }
  });

  it("keeps playing when the account cannot be reached", async () => {
    const phone = await device();
    const data = await import("@/lib/player-data");
    phone.play(1);
    const spy = vi.spyOn(data, "ownProfiles").mockRejectedValue(new Error("offline"));
    await phone.session.connectAccount(as("sam"));
    spy.mockRestore();
    expect(phone.session.getAccount().status).toBe("offline");
    phone.play(1, Date.parse("2026-11-05T12:00:00Z"));
    expect(phone.holes()).toBe(2);
    // Recovering connectivity syncs the local rounds into the account.
    phone.goOnline();
    await new Promise((r) => setTimeout(r, 20));
    expect(phone.session.getAccount().status).toBe("synced");
    expect(rows("PlayerProfile")).toHaveLength(1);
    expect(phone.save.playerView(phone.save.sanitizeSave(JSON.parse(rows("PlayerProfile")[0].save_json))).holes_played).toBe(2);
  });

  it("lets a player choose whether to merge guest progress into a newly signed-in account or keep it separate", async () => {
    // Sam already has 4 holes on their account from another device.
    const laptop = await device();
    laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
    await laptop.session.connectAccount(as("sam"));

    // On a phone, a guest plays 2 holes and collects a golden ball before Sam signs in.
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    phone.balls.collectBall("guest-ball", true);
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });

    // Sam's account loads its 4 holes without silently absorbing the guest's 2 holes.
    expect(phone.holes()).toBe(4);
    expect(phone.balls.getLostBalls().total).toBe(0);
    expect(phone.session.getAccount().guestOffer).toMatchObject({ holes: 2, balls: 5 });

    // Sam declines the merge and plays 1 more hole on their account, then signs out.
    phone.session.dismissGuestProgress();
    expect(phone.session.getAccount().guestOffer).toBeNull();
    phone.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await phone.session.signOut(() => {});

    // Signing out leaves the preserved guest progress on the device and keeps Sam's 5 holes in the cloud.
    expect(phone.holes()).toBe(2);
    expect(phone.balls.getLostBalls().total).toBe(5);
    expect(phone.store.getSave().owner).toBe("");
    const samRow = rows("PlayerProfile").find((r) => r.created_by_id === "sam");
    expect(phone.save.playerView(phone.save.sanitizeSave(JSON.parse(samRow.save_json))).holes_played).toBe(5);

    // Now the guest signs into Kev's empty account: there is nothing to choose between, so it comes across (owner, 2026-11-09).
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(phone.session.getAccount().guestBrought).toBe(true);
    expect(phone.session.getAccount().guestOffer).toBeNull();
    expect(phone.holes()).toBe(2);
    expect(phone.balls.getLostBalls().total).toBe(5);
    const kevRow = rows("PlayerProfile").find((r) => r.created_by_id === "kev");
    expect(phone.save.playerView(phone.save.sanitizeSave(JSON.parse(kevRow.save_json))).holes_played).toBe(2);
    expect(kevRow.balls).toBe(5);
  });

  it("guards in-flight syncs so delayed writes never cross accounts or recreate a deleted profile", async () => {
    const phone = await device();
    phone.play(3);
    await phone.session.connectAccount(as("sam"));
    const data = await import("@/lib/player-data");

    // Start a slow push for Sam, then switch to Kev before Sam's read resolves.
    let releaseGet;
    const realGet = data.getProfile(rows("PlayerProfile")[0].id);
    const getSpy = vi.spyOn(data, "getProfile").mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseGet = () => resolve(realGet);
        })
    );
    phone.play(1, Date.parse("2026-11-15T12:00:00Z"));
    const inflightPush = phone.session.saveToAccountNow();

    await phone.session.connectAccount(as("kev"));
    expect(phone.store.getSave().owner).toBe("kev");
    expect(phone.holes()).toBe(0);

    releaseGet();
    await inflightPush;
    getSpy.mockRestore();

    // Kev's local and cloud saves remain untouched by Sam's delayed push.
    expect(phone.store.getSave().owner).toBe("kev");
    expect(phone.holes()).toBe(0);

    // Start another slow push for Kev, then delete Kev's data while it is in flight.
    const kevProfileId = rows("PlayerProfile").find((r) => r.created_by_id === "kev").id;
    const realKevGet = await data.getProfile(kevProfileId);
    let releaseKevGet = () => {};
    const kevSpy = vi.spyOn(data, "getProfile").mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseKevGet = () => resolve(realKevGet);
        })
    );
    phone.play(1, Date.parse("2026-11-18T12:00:00Z"));
    const kevPush = phone.session.saveToAccountNow();
    setTimeout(() => releaseKevGet(), 5);
    await phone.session.deleteMyData(() => {});
    await kevPush;
    kevSpy.mockRestore();

    expect(rows("PlayerProfile").filter((r) => r.created_by_id === "kev")).toHaveLength(0);
    expect(phone.holes()).toBe(0);
  });

  it("remembers each account's keep-separate choice independently when switching accounts", async () => {
    await accountWithProgress("sam");
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));

    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(phone.session.getAccount().guestOffer).toMatchObject({ holes: 2 });
    phone.session.dismissGuestProgress();
    expect(phone.session.getAccount().guestOffer).toBeNull();

    // Switch directly to Kev: Kev still sees the offer and also keeps it separate.
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(phone.session.getAccount().guestOffer).toMatchObject({ holes: 2 });
    phone.session.dismissGuestProgress();
    expect(phone.session.getAccount().guestOffer).toBeNull();

    // Switching back to Sam does not re-prompt Sam, and signing out restores the guest progress.
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(phone.session.getAccount().guestOffer).toBeNull();
    await phone.session.signOut(() => {});
    expect(phone.holes()).toBe(2);
  });

  it("keeps the parked guest copy when bringing it in cannot be saved, and lets the player try again", async () => {
    await accountWithProgress("sam");
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(phone.holes()).toBe(4);

    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "updateProfile").mockRejectedValueOnce(new Error("offline"));
    expect(await phone.session.importGuestProgress()).toBe(false);
    spy.mockRestore();
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).not.toBeNull();
    expect(phone.session.getAccount().guestOffer).toMatchObject({ holes: 2 });

    expect(await phone.session.importGuestProgress()).toBe(true);
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).toBeNull();
    expect(phone.session.getAccount().guestOffer).toBeNull();
    expect(phone.holes()).toBe(6);
  });

  it("keeps the parked guest copy when another account signs in while bringing it in", async () => {
    await accountWithProgress("sam");
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });

    const data = await import("@/lib/player-data");
    const realGet = data.getProfile(rows("PlayerProfile")[0].id);
    let release = () => {};
    const spy = vi.spyOn(data, "getProfile").mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve(realGet);
        })
    );
    const importing = phone.session.importGuestProgress();
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    release();
    expect(await importing).toBe(false);
    spy.mockRestore();

    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).not.toBeNull();
    expect(phone.holes()).toBe(0);
    await phone.session.signOut(() => {});
    expect(phone.holes()).toBe(2);
  });

  it("brings a guest into an empty account whole, once, with nothing to answer", async () => {
    const phone = await device();
    phone.use();
    phone.play(3, Date.parse("2026-11-10T12:00:00Z"));
    phone.balls.collectBall("guest-ball", true);
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });

    expect(phone.holes()).toBe(3);
    expect(phone.balls.getLostBalls().total).toBe(5);
    expect(phone.session.getAccount()).toMatchObject({ status: "synced", guestOffer: null, guestBrought: true });
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).toBeNull();
    const row = rows("PlayerProfile").find((r) => r.created_by_id === "kev");
    expect(phone.save.playerView(phone.save.sanitizeSave(JSON.parse(row.save_json))).holes_played).toBe(3);

    // A later visit does not bring anything again.
    phone.session.clearGuestBrought();
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(phone.holes()).toBe(3);
    expect(phone.session.getAccount().guestBrought).toBe(false);
  });

  it("leaves a guest playing their own passport when the account cannot be reached at sign-in", async () => {
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "ownProfiles").mockRejectedValue(new Error("offline"));
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    spy.mockRestore();
    expect(phone.session.getAccount().status).toBe("offline");
    expect(phone.holes()).toBe(2);
    phone.goOnline();
    await new Promise((r) => setTimeout(r, 20));
    expect(phone.session.getAccount()).toMatchObject({ status: "synced", guestBrought: true });
    expect(phone.holes()).toBe(2);
  });

  it("warns before signing out would lose rounds, and loses nothing if the player stays", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "getProfile").mockRejectedValue(new Error("offline"));
    let left = 0;
    expect(await phone.session.signOut(() => (left += 1))).toEqual({ unsaved: true });
    spy.mockRestore();
    expect(left).toBe(0);
    expect(phone.holes()).toBe(2);
    expect(phone.session.getAccount().userId).toBe("sam");

    expect(await phone.session.signOut(() => (left += 1), { force: true })).toEqual({ unsaved: false });
    expect(left).toBe(1);
    expect(phone.holes()).toBe(0);
  });

  it("closes a sign-in: the passport goes and one empty record carries the request", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await phone.session.saveToAccountNow();
    let left = 0;
    await phone.session.closeMySignIn(() => (left += 1));

    expect(left).toBe(1);
    expect(phone.holes()).toBe(0);
    const mine = rows("PlayerProfile").filter((r) => r.created_by_id === "sam");
    expect(mine).toHaveLength(1);
    const save = phone.save.sanitizeSave(JSON.parse(mine[0].save_json));
    expect(save.closing?.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(phone.save.hasProgress(save)).toBe(false);
  });

  it("will not let a device still signed in put a closed passport back", async () => {
    const laptop = await device();
    await laptop.session.connectAccount(as("sam"));
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.closeMySignIn(() => {});

    laptop.use();
    laptop.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    expect(laptop.session.getAccount().status).toBe("closed");
    const save = laptop.save.sanitizeSave(JSON.parse(rows("PlayerProfile").find((r) => r.created_by_id === "sam").save_json));
    expect(laptop.save.hasProgress(save)).toBe(false);
    expect(save.closing).toBeTruthy();
    expect(laptop.holes()).toBe(0);
  });

  it("will not hand a closing account to a guest who signs in to it, and leaves the guest's passport alone", async () => {
    const phone = await device();
    await phone.session.connectAccount(as("sam"));
    await phone.session.closeMySignIn(() => {});
    const other = await device();
    other.use();
    other.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await other.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(other.session.getAccount().status).toBe("closed");
    expect(other.holes()).toBe(2);
    expect(other.store.getSave().owner).toBe("");
  });

  it("keeps a player's unsent rounds when their session ends, and brings them back when they return", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.saveToAccountNow();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    expect(globalThis.window.localStorage.getItem("puttlandia_unsent_v1")).toBe("sam");

    await phone.session.connectAccount(null);
    expect(phone.holes()).toBe(0);
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(phone.holes()).toBe(2);
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).toBeNull();
    const row = rows("PlayerProfile").find((r) => r.created_by_id === "sam");
    expect(phone.save.playerView(phone.save.sanitizeSave(JSON.parse(row.save_json))).holes_played).toBe(2);
  });

  it("never shows one player's held rounds to another", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.saveToAccountNow();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(phone.holes()).toBe(0);
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).not.toBeNull();
  });

  it("cannot be asked to close a sign-in by a passport file or link", async () => {
    const phone = await device();
    const { buildPassport, readPassport } = await import("@/lib/passport-file");
    const file = buildPassport({ save: { ...phone.store.getSave(), closing: { day: "2026-11-09" } }, world: phone.world.getWorldProgress(), balls: 0 });
    expect(readPassport(file).save.closing).toBeUndefined();
  });

  it("forgets that rounds are waiting once a timed save has sent them", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.saveToAccountNow();
    vi.useFakeTimers();
    try {
      phone.play(1, Date.parse("2026-11-10T12:00:00Z"));
      expect(globalThis.window.localStorage.getItem("puttlandia_unsent_v1")).toBe("sam");
      await vi.advanceTimersByTimeAsync(2000);
    } finally {
      vi.useRealTimers();
    }
    expect(phone.session.getAccount().status).toBe("synced");
    expect(globalThis.window.localStorage.getItem("puttlandia_unsent_v1")).toBeNull();
    await phone.session.connectAccount(null);
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).toBeNull();
  });

  it("does not bring held rounds back into an account whose record has been deleted", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.saveToAccountNow();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await phone.session.connectAccount(null);
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).not.toBeNull();
    db.tables.PlayerProfile = [];
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(phone.holes()).toBe(0);
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).toBeNull();
  });

  it("keeps a closing request when Delete my data runs on another device", async () => {
    const laptop = await device();
    await laptop.session.connectAccount(as("sam"));
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.closeMySignIn(() => {});
    laptop.use();
    await laptop.session.deleteMyData(() => {});
    const save = laptop.save.sanitizeSave(JSON.parse(rows("PlayerProfile").find((r) => r.created_by_id === "sam").save_json));
    expect(save.closing).toBeTruthy();
  });

  it("marks a guest's passport as waiting until the account has taken it", async () => {
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "createProfile").mockRejectedValue(new Error("offline"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    spy.mockRestore();
    quiet.mockRestore();
    expect(globalThis.window.localStorage.getItem("puttlandia_unsent_v1")).toBe("kev");
    await phone.session.connectAccount(null);
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).not.toBeNull();
  });

  // Until the fifth review of the restore change, an empty list of records was taken for an empty account. It is also
  // what a signed-out browser, or another player's, is given. The server is asked who it is answering as.
  it("leaves a guest's passport the guest's own while the server does not say it is answering as this player", async () => {
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "answeringAs").mockRejectedValueOnce(new Error("offline"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(phone.session.getAccount().status).toBe("offline");
    expect(phone.store.getSave().owner).toBe("");
    expect(phone.holes()).toBe(2);
    expect(globalThis.window.localStorage.getItem("puttlandia_unsent_v1")).toBeNull();
    expect(rows("PlayerProfile")).toHaveLength(0);
    // The next try, with the server answering, takes it as before: one record, and no question asked twice.
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    quiet.mockRestore();
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
    expect(phone.session.getAccount().status).toBe("synced");
    expect(phone.session.getAccount().guestBrought).toBe(true);
    expect(phone.store.getSave().owner).toBe("kev");
    expect(rows("PlayerProfile")).toHaveLength(1);
  });

  it("takes nothing for an account that signs out while the server is being asked", async () => {
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "answeringAs").mockImplementationOnce(async () => {
      await phone.session.signOut(() => (db.user = null));
      return "kev";
    });
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    spy.mockRestore();
    expect(phone.session.getAccount().userId).toBe("");
    expect(phone.store.getSave().owner).toBe("");
    expect(phone.holes()).toBe(2);
    expect(rows("PlayerProfile")).toHaveLength(0);
  });

  // The same question protects a passport that is already an account's: an empty list used to mean "deleted on
  // another device" (the device is cleared) or "no record yet" (one is made, under whoever is answering).
  describe("an account's own passport, when its list of records comes back empty", () => {
    async function reloadedWithUnsent() {
      const first = await device();
      const storage = globalThis.window.localStorage;
      const pat = as("pat");
      await first.session.connectAccount(pat);
      first.play(2, Date.parse("2026-11-10T12:00:00Z"));
      await first.session.saveToAccountNow();
      const data = await import("@/lib/player-data");
      const offline = vi.spyOn(data, "updateProfile").mockRejectedValue(new Error("offline"));
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      first.play(3, Date.parse("2026-11-12T12:00:00Z"));
      await first.session.saveToAccountNow();
      offline.mockRestore();
      quiet.mockRestore();
      const page = await device();
      globalThis.window.localStorage = storage;
      return { page, storage, pat, record: rows("PlayerProfile").find((row) => row.created_by_id === "pat").save_json };
    }

    it("is not cleared as deleted when the server is answering as nobody", async () => {
      const { page, storage, pat, record } = await reloadedWithUnsent();
      db.user = null;
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      await page.session.connectAccount(pat, { guestPolicy: "ask" });
      quiet.mockRestore();
      expect(page.session.getAccount().status).toBe("offline");
      expect(page.holes()).toBe(5);
      expect(JSON.parse(storage.getItem(page.store.SAVE_KEY)).owner).toBe("pat");
      expect(rows("PlayerProfile").find((row) => row.created_by_id === "pat").save_json).toBe(record);
    });

    it("is not cleared, and stands down, when the server is answering as another player", async () => {
      const { page, storage, pat } = await reloadedWithUnsent();
      db.user = { id: "quinn", role: "user" };
      await page.session.connectAccount(pat, { guestPolicy: "ask" });
      expect(page.session.getAccount().status).toBe("elsewhere");
      expect(JSON.parse(storage.getItem(page.store.SAVE_KEY)).owner).toBe("pat");
      expect(page.save.playerView(page.save.sanitizeSave(JSON.parse(storage.getItem(page.store.SAVE_KEY)))).holes_played).toBe(5);
    });

    it("is cleared when the server is answering as this player and the record has gone", async () => {
      const { page, pat } = await reloadedWithUnsent();
      db.tables = {};
      await page.session.connectAccount(pat, { guestPolicy: "ask" });
      expect(page.session.getAccount().status).toBe("removed");
      expect(page.holes()).toBe(0);
    });

    it("is not written into another player's account when its first write failed and they have signed in since", async () => {
      const other = await device();
      await other.session.connectAccount(as("quinn"));
      other.play(6, Date.parse("2026-10-01T12:00:00Z"));
      await other.session.saveToAccountNow();
      const quinns = JSON.stringify(rows("PlayerProfile"));
      const phone = await device();
      const storage = globalThis.window.localStorage;
      phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
      const data = await import("@/lib/player-data");
      const fail = vi.spyOn(data, "createProfile").mockRejectedValueOnce(new Error("offline"));
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      const pat = as("pat");
      await phone.session.connectAccount(pat, { guestPolicy: "ask" });
      fail.mockRestore();
      quiet.mockRestore();
      expect(phone.session.getAccount().status).toBe("offline");
      expect(phone.store.getSave().owner).toBe("pat");
      db.user = { id: "quinn", role: "user" };
      await phone.session.connectAccount(pat, { guestPolicy: "ask" });
      expect(phone.session.getAccount().status).toBe("elsewhere");
      expect(JSON.stringify(rows("PlayerProfile"))).toBe(quinns);
      expect(JSON.parse(storage.getItem(phone.store.SAVE_KEY)).owner).toBe("pat");
    });
  });

  it("does not ask who is answering when the account has a record: the record is the answer", async () => {
    const laptop = await device();
    await laptop.session.connectAccount(as("kev"));
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    const phone = await device();
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "answeringAs");
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    expect(phone.holes()).toBe(2);
  });

  it("does not warn about signing out when nothing is waiting", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.saveToAccountNow();
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "getProfile").mockRejectedValue(new Error("offline"));
    await phone.session.saveToAccountNow();
    spy.mockRestore();
    expect(await phone.session.signOut(() => {})).toEqual({ unsaved: false });
  });

  it("sets a guest's car and built holes aside with them, and puts them back", async () => {
    await accountWithProgress("sam");
    const phone = await device();
    phone.use();
    const garage = await import("@/lib/garage");
    const drawer = await import("@/lib/hole-drawer");
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    garage.chooseCar("kei-van");
    const hole = { title: "My Hole", par: 3, themeId: "flamingo-lagoon", obstacles: [] };
    drawer.keepHole("abc123", hole, true);
    expect(drawer.getDrawer()).toHaveLength(1);

    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(drawer.getDrawer()).toHaveLength(0);
    expect(garage.getChosenCar()).not.toBe("kei-van");

    await phone.session.signOut(() => {});
    expect(drawer.getDrawer().map((row) => row.code)).toEqual(["abc123"]);
    expect(drawer.getDrawer()[0].mine).toBe(true);
    expect(garage.getChosenCar()).toBe("kei-van");
  });

  it("brings a guest's car and built holes into the account when asked", async () => {
    await accountWithProgress("sam");
    const phone = await device();
    phone.use();
    const garage = await import("@/lib/garage");
    const drawer = await import("@/lib/hole-drawer");
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    garage.chooseCar("kei-van");
    drawer.keepHole("abc123", { title: "My Hole", par: 3, themeId: "flamingo-lagoon", obstacles: [] }, true);
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(await phone.session.importGuestProgress()).toBe(true);
    expect(drawer.getDrawer().map((row) => row.code)).toEqual(["abc123"]);
    expect(garage.getChosenCar()).toBe("kei-van");
  });

  it("signs a device out, rather than writing back, when its passport was deleted elsewhere", async () => {
    const laptop = await device();
    laptop.use();
    await laptop.session.connectAccount(as("sam"));
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.deleteMyData(() => {});

    laptop.use();
    laptop.play(1, Date.parse("2026-11-12T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    expect(laptop.session.getAccount().status).toBe("removed");
    expect(laptop.holes()).toBe(0);
    expect(rows("PlayerProfile").filter((r) => r.created_by_id === "sam")).toHaveLength(0);
  });

  it("clears a passport opened after its record was deleted, but never a first save that has not landed", async () => {
    const laptop = await device();
    laptop.use();
    await laptop.session.connectAccount(as("sam"));
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    db.tables.PlayerProfile = [];
    // The game is opened again later: the same storage, a fresh page.
    vi.resetModules();
    const reopened = await import("@/lib/player-session");
    const store = await import("@/lib/player-store");
    const save = await import("@/lib/save");
    expect(save.playerView(store.getSave()).holes_played).toBe(2);
    await reopened.connectAccount(as("sam"));
    expect(reopened.getAccount().status).toBe("removed");
    expect(save.playerView(store.getSave()).holes_played).toBe(0);

    // A guest whose first save to an empty account failed is not mistaken for a deleted one.
    const phone = await device();
    phone.use();
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "createProfile").mockRejectedValueOnce(new Error("offline"));
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    spy.mockRestore();
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(phone.session.getAccount().status).toBe("synced");
    expect(phone.holes()).toBe(2);
  });

  it("keeps a guest whose first save failed, even on a device that once saved to that deleted account", async () => {
    const laptop = await device();
    laptop.use();
    await laptop.session.connectAccount(as("sam"));
    await laptop.session.saveToAccountNow();
    await laptop.session.signOut(() => {});
    db.tables.PlayerProfile = [];
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "createProfile").mockRejectedValueOnce(new Error("offline"));
    await laptop.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    spy.mockRestore();
    vi.resetModules();
    const reopened = await import("@/lib/player-session");
    const store = await import("@/lib/player-store");
    const save = await import("@/lib/save");
    await reopened.connectAccount(as("sam"), { guestPolicy: "ask" });
    expect(reopened.getAccount().status).toBe("synced");
    expect(save.playerView(store.getSave()).holes_played).toBe(2);
  });

  it("carries on in the surviving record when its own was folded away by another device", async () => {
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    await phone.session.saveToAccountNow();
    const mine = rows("PlayerProfile").find((r) => r.created_by_id === "sam");
    // Another device's older record now holds the account; this one's was folded into it.
    db.tables.PlayerProfile = [{ ...mine, id: "older", created_date: "2026-01-01T00:00:00.000Z" }];
    phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await phone.session.saveToAccountNow();
    await new Promise((r) => setTimeout(r, 1700));
    expect(phone.session.getAccount()).toMatchObject({ status: "synced", profileId: "older" });
    expect(phone.holes()).toBe(2);
    const row = rows("PlayerProfile")[0];
    expect(phone.save.playerView(phone.save.sanitizeSave(JSON.parse(row.save_json))).holes_played).toBe(2);
  });

  it("does not bring a deleted passport into a record started afresh after the delete", async () => {
    const laptop = await device();
    laptop.use();
    await laptop.session.connectAccount(as("sam"));
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    await new Promise((r) => setTimeout(r, 5));
    db.tables.PlayerProfile = [];
    const phone = await device();
    phone.use();
    await phone.session.connectAccount(as("sam"));
    phone.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await phone.session.saveToAccountNow();

    laptop.use();
    vi.resetModules();
    const reopened = await import("@/lib/player-session");
    const store = await import("@/lib/player-store");
    const save = await import("@/lib/save");
    await reopened.connectAccount(as("sam"));
    expect(save.playerView(store.getSave()).holes_played).toBe(1);
  });

  it("never clears a returning device because its clock disagrees with the server's", async () => {
    // The server's dates carry no zone, and this device's clock runs two days fast.
    const realCreate = Date.prototype.toISOString;
    vi.spyOn(Date.prototype, "toISOString").mockImplementation(function () {
      return realCreate.call(this).replace("Z", "");
    });
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 2 * 86400000 });
    try {
      const phone = await device();
      phone.use();
      await phone.session.connectAccount(as("sam"));
      phone.play(2, Date.parse("2026-11-10T12:00:00Z"));
      await phone.session.saveToAccountNow();
      vi.resetModules();
      const reopened = await import("@/lib/player-session");
      const store = await import("@/lib/player-store");
      const save = await import("@/lib/save");
      await reopened.connectAccount(as("sam"));
      expect(reopened.getAccount().status).toBe("synced");
      expect(save.playerView(store.getSave()).holes_played).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads a server time with no zone as UTC", async () => {
    const { serverTime } = await import("@/lib/player-session");
    expect(serverTime("2026-11-09T10:00:00")).toBe(Date.parse("2026-11-09T10:00:00Z"));
    expect(serverTime("2026-11-09T10:00:00.123+02:00")).toBe(Date.parse("2026-11-09T08:00:00.123Z"));
    expect(serverTime("")).toBeNaN();
  });

  it("does not treat an outage while asking who is signed in as being signed out", async () => {
    const phone = await device();
    expect(phone.session.authUnknown({ authError: { type: "unknown" } })).toBe(true);
    expect(phone.session.authUnknown({ authError: null })).toBe(false);
    expect(phone.session.authUnknown({ authError: { type: "user_not_registered" } })).toBe(false);
  });
});

// Two tabs on one device share its save and its block (docs/economy-build.md, phase 3 review).
// A hole pays in full once a day (docs/economy.md, decision 42). Signing out and in gives the device a new block, so
// the day's finished holes are read from every block the save holds: found by the review of the first build, where
// each sign-in paid the same hole in full again.
describe("a hole finished again the same day", () => {
  const T = Date.parse("2026-11-24T12:00:00Z");
  const finish = (d, now) => {
    let out;
    d.store.updateSave((s) => (out = d.save.recordRound(s, { mode: "daily", seed: "DAILY-2026-11-24", strokes: 1, par: 3, coinMultiplier: 1 }, now)).save);
    return out;
  };

  it("pays a token however many times the player signs out and in", async () => {
    const phone = await device();
    await phone.session.connectAccount(as("sam"));
    expect(finish(phone, T).repeat).toBe(false);
    expect(finish(phone, T + 1000).repeat).toBe(true);
    const firstDevice = phone.store.getSave().device;
    for (let cycle = 1; cycle <= 3; cycle++) {
      await phone.session.signOut(() => (db.user = null));
      await phone.session.connectAccount(null);
      await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
      const out = finish(phone, T + cycle * 60000);
      expect(out.repeat, `sign-in ${cycle}`).toBe(true);
      expect(out.coins, `sign-in ${cycle}`).toBe(5);
    }
    const save = phone.store.getSave();
    expect(save.device).not.toBe(firstDevice);
    expect(phone.save.playerView(save).coins).toBe(100 + 4 * 5);
  });

  it("is known on a second device once it has the account's copy, and pays in full again the next day", async () => {
    const phone = await device();
    await phone.session.connectAccount(as("sam"));
    finish(phone, T);
    await phone.session.saveToAccountNow();
    const laptop = await device();
    await laptop.session.connectAccount(as("sam"));
    expect(laptop.holes()).toBe(1);
    const out = finish(laptop, T + 5000);
    expect(out.repeat).toBe(true);
    expect(out.coins).toBe(5);
    expect(finish(laptop, T + 86400000).repeat).toBe(false);
  });
});

// A tab left open while another tab signs out, or in as someone else, still believes what it knew before. It must not
// act on that: found by the review of 2026-11-12 (planning doc engines-review-plan, section 9), where a waiting save from
// the old tab merged one player's account into another's passport, and a signed-out device got the account back.
describe("a tab left behind by another tab's sign-in or sign-out", () => {
  // A second tab on the first one's storage. `here` makes a tab the one acting; `hear` delivers the other's write.
  async function tabs(first) {
    first.use();
    const shared = globalThis.window.localStorage;
    const second = await device();
    const here = (tab) => {
      tab.use();
      globalThis.window.localStorage = shared;
    };
    const hear = (tab) => {
      here(tab);
      tab.fire("storage", { key: tab.store.SAVE_KEY, newValue: shared.getItem(tab.store.SAVE_KEY) });
    };
    here(second);
    const stored = () => first.save.sanitizeSave(JSON.parse(shared.getItem(first.store.SAVE_KEY)));
    const holesStored = () => first.save.playerView(stored()).holes_played;
    // One more tab on the same storage.
    const another = async () => {
      const tab = await device();
      here(tab);
      return tab;
    };
    return { second, here, hear, shared, stored, holesStored, another };
  }
  // Holds the answer to one of a tab's requests to the account until `release()`. Call it straight after the tab is
  // made: it reaches the copy of the game's modules that the newest tab has.
  async function inFlight(name) {
    const data = await import("@/lib/player-data");
    const real = data[name];
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    vi.spyOn(data, name).mockImplementationOnce(async (...args) => {
      const out = await real(...args);
      await gate;
      return out;
    });
    return release;
  }
  const keysOf = (storage) => storage.keys().filter((key) => key.startsWith("puttlandia_"));
  const rowOf = (id) => rows("PlayerProfile").find((row) => row.created_by_id === id);
  const holesIn = (tab, row) => tab.save.playerView(tab.save.sanitizeSave(JSON.parse(row.save_json))).holes_played;

  for (const heard of [false, true]) {
    it(`never merges its player's account into the next player's passport (${heard ? "having heard of the change" : "asleep through it"})`, async () => {
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(4);
      await pat.session.saveToAccountNow();
      const patSent = rowOf("pat").save_json;

      const { second: quinn, here, hear, stored, holesStored } = await tabs(pat);
      await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
      quinn.play(1, Date.parse("2026-11-20T12:00:00Z"));
      await quinn.session.saveToAccountNow();
      expect(stored().owner).toBe("quinn");
      expect(holesStored()).toBe(1);

      // The old tab still believes Pat is signed in, and Base44 still answers it as Pat.
      if (heard) hear(pat);
      here(pat);
      db.user = { id: "pat", role: "user" };
      await pat.session.saveToAccountNow();
      expect(stored().owner).toBe("quinn");
      expect(holesStored()).toBe(1);
      expect(rowOf("pat").save_json).toBe(patSent);
      expect(pat.session.getAccount().status).toBe("elsewhere");

      // It stays stood down: a round played there is kept in the stored passport and sent nowhere by this tab.
      pat.play(1, Date.parse("2026-11-21T12:00:00Z"));
      await pat.session.saveToAccountNow();
      pat.goOnline();
      pat.showPage();
      await pat.session.connectAccount(db.user, { guestPolicy: "ask" });
      expect(rowOf("pat").save_json).toBe(patSent);
      expect(stored().owner).toBe("quinn");
      expect(pat.session.getAccount().status).toBe("elsewhere");

      // Quinn's tab carries on, and Quinn's account holds Quinn's play and that one round: none of Pat's four.
      hear(quinn);
      here(quinn);
      db.user = { id: "quinn", role: "user" };
      quinn.play(1, Date.parse("2026-11-22T12:00:00Z"));
      await quinn.session.saveToAccountNow();
      expect(quinn.session.getAccount().status).toBe("synced");
      expect(holesIn(quinn, rowOf("quinn"))).toBe(3);
      expect(JSON.parse(rowOf("pat").save_json).owner).toBe("pat");
    });

    it(`never hands a signed-out device its account back (${heard ? "having heard of the change" : "asleep through it"})`, async () => {
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(3);
      await pat.session.saveToAccountNow();
      const patSent = rowOf("pat").save_json;

      const { second: other, here, hear, stored, holesStored } = await tabs(pat);
      await other.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      await other.session.signOut(() => (db.user = null));
      expect(stored().owner).toBe("");
      expect(holesStored()).toBe(0);

      if (heard) hear(pat);
      here(pat);
      db.user = { id: "pat", role: "user" };
      pat.play(1, Date.parse("2026-11-20T12:00:00Z"));
      await pat.session.saveToAccountNow();
      // The device is still a guest's, with the one round played since and nothing of the account.
      expect(stored().owner).toBe("");
      expect(holesStored()).toBe(1);
      expect(rowOf("pat").save_json).toBe(patSent);
      expect(pat.session.getAccount().status).toBe("elsewhere");
    });
  }

  it("does not start the sign-in again from a page that was offline when the device changed hands", async () => {
    const pat = await device();
    await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    pat.play(2);
    await pat.session.saveToAccountNow();
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "getProfile").mockRejectedValue(new Error("offline"));
    pat.play(1, Date.parse("2026-11-10T12:00:00Z"));
    await pat.session.saveToAccountNow();
    expect(pat.session.getAccount().status).toBe("offline");
    spy.mockRestore();
    const patSent = rowOf("pat").save_json;

    const { second: quinn, here, stored, holesStored } = await tabs(pat);
    await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
    quinn.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await quinn.session.saveToAccountNow();

    here(pat);
    db.user = { id: "pat", role: "user" };
    pat.goOnline();
    await pat.session.saveToAccountNow();
    await pat.session.connectAccount(db.user, { guestPolicy: "ask" });
    expect(stored().owner).toBe("quinn");
    expect(holesStored()).toBe(1);
    expect(rowOf("pat").save_json).toBe(patSent);
    expect(pat.session.getAccount().status).toBe("elsewhere");
  });

  for (const heard of [false, true]) {
    it(`does not clear a passport another tab signed in to, from a tab that still thinks nobody is signed in (${heard ? "having heard of the change" : "asleep through it"})`, async () => {
      const guest = await device();
      guest.play(2);
      await guest.session.connectAccount(null);
      const { second: quinn, here, hear, stored, holesStored } = await tabs(guest);
      await quinn.session.connectAccount(as("quinn"));
      expect(stored().owner).toBe("quinn");
      expect(holesStored()).toBe(2);

      // Every screen of the old tab says "nobody is signed in" as it opens.
      if (heard) hear(guest);
      here(guest);
      await guest.session.connectAccount(null);
      await guest.session.connectAccount(null);
      expect(stored().owner).toBe("quinn");
      expect(holesStored()).toBe(2);
      expect(guest.session.getAccount().status).toBe("elsewhere");
    });
  }

  it("does not bring set-aside guest progress into a passport that is no longer its player's", async () => {
    await accountWithProgress("pat");
    const pat = await device();
    pat.play(2, Date.parse("2026-11-12T12:00:00Z"));
    await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    expect(pat.session.getAccount().guestOffer).toBeTruthy();

    const { second: quinn, here, stored, holesStored } = await tabs(pat);
    await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
    const before = holesStored();
    here(pat);
    db.user = { id: "pat", role: "user" };
    const brought = await pat.session.importGuestProgress();
    expect(stored().owner).toBe("quinn");
    expect(holesStored()).toBe(before);
    expect(brought).toBe(false);
    expect(pat.session.getAccount().status).toBe("elsewhere");
  });

  it("stands down the moment it hears of the change, or comes back into view, before anything is played there", async () => {
    for (const how of ["hears", "wakes"]) {
      db.tables = {};
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(2);
      await pat.session.saveToAccountNow();
      const { second: other, here, hear } = await tabs(pat);
      await other.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      await other.session.signOut(() => (db.user = null));
      here(pat);
      expect(pat.session.getAccount().status, how).toBe("synced");
      if (how === "hears") hear(pat);
      else pat.showPage();
      expect(pat.session.getAccount().status, how).toBe("elsewhere");
    }
  });

  // The device changes hands while a request to the account is in flight: each of these is one `await` in
  // src/lib/player-session.js with a check after it.
  for (const [change, request] of [["signs out", "ownProfiles"], ["signs in as someone else", "ownProfiles"], ["signs in as someone else", "updateProfile"]]) {
    it(`stops a sign-in whose ${request === "ownProfiles" ? "reading of the account" : "write to the account"} finishes after another tab ${change}`, async () => {
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(3);
      await pat.session.saveToAccountNow();
      const patSent = rowOf("pat").save_json;
      // A second page of Pat's loads and starts reading the account, slowly.
      const { second: late, here, shared, stored, holesStored, another } = await tabs(pat);
      const release = await inFlight(request);
      const connecting = late.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      await new Promise((resolve) => setTimeout(resolve, 5));

      if (change === "signs out") {
        here(pat);
        await pat.session.signOut(() => (db.user = null));
      } else {
        const quinn = await another();
        await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
        quinn.play(2, Date.parse("2026-11-20T12:00:00Z"));
        await quinn.session.saveToAccountNow();
      }
      const before = shared.getItem(pat.store.SAVE_KEY);
      const markers = [shared.getItem("puttlandia_unsent_v1"), shared.getItem("puttlandia_synced_v1"), shared.getItem("puttlandia_held_v1")];

      here(late);
      db.user = { id: "pat", role: "user" };
      release();
      await connecting;
      expect(shared.getItem(pat.store.SAVE_KEY)).toBe(before);
      expect(stored().owner).toBe(change === "signs out" ? "" : "quinn");
      expect(holesStored()).toBe(change === "signs out" ? 0 : 2);
      expect([shared.getItem("puttlandia_unsent_v1"), shared.getItem("puttlandia_synced_v1"), shared.getItem("puttlandia_held_v1")]).toEqual(markers);
      expect(rowOf("pat").save_json).toBe(patSent);
      expect(late.session.getAccount().status).toBe("elsewhere");
    });
  }

  for (const moment of ["getProfile", "updateProfile"]) {
    it(`stops a save whose ${moment === "getProfile" ? "reading of the account" : "write to the account"} finishes after another tab signed in as someone else`, async () => {
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(3);
      await pat.session.saveToAccountNow();
      const release = await inFlight(moment);
      pat.play(1, Date.parse("2026-11-15T12:00:00Z"));
      const saving = pat.session.saveToAccountNow();
      await Promise.resolve();

      const { second: quinn, here, shared, stored, holesStored } = await tabs(pat);
      await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
      quinn.play(2, Date.parse("2026-11-20T12:00:00Z"));
      const before = shared.getItem(pat.store.SAVE_KEY);
      const markers = [shared.getItem("puttlandia_unsent_v1"), shared.getItem("puttlandia_synced_v1")];
      expect(markers[0]).toBe("quinn");

      here(pat);
      db.user = { id: "pat", role: "user" };
      release();
      await saving;
      // Quinn's passport is as it was, Quinn's unsent rounds are still marked unsent, and nothing of Pat's joined it.
      expect(shared.getItem(pat.store.SAVE_KEY)).toBe(before);
      expect(stored().owner).toBe("quinn");
      expect(holesStored()).toBe(2);
      expect([shared.getItem("puttlandia_unsent_v1"), shared.getItem("puttlandia_synced_v1")]).toEqual(markers);
      expect(JSON.parse(rowOf("pat").save_json).owner).toBe("pat");
      expect(pat.session.getAccount().status).toBe("elsewhere");
    });
  }

  for (const playedOn of [false, true]) {
    it(`stops a first sign-in that never reached the account, from a page still a guest's when someone else signed in${playedOn ? " (having played on, so the page holds the new passport)" : ""}`, async () => {
      const pat = await device();
      pat.play(2);
      const data = await import("@/lib/player-data");
      const spy = vi.spyOn(data, "ownProfiles").mockRejectedValue(new Error("offline"));
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      expect(pat.session.getAccount().status).toBe("offline");
      spy.mockRestore();

      const { second: quinn, here, shared, stored } = await tabs(pat);
      await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
      quinn.play(1, Date.parse("2026-11-20T12:00:00Z"));
      await quinn.session.saveToAccountNow();

      here(pat);
      db.user = { id: "pat", role: "user" };
      // A round there goes into the stored passport (Quinn's now), and the page then holds that passport in memory:
      // a sign-in started from it must not take it for a passport to clear.
      if (playedOn) pat.play(1, Date.parse("2026-11-21T12:00:00Z"));
      const before = shared.getItem(pat.store.SAVE_KEY);
      const held = shared.getItem("puttlandia_held_v1");
      pat.goOnline();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(shared.getItem(pat.store.SAVE_KEY)).toBe(before);
      expect(shared.getItem("puttlandia_held_v1")).toBe(held);
      expect(stored().owner).toBe("quinn");
      expect(rowOf("pat")).toBeUndefined();
      expect(pat.session.getAccount().status).toBe("elsewhere");
    });
  }

  // One sign-in per browser: if the old tab's requests carried the new sign-in (or none), nothing changes either.
  for (const token of ["quinn", null]) {
    it(`does nothing when Base44 answers the old tab as ${token || "nobody"}`, async () => {
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(4);
      await pat.session.saveToAccountNow();
      const patSent = rowOf("pat").save_json;
      const { second: quinn, here, shared } = await tabs(pat);
      await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
      quinn.play(1, Date.parse("2026-11-20T12:00:00Z"));
      await quinn.session.saveToAccountNow();
      const before = shared.getItem(pat.store.SAVE_KEY);
      const quinnSent = rowOf("quinn").save_json;

      here(pat);
      db.user = token ? { id: token, role: "user" } : null;
      await pat.session.saveToAccountNow();
      pat.hidePage();
      pat.showPage();
      pat.goOnline();
      await pat.session.connectAccount({ id: "pat", role: "user" }, { guestPolicy: "ask" });
      await pat.session.importGuestProgress();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(shared.getItem(pat.store.SAVE_KEY)).toBe(before);
      expect(rowOf("pat").save_json).toBe(patSent);
      expect(rowOf("quinn").save_json).toBe(quinnSent);
      expect(rows("PlayerProfile")).toHaveLength(2);
      expect(pat.session.getAccount().status).toBe("elsewhere");
    });
  }

  it("signs nobody out, deletes nothing and closes nothing from a tab left behind", async () => {
    for (const button of ["signOut", "deleteMyData", "closeMySignIn"]) {
      db.tables = {};
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(3);
      await pat.session.saveToAccountNow();
      const { second: quinn, here, shared } = await tabs(pat);
      await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
      // Quinn has a round that has not reached the account yet.
      quinn.play(1, Date.parse("2026-11-20T12:00:00Z"));
      const before = keysOf(shared).map((key) => [key, shared.getItem(key)]);
      const accounts = JSON.stringify(rows("PlayerProfile"));

      // Pat's old tab, asleep through all of it, has the button pressed; Base44 still answers it as Pat.
      here(pat);
      db.user = { id: "pat", role: "user" };
      let loggedOut = 0;
      const out = await pat.session[button](() => (loggedOut += 1)).catch((err) => err);
      if (button === "signOut") expect(out).toMatchObject({ unsaved: false, elsewhere: true });
      else expect(out, button).toBeInstanceOf(Error);
      expect(loggedOut, button).toBe(0);
      expect(keysOf(shared).map((key) => [key, shared.getItem(key)]), button).toEqual(before);
      expect(JSON.stringify(rows("PlayerProfile")), button).toBe(accounts);
      expect(pat.session.getAccount().status, button).toBe("elsewhere");
    }
  });

  for (const how of ["hears", "wakes", "plays on"]) {
    it(`never puts a deleted passport back, on the device or in the account (the old tab ${how})`, async () => {
      const pat = await device();
      await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      pat.play(3);
      await pat.session.saveToAccountNow();
      const { second: other, here, shared } = await tabs(pat);
      await other.session.connectAccount(as("pat"), { guestPolicy: "ask" });
      await other.session.deleteMyData(() => (db.user = null));
      expect(rows("PlayerProfile")).toHaveLength(0);
      expect(keysOf(shared)).toEqual([]);

      here(pat);
      db.user = { id: "pat", role: "user" };
      if (how === "hears") pat.fire("storage", { key: pat.store.SAVE_KEY, newValue: null });
      if (how === "wakes") pat.showPage();
      if (how !== "plays on") expect(pat.session.getAccount().status).toBe("elsewhere");
      pat.play(1, Date.parse("2026-11-20T12:00:00Z"));
      await pat.session.saveToAccountNow();
      pat.goOnline();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(keysOf(shared)).toEqual([]);
      expect(rows("PlayerProfile")).toHaveLength(0);
      expect(pat.session.getAccount().status).toBe("elsewhere");
    });
  }

  it("never makes a deleted account again from a page that was offline in the middle of signing in", async () => {
    const pat = await device();
    await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    pat.play(3);
    await pat.session.saveToAccountNow();
    const { second: offline, here, shared, another } = await tabs(pat);
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "ownProfiles").mockRejectedValue(new Error("offline"));
    await offline.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    expect(offline.session.getAccount().status).toBe("offline");
    spy.mockRestore();

    const third = await another();
    await third.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    await third.session.deleteMyData(() => (db.user = null));
    expect(rows("PlayerProfile")).toHaveLength(0);

    here(offline);
    db.user = { id: "pat", role: "user" };
    offline.goOnline();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(rows("PlayerProfile")).toHaveLength(0);
    expect(keysOf(shared)).toEqual([]);
    expect(offline.session.getAccount().status).toBe("elsewhere");
  });

  it("is not set off by a player deleting their own data and playing on in the same tab", async () => {
    const guest = await device();
    guest.play(2);
    await guest.session.connectAccount(null);
    await guest.session.deleteMyData(() => {});
    expect(guest.kept()).toEqual([]);
    guest.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await guest.session.connectAccount(null);
    guest.showPage();
    expect(guest.session.getAccount().status).toBe("guest");
    expect(guest.holes()).toBe(1);
    expect(guest.save.playerView(guest.save.sanitizeSave(JSON.parse(globalThis.window.localStorage.getItem(guest.store.SAVE_KEY)))).holes_played).toBe(1);
  });

  it("is not set off by storage that has stopped taking writes: the visit carries on and the account is kept in step", async () => {
    const phone = await device();
    phone.play(1);
    const storage = globalThis.window.localStorage;
    const real = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === phone.store.SAVE_KEY) throw new Error("QuotaExceededError");
      real(key, value);
    };
    await phone.session.connectAccount(as("sam"));
    phone.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await phone.session.saveToAccountNow();
    phone.showPage();
    expect(phone.session.getAccount().status).toBe("synced");
    expect(phone.holes()).toBe(2);
    expect(holesIn(phone, rowOf("sam"))).toBe(2);
    storage.setItem = real;
  });

  it("stays stood down when its own player signs back in from another tab: it asks the account nothing more", async () => {
    const pat = await device();
    const data = await import("@/lib/player-data");
    await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    pat.play(1);
    await pat.session.saveToAccountNow();
    const { second: other, here, another } = await tabs(pat);
    await other.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    await other.session.signOut(() => (db.user = null));
    here(pat);
    pat.showPage();
    expect(pat.session.getAccount().status).toBe("elsewhere");
    // Pat signs in again, in a third tab: the passport stored is Pat's once more.
    const third = await another();
    await third.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    const asked = [vi.spyOn(data, "getProfile"), vi.spyOn(data, "ownProfiles"), vi.spyOn(data, "updateProfile"), vi.spyOn(data, "createProfile")];
    here(pat);
    await pat.session.saveToAccountNow();
    pat.hidePage();
    pat.showPage();
    pat.goOnline();
    await pat.session.connectAccount({ id: "pat", role: "user" }, { guestPolicy: "ask" });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(asked.map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0, 0]);
    expect(pat.session.getAccount().status).toBe("elsewhere");
  });

  it("stays stood down whoever it is then told is signed in", async () => {
    const pat = await device();
    await pat.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    pat.play(1);
    await pat.session.saveToAccountNow();
    const { second: quinn, here, shared } = await tabs(pat);
    await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
    await quinn.session.saveToAccountNow();
    here(pat);
    pat.showPage();
    expect(pat.session.getAccount().status).toBe("elsewhere");
    const before = [shared.getItem(pat.store.SAVE_KEY), JSON.stringify(rows("PlayerProfile"))];
    // Told the new player is signed in (Base44 would answer it as Quinn, too): it does not start acting for Quinn.
    await pat.session.connectAccount({ id: "quinn", role: "user" }, { guestPolicy: "ask" });
    expect(pat.session.getAccount()).toMatchObject({ status: "elsewhere", userId: "pat" });
    await pat.session.connectAccount(null);
    expect(pat.session.getAccount().status).toBe("elsewhere");
    expect([shared.getItem(pat.store.SAVE_KEY), JSON.stringify(rows("PlayerProfile"))]).toEqual(before);
  });

  it("leaves two tabs of the same player alone: both keep saving, and the account has every round", async () => {
    const one = await device();
    await one.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    one.play(2);
    await one.session.saveToAccountNow();
    const { second: two, here, hear } = await tabs(one);
    await two.session.connectAccount(as("pat"), { guestPolicy: "ask" });
    two.play(1, Date.parse("2026-11-20T12:00:00Z"));
    await two.session.saveToAccountNow();
    here(one);
    one.play(1, Date.parse("2026-11-21T12:00:00Z"));
    await one.session.saveToAccountNow();
    hear(two);
    here(two);
    two.play(1, Date.parse("2026-11-22T12:00:00Z"));
    await two.session.saveToAccountNow();
    // Hearing each other, and coming back into view, never stands either of them down.
    hear(one);
    one.showPage();
    here(two);
    two.showPage();
    expect(one.session.getAccount().status).toBe("synced");
    expect(two.session.getAccount().status).toBe("synced");
    expect(holesIn(two, rowOf("pat"))).toBe(5);
  });

  it("still clears an account's passport from a page that loads to find nobody signed in", async () => {
    const pat = await device();
    await pat.session.connectAccount(as("pat"));
    pat.play(2);
    await pat.session.saveToAccountNow();
    // The same storage, a new page, and the sign-in has ended.
    const { second: later, stored } = await tabs(pat);
    db.user = null;
    await later.session.connectAccount(null);
    expect(later.session.getAccount().status).toBe("guest");
    expect(stored().owner).toBe("");
  });
});

// A passport from outside (a saved file, a transfer link) is restored only on a device with nobody signed in and
// nothing played, and brings nothing about whose it was (`restorePassport`, `restoreBlocked`; owner, 2026-11-12).
// Found by the reviews of 2026-11-12 (planning doc engines-review-plan, sections 9 and 10): a guest who restored a file saved
// on a signed-in device was cleared at the next screen; and a passport made by hand to do harm wrecked, for good, the
// passport and the account of whoever restored it.
// The account's records are listed, written and deleted as whoever the browser is signed in as at that moment, and to
// anyone but their owner the list is empty. A page can go on believing in one player after that has changed without
// the stored passport changing (so nothing tells it). The sign-in asks the server who it is answering as before it
// believes an empty list; these are the other three places that read one (found by the reviews of the restore change,
// planning doc engines-review-plan, section 10).
describe("a page that believes in one player while the server answers as someone else", () => {
  const record = (id) => rows("PlayerProfile").filter((row) => row.created_by_id === id);
  async function patWithUnsent() {
    const other = await device();
    await other.session.connectAccount(as("quinn"));
    other.play(6, Date.parse("2026-10-01T12:00:00Z"));
    await other.session.saveToAccountNow();
    const page = await device();
    const storage = globalThis.window.localStorage;
    await page.session.connectAccount(as("pat"));
    page.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await page.session.saveToAccountNow();
    expect(page.session.getAccount().status).toBe("synced");
    return { page, storage, pats: JSON.stringify(record("pat")), quinns: JSON.stringify(record("quinn")) };
  }
  const untouched = (page, storage, before) => {
    expect(JSON.stringify(record("pat"))).toBe(before.pats);
    expect(JSON.stringify(record("quinn"))).toBe(before.quinns);
    expect(JSON.parse(storage.getItem(page.store.SAVE_KEY)).owner).toBe("pat");
  };

  describe("saving a round", () => {
    it("is not taken for an account deleted elsewhere when the server answers as nobody: everything is kept", async () => {
      const before = await patWithUnsent();
      const { page, storage } = before;
      db.user = null;
      page.play(3, Date.parse("2026-11-12T12:00:00Z"));
      await page.session.saveToAccountNow();
      expect(page.session.getAccount().status).toBe("offline");
      expect(page.session.getAccount().userId).toBe("pat");
      expect(page.holes()).toBe(5);
      untouched(page, storage, before);
    });

    it("stands down when the server answers as another player", async () => {
      const before = await patWithUnsent();
      const { page, storage } = before;
      db.user = { id: "quinn", role: "user" };
      page.play(3, Date.parse("2026-11-12T12:00:00Z"));
      await page.session.saveToAccountNow();
      expect(page.session.getAccount().status).toBe("elsewhere");
      untouched(page, storage, before);
      expect(page.save.playerView(page.save.sanitizeSave(JSON.parse(storage.getItem(page.store.SAVE_KEY)))).holes_played).toBe(5);
    });

    it("still clears the device when it is this player's own answer that the record has gone", async () => {
      const { page } = await patWithUnsent();
      db.tables.PlayerProfile = rows("PlayerProfile").filter((row) => row.created_by_id !== "pat");
      page.play(3, Date.parse("2026-11-12T12:00:00Z"));
      await page.session.saveToAccountNow();
      expect(page.session.getAccount().status).toBe("removed");
      expect(page.holes()).toBe(0);
    });
  });

  describe("saving a round, and what else it must not do", () => {
    const gone = () => (db.tables.PlayerProfile = rows("PlayerProfile").filter((row) => row.created_by_id !== "pat"));

    it("stands down, and leaves the next player's markers alone, when the device changes hands while the server is asked", async () => {
      const { page, storage } = await patWithUnsent();
      gone();
      page.play(1, Date.parse("2026-11-12T12:00:00Z"));
      const theirs = JSON.stringify({ ...page.save.emptySave("quinnsdevice"), owner: "quinn" });
      const data = await import("@/lib/player-data");
      // Another tab's doing, and this one hears nothing of it. The answer is still "this player": it was, a moment ago.
      const spy = vi.spyOn(data, "answeringAs").mockImplementationOnce(async () => {
        storage.setItem(page.store.SAVE_KEY, theirs);
        storage.setItem("puttlandia_synced_v1", JSON.stringify({ id: "quinn", at: 1 }));
        storage.setItem("puttlandia_unsent_v1", "quinn");
        storage.setItem("puttlandia_held_v1", "quinns-held-rounds");
        return "pat";
      });
      await page.session.saveToAccountNow();
      expect(spy).toHaveBeenCalledTimes(1);
      spy.mockRestore();
      expect(page.session.getAccount().status).toBe("elsewhere");
      expect(storage.getItem(page.store.SAVE_KEY)).toBe(theirs);
      expect(storage.getItem("puttlandia_unsent_v1")).toBe("quinn");
      expect(storage.getItem("puttlandia_held_v1")).toBe("quinns-held-rounds");
      expect(storage.getItem("puttlandia_synced_v1")).not.toBeNull();
    });

    it("does nothing more for a player who signs out while the server is asked", async () => {
      const { page } = await patWithUnsent();
      gone();
      page.play(1, Date.parse("2026-11-12T12:00:00Z"));
      const data = await import("@/lib/player-data");
      let signedOut;
      const spy = vi.spyOn(data, "answeringAs").mockImplementationOnce(async () => {
        signedOut = page.session.connectAccount(null);
        return "pat";
      });
      await page.session.saveToAccountNow();
      await signedOut;
      spy.mockRestore();
      expect(page.session.getAccount().status).toBe("guest");
    });

    it("asks nothing when the record was folded into another that survives", async () => {
      const { page } = await patWithUnsent();
      const mine = rows("PlayerProfile").find((row) => row.created_by_id === "pat");
      // (Read as the game reads a server's time: one with no offset is UTC.)
      const older = { ...mine, id: "r_old", created_date: new Date(page.session.serverTime(mine.created_date) - 5000).toISOString() };
      db.tables.PlayerProfile = [...rows("PlayerProfile").filter((row) => row.id !== mine.id), older];
      page.play(1, Date.parse("2026-11-12T12:00:00Z"));
      const data = await import("@/lib/player-data");
      const spy = vi.spyOn(data, "answeringAs");
      await page.session.saveToAccountNow();
      await page.session.saveToAccountNow();
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
      expect(page.session.getAccount().status).toBe("synced");
      expect(page.holes()).toBe(3);
    });

    // "Not found", and then the same record in the account's list: nothing can be told from answers that disagree.
    it("waits, and keeps everything, when the record is not found and yet is in the account's list", async () => {
      const before = await patWithUnsent();
      const { page, storage } = before;
      page.play(1, Date.parse("2026-11-12T12:00:00Z"));
      const data = await import("@/lib/player-data");
      const spy = vi.spyOn(data, "getProfile").mockRejectedValueOnce(Object.assign(new Error("not found"), { status: 404 }));
      await page.session.saveToAccountNow();
      spy.mockRestore();
      expect(page.session.getAccount().status).toBe("offline");
      expect(page.holes()).toBe(3);
      untouched(page, storage, before);
      // The next save goes through.
      await page.session.saveToAccountNow();
      expect(page.session.getAccount().status).toBe("synced");
    });
  });

  describe("Delete my data, for whom the page believes in", () => {
    it("is refused for the player the page still shows after a first try failed half way and the sign-in then ended", async () => {
      const before = await patWithUnsent();
      const { page, storage } = before;
      const data = await import("@/lib/player-data");
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(data, "deleteEverythingOf").mockRejectedValueOnce(new Error("Network Error"));
      await expect(page.session.deleteMyData(() => {})).rejects.toThrow();
      db.user = null;
      await expect(page.session.deleteMyData(() => {})).rejects.toThrow();
      quiet.mockRestore();
      untouched(page, storage, before);
    });

    it("is refused on a page that has found its account closing, when the server answers as another player", async () => {
      const { page, quinns } = await patWithUnsent();
      const mine = rows("PlayerProfile").find((row) => row.created_by_id === "pat");
      mine.save_json = JSON.stringify(page.save.withClosing({ ...page.save.emptySave("x"), owner: "pat" }));
      page.play(1, Date.parse("2026-11-12T12:00:00Z"));
      await page.session.saveToAccountNow();
      expect(page.session.getAccount().status).toBe("closed");
      db.user = { id: "quinn", role: "user" };
      const logout = vi.fn();
      await expect(page.session.deleteMyData(logout)).rejects.toThrow();
      expect(logout).not.toHaveBeenCalled();
      expect(JSON.stringify(record("quinn"))).toBe(quinns);
    });

    it("touches nothing before it asks: a round waiting to be saved is still sent after it is refused", async () => {
      const { page } = await patWithUnsent();
      page.play(1, Date.parse("2026-11-12T12:00:00Z"));
      const data = await import("@/lib/player-data");
      vi.spyOn(data, "answeringAs").mockRejectedValueOnce(new Error("offline"));
      await expect(page.session.deleteMyData(() => {})).rejects.toThrow();
      // The page's own timer sends it, a moment later.
      await new Promise((resolve) => setTimeout(resolve, 1900));
      const sent = page.save.sanitizeSave(JSON.parse(record("pat")[0].save_json));
      expect(page.save.playerView(sent).holes_played).toBe(3);
    });

    it("asks nothing and clears the device while the game is winding down", async () => {
      const { storage } = await patWithUnsent();
      vi.doMock("@/lib/data-mode", () => ({ DATA_MODE: "winding-down", readsAccount: () => true, writesAccount: () => false }));
      try {
        const page = await device();
        globalThis.window.localStorage = storage;
        await page.session.connectAccount(as("pat"));
        const data = await import("@/lib/player-data");
        const spy = vi.spyOn(data, "answeringAs").mockRejectedValue(new Error("offline"));
        await page.session.deleteMyData(() => {});
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
        expect([...storage.keys()].filter((key) => key.startsWith("puttlandia_"))).toEqual([]);
        expect(record("pat")).toHaveLength(1);
      } finally {
        vi.doUnmock("@/lib/data-mode");
      }
    });

    // A page not yet told who is signed in shows a guest's delete: "from this device". The account's copy used to go
    // with it on the stored passport's word, as whoever was answering.
    it("clears the device and leaves every account alone on a page not yet told who is signed in", async () => {
      const before = await patWithUnsent();
      const { storage } = before;
      const page = await device();
      globalThis.window.localStorage = storage;
      expect(page.store.getSave().owner).toBe("pat");
      const data = await import("@/lib/player-data");
      const asked = vi.spyOn(data, "answeringAs");
      const deleted = vi.spyOn(data, "deleteEverythingOf");
      const logout = vi.fn();
      await page.session.deleteMyData(logout);
      expect(asked).not.toHaveBeenCalled();
      expect(deleted).not.toHaveBeenCalled();
      asked.mockRestore();
      deleted.mockRestore();
      expect(logout).toHaveBeenCalledTimes(1);
      expect([...storage.keys()].filter((key) => key.startsWith("puttlandia_"))).toEqual([]);
      expect(JSON.stringify(record("pat"))).toBe(before.pats);
    });
  });

  describe("Delete my data", () => {
    for (const [answer, user, status] of [
      ["another player", { id: "quinn", role: "user" }, "elsewhere"],
      ["nobody", null, "synced"],
    ]) {
      it(`deletes nothing, clears nothing and says it failed when the server answers as ${answer}`, async () => {
        const before = await patWithUnsent();
        const { page, storage } = before;
        db.user = user;
        const logout = vi.fn();
        await expect(page.session.deleteMyData(logout)).rejects.toThrow();
        expect(logout).not.toHaveBeenCalled();
        expect(page.session.getAccount().status).toBe(status);
        expect(page.save.playerView(page.save.sanitizeSave(JSON.parse(storage.getItem(page.store.SAVE_KEY)))).holes_played).toBe(2);
        untouched(page, storage, before);
      });
    }

    it("deletes the account's record and clears the device when the server answers as this player", async () => {
      const before = await patWithUnsent();
      const { page } = before;
      const logout = vi.fn();
      await page.session.deleteMyData(logout);
      expect(logout).toHaveBeenCalledTimes(1);
      expect(record("pat")).toHaveLength(0);
      expect(JSON.stringify(record("quinn"))).toBe(before.quinns);
      expect(page.kept()).toEqual([]);
    });

    it("still clears a guest's device, with no one to ask", async () => {
      const guest = await device();
      await guest.session.connectAccount(null);
      guest.play(2, Date.parse("2026-11-10T12:00:00Z"));
      const asked = db.asked || 0;
      const logout = vi.fn();
      await guest.session.deleteMyData(logout);
      expect(db.asked || 0).toBe(asked);
      // Nobody was signed in and no account's passport was here: there is no one to sign out.
      expect(logout).not.toHaveBeenCalled();
      expect(guest.kept()).toEqual([]);
    });
  });

  // While the server is being asked, another tab can change whose passport the device holds. The answer may still be
  // "this player" (it was, a moment ago): the stored passport is looked at again before anything is done.
  describe("when the device changes hands while the server is being asked", () => {
    async function handedOverDuringTheQuestion() {
      const before = await patWithUnsent();
      const { page, storage } = before;
      const theirs = JSON.stringify({ ...page.save.emptySave("quinnsdevice"), owner: "quinn" });
      const data = await import("@/lib/player-data");
      vi.spyOn(data, "answeringAs").mockImplementationOnce(async () => {
        storage.setItem(page.store.SAVE_KEY, theirs);
        page.fire("storage", { key: page.store.SAVE_KEY, newValue: theirs });
        return "pat";
      });
      return { ...before, theirs };
    }

    it("deletes nothing", async () => {
      const { page, storage, theirs, pats } = await handedOverDuringTheQuestion();
      const logout = vi.fn();
      await expect(page.session.deleteMyData(logout)).rejects.toThrow();
      expect(logout).not.toHaveBeenCalled();
      expect(storage.getItem(page.store.SAVE_KEY)).toBe(theirs);
      expect(JSON.stringify(record("pat"))).toBe(pats);
    });

    it("closes nothing", async () => {
      const { page, storage, theirs, pats } = await handedOverDuringTheQuestion();
      const logout = vi.fn();
      await expect(page.session.closeMySignIn(logout)).rejects.toThrow();
      expect(logout).not.toHaveBeenCalled();
      expect(storage.getItem(page.store.SAVE_KEY)).toBe(theirs);
      expect(JSON.stringify(record("pat"))).toBe(pats);
    });
  });

  describe("Close my sign-in", () => {
    for (const [answer, user, status] of [
      ["another player", { id: "quinn", role: "user" }, "elsewhere"],
      ["nobody", null, "synced"],
    ]) {
      it(`files nothing anywhere and says it failed when the server answers as ${answer}`, async () => {
        const before = await patWithUnsent();
        const { page, storage } = before;
        db.user = user;
        const logout = vi.fn();
        await expect(page.session.closeMySignIn(logout)).rejects.toThrow();
        expect(logout).not.toHaveBeenCalled();
        expect(page.session.getAccount().status).toBe(status);
        untouched(page, storage, before);
        expect(rows("PlayerProfile")).toHaveLength(2);
      });
    }

    it("files the request in this player's own account when the server answers as them", async () => {
      const before = await patWithUnsent();
      const { page } = before;
      const logout = vi.fn();
      await page.session.closeMySignIn(logout);
      expect(logout).toHaveBeenCalledTimes(1);
      expect(record("pat")).toHaveLength(1);
      expect(page.save.sanitizeSave(JSON.parse(record("pat")[0].save_json)).closing).toBeTruthy();
      expect(JSON.stringify(record("quinn"))).toBe(before.quinns);
    });
  });
});

describe("restoring a passport from a file or a link", () => {
  // A passport file as a signed-in device saves it: `holes` holes, a star on the map, forty lost balls.
  async function fileFrom(id, holes = 4) {
    const source = await device();
    if (id) await source.session.connectAccount(as(id));
    source.play(holes, Date.parse("2026-11-01T12:00:00Z"));
    const { recordResult } = await import("@/lib/world-progress");
    source.world.saveWorldProgress(recordResult(source.world.getWorldProgress(), "fondant-hills:0", 1, 2, 3).progress);
    source.balls.raiseBallTotal(40);
    if (id) await source.session.saveToAccountNow();
    const { buildPassport, passportToLinkCode } = await import("@/lib/passport-file");
    const passport = buildPassport({ save: source.store.getSave(), world: source.world.getWorldProgress(), balls: source.balls.getLostBalls().total });
    const text = JSON.stringify(passport);
    const link = await passportToLinkCode(passport);
    db.user = null;
    return { text, link, owner: source.store.getSave().owner };
  }
  // A new page on the same storage: the game's modules afresh, as a reload gives.
  async function reloaded(tab) {
    tab.use();
    const storage = globalThis.window.localStorage;
    const next = await device();
    globalThis.window.localStorage = storage;
    return next;
  }
  const read = async (text) => (await import("@/lib/passport-file")).readPassport(text);
  const storedOn = (tab) => tab.save.sanitizeSave(JSON.parse(globalThis.window.localStorage.getItem(tab.store.SAVE_KEY)));
  const everything = () => {
    const storage = globalThis.window.localStorage;
    return JSON.stringify([storage.keys().filter((key) => key.startsWith("puttlandia_")).map((key) => [key, storage.getItem(key)]), rows("PlayerProfile")]);
  };
  // A passport written by hand: `change` is given an honest one to spoil.
  async function crafted(change) {
    const { text } = await fileFrom("");
    const file = JSON.parse(text);
    change(file.save, file);
    return JSON.stringify(file);
  }

  it("is taken by a guest who has played nothing: they stay a guest, and it is still there on the next screen and the next visit", async () => {
    const { text, owner } = await fileFrom("sam");
    expect(owner).toBe("sam");
    const guest = await device();
    await guest.session.connectAccount(null);
    expect(guest.session.restoreBlocked()).toBe("");
    expect(guest.session.restorePassport(await read(text))).toBe("restored");
    expect(guest.store.getSave().owner).toBe("");
    expect(guest.holes()).toBe(4);
    // Every screen says "nobody is signed in" as it opens: with the file's owner kept, this cleared the device.
    await guest.session.connectAccount(null);
    await guest.session.connectAccount(null);
    expect(guest.holes()).toBe(4);
    expect(guest.world.getWorldProgress().pois["fondant-hills:0"]).toBeTruthy();
    expect(guest.balls.getLostBalls().total).toBe(40);
    expect(storedOn(guest).owner).toBe("");
    expect(guest.session.getAccount().status).toBe("guest");
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).toBe(null);
    // Nothing was sent anywhere: a guest has no account.
    expect(rows("PlayerProfile")).toHaveLength(1);
    // The next visit: a new page finds the same guest passport and leaves it be.
    const next = await reloaded(guest);
    await next.session.connectAccount(null);
    expect(next.holes()).toBe(4);
    expect(next.store.getSave().owner).toBe("");
    expect(next.world.getWorldProgress().pois["fondant-hills:0"]).toBeTruthy();
  });

  it("is taken from a transfer link the same way, and only once: the device then has a passport of its own", async () => {
    const { link } = await fileFrom("sam");
    const { passportFromLinkCode } = await import("@/lib/passport-file");
    const guest = await device();
    await guest.session.connectAccount(null);
    expect(guest.session.restorePassport(await passportFromLinkCode(link))).toBe("restored");
    await guest.session.connectAccount(null);
    expect(guest.holes()).toBe(4);
    expect(guest.store.getSave().owner).toBe("");
    const once = everything();
    expect(guest.session.restorePassport(await passportFromLinkCode(link))).toBe("has-progress");
    expect(everything()).toBe(once);
  });

  it("is still the guest's own when they sign in afterwards: it joins an empty account", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    // Kev's account is empty: the guest's passport, restored holes and all, comes along.
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(guest.store.getSave().owner).toBe("kev");
    expect(guest.holes()).toBe(4);
    expect(guest.session.getAccount().status).toBe("synced");
    expect(JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json).owner).toBe("kev");
    // Sam's account row is untouched by any of it.
    expect(JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === "sam").save_json).owner).toBe("sam");
  });

  // A merge can push out what an account holds, and a stranger's passport cannot be told from honest play: so what
  // was restored may start an account, and is never merged into one that has progress, asked or unasked.
  for (const policy of ["ask", "merge"]) {
    it(`is never merged into an account that has progress: it is set aside, with no offer to bring it in (sign-in policy "${policy}")`, async () => {
      const { text } = await fileFrom("sam");
      await accountWithProgress("kev");
      const kevBefore = rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json;
      const guest = await device();
      await guest.session.connectAccount(null);
      expect(guest.session.restorePassport(await read(text))).toBe("restored");
      // They play on as a guest for a while, too.
      guest.play(2, Date.parse("2026-11-10T12:00:00Z"));
      await guest.session.connectAccount(as("kev"), { guestPolicy: policy });
      expect(guest.session.getAccount().status).toBe("synced");
      expect(guest.holes()).toBe(4);
      expect(guest.session.getAccount().guestOffer).toBeNull();
      // They are told so at the sign-in, once.
      expect(guest.session.getAccount().guestAside).toBe(true);
      guest.session.clearGuestAside();
      expect(guest.session.getAccount().guestAside).toBe(false);
      expect(await guest.session.importGuestProgress()).toBe(false);
      await guest.session.saveToAccountNow();
      expect(guest.holes()).toBe(4);
      const kevAfter = rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json;
      expect(guest.save.playerView(guest.save.sanitizeSave(JSON.parse(kevAfter))).holes_played).toBe(4);
      expect(JSON.parse(kevAfter).days).toEqual(JSON.parse(kevBefore).days);
      expect(JSON.parse(kevAfter).results).toEqual(JSON.parse(kevBefore).results);
      // It comes back at sign-out, still a passport from outside: the next sign-in sets it aside again.
      await guest.session.signOut(() => (db.user = null));
      expect(guest.holes()).toBe(6);
      expect(guest.store.getSave().owner).toBe("");
      expect(guest.session.restoreBlocked()).toBe("has-progress");
      await guest.session.connectAccount(as("kev"), { guestPolicy: policy });
      expect(guest.holes()).toBe(4);
      expect(guest.session.getAccount().guestOffer).toBeNull();
    });
  }

  it("starts a new account like any guest's passport, and is then that account's own", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    expect(globalThis.window.localStorage.getItem("puttlandia_restored_v1")).toBe("1");
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(guest.holes()).toBe(4);
    expect(globalThis.window.localStorage.getItem("puttlandia_restored_v1")).toBe(null);
    expect(guest.session.getAccount().guestAside).toBe(false);
    expect(guest.session.getAccount().guestBrought).toBe(true);
    // Signed out, the device is a fresh guest's again and can take a passport.
    await guest.session.signOut(() => (db.user = null));
    expect(guest.session.restoreBlocked()).toBe("");
  });

  // Found by this change's review: a passport holding none of what the game counts as play (no hole, star, ball, name)
  // but full of everything else left the device looking untouched. More could be restored on top of it, and a sign-in
  // took it for nothing and merged it into the account unasked.
  it("is refused when it has no play in it, so a device is never left looking empty after a restore", async () => {
    const quiet = await crafted((save, file) => {
      save.devices = Object.fromEntries(Array.from({ length: 90 }, (_, n) => [`quiet${n}`, { seq: 1, holes: 0, gained: Object.fromEntries(Array.from({ length: 20 }, (_, k) => [`thing-${k}`, 1])) }]));
      save.days = [];
      save.results = {};
      save.aces = [];
      save.name_at = 0;
      save.equip_at = 0;
      save.challenges = {};
      file.world = { v: 1, pois: {}, welcomed: [] };
      file.balls = 0;
    });
    await accountWithProgress("kev");
    const kevBefore = rows("PlayerProfile")[0].save_json;
    const guest = await device();
    await guest.session.connectAccount(null);
    const before = everything();
    expect(guest.session.restorePassport(await read(quiet))).toBe("refused");
    expect(guest.session.restorePassport(await read(quiet))).toBe("refused");
    expect(everything()).toBe(before);
    expect(guest.session.restoreBlocked()).toBe("");
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(JSON.parse(rows("PlayerProfile")[0].save_json).devices).toEqual(JSON.parse(kevBefore).devices);
  });

  // Found by the third review: a passport whose only play sat in a device block named `__proto__` passed the checks,
  // lost that block in the merge (a map written key by key takes it as its prototype), and so looked unplayed on the
  // device. Another could be put on top, and a sign-in took it for nothing and merged it into an account, unasked.
  // Two rules hold it now, and each is tested without the other.
  it("is refused when anything in it has a name every object answers to", async () => {
    const guest = await device();
    await guest.session.connectAccount(null);
    for (const name of ["__proto__", "constructor", "toString"]) {
      const text = await crafted((save, file) => {
        const play = save.devices[save.device];
        file.save = JSON.parse(JSON.stringify(save).replace(`"${save.device}":`, `"${name}":`));
        file.save.device = save.device;
        file.world = { v: 1, pois: {}, welcomed: [] };
        file.balls = 0;
        expect(play.holes).toBe(4);
      });
      guest.use();
      const before = everything();
      const passport = await read(text);
      // (A file of that shape that the reader has already turned away is as good.)
      expect(passport ? guest.session.restorePassport(passport) : "refused", name).toBe("refused");
      expect(everything(), name).toBe(before);
      expect(guest.session.restoreBlocked(), name).toBe("");
    }
  });

  // The device's mark decides, and nothing the passport holds: here the device holds a stranger's results and nothing
  // the game counts as play, however that came about.
  it("goes by the device's mark, not by whether what was restored looks played", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    const account = () => JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json);
    const before = account();
    db.user = null;
    const guest = await device();
    await guest.session.connectAccount(null);
    guest.store.updateSave((save) => ({ ...save, results: Object.fromEntries(Array.from({ length: 150 }, (_, n) => [`FAKE-${n}`, { best: 1, par: 3, day: "2026-11-12", mode: "daily" }])) }));
    globalThis.window.localStorage.setItem("puttlandia_restored_v1", "1");
    expect(guest.holes()).toBe(0);
    // Nothing more goes on top of it.
    expect(guest.session.restoreBlocked()).toBe("has-progress");
    expect(guest.session.restorePassport(await read(text))).toBe("has-progress");
    // And an account with progress does not take it.
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(guest.session.getAccount().guestOffer).toBeNull();
    expect(guest.session.getAccount().guestAside).toBe(true);
    await guest.session.saveToAccountNow();
    for (const field of ["devices", "days", "results", "aces", "claim_days"]) expect(account()[field], field).toEqual(before[field]);
    // The mark has gone with the passport, into the set-aside record.
    expect(globalThis.window.localStorage.getItem("puttlandia_restored_v1")).toBeNull();
    expect(JSON.parse(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).outside).toBe(true);
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).toContain("FAKE-149");
  });

  // The same review: a sign-in that could not reach the account leaves the guest passport on the device. A guest page
  // opened earlier restores a file whose only play is its lost balls; the signed-in page's own count of them is old.
  it("is not taken by an account from a tab whose own view of the device is old", async () => {
    const quietFile = await crafted((save, file) => {
      file.save = { ...save, devices: {}, days: [], aces: [], name_at: 0, equip_at: 0, challenges: {}, results: Object.fromEntries(Array.from({ length: 150 }, (_, n) => [`FAKE-${n}`, { best: 1, par: 3, day: "2026-11-12", mode: "daily" }])) };
      file.world = { v: 1, pois: {}, welcomed: [] };
      file.balls = 5;
    });
    await accountWithProgress("kev");
    const account = () => JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json);
    const before = account();
    db.user = null;
    const tabA = await device();
    await tabA.session.connectAccount(null);
    const shared = globalThis.window.localStorage;
    const tabB = await device();
    globalThis.window.localStorage = shared;
    const data = await import("@/lib/player-data");
    vi.spyOn(data, "ownProfiles").mockImplementationOnce(async () => {
      throw new Error("offline");
    });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await tabB.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    quiet.mockRestore();
    expect(tabB.session.getAccount().status).toBe("offline");

    tabA.use();
    globalThis.window.localStorage = shared;
    expect(tabA.session.restorePassport(await read(quietFile))).toBe("restored");

    tabB.use();
    globalThis.window.localStorage = shared;
    tabB.fire("storage", { key: tabB.store.SAVE_KEY, newValue: shared.getItem(tabB.store.SAVE_KEY) });
    await tabB.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(tabB.session.getAccount().status).toBe("synced");
    expect(tabB.session.getAccount().guestOffer).toBeNull();
    await tabB.session.saveToAccountNow();
    for (const field of ["devices", "days", "results", "aces", "claim_days"]) expect(account()[field], field).toEqual(before[field]);
    expect(JSON.parse(shared.getItem("puttlandia_guest_v1")).outside).toBe(true);
  });

  // And: the account's record is empty, and its only progress is rounds held on this device that never reached it.
  it("is not joined to rounds of the account's that are held on the device, waiting to be sent", async () => {
    const { text } = await fileFrom("sam");
    const phone = await device();
    await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    phone.play(3, Date.parse("2026-11-10T12:00:00Z"));
    // The sign-in ends before they are sent: the next page finds nobody signed in, and holds them for kev.
    db.user = null;
    phone.use();
    const shared = globalThis.window.localStorage;
    const page = async () => {
      const next = await device();
      globalThis.window.localStorage = shared;
      return next;
    };
    const guest = await page();
    await guest.session.connectAccount(null);
    expect(shared.getItem("puttlandia_held_v1")).not.toBeNull();
    expect(guest.holes()).toBe(0);
    expect(guest.session.restorePassport(await read(text))).toBe("restored");
    const back = await page();
    await back.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    await back.session.saveToAccountNow();
    // Kev has his three holes and none of the passport's four; the passport is set aside.
    expect(back.holes()).toBe(3);
    expect(back.session.getAccount().guestAside).toBe(true);
    expect(back.save.playerView(back.save.sanitizeSave(JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json))).holes_played).toBe(3);
    expect(JSON.parse(shared.getItem("puttlandia_guest_v1")).outside).toBe(true);
  });

  // Found by the fourth review. The mark was one for the whole device, and a device can hold two guest passports: the
  // one in use and one set aside. With the restored one set aside, the account was deleted on another device; this
  // page found its record gone and, before it signed out, was opened again. The empty account took the device's fresh
  // passport, the mark was cleared, and the restored passport was offered like any guest's. The mark is now kept with
  // the passport.
  describe("with the account deleted on another device while it is set aside", () => {
    const record = (id) => JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === id).save_json);
    const on = (tab, storage) => {
      tab.use();
      globalThis.window.localStorage = storage;
    };
    async function reopenedAfterRemoval() {
      const { text } = await fileFrom("sam");
      const laptop = await device();
      await laptop.session.connectAccount(as("vic"));
      laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
      await laptop.session.saveToAccountNow();
      db.user = null;
      let phone = await device();
      const storage = globalThis.window.localStorage;
      await phone.session.connectAccount(null);
      expect(phone.session.restorePassport(await read(text))).toBe("restored");
      await phone.session.connectAccount(as("vic"), { guestPolicy: "ask" });
      expect(phone.session.getAccount().guestAside).toBe(true);
      laptop.use();
      await laptop.session.deleteMyData(() => {});
      on(phone, storage);
      db.user = { id: "vic", role: "user" };
      phone.play(1, Date.parse("2026-11-12T12:00:00Z"));
      await phone.session.saveToAccountNow();
      expect(phone.session.getAccount().status).toBe("removed");
      // Closed and opened again before the page signs itself out: the sign-in is still good.
      phone = await device();
      globalThis.window.localStorage = storage;
      await phone.session.connectAccount(as("vic"), { guestPolicy: "ask" });
      return { phone, storage };
    }

    it("is still not offered, and the account it left is not told a guest passport came across", async () => {
      const { phone, storage } = await reopenedAfterRemoval();
      const account = phone.session.getAccount();
      expect(account.status).toBe("synced");
      expect(account.guestOffer).toBeNull();
      expect(account.guestBrought).toBe(false);
      expect(JSON.parse(storage.getItem("puttlandia_guest_v1")).outside).toBe(true);
      // The account plays on, and "Bring into account" has nothing to bring.
      phone.play(3, Date.parse("2026-11-13T12:00:00Z"));
      await phone.session.saveToAccountNow();
      const before = record("vic");
      expect(await phone.session.importGuestProgress()).toBe(false);
      await phone.session.saveToAccountNow();
      expect(record("vic")).toEqual(before);
      expect(phone.holes()).toBe(3);
    });

    it("comes back marked at sign-out, and the next account with progress does not get it either", async () => {
      const other = await device();
      await other.session.connectAccount(as("kev"));
      other.play(6, Date.parse("2026-10-01T12:00:00Z"));
      await other.session.saveToAccountNow();
      const { phone, storage } = await reopenedAfterRemoval();
      phone.session.dismissGuestProgress();
      await phone.session.signOut(() => (db.user = null));
      expect(phone.holes()).toBe(4);
      expect(storage.getItem("puttlandia_restored_v1")).toBe("1");
      expect(storage.getItem("puttlandia_guest_v1")).toBeNull();
      const before = record("kev");
      await phone.session.connectAccount(as("kev"), { guestPolicy: "ask" });
      expect(phone.session.getAccount().guestOffer).toBeNull();
      expect(phone.session.getAccount().guestAside).toBe(true);
      expect(await phone.session.importGuestProgress()).toBe(false);
      await phone.session.saveToAccountNow();
      for (const field of ["devices", "days", "results", "aces", "claim_days"]) expect(record("kev")[field], field).toEqual(before[field]);
      expect(phone.holes()).toBe(6);
    });
  });

  // And the other way round: play set aside on top of a restored passport already set aside shares its mark.
  it("keeps the mark on the set-aside record when more guest play is set aside on top of it", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    const laptop = await device();
    await laptop.session.connectAccount(as("vic"));
    laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    db.user = null;
    const phone = await device();
    const storage = globalThis.window.localStorage;
    await phone.session.connectAccount(null);
    phone.session.restorePassport(await read(text));
    await phone.session.connectAccount(as("vic"), { guestPolicy: "ask" });
    laptop.use();
    await laptop.session.deleteMyData(() => {});
    phone.use();
    db.user = { id: "vic", role: "user" };
    phone.play(1, Date.parse("2026-11-12T12:00:00Z"));
    await phone.session.saveToAccountNow();
    expect(phone.session.getAccount().status).toBe("removed");
    // Nobody's passport is in use now, the restored one is still set aside, and somebody plays two holes.
    phone.play(2, Date.parse("2026-11-12T13:00:00Z"));
    expect(phone.store.getSave().owner).toBe("");
    expect(storage.getItem("puttlandia_restored_v1")).toBeNull();
    const next = await device();
    globalThis.window.localStorage = storage;
    await next.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    const aside = JSON.parse(storage.getItem("puttlandia_guest_v1"));
    expect(aside.outside).toBe(true);
    expect(next.save.playerView(next.save.sanitizeSave(aside.save)).holes_played).toBe(6);
    expect(next.session.getAccount().guestOffer).toBeNull();
    expect(await next.session.importGuestProgress()).toBe(false);
    expect(next.holes()).toBe(4);
  });

  // An honest guest's passport set aside earlier and one from outside set aside on top of it are one record from then
  // on, and the record is marked: neither half is offered.
  it("marks the whole set-aside record when it joins a guest passport already set aside", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    db.user = null;
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(guest.session.getAccount().guestOffer).toBeTruthy();
    expect(JSON.parse(storage.getItem("puttlandia_guest_v1")).outside).toBe(false);
    // The device's own passport is put back as an unowned one with a restored passport in it, as a page that lost
    // its sign-in and restored would leave it, and the sign-in comes round again.
    const sam = await read(text);
    storage.setItem(guest.store.SAVE_KEY, JSON.stringify({ ...sam.save, owner: "" }));
    storage.setItem("puttlandia_restored_v1", "1");
    const next = await device();
    globalThis.window.localStorage = storage;
    await next.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(JSON.parse(storage.getItem("puttlandia_guest_v1")).outside).toBe(true);
    expect(next.session.getAccount().guestOffer).toBeNull();
    expect(await next.session.importGuestProgress()).toBe(false);
    expect(next.holes()).toBe(4);
  });

  // The fourth review again: the note went with the one sign-in that set the passport aside. If the account could not
  // be written just then, the next try found the passport already set aside and said nothing.
  it("tells the player it is set aside even when the first try at signing in fails, and tells them once", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    db.user = null;
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    const data = await import("@/lib/player-data");
    const fail = vi.spyOn(data, "updateProfile").mockRejectedValueOnce(new Error("offline"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(guest.session.getAccount().status).not.toBe("synced");
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    fail.mockRestore();
    quiet.mockRestore();
    expect(guest.session.getAccount().status).toBe("synced");
    expect(guest.session.getAccount().guestAside).toBe(true);
    guest.session.clearGuestAside();
    expect(guest.session.getAccount().guestAside).toBe(false);
    // The next visit says nothing more; another player signing in here would be told.
    const again = await device();
    globalThis.window.localStorage = storage;
    await again.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(again.session.getAccount().guestAside).toBe(false);
    expect(JSON.parse(storage.getItem("puttlandia_guest_v1")).toldTo).toEqual(["kev"]);
  });

  // The set-aside clause of `restoreBlocked`, reached (the fourth review): a guest tab sleeps through another tab's
  // sign-in, which sets the device's guest passport aside; that account is found removed; the tab wakes. It sees a
  // fresh passport and nobody signed in, and the honest guest's passport is still set aside.
  it("is not taken by a tab that slept while this device's own guest passport was set aside", async () => {
    const { text } = await fileFrom("sam");
    const laptop = await device();
    await laptop.session.connectAccount(as("vic"));
    laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    db.user = null;
    const asleep = await device();
    const storage = globalThis.window.localStorage;
    await asleep.session.connectAccount(null);
    const awake = await device();
    globalThis.window.localStorage = storage;
    await awake.session.connectAccount(null);
    awake.play(2, Date.parse("2026-11-05T12:00:00Z"));
    await awake.session.connectAccount(as("vic"), { guestPolicy: "ask" });
    expect(awake.session.getAccount().guestOffer).toBeTruthy();
    laptop.use();
    await laptop.session.deleteMyData(() => {});
    awake.use();
    globalThis.window.localStorage = storage;
    db.user = { id: "vic", role: "user" };
    awake.play(1, Date.parse("2026-11-12T12:00:00Z"));
    await awake.session.saveToAccountNow();
    expect(awake.session.getAccount().status).toBe("removed");

    asleep.use();
    globalThis.window.localStorage = storage;
    asleep.fire("storage", { key: asleep.store.SAVE_KEY, newValue: storage.getItem(asleep.store.SAVE_KEY) });
    expect(asleep.session.getAccount().status).toBe("guest");
    expect(asleep.holes()).toBe(0);
    expect(storage.getItem("puttlandia_guest_v1")).not.toBeNull();
    const before = [...storage.keys()].map((key) => [key, storage.getItem(key)]);
    expect(asleep.session.restoreBlocked()).toBe("has-progress");
    expect(asleep.session.restorePassport(await read(text))).toBe("has-progress");
    expect([...storage.keys()].map((key) => [key, storage.getItem(key)])).toEqual(before);
  });

  it("waits on a page that is about to sign out of an account closed elsewhere", async () => {
    const { text } = await fileFrom("sam");
    const laptop = await device();
    await laptop.session.connectAccount(as("vic"));
    laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    const phone = await device();
    await phone.session.connectAccount(as("vic"));
    laptop.use();
    await laptop.session.closeMySignIn(() => {});
    phone.use();
    db.user = { id: "vic", role: "user" };
    phone.play(1, Date.parse("2026-11-12T12:00:00Z"));
    await phone.session.saveToAccountNow();
    expect(phone.session.getAccount().status).toBe("closed");
    expect(phone.session.restoreBlocked()).toBe("wait");
    expect(phone.session.restorePassport(await read(text))).toBe("wait");
  });

  // Between the question "may this device restore?" and the write, another tab's sign-in can land. The write asks
  // again, of the save as it is stored at that moment. (The other tab's writes are replayed as the mark is written.)
  it("is not merged into a passport that became an account's between the check and the write", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    db.user = null;
    const one = await device();
    const storage = globalThis.window.localStorage;
    await one.session.connectAccount(null);
    const two = await device();
    globalThis.window.localStorage = storage;
    await two.session.connectAccount(null);
    const asGuest = [...storage.keys()].map((key) => [key, storage.getItem(key)]);
    await two.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    const signedIn = [...storage.keys()].map((key) => [key, storage.getItem(key)]);
    for (const key of [...storage.keys()]) storage.removeItem(key);
    for (const [key, value] of asGuest) storage.setItem(key, value);
    const setItem = storage.setItem;
    let replayed = false;
    storage.setItem = (key, value) => {
      setItem(key, value);
      if (key === "puttlandia_restored_v1" && !replayed) {
        replayed = true;
        for (const [k, v] of signedIn) setItem(k, v);
      }
    };
    one.use();
    globalThis.window.localStorage = storage;
    const passport = await read(text);
    const outcome = one.session.restorePassport(passport);
    storage.setItem = setItem;
    expect(replayed).toBe(true);
    expect(outcome).toBe("signed-in");
    expect(storage.getItem("puttlandia_restored_v1")).toBeNull();
    const stored = JSON.parse(storage.getItem(one.store.SAVE_KEY));
    expect(stored.owner).toBe("kev");
    expect(Object.keys(stored.devices)).not.toContain(passport.save.device);
    expect(one.save.playerView(one.save.sanitizeSave(stored)).holes_played).toBe(4);
  });

  // Found by the fifth review. A sign-in whose first read of the account failed waits, with the restored passport
  // still nobody's. Another tab signs out (or someone else signs in there); the stored passport does not change, so
  // nothing tells the waiting page. Its next try is answered as whoever the browser is signed in as now, and that
  // visitor is shown no record of this account's. The empty list was read as an empty account.
  describe("when the browser's sign-in changes under a sign-in that is waiting to be tried again", () => {
    async function waiting() {
      const { text } = await fileFrom("sam");
      const laptop = await device();
      await laptop.session.connectAccount(as("pat"));
      laptop.play(4, Date.parse("2026-11-01T12:00:00Z"));
      await laptop.session.saveToAccountNow();
      const before = rows("PlayerProfile").find((row) => row.created_by_id === "pat").save_json;
      db.user = null;
      const tab = await device();
      const storage = globalThis.window.localStorage;
      await tab.session.connectAccount(null);
      expect(tab.session.restorePassport(await read(text))).toBe("restored");
      const data = await import("@/lib/player-data");
      vi.spyOn(data, "ownProfiles").mockImplementationOnce(async () => {
        throw new Error("offline");
      });
      const pat = as("pat");
      await tab.session.connectAccount(pat, { guestPolicy: "ask" });
      expect(tab.session.getAccount().status).toBe("offline");
      return { tab, storage, pat, before };
    }
    const untouched = (tab, storage, before, status) => {
      expect(tab.session.getAccount().status).toBe(status);
      expect(JSON.parse(storage.getItem(tab.store.SAVE_KEY)).owner).toBe("");
      expect(storage.getItem("puttlandia_restored_v1")).toBe("1");
      expect(storage.getItem("puttlandia_unsent_v1")).toBeNull();
      expect(storage.getItem("puttlandia_held_v1")).toBeNull();
      expect(rows("PlayerProfile").find((row) => row.created_by_id === "pat").save_json).toBe(before);
    };

    it("is not taken when the next try is answered as nobody", async () => {
      const { tab, storage, pat, before } = await waiting();
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      db.user = null;
      const asked = db.asked || 0;
      await tab.session.connectAccount(pat, { guestPolicy: "ask" });
      untouched(tab, storage, before, "offline");
      // (A browser with no sign-in at all is not asked who it is.)
      expect(db.asked || 0).toBe(asked);
      // Pat signs in again, properly: the passport is set aside from his account, as any restored one is.
      db.user = { id: "pat", role: "user" };
      await tab.session.connectAccount(pat, { guestPolicy: "ask" });
      quiet.mockRestore();
      expect(tab.session.getAccount().status).toBe("synced");
      expect(tab.session.getAccount().guestOffer).toBeNull();
      expect(JSON.parse(storage.getItem("puttlandia_guest_v1")).outside).toBe(true);
      expect(tab.holes()).toBe(4);
      expect(rows("PlayerProfile").filter((row) => row.created_by_id === "pat")).toHaveLength(1);
    });

    it("is not taken, and leaves no record behind, when the next try is answered as another player", async () => {
      const { tab, storage, pat, before } = await waiting();
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      db.user = { id: "quinn", role: "user" };
      await tab.session.connectAccount(pat, { guestPolicy: "ask" });
      quiet.mockRestore();
      // The page is out of date, and says so; it does not try again.
      untouched(tab, storage, before, "elsewhere");
      expect(rows("PlayerProfile").filter((row) => row.created_by_id === "quinn")).toHaveLength(0);
    });
  });

  // The fifth review: the mark was dropped on what the page held, and storage had refused the passport with its new
  // owner. Stored, it was still nobody's, and now unmarked.
  it("keeps the mark when storage refuses the passport its new owner", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    const set = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === guest.store.SAVE_KEY && JSON.parse(value).owner) throw new Error("full");
      return set(key, value);
    };
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    storage.setItem = set;
    expect(JSON.parse(storage.getItem(guest.store.SAVE_KEY)).owner).toBe("");
    expect(storage.getItem("puttlandia_restored_v1")).toBe("1");
  });

  it("keeps the device's mark when the passport could not be set aside", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    db.user = null;
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    const set = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === "puttlandia_guest_v1") throw new Error("full");
      return set(key, value);
    };
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    storage.setItem = set;
    expect(storage.getItem("puttlandia_guest_v1")).toBeNull();
    expect(storage.getItem("puttlandia_restored_v1")).toBe("1");
  });

  it("stays set aside at sign-out on a device that cannot keep the mark", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    db.user = null;
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    const set = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === "puttlandia_restored_v1") throw new Error("full");
      return set(key, value);
    };
    await guest.session.signOut(() => (db.user = null));
    storage.setItem = set;
    expect(JSON.parse(storage.getItem("puttlandia_guest_v1")).outside).toBe(true);
    expect(guest.holes()).toBe(0);
    expect(guest.session.restoreBlocked()).toBe("has-progress");
  });

  // A stray mark on the device (a page that stopped between two writes) errs on the side of not offering.
  it("offers nothing that is set aside while the device itself is marked", async () => {
    await accountWithProgress("kev");
    db.user = null;
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(guest.session.getAccount().guestOffer).toBeTruthy();
    storage.setItem("puttlandia_restored_v1", "1");
    const next = await device();
    globalThis.window.localStorage = storage;
    await next.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(next.session.getAccount().guestOffer).toBeNull();
    expect(await next.session.importGuestProgress()).toBe(false);
    expect(next.holes()).toBe(4);
  });

  it("keeps who was told and who said keep separate, whichever is written second", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    db.user = null;
    const guest = await device();
    const storage = globalThis.window.localStorage;
    await guest.session.connectAccount(null);
    guest.session.restorePassport(await read(text));
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    guest.session.clearGuestAside();
    guest.session.dismissGuestProgress();
    let aside = JSON.parse(storage.getItem("puttlandia_guest_v1"));
    expect([aside.outside, aside.toldTo, aside.dismissedBy]).toEqual([true, ["kev"], ["kev"]]);
    storage.setItem("puttlandia_guest_v1", JSON.stringify({ ...aside, toldTo: [] }));
    guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    guest.session.clearGuestAside();
    aside = JSON.parse(storage.getItem("puttlandia_guest_v1"));
    expect([aside.outside, aside.toldTo, aside.dismissedBy]).toEqual([true, ["kev"], ["kev"]]);
  });

  it("takes nothing on a device that cannot keep the mark", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    await guest.session.connectAccount(null);
    const storage = globalThis.window.localStorage;
    const set = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === "puttlandia_restored_v1") throw new Error("full");
      return set(key, value);
    };
    const before = everything();
    expect(guest.session.restorePassport(await read(text))).toBe("refused");
    expect(everything()).toBe(before);
    expect(guest.holes()).toBe(0);
    expect(guest.world.getWorldProgress().pois?.["fondant-hills:0"]).toBeUndefined();
  });

  it("waits on a page that is about to sign out of an account removed elsewhere", async () => {
    const { text } = await fileFrom("sam");
    const laptop = await device();
    await laptop.session.connectAccount(as("kev"));
    laptop.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    const phone = await device();
    await phone.session.connectAccount(as("kev"));
    await phone.session.deleteMyData(() => {});
    laptop.use();
    db.user = { id: "kev", role: "" };
    laptop.play(1, Date.parse("2026-11-12T12:00:00Z"));
    await laptop.session.saveToAccountNow();
    expect(laptop.session.getAccount().status).toBe("removed");
    expect(laptop.session.getAccount().userId).toBe("");
    const before = everything();
    expect(laptop.session.restoreBlocked()).toBe("wait");
    expect(laptop.session.restorePassport(await read(text))).toBe("wait");
    expect(everything()).toBe(before);
  });

  // With accounts switched off (src/lib/data-mode.js) the file and the link are the only way a passport moves.
  it("is taken by an empty device in a game that keeps no accounts", async () => {
    const { text } = await fileFrom("");
    vi.doMock("@/lib/data-mode", () => ({ DATA_MODE: "device", readsAccount: () => false, writesAccount: () => false }));
    try {
      const guest = await device();
      await guest.session.connectAccount(null);
      expect(guest.session.getAccount().status).toBe("device");
      expect(guest.session.restorePassport(await read(text))).toBe("restored");
      expect(guest.holes()).toBe(4);
      expect(guest.session.restoreBlocked()).toBe("has-progress");
    } finally {
      vi.doUnmock("@/lib/data-mode");
    }
  });

  it("says a newer build's save is on the device, and takes nothing", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    await guest.session.connectAccount(null);
    const stored = { ...guest.save.emptySave("newerdevice"), format: guest.save.SAVE_FORMAT + 1 };
    globalThis.window.localStorage.setItem(guest.store.SAVE_KEY, JSON.stringify(stored));
    guest.fire("storage", { key: guest.store.SAVE_KEY, newValue: JSON.stringify(stored) });
    const before = everything();
    const outcome = guest.session.restorePassport(await read(text));
    expect(outcome).toBe("newer");
    expect(everything()).toBe(before);
  });

  // The same review's passports that pass every check on what a passport holds: within its dates and its size, each
  // pushed out part of an account it was merged into. None reaches one now.
  it("cannot push anything out of an account, even one that passes every check", async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const passing = {
      "sixty plaques and a hundred and fifty results dated tomorrow": (save) => {
        save.results = Object.fromEntries(Array.from({ length: 150 }, (_, n) => [`FAKE-${n}`, { best: 1, par: 3, day: tomorrow, mode: "daily" }]));
        save.aces = Array.from({ length: 60 }, (_, n) => ({ key: `FAKE-${n}`, mode: "daily", day: tomorrow, par: 3, title: "Kev is a cheat" }));
      },
      "every daily bonus up to tomorrow taken at one coin": (save) => {
        const month = tomorrow.slice(0, 7);
        save.claim_days = { [`daily:${month}`]: Array.from({ length: 31 }, (_, slot) => (slot + 1 <= Number(tomorrow.slice(8)) ? 1 : 0)) };
      },
      "a hundred blocks that have each finished today's holes": (save) => {
        for (let n = 0; n < 95; n++) save.devices[`busy${n}`] = { seq: 1, holes: 1, played: { day: new Date().toISOString().slice(0, 10), keys: ["abc", "abd", "abe"] } };
      },
    };
    for (const [what, change] of Object.entries(passing)) {
      db.tables = {};
      const text = await crafted(change);
      await accountWithProgress("kev");
      const account = () => JSON.parse(rows("PlayerProfile").find((row) => row.created_by_id === "kev").save_json);
      const before = account();
      db.user = null;
      const guest = await device();
      await guest.session.connectAccount(null);
      const outcome = guest.session.restorePassport(await read(text));
      expect(["restored", "refused"], what).toContain(outcome);
      await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
      expect(await guest.session.importGuestProgress(), what).toBe(false);
      await guest.session.saveToAccountNow();
      const after = account();
      for (const field of ["devices", "days", "results", "aces", "claim_days", "purchases", "refunds", "weekly_seeds"]) expect(after[field], `${what}: ${field}`).toEqual(before[field]);
      expect(guest.holes(), what).toBe(4);
    }
  });

  it("is never taken by an account: a signed-in player's passport and account are left exactly as they were", async () => {
    const { text, link } = await fileFrom("sam");
    const { passportFromLinkCode } = await import("@/lib/passport-file");
    const kev = await device();
    await kev.session.connectAccount(as("kev"));
    kev.play(1, Date.parse("2026-11-10T12:00:00Z"));
    await kev.session.saveToAccountNow();
    const before = everything();
    expect(kev.session.restoreBlocked()).toBe("signed-in");
    expect(kev.session.restorePassport(await read(text))).toBe("signed-in");
    expect(kev.session.restorePassport(await passportFromLinkCode(link))).toBe("signed-in");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(everything()).toBe(before);
    // Their own file on their own device is no different: the account already has it.
    const { text: own } = await fileFrom("kev");
    db.user = { id: "kev", role: "user" };
    kev.use();
    expect(kev.session.restorePassport(await read(own))).toBe("signed-in");
  });

  it("is not taken while a sign-in is under way, even one that has not reached the account yet", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    const data = await import("@/lib/player-data");
    const spy = vi.spyOn(data, "ownProfiles").mockRejectedValue(new Error("offline"));
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    spy.mockRestore();
    expect(guest.session.getAccount().status).toBe("offline");
    expect(guest.store.getSave().owner).toBe("");
    const before = everything();
    expect(guest.session.restorePassport(await read(text))).toBe("signed-in");
    expect(everything()).toBe(before);
  });

  it("is not taken by a device whose own passport has been played on, whatever the play was", async () => {
    const { text } = await fileFrom("sam");
    const { recordResult } = await import("@/lib/world-progress");
    const plays = {
      "a hole": (tab) => tab.play(1, Date.parse("2026-11-10T12:00:00Z")),
      "a star on the map": (tab) => tab.world.saveWorldProgress(recordResult(tab.world.getWorldProgress(), "fondant-hills:1", 1, 2, 3).progress),
      "a lost ball": (tab) => tab.balls.raiseBallTotal(1),
      "a new name": (tab) => tab.store.updateSave((save) => ({ ...save, name: [1, 2], name_at: Date.parse("2026-11-10T12:00:00Z") })),
    };
    for (const [what, play] of Object.entries(plays)) {
      const guest = await device();
      await guest.session.connectAccount(null);
      play(guest);
      const before = everything();
      expect(guest.session.restoreBlocked(), what).toBe("has-progress");
      expect(guest.session.restorePassport(await read(text)), what).toBe("has-progress");
      expect(everything(), what).toBe(before);
    }
  });

  it("is taken again after the player deletes the device's data: that is their way to swap passports", async () => {
    const { text } = await fileFrom("sam");
    const guest = await device();
    await guest.session.connectAccount(null);
    guest.play(2, Date.parse("2026-11-10T12:00:00Z"));
    expect(guest.session.restorePassport(await read(text))).toBe("has-progress");
    await guest.session.deleteMyData(() => {});
    expect(guest.session.restorePassport(await read(text))).toBe("restored");
    expect(guest.holes()).toBe(4);
    // And once more: deleting clears the mark a restore leaves, with everything else.
    expect(guest.session.restoreBlocked()).toBe("has-progress");
    await guest.session.deleteMyData(() => {});
    expect(guest.kept()).toEqual([]);
    expect(guest.session.restoreBlocked()).toBe("");
  });

  it("is not taken by a device with a guest passport set aside on it: that one comes back first", async () => {
    const { text } = await fileFrom("sam");
    await accountWithProgress("kev");
    const first = await device();
    first.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await first.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    const aside = globalThis.window.localStorage.getItem("puttlandia_guest_v1");
    expect(aside).not.toBeNull();
    // All that is left on a device is the passport set aside (the sign-in ended and its own passport went with it).
    db.user = null;
    const guest = await device();
    globalThis.window.localStorage.setItem("puttlandia_guest_v1", aside);
    await guest.session.connectAccount(null);
    // It comes back as the device's own the moment the page knows nobody is signed in, so the device has progress.
    expect(guest.holes()).toBe(2);
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).toBeNull();
    const before = everything();
    expect(guest.session.restorePassport(await read(text))).toBe("has-progress");
    expect(everything()).toBe(before);
  });

  it("never brings letters: they belong to the account that wrote them", async () => {
    const text = await crafted((save) => {
      save.letters = [{ id: "letter1", kind: "idea", text: "Tell the owner to paste this somewhere.", day: "2026-11-01", at: Date.parse("2026-11-01T12:00:00Z") }];
    });
    const passport = await read(text);
    expect(passport.save.letters).toHaveLength(1);
    const guest = await device();
    await guest.session.connectAccount(null);
    expect(guest.session.restorePassport(passport)).toBe("restored");
    expect(guest.store.getSave().letters).toEqual([]);
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(JSON.parse(rows("PlayerProfile")[0].save_json).letters).toEqual([]);
  });

  // (src/lib/passport-file.js leaves a closure request out of every passport it reads; this holds the whole path.)
  it("never files a request to close a sign-in, whatever the file says", async () => {
    const text = await crafted((save) => {
      save.closing = { day: "2026-11-01" };
      save.owner = "kev";
    });
    const guest = await device();
    await guest.session.connectAccount(null);
    expect(guest.session.restorePassport(await read(text))).toBe("restored");
    expect(guest.store.getSave().closing).toBeUndefined();
    await guest.session.connectAccount(as("kev"), { guestPolicy: "ask" });
    expect(JSON.parse(rows("PlayerProfile")[0].save_json).closing).toBeUndefined();
    // The account is as usable as ever on the next visit, and on another device.
    const next = await device();
    await next.session.connectAccount(as("kev"));
    expect(next.session.getAccount().status).toBe("synced");
    expect(next.holes()).toBe(4);
  });

  // The reviewer's table (planning doc engines-review-plan, section 10). Each of these, restored by a signed-in player on
  // main, damaged their passport and their account for good.
  const HARM = {
    "one block with a fortune spent": (save) => (save.devices.zzfake = { seq: 1, spent: 9999999 }),
    "two hundred heavy blocks": (save) => {
      for (let n = 0; n < 200; n++) save.devices[`fake${n}`] = { seq: 1, holes: 900000, spent: 0 };
    },
    "days in the year 9999": (save) => (save.days = Array.from({ length: 400 }, (_, n) => `9999-${String(1 + (n % 12)).padStart(2, "0")}-${String(1 + (n % 28)).padStart(2, "0")}`)),
    "results and aces dated 9999": (save) => {
      save.results = Object.fromEntries(Array.from({ length: 150 }, (_, n) => [`FAKE-${n}`, { best: 1, par: 3, day: "9999-12-31", mode: "daily" }]));
      save.aces = Array.from({ length: 60 }, (_, n) => ({ key: `FAKE-${n}`, mode: "daily", day: "9999-12-31", par: 3, title: "Sam is a cheat" }));
    },
    "every daily bonus slot taken at one coin": (save) => {
      save.claim_days = {};
      for (let year = 2026; year < 2031; year++) for (let month = 1; month <= 12; month++) save.claim_days[`daily:${year}-${String(month).padStart(2, "0")}`] = Array(31).fill(1);
    },
    "a name and a wardrobe changed far in the future": (save) => {
      save.name_at = 8.64e15;
      save.equip_at = 8.64e15;
    },
    "five thousand purchases at the end of time": (save) => (save.purchases = Array.from({ length: 5000 }, (_, n) => ({ key: `shop-fake-${n}`, price: 0, at: 8.64e15 }))),
    "a save swollen with long keys": (save) => {
      for (let n = 0; n < 120; n++) save.devices[`pad${n}`] = { seq: 1, holes: 1, telemetry: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [`layout-${"x".repeat(60)}-${k}`, {}])) };
    },
  };

  it("is refused when it could not have come from the game, and a guest who tried is left with nothing changed", async () => {
    for (const [what, harm] of Object.entries(HARM)) {
      const text = await crafted(harm);
      const guest = await device();
      await guest.session.connectAccount(null);
      const before = everything();
      const passport = await read(text);
      // (Some of these the reader already throws out as not a passport at all.)
      const outcome = passport ? guest.session.restorePassport(passport) : "refused";
      expect(outcome, what).toBe("refused");
      expect(everything(), what).toBe(before);
      expect(guest.holes(), what).toBe(0);
    }
  });

  it("cannot reach a player who has anything to lose: with progress or an account, every one of those is turned away unread", async () => {
    for (const [what, harm] of Object.entries(HARM)) {
      db.tables = {};
      const text = await crafted(harm);
      for (const signedIn of [true, false]) {
        const victim = await device();
        if (signedIn) await victim.session.connectAccount(as("kev"));
        else await victim.session.connectAccount(null);
        victim.play(5, Date.parse("2026-11-05T12:00:00Z"));
        if (signedIn) await victim.session.saveToAccountNow();
        const before = everything();
        const passport = await read(text);
        const outcome = passport ? victim.session.restorePassport(passport) : "refused";
        expect(["signed-in", "has-progress", "refused"], `${what}, ${signedIn ? "signed in" : "a guest"}`).toContain(outcome);
        if (passport) expect(outcome, what).toBe(signedIn ? "signed-in" : "has-progress");
        await new Promise((resolve) => setTimeout(resolve, 5));
        expect(everything(), `${what}, ${signedIn ? "signed in" : "a guest"}`).toBe(before);
        expect(victim.holes(), what).toBe(5);
        db.user = null;
      }
    }
  });

  it("takes nothing from a file made by a newer build, and says so", async () => {
    const { text } = await fileFrom("sam");
    const newer = JSON.parse(text);
    const guest = await device();
    newer.save.format = guest.save.SAVE_FORMAT + 1;
    await guest.session.connectAccount(null);
    const before = globalThis.window.localStorage.getItem(guest.store.SAVE_KEY);
    const passport = await read(JSON.stringify(newer));
    expect(passport).not.toBeNull();
    expect(guest.session.restorePassport(passport)).toBe("newer");
    expect(guest.world.getWorldProgress().pois?.["fondant-hills:0"]).toBeUndefined();
    expect(guest.balls.getLostBalls().total).toBe(0);
    expect(guest.holes()).toBe(0);
    expect(globalThis.window.localStorage.getItem(guest.store.SAVE_KEY)).toBe(before);
    // And the device is not marked as holding a restored passport: it holds none.
    expect(globalThis.window.localStorage.getItem("puttlandia_restored_v1")).toBe(null);
  });

  // The device holds the passport of a sign-in that has ended, and the page has not yet learned that nobody is signed
  // in. A restore then joined the passport about to be cleared, and went with it.
  it("waits until the page knows who is signed in", async () => {
    const { text } = await fileFrom("sam", 3);
    const old = await device();
    await old.session.connectAccount(as("kev"));
    old.play(2, Date.parse("2026-11-10T12:00:00Z"));
    await old.session.saveToAccountNow();
    // The sign-in ends elsewhere; a new page opens on the same device and is still asking who is signed in.
    db.user = null;
    const page = await reloaded(old);
    expect(page.session.getAccount().status).toBe("loading");
    const before = globalThis.window.localStorage.getItem(page.store.SAVE_KEY);
    expect(page.session.restoreBlocked()).toBe("wait");
    expect(page.session.restorePassport(await read(text))).toBe("wait");
    expect(globalThis.window.localStorage.getItem(page.store.SAVE_KEY)).toBe(before);
    // Now it knows: the ended sign-in's passport is cleared, and the restore, tried again, stays.
    await page.session.connectAccount(null);
    expect(page.holes()).toBe(0);
    expect(page.session.restorePassport(await read(text))).toBe("restored");
    await page.session.connectAccount(null);
    expect(page.holes()).toBe(3);
    expect(page.store.getSave().owner).toBe("");
  });

  it("does nothing from a tab another tab has left behind", async () => {
    const { text } = await fileFrom("sam", 2);
    const guest = await device();
    await guest.session.connectAccount(null);
    guest.use();
    const shared = globalThis.window.localStorage;
    // Another tab signs in: the passport stored now is Quinn's.
    const quinn = await device();
    globalThis.window.localStorage = shared;
    await quinn.session.connectAccount(as("quinn"), { guestPolicy: "ask" });
    const before = shared.getItem(guest.store.SAVE_KEY);
    guest.use();
    globalThis.window.localStorage = shared;
    expect(guest.session.restorePassport(await read(text))).toBe("elsewhere");
    expect(shared.getItem(guest.store.SAVE_KEY)).toBe(before);
    expect(guest.session.getAccount().status).toBe("elsewhere");
    expect(guest.session.restoreBlocked()).toBe("elsewhere");
  });
});

describe("two tabs on one device", () => {
  it("never write over each other's coins, spending or purchases", async () => {
    const tabA = await device();
    tabA.play(1);
    const shared = globalThis.window.localStorage;
    const tabB = await device();
    globalThis.window.localStorage = shared;
    tabA.store.updateSave((s) => tabA.save.withSpent(s, 500));
    tabB.play(2);
    tabB.store.updateSave((s) => tabB.save.withPurchase(s, { key: "shop-2026-12-1", price: 1000 }, Date.parse("2026-12-03T12:00:00Z")));
    tabA.play(1);
    const stored = tabA.save.sanitizeSave(JSON.parse(shared.getItem(tabA.store.SAVE_KEY)));
    const block = stored.devices[stored.device];
    expect(block.holes).toBe(4);
    expect(block.spent).toBe(500);
    expect(stored.purchases.map((row) => row.key)).toEqual(["shop-2026-12-1"]);
  });
});

// A copy of the game older than the save it finds must never write it: it would drop the fields it does not know and
// win later merges (docs/economy.md, section 6.1). Phase 1 of docs/economy-build.md.
describe("a save from a newer build of the game", () => {
  const newer = (save) => ({ ...save.emptySave("newerdevice"), format: save.SAVE_FORMAT + 1, purchases: [{ key: "shop-2026-12-1", price: 1000, at: 1 }] });

  it("is read on this device but never written over, however the page carries on", async () => {
    const phone = await device();
    const text = JSON.stringify(newer(phone.save));
    globalThis.window.localStorage.setItem(phone.store.SAVE_KEY, text);
    const fresh = await device();
    fresh.use();
    globalThis.window.localStorage.setItem(fresh.store.SAVE_KEY, text);
    expect(fresh.store.getSave().format).toBe(fresh.save.SAVE_FORMAT + 1);
    expect(fresh.store.saveIsFrozen()).toBe(true);
    fresh.play(2);
    fresh.store.replaceSave(fresh.save.emptySave("other"));
    fresh.store.resetSave();
    expect(globalThis.window.localStorage.getItem(fresh.store.SAVE_KEY)).toBe(text);
    expect(fresh.holes()).toBe(0);
  });

  it("stops this page saving when another tab saves from a newer build", async () => {
    const phone = await device();
    phone.play(1);
    expect(phone.store.saveIsFrozen()).toBe(false);
    const text = JSON.stringify(newer(phone.save));
    globalThis.window.localStorage.setItem(phone.store.SAVE_KEY, text);
    phone.play(1);
    expect(phone.store.saveIsFrozen()).toBe(true);
    expect(globalThis.window.localStorage.getItem(phone.store.SAVE_KEY)).toBe(text);
  });

  it("stops this page saving when a newer passport file or link is brought in", async () => {
    const phone = await device();
    phone.play(1);
    const before = globalThis.window.localStorage.getItem(phone.store.SAVE_KEY);
    phone.store.mergeIntoSave(newer(phone.save));
    expect(phone.store.saveIsFrozen()).toBe(true);
    expect(globalThis.window.localStorage.getItem(phone.store.SAVE_KEY)).toBe(before);
  });

  it("leaves the account's newer copy as it is, at sign-in and on every later save", async () => {
    await accountWithProgress("sam");
    const row = rows("PlayerProfile")[0];
    const phone = await device();
    row.save_json = JSON.stringify({ ...JSON.parse(row.save_json), format: phone.save.SAVE_FORMAT + 1, purchases: [{ key: "shop-2026-12-1", price: 1000, at: 1 }] });
    const text = row.save_json;
    phone.play(2);
    await phone.session.connectAccount(as("sam"));
    expect(phone.session.getAccount().status).toBe("newer");
    expect(rows("PlayerProfile")[0].save_json).toBe(text);
    phone.play(1);
    await phone.session.saveToAccountNow();
    expect(rows("PlayerProfile")[0].save_json).toBe(text);
  });

  it("stops the next account save when the account gains a newer copy while signed in", async () => {
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    expect(phone.session.getAccount().status).toBe("synced");
    const row = rows("PlayerProfile")[0];
    row.save_json = JSON.stringify({ ...JSON.parse(row.save_json), format: phone.save.SAVE_FORMAT + 1 });
    const text = row.save_json;
    phone.play(1);
    await phone.session.saveToAccountNow();
    expect(phone.session.getAccount().status).toBe("newer");
    expect(rows("PlayerProfile")[0].save_json).toBe(text);
    expect(phone.store.saveIsFrozen()).toBe(true);
  });

  it("signs out without touching this device when the account turns out to hold a newer copy", async () => {
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    const row = rows("PlayerProfile")[0];
    row.save_json = JSON.stringify({ ...JSON.parse(row.save_json), format: phone.save.SAVE_FORMAT + 1 });
    const before = Object.fromEntries(phone.kept().map((key) => [key, globalThis.window.localStorage.getItem(key)]));
    let loggedOut = false;
    const result = await phone.session.signOut(() => {
      loggedOut = true;
    });
    expect(result.unsaved).toBe(false);
    expect(loggedOut).toBe(true);
    expect(phone.session.getAccount().status).toBe("newer");
    for (const [key, value] of Object.entries(before)) expect(globalThis.window.localStorage.getItem(key)).toBe(value);
  });

  it("leaves a guest set aside by a newer build exactly as it is", async () => {
    const phone = await device();
    phone.play(1);
    const file = { kind: "puttlandia-passport", v: 1, saved_at: new Date().toISOString(), save: newer(phone.save), world: {}, balls: 0, dismissedBy: [], extras: { car: "", holes: [] } };
    const text = JSON.stringify(file);
    globalThis.window.localStorage.setItem("puttlandia_guest_v1", text);
    await phone.session.connectAccount(as("sam"), { guestPolicy: "ask" });
    phone.session.dismissGuestProgress();
    await phone.session.signOut(() => {});
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).toBe(text);
    expect(phone.store.saveIsFrozen()).toBe(true);
  });

  it("stops at once when another tab saves a newer save, before this one writes again", async () => {
    const phone = await device();
    phone.play(1);
    const text = JSON.stringify(newer(phone.save));
    phone.fire("storage", { key: phone.store.SAVE_KEY, newValue: text });
    expect(phone.store.saveIsFrozen()).toBe(true);
    phone.fire("storage", { key: "something_else", newValue: text });
  });

  it("reads this device's save again right before writing the account", async () => {
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    const sent = rows("PlayerProfile")[0].save_json;
    // Another tab (no event reached this one) saved from a newer build; nothing new to merge here.
    globalThis.window.localStorage.setItem(phone.store.SAVE_KEY, JSON.stringify(newer(phone.save)));
    await phone.session.saveToAccountNow();
    expect(phone.session.getAccount().status).toBe("newer");
    expect(rows("PlayerProfile")[0].save_json).toBe(sent);
  });

  it("leaves held rounds from a newer build as they are, and writes nothing", async () => {
    await accountWithProgress("sam");
    const sent = rows("PlayerProfile")[0].save_json;
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    const file = { kind: "puttlandia-passport", v: 1, saved_at: new Date().toISOString(), save: { ...newer(phone.save), owner: "sam" }, world: {}, balls: 0 };
    const held = JSON.stringify({ owner: "sam", file });
    globalThis.window.localStorage.setItem("puttlandia_held_v1", held);
    const later = await device();
    later.use();
    globalThis.window.localStorage.setItem("puttlandia_held_v1", held);
    await later.session.connectAccount(as("sam"));
    expect(later.session.getAccount().status).toBe("newer");
    expect(globalThis.window.localStorage.getItem("puttlandia_held_v1")).toBe(held);
    expect(rows("PlayerProfile")[0].save_json).not.toContain(`"format":${later.save.SAVE_FORMAT + 1}`);
    expect(sent).toBeTruthy();
  });

  it("keeps an ordinary parked guest untouched while frozen for another reason", async () => {
    const phone = await device();
    phone.play(1);
    phone.session.connectAccount(null);
    const file = { kind: "puttlandia-passport", v: 1, saved_at: new Date().toISOString(), save: { ...phone.save.emptySave("guestdevice"), owner: "" }, world: {}, balls: 3, dismissedBy: [], extras: { car: "", holes: [] } };
    const text = JSON.stringify(file);
    globalThis.window.localStorage.setItem("puttlandia_guest_v1", text);
    globalThis.window.localStorage.setItem(phone.store.SAVE_KEY, JSON.stringify(newer(phone.save)));
    phone.play(1);
    expect(phone.store.saveIsFrozen()).toBe(true);
    phone.session.dismissGuestProgress();
    await phone.session.signOut(() => {});
    expect(globalThis.window.localStorage.getItem("puttlandia_guest_v1")).toBe(text);
  });

  it("does not clear this device's newer copy when the sign-in ends", async () => {
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    const text = JSON.stringify({ ...JSON.parse(globalThis.window.localStorage.getItem(phone.store.SAVE_KEY)), format: phone.save.SAVE_FORMAT + 1 });
    globalThis.window.localStorage.setItem(phone.store.SAVE_KEY, text);
    phone.play(1);
    await phone.session.connectAccount(null);
    expect(globalThis.window.localStorage.getItem(phone.store.SAVE_KEY)).toBe(text);
  });
});

// The chosen citizen follows the passport (owner, 2026-11-20). Before format 8 it was one browser's setting, so the
// Base44 preview and the game's own address each kept their own.
describe("the chosen citizen", () => {
  it("follows the player to another device, and the later choice wins", async () => {
    const phone = await device();
    phone.play(1);
    phone.store.chooseCitizen("villager-40255c");
    expect(phone.settings.getSettings().citizen).toBe("villager-40255c");
    await phone.session.connectAccount(as("sam"));

    const laptop = await device();
    await laptop.session.connectAccount(as("sam"));
    expect(laptop.store.getSave().citizen).toBe("villager-40255c");
    expect(laptop.settings.getSettings().citizen).toBe("villager-40255c");

    laptop.store.chooseCitizen("merchant-6f606b");
    await laptop.session.saveToAccountNow();
    phone.use();
    await phone.session.saveToAccountNow();
    expect(phone.store.getSave().citizen).toBe("merchant-6f606b");
    expect(phone.settings.getSettings().citizen).toBe("merchant-6f606b");
  });

  it("takes a browser's old setting once, as the oldest choice, for a passport someone played or signed in with", async () => {
    const load = async (owner) => {
      vi.resetModules();
      const ls = storage();
      globalThis.window = { localStorage: ls, sessionStorage: storage(), addEventListener() {}, location: { origin: "https://puttlandia.test" } };
      globalThis.document = { addEventListener() {}, visibilityState: "visible", documentElement: { classList: { toggle() {} } } };
      const { emptySave } = await import("@/lib/save");
      const old = { ...emptySave("old-device"), owner, format: 7 };
      delete old.citizen;
      delete old.citizen_at;
      ls.setItem("puttlandia_save_v1", JSON.stringify(old));
      ls.setItem("puttlandia_settings_v1", JSON.stringify({ citizen: "tradesman-1707b9" }));
      const store = await import("@/lib/player-store");
      const settings = await import("@/lib/settings");
      return { save: store.getSave(), stored: JSON.parse(ls.getItem("puttlandia_save_v1")), setting: settings.getSettings().citizen };
    };
    const signedIn = await load("sam");
    expect(signedIn.save).toMatchObject({ citizen: "tradesman-1707b9", citizen_at: 1 });
    expect(signedIn.stored.citizen_at).toBe(1);
    // The unplayed guest passport an older build left after a sign-out does not take the last player's citizen.
    const leftBehind = await load("");
    expect(leftBehind.save).toMatchObject({ citizen: "", citizen_at: 0 });
    expect(leftBehind.setting).toBe("");
  });

  it("a pick made on a new device before signing in goes to the account, exactly as a name chosen there does", async () => {
    // Owner, 2026-11-20: the citizen behaves as the name does, for consistency.
    await accountWithProgress("sam");
    const phone = await device();
    phone.store.chooseCitizen("merchant-6f606b");
    phone.store.updateSave((s) => phone.save.withName(s, [3, 4]));
    await phone.session.connectAccount(as("sam"));
    const stored = JSON.parse(rows("PlayerProfile")[0].save_json);
    expect({ citizen: stored.citizen, name: stored.name }).toEqual({ citizen: "merchant-6f606b", name: [3, 4] });
    expect(phone.session.getAccount().guestOffer).toBeNull();

    // And a citizen alone is handled as a name alone.
    const named = await device();
    named.store.updateSave((s) => named.save.withName(s, [5, 6]));
    await named.session.connectAccount(as("sam"));
    const picked = await device();
    picked.store.chooseCitizen("tradesman-1707b9");
    await picked.session.connectAccount(as("sam"));
    const after = JSON.parse(rows("PlayerProfile")[0].save_json);
    expect({ citizen: after.citizen, name: after.name }).toEqual({ citizen: "tradesman-1707b9", name: [5, 6] });
    expect(picked.session.getAccount().guestOffer).toEqual(named.session.getAccount().guestOffer);
  });

  it("a fresh guest passport after signing out has no citizen, and the settings follow it", async () => {
    const phone = await device();
    phone.play(1);
    phone.store.chooseCitizen("villager-40255c");
    await phone.session.connectAccount(as("sam"));
    await phone.session.signOut(() => {}, { force: true });
    expect(phone.store.getSave().citizen).toBe("");
    expect(phone.settings.getSettings().citizen).toBe("");
  });
});

// The account's small copy of the newest ace's picture (base44/entities/AcePhoto.jsonc; owner, 2026-11-20).
describe("the ace's picture in the account", () => {
  const IMAGE = `data:image/jpeg;base64,${"A".repeat(400)}`;

  it("keeps one row per player, readable only by them, and cleans what it reads", async () => {
    const phone = await device();
    const data = await import("@/lib/player-data");
    as("sam");
    await data.putAcePhoto("sam", { key: "DAILY-2026-11-20", image: IMAGE, at: 5 });
    await data.putAcePhoto("sam", { key: "DAILY-2026-11-21", image: IMAGE, at: 6 });
    expect(rows("AcePhoto")).toHaveLength(1);
    expect(data.readAcePhotoRow(rows("AcePhoto")[0])).toMatchObject({ key: "DAILY-2026-11-21", at: 6 });
    as("kev");
    expect(await data.ownAcePhotos("sam")).toHaveLength(0);
    for (const image of ["data:image/png;base64,AAAA", "javascript:alert(1)", `data:image/jpeg;base64,${"A".repeat(data.ACE_PHOTO_MAX_CHARS)}`, 7])
      expect(data.readAcePhotoRow({ ace_key: "DAILY-2026-11-20", image })).toBeNull();
    expect(data.readAcePhotoRow({ ace_key: "bad key!", image: IMAGE })).toBeNull();
    // Nothing that is not a small JPEG is ever written.
    as("sam");
    await data.putAcePhoto("sam", { key: "DAILY-2026-11-22", image: "data:text/html;base64,AAAA", at: 7 });
    expect(data.readAcePhotoRow(rows("AcePhoto")[0]).key).toBe("DAILY-2026-11-21");
    void phone;
  });

  it("goes with Delete my data, and with closing the sign-in", async () => {
    const phone = await device();
    phone.play(1);
    await phone.session.connectAccount(as("sam"));
    const data = await import("@/lib/player-data");
    await data.putAcePhoto("sam", { key: "DAILY-2026-11-20", image: IMAGE, at: 5 });
    await phone.session.deleteMyData(() => {});
    expect(rows("AcePhoto")).toHaveLength(0);

    const laptop = await device();
    laptop.play(1);
    await laptop.session.connectAccount(as("kev"));
    await data.putAcePhoto("kev", { key: "DAILY-2026-11-20", image: IMAGE, at: 5 });
    await laptop.session.closeMySignIn(() => {});
    expect(rows("AcePhoto").filter((row) => row.created_by_id === "kev")).toHaveLength(0);
  });
});

describe("the ace's picture, kept in step", () => {
  const ACE_AT = Date.parse("2026-11-20T18:00:00Z");
  const ace = (dev, at = ACE_AT) => {
    const seed = `DAILY-${dev.save.dayKey(at)}`;
    dev.store.updateSave((s) => dev.save.recordRound(s, { mode: "daily", seed, strokes: 1, par: 3 }, at).save);
    return seed;
  };
  const settle = async (dev) => {
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => realSetTimeout(r, 0));
      const run = dev.session.syncAcePhoto();
      if (run) await run;
    }
  };

  it("goes up from the device that took it, and down to the player's other device", async () => {
    const phone = await device();
    const key = ace(phone);
    await phone.session.connectAccount(as("sam"));
    await settle(phone);
    // The picture arrives after the round and the save: it still goes up.
    const photo = await import("@/lib/ace-photo");
    await photo.keepAcePhoto(key, new Blob(["x"], { type: "image/jpeg" }), ACE_AT + 2000);
    await settle(phone);
    expect(rows("AcePhoto")).toHaveLength(1);
    expect(rows("AcePhoto")[0]).toMatchObject({ ace_key: key, taken_at: ACE_AT, created_by_id: "sam" });

    const laptop = await device();
    await laptop.session.connectAccount(as("sam"));
    await settle(laptop);
    const laptopPhoto = await import("@/lib/ace-photo");
    expect(await laptopPhoto.acePhoto(key)).toBeInstanceOf(Blob);
    expect(rows("AcePhoto")).toHaveLength(1);
  });

  it("never sends an older ace's picture over a newer one", async () => {
    const phone = await device();
    const key = ace(phone);
    await phone.session.connectAccount(as("sam"));
    const photo = await import("@/lib/ace-photo");
    // A newer ace's picture is already in the account, from another device.
    await (await import("@/lib/player-data")).putAcePhoto("sam", { key: "DAILY-2026-11-25", image: `data:image/jpeg;base64,${"C".repeat(100)}`, at: ACE_AT + 5 * 86400000 });
    await photo.keepAcePhoto(key, new Blob(["x"], { type: "image/jpeg" }), ACE_AT + 2000);
    await settle(phone);
    expect(rows("AcePhoto")).toHaveLength(1);
    expect(rows("AcePhoto")[0].ace_key).toBe("DAILY-2026-11-25");
  });

  it("fetches a picture once, not over and over, in a browser that cannot keep pictures", async () => {
    const phone = await device();
    const key = ace(phone);
    await phone.session.connectAccount(as("sam"));
    await (await import("@/lib/ace-photo")).keepAcePhoto(key, new Blob(["x"], { type: "image/jpeg" }), ACE_AT + 2000);
    await settle(phone);
    expect(rows("AcePhoto")).toHaveLength(1);

    const laptop = await device();
    globalThis.__aceStoreBroken = true;
    try {
      await laptop.session.connectAccount(as("sam"));
      await settle(laptop);
      const before = db.filters.AcePhoto;
      for (let i = 0; i < 5; i++) {
        laptop.play(1, Date.parse("2026-11-21T12:00:00Z") + i * 86400000);
        await laptop.session.saveToAccountNow();
        await settle(laptop);
      }
      // Settled for this ace: five more saves ask the account about the picture no more.
      expect(db.filters.AcePhoto - before).toBe(0);
      expect(await (await import("@/lib/ace-photo")).acePhoto(key)).toBeNull();
    } finally {
      globalThis.__aceStoreBroken = false;
    }
  });

  it("does not put a picture back after the passport was deleted on another device", async () => {
    const phone = await device();
    const key = ace(phone);
    await phone.session.connectAccount(as("sam"));
    const laptop = await device();
    await laptop.session.connectAccount(as("sam"));
    // The laptop deletes everything; the phone's picture only now comes out of the parade.
    await laptop.session.deleteMyData(() => {});
    phone.use();
    as("sam");
    await (await import("@/lib/ace-photo")).keepAcePhoto(key, new Blob(["x"], { type: "image/jpeg" }), ACE_AT + 2000);
    await settle(phone);
    expect(rows("AcePhoto")).toHaveLength(0);
  });

  it("trusts the row showing the newest ace when there are two", async () => {
    await device();
    const data = await import("@/lib/player-data");
    const img = (c) => `data:image/jpeg;base64,${c.repeat(100)}`;
    expect(data.newestAcePhoto([{ ace_key: "DAILY-2026-11-25", image: img("C"), taken_at: 9 }, { ace_key: "DAILY-2026-11-20", image: img("D"), taken_at: 3 }]).key).toBe("DAILY-2026-11-25");
    expect(data.newestAcePhoto([{ ace_key: "DAILY-2026-11-20", image: img("D"), taken_at: 3 }, { ace_key: "DAILY-2026-11-25", image: img("C"), taken_at: 9 }]).key).toBe("DAILY-2026-11-25");
    expect(data.newestAcePhoto([{ ace_key: "x y", image: img("C"), taken_at: 9 }])).toBeNull();
  });

  it("a delete that cannot reach the picture table fails, unless the table is not there at all", async () => {
    await device();
    const data = await import("@/lib/player-data");
    as("sam");
    try {
      db.failFilter = { AcePhoto: Object.assign(new Error("Entity AcePhoto: Unknown error"), { status: 500 }) };
      await expect(data.deleteAcePhotos("sam")).rejects.toThrow();
      db.failFilter = { AcePhoto: Object.assign(new Error("not found"), { status: 404 }) };
      await expect(data.deleteAcePhotos("sam")).resolves.toBeUndefined();
    } finally {
      db.failFilter = null;
    }
  });

  it("goes up as the player signs out, before the device forgets it", async () => {
    const phone = await device();
    const key = ace(phone);
    await phone.session.connectAccount(as("sam"));
    await settle(phone);
    // Kept, and signed out before any later save could send it.
    globalThis.__aceHoldNotice = true;
    await (await import("@/lib/ace-photo")).keepAcePhoto(key, new Blob(["x"], { type: "image/jpeg" }), ACE_AT + 2000);
    globalThis.__aceHoldNotice = false;
    expect(rows("AcePhoto")).toHaveLength(0);
    await phone.session.signOut(() => {}, { force: true });
    expect(rows("AcePhoto")).toHaveLength(1);
    expect(rows("AcePhoto")[0]).toMatchObject({ ace_key: key, created_by_id: "sam" });
  });

  it("leaves nothing behind after Delete my data, even with a picture on its way", async () => {
    const phone = await device();
    const key = ace(phone);
    await phone.session.connectAccount(as("sam"));
    const photo = await import("@/lib/ace-photo");
    await photo.keepAcePhoto(key, new Blob(["x"], { type: "image/jpeg" }), ACE_AT + 2000);
    // Delete while the sync it started is still under way.
    await phone.session.deleteMyData(() => {});
    await settle(phone);
    expect(rows("AcePhoto")).toHaveLength(0);
  });
});
