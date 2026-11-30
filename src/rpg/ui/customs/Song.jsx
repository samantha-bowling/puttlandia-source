import { useEffect, useMemo, useRef, useState } from "react";
import { useWideScreen } from "@/design/desk";
import { useDeviceReducedMotion } from "@/design/hooks";
import { dayKey } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { onPlacedTap, setPlaced } from "@/lib/placed";
import { useSettings } from "@/lib/settings";
import { humStep, soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { COWS, HIGH, LENGTH, LOW, PROVINCE, deal, emptySong, heardBits, outcomeOf, step, verseAt } from "@/rpg/customs/song";
import { faceAlong, layOf, planAt, songSpot, walkPlan } from "@/rpg/customs/paddock";
import { chapterAwaits, customOpen } from "@/rpg/customs/chapter";
import { CustomNotYet } from "@/rpg/ui/customs/not-yet";
import { isPlaying } from "@/rpg/runtime";
import { getState, useMinistryState } from "@/rpg/store";
import { CustomShell, HowKey, OrderOfProceedings, closeCustom, closeOnLeave, feeLine, finishCustom, openCustom, playedBefore, useOpenCustom } from "@/rpg/ui/customs/frame";
import { VERSES, heardCount } from "@/rpg/ui/customs/CensusStrip";
import { COLOR, VAR } from "@/design/tokens";

// Lunar Dairy: The Song for the Cows (docs/design/m3b-customs.md 4; milestone 3, step 3.8c; the customs canvas,
// SongOpen to SongHome). Started from the Herd Singer (Take the tune book, in her bubble) or the sign on the milking
// green; played over the district (slot "district.overlay"). The object is the tune book: the moon pasture's window at
// the top (the three cows walking to the green, the Earth), the stave below as a slider: hold and slide to sing, lift to
// rest; the pen line follows the thumb along the stave and the verse's words light as it passes.

const NIGHT = "#2A2560";
const LILAC = "#9A86D6";
const PAPER = VAR.paper;
const PEN = COLOR.pen;
const INK = VAR.ink;
const CUSTODIAN = `local:${PROVINCE}:herd-singer`;
const SIGN = "song-sign";
const PATCH = { buttercup: "#F2C94C", clover: "#8B5E3C", primrose: "#E59AB0" };

export const openSong = ({ chapter = false } = {}) => openCustom(PROVINCE, { chapter });

const BRIEF_STEPS = [1, 2, 3].map((n) => [`songBriefStep${n}Head`, `songBriefStep${n}`]);
const cowName = (cow, lang) => t(`songCow_${cow}`, lang);
const moodOf = (dealt) => (dealt.moods[dealt.moody] >= 1 ? "keen" : "contrary");
const listWords = (items) => items.join(", ");
// How far a cow is, in words: grazing, listening, on her way, nearly in, on the green (0 to 4).
const whereStep = (progress) => (progress >= 1 ? 4 : progress >= 0.75 ? 3 : progress >= 0.4 ? 2 : progress > 0.05 ? 1 : 0);

// --- Where it starts ---

// The key in the Herd Singer's speech bubble (slot "town.bubbleKeys").
export function SongKey({ person, lang }) {
  const state = useMinistryState();
  const now = useOpenCustom();
  if (!isPlaying(state) || now || person !== CUSTODIAN) return null;
  // Before the chapter reaches the custom: a line pointing back to its greeter, where the key would be.
  if (!customOpen(state.quests, PROVINCE)) return <CustomNotYet province={PROVINCE} quests={state.quests} testid="song-not-yet" lang={lang} />;
  return (
    <button type="button" data-testid="song-key" onClick={() => openSong({ chapter: chapterAwaits(state.quests, PROVINCE) })} className="pointer-events-auto flex min-h-12 w-full items-center gap-2.5 rounded-full bg-paper py-1 pl-4 pr-4 text-left text-speech font-extrabold shadow-lip ring-2 ring-ink">
      <span className="min-w-0 flex-1 truncate">{t("songOpen", lang)}</span>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="shrink-0">
        <path d="M9 18V5l11-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="17" cy="16" r="3" />
      </svg>
    </button>
  );
}

// The Herd Singer's word when tapped (an offer, lowest priority): tonight's mood.
export function songOffers(state, lang = "en") {
  if (!isPlaying(state) || !customOpen(state.quests, PROVINCE)) return [];
  const day = dayKey();
  const dealt = deal(day);
  const known = (state.customs?.[PROVINCE]?.n || 0) >= 10;
  const text = known ? t("songKnown", lang) : tf("songOffer", lang, { cow: cowName(dealt.moody, lang), mood: t(`songMood_${moodOf(dealt)}`, lang) });
  return [{ id: `custom-pointer:${PROVINCE}:${day}`, to: CUSTODIAN, text, low: true }];
}

// --- The custom over the district ---
let openNow = null;
export function SongHost({ errands, lang }) {
  const now = useOpenCustom();
  const state = useMinistryState();
  const playing = isPlaying(state);
  // The sign stands once the chapter has reached the custom (and for good after).
  const signed = playing && customOpen(state.quests, PROVINCE);
  // A sign on the milking green: tap it to take the tune book.
  useEffect(() => {
    if (!signed) return undefined;
    setPlaced("custom-signs-dairy", [{ id: SIGN, place: PROVINCE, spot: "milking-green", nudge: 5, asset: "signpost-8287c3", height: 1.1, tap: true }]);
    const off = onPlacedTap((id, source) => source === "custom-signs-dairy" && id === SIGN && !openNow && openSong({ chapter: chapterAwaits(getState().quests, PROVINCE) }));
    return () => {
      off?.();
      setPlaced("custom-signs-dairy", []);
    };
  }, [signed]);
  if (!now || now.province !== PROVINCE || !playing) return null;
  return <Song key={`${now.day}|${now.chapter}`} day={now.day} errands={errands} chapter={now.chapter} first={!playedBefore(state, PROVINCE)} lang={lang} />;
}

function Song({ errands, chapter, first, day, lang }) {
  useEffect(() => closeOnLeave(PROVINCE), []);
  const { calmCamera, sound } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const wide = useWideScreen();
  const dealt = useMemo(() => deal(day), [day]);
  const [phase, setPhase] = useState(first ? "brief" : "ready"); // brief | ready | sing | home | verdict
  const [how, setHow] = useState(false);
  const [song, setSong] = useState(emptySong);
  const [pitch, setPitch] = useState(0.5);
  const [singing, setSinging] = useState(false);
  const [lines, setLines] = useState([[], [], []]); // the pen line, per verse: [through, pitch] points (null: a rest)
  const [said, setSaid] = useState("");
  const [end, setEnd] = useState(null);
  const voice = useRef({ pitch: 0.5, singing: false, step: -1 });
  const songRef = useRef(song);
  songRef.current = song;
  const close = () => {
    soundFX.humStop();
    closeCustom();
  };

  useEffect(() => {
    openNow = PROVINCE;
    // The page hidden (another tab, the phone locked): the voice rests, so no hum carries on unheard (review, 3.8).
    const hidden = () => document.hidden && rest();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      openNow = null;
      document.removeEventListener("visibilitychange", hidden);
      soundFX.humStop();
    };
  }, []);

  // The voice: sing at a pitch, or rest. The hum follows; each step of the scale crossed ticks.
  const sing = (next) => {
    const p = Math.max(0, Math.min(1, next));
    voice.current.pitch = p;
    setPitch(p);
    const s = humStep(p);
    if (!voice.current.singing) {
      voice.current.singing = true;
      setSinging(true);
      soundFX.humStart(p);
    } else soundFX.humPitch(p);
    if (s !== voice.current.step) {
      voice.current.step = s;
      buzz(BUZZ.step);
    }
  };
  const rest = () => {
    if (!voice.current.singing) return;
    voice.current.singing = false;
    voice.current.step = -1;
    setSinging(false);
    soundFX.humStop();
  };

  // The song's clock: runs while singing the three verses and the Order of Proceedings is not open again.
  const running = phase === "sing" && !how;
  useEffect(() => {
    if (!running) {
      rest();
      return undefined;
    }
    let last = performance.now();
    let frame = 0;
    const tick = () => {
      const now = performance.now();
      // Real time, in steps of a tenth at most, so a slow frame never slows the song (a long stall is let go).
      let dt = Math.min(1, (now - last) / 1000);
      last = now;
      const before = songRef.current;
      let after = before;
      while (dt > 0) {
        const piece = Math.min(0.1, dt);
        after = step(dealt, after, { pitch: voice.current.singing ? voice.current.pitch : null, dt: piece });
        dt -= piece;
      }
      songRef.current = after;
      setSong(after);
      // The pen line: a point now and then along the verse.
      const { k, through } = verseAt(after.t);
      setLines((all) => {
        const verse = all[k];
        const lastPoint = verse[verse.length - 1];
        if (lastPoint && through - lastPoint[0] < 0.006) return all;
        const next = [...all];
        next[k] = [...verse, [through, voice.current.singing ? voice.current.pitch : null]];
        return next;
      });
      // A cow's step toward the green, said in words; a cow on the green, a buzz.
      for (const cow of COWS) {
        const was = whereStep(before.cows[cow]);
        const is = whereStep(after.cows[cow]);
        if (is > was && is >= 1) {
          setSaid(tf(`songStep_${is}`, lang, { cow: cowName(cow, lang) }));
          if (is === 4) buzz(BUZZ.cow);
        }
      }
      if (after.t >= LENGTH) {
        rest();
        setPhase("home");
        soundFX.playPaper("page");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, dealt, lang]);

  // The real paddock (3.10): the night, the camera on the herd, the cows walking toward the far gate as they come.
  const stage = usePaddockStage(errands, phase !== "brief" && !how, wide);
  useEffect(() => {
    if (!stage || (phase !== "ready" && phase !== "sing")) return;
    stage.cows.forEach((cow, i) => stage.place(i, songSpot(stage.homes[i], stage.lay.gates[i], song.cows[cow], song.t, calm)));
  }, [stage, song, phase, calm]);

  // The gate latched: paid and written down at once, so leaving during the walk home loses nothing (review, 3.10);
  // the verdict card after the walk.
  const settled = useRef(null);
  const settle = () => {
    if (settled.current) return settled.current;
    const record = getState().customs?.[PROVINCE];
    const outcome = outcomeOf(dealt, songRef.current, { seen: record?.seen || [], heardBefore: record?.extra || 0 });
    const heard = heardBits(dealt, record?.extra || 0);
    settled.current = { outcome, heard, ...finishCustom({ province: PROVINCE, outcome, extra: heard, chapter }) };
    return settled.current;
  };
  const shown = useRef(false);
  const finish = () => {
    if (shown.current) return;
    shown.current = true;
    soundFX.playPaper("stamp");
    setEnd(settle());
    setPhase("verdict");
  };
  const skipRef = useRef(null);
  const walk = useRef(null); // { plan, start }: made once, so a stage taken again mid-walk carries on rather than restarts
  // The walk home: on the paddock, the cows hop the fence and amble to the milking green, the camera after them,
  // anyone still out sung in behind (skippable; calm goes straight to the green). Without it, the drawn gate.
  useEffect(() => {
    if (phase !== "home") return undefined;
    settle();
    if (!stage) {
      const id = setTimeout(finish, 2600);
      return () => clearTimeout(id);
    }
    if (!walk.current) {
      const at = stage.cows.map((cow, i) => songSpot(stage.homes[i], stage.lay.gates[i], songRef.current.cows[cow]));
      walk.current = { plan: walkPlan(stage.lay, at, stage.cows.map((cow) => songRef.current.cows[cow] < 1)), start: performance.now() };
    }
    const { plan, start } = walk.current;
    let frame = 0;
    let timer = 0;
    // Each cow placed, and the camera after the herd's middle.
    const placeAt = (t) => {
      const spots = plan.legs.map((legs, i) => planAt(legs, t, calm));
      spots.forEach((spot, i) => stage.place(i, spot));
      stage.follow({ x: spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length, z: spots.reduce((sum, spot) => sum + spot.z, 0) / spots.length });
    };
    const toEnd = () => {
      cancelAnimationFrame(frame);
      placeAt(plan.length);
      clearTimeout(timer);
      timer = setTimeout(finish, calm ? 900 : 500);
    };
    skipRef.current = toEnd;
    if (calm) {
      toEnd();
    } else {
      const tick = () => {
        const t = (performance.now() - start) / 1000;
        placeAt(t);
        if (t >= plan.length) {
          finish();
          return;
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      skipRef.current = null;
    };
  }, [phase, dealt, stage]);
  // On the green for the verdict, however the stage got here (taken late, or again): every cow in her place.
  useEffect(() => {
    if (!stage || phase !== "verdict") return;
    stage.lay.greens.forEach((spot, i) => stage.place(i, { ...spot, face: faceAlong(stage.lay.v), lift: 0 }));
    stage.follow(stage.lay.greens[1]);
  }, [stage, phase]);

  const earthrise = phase === "sing" && song.t >= dealt.earthrise && song.t < dealt.earthrise + 5;
  const { k } = verseAt(song.t);
  const out = COWS.filter((cow) => song.cows[cow] < 1);
  const line = phase === "brief" || phase === "ready" ? t("songReadyLine", lang) : phase === "home" ? t(stage ? "songWalkHome" : "songEndLine", lang) : earthrise ? t("songEarthrise", lang) : said || t("songSingLine", lang);

  const briefing = phase === "brief" || how;
  const left =
    phase === "verdict" && end ? (
      <SongVerdict dealt={dealt} song={song} end={end} calm={calm} soundOff={sound === false} lang={lang} />
    ) : briefing ? (
      <div className="rounded-tile bg-white px-4 py-3 shadow-lip">
        <OrderOfProceedings why={chapter ? null : tf("songBriefWhy", lang, { cow: cowName(dealt.moody, lang), mood: t(`songMood_${moodOf(dealt)}`, lang) })} steps={BRIEF_STEPS} promise="songBriefPromise" lang={lang} />
      </div>
    ) : (
      <div className="flex flex-col gap-2">
        {stage ? <p className="sr-only">{t("songPaddock", lang)}</p> : <Pasture dealt={dealt} song={song} home={phase === "home"} earthrise={earthrise} calm={calm} lang={lang} />}
        <TuneBook dealt={dealt} song={song} lines={lines} pitch={pitch} singing={singing} phase={phase} calm={calm} onSing={sing} onRest={rest} onHow={() => setHow(true)} lang={lang} />
      </div>
    );

  const right = briefing ? (
    <div className="mt-auto flex flex-col gap-3">
      <button type="button" data-autofocus data-testid={how ? "song-back" : "song-open"} onClick={() => (how ? setHow(false) : setPhase("ready"))} className="btn btn-primary w-full">
        {how ? t("customBack", lang) : t("songOpen", lang)}
      </button>
    </div>
  ) : phase === "verdict" ? (
    <div className="mt-auto flex flex-col gap-3">
      <button type="button" data-autofocus onClick={close} className="btn btn-primary w-full" data-testid="song-lovely">
        {t("customLovely", lang)}
      </button>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      <p aria-live="polite" className="m-0 min-h-[44px] rounded-tile bg-white px-3.5 py-2 text-note font-bold leading-snug shadow-lip" data-testid="song-said">
        <span className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-dim">{t("songSinger", lang)}</span>
        {line}
        {phase === "sing" && (
          <span className="mt-1 block border-t border-dashed pt-1 text-[14px] font-normal text-dim" style={{ borderColor: "#CDBFA0" }}>
            <span className="mr-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">{t("customNext", lang)}</span>
            {out.length ? tf("songNextVerse", lang, { n: k + 1, cows: listWords(out.map((cow) => cowName(cow, lang))) }) : tf("songNextAllIn", lang, { n: k + 1 })}
          </span>
        )}
      </p>
      {phase === "home" && stage && !calm && (
        <button type="button" onClick={() => skipRef.current?.()} className="btn btn-secondary w-full" data-testid="song-skip">
          {t("songSkip", lang)}
        </button>
      )}
      {phase === "ready" && (
        <button type="button" data-autofocus onClick={() => setPhase("sing")} className="btn btn-primary w-full" data-testid="song-start">
          {t("songStart", lang)}
        </button>
      )}
    </div>
  );

  return <CustomShell wide={wide} title={t("songTitle", lang)} where={t("songWhere", lang)} onClose={close} left={left} right={right} lang={lang} testid="song" maxHeight={stage ? "62dvh" : "82dvh"} />;
}

// --- The real paddock (3.10): the night borrowed, the camera on the herd, the cows to move ---
const COW_IDS = COWS.map((cow) => `cow-${cow}`);
function usePaddockStage(errands, active, wide) {
  const [stage, setStage] = useState(null);
  // Read when framing, not a reason to take the stage again (a turned tablet mid-walk; review, 3.10).
  const wideRef = useRef(wide);
  wideRef.current = wide;
  useEffect(() => {
    const kit = errands?.stage;
    if (!active || !kit) return undefined;
    let tries = 0;
    let timer = 0;
    let done = false;
    let took = false;
    const take = () => {
      if (done) return;
      const asked = COW_IDS.map((id) => kit.actor(id, undefined));
      const green = errands.whereIs?.("milking-green");
      if (asked.some((cow) => !cow) || !green) {
        if (tries++ < 40) timer = setTimeout(take, 250);
        return;
      }
      took = true;
      // A word with the Herd Singer still on (the book opened from her bubble) gives the camera up first.
      errands.endTalk?.();
      const homes = asked.map((cow) => ({ x: cow.home.x, z: cow.home.z, face: cow.home.face }));
      const lay = layOf(homes, green);
      const { middle: c, v } = lay;
      const side = { x: -v.z, z: v.x };
      kit.night(true);
      // The herd from behind, looking down the paddock toward the far gate (the framing Sam approved).
      kit.frame({ pos: { x: c.x - v.x * 16, y: 9.5, z: c.z - v.z * 16 }, look: { x: c.x - v.x * 4, y: -1.5, z: c.z - v.z * 4 } });
      errands.clear?.(true);
      setStage({
        cows: COWS,
        homes,
        lay,
        place: (i, spot) => spot && kit.actor(COW_IDS[i], { x: spot.x, z: spot.z, face: spot.face ?? homes[i].face, lift: spot.lift || 0 }),
        // The walk home, followed from the side and a little behind: the herd's middle `at`, ending on the green.
        // On a computer the card stands in the middle, so the herd is kept off to one side of it.
        follow: (at) => {
          const off = wideRef.current ? -5 : 0;
          const back = wideRef.current ? 12 : 9;
          kit.frame({ pos: { x: at.x - v.x * back + side.x * (7 + off), y: wideRef.current ? 8.5 : 7, z: at.z - v.z * back + side.z * (7 + off) }, look: { x: at.x + v.x * 2 + side.x * off, y: -0.5, z: at.z + v.z * 2 + side.z * off } });
        },
      });
    };
    take();
    return () => {
      done = true;
      clearTimeout(timer);
      if (took) {
        for (const id of COW_IDS) kit.actor(id, null);
        kit.night(false);
        kit.frame(null);
        errands.clear?.(false);
      }
      setStage(null);
    };
  }, [errands, active]);
  return stage;
}

// --- The moon pasture: the cows walking to the green, the Earth, the gate ---
function Pasture({ dealt, song, home, earthrise, calm, lang }) {
  // Each cow from her grazing place toward the milking green; at the end everyone goes through the gate.
  const start = { buttercup: [250, 92], clover: [300, 104], primrose: [345, 96] };
  const green = { buttercup: [70, 112], clover: [110, 120], primrose: [150, 112] };
  const pos = (cow) => {
    const f = home ? 1 : song.cows[cow];
    const [x0, y0] = start[cow];
    const [x1, y1] = green[cow];
    const x = x0 + (x1 - x0) * f;
    const y = y0 + (y1 - y0) * f - (calm || home ? 0 : Math.abs(Math.sin(song.t * 2 + x0)) * 3 * (f > 0 && f < 1 ? 1 : 0));
    return [x, y];
  };
  const earthY = earthrise ? 46 : song.t > dealt.earthrise ? 40 : 70;
  return (
    <div role="img" aria-label={t("songPasture", lang)} className="relative overflow-hidden rounded-tile" style={{ background: NIGHT, height: 140 }}>
      <svg viewBox="0 0 390 140" width="100%" height="140" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 24 }, (_, i) => (
          <circle key={i} cx={(i * 97) % 390} cy={(i * 53) % 70} r={i % 3 ? 1 : 1.6} fill="#FFFFFF" opacity={i % 2 ? 0.5 : 0.9} />
        ))}
        <g style={{ transform: `translateY(${earthY}px)`, transition: calm ? "none" : "transform 1.6s ease" }}>
          <circle cx="300" cy="0" r="26" fill="#4C8FD6" />
          <path d="M282 -10q12 -6 18 4q-6 10 -14 6q-8 -2 -4 -10zM306 6q10 -4 16 2q-4 8 -12 8z" fill="#7CC37A" />
        </g>
        <path d="M0 78q100-18 200-4t190-8V140H0z" fill="#8FA36C" />
        <path d="M0 104q140-14 280 0t110 0V140H0z" fill="#7E9462" />
        {/* The milking green, its fence and gate, the lantern. */}
        <ellipse cx="108" cy="122" rx="78" ry="14" fill="#EDE3D2" opacity="0.6" />
        <rect x="0" y="96" width="34" height="5" fill="#FFFFFF" strokeWidth="1" style={{ stroke: INK }} />
        {[4, 18].map((x) => (
          <rect key={x} x={x} y="88" width="7" height="34" rx="2" fill="#FFFFFF" strokeWidth="1.2" style={{ stroke: INK }} />
        ))}
        <rect x="34" y="94" width="30" height="5" fill="#FFFFFF" strokeWidth="1" transform={home ? "" : "rotate(-28 34 96)"} style={{ stroke: INK }} />
        <rect x="190" y="70" width="4" height="56" fill="#6B4A2B" />
        <rect x="183" y="64" width="18" height="20" rx="4" fill={COLOR.gold} strokeWidth="1.6" style={{ stroke: INK }} />
        {!calm && <circle cx="192" cy="74" r="20" fill={COLOR.gold} opacity="0.22" />}
        {COWS.map((cow) => {
          const [x, y] = pos(cow);
          return (
            <g key={cow} transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) scale(-0.6,0.6)`}>
              <ellipse cx="0" cy="22" rx="30" ry="5" fill="#000" opacity="0.18" />
              <rect x="-26" y="-14" width="48" height="28" rx="12" fill="#FFFFFF" strokeWidth="2" style={{ stroke: INK }} />
              <path d="M-14 -14q8 8 0 18q-8 -4 -10 -12z" fill={PATCH[cow]} />
              <path d="M6 0q8 -10 14 2q-4 8 -14 6z" fill={PATCH[cow]} />
              <rect x="-20" y="12" width="6" height="12" rx="2" fill="#FFFFFF" strokeWidth="1.6" style={{ stroke: INK }} />
              <rect x="10" y="12" width="6" height="12" rx="2" fill="#FFFFFF" strokeWidth="1.6" style={{ stroke: INK }} />
              <g transform="translate(28,-8)">
                <rect x="-6" y="-10" width="20" height="20" rx="8" fill="#FFFFFF" strokeWidth="2" style={{ stroke: INK }} />
                <rect x="2" y="2" width="14" height="9" rx="4" fill="#F3B9C4" strokeWidth="1.4" style={{ stroke: INK }} />
                <circle cx="4" cy="-3" r="1.8" style={{ fill: INK }} />
              </g>
            </g>
          );
        })}
        {home && (
          <text x="40" y="84" fontFamily="Caveat, cursive" fontSize="22" fontWeight="700" fill={COLOR.tint.lilac}>
            {t("songLatched", lang)}
          </text>
        )}
      </svg>
    </div>
  );
}

// --- The tune book: the stave as a slider, the pen line, the verse's words ---
const STAVE_TOP = 22;
const STAVE_BOTTOM = 132;
function TuneBook({ dealt, song, lines, pitch, singing, phase, calm, onSing, onRest, onHow, lang }) {
  const ref = useRef(null);
  const { k, through } = verseAt(song.t);
  const verse = dealt.verses[k];
  const live = phase === "sing";
  const pitchAt = (event) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return 0.5;
    const y = (event.clientY - box.top) / box.height;
    return 1 - Math.max(0, Math.min(1, (y * 154 - STAVE_TOP) / (STAVE_BOTTOM - STAVE_TOP)));
  };
  const points = lines[k] || [];
  const toXY = ([x, p]) => [46 + x * 292, STAVE_BOTTOM - p * (STAVE_BOTTOM - STAVE_TOP)];
  // The line, broken at the rests.
  const paths = [];
  let run = [];
  for (const point of points) {
    if (point[1] == null) {
      if (run.length > 1) paths.push(run);
      run = [];
    } else run.push(toXY(point));
  }
  if (run.length > 1) paths.push(run);
  const head = live && singing ? toXY([through, pitch]) : null;
  const words = t(`songVerse_${verse + 1}`, lang).split(" ");
  const noteWords = !singing ? t("songNote_rest", lang) : pitch >= HIGH ? t("songNote_high", lang) : pitch <= LOW ? t("songNote_low", lang) : t("songNote_middle", lang);
  return (
    <div className="rounded-[10px] p-2" style={{ background: LILAC }}>
      <div className="rounded-[5px] px-3 pb-2 pt-2" style={{ background: PAPER }}>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 font-news text-[11px] font-extrabold uppercase tracking-[1.2px]">{tf("songBook", lang, { n: k + 1 })}</span>
          {phase === "ready" && <HowKey onClick={onHow} lang={lang} />}
        </div>
        <div
          ref={ref}
          role="slider"
          tabIndex={live ? 0 : -1}
          aria-label={t("songSlider", lang)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pitch * 100)}
          aria-valuetext={noteWords}
          aria-disabled={!live}
          data-testid="song-stave"
          className={cn("relative mt-1 h-[154px] touch-none select-none rounded-md outline-offset-2", live && "cursor-pointer")}
          onPointerDown={(event) => {
            if (!live) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture?.(event.pointerId);
            onSing(pitchAt(event));
          }}
          onPointerMove={(event) => live && singing && onSing(pitchAt(event))}
          onPointerUp={onRest}
          onPointerCancel={onRest}
          onLostPointerCapture={onRest}
          onBlur={onRest}
          onKeyDown={(event) => {
            if (!live) return;
            if (event.key === "ArrowUp" || event.key === "ArrowRight") {
              event.preventDefault();
              onSing((singing ? pitch : 0.5) + 1 / 7);
            } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
              event.preventDefault();
              onSing((singing ? pitch : 0.5) - 1 / 7);
            } else if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              if (event.repeat) return;
              if (singing) onRest();
              else onSing(pitch);
            }
          }}
        >
          <svg viewBox="0 0 350 154" width="100%" height="154" aria-hidden="true" preserveAspectRatio="none">
            <text x="6" y="18" fontSize="10" fontWeight="800" fill="#4A4775">
              {t("songHigh", lang)}
            </text>
            <text x="6" y="146" fontSize="10" fontWeight="800" fill="#4A4775">
              {t("songLow", lang)}
            </text>
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} d={`M46 ${STAVE_TOP + i * ((STAVE_BOTTOM - STAVE_TOP) / 4)}H338`} strokeOpacity="0.5" strokeWidth="1.2" vectorEffect="non-scaling-stroke" style={{ stroke: INK }} />
            ))}
            {paths.map((pts, i) => (
              <polyline key={i} points={pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} fill="none" stroke={PEN} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            ))}
            {head && (
              <>
                {!calm && <circle cx={head[0]} cy={head[1]} r="14" fill={PEN} opacity="0.16" />}
                <circle cx={head[0]} cy={head[1]} r="6" fill={PEN} />
              </>
            )}
          </svg>
        </div>
        <p className="m-0 font-news text-speech italic leading-snug">
          {words.map((word, i) => {
            const lit = live && (i + 0.5) / words.length <= through;
            return (
              <span key={i} style={{ color: lit ? INK : COLOR.switchOff, textDecoration: lit ? `underline ${PEN} 2px` : "none" }}>
                {word}{" "}
              </span>
            );
          })}
        </p>
        <div aria-label={t("songCows", lang)} className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-note text-[#3D3A63]" data-testid="song-cows">
          {COWS.map((cow) => (
            <span key={cow}>
              {/* voice: silent, where each cow has got to, not something said */}
              <b>{cowName(cow, lang)}</b>: {t(`songWhere_${whereStep(song.cows[cow])}`, lang)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- The gate latched: the verdict ---
function SongVerdict({ dealt, song, end, calm, soundOff, lang }) {
  const fee = feeLine(end, { fee: "songFee", again: "songAgain" }, lang);
  const sungIn = COWS.filter((cow) => song.cows[cow] < 1);
  const heard = heardCount(end.heard);
  const whole = end.outcome === "wholeSong";
  return (
    <article aria-label={t(`songOutcome_${end.outcome}`, lang)} data-testid="song-verdict" className={cn("relative rotate-[0.6deg] rounded-[6px] px-4 pb-3.5 pt-4 text-ink", !calm && "motion-safe:animate-pop-in")} style={{ background: PAPER, boxShadow: "0 10px 26px rgba(0,0,0,0.35)" }}>
      <div className="flex justify-between border-b-2 pb-1 font-news text-[11px] font-extrabold uppercase tracking-[1.4px]" style={{ borderColor: LILAC }}>
        <span>{tf("songTonight", lang, { list: dealt.verses.map((v) => v + 1).join(", ") })}</span>
        {!sungIn.length && <span>{t("songAllIn", lang)}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-news text-[26px] font-extrabold leading-tight" data-testid="song-outcome">
          {t(`songOutcome_${end.outcome}`, lang)}
        </span>
        {end.isNew && <span className="inline-block -rotate-6 font-hand text-[20px] font-bold" style={{ color: PEN }}>{t("customNew", lang)}</span>}
      </div>
      <p className="m-0 mt-1.5 text-read leading-snug">
        {t(`songSays_${end.outcome}`, lang)}
        <span className="block text-fine font-extrabold uppercase tracking-[0.08em] text-dim">{t("songSinger", lang)}</span>
      </p>
      {sungIn.length > 0 && <p className="m-0 mt-1.5 text-note text-dim">{tf("songSungIn", lang, { cows: listWords(sungIn.map((cow) => cowName(cow, lang))) })}</p>}
      {whole && (
        <ol className="m-0 mt-2 max-h-[140px] list-decimal overflow-y-auto pl-5 font-news text-[14px] italic leading-snug" aria-label={t("songWhole", lang)}>
          {Array.from({ length: VERSES }, (_, i) => (
            <li key={i}>{t(`songVerse_${i + 1}`, lang)}</li>
          ))}
        </ol>
      )}
      <p className="m-0 mt-2 text-note leading-snug text-[#3D3A63]">{heard >= VERSES ? t("songHeardAll", lang) : tf("songHeard", lang, { n: heard })}</p>
      {soundOff && <p className="m-0 mt-1 font-hand text-[18px] font-bold" style={{ color: PEN }}>{t("songSoundOff", lang)}</p>}
      <p className="m-0 mt-2 border-t pt-2 font-hand text-head font-bold" style={{ color: PEN, borderColor: COLOR.tint.lilac }} data-testid="song-fee">
        {fee}
      </p>
    </article>
  );
}

