// The first-time intro (src/lib/intro.js, docs/intro.md): who is shown it uninvited and that it is once only, that
// every way out of it goes on, the table of cards, and the two files with their budget.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COVER_LOSS,
  INTRO_ASPECT,
  INTRO_BUDGET_BYTES,
  INTRO_CARDS,
  INTRO_FILES,
  INTRO_HOST,
  introSrc,
  INTRO_SECONDS,
  LOAD_LIMIT_MS,
  STALL_LIMIT_MS,
  blessFilm,
  cardsAt,
  createFilmWatch,
  introAhead,
  introFit,
  introSettled,
  introShape,
  STAMP_LIMIT,
  filmBox,
  stampRoom,
  introWay,
  spokenAt,
  startFilm,
  warmFilm,
} from "@/lib/intro";
import { DEVICE_STORES } from "@/lib/device-stores";
import { actRoute, firstRoundState, interludeBeats } from "@/lib/first-round";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { TRANSLATIONS } from "@/lib/strings";

const en = TRANSLATIONS.en;
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const file = (src) => new URL(`../public${src}`, import.meta.url);

// The first round as it stands for a player (src/lib/first-round.js), and what the menu makes of it.
const round = (holes, progress = emptyProgress()) => firstRoundState({ holes, results: {}, progress });
const awaited = (state) => Boolean(state.active && state.nextAct === 2);
const TWO = "fondant-hills:2";

describe("who is shown the intro uninvited", () => {
  it("is a new citizen in the first round's interlude: the film first, then the drive card", () => {
    expect(introWay({ introSeen: false, calm: false })).toBe("play");
    expect(interludeBeats({ film: introWay({ introSeen: false, calm: false }) === "play" })).toEqual(["film", "drive"]);
    // The interlude is on the way to Act II only, and only the first round's own players are ever sent by it.
    expect(actRoute(2).search).toMatchObject({ interlude: 1 });
    expect(actRoute(3).search.interlude).toBeUndefined();
    const interlude = read("src/components/game/play/FirstRoundInterlude.jsx");
    expect(interlude).toMatch(/const FILM = IntroInterlude;/);
    expect(interlude).toMatch(/interludeBeats\(\{ film: way === "play" \}\)/);
  });

  it("is once only: a device that has shown it gets the drive card alone", () => {
    expect(introWay({ introSeen: true, calm: false })).toBe("none");
    expect(introWay({ introSeen: true, calm: true })).toBe("none");
    expect(interludeBeats({ film: introWay({ introSeen: true, calm: false }) === "play" })).toEqual(["drive"]);
  });

  it("never plays by itself under Calm camera or reduced motion: the drive card offers it, and goes on by itself", () => {
    expect(introWay({ introSeen: false, calm: true })).toBe("offer");
    expect(interludeBeats({ film: introWay({ introSeen: false, calm: true }) === "play" })).toEqual(["drive"]);
    const interlude = read("src/components/game/play/FirstRoundInterlude.jsx");
    expect(interlude).toMatch(/onWatch=\{way === "offer" \? watch : null\}/);
    // The card still carries on by its own clock with the offer showing, only later.
    expect(interlude).toMatch(/setTimeout\(finish, onWatch \? DRIVE_CARD_MS \* 2 : DRIVE_CARD_MS\)/);
    expect(interlude).toMatch(/data-testid="drive-intro"/);
    // And the tap that leads to the interlude starts nothing.
    // It reads Calm camera for itself as well, since a screen's own copy is not yet true while a loaded page comes to life.
    const host = read("src/components/game/intro/IntroHost.jsx");
    expect(host).toMatch(/if \(calm \|\| calmNow\(\) \|\| introSeenNow\(\)\) return false;/);
    expect(host).toMatch(/return Boolean\(getSettings\(\)\.calmCamera\) \|\| Boolean\(window\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)\?\.matches\);/);
    // Taking the offer is remembered with the film, so a screen drawn afresh under it still goes straight on after.
    expect(interlude).toMatch(/useState\(\(\) => introInvited\(\)\)/);
  });

  it("is only for a new citizen on the way to Act II, and never a passport from a file or a link", () => {
    const interlude = read("src/components/game/play/FirstRoundInterlude.jsx");
    expect(interlude).toMatch(/setWay\(round\.active && round\.nextAct === 2 \? introWay\(\{ introSeen: introSeenNow\(\), calm: calm \|\| calmNow\(\) \}\) : "none"\);/);
    const host = read("src/components/game/intro/IntroHost.jsx");
    expect(host).toMatch(/if \(passportFromOutside\(\)\) \{\s*markIntroSeen\(\);\s*return false;/);
  });

  it("plays a film already begun in the tap that led to the interlude, whatever else is true", () => {
    // The tap notes it as shown and starts it; the interlude must then show that film, not decide again.
    expect(introWay({ introSeen: true, calm: false, started: true })).toBe("play");
    expect(introWay({ introSeen: true, calm: true, started: true })).toBe("play");
  });

  it("is settled, unshown, on a device with a player who is past it", () => {
    const base = { loaded: true, introSeen: false };
    // A returning player: holes, and no first round under way.
    const old = round(40, recordResult(emptyProgress(), "windmill-canton:1", 1, 2, 2).progress);
    expect(old.active).toBe(false);
    expect(introSettled({ ...base, holesPlayed: 40, awaited: awaited(old) })).toBe(true);
    // The first round finished, or Act II played and Act III next: the interlude is behind them.
    const three = round(2, recordResult(emptyProgress(), TWO, 1, 2, 2).progress);
    expect(three).toMatchObject({ active: true, nextAct: 3 });
    expect(introSettled({ ...base, holesPlayed: 2, awaited: awaited(three) })).toBe(true);
    // A passport from a file or a link, whatever it holds.
    expect(introSettled({ ...base, holesPlayed: 0, restored: true })).toBe(true);
    expect(introSettled({ ...base, holesPlayed: 1, awaited: true, restored: true })).toBe(true);
  });

  it("is not settled for a new visitor, or for a new citizen at the menu between Act I and Act II", () => {
    const base = { loaded: true, introSeen: false };
    expect(introSettled({ ...base, holesPlayed: 0 })).toBe(false);
    // They closed the papers and came back to the menu: the film is still ahead of them.
    const one = round(1);
    expect(one).toMatchObject({ active: true, nextAct: 2 });
    expect(introSettled({ ...base, holesPlayed: 1, awaited: awaited(one) })).toBe(false);
    expect(introSettled({ ...base, holesPlayed: 1, awaited: true, loaded: false })).toBe(false);
    expect(introSettled({ ...base, holesPlayed: 40, introSeen: true })).toBe(false);
    // The menu hands the rule the first round as it stands.
    const menu = read("src/routes/index.jsx");
    expect(menu).toMatch(/const awaited = Boolean\(firstRound\?\.active && firstRound\.nextAct === 2\);/);
    expect(menu).toMatch(/introSettled\(\{ loaded, holesPlayed: profile\.holes_played, introSeen: settings\.introSeen, awaited, restored \}\)/);
  });

  it("is fetched ahead only for a new visitor playing the entry hole who will be played it", () => {
    expect(introAhead({ holesPlayed: 0, introSeen: false, calm: false })).toBe(true);
    expect(introAhead({ holesPlayed: 3, introSeen: false, calm: false })).toBe(false);
    expect(introAhead({ holesPlayed: 0, introSeen: true, calm: false })).toBe(false);
    expect(introAhead({ holesPlayed: 0, introSeen: false, calm: true })).toBe(false);
    const play = read("src/routes/play.jsx");
    expect(play).toMatch(/const filmAhead = mode === "entry" && !practice && status === "ready" && introAhead\(/);
    // And not on data saver, a slow connection or a modest phone: those fetch it when it starts.
    expect(play).toMatch(/if \(!filmAhead \|\| !canWarm\(\)\) return undefined;/);
  });

  it("starts in each of the three ways into the interlude: the cup's papers, the square's papers, the menu's Act II key", () => {
    expect(read("src/routes/play.jsx")).toMatch(/if \(to\.search\?\.interlude === 1\) primeIntro\(\{ calm: accessibility\.reducedMotion \}\);/);
    expect(read("src/routes/town.jsx")).toMatch(/primeIntro\(\{ calm: accessibility\.reducedMotion \}\);\s*navigate\(actRoute\(2\)\);/);
    expect(read("src/routes/index.jsx")).toMatch(/if \(resume\.search\?\.interlude !== 1 \|\| event\.button !== 0[^\n]*\) return;\s*primeIntro\(\{ calm \}\);/);
    // The menu's first tap is a plain link again: nothing stands between a new visitor and their first putt.
    expect(read("src/routes/index.jsx")).toMatch(/<Link to="\/play" search=\{\{ mode: "entry" \}\} data-testid="menu-entry"/);
  });
});

describe("where 'shown' is kept", () => {
  let store;
  beforeEach(() => {
    vi.resetModules();
    store = new Map();
    vi.stubGlobal("window", { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("localStorage", globalThis.window.localStorage);
    vi.stubGlobal("document", { documentElement: { classList: { toggle() {} }, lang: "en" }, addEventListener() {}, visibilityState: "visible" });
  });
  afterEach(() => vi.unstubAllGlobals());
  const KEY = "puttlandia_settings_v1";
  const saved = () => JSON.parse(store.get(KEY));

  it("is the settings, the device's own: kept through sign-out and never carried", () => {
    const entry = DEVICE_STORES.find((row) => row.key === KEY);
    expect(entry).toMatchObject({ store: "local", signOut: "kept", carried: "none" });
    // No key of its own, and nothing in the save.
    for (const path of ["src/lib/intro.js", "src/components/game/intro/IntroFilm.jsx", "src/components/game/intro/IntroHost.jsx", "src/components/game/intro/IntroShell.jsx"]) {
      expect(read(path), path).not.toMatch(/puttlandia_|localStorage|sessionStorage|updateSave|getSave/);
    }
    expect(read("src/lib/save.js")).not.toMatch(/intro/i);
  });

  it("starts as not shown, and is marked once", async () => {
    const settings = await import("@/lib/settings");
    expect(settings.DEFAULT_SETTINGS.introSeen).toBe(false);
    expect(settings.getSettings().introSeen).toBe(false);
    settings.markIntroSeen();
    expect(settings.getSettings().introSeen).toBe(true);
    expect(saved().introSeen).toBe(true);
    const before = store.get(KEY);
    settings.markIntroSeen();
    expect(store.get(KEY)).toBe(before);
  });

  it("is still there for the next visit", async () => {
    store.set(KEY, JSON.stringify({ introSeen: true, music: false }));
    const settings = await import("@/lib/settings");
    expect(settings.getSettings()).toMatchObject({ introSeen: true, music: false });
  });

  it("writes only its own field over what is stored now, so another tab's settings are not put back", async () => {
    const settings = await import("@/lib/settings");
    expect(settings.getSettings().calmCamera).toBe(false);
    // Another tab turns Calm camera on and the music off after this one read its copy.
    store.set(KEY, JSON.stringify({ ...settings.DEFAULT_SETTINGS, calmCamera: true, music: false }));
    settings.markIntroSeen();
    expect(saved()).toMatchObject({ introSeen: true, calmCamera: true, music: false });
  });

  it("is noted when the device forgets a player (sign-out, a lapsed sign-in, another account), and only wiped by Delete my data", async () => {
    const settings = await import("@/lib/settings");
    const stores = await import("@/lib/device-stores");
    expect(settings.getSettings().introSeen).toBe(false);
    // What sign-out does, and what the session does on finding a signed-in player's save with nobody signed in.
    stores.forgetDevice();
    expect(settings.getSettings().introSeen).toBe(true);
    expect(saved().introSeen).toBe(true);
    // "Delete my data": forgetDevice, then clearDevice. Nothing of the game is left, the note included.
    globalThis.window.localStorage.length = 0;
    globalThis.window.localStorage.key = () => null;
    globalThis.window.sessionStorage = { length: 0, key: () => null, removeItem() {} };
    store.clear();
    stores.clearDevice();
    expect(settings.getSettings().introSeen).toBe(false);
  });

  it("asks what is stored now before a film starts uninvited, so a second tab does not show it again", async () => {
    const settings = await import("@/lib/settings");
    expect(settings.introSeenNow()).toBe(false);
    // Another tab shows the film.
    store.set(KEY, JSON.stringify({ ...settings.DEFAULT_SETTINGS, introSeen: true }));
    expect(settings.getSettings().introSeen).toBe(false);
    expect(settings.introSeenNow()).toBe(true);
  });

  it("reads anything that is not a yes or a no as not shown", async () => {
    store.set(KEY, JSON.stringify({ introSeen: "yes" }));
    const settings = await import("@/lib/settings");
    expect(settings.getSettings().introSeen).toBe(false);
  });

  it("holds for the visit when the device will not store anything", async () => {
    globalThis.window.localStorage.setItem = () => {
      throw new Error("blocked");
    };
    const settings = await import("@/lib/settings");
    expect(() => settings.markIntroSeen()).not.toThrow();
    expect(settings.getSettings().introSeen).toBe(true);
  });
});

describe("going on", () => {
  it("leaves a film that has not shown a frame in time", () => {
    const watch = createFilmWatch(1000);
    expect(watch.look(0, 1000 + LOAD_LIMIT_MS)).toBe(null);
    expect(watch.begun).toBe(false);
    expect(watch.look(0, 1001 + LOAD_LIMIT_MS)).toBe("slow");
  });

  it("counts the wait from the tap, not from when the player's code arrived", () => {
    // The player's code took three seconds to arrive: one more second is all the film gets.
    const watch = createFilmWatch(0);
    expect(watch.look(0, 3000)).toBe(null);
    expect(watch.look(0, LOAD_LIMIT_MS + 1)).toBe("slow");
  });

  it("leaves a film that stops arriving halfway", () => {
    const watch = createFilmWatch(0);
    expect(watch.look(0.5, 600)).toBe(null);
    expect(watch.begun).toBe(true);
    expect(watch.look(5, 5100)).toBe(null);
    expect(watch.look(5, 5100 + STALL_LIMIT_MS)).toBe(null);
    expect(watch.look(5, 5101 + STALL_LIMIT_MS)).toBe("stalled");
  });

  it("lets a film run its whole length", () => {
    const watch = createFilmWatch(0);
    for (let ms = 100; ms <= INTRO_SECONDS * 1000; ms += 100) expect(watch.look(ms / 1000, ms)).toBe(null);
  });

  it("does not count time the page was hidden", () => {
    const watch = createFilmWatch(0);
    watch.look(3, 3000);
    // Hidden for a minute (nothing looks), then back: the wait starts afresh.
    watch.resume(63000);
    expect(watch.look(3, 63000 + STALL_LIMIT_MS)).toBe(null);
    expect(watch.look(3, 63001 + STALL_LIMIT_MS)).toBe("stalled");
  });

  it("keeps both limits short", () => {
    expect(LOAD_LIMIT_MS).toBeLessThanOrEqual(5000);
    expect(STALL_LIMIT_MS).toBeLessThanOrEqual(5000);
  });

  it("does one thing for the film's end, Skip and every failure: the interlude moves on", () => {
    // The interlude gives the film one door, which takes no reason.
    const interlude = read("src/components/game/play/FirstRoundInterlude.jsx");
    expect(interlude).toMatch(/if \(beat === "film"\) return <FILM onDone=\{next\} lang=\{lang\} calm=\{calm\} \/>;/);
    // The player reports each way out through it.
    const film = read("src/components/game/intro/IntroFilm.jsx");
    for (const reason of ['finish("end")', 'finish("skip")', 'finish("error")', "finish(gone)"]) expect(film, reason).toContain(reason);
    // Its code failing to arrive is one more, and so is nothing taking the film in time.
    const host = read("src/components/game/intro/IntroHost.jsx");
    expect(host).toMatch(/return \{ default: Unfetched \};/);
    expect(host).toMatch(/useEffect\(\(\) => onDone\("error"\), \[onDone\]\)/);
    expect(host).toMatch(/if \(live === mine && !film\.adopted\) endLive\(\);\s*\}, LOAD_LIMIT_MS\)/);
    // The first round's film is on the page from the step that starts it, Skip and all, whatever the router is doing.
    expect(host).toMatch(/root\.render\(<LiveFilm film=\{film\} lang=\{settings\.lang\} \/>\);/);
    expect(host).toMatch(/<Suspense fallback=\{<IntroShell lang=\{lang\} onSkip=\{endLive\} \/>\}>\s*<IntroFilm film=\{film\} lang=\{lang\} onDone=\{endLive\} \/>/);
    // Everything waiting on it is told once it is over, however it ended; an interlude with no film moves on at once.
    expect(host).toMatch(/for \(const done of \[\.\.\.was\.waiters\]\) done\(\);/);
    expect(host).toMatch(/if \(!mine\) \{\s*after\.current\?\.\(\);/);
  });
});

// A stand-in for the browser's <video>: `play` answers as the test says.
function fakeDocument(answers) {
  const made = [];
  vi.stubGlobal("document", {
    createElement: () => {
      const video = {
        attributes: {},
        muted: false,
        volume: 1,
        plays: 0,
        setAttribute(name, value) {
          this.attributes[name] = value;
        },
        removeAttribute(name) {
          delete this.attributes[name];
          if (name === "src") this.src = "";
        },
        load() {},
        pause() {},
        remove() {},
        play() {
          const answer = answers[Math.min(this.plays, answers.length - 1)];
          this.plays += 1;
          return answer === "ok" ? Promise.resolve() : Promise.reject(Object.assign(new Error(answer), { name: answer }));
        },
      };
      made.push(video);
      return video;
    },
  });
  return made;
}

describe("starting the film inside the tap", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("plays with sound when the browser allows it, inline and with no controls of its own", async () => {
    const made = fakeDocument(["ok"]);
    const film = startFilm({ shape: "wide", sound: true, volume: 0.5 });
    // Told to play before anything is awaited: the tap is still the tap.
    expect(made[0].plays).toBe(1);
    expect(made[0].src).toBe(introSrc("wide"));
    expect(made[0].attributes).toHaveProperty("playsinline");
    expect(made[0].controls).toBe(false);
    expect(made[0].volume).toBe(0.5);
    expect(await film.started).toEqual({ ok: true, muted: false });
  });

  it("plays muted when the browser refuses sound, so the player can offer its Sound key", async () => {
    const made = fakeDocument(["NotAllowedError", "ok"]);
    const film = startFilm({ shape: "tall" });
    expect(made[0].src).toBe(introSrc("tall"));
    expect(await film.started).toEqual({ ok: true, muted: true });
    expect(made[0].muted).toBe(true);
    expect(made[0].plays).toBe(2);
  });

  it("starts muted when sound effects are off", async () => {
    const made = fakeDocument(["ok"]);
    const film = startFilm({ shape: "wide", sound: false });
    expect(made[0].muted).toBe(true);
    expect(await film.started).toEqual({ ok: true, muted: true });
  });

  it("says so, without throwing, when the film cannot play at all", async () => {
    fakeDocument(["NotSupportedError"]);
    expect(await startFilm({ shape: "wide" }).started).toEqual({ ok: false });
    fakeDocument(["NotAllowedError", "NotAllowedError"]);
    expect(await startFilm({ shape: "wide" }).started).toEqual({ ok: false });
    fakeDocument(["AbortError"]);
    expect(await startFilm({ shape: "wide" }).started).toEqual({ ok: false });
  });

  it("uses the file fetched ahead when the shape is the same, and drops it when it is not", async () => {
    const made = fakeDocument(["ok"]);
    warmFilm("wide");
    expect(made).toHaveLength(1);
    expect(made[0].plays).toBe(0);
    const film = startFilm({ shape: "wide" });
    expect(film.video).toBe(made[0]);
    const cancel = warmFilm("wide");
    startFilm({ shape: "tall" });
    expect(made).toHaveLength(3);
    expect(made[1].src).toBe("");
    // Calling off a fetch that a film has since taken over leaves that film alone.
    const again = warmFilm("tall");
    const playing = startFilm({ shape: "tall" });
    again();
    cancel();
    expect(playing.video.src).toBe(introSrc("tall"));
  });
});

describe("letting a film that starts a moment after a tap have sound", () => {
  afterEach(() => vi.unstubAllGlobals());
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("tells the film fetched ahead to play and stops it in the same breath, once", async () => {
    // Stopped by the pause: the browser allowed it.
    const made = fakeDocument(["AbortError"]);
    const cancel = warmFilm("tall");
    let pauses = 0;
    made[0].pause = () => {
      pauses += 1;
    };
    blessFilm();
    await settle();
    expect(made[0].plays).toBe(1);
    expect(pauses).toBe(1);
    blessFilm();
    blessFilm();
    await settle();
    expect(made[0].plays).toBe(1);
    cancel();
  });

  it("tries again at the next tap when the browser did not count the first as one (the end of a drag)", async () => {
    const made = fakeDocument(["NotAllowedError", "AbortError"]);
    const cancel = warmFilm("tall");
    blessFilm();
    await settle();
    blessFilm();
    await settle();
    expect(made[0].plays).toBe(2);
    blessFilm();
    await settle();
    expect(made[0].plays).toBe(2);
    cancel();
  });

  it("does nothing when no film is being fetched ahead, and the film it blessed is the one that starts", async () => {
    const made = fakeDocument(["ok"]);
    blessFilm();
    expect(made).toHaveLength(0);
    warmFilm("wide");
    blessFilm();
    const film = startFilm({ shape: "wide" });
    expect(film.video).toBe(made[0]);
    expect(await film.started).toEqual({ ok: true, muted: false });
  });
});

describe("how loud it is", () => {
  beforeEach(() => {
    vi.resetModules();
    const store = new Map();
    vi.stubGlobal("window", { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("document", { documentElement: { classList: { toggle() {} }, lang: "en" }, addEventListener() {}, visibilityState: "visible" });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("goes by the sound effects' switch, at the music's level, and is never silent with no Sound key", async () => {
    const { filmSound } = await import("@/lib/intro");
    const base = { sound: true, music: true, musicLevel: 0.6, effectsLevel: 0.8 };
    expect(filmSound(base)).toEqual({ sound: true, volume: 0.6 });
    expect(filmSound({ ...base, sound: false })).toEqual({ sound: false, volume: 0.6 });
    // Music switched off, or turned right down: the effects' level instead.
    expect(filmSound({ ...base, music: false })).toEqual({ sound: true, volume: 0.8 });
    expect(filmSound({ ...base, musicLevel: 0 })).toEqual({ sound: true, volume: 0.8 });
    // Everything at nothing: muted, so the Sound key shows, and at full if it is pressed.
    expect(filmSound({ ...base, musicLevel: 0, effectsLevel: 0 })).toEqual({ sound: false, volume: 1 });
  });
});

describe("the cards", () => {
  it("say the owner's words (2026-11-27, with the film's changes of 2026-11-28), each in the strings", () => {
    expect(INTRO_CARDS.map((card) => en[card.key])).toEqual([
      "Welcome to Puttlandia.",
      "This is Puttington, capital of Puttlandia.",
      "People are nice.",
      "Nice (enough)",
      "The golf? Also nice.",
      "Everything else?",
      "A home",
      "A companion",
      "A shop",
      "And so much more.",
    ]);
    for (const key of ["introLabel", "introSkip", "introSkipLabel", "introSound", "introSoundLabel", "introWatch", "introWatchNote"]) expect(en[key], key).toBeTruthy();
  });

  it("are a table in order, inside the film, with no two of one look showing together", () => {
    const ids = INTRO_CARDS.map((card) => card.id);
    expect(new Set(ids).size).toBe(ids.length);
    INTRO_CARDS.forEach((card, i) => {
      expect(["card", "plate", "stamp", "label"]).toContain(card.look);
      expect(card.start).toBeGreaterThanOrEqual(0);
      expect(card.end).toBeGreaterThan(card.start);
      expect(card.end).toBeLessThanOrEqual(INTRO_SECONDS);
      if (i > 0) expect(card.start, card.id).toBeGreaterThanOrEqual(INTRO_CARDS[i - 1].start);
      const sameLook = INTRO_CARDS.slice(0, i).filter((other) => other.look === card.look);
      for (const other of sameLook) expect(other.end, `${other.id} before ${card.id}`).toBeLessThanOrEqual(card.start);
    });
  });

  it("there is no closing card: the film ends on the cup and goes on", () => {
    const last = INTRO_CARDS.at(-1);
    expect(last.id).toBe("more");
    expect(INTRO_SECONDS - last.end).toBeGreaterThan(1.5);
    expect(cardsAt(INTRO_SECONDS - 0.01)).toEqual([]);
  });

  it("show by the film's time", () => {
    expect(cardsAt(0).map((card) => card.id)).toEqual(["welcome"]);
    expect(cardsAt(1.2)).toEqual([]);
    expect(cardsAt(21).map((card) => card.id)).toEqual(["home"]);
    expect(cardsAt(NaN)).toEqual([]);
    const enough = INTRO_CARDS.find((card) => card.id === "enough");
    expect(cardsAt(enough.start).map((card) => card.id)).toEqual(["enough"]);
    // "People are nice." stands first, alone; "(enough)" comes after it.
    const nice = INTRO_CARDS.find((card) => card.id === "nice");
    expect(nice.end).toBeLessThanOrEqual(enough.start);
  });

  it("reach a screen reader once each, in order", () => {
    const said = [];
    let last = null;
    for (let ms = 0; ms <= INTRO_SECONDS * 1000; ms += 16) {
      const card = spokenAt(ms / 1000);
      if (card && card.id !== last) {
        said.push(card.id);
        last = card.id;
      }
    }
    expect(said).toEqual(INTRO_CARDS.map((card) => card.id));
    expect(spokenAt(-1)).toBe(null);
    // One status line, and the cards themselves hidden from the reader.
    const film = read("src/components/game/intro/IntroFilm.jsx");
    expect(film.match(/<Announce /g)).toHaveLength(1);
    expect(film.match(/aria-hidden="true" data-card/g)).toHaveLength(4);
  });
});

describe("the film on the screen", () => {
  it("is the tall file on an upright screen and the wide one otherwise", () => {
    expect(introShape({ width: 390, height: 844 })).toBe("tall");
    expect(introShape({ width: 320, height: 568 })).toBe("tall");
    expect(introShape({ width: 844, height: 390 })).toBe("wide");
    expect(introShape({ width: 1280, height: 800 })).toBe("wide");
    expect(introShape({ width: 800, height: 800 })).toBe("wide");
  });

  it("covers the screen while little is lost off its edges, and is shown whole otherwise", () => {
    expect(introFit({ shape: "tall", width: 390, height: 844 })).toBe("cover");
    expect(introFit({ shape: "tall", width: 320, height: 568 })).toBe("cover");
    expect(introFit({ shape: "wide", width: 1280, height: 800 })).toBe("cover");
    expect(introFit({ shape: "wide", width: 844, height: 390 })).toBe("cover");
    // A tablet upright (3:4), a square window, and a phone turned after the film began.
    expect(introFit({ shape: "tall", width: 768, height: 1024 })).toBe("contain");
    expect(introFit({ shape: "wide", width: 900, height: 900 })).toBe("contain");
    expect(introFit({ shape: "tall", width: 844, height: 390 })).toBe("contain");
    expect(introFit({ shape: "wide", width: 0, height: 0 })).toBe("contain");
    expect(COVER_LOSS).toBeLessThanOrEqual(0.25);
    expect(INTRO_ASPECT.wide).toBeCloseTo(16 / 9);
    expect(INTRO_ASPECT.tall).toBeCloseTo(9 / 16);
  });
});

describe("where the film's frame lies", () => {
  const near = (box, want) => {
    for (const key of ["left", "top", "width", "height"]) expect(Math.abs(box[key] - want[key]), key).toBeLessThan(0.1);
  };
  it("runs past the screen's edges when it covers the screen", () => {
    // A 16:10 laptop: the wide film fills the height and loses its sides.
    near(filmBox({ shape: "wide", width: 1280, height: 800 }), { left: -71.1, top: 0, width: 1422.2, height: 800 });
    // A long phone: the tall film fills the height and loses its sides.
    near(filmBox({ shape: "tall", width: 390, height: 844 }), { left: -42.4, top: 0, width: 474.8, height: 844 });
    // A short phone, exactly 9:16.
    near(filmBox({ shape: "tall", width: 360, height: 640 }), { left: 0, top: 0, width: 360, height: 640 });
    // Wider than 16:9: the wide film fills the width and loses top and bottom.
    near(filmBox({ shape: "wide", width: 844, height: 390 }), { left: 0, top: -42.4, width: 844, height: 474.8 });
  });
  it("sits inside the screen when it is shown whole", () => {
    near(filmBox({ shape: "wide", width: 900, height: 900 }), { left: 0, top: 196.9, width: 900, height: 506.3 });
    near(filmBox({ shape: "tall", width: 844, height: 390 }), { left: 312.3, top: 0, width: 219.4, height: 390 });
    expect(filmBox({ shape: "wide", width: 0, height: 0 })).toEqual({ left: 0, top: 0, width: 0, height: 0 });
  });
  it("places the two plates by the film: the title 27% down, Puttington at the foot of each shape's frame", () => {
    expect(INTRO_CARDS.find((card) => card.id === "welcome")).toMatchObject({ look: "plate", top: { wide: 0.27, tall: 0.27 }, start: 0 });
    expect(INTRO_CARDS.find((card) => card.id === "capital")).toMatchObject({ look: "plate", top: { wide: 0.84, tall: 0.78 } });
    // A plate gives way to the strip that holds Skip and Sound rather than sit on them.
    const film = read("src/components/game/intro/IntroFilm.jsx");
    expect(film).toMatch(/style=\{\{ bottom: KEYS_STRIP \}\}/);
    expect(film).toMatch(/className="min-h-0 shrink" style=\{\{ flexBasis: top \}\}/);
  });

  it("keeps the stamp left of the keeper's speech bubble in the wide film", () => {
    expect(STAMP_LIMIT.wide).toBe(0.37);
    // 16:10 laptop: the frame runs 71px past the left edge, so 37% of it ends 455px in.
    expect(Math.round(stampRoom({ shape: "wide", width: 1280, height: 800, left: 51 }))).toBe(404);
    expect(Math.round(stampRoom({ shape: "wide", width: 1920, height: 1080, left: 77 }))).toBe(633);
    expect(Math.round(stampRoom({ shape: "wide", width: 844, height: 390, left: 34 }))).toBe(278);
    // Shown whole on a square window, the frame is the screen's width.
    expect(Math.round(stampRoom({ shape: "wide", width: 900, height: 900, left: 36 }))).toBe(297);
    // The tall film's bubble is below the stamp: nothing to keep left of.
    expect(stampRoom({ shape: "tall", width: 390, height: 844, left: 23 })).toBe(null);
  });
});

// The boxes of an MP4, top level: [{ type, at, size }].
function boxes(buffer) {
  const out = [];
  let at = 0;
  while (at + 8 <= buffer.length) {
    let size = buffer.readUInt32BE(at);
    const type = buffer.toString("ascii", at + 4, at + 8);
    if (size === 1) size = Number(buffer.readBigUInt64BE(at + 8));
    if (size < 8) break;
    out.push({ type, at, size });
    at += size;
  }
  return out;
}

describe("the files", () => {
  it("are two static MP4s under public/intro, each within the budget", () => {
    expect(Object.keys(INTRO_FILES).sort()).toEqual(["tall", "wide"]);
    expect(INTRO_BUDGET_BYTES).toBe(20 * 1024 * 1024);
    for (const [shape, src] of Object.entries(INTRO_FILES)) {
      expect(src, shape).toMatch(/^\/intro\/[a-z-]+\.mp4$/);
      expect(existsSync(file(src)), src).toBe(true);
      const buffer = readFileSync(file(src));
      expect(buffer.length, `${src} is within 20 MB, the jsDelivr per-file limit`).toBeLessThanOrEqual(INTRO_BUDGET_BYTES);
      const top = boxes(buffer).map((box) => box.type);
      expect(top[0], src).toBe("ftyp");
      // The index before the pictures, so it starts playing as it arrives from a plain static host.
      expect(top.indexOf("moov"), `${src} is made to start fast`).toBeGreaterThan(-1);
      expect(top.indexOf("moov"), `${src} is made to start fast`).toBeLessThan(top.indexOf("mdat"));
    }
    // Nothing else rides along in the folder.
    expect(readdirSync(file("/intro")).sort()).toEqual(Object.values(INTRO_FILES).map((src) => src.split("/").pop()).sort());
    expect(statSync(file("/intro")).isDirectory()).toBe(true);
  });

  it("are played from a host that serves them with a length and ranges, pinned to one commit", () => {
    // Base44 serves public/ without either, and no browser on an iPhone will play a video served that way.
    expect(INTRO_HOST).toMatch(/^https:\/\/cdn\.jsdelivr\.net\/gh\/samantha-bowling\/puttlandia-source@[0-9a-f]{40}\/public$/);
    for (const shape of ["tall", "wide"]) expect(introSrc(shape)).toBe(`${INTRO_HOST}${INTRO_FILES[shape]}`);
  });

  it("reach only the people who will see them: named in one place, never imported, the player fetched on demand", () => {
    const walk = (dir) =>
      readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(`${dir}/${entry.name}`) : /\.(js|jsx|css)$/.test(entry.name) ? [`${dir}/${entry.name}`] : []
      );
    const sources = walk("src");
    for (const path of sources) {
      const text = read(path);
      if (path !== "src/lib/intro.js") expect(text, path).not.toMatch(/first-time-(wide|tall)|\/intro\/[^"']*\.mp4/);
      // The player is only ever reached through its host's dynamic import.
      if (path !== "src/components/game/intro/IntroHost.jsx") expect(text, path).not.toMatch(/intro\/IntroFilm["']/);
      expect(text, path).not.toMatch(/rel=["']preload["'][^>]*intro/);
    }
    const host = read("src/components/game/intro/IntroHost.jsx");
    expect(host).toMatch(/fetching = import\("@\/components\/game\/intro\/IntroFilm"\)/);
    expect(host).toMatch(/Player = lazy\(fetchPlayer\)/);
    expect(host).not.toMatch(/^import .*intro\/IntroFilm/m);
    // The menu has nothing of the film but its note and the tap that starts it.
    expect(read("src/routes/index.jsx")).not.toMatch(/warmFilm|IntroHost\b.*useIntroFilm|IntroFilm/);
  });

  it("has a Skip key and a Sound key a thumb can press, and Skip from the first frame", () => {
    const shell = read("src/components/game/intro/IntroShell.jsx");
    // h-12 is 48px (TAP_MIN is 44).
    expect(shell.match(/className="btn btn-secondary pointer-events-auto mb-1 h-12/g)).toHaveLength(2);
    expect(shell).toMatch(/event\.key === "Escape"/);
    // Keys are heard by the frame first and kept from the screen beneath; Skip takes no pointer for its first moment.
    expect(shell).toMatch(/window\.addEventListener\("keydown", onKey, true\);/);
    expect(shell).toMatch(/event\.stopPropagation\(\);/);
    expect(shell).toMatch(/SKIP_GRACE_MS = 400/);
    expect(shell).toMatch(/skip\.current\?\.focus/);
    // The frame, with Skip, is what shows while the player's code is on its way.
    expect(read("src/components/game/intro/IntroHost.jsx")).toMatch(/<Suspense fallback=\{<IntroShell lang=\{lang\} onSkip=\{skip\} \/>\}>/);
  });

  it("can be watched again from the handbook", () => {
    const handbook = read("src/components/game/handbook/Handbook.jsx");
    expect(handbook).toMatch(/data-testid="handbook-intro"/);
    expect(handbook).toMatch(/onClick=\{intro\.start\}/);
  });

  it("does not let a key held from starting it press Skip", () => {
    expect(read("src/components/game/intro/IntroShell.jsx")).toMatch(/if \(event\.repeat && \(event\.key === "Enter" \|\| event\.key === " "\)\) \{\s*event\.preventDefault\(\);/);
  });
});
