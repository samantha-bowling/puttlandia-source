// The hole builder's hero and ground pieces, as editing state shared by the quick lane and course mode (owner,
// 2026-11-26). The rules are src/lib/built-hero.js; this works out what to draw and what the player's taps and drags
// do to the draft. A draft carries `hero` (its shape as a link has it) and `ground` (pieces with an `id` for the
// screen, dropped when the hole is cleaned).
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { obstacleRadius } from "@/game/physics";
import { MAX_GROUND, groundProblem, groundRect, heroesOffered, placeHero } from "@/lib/built-hero";
import { GRID, PLOT, cleanCourse, cleanCourseObstacles, pieceOf, playOf, plotAt, plotCentre } from "@/lib/built-course";
import { MAX_CUSTOM_OBSTACLES, cleanBuiltHole } from "@/lib/holes";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { dayKey } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { extraCheckItems } from "./HeroKit";

const TYPES = new Set(OBSTACLE_CATALOG.map((entry) => entry.id));
const VEC = { n: { x: 0, z: -1 }, e: { x: 1, z: 0 }, s: { x: 0, z: 1 }, w: { x: -1, z: 0 } };
const quarter = (n) => Math.round(n * 4) / 4;
const LANE = { w: 7.5, l: 18 };

// The quick lane's view, and the course board's (grid metres).
export const LANE_VIEW = { x: -LANE.w / 2, z: -LANE.l / 2, w: LANE.w, h: LANE.l };
export const COURSE_VIEW = { x: (-GRID.cols * PLOT) / 2, z: (-GRID.rows * PLOT) / 2, w: GRID.cols * PLOT, h: GRID.rows * PLOT };
export const viewBox = (v) => `${v.x} ${v.z} ${v.w} ${v.h}`;

export function useExtras({ draft, setDraft, course, selected, setSelected, lang }) {
  const view = course ? COURSE_VIEW : LANE_VIEW;
  const offered = useMemo(() => heroesOffered(dayKey()), []);
  const [picker, setPicker] = useState(false);
  const [choice, setChoice] = useState(null);
  const drag = useRef(null);

  // The obstacles as the hole will have them (cleaned), which the hero's checks are about.
  const cleaned = useMemo(() => {
    if (course) return cleanCourseObstacles(draft.obstacles, course, TYPES, MAX_CUSTOM_OBSTACLES);
    return cleanBuiltHole({ obstacles: draft.obstacles }).obstacles;
  }, [draft.obstacles, course]);
  const hero = draft.hero || null;
  const ground = draft.ground || [];
  const placed = useMemo(() => (hero ? placeHero(hero, course, cleaned) : null), [hero, course, cleaned]);
  const groundIssues = useMemo(() => ground.map((piece, i) => groundProblem(piece, course, cleaned, placed && !placed.problems.length ? hero : null, ground.slice(0, i))), [ground, course, cleaned, placed, hero]);
  const items = extraCheckItems({ hero, placed, groundIssues, hasGround: ground.length > 0, lang });
  const ok = items.every((item) => item.ok) && (!hero || Boolean(placed));
  const crowded = placed?.problems.find((p) => p.code === "hero-crowded")?.ids || [];

  const patch = (changes) => setDraft((prev) => ({ ...prev, ...changes }));
  const setHero = (next) => setDraft((prev) => ({ ...prev, hero: next }));

  // --- Choosing and placing a hero ----------------------------------------------------------------------------------
  const openPicker = () => {
    setChoice(hero ? { k: hero.k, v: hero.v } : null);
    setPicker(true);
  };
  // The first spot its checks pass (an obstacle in its way aside: "Fix it for me" moves those), or the best there is.
  const spotFor = (pick) => {
    const tries = [];
    if (!course) {
      for (let i = 0; i <= 44; i++) tries.push({ ...pick, z: quarter(((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / 4) });
    } else {
      const pieces = cleanCourse(course).pieces.map(pieceOf).filter((p) => p.kind === "straight");
      const first = selected && selected.kind === "plot" ? pieces.find((p) => p.c === selected.c && p.r === selected.r) : null;
      for (const p of [first, ...pieces].filter(Boolean)) for (const s of [0, -0.5, 0.5, -1, 1, -1.5, 1.5, -2, 2, -2.5, 2.5, -3, 3]) tries.push({ ...pick, c: p.c, r: p.r, s });
    }
    const keepM = hero?.m ? { m: 1 } : {};
    const score = (spot) => {
      const placedHere = placeHero({ ...spot, ...keepM }, course, cleaned);
      if (!placedHere) return 99;
      return placedHere.problems.filter((p) => p.code !== "hero-crowded").length * 10 + (placedHere.problems.length ? 1 : 0);
    };
    let best = tries[0];
    let bestScore = Infinity;
    for (const spot of tries) {
      const s = score(spot);
      if (s < bestScore) {
        best = spot;
        bestScore = s;
        if (s === 0) break;
      }
    }
    return best ? { ...best, ...keepM, ...(hero?.d ? { d: hero.d } : {}) } : null;
  };
  const put = () => {
    if (!choice) return;
    if (course && !cleanCourse(course).pieces.map(pieceOf).some((p) => p.kind === "straight")) {
      toast(t("buildHeroNoStraight", lang));
      return;
    }
    const spot = hero && hero.k === choice.k ? { ...hero, v: choice.v } : spotFor({ k: choice.k, v: choice.v });
    if (spot) setHero(spot);
    setSelected("hero");
    setPicker(false);
  };
  const removeHero = () => {
    setDraft((prev) => {
      const { hero: gone, ...rest } = prev;
      return rest;
    });
    setSelected(null);
  };
  const mirror = () => hero && setHero(hero.m ? withoutKey(hero, "m") : { ...hero, m: 1 });
  const newTiming = () => {
    if (!hero) return;
    // Any of the other ninety-nine timings.
    const d = 1 + Math.floor(Math.random() * 99);
    setHero(d === (hero.d || 0) ? withoutKey(hero, "d") : { ...hero, d });
  };
  const variant = (v) => hero && setHero({ ...hero, v });

  // --- Ground pieces ------------------------------------------------------------------------------------------------
  const addGround = (type) => {
    if (ground.length >= MAX_GROUND) return toast(t("buildGroundMax", lang));
    const id = `g-${Date.now().toString(36)}`;
    const base = { id, type, ...(type === "gust" ? { turn: 1 } : {}) };
    const centres = [];
    if (!course) for (const z of [0, -3, 3, -1.5, 1.5, -4.5, 4.5, -6, 6]) centres.push({ x: 0, z });
    else for (const piece of cleanCourse(course).pieces.map(pieceOf)) centres.push(plotCentre(piece.c, piece.r));
    const heroOk = placed && !placed.problems.length ? hero : null;
    const spot = centres.find((c) => !groundProblem({ ...base, ...c }, course, cleaned, heroOk) && !ground.some((g) => Math.abs(g.x - c.x) < 1 && Math.abs(g.z - c.z) < 1));
    const piece = { ...base, ...(spot || centres[0] || { x: 0, z: 0 }) };
    patch({ ground: [...ground, piece] });
    setSelected(id);
  };
  const turnGround = (id) => patch({ ground: ground.map((g) => (g.id === id ? withTurn(g, ((g.turn || 0) + 1) % 4) : g)) });
  const removeGround = (id) => {
    patch({ ground: ground.filter((g) => g.id !== id) });
    setSelected(null);
  };

  // --- Dragging and keys --------------------------------------------------------------------------------------------
  const metresAt = (event, svg) => {
    const rect = svg.getBoundingClientRect();
    return { x: view.x + ((event.clientX - rect.left) / rect.width) * view.w, z: view.z + ((event.clientY - rect.top) / rect.height) * view.h };
  };
  const moveHeroTo = (point) => {
    if (!hero) return;
    if (!course) return setHero({ ...hero, z: Math.max(-8, Math.min(8, quarter(point.z))) });
    // On a course: onto the straight under the finger, along its way of play.
    const plot = plotAt(point.x, point.z);
    const piece = plot && cleanCourse(course).pieces.map(pieceOf).find((p) => p.c === plot.c && p.r === plot.r);
    if (!piece || piece.kind !== "straight") return;
    const centre = plotCentre(piece.c, piece.r);
    const f = VEC[playOf(piece)];
    const s = Math.max(-PLOT / 2, Math.min(PLOT / 2, quarter((point.x - centre.x) * f.x + (point.z - centre.z) * f.z)));
    setHero({ ...hero, c: piece.c, r: piece.r, s: s + 0 });
  };
  const moveGroundTo = (id, point) =>
    setDraft((prev) => ({
      ...prev,
      ground: (prev.ground || []).map((g) => {
        if (g.id !== id) return g;
        const r = groundRect(g);
        const halfW = (course ? GRID.cols * PLOT : LANE.w) / 2 - r.w / 2;
        const halfD = (course ? GRID.rows * PLOT : LANE.l) / 2 - r.d / 2;
        return { ...g, x: Math.max(-halfW, Math.min(halfW, quarter(point.x))) + 0, z: Math.max(-halfD, Math.min(halfD, quarter(point.z))) + 0 };
      }),
    }));
  const pointer = (what, from) => ({
    onPointerDown: (event) => {
      event.stopPropagation();
      setSelected(what === "hero" ? "hero" : what);
      const svg = event.currentTarget.ownerSVGElement;
      const start = metresAt(event, svg);
      drag.current = { what, svg, pointerId: event.pointerId, start, from };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove: (event) => {
      const active = drag.current;
      if (!active || active.pointerId !== event.pointerId || active.what !== what) return;
      const now = metresAt(event, active.svg);
      const to = { x: active.from.x + now.x - active.start.x, z: active.from.z + now.z - active.start.z };
      if (what === "hero") moveHeroTo(to);
      else moveGroundTo(what, to);
    },
    onPointerUp: (event) => {
      if (drag.current?.pointerId === event.pointerId) drag.current = null;
    },
    onPointerCancel: () => {
      drag.current = null;
    },
  });
  const keys = (what, from) => ({
    onKeyDown: (event) => {
      const step = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[event.key];
      if (step) {
        event.preventDefault();
        const to = { x: from.x + step[0], z: from.z + step[1] };
        if (what === "hero") moveHeroTo(to);
        else moveGroundTo(what, to);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        if (what === "hero") removeHero();
        else removeGround(what);
      }
    },
    onFocus: () => setSelected(what),
  });
  // Where the hero's middle is, in the view's metres (a course's in grid metres).
  const heroAt = () => {
    if (!placed) return { x: 0, z: 0 };
    if (!course) return { x: 0, z: hero.z };
    const centre = plotCentre(hero.c, hero.r);
    const piece = cleanCourse(course).pieces.map(pieceOf).find((p) => p.c === hero.c && p.r === hero.r);
    const f = piece ? VEC[playOf(piece)] : { x: 0, z: 0 };
    return { x: centre.x + f.x * hero.s, z: centre.z + f.z * hero.s };
  };
  const heroHandlers = placed ? { ...pointer("hero", heroAt()), ...keys("hero", heroAt()) } : {};
  const groundHandlers = (piece) => ({ ...pointer(piece.id, { x: piece.x, z: piece.z }), ...keys(piece.id, { x: piece.x, z: piece.z }) });

  // --- "Fix it for me": obstacles and ground out of the hero's band ----------------------------------------------
  const fix = () => {
    if (!placed) return;
    const band = placed.band;
    const shift = placed.offset || { x: 0, z: 0 };
    // The band in the draft's own metres (a course's grid metres).
    const b = { x: band.x + shift.x, z: band.z + shift.z, w: band.w, d: band.d };
    const inBand = (x, z, pad) => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad;
    const along = b.d >= b.w ? "z" : "x";
    const fits = (obs) => (course ? cleanCourseObstacles([obs], course, TYPES, 1).length > 0 : Math.abs(obs.x) <= 2.8 && Math.abs(obs.z) <= 5.5);
    let left = 0;
    const obstacles = draft.obstacles.map((obs) => {
      const pad = obstacleRadius(obs.type) + 0.45;
      if (!inBand(obs.x, obs.z, pad)) return obs;
      const edge = (side) => quarter((along === "z" ? b.z : b.x) + side * ((along === "z" ? b.d : b.w) / 2 + pad + 0.1));
      const options = [1, -1].map((side) => (along === "z" ? { ...obs, z: edge(side) } : { ...obs, x: edge(side) })).filter(fits);
      options.sort((p, q) => Math.abs(p.z - obs.z) + Math.abs(p.x - obs.x) - (Math.abs(q.z - obs.z) + Math.abs(q.x - obs.x)));
      if (!options.length) left++;
      return options[0] || obs;
    });
    const next = (draft.ground || []).filter((g, i) => groundIssues[i] !== "ground-hero");
    setDraft((prev) => ({ ...prev, obstacles, ground: next }));
    if (left) toast(t("buildNoRoom", lang));
  };

  return {
    view,
    offered,
    hero,
    ground,
    placed,
    built: placed?.built || hero?.v,
    groundIssues,
    items,
    ok,
    crowded,
    cleaned,
    picker,
    openPicker,
    closePicker: () => setPicker(false),
    choice,
    setChoice,
    put,
    removeHero,
    mirror,
    newTiming,
    variant,
    addGround,
    turnGround,
    removeGround,
    heroHandlers,
    groundHandlers,
    fix: placed && (crowded.length || groundIssues.includes("ground-hero")) ? fix : null,
  };
}

function withoutKey(object, key) {
  const { [key]: gone, ...rest } = object;
  return rest;
}
function withTurn(piece, turn) {
  return turn ? { ...piece, turn } : withoutKey(piece, "turn");
}
