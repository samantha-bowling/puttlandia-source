import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { MoreHorizontal, RotateCw, Move, Archive, X, Check, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { COTTAGE, FENCES, GROUND, HOME_PIECES, HOME_TABS, MAX_PIECES, parseTrayKey, trayKey, trayOf } from "@/game/home-layout";
import { homePreview } from "@/game/home-preview";
import { lookOf } from "@/game/home-looks";
import ModelPicture from "@/components/game/shop/ModelPicture";
import { heldWithShop, shopBill } from "@/rpg/home-shop";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { soundFX } from "@/lib/sound";
import { useWideScreen } from "@/design/desk";
import { cursorStart, marksFor, moveTo, ministryLayout, paintCottage, paintTile, pieceUnder, putAllAway, putDown, remember, setFence, stepCursor, store, turnPiece } from "@/rpg/arrange";
import { pieceThumb, pieceTiles } from "@/game/home-layout";

// Arrange (docs/home.md 4.2): the tray of what the player holds, by tab; a piece put down with a tap, picked up with a
// tap (Turn, Move, Store), the ground painted with a drag, the cottage and the fence restyled. Nothing is kept until
// Done; leaving without keeping changes nothing. The rules are src/rpg/arrange.js; the engine draws the draft.
//
// `engine` is the home engine; `bus` a ref the screen fills with this component's handlers for the engine's "tile",
// "hover" and "paint" events; `layout` the arrangement as kept; `held` how many of each piece the player has.

const SCHEMES = { "sand-cottage": "homeScheme_sand", "sage-cottage": "homeScheme_sage", "slate-white": "homeScheme_slate", "brick-red": "homeScheme_brick" };
const SCHEME_SWATCH = { "sand-cottage": ["#E2CFA3", "#4A3927"], "sage-cottage": ["#6FA45C", "#22452B"], "slate-white": ["#F2F1EE", "#3D6B92"], "brick-red": ["#F8F6EE", "#8E3A2E"] };

// A piece's picture (pieceThumb, src/game/home-layout.js): a dressed keepsake has its own, its model alone would be an
// empty easel.
const thumbOf = pieceThumb;

// A tray key's name (src/game/home-layout.js, trayKey): a bought look goes by the name it sold under.
function keyName(key, lang) {
  const { piece, look } = parseTrayKey(key);
  return (look && lookOf(look, piece)?.name) || t(`homePiece_${piece}`, lang);
}

// A tray row's or a shop piece's picture: a bought look drawn as it sold (one shared renderer, ModelPicture), anything
// else its usual picture.
function KeyPicture({ pieceKey, item = null, className = "h-14 w-14" }) {
  const { piece, look } = parseTrayKey(pieceKey);
  const plain = <img src={thumbOf(piece)} alt="" loading="lazy" className={cn(className, "object-contain")} onError={(event) => (event.currentTarget.style.visibility = "hidden")} />;
  if (!look) return plain;
  const spec = item ? homePreview(item) : lookSpec(look, piece);
  return spec ? <ModelPicture spec={spec} className={className} fallback={plain} /> : plain;
}
function lookSpec(look, piece) {
  const one = lookOf(look, piece);
  const def = HOME_PIECES[piece];
  const asset = def?.asset || def?.parts?.[0]?.asset;
  return one && asset ? { kind: "model", asset, params: one.params, ...(one.surface ? { surface: one.surface } : {}) } : null;
}

// A piece's name mid-sentence, after "the": a keepsake's own name carries its article ("The Rosette Board"), so it
// has a mid-sentence form (homePieceMid_).
function pieceMid(piece, lang) {
  const key = `homePieceMid_${piece}`;
  const mid = t(key, lang);
  return mid !== key ? mid : t(`homePiece_${piece}`, lang).toLowerCase();
}

function problemText(problem, lang) {
  if (!problem) return "";
  if (problem.reason === "path") return t("arrangeNotPath", lang);
  if (problem.reason === "pond") return t("arrangeNotPond", lang);
  if (problem.reason === "off") return t("arrangeNotOff", lang);
  if (problem.reason === "full") return tf("arrangeFull", lang, { max: MAX_PIECES });
  if (problem.reason === "over") return tf("arrangeNotOver", lang, { thing: pieceMid(problem.over, lang) });
  return "";
}

// `shop`: Arrange's Shop tab (docs/home.md 10, decision 1), { open, balance, pieces: [{ id, base, name, price, item }] },
// the counter's furnishings today; placed ones are bought on Done (the screen does the buying). `start`: { tab, piece }
// to open on, from the counter's "Try it in my garden".
export default function Arrange({ engine, bus, trayRef, layout, held: owned, shop = null, start = null, onKeep, onLeave, lang }) {
  const [draft, setDraft] = useState(layout);
  // What can be put down: what is held, and while the shop is open, its furnishings too.
  const onSale = useMemo(() => (shop?.open ? shop.pieces : []), [shop]);
  const held = useMemo(() => heldWithShop(owned, onSale, MAX_PIECES), [owned, onSale]);
  const bill = useMemo(() => shopBill(draft.pieces, owned, onSale), [draft.pieces, owned, onSale]);
  const short = shop ? Math.max(0, bill.coins - (shop.balance || 0)) : 0;
  // On a computer the tray stands at the right, from C17's width (1024 by 600; the owner, 2026-11-16).
  const wide = useWideScreen();
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState(start?.tab || "garden");
  // `piece` while placing is a tray key (a piece's name, or "<piece>@<look>").
  const [selection, setSelection] = useState(start?.piece ? { kind: "placing", piece: start.piece, turn: 0 } : null); // { kind: "placing", piece, turn } | { kind: "picked", id } | { kind: "moving", id }
  const [hover, setHover] = useState(null);
  const [surface, setSurface] = useState("gravel");
  const [more, setMore] = useState(false);
  const lastPaint = useRef(0);

  // The engine draws the draft, and the marks.
  useEffect(() => {
    engine?.setLayout(draft);
  }, [engine, draft]);
  // The keyboard's cursor (final review M5F-04): `hover` is the tile it is on, so the engine draws the same ghost a
  // pointer would; with nothing in hand, the tile (or the piece standing on it) is marked while the pad has the focus.
  const [padFocused, setPadFocused] = useState(false);
  const pad = useRef(null);
  const focusPad = useRef(false);
  useEffect(() => {
    if (!focusPad.current) return;
    focusPad.current = false;
    pad.current?.focus({ preventScroll: true });
  });
  useEffect(() => {
    if (!selection && !padFocused) return engine?.setMarks([]);
    if (!selection && padFocused && hover) {
      const under = pieceUnder(draft, hover.i, hover.j);
      return engine?.setMarks(under ? pieceTiles(under).map(([i, j]) => ({ i, j, tone: "chosen" })) : [{ i: hover.i, j: hover.j, tone: "fit" }]);
    }
    engine?.setMarks(marksFor(draft, selection, hover));
    engine?.setLifted(selection?.kind === "picked" || selection?.kind === "moving" ? selection.id : null);
  }, [engine, draft, selection, hover]);
  useEffect(() => {
    engine?.setTool(tab === "paint" ? "paint" : "select");
  }, [engine, tab]);

  // Every change goes through here, so Undo can take it back.
  const apply = ({ draft: next, problem }, { group = false } = {}) => {
    if (problem) {
      const text = problemText(problem, lang);
      if (text) toast(text, { id: "arrange-problem" });
      return false;
    }
    if (next === draft) return true;
    if (!group) setHistory((was) => remember(was, draft));
    setDraft(next);
    return true;
  };

  // What a tap on the garden does depends on what is in hand.
  const onTile = ({ i, j, piece }) => {
    if (tab === "paint") return;
    if (selection?.kind === "placing") {
      const out = putDown(draft, selection.piece, i, j, selection.turn || 0, held);
      if (apply(out) && out.placed) setSelection({ kind: "picked", id: out.placed });
      return;
    }
    if (selection?.kind === "moving") {
      if (apply(moveTo(draft, selection.id, i, j))) setSelection({ kind: "picked", id: selection.id });
      return;
    }
    if (piece) setSelection({ kind: "picked", id: piece });
    else setSelection(null);
  };
  const onPaint = ({ i, j }) => {
    const now = Date.now();
    // One stroke is one step to undo.
    const group = now - lastPaint.current < 600;
    lastPaint.current = now;
    // A swish of the brush for each stroke, not each tile.
    if (!group) soundFX.playPaper("brush");
    setDraft((current) => {
      const { draft: next } = paintTile(current, i, j, surface);
      if (next !== current && !group) setHistory((was) => remember(was, current));
      return next;
    });
  };
  bus.current = { tile: onTile, hover: setHover, paint: onPaint };

  const undo = () => {
    if (!history.length) return;
    setDraft(history[history.length - 1]);
    setHistory(history.slice(0, -1));
    setSelection(null);
  };

  const tray = useMemo(() => trayOf(draft.pieces, owned), [draft.pieces, owned]);
  const picked = selection && selection.kind !== "placing" ? draft.pieces.find((p) => p.id === selection.id) : null;
  const thing = (key) => {
    const { look } = parseTrayKey(key);
    return look ? keyName(key, lang) : pieceMid(parseTrayKey(key).piece, lang);
  };
  const tabs = [...HOME_TABS.filter((id) => tray.some((row) => row.tab === id)), ...(shop ? ["shop"] : []), "paint"];

  const hint =
    selection?.kind === "placing"
      ? tf("arrangePlacing", lang, { thing: thing(selection.piece) })
      : selection?.kind === "moving" && picked
        ? tf("arrangeMoving", lang, { thing: thing(trayKey(picked)) })
        : tab === "paint"
          ? t("arrangePainting", lang)
          : null;

  return (
    <>
      {/* The top: leave without keeping, the count. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-hud grid grid-cols-[48px_1fr_48px] items-start gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onLeave} aria-label={t("arrangeCancel", lang)} title={t("arrangeCancel", lang)} className="btn btn-icon pointer-events-auto">
          <X aria-hidden="true" size={22} strokeWidth={2.8} />
        </button>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="wordmark text-head leading-tight roomy:text-page">{t("arrangeTitle", lang)}</h1>
          <span className="rounded-full bg-paper px-2.5 py-0.5 text-note font-extrabold text-ink shadow-lip">{tf("arrangeCount", lang, { n: draft.pieces.length, max: MAX_PIECES })}</span>
        </div>
      </div>

      {/* The tray: at the foot on a phone, at the side on a computer. */}
      <section
        ref={trayRef}
        aria-label={t("arrangeTitle", lang)}
        data-testid="arrange-tray"
        className={cn(
          "absolute inset-x-0 bottom-0 z-hud flex max-h-[52%] flex-col gap-3 rounded-t-sheet bg-paper px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 shadow-[0_-10px_30px_rgba(31,27,77,0.18)]",
          wide && "inset-y-0 left-auto max-h-none w-[400px] rounded-l-sheet rounded-tr-none px-6 pt-6"
        )}
      >
        {picked && selection.kind === "picked" && (
          <div className="flex flex-wrap items-center justify-end gap-2" data-testid="arrange-actions">
            <span className={cn("min-w-0 flex-1 basis-full truncate font-display text-read font-bold", !wide && !picked.look && "roomy:basis-0")}>{keyName(trayKey(picked), lang)}</span>
            <ActionKey
              icon={RotateCw}
              label={t("arrangeTurn", lang)}
              onClick={() => {
                if (apply(turnPiece(draft, picked.id))) soundFX.playGarden("turn");
              }}
            />
            <ActionKey
              icon={Move}
              label={t("arrangeMove", lang)}
              onClick={(event) => {
                const next = { kind: "moving", id: picked.id };
                setSelection(next);
                setHover(cursorStart(draft, next));
                if (event.detail === 0) focusPad.current = true;
              }}
            />
            <ActionKey
              icon={Archive}
              label={t("arrangeStore", lang)}
              onClick={() => {
                if (apply(store(draft, picked.id))) soundFX.playGarden("store");
                setSelection(null);
              }}
            />
            <ActionKey icon={Check} label={t("arrangeDoneWith", lang)} gold onClick={() => setSelection(null)} />
          </div>
        )}
        {hint && <p className="text-note font-extrabold text-dim">{hint}</p>}
        {tab !== "paint" && (
          <CursorPad
            padRef={pad}
            draft={draft}
            selection={selection}
            cursor={hover}
            held={held}
            wide={wide}
            onFocusChange={setPadFocused}
            onMove={(key) => setHover((at) => stepCursor(at || cursorStart(draft, selection, held), key))}
            onTurn={() => {
              if (selection?.kind === "placing") setSelection({ ...selection, turn: ((selection.turn || 0) + 1) % 4 });
              else if (selection && picked && apply(turnPiece(draft, picked.id))) soundFX.playGarden("turn");
            }}
            onPlace={() => {
              const at = hover || cursorStart(draft, selection, held);
              onTile({ i: at.i, j: at.j, piece: selection ? null : pieceUnder(draft, at.i, at.j)?.id || null });
            }}
            onPutBack={() => setSelection(null)}
            lang={lang}
          />
        )}

        <div role="tablist" className={cn("-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5", wide && "flex-wrap")}>
          {tabs.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                if (selection?.kind === "placing" || id === "paint") setSelection(null);
              }}
              className={cn("h-9 shrink-0 rounded-full px-3.5 text-note font-extrabold", tab === id ? "bg-turf text-white" : "bg-tint-sand text-ink")}
            >
              {t(`arrangeTab_${id}`, lang)}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "paint" ? (
            <PaintPanel draft={draft} surface={surface} setSurface={setSurface} apply={apply} lang={lang} />
          ) : tab === "shop" ? (
            <ShopPanel
              shop={shop}
              owned={owned}
              draft={draft}
              wide={wide}
              selection={selection}
              onChoose={(key, event) => {
                const chosen = selection?.kind === "placing" && selection.piece === key;
                const next = chosen ? null : { kind: "placing", piece: key, turn: 0 };
                setSelection(next);
                if (next) setHover(cursorStart(draft, next, held));
                if (next && event.detail === 0) focusPad.current = true;
              }}
              lang={lang}
            />
          ) : (
            <ul className={cn("-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2", wide && "grid grid-cols-3 overflow-visible")}>
              {tray
                .filter((row) => row.tab === tab)
                // What can still be put down first, a keepsake waiting to go out before the rest.
                .sort((a, b) => (b.spare > 0) - (a.spare > 0) || (b.spare > 0 && HOME_PIECES[b.piece]?.kind === "keepsake") - (a.spare > 0 && HOME_PIECES[a.piece]?.kind === "keepsake"))
                .map((row) => {
                  const chosen = selection?.kind === "placing" && selection.piece === row.key;
                  return (
                    <li key={row.key} className="shrink-0">
                      <button
                        type="button"
                        disabled={row.spare === 0}
                        aria-pressed={chosen}
                        onClick={(event) => {
                          const next = chosen ? null : { kind: "placing", piece: row.key, turn: 0 };
                          setSelection(next);
                          if (next) setHover(cursorStart(draft, next, held));
                          // Chosen with a key (a click with no pointer): the arrows take over, on the pad.
                          if (next && event.detail === 0) focusPad.current = true;
                        }}
                        className={cn(
                          "flex h-[118px] w-[100px] flex-col items-center justify-end gap-1 rounded-tile bg-white px-2 pb-2 shadow-lip disabled:opacity-50",
                          wide && "w-full",
                          chosen && "outline outline-[3px] outline-turf"
                        )}
                      >
                        <KeyPicture pieceKey={row.key} />
                        <span className="text-note font-extrabold leading-tight">{keyName(row.key, lang)}</span>
                        <span className="text-xs font-bold text-dim">{row.spare ? tf("arrangeSpare", lang, { n: row.spare }) : t("arrangeNoneSpare", lang)}</span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>

        {bill.copies > 0 && (
          <p className={cn("rounded-xl px-3 py-1.5 text-xs font-extrabold roomy:py-2 roomy:text-note", short ? "bg-tint-blush text-ink" : "bg-tint-sand text-ink")} data-testid="arrange-bill" role="status">
            {tf("arrangeShopBill", lang, { n: bill.copies, coins: bill.coins.toLocaleString("en-GB") })}
            {short > 0 && <span className="block font-bold">{tf("arrangeShopShort", lang, { n: short.toLocaleString("en-GB") })}</span>}
          </p>
        )}
        <div className="relative flex gap-2.5">
          <button type="button" onClick={undo} disabled={!history.length} className="btn btn-secondary flex-1 disabled:opacity-50">
            {t("arrangeUndo", lang)}
          </button>
          <button type="button" aria-label={t("arrangeMore", lang)} aria-expanded={more} onClick={() => setMore(!more)} className="btn btn-icon h-14 w-14 shrink-0">
            <MoreHorizontal aria-hidden="true" size={24} strokeWidth={2.6} />
          </button>
          <button type="button" data-autofocus disabled={short > 0} onClick={() => onKeep(draft, bill)} className="btn btn-primary flex-[2] disabled:opacity-50">
            {t("arrangeDone", lang)}
          </button>
          {more && (
            <div className="absolute bottom-full right-0 mb-2 flex w-64 flex-col gap-1 rounded-card bg-white p-2 shadow-paper-lift">
              {[
                ["arrangePutAway", () => putAllAway(draft)],
                ["arrangeMinistry", () => ministryLayout(draft)],
              ].map(([key, run]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    apply(run());
                    setSelection(null);
                    setMore(false);
                  }}
                  className="rounded-xl px-3 py-2.5 text-left text-read font-extrabold hover:bg-tint-sand"
                >
                  {t(key, lang)}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function ActionKey({ icon: Icon, label, onClick, gold = false }) {
  return (
    <button type="button" onClick={(event) => onClick(event)} aria-label={label} title={label} className={cn("flex h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2.5 text-note font-extrabold", gold ? "bg-gold text-ink" : "bg-tint-sand text-ink")}>
      <Icon aria-hidden="true" size={18} strokeWidth={2.6} />
      <span className="hidden roomy:inline">{label}</span>
    </button>
  );
}

function Swatch({ colour, label, chosen, onClick, wide = false, split = null }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={chosen}
      onClick={onClick}
      className={cn("flex flex-col items-center gap-1", wide ? "flex-1" : "")}
    >
      <span
        className={cn("block h-10 rounded-xl", wide ? "w-full" : "w-10", chosen ? "ring-[3px] ring-ink" : "ring-1 ring-black/10")}
        style={{ background: split ? `linear-gradient(135deg, ${split[0]} 60%, ${split[1]} 60%)` : colour }}
      />
      {wide && <span className="text-xs font-extrabold">{label}</span>}
    </button>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-note font-extrabold">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function PaintPanel({ draft, surface, setSurface, apply, lang }) {
  const cottage = draft.cottage;
  return (
    <div className="flex flex-col gap-3 pb-2">
      <p className="eyebrow">{t("arrangeGround", lang)}</p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(GROUND).map(([id, ground]) => (
          <Swatch key={id} colour={ground.colour} label={t(ground.name, lang)} chosen={surface === id} onClick={() => setSurface(id)} />
        ))}
      </div>
      <p className="text-note font-extrabold">{t(GROUND[surface].name, lang)}</p>

      <p className="eyebrow">{t("arrangeCottage", lang)}</p>
      <div className="flex gap-2">
        {COTTAGE.colorways.map((id) => (
          <Swatch key={id} wide split={SCHEME_SWATCH[id]} label={t(SCHEMES[id], lang)} chosen={cottage.colorway === id} onClick={() => apply(paintCottage(draft, { colorway: id }))} />
        ))}
      </div>
      {COTTAGE.parts.map((part) => (
        <Row key={part} label={t(`arrangePart_${part}`, lang)}>
          <Swatch colour="repeating-linear-gradient(45deg,#fff 0 6px,#eee 6px 12px)" label={t("arrangeAsScheme", lang)} chosen={!cottage[part]} onClick={() => apply(paintCottage(draft, { [part]: null }))} />
          {COTTAGE.swatches[part].map((colour) => (
            <Swatch key={colour} colour={colour} label={colour} chosen={cottage[part] === colour} onClick={() => apply(paintCottage(draft, { [part]: colour }))} />
          ))}
        </Row>
      ))}
      <Row label={t("arrangeCarpentry", lang)}>
        {COTTAGE.trims.map((id) => (
          <Chip key={id} chosen={cottage.gableTrim === id} onClick={() => apply(paintCottage(draft, { gableTrim: id }))}>
            {t(`homeTrim_${id}`, lang)}
          </Chip>
        ))}
      </Row>
      <p className="eyebrow">{t("arrangeFence", lang)}</p>
      <div className="flex gap-1.5">
        {Object.keys(FENCES).map((id) => (
          <Chip key={id} chosen={draft.fence === id} onClick={() => apply(setFence(draft, id))}>
            {t(`homeFence_${id}`, lang)}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function Chip({ chosen, onClick, children }) {
  return (
    <button type="button" aria-pressed={chosen} onClick={onClick} className={cn("h-9 rounded-full px-3.5 text-note font-extrabold", chosen ? "bg-ink text-white" : "bg-tint-sand text-ink")}>
      {children}
    </button>
  );
}

// The keyboard's and the screen reader's way to put a piece down (the owner's mockup "Arrange with a tile cursor"):
// one focusable pad. Arrows move the cursor, R turns, Enter places (or, with nothing in hand, picks up what stands
// there), Escape puts it back. After each move it says where the cursor is and whether the piece fits. On a phone the
// same moves are buttons, beside dragging on the garden.
const FACING = ["arrangeFacingLane", "arrangeFacingSide", "arrangeFacingCottage", "arrangeFacingSide"];
function CursorPad({ padRef, draft, selection, cursor, held, wide, onFocusChange, onMove, onTurn, onPlace, onPutBack, lang }) {
  const picked = selection && selection.kind !== "placing" ? draft.pieces.find((p) => p.id === selection.id) : null;
  const inHand = selection?.kind === "placing" || selection?.kind === "moving";
  const at = cursor || cursorStart(draft, selection, held);
  const where = tf("arrangeAt", lang, { row: at.j + 1, column: at.i + 1 });
  let line;
  if (inHand) {
    const piece = selection.kind === "placing" ? selection.piece : picked?.piece;
    const turn = selection.kind === "placing" ? selection.turn || 0 : picked?.turn || 0;
    const out = selection.kind === "placing" ? putDown(draft, piece, at.i, at.j, turn, held) : moveTo(draft, picked.id, at.i, at.j);
    const fits = !out.problem || out.problem.reason === "none";
    const named = selection.kind === "placing" ? keyName(piece, lang) : keyName(trayKey(picked), lang);
    line = `${[named, where, t(FACING[turn], lang)].join(". ")}. ${fits ? t("arrangeFits", lang) : tf("arrangeNoFit", lang, { why: problemText(out.problem, lang) })}`;
  } else {
    const under = pieceUnder(draft, at.i, at.j);
    line = `${where}. ${under ? tf("arrangeUnder", lang, { thing: keyName(trayKey(under), lang) }) : t("arrangeEmpty", lang)}`;
  }
  const onKeyDown = (event) => {
    if (event.key.startsWith("Arrow")) onMove(event.key);
    else if (event.key === "r" || event.key === "R") onTurn();
    else if (event.key === "Enter" || event.key === " ") onPlace();
    else if (event.key === "Escape" && selection) onPutBack();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const Pad = ({ icon: Icon, label, onClick, className = "" }) => (
    <button type="button" tabIndex={-1} aria-label={label} title={label} onClick={onClick} className={cn("flex h-11 min-w-11 items-center justify-center rounded-xl bg-white px-2.5 font-extrabold text-ink shadow-lip", className)}>
      {Icon ? <Icon aria-hidden="true" size={20} strokeWidth={2.8} /> : label}
    </button>
  );
  return (
    <div className="flex flex-col gap-2">
      <div
        ref={padRef}
        tabIndex={0}
        role="application"
        aria-roledescription={t("arrangeCursorRole", lang)}
        aria-label={t(inHand ? "arrangeCursorPlacing" : "arrangeCursorLook", lang)}
        aria-describedby="arrange-cursor-line"
        data-testid="arrange-cursor"
        onKeyDown={onKeyDown}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        className={cn("rounded-2xl bg-ink px-3 py-2 text-note font-bold text-white outline-none focus-visible:shadow-[0_0_0_3px_#2E7DF6]", !inHand && "sr-only focus:not-sr-only focus:px-3 focus:py-2")}
      >
        <span id="arrange-cursor-line" role="status">
          {line}
        </span>
      </div>
      {wide ? (
        inHand && <p aria-hidden="true" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-dim">
          <span>{t("arrangeKeysMove", lang)}</span>
          <span>{t("arrangeKeysTurn", lang)}</span>
          <span>{t("arrangeKeysPlace", lang)}</span>
          <span>{t("arrangeKeysBack", lang)}</span>
        </p>
      ) : (
        inHand && (
          <div className="flex items-center justify-between gap-2">
            <div className="grid grid-cols-3 grid-rows-2 gap-1.5">
              <span />
              <Pad icon={ArrowUp} label={t("arrangeUp", lang)} onClick={() => onMove("ArrowUp")} />
              <span />
              <Pad icon={ArrowLeft} label={t("arrangeLeft", lang)} onClick={() => onMove("ArrowLeft")} />
              <Pad icon={ArrowDown} label={t("arrangeDown", lang)} onClick={() => onMove("ArrowDown")} />
              <Pad icon={ArrowRight} label={t("arrangeRight", lang)} onClick={() => onMove("ArrowRight")} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Pad icon={RotateCw} label={t("arrangeTurn", lang)} onClick={onTurn} className="w-24" />
              <Pad label={t("arrangePlaceHere", lang)} onClick={onPlace} className="w-28 bg-gold text-note" />
            </div>
          </div>
        )
      )}
    </div>
  );
}

// Arrange's Shop tab: the Home & Garden counter's furnishings today, at its prices. One chosen is put down like a piece
// from the tray; Done buys what was placed (the bill above Done).
function ShopPanel({ shop, owned, draft, wide, selection, onChoose, lang }) {
  if (!shop?.open || !shop.pieces.length) return <p className="pb-2 text-note font-bold text-dim">{t("arrangeShopClosed", lang)}</p>;
  const placed = {};
  for (const p of draft.pieces) placed[trayKey(p)] = (placed[trayKey(p)] || 0) + 1;
  return (
    <div className="flex flex-col gap-2 pb-2" data-testid="arrange-shop">
      <p className="text-note font-bold text-dim">{t("arrangeShopNote", lang)}</p>
      <ul className={cn("-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2", wide && "grid grid-cols-3 overflow-visible")}>
        {shop.pieces.map((piece) => {
          const key = `${piece.base}@${piece.id}`;
          const chosen = selection?.kind === "placing" && selection.piece === key;
          const trying = Math.max(0, (placed[key] || 0) - (owned[key] || 0));
          return (
            <li key={piece.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={chosen}
                onClick={(event) => onChoose(key, event)}
                className={cn("flex h-[132px] w-[108px] flex-col items-center justify-end gap-1 rounded-tile bg-white px-2 pb-2 shadow-lip", wide && "w-full", chosen && "outline outline-[3px] outline-turf")}
              >
                <KeyPicture pieceKey={key} item={piece.item} />
                <span className="line-clamp-2 text-note font-extrabold leading-tight">{piece.name}</span>
                <span className="text-xs font-bold text-dim">{trying ? `${tf("arrangeShopPrice", lang, { n: piece.price.toLocaleString("en-GB") })} ×${trying}` : tf("arrangeShopPrice", lang, { n: piece.price.toLocaleString("en-GB") })}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
