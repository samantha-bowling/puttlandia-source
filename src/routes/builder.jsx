import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Flag, Loader2, Lock, Minus, PackageCheck, Play, Plus, RotateCw, Send, Shuffle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GameIcon, ShapeGlyph } from "@/components/game/icons";
import { Modal, Screen, ScreenHeader, Segmented, Sheet } from "@/components/game/ui";
import { obstacleRadius } from "@/game/physics";
import { keepHole } from "@/lib/hole-drawer";
import { CUSTOM_LANE, LATER_LOOKS, MAX_CUSTOM_OBSTACLES, UNTITLED_HOLE, builtLane, cleanBuiltHole, holeToLinkCode, loadDraft, lookById, saveDraft } from "@/lib/holes";
import { askCaddie } from "@/lib/caddie-check";
import { BUILDER_MIXES, dealTypes, mixPreview } from "@/lib/game-data/builder-mixes";
import { ExtraChecks, ExtrasLayer, GroundBar, GroundKeys, HeroBar, HeroPicker, HeroSlot, MixDots, obstacleArt } from "@/components/game/course-builder/HeroKit";
import { ParRow, VerdictSheet } from "@/components/game/course-builder/Verdict";
import { useExtras, viewBox } from "@/components/game/course-builder/useExtras";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { SEASONAL_THEMES } from "@/lib/game-data/calendar";
import { t, tf } from "@/lib/i18n";
import { nameToParam } from "@/lib/names";
import { shareLink } from "@/lib/share";
import { usePuttlandiaSession } from "@/lib/player-session";
import { updateSave } from "@/lib/player-store";
import { recordBuilderAction } from "@/lib/save";
import { cn } from "@/lib/utils";
import { DeskScreen, DeskStage, useWideScreen } from "@/design/desk";
import { CourseBuilder, PointNotch, STARTER_COURSE } from "@/components/game/course-builder/CourseBuilder";
import { ROTATABLE } from "@/lib/built-course";
import { usePapers } from "@/lib/use-papers";
import { worldState } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";

// The hole builder. A top-down blueprint you edit by dragging, and "Test play" to try it for real in 3D.
// The blueprint is an editing control, not the game: the hole itself is only ever drawn by the engine.
// "Share" puts the whole hole inside a link (src/lib/holes.js): no account, no database, nobody's details.
export const Route = createFileRoute("/builder")({
  head: () => ({ meta: [{ title: "Build a hole: Puttlandia" }] }),
  component: BuilderScreen,
});

const STARTER = {
  title: "",
  par: 3,
  themeId: SEASONAL_THEMES[0].id,
  obstacles: [
    { id: "b-1", type: "windmill", x: 0, z: -1.5, speed: 1.3 },
    { id: "b-2", type: "flamingo", x: -1.6, z: 1.2, speed: 1 },
    { id: "b-3", type: "gnome", x: 1.5, z: -3.2, speed: 1 },
    { id: "b-4", type: "boost", x: 0, z: 3, speed: 1 },
  ],
};

// What the quick lane's hero and ground editing sees while course mode is in use (course mode has its own).
const NO_EXTRAS = { obstacles: [] };

// How long packing a hole into a link may take before it is called failed.
const PACK_WAIT_MS = 8000;

// Obstacles stay this far inside the lane, clear of the tee and the cup.
const LIMIT = { x: 2.8, z: 5.5 };
const clamp = (value, limit) => Number(Math.max(-limit, Math.min(limit, value)).toFixed(2));
const catalog = (type) => OBSTACLE_CATALOG.find((entry) => entry.id === type) || OBSTACLE_CATALOG[0];

// Where on the blueprint a point of the lane sits, as percentages.
const left = (x) => `${((x + CUSTOM_LANE.width / 2) / CUSTOM_LANE.width) * 100}%`;
const top = (z) => `${((z + CUSTOM_LANE.length / 2) / CUSTOM_LANE.length) * 100}%`;

function BuilderScreen() {
  const navigate = useNavigate();
  const { save, lang } = usePuttlandiaSession();
  const [draft, setDraft] = useState(STARTER);
  const [selected, setSelected] = useState(null);
  const [publishing, setPublishing] = useState(false);
  // The hole once it is packed: { title, code, url }. Its own dialog says so and offers the ways on from there.
  const [packed, setPacked] = useState(null);
  const linkRef = useRef(null);
  const laneRef = useRef(null);
  const wide = useWideScreen();
  const drag = useRef(null);

  // The blueprint's width on screen, so obstacles can be drawn to scale.
  const [laneWidth, setLaneWidth] = useState(190);
  useEffect(() => {
    const lane = laneRef.current;
    if (!lane || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => setLaneWidth(lane.clientWidth));
    observer.observe(lane);
    return () => observer.disconnect();
    // The blueprint is a new element when the layout turns between a phone's and a computer's.
  }, [wide]);

  // A draft survives a trip to "Test play" and back.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const saved = loadDraft();
    if (saved?.obstacles) setDraft({ ...STARTER, ...saved });
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) saveDraft(draft);
  }, [restored, draft]);

  const theme = lookById(draft.themeId);
  // The looks on offer (owner, 2026-11-16): each province's once it is open on the map. The founding four and the
  // season's fair are open to everyone; the frontier's arrive as they open, and the next one waits, locked, to say so.
  const progress = useWorldProgress();
  const papers = usePapers();
  const looks = useMemo(() => {
    const world = worldState(progress, { now: new Date(), papers });
    const open = new Set(world.all.filter((province) => province.state === "open").map((province) => province.theme.id));
    const later = LATER_LOOKS.filter((look) => open.has(look.id));
    // The next gate on the frontier: never a province that has not arrived yet (the province calendar).
    const next = world.all.find((province) => province.kind === "frontier" && province.state !== "open" && province.arrived !== false);
    const teaser = next ? LATER_LOOKS.find((look) => look.id === next.theme.id) : null;
    return [...SEASONAL_THEMES.map((look) => ({ look, open: true })), ...later.map((look) => ({ look, open: true })), ...(teaser ? [{ look: teaser, open: false }] : [])];
  }, [progress, papers]);
  const selectedObstacle = draft.obstacles.find((obs) => obs.id === selected) || null;
  // The hero and the ground pieces (owner, 2026-11-26). Only the quick lane's: course mode keeps its own.
  const extras = useExtras({ draft: draft.course ? NO_EXTRAS : draft, setDraft, course: null, selected, setSelected, lang });
  const selectedGround = extras.ground.find((g) => g.id === selected) || null;
  // The caddie plays a quick hole that has a hero before it is shared, and sets its par (owner, 2026-11-26).
  const [verdict, setVerdict] = useState(null); // { key, status: "checking" | "pass" | "fail", result, problem, words }
  const [sheet, setSheet] = useState(false);
  const [mixes, setMixes] = useState(false);
  const [mix, setMix] = useState(BUILDER_MIXES[0].id);
  const verdictKey = JSON.stringify([draft.obstacles.map((obs) => [obs.type, obs.x, obs.z, obs.turn || 0]), draft.hero || null, extras.ground.map((g) => [g.type, g.x, g.z, g.turn || 0])]);
  const fresh = verdict && verdict.key === verdictKey;
  const passed = Boolean(extras.hero) && fresh && verdict.status === "pass";
  const checking = fresh && verdict?.status === "checking";
  const full = draft.obstacles.length >= MAX_CUSTOM_OBSTACLES;

  const patch = (changes) => setDraft((prev) => ({ ...prev, ...changes }));
  const move = (id, x, z) =>
    setDraft((prev) => ({
      ...prev,
      obstacles: prev.obstacles.map((obs) => (obs.id === id ? { ...obs, x: clamp(x, LIMIT.x), z: clamp(z, LIMIT.z) } : obs)),
    }));
  const remove = (id) => {
    setDraft((prev) => ({ ...prev, obstacles: prev.obstacles.filter((obs) => obs.id !== id) }));
    setSelected(null);
  };

  const add = (type) => {
    if (full) {
      toast(t("buildMax", lang));
      return;
    }
    // Drop it on the centre line, in the first gap.
    const spot = [0, -2, 2, -4, 4, -1, 1, -3, 3, -5, 5].find((z) => draft.obstacles.every((obs) => Math.hypot(obs.x, obs.z - z) > 1.3)) ?? 0;
    const id = `obs-${Date.now().toString(36)}`;
    setDraft((prev) => ({ ...prev, obstacles: [...prev.obstacles, { id, type, x: 0, z: spot, speed: 1.2 }] }));
    setSelected(id);
  };

  // Dragging: the obstacle follows the finger, in lane coordinates.
  const onPointerDown = (event, obs) => {
    setSelected(obs.id);
    const rect = laneRef.current.getBoundingClientRect();
    drag.current = { id: obs.id, rect, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const x = ((event.clientX - active.rect.left) / active.rect.width - 0.5) * CUSTOM_LANE.width;
    const z = ((event.clientY - active.rect.top) / active.rect.height - 0.5) * CUSTOM_LANE.length;
    move(active.id, x, z);
  };
  const onPointerUp = (event) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };
  const onKeyDown = (event, obs) => {
    const step = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[event.key];
    if (step) {
      event.preventDefault();
      move(obs.id, obs.x + step[0], obs.z + step[1]);
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(obs.id);
    }
  };

  const testPlay = () => {
    if (extras.hero && extras.placed?.problems.length) toast(t("buildHeroSitsOut", lang));
    saveDraft(draft);
    navigate({ to: "/play", search: { mode: "draft" } });
  };

  const share = async (overrides = {}) => {
    if (publishing) return;
    // The title as it will be shared (src/lib/holes.js): what is said back is what the hole is called.
    const title = cleanBuiltHole({ title: draft.title }).title;
    // Nothing readable was typed (nothing at all, or only what a title may not hold): it still needs a name.
    if (title.length < 2 || (title === UNTITLED_HOLE && !draft.title.includes(UNTITLED_HOLE))) {
      toast(t("buildNeedsName", lang));
      return;
    }
    // A quick hole's hero and ground go with it (course mode's too); a hero's is shared only once the caddie passed it.
    if (!draft.course && !extras.ok) {
      toast(extras.items.find((item) => !item.ok)?.why || t("buildShareChecks", lang));
      return;
    }
    if (!draft.course && extras.hero && !passed && !overrides.par) {
      runCheck();
      return;
    }
    const hole = {
      title,
      par: overrides.par || draft.par,
      themeId: draft.themeId,
      obstacles: draft.obstacles,
      ...(draft.course ? { course: draft.course } : {}),
      ...(draft.hero ? { hero: draft.hero } : {}),
      ...(draft.ground && draft.ground.length ? { ground: draft.ground } : {}),
    };
    setPublishing(true);
    try {
      // Packing is quick; one that has not finished in a few seconds never will, and says so rather than hang.
      const code = await Promise.race([holeToLinkCode(hole), new Promise((resolve) => setTimeout(() => resolve(null), PACK_WAIT_MS))]);
      if (!code) throw new Error("This browser cannot pack a hole into a link");
      const from = nameToParam(save.name);
      const url = `${window.location.origin}/play?mode=custom&h=${code}${from ? `&from=${from}` : ""}`;
      keepHole(code, hole, true);
      updateSave((current) => recordBuilderAction(current).save);
      // No copy here: after the wait the tap that asked for it has gone stale, and some browsers then refuse the
      // clipboard or never answer it (owner, 2026-11-16: the key said "Packing" and nothing else happened). The
      // dialog's own key sends it, on a fresh tap.
      setPacked({ title, code, url });
    } catch (err) {
      console.error("[puttlandia] Sharing failed", err);
      toast(t("buildError", lang));
    } finally {
      setPublishing(false);
    }
  };

  const send = () => {
    if (!packed) return;
    const { title, url } = packed;
    shareLink({ title: t("shareChallengeTitle", lang), text: tf("shareBuiltHole", lang, { title }), url }).then((outcome) => {
      if (outcome === "copied") toast(tf("buildPublished", lang, { title }));
      else if (outcome === "failed") {
        // The link is on screen: select it so a long press or Ctrl+C finishes the job.
        linkRef.current?.focus();
        linkRef.current?.select();
        toast(t("buildCopyFailed", lang));
      }
    });
  };

  // "Check it" for a quick hole with a hero: its checks in words first, then the caddie plays it.
  const runCheck = async () => {
    const key = verdictKey;
    const failing = extras.items.find((item) => !item.ok);
    if (failing) {
      setVerdict({ key, status: "fail", problem: "extras", words: failing.why || failing.label });
      setSheet(true);
      return;
    }
    setVerdict({ key, status: "checking" });
    const result = await askCaddie(builtLane(draft));
    setVerdict((current) => {
      if (!current || current.key !== key) return current;
      if (result?.ok) return { key, status: "pass", result };
      return { key, status: "fail", problem: result?.reason === "timeout" ? "slow" : "caddie" };
    });
    if (result?.ok) patch({ par: result.par });
    setSheet(true);
  };

  // A starter mix: five obstacles from its bag, dealt onto the lane clear of the hero, the tee and the cup.
  const dealMix = (id) => {
    if (!id) {
      setDraft((prev) => ({ ...prev, obstacles: [] }));
      setMixes(false);
      setSelected(null);
      return;
    }
    const band = extras.placed?.band;
    const spots = [];
    for (let z = -5; z <= 5; z += 1.25) for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) spots.push({ x, z });
    const free = spots.filter((p) => !band || Math.abs(p.z - band.z) > band.d / 2 + 1.4);
    const taken = [];
    const obstacles = [];
    dealTypes(id, 5).forEach((type, i) => {
      const open = free.filter((p) => taken.every((q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.z - q.z) * (p.z - q.z)) > 2.2));
      if (!open.length) return;
      const spot = open[Math.floor(Math.random() * open.length)];
      taken.push(spot);
      obstacles.push({ id: `obs-${Date.now().toString(36)}-${i}`, type, x: spot.x, z: spot.z, speed: 1.2 });
    });
    setDraft((prev) => ({ ...prev, obstacles }));
    setMixes(false);
    setSelected(null);
  };

  const packedDialog = (
    <Modal
      open={Boolean(packed)}
      onOpenChange={(open) => !open && setPacked(null)}
      icon={PackageCheck}
      tint="bg-tint-mint"
      eyebrow={t("buildPackedEyebrow", lang)}
      title={t("buildPackedTitle", lang)}
      subtitle={packed ? tf("buildPackedSub", lang, { title: packed.title }) : null}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-note font-extrabold text-dim">{t("buildPackedLink", lang)}</span>
        <input
          ref={linkRef}
          readOnly
          value={packed?.url || ""}
          onFocus={(event) => event.target.select()}
          className="w-full truncate rounded-control border-2 border-dash bg-white px-3 py-2.5 text-note font-bold text-ink focus:border-ink focus:outline-none"
        />
      </label>
      <button type="button" onClick={send} className="btn btn-primary mb-1.5 h-16 gap-2" data-autofocus>
        <Send aria-hidden="true" size={20} strokeWidth={2.6} />
        {t("buildSendIt", lang)}
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => packed && navigate({ to: "/play", search: { mode: "custom", h: packed.code } })}
          className="btn btn-secondary mb-1 gap-1.5"
        >
          <Play aria-hidden="true" size={18} className="fill-current" />
          {t("buildPlayIt", lang)}
        </button>
        <button type="button" onClick={() => navigate({ to: "/community" })} className="btn btn-secondary mb-1">
          {t("buildMyHoles", lang)}
        </button>
      </div>
      <p className="text-center text-note font-bold text-dim">{t("buildPackedKept", lang)}</p>
    </Modal>
  );

  // The blueprint: tee at the bottom, cup at the top, as the hole is seen when played.
  const blueprint = (
    <div
      ref={laneRef}
      role="group"
      aria-label={t("buildBlueprint", lang)}
      onPointerDown={(event) => event.target === event.currentTarget && setSelected(null)}
      className={cn("relative shrink-0 touch-none select-none rounded-2xl", wide ? "h-[min(600px,72vh)]" : "w-[54%]")}
      style={{
        aspectRatio: `${CUSTOM_LANE.width} / ${CUSTOM_LANE.length}`,
        background: theme.turfColor,
        boxShadow: `inset 0 0 0 7px ${theme.wallColor}`,
      }}
    >
      <span
        className="pointer-events-none absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink text-white"
        style={{ left: left(CUSTOM_LANE.cup.x), top: top(CUSTOM_LANE.cup.z) }}
      >
        <Flag aria-label={t("buildCup", lang)} size={14} strokeWidth={3} className="fill-current" />
      </span>
      <ExtrasLayer
        view={viewBox(extras.view)}
        placed={extras.placed}
        ground={extras.ground}
        groundIssues={extras.groundIssues}
        selected={selected}
        crowded={extras.crowded}
        obstacles={extras.cleaned}
        lang={lang}
        heroHandlers={extras.heroHandlers}
        groundHandlers={extras.groundHandlers}
      />
      <span
        role="img"
        aria-label={t("buildTee", lang)}
        className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_rgb(var(--pl-ink))]"
        style={{ left: left(CUSTOM_LANE.tee.x), top: top(CUSTOM_LANE.tee.z) }}
      />

      {draft.obstacles.map((obs) => {
        const entry = catalog(obs.type);
        const active = obs.id === selected;
        return (
          <div key={obs.id} className={cn("absolute", active && "z-sign")} style={{ left: left(obs.x), top: top(obs.z) }}>
            {/* The disc is the obstacle's true footprint, sized against the lane. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 flex aspect-square -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
              style={{
                width: `calc(${laneWidth}px * ${(obstacleRadius(obs.type) * 2) / CUSTOM_LANE.width})`,
                background: entry.color,
                boxShadow: active ? "0 0 0 3px #FFFFFF, 0 0 0 6px rgb(var(--pl-ink))" : "0 0 0 2px rgb(var(--pl-ink) / 0.55)",
              }}
            >
              <ShapeGlyph shape={entry.shape} size={14} color="#FFFFFF" />
              {ROTATABLE.has(obs.type) && <PointNotch turn={obs.turn || 0} />}
            </span>
            {/* The button over it is a full-size touch target, however small the obstacle. */}
            <button
              type="button"
              aria-label={entry.name}
              aria-pressed={active}
              onPointerDown={(event) => onPointerDown(event, obs)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={(event) => onKeyDown(event, obs)}
              className="absolute left-0 top-0 h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full"
            />
          </div>
        );
      })}
    </div>
  );
  const heroSlot = <HeroSlot hero={extras.hero} built={extras.built} lang={lang} onOpen={extras.openPicker} />;
  const groundKeys = <GroundKeys lang={lang} onAdd={extras.addGround} />;
  const mixKey = (
    <button type="button" onClick={() => setMixes(true)} className="btn h-auto min-h-11 justify-start gap-2 rounded-tile border-2 border-dashed border-ink/40 bg-transparent px-2.5 py-1.5 text-left font-body text-sm font-extrabold leading-tight">
      <Shuffle aria-hidden="true" size={16} strokeWidth={2.6} className="shrink-0" />
      <span>{t("buildMixKey", lang)}</span>
    </button>
  );
  const palette = (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      {heroSlot}
      <h2 className="eyebrow mt-2">{t("buildPalette", lang)}</h2>
      {OBSTACLE_CATALOG.map((entry) => (
        <button
          key={entry.id}
          type="button"
          aria-label={tf("buildAdd", lang, { name: entry.name })}
          title={t(`obstacleWhat_${entry.id}`, lang)}
          onClick={() => add(entry.id)}
          aria-disabled={full}
          className={cn("btn justify-start gap-2.5 rounded-tile bg-white px-2 text-left font-body text-sm font-extrabold shadow-lip", wide ? "h-auto min-h-14 py-2" : "h-12")}
        >
          <span className="relative shrink-0">
            <img src={obstacleArt(entry.id)} alt="" width={wide ? 44 : 34} height={wide ? 44 : 34} loading="lazy" className={cn("block rounded-lg object-cover", wide ? "h-11 w-11" : "h-[34px] w-[34px]")} />
            {!wide && (
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white">
                <Plus aria-hidden="true" size={11} strokeWidth={3.5} />
              </span>
            )}
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className={wide ? "truncate" : "leading-none"}>{entry.shortName}</span>
            {wide && <span className="text-fine font-bold text-dim">{t(`obstacleWhat_${entry.id}`, lang)}</span>}
          </span>
          {wide && <Plus aria-hidden="true" size={16} strokeWidth={3} className="ml-auto shrink-0 text-dim" />}
        </button>
      ))}
      {mixKey}
      <div className="mt-2">{groundKeys}</div>
    </div>
  );
  const obstacleSelection = (
    <div className="flex min-h-12 items-center justify-between gap-3 rounded-control bg-tint-sand px-4 py-1.5">
      <p aria-live="polite" className="text-note font-bold text-dim">
        {selectedObstacle ? (
          <>
            <span className="font-extrabold text-ink">{tf("buildSelected", lang, { name: catalog(selectedObstacle.type).name })}</span> {t(`obstacleWhat_${selectedObstacle.type}`, lang)}
          </>
        ) : (
          t("buildNone", lang)
        )}
      </p>
      {selectedObstacle && ROTATABLE.has(selectedObstacle.type) && (
        <button
          type="button"
          aria-label={tf("buildTurnAria", lang, { name: catalog(selectedObstacle.type).name })}
          onClick={() =>
            setDraft((prev) => ({
              ...prev,
              obstacles: prev.obstacles.map((o) => (o.id === selectedObstacle.id ? { ...o, turn: ((o.turn || 0) + 1) % 4 } : o)),
            }))
          }
          className="btn ml-auto h-11 shrink-0 gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold"
        >
          <RotateCw aria-hidden="true" size={16} strokeWidth={2.6} />
          {t("buildRotate", lang)}
        </button>
      )}
      {selectedObstacle && (
        <button
          type="button"
          aria-label={tf("buildRemoveAria", lang, { name: catalog(selectedObstacle.type).name })}
          onClick={() => remove(selectedObstacle.id)}
          className="btn h-11 shrink-0 gap-1.5 rounded-xl bg-tint-blush px-3 text-sm font-semibold"
        >
          <Trash2 aria-hidden="true" size={16} strokeWidth={2.6} />
          {t("buildRemove", lang)}
        </button>
      )}
    </div>
  );
  // The selected hero's or ground piece's own bar takes the selection's place.
  const selection =
    selected === "hero" && extras.hero ? (
      <HeroBar
        hero={extras.hero}
        built={extras.built}
        offered={extras.offered}
        lang={lang}
        onVariant={extras.variant}
        onMirror={extras.mirror}
        onTiming={extras.newTiming}
        onRemove={extras.removeHero}
      />
    ) : selectedGround ? (
      <GroundBar piece={selectedGround} lang={lang} onTurn={() => extras.turnGround(selectedGround.id)} onRemove={() => extras.removeGround(selectedGround.id)} />
    ) : (
      obstacleSelection
    );
  const checks = <ExtraChecks items={extras.items} lang={lang} onFix={extras.fix} />;
  const nameField = (
    <label className="flex flex-col gap-1.5">
        <span className="eyebrow">{t("buildName", lang)}</span>
        <input
          className="field"
          value={draft.title}
          maxLength={60}
          placeholder={t("buildNamePlaceholder", lang)}
          onChange={(event) => patch({ title: event.target.value })}
        />
      </label>
  );
  const looksField = (
      <fieldset className="flex flex-col gap-1.5">
        <legend className="eyebrow mb-1.5">{t("buildProvince", lang)}</legend>
        <div className="grid grid-cols-2 gap-2">
          {looks.map(({ look, open }) =>
            open ? (
              <button
                key={look.id}
                type="button"
                aria-pressed={draft.themeId === look.id}
                onClick={() => patch({ themeId: look.id })}
                className={cn(
                  "flex min-h-12 items-center gap-2 rounded-tile border-[3px] bg-white px-3 py-1.5 text-left text-sm font-extrabold leading-tight",
                  draft.themeId === look.id ? "border-ink" : "border-transparent"
                )}
              >
                <GameIcon name={look.icon} size={18} className="shrink-0" style={{ color: `color-mix(in srgb, ${look.wallColor} 70%, rgb(var(--pl-ink)))` }} />
                <span>{look.shortName}</span>
              </button>
            ) : (
              // The next province's look, locked until it is open on the map: it says where looks come from.
              <span key={look.id} className="flex min-h-12 items-center gap-2 rounded-tile border-2 border-dashed border-dash px-3 py-1 text-sm font-extrabold text-dim">
                <Lock aria-hidden="true" size={16} strokeWidth={2.6} className="shrink-0" />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span>{look.shortName}</span>
                  <span className="text-fine font-bold">{t("buildLookLocked", lang)}</span>
                </span>
              </span>
            )
          )}
        </div>
      </fieldset>
  );
  const parRow = <ParRow passed={passed} par={draft.par} caddiePar={passed ? verdict.result.par : null} setPar={(par) => patch({ par })} lang={lang} tinted={wide} />;
  const card = (
    <>
      {nameField}
      {extras.hero ? (
        parRow
      ) : (
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">{t("buildPar", lang)}</span>
        <div className="flex items-center gap-3">
          <button type="button" aria-label={t("buildParLess", lang)} disabled={draft.par <= 1} onClick={() => patch({ par: draft.par - 1 })} className="btn btn-icon">
            <Minus aria-hidden="true" size={20} strokeWidth={3} />
          </button>
          <span aria-live="polite" className="w-8 text-center font-display text-title font-bold">
            {draft.par}
          </span>
          <button type="button" aria-label={t("buildParMore", lang)} disabled={draft.par >= 7} onClick={() => patch({ par: draft.par + 1 })} className="btn btn-icon">
            <Plus aria-hidden="true" size={20} strokeWidth={3} />
          </button>
        </div>
      </div>
      )}
      {looksField}
      {checks}
    </>
  );
  const keys = (
    <div className="grid grid-cols-2 gap-3 pt-1">
      <button type="button" onClick={testPlay} className="btn btn-secondary mb-1.5 h-16 text-xl">
        <Play aria-hidden="true" size={20} className="fill-current" />
        {t("buildTest", lang)}
      </button>
      {extras.hero && !passed ? (
        <button type="button" onClick={runCheck} disabled={checking} aria-busy={checking} className="btn btn-primary mb-1.5 gap-2 text-xl">
          {checking && <Loader2 aria-hidden="true" size={20} className="animate-spin" />}
          <span aria-live="polite">{checking ? t("buildChecking", lang) : t("buildCheckIt", lang)}</span>
        </button>
      ) : (
        <button type="button" onClick={() => (passed ? setSheet(true) : share())} disabled={publishing} aria-busy={publishing} className="btn btn-primary mb-1.5 gap-2 text-xl">
          {publishing && <Loader2 aria-hidden="true" size={20} className="animate-spin" />}
          <span aria-live="polite">{t(publishing ? "buildPublishing" : "buildPublish", lang)}</span>
        </button>
      )}
    </div>
  );
  const verdictSheet = (
    <VerdictSheet
      wide={wide}
      open={sheet}
      setOpen={setSheet}
      result={fresh && verdict.status !== "checking" ? verdict : null}
      parRow={<ParRow passed={passed} par={draft.par} caddiePar={passed ? verdict.result.par : null} setPar={(par) => patch({ par })} lang={lang} />}
      nameField={nameField}
      onShare={() => {
        setSheet(false);
        share({ par: draft.par });
      }}
      publishing={publishing}
      onFix={fresh && verdict?.problem === "extras" && extras.fix ? () => (extras.fix(), setSheet(false)) : null}
      lang={lang}
    />
  );
  const picker = (
    <HeroPicker open={extras.picker} onClose={extras.closePicker} offered={extras.offered} choice={extras.choice} setChoice={extras.setChoice} onPut={extras.put} wide={wide} lang={lang} />
  );
  const mixList = (
    <div className={cn("grid gap-2.5", wide ? "grid-cols-3" : "grid-cols-1")}>
      {BUILDER_MIXES.map(({ id }) => (
        <button
          key={id}
          type="button"
          aria-pressed={mix === id}
          onClick={() => setMix(id)}
          className={cn("flex flex-col items-start gap-1.5 rounded-tile border-[3px] bg-white p-3 text-left", mix === id ? "border-ink" : "border-transparent shadow-lip")}
        >
          <span className="text-sm font-extrabold">{t(`mix_${id}`, lang)}</span>
          <span className="text-fine font-bold text-dim">{t(`mixWhat_${id}`, lang)}</span>
          <MixDots types={mixPreview(id)} />
        </button>
      ))}
      <button
        type="button"
        aria-pressed={mix === null}
        onClick={() => setMix(null)}
        className={cn("flex flex-col items-start gap-1.5 rounded-tile border-dashed p-3 text-left", mix === null ? "border-[3px] border-ink" : "border-2 border-ink/40")}
      >
        <span className="text-sm font-extrabold">{t("buildMixBlank", lang)}</span>
        <span className="text-fine font-bold text-dim">{t("buildMixBlankWhat", lang)}</span>
      </button>
    </div>
  );
  const mixBody = (
    <>
      {mixList}
      <button type="button" onClick={() => dealMix(mix)} className="btn btn-primary mb-1.5 h-14 text-lg" data-autofocus>
        {t("buildMixStart", lang)}
      </button>
      <p className="text-center text-note font-bold text-dim">{t("buildMixNote", lang)}</p>
    </>
  );
  const mixDialog = wide ? (
    <DeskStage open={mixes} onClose={() => setMixes(false)} title={t("buildMixKey", lang)} lang={lang} width={760}>
      <div className="flex flex-col gap-4 rounded-sheet bg-paper p-6 shadow-sheet">
        <div>
          <p className="eyebrow">{t("buildMixEyebrow", lang)}</p>
          <h2 className="font-display text-title font-bold">{t("buildMixKey", lang)}</h2>
          <p className="text-note font-bold text-dim">{t("buildMixSub", lang)}</p>
        </div>
        {mixBody}
      </div>
    </DeskStage>
  ) : (
    <Sheet open={mixes} onOpenChange={setMixes} title={t("buildMixKey", lang)} lang={lang}>
      <div className="flex flex-col gap-3">
        <p className="text-note font-bold text-dim">{t("buildMixSub", lang)}</p>
        <div className="max-h-[52vh] overflow-y-auto">{mixList}</div>
        <button type="button" onClick={() => dealMix(mix)} className="btn btn-primary mb-1.5 h-14 text-lg">
          {t("buildMixStart", lang)}
        </button>
        <p className="text-center text-note font-bold text-dim">{t("buildMixNote", lang)}</p>
      </div>
    </Sheet>
  );

  // Quick hole (the one lane) or Course (pieces on a grid, owner 2026-11-17). Each keeps its own work while the
  // other is in use, so switching back and forth loses nothing.
  const setMode = (mode) =>
    setDraft((prev) => {
      // A hero and ground pieces belong to their mode (a lane's hero stands at a z, a course's on a piece).
      const own = (from) => ({ ...(from?.hero ? { hero: from.hero } : {}), ...(from?.ground ? { ground: from.ground } : {}) });
      if (mode === "course" && !prev.course) {
        const back = prev.stash?.course;
        const { hero, ground, ...rest } = prev;
        const quickExtras = { ...(hero ? { hero } : {}), ...(ground ? { ground } : {}) };
        return { ...rest, stash: { ...prev.stash, quick: prev.obstacles, quickExtras }, course: back?.course || STARTER_COURSE, obstacles: back?.obstacles || [], ...own(back) };
      }
      if (mode === "quick" && prev.course) {
        const { course, hero, ground, ...rest } = prev;
        return { ...rest, stash: { ...prev.stash, course: { course, obstacles: prev.obstacles, ...own({ hero, ground }) } }, obstacles: prev.stash?.quick || STARTER.obstacles, ...own(prev.stash?.quickExtras) };
      }
      return prev;
    });
  const modeSwitch = (
    <Segmented
      label={t("buildModes", lang)}
      value={draft.course ? "course" : "quick"}
      onChange={setMode}
      options={[
        { value: "quick", label: t("buildModeQuick", lang) },
        { value: "course", label: t("buildModeCourse", lang) },
      ]}
    />
  );

  if (draft.course) {
    const Shell = wide ? DeskScreen : Screen;
    return (
      <Shell>
        <CourseBuilder
          draft={draft}
          setDraft={setDraft}
          theme={theme}
          lang={lang}
          wide={wide}
          header={<ScreenHeader title={t("buildTitle", lang)} subtitle={t("buildCourseSub", lang)} lang={lang} />}
          modeSwitch={modeSwitch}
          nameField={nameField}
          looksField={looksField}
          onTestPlay={testPlay}
          onShare={share}
          publishing={publishing}
        />
        {packedDialog}
      </Shell>
    );
  }

  if (wide) {
    // On a computer (owner, 2026-11-16): the obstacles in a tray on the left, the green large on its blueprint paper in
    // the middle, and the hole's card on the right with what is selected at its top and the two keys at its foot.
    return (
      <DeskScreen>
        <div className="flex items-center gap-6">
          <div className="min-w-0 flex-1">
            <ScreenHeader title={t("buildTitle", lang)} subtitle={t("buildSub", lang)} lang={lang} />
          </div>
          <div className="w-80 shrink-0">{modeSwitch}</div>
        </div>
        <div className="grid grid-cols-[240px_minmax(0,1fr)_380px] items-start gap-8">
          {palette}
          <div className="flex justify-center rounded-card bg-[#2A5D9F] bg-[linear-gradient(rgb(156_195_240/0.3)_1px,transparent_1px),linear-gradient(90deg,rgb(156_195_240/0.3)_1px,transparent_1px)] bg-[size:20px_20px] p-8 shadow-sheet">
            {blueprint}
          </div>
          <section className="flex flex-col gap-4 rounded-sheet bg-white p-7 shadow-lip">
            {selection}
            {card}
            {keys}
          </section>
        </div>
        {packedDialog}
        {verdictSheet}
        {picker}
        {mixDialog}
      </DeskScreen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={t("buildTitle", lang)} subtitle={t("buildSub", lang)} lang={lang} />
      {modeSwitch}

      <div className="flex items-start gap-3">
        {blueprint}
        {palette}
      </div>

      {selection}
      {card}
      {keys}
      {packedDialog}
      {verdictSheet}
      {picker}
      {mixDialog}
    </Screen>
  );
}
