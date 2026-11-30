import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Loader2, Play, Plus, RotateCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ShapeGlyph } from "@/components/game/icons";
import { obstacleRadius } from "@/game/physics";
import { askCaddie } from "@/lib/caddie-check";
import {
  ROTATABLE,
  TURNABLE,
  isTurn,
  turnOfPiece,
  GRID,
  MAX_PIECES,
  PIECE_KINDS,
  PLOT,
  checkCourse,
  cleanCourseObstacles,
  courseHole,
  levelCourse,
  opensOf,
  pieceOf,
  pieceToRow,
  playOf,
  plotAt,
  plotCentre,
  topLevel,
} from "@/lib/built-course";
import { MAX_CUSTOM_OBSTACLES, builtLane } from "@/lib/holes";
import { ExtraChecks, ExtrasLayer, GroundBar, GroundKeys, HeroBar, HeroPicker, HeroSlot, obstacleArt } from "./HeroKit";
import { ParRow, VerdictSheet } from "./Verdict";
import { useExtras, viewBox } from "./useExtras";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { COLOR } from "@/design/tokens";

// Course mode of the hole builder (owner, 2026-11-17; the "Puttlandia piece builder" mockups): a grid of plots, a
// tray of pieces, the selected piece's controls, and the caddie's verdict before anything is shared. The pieces and
// every rule about them are src/lib/built-course.js; this file only draws them and passes the player's taps on.

const TYPES = new Set(OBSTACLE_CATALOG.map((entry) => entry.id));
const catalog = (type) => OBSTACLE_CATALOG.find((entry) => entry.id === type) || OBSTACLE_CATALOG[0];
const NAME_KEY = {
  tee: "buildPieceTee",
  straight: "buildPieceStraight",
  corner: "buildPieceCorner",
  climb: "buildPieceClimb",
  sidehill: "buildPieceSidehill",
  "pipe-in": "buildPiecePipeIn",
  "pipe-out": "buildPiecePipeOut",
  green: "buildPieceGreen",
  island: "buildPieceIsland",
};
// The tray's pieces, in the order a hole is built.
const TRAY = ["tee", "straight", "corner", "climb", "sidehill", "pipe-in", "pipe-out", "green", "island"];
// Turf by height: pale at the bottom, deeper as it rises. The board's own colours, not the 3D's.
const LEVEL_TURF = ["#8EE3C1", "#5ACFA2", COLOR.turf, "#0B9A6E", COLOR.turfDark];
const ROT = { n: 0, e: 90, s: 180, w: 270 };
const POINTS_KEY = ["buildPointsN", "buildPointsE", "buildPointsS", "buildPointsW"];
// Marks that point the way of play turn with their piece; a flag, a tee and a pipe's mouth stay upright.
const TURNS_WITH_PLAY = new Set(["climb", "sidehill", "corner", "pipe-out"]);

// A small arrowhead on a turnable obstacle's marker, pointing the way it faces.
export function PointNotch({ turn }) {
  return (
    <span aria-hidden="true" className="absolute inset-0" style={{ transform: `rotate(${turn * 90}deg)` }}>
      <svg width="12" height="9" viewBox="0 0 12 9" className="absolute left-1/2 -translate-x-1/2" style={{ top: -10 }}>
        <path d="M6 0L12 9H0z" fill="rgb(var(--pl-ink))" stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

// A starter course: a tee, a climb, a straight on the upper level and the green.
export const STARTER_COURSE = {
  pieces: [
    [1, 4, PIECE_KINDS.indexOf("tee"), 0, 0],
    [1, 3, PIECE_KINDS.indexOf("climb"), 0, 0],
    [1, 2, PIECE_KINDS.indexOf("straight"), 0, 2],
    [1, 1, PIECE_KINDS.indexOf("green"), 0, 2],
  ],
};

// What a piece has under it, as words for a screen reader and the toolbar.
function heightWords(piece, lang) {
  if (piece.kind === "climb") return tf("buildPieceClimbHeight", lang, { level: piece.level, top: piece.level + 2 });
  if (piece.kind === "sidehill") return `${tf("buildPieceSidehillHeight", lang, { level: piece.level, top: piece.level + 1 })} ${t("buildPieceRolls", lang)}`;
  return tf("buildPieceHeight", lang, { level: piece.level });
}

// The mark in a piece's middle, drawn for the piece as it plays up the screen and turned with it.
function PieceMark({ kind }) {
  const common = { width: "56%", height: "56%", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (kind === "tee") return <svg {...common}><circle cx="12" cy="15" r="4" fill="#FFFFFF" stroke="rgb(var(--pl-ink))" /></svg>;
  if (kind === "climb") return <svg {...common}><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></svg>;
  if (kind === "sidehill") return <svg {...common}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>;
  if (kind === "corner") return <svg {...common}><path d="M10 21v-6a4 4 0 014-4h7" /></svg>;
  if (kind === "pipe-in") return <svg {...common}><circle cx="12" cy="12" r="6" fill="rgb(var(--pl-ink))" /></svg>;
  if (kind === "pipe-out") return <svg {...common}><circle cx="12" cy="13" r="5" fill="rgb(var(--pl-ink))" /><path d="M12 8V3" /><path d="M8 6l4-4 4 4" /></svg>;
  if (kind === "green" || kind === "island") return <svg {...common}><path d="M9 21V4l9 4-9 4" /></svg>;
  return null;
}

// One piece, drawn: its turf at its height, a rail on every side the ball cannot roll through, and its mark.
export function PieceTile({ piece, wallColor, marked = false, selected = false, plain = false }) {
  const opens = opensOf(piece);
  const rail = (dir) => (opens.includes(dir) ? "transparent" : wallColor);
  const island = piece.kind === "island";
  return (
    <span
      aria-hidden="true"
      className="relative block h-full w-full overflow-hidden rounded-tile"
      style={{
        background: island ? COLOR.airmail : LEVEL_TURF[piece.level] || LEVEL_TURF[0],
        borderStyle: "solid",
        borderWidth: 5,
        borderColor: `${rail("n")} ${rail("e")} ${rail("s")} ${rail("w")}`,
        boxShadow: marked ? `inset 0 0 0 4px ${COLOR.popDeep}` : selected ? `inset 0 0 0 4px ${COLOR.gold}` : undefined,
      }}
    >
      {marked && (
        <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-pop-deep font-display text-note font-bold leading-none text-white">!</span>
      )}
      {island && <span className="absolute inset-[22%] rounded-md" style={{ background: LEVEL_TURF[piece.level] || LEVEL_TURF[0] }} />}
      <span
        className={cn("absolute inset-0 flex items-center justify-center", piece.level >= 3 ? "text-white" : "text-ink")}
        style={{ transform: TURNS_WITH_PLAY.has(piece.kind) ? `rotate(${ROT[playOf(piece)]}deg)` : undefined }}
      >
        <PieceMark kind={piece.kind} />
      </span>
      {!plain && piece.kind !== "island" && (
        <span className="absolute right-1 top-1 rounded-full bg-paper px-1.5 text-fine font-extrabold leading-tight text-ink">{piece.level}</span>
      )}
    </span>
  );
}

export function CourseBuilder({ draft, setDraft, theme, lang, wide, header, modeSwitch, nameField, looksField, onTestPlay, onShare, publishing }) {
  const pieces = useMemo(() => (draft.course?.pieces || []).map(pieceOf), [draft.course]);
  // The tee is selected to begin with, so the keys have something to work on.
  const [selected, setSelected] = useState(() => {
    const tee = pieces.find((piece) => piece.kind === "tee");
    return { kind: "plot", c: tee ? tee.c : 1, r: tee ? tee.r : 4 };
  });
  const [verdict, setVerdict] = useState(null); // { key, status: "checking" | "pass" | "fail", result, problem }
  const [sheet, setSheet] = useState(false);
  const [par, setParState] = useState(null);
  // The par shown is the draft's too, so Test play and the share use the same par the builder sees.
  const setPar = (value) => {
    setParState(value);
    setDraft((prev) => ({ ...prev, par: value }));
  };
  const boardRef = useRef(null);
  const drag = useRef(null);
  // The hero and the ground pieces (owner, 2026-11-26): selected as { kind: "hero" } or { kind: "ground", id }.
  const extras = useExtras({
    draft,
    setDraft,
    course: draft.course,
    selected,
    setSelected: (what) => setSelected(what === null ? null : what === "hero" ? { kind: "hero" } : { kind: "ground", id: what }),
    lang,
  });
  const selectedName = selected?.kind === "hero" ? "hero" : selected?.kind === "ground" ? selected.id : null;
  const selectedGround = selected?.kind === "ground" ? extras.ground.find((g) => g.id === selected.id) || null : null;

  // What the verdict is about: the course, its obstacles, its hero and its ground. Any change makes it stale.
  const key = JSON.stringify([draft.course, draft.obstacles.map((obs) => [obs.type, obs.x, obs.z, obs.turn ?? null]), draft.hero || null, extras.ground.map((g) => [g.type, g.x, g.z, g.turn || 0])]);
  const fresh = verdict && verdict.key === key;
  const check = useMemo(() => checkCourse(draft.course), [draft.course]);
  const marked = new Set(check.problems.filter((p) => p.code === "step").flatMap((p) => p.at.map(([c, r]) => `${c},${r}`)));

  const pieceAt = (c, r) => pieces.find((piece) => piece.c === c && piece.r === r) || null;
  const selectedPiece = selected?.kind === "plot" ? pieceAt(selected.c, selected.r) : null;
  const selectedObstacle = selected?.kind === "obs" ? draft.obstacles.find((obs) => obs.id === selected.id) || null : null;

  // The way an obstacle points: its own turn, or (for one set down before obstacles could turn) its piece's way of play.
  const turnOf = (obs) => {
    if (isTurn(obs.turn)) return obs.turn;
    const at = plotAt(obs.x, obs.z);
    const piece = at && pieceAt(at.c, at.r);
    return piece ? turnOfPiece(piece) : 0;
  };
  const turnObstacle = (obs) =>
    setDraft((prev) => ({ ...prev, obstacles: prev.obstacles.map((o) => (o.id === obs.id ? { ...o, turn: (turnOf(o) + 1) % 4 } : o)) }));

  const setPieces = (next) => setDraft((prev) => ({ ...prev, course: { pieces: next.map(pieceToRow) } }));
  // Obstacles that no longer stand on turf (their piece moved or went) go with it.
  const keepObstacles = (course, list) => {
    const kept = cleanCourseObstacles(list, course, TYPES, MAX_CUSTOM_OBSTACLES);
    return list.filter((obs) => kept.some((k) => k.x === Math.round(obs.x * 4) / 4 && k.z === Math.round(obs.z * 4) / 4 && k.type === obs.type));
  };
  const changePieces = (next) =>
    setDraft((prev) => {
      const course = { pieces: next.map(pieceToRow) };
      return { ...prev, course, obstacles: keepObstacles(course, prev.obstacles) };
    });

  const place = (kind) => {
    if (!selected || selected.kind !== "plot") {
      toast(t("buildChoosePlot", lang));
      return;
    }
    const here = pieceAt(selected.c, selected.r);
    const others = pieces.filter((piece) => piece !== here);
    if (!here && pieces.length >= MAX_PIECES) return toast(t("buildPiecesMax", lang));
    if (kind === "tee" && others.some((p) => p.kind === "tee")) return toast(t("buildOneTee", lang));
    if ((kind === "green" || kind === "island") && others.some((p) => p.kind === "green" || p.kind === "island")) return toast(t("buildOneCup", lang));
    if ((kind === "pipe-in" || kind === "pipe-out") && others.some((p) => p.kind === kind)) return toast(t("buildOnePipe", lang));
    const level = Math.min(here ? here.level : 0, topLevel(kind));
    const piece = { c: selected.c, r: selected.r, kind, turn: here ? here.turn : 0, level };
    changePieces([...others, piece]);
  };
  const edit = (changes) => {
    if (!selectedPiece) return;
    changePieces(pieces.map((piece) => (piece === selectedPiece ? { ...piece, ...changes } : piece)));
  };
  const removePiece = () => {
    if (!selectedPiece) return;
    changePieces(pieces.filter((piece) => piece !== selectedPiece));
  };

  // An obstacle goes on the selected piece (or the first piece with room), at the first spot it is allowed.
  const addObstacle = (type) => {
    if (draft.obstacles.length >= MAX_CUSTOM_OBSTACLES) return toast(t("buildMax", lang));
    // The selected piece first, unless it is the tee or the green; then pieces with nothing on them yet; the tee's
    // and the green's own pieces last, so a new obstacle does not crowd the tee or the cup (owner, 2026-11-17).
    const ends = (p) => p.kind === "tee" || p.kind === "green" || p.kind === "island";
    const holds = (p) =>
      draft.obstacles.some((obs) => {
        const at = plotAt(obs.x, obs.z);
        return at && at.c === p.c && at.r === p.r;
      });
    const rank = (p) => (p === selectedPiece && !ends(p) ? 0 : ends(p) ? 3 : holds(p) ? 2 : 1);
    const order = [...pieces].sort((a, b) => rank(a) - rank(b));
    for (const piece of order) {
      const centre = plotCentre(piece.c, piece.r);
      for (const [dx, dz] of [[0, 0], [0, -1.5], [0, 1.5], [-1.5, 0], [1.5, 0], [-1.5, -1.5], [1.5, 1.5], [1.5, -1.5], [-1.5, 1.5]]) {
        // A turnable obstacle starts facing the way of play on its piece.
        const obs = {
          id: `obs-${Date.now().toString(36)}`,
          type,
          x: centre.x + dx,
          z: centre.z + dz,
          speed: 1.2,
          ...(TURNABLE.has(type) ? { turn: turnOfPiece(piece) } : {}),
        };
        const clear = draft.obstacles.every((other) => Math.sqrt((other.x - obs.x) * (other.x - obs.x) + (other.z - obs.z) * (other.z - obs.z)) > obstacleRadius(other.type) + obstacleRadius(type) + 0.2);
        if (clear && cleanCourseObstacles([obs], draft.course, TYPES, 1).length) {
          setDraft((prev) => ({ ...prev, obstacles: [...prev.obstacles, obs] }));
          setSelected({ kind: "obs", id: obs.id });
          return;
        }
      }
    }
    toast(t("buildNoRoom", lang));
  };
  const removeObstacle = (id) => {
    setDraft((prev) => ({ ...prev, obstacles: prev.obstacles.filter((obs) => obs.id !== id) }));
    setSelected(null);
  };

  // Dragging an obstacle: it follows the finger in grid metres, and goes back where it was if it is let go where
  // it may not stand.
  const metresAt = (event) => {
    const rect = drag.current.rect;
    return {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * GRID.cols * PLOT,
      z: ((event.clientY - rect.top) / rect.height - 0.5) * GRID.rows * PLOT,
    };
  };
  const onPointerDown = (event, obs) => {
    setSelected({ kind: "obs", id: obs.id });
    drag.current = { id: obs.id, rect: boardRef.current.getBoundingClientRect(), pointerId: event.pointerId, from: { x: obs.x, z: obs.z } };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const { x, z } = metresAt(event);
    const id = drag.current.id;
    setDraft((prev) => ({ ...prev, obstacles: prev.obstacles.map((obs) => (obs.id === id ? { ...obs, x: Math.round(x * 4) / 4, z: Math.round(z * 4) / 4 } : obs)) }));
  };
  const onPointerUp = (event) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    setDraft((prev) => {
      const obs = prev.obstacles.find((o) => o.id === active.id);
      if (!obs || cleanCourseObstacles([obs], prev.course, TYPES, 1).length) return prev;
      toast(t("buildNoRoom", lang));
      return { ...prev, obstacles: prev.obstacles.map((o) => (o.id === active.id ? { ...o, ...active.from } : o)) };
    });
  };

  // "Check it": the rules first, in words; then the caddie plays it.
  const runCheck = async () => {
    if (!check.ok) {
      setVerdict({ key, status: "fail", problem: check.problems[0].code });
      setSheet(true);
      return;
    }
    // The hero's and the ground's checks next, in their own words.
    const failing = extras.items.find((item) => !item.ok);
    if (failing) {
      setVerdict({ key, status: "fail", problem: "extras", words: failing.why || failing.label });
      setSheet(true);
      return;
    }
    // The hole as it will be shared: cleaned, with its hero and ground.
    const hole = builtLane(draft);
    setVerdict({ key, status: "checking" });
    const result = await askCaddie(hole);
    setVerdict((current) => {
      if (!current || current.key !== key) return current;
      if (result?.ok) return { key, status: "pass", result };
      return { key, status: "fail", problem: result?.reason === "timeout" ? "slow" : "caddie" };
    });
    if (result?.ok) setPar(result.par);
    setSheet(true);
  };
  const fix = () => {
    const course = levelCourse(draft.course);
    setDraft((prev) => ({ ...prev, course, obstacles: keepObstacles(course, prev.obstacles) }));
    setSheet(false);
  };
  const share = () => {
    if (!fresh || verdict.status !== "pass") return;
    setDraft((prev) => ({ ...prev, par }));
    setSheet(false);
    onShare({ par });
  };

  const checking = fresh && verdict.status === "checking";
  const passed = fresh && verdict.status === "pass";

  // --- Drawing ---------------------------------------------------------------------------------------------------
  const cellCount = GRID.cols * GRID.rows;
  const left = (x) => `${((x + (GRID.cols * PLOT) / 2) / (GRID.cols * PLOT)) * 100}%`;
  const top = (z) => `${((z + (GRID.rows * PLOT) / 2) / (GRID.rows * PLOT)) * 100}%`;
  const mouth = pieces.find((p) => p.kind === "pipe-in");
  const exit = pieces.find((p) => p.kind === "pipe-out");

  const board = (
    <div className="flex w-full justify-center rounded-card bg-[#2A5D9F] bg-[linear-gradient(rgb(156_195_240/0.3)_1px,transparent_1px),linear-gradient(90deg,rgb(156_195_240/0.3)_1px,transparent_1px)] bg-[size:20px_20px] p-3.5 roomy:p-4">
      <div
        ref={boardRef}
        role="group"
        aria-label={t("buildBoard", lang)}
        className={cn("relative grid w-full touch-none select-none gap-1.5", wide ? "max-w-[440px]" : "max-w-[340px]")}
        style={{ gridTemplateColumns: `repeat(${GRID.cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cellCount }, (_, i) => {
          const c = i % GRID.cols;
          const r = Math.floor(i / GRID.cols);
          const piece = pieceAt(c, r);
          const isSelected = selected?.kind === "plot" && selected.c === c && selected.r === r;
          const label = piece
            ? tf("buildPlotPiece", lang, { name: t(NAME_KEY[piece.kind], lang), level: piece.level, c: c + 1, r: r + 1 })
            : tf("buildPlotEmpty", lang, { c: c + 1, r: r + 1 });
          return (
            <button
              key={i}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              onClick={() => setSelected({ kind: "plot", c, r })}
              className="aspect-square rounded-tile p-0"
            >
              {piece ? (
                <PieceTile piece={piece} wallColor={theme.wallColor} marked={marked.has(`${c},${r}`)} selected={isSelected} />
              ) : (
                <span
                  aria-hidden="true"
                  className={cn("block h-full w-full rounded-tile border-2 border-dashed", isSelected ? "border-gold bg-white/20" : "border-white/40")}
                />
              )}
            </button>
          );
        })}
        {mouth && exit && (
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${GRID.cols * PLOT} ${GRID.rows * PLOT}`} preserveAspectRatio="none">
            <line
              x1={plotCentre(mouth.c, mouth.r).x + (GRID.cols * PLOT) / 2}
              y1={plotCentre(mouth.c, mouth.r).z + (GRID.rows * PLOT) / 2}
              x2={plotCentre(exit.c, exit.r).x + (GRID.cols * PLOT) / 2}
              y2={plotCentre(exit.c, exit.r).z + (GRID.rows * PLOT) / 2}
              stroke="rgb(31 27 77)"
              strokeWidth="0.35"
              strokeDasharray="1 0.8"
            />
          </svg>
        )}
        <ExtrasLayer
          view={viewBox(extras.view)}
          preserve="none"
          shift={extras.placed?.offset ? { x: extras.placed.offset.x, z: extras.placed.offset.z } : undefined}
          placed={extras.placed}
          ground={extras.ground}
          groundIssues={extras.groundIssues}
          selected={selectedName}
          crowded={extras.crowded}
          obstacles={extras.cleaned}
          lang={lang}
          heroHandlers={extras.heroHandlers}
          groundHandlers={extras.groundHandlers}
        />
        {draft.obstacles.map((obs) => {
          const entry = catalog(obs.type);
          const active = selected?.kind === "obs" && selected.id === obs.id;
          return (
            <div key={obs.id} className={cn("absolute", active && "z-sign")} style={{ left: left(obs.x), top: top(obs.z) }}>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 flex aspect-square -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
                style={{
                  width: `${Math.max(22, ((obstacleRadius(obs.type) * 2) / (GRID.cols * PLOT)) * (wide ? 440 : 320))}px`,
                  background: entry.color,
                  boxShadow: active ? "0 0 0 3px #FFFFFF, 0 0 0 6px rgb(var(--pl-ink))" : "0 0 0 2px rgb(var(--pl-ink) / 0.55)",
                }}
              >
                <ShapeGlyph shape={entry.shape} size={12} color="#FFFFFF" />
                {ROTATABLE.has(obs.type) && <PointNotch turn={turnOf(obs)} />}
              </span>
              <button
                type="button"
                aria-label={entry.name}
                aria-pressed={active}
                onPointerDown={(event) => onPointerDown(event, obs)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className="absolute left-0 top-0 h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full"
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  const iconKey = (Icon, label, onClick, disabled = false) => (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="btn btn-icon shrink-0">
      <Icon aria-hidden="true" size={20} strokeWidth={2.8} />
    </button>
  );
  const toolbar = (
    <div className={cn("flex min-h-[68px] items-center gap-2 rounded-card px-3 py-2.5", wide ? "bg-tint-sand" : "bg-white shadow-lip")}>
      <div aria-live="polite" className="min-w-0 flex-1">
        {selectedPiece ? (
          <>
            <p className="text-read font-extrabold leading-tight">{t(NAME_KEY[selectedPiece.kind], lang)}</p>
            <p className="text-note font-bold text-dim">{heightWords(selectedPiece, lang)}</p>
          </>
        ) : selectedObstacle ? (
          <>
            <p className="text-read font-extrabold leading-tight">{catalog(selectedObstacle.type).name}</p>
            {ROTATABLE.has(selectedObstacle.type) && (
              <p className="text-note font-bold text-dim">
                {t(POINTS_KEY[turnOf(selectedObstacle)], lang)}{" "}
                {t(selectedObstacle.type === "windmill" || selectedObstacle.type === "bumper" ? "buildTurnPlays" : "buildTurnLooks", lang)}
              </p>
            )}
          </>
        ) : (
          <p className="text-note font-bold text-dim">{selected?.kind === "plot" ? t("buildEmptyPlot", lang) : t("buildChoosePlot", lang)}</p>
        )}
      </div>
      {selectedPiece && (
        <>
          {iconKey(RotateCw, t("buildRotate", lang), () => edit({ turn: (selectedPiece.turn + 1) % 4 }))}
          {iconKey(ArrowUp, t("buildRaise", lang), () => edit({ level: selectedPiece.level + 1 }), selectedPiece.level >= topLevel(selectedPiece.kind))}
          {iconKey(ArrowDown, t("buildLower", lang), () => edit({ level: selectedPiece.level - 1 }), selectedPiece.level <= 0)}
          {iconKey(Trash2, t("buildRemove", lang), removePiece)}
        </>
      )}
      {selectedObstacle &&
        ROTATABLE.has(selectedObstacle.type) &&
        iconKey(RotateCw, tf("buildTurnAria", lang, { name: catalog(selectedObstacle.type).name }), () => turnObstacle(selectedObstacle))}
      {selectedObstacle && iconKey(Trash2, tf("buildRemoveAria", lang, { name: catalog(selectedObstacle.type).name }), () => removeObstacle(selectedObstacle.id))}
    </div>
  );

  // The selected hero's or ground piece's own bar takes the toolbar's place.
  const bar =
    selected?.kind === "hero" && extras.hero ? (
      <HeroBar
        hero={extras.hero}
        built={extras.built}
        offered={extras.offered}
        course
        lang={lang}
        onVariant={extras.variant}
        onMirror={extras.mirror}
        onTiming={extras.newTiming}
        onRemove={extras.removeHero}
      />
    ) : selectedGround ? (
      <GroundBar piece={selectedGround} lang={lang} onTurn={() => extras.turnGround(selectedGround.id)} onRemove={() => extras.removeGround(selectedGround.id)} />
    ) : (
      toolbar
    );
  const heroSlot = <HeroSlot hero={extras.hero} built={extras.built} lang={lang} onOpen={extras.openPicker} />;
  const picker = (
    <HeroPicker
      open={extras.picker}
      onClose={extras.closePicker}
      offered={extras.offered}
      choice={extras.choice}
      setChoice={extras.setChoice}
      onPut={extras.put}
      wide={wide}
      lang={lang}
    />
  );

  const pieceKey = (kind, size) => (
    <button
      key={kind}
      type="button"
      onClick={() => place(kind)}
      className="btn flex shrink-0 flex-col items-center gap-1 rounded-tile bg-white px-1.5 pb-1.5 pt-2 shadow-lip"
      style={{ minWidth: size + 18 }}
    >
      <span className="block" style={{ width: size, height: size }}>
        <PieceTile piece={{ kind, turn: 0, level: 0, c: 0, r: 0 }} wallColor={theme.wallColor} plain />
      </span>
      <span className="whitespace-nowrap text-fine font-extrabold">{t(NAME_KEY[kind], lang)}</span>
    </button>
  );
  const obstacleKey = (entry) => (
    <button
      key={entry.id}
      type="button"
      aria-label={tf("buildAdd", lang, { name: entry.name })}
      title={t(`obstacleWhat_${entry.id}`, lang)}
      onClick={() => addObstacle(entry.id)}
      className={cn(
        "btn shrink-0 gap-2 rounded-tile bg-white px-2.5 font-body text-sm font-extrabold shadow-lip",
        wide ? "h-auto min-h-14 justify-start py-2 text-left" : "h-[74px] flex-col justify-center gap-1 px-2",
      )}
    >
      <img src={obstacleArt(entry.id)} alt="" width={wide ? 44 : 32} height={wide ? 44 : 32} loading="lazy" className={cn("shrink-0 rounded-lg object-cover", wide ? "h-11 w-11" : "h-8 w-8")} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className={cn("truncate", !wide && "text-fine")}>{entry.shortName}</span>
        {wide && <span className="text-fine font-bold text-dim">{t(`obstacleWhat_${entry.id}`, lang)}</span>}
      </span>
      {wide && <Plus aria-hidden="true" size={16} strokeWidth={3} className="ml-auto shrink-0 text-dim" />}
    </button>
  );

  const counts = <p className="text-note font-bold text-dim">{tf("buildPieceCount", lang, { n: pieces.length, m: draft.obstacles.length })}</p>;
  const tick = (done, label) => (
    <li className="flex items-center gap-2 text-read font-extrabold">
      {done ? (
        <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-turf-dark text-white">
          <Check aria-hidden="true" size={14} strokeWidth={3.4} />
        </span>
      ) : (
        <span aria-hidden="true" className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-dashed border-dash" />
      )}
      <span className={done ? "" : "text-dim"}>{label}</span>
    </li>
  );
  const levelled = !check.problems.some((p) => p.code === "step");
  const linked = check.ok || (!check.problems.some((p) => ["no-tee", "no-cup", "cut-off", "pipe-pair"].includes(p.code)) && levelled);
  const checks = (
    <div className="flex flex-col gap-2">
      <h2 className="eyebrow">{t("buildChecks", lang)}</h2>
      <ul className="flex flex-col gap-2">
        {tick(linked, t("buildCheckLinked", lang))}
        {tick(levelled, t("buildCheckLevel", lang))}
      </ul>
      <ExtraChecks items={extras.items} lang={lang} onFix={extras.fix} showTitle={false} />
      <ul className="flex flex-col gap-2">{tick(passed, t("buildCheckCaddie", lang))}</ul>
    </div>
  );

  const keys = (
    <div className="grid grid-cols-2 gap-3 pt-1">
      <button type="button" onClick={onTestPlay} disabled={!courseHole(draft.course, [])} className="btn btn-secondary mb-1.5 h-16 whitespace-nowrap text-xl">
        <Play aria-hidden="true" size={20} className="fill-current" />
        {t("buildTest", lang)}
      </button>
      {passed ? (
        <button type="button" onClick={() => setSheet(true)} className="btn btn-primary mb-1.5 text-xl">
          {t("buildPublish", lang)}
        </button>
      ) : (
        <button type="button" onClick={runCheck} disabled={checking} aria-busy={checking} className="btn btn-primary mb-1.5 gap-2 text-xl">
          {checking && <Loader2 aria-hidden="true" size={20} className="animate-spin" />}
          <span aria-live="polite">{checking ? t("buildChecking", lang) : t("buildCheckIt", lang)}</span>
        </button>
      )}
    </div>
  );

  // The caddie's verdict: playable (par, name, share) or not yet (why, and a way back).
  const result = fresh ? verdict : null;
  const caddiePar = passed ? verdict.result.par : null;
  const parRow = <ParRow passed={passed} par={par} caddiePar={caddiePar} setPar={setPar} lang={lang} tinted={wide && !sheet} />;
  const verdictSheet = (
    <VerdictSheet
      wide={wide}
      open={sheet}
      setOpen={setSheet}
      result={result}
      parRow={parRow}
      nameField={nameField}
      onShare={share}
      publishing={publishing}
      onFix={result?.status === "fail" && result.problem === "step" ? fix : result?.status === "fail" && result.problem === "extras" && extras.fix ? () => (extras.fix(), setSheet(false)) : null}
      lang={lang}
    />
  );

  if (wide) {
    return (
      <>
        <div className="flex items-center gap-6">
          <div className="min-w-0 flex-1">{header}</div>
          <div className="w-80 shrink-0">{modeSwitch}</div>
        </div>
        <div className="grid grid-cols-[240px_minmax(0,1fr)_380px] items-start gap-8">
          <div className="flex flex-col gap-3">
            {heroSlot}
            <h2 className="eyebrow mt-2">{t("buildPieces", lang)}</h2>
            <div className="grid grid-cols-2 gap-2.5">{TRAY.map((kind) => pieceKey(kind, 52))}</div>
            <h2 className="eyebrow mt-2">{t("buildObstacles", lang)}</h2>
            <div className="flex flex-col gap-2">{OBSTACLE_CATALOG.map(obstacleKey)}</div>
            <div className="mt-2">
              <GroundKeys lang={lang} onAdd={extras.addGround} />
            </div>
          </div>
          <div className="flex justify-center">{board}</div>
          <section className="flex flex-col gap-4 rounded-sheet bg-white p-7 shadow-lip">
            {bar}
            {nameField}
            {looksField}
            {checks}
            {parRow}
            {counts}
            {keys}
          </section>
        </div>
        {verdictSheet}
        {picker}
      </>
    );
  }
  return (
    <>
      {header}
      {modeSwitch}
      {board}
      {bar}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-3">
        {heroSlot}
        <GroundKeys lang={lang} onAdd={extras.addGround} />
      </div>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 pt-0.5" role="group" aria-label={t("buildPieces", lang)}>
        {TRAY.map((kind) => pieceKey(kind, 40))}
        <span aria-hidden="true" className="mx-1 w-px shrink-0 self-stretch bg-dash" />
        {OBSTACLE_CATALOG.map(obstacleKey)}
      </div>
      {counts}
      {parRow}
      {looksField}
      {keys}
      {verdictSheet}
      {picker}
    </>
  );
}
