import { useEffect, useMemo, useRef, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Shuffle, Share2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Modal, Screen, ScreenHeader, Stamp } from "@/components/game/ui";
import { BookletCover, BookletPage, DataPage, PageHead, passportNumber, wearOf } from "@/components/game/passport/Booklet";
import Stamps from "@/components/game/passport/Stamps";
import Swatch from "@/components/game/shop/Swatch";
import { Slot, useSlot } from "@/lib/slots";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { DeskScreen, useWideScreen } from "@/design/desk";
import { Aces, Champions, VISA_INKS, Visas } from "@/components/game/passport/Trophies";
import Wardrobe, { WARDROBE, shuffledLooks, wardrobeSections } from "@/components/game/passport/Wardrobe";
import FirstAcePick from "@/components/game/play/FirstAcePick";
import { firstAceDue } from "@/lib/first-ace";
import { ACHIEVEMENT_RULES } from "@/lib/game-data/stamps";
import { ECONOMY_CONFIG } from "@/lib/game-data/economy";
import { daysText, t, tf } from "@/lib/i18n";
import { ALL_COSMETICS as COSMETICS_CATALOG, cosmeticById } from "@/lib/cosmetics";
import { monthText } from "@/components/game/shop/parts";
import { shopIsOpen, stageOn } from "@/economy/config";
import { wallet } from "@/economy/wallet";
import { dayKey } from "@/lib/clock";
import { dealNames, renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { updateSave } from "@/lib/player-store";
import { usePapers } from "@/lib/use-papers";
import { withEquip, withName } from "@/lib/save";
import { useWorldProgress } from "@/lib/world-store";
import { RESTORE_HASH } from "@/lib/passport-file";
import { playerDay } from "@/lib/player-day";
import { EXTRAS } from "@/lib/world-register";
import { arrivalLines } from "@/lib/world";
import { provincesWalked } from "@/lib/provinces-walked";
import { championBallId, championFinishes } from "@/lib/world-progress";

// The player's record: who they are, what they have earned, what they are wearing. The keeping of it (where it is kept,
// signing in, a copy to keep or restore, deleting it) is the Account, its own screen (src/routes/account.jsx), reached
// from the Account key here and from Settings. Everything here works for a guest: the passport is on the device first,
// and an account only mirrors it.
const FINISH_WORD = { silver: "worldFinishSilver", gold: "worldFinishGold", holo: "worldFinishHolo" };

export const Route = createFileRoute("/passport")({
  head: () => ({ meta: [{ title: "Passport: Puttlandia" }] }),
  component: PassportScreen,
});

function PassportScreen() {
  const { profile, save, lang } = usePuttlandiaSession();
  const navigate = useNavigate();

  const [section, setSection] = useState("ball_skin");
  const [peek, setPeek] = useState(null); // a locked cosmetic the player tapped, to show how to earn it
  const [openStamp, setOpenStamp] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [round, setRound] = useState(0);
  const unlockedCosmetics = new Set(profile.unlocked_cosmetics);
  // Championships: the balls won (with their finish), and which championship balls to show at all: those
  // won, and those of the provinces open on the map. The rest of the world's balls are a surprise.
  const world = useWorldProgress();
  const champions = useMemo(() => championFinishes(world), [world]);
  const papers = usePapers();
  // The provinces walked, read on the device once the page is up (the record is this device's; the server has none).
  const [walked, setWalked] = useState(null);
  useEffect(() => setWalked(provincesWalked({ progress: world, extras: EXTRAS, papers })), [world, papers]);
  const map = useMemo(() => playerDay({ profile, world, extras: EXTRAS, papers }).map, [profile, world, papers]);
  const openBalls = useMemo(() => new Set(map.all.filter((entry) => entry.state === "open").map((entry) => championBallId(entry.id))), [map]);
  const won = useMemo(() => map.all.filter((entry) => entry.boss.finish), [map]);
  // Arrival stamps (the code calls them visas): the provinces welcomed in person, in their first month at the Border
  // Crossing. A souvenir: an oval WELCOMED stamp in coloured ink. (Travel papers, the RPG layer's second key to a gate,
  // are a form, never a stamp.)
  const visas = useMemo(
    () =>
      // Built-in provinces arriving by the calendar and approved terrain alike, in the order they arrive.
      arrivalLines(EXTRAS)
        .map((line, i) => ({ id: line.id, name: line.name, month: line.month, ink: VISA_INKS[i % VISA_INKS.length] }))
        .filter((entry) => (world.welcomed || []).includes(entry.id)),
    [world]
  );
  const earned = new Set(profile.unlocked_achievements);
  const name = renderName(profile.name_parts) || t("passportGuestName", lang);
  // The day the passport was issued: the first day the player played.
  const firstDay = [...(save.days || [])].sort()[0];
  const issued = firstDay ? new Date(`${firstDay}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  // From stage 2 the celebration is a Cheer, and Ace parties have a section (docs/economy.md, section 15.1).
  const stage = stageOn(dayKey());
  const sections = wardrobeSections(stage);
  const slot = sections.find((entry) => entry.category === section) || WARDROBE[0];
  const aceSection = slot.category === "ace_party";
  const items = COSMETICS_CATALOG.filter((item) => item.category === slot.category && (!item.champion || champions[item.id] || openBalls.has(item.id)));
  const wearingId = profile[slot.field];
  const wearing = cosmeticById(wearingId);
  // The first ace's Ace Party: the one chosen, or the choice still to make.
  const firstAce = profile.first_ace ? cosmeticById(profile.first_ace) : null;
  const [picking, setPicking] = useState(false);
  // The booklet's open spread, and the spreads an optional layer adds.
  const [spreadId, setSpreadId] = useState("identity");
  const layerSpreads = useSlot("passport.spreads");
  const settings = useSettings();
  const aceDue = Boolean(profile.first_ace_due);
  useEffect(() => {
    if (firstAceDue({ first_ace_due: aceDue })) setPicking(true);
  }, [aceDue]);
  // The trophy shelf (docs/economy.md, section 12): won at championships, earned with stamps and milestones, and
  // redeemed at the Pro Shop, each saying how it was got. The Redeemed shelf appears once the shop is open.
  const shopOpen = shopIsOpen(dayKey());
  const redeemedAt = new Map(profile.redeemed.map((row) => [row.key, row.at]));
  const redeemedItems = profile.redeemed.map((row) => cosmeticById(row.key)).filter((item) => item && item.category === slot.category && item.id !== profile.first_ace);
  const shelves = [
    { key: "won", title: t("wardrobeWon", lang), sub: t("wardrobeWonSub", lang), items: items.filter((item) => item.champion) },
    aceSection
      ? { key: "earned", title: t("wardrobeEarned", lang), sub: t("wardrobeAceEarnedSub", lang), items: firstAce ? [firstAce] : [], empty: aceDue ? null : t("wardrobeAceNoAce", lang), keep: !aceDue }
      : { key: "earned", title: t("wardrobeEarned", lang), sub: t("wardrobeEarnedSub", lang), items: items.filter((item) => !item.champion) },
    ...(shopOpen || redeemedItems.length
      ? [{ key: "redeemed", title: t("wardrobeRedeemed", lang), sub: t("wardrobeRedeemedSub", lang), items: redeemedItems, empty: t("wardrobeRedeemedNone", lang), emptyLink: shopOpen ? "/shop" : null }]
      : []),
  ].filter((shelf) => shelf.items.length || shelf.key === "redeemed" || shelf.keep);
  const howGot = (item) => {
    if (!item) return "";
    if (item.champion) {
      const finish = champions[item.id];
      // Every championship ball's hint names its province ("Win the championship in Lunar Dairy").
      const place = String(item.unlockHint || "").match(/championship in (.+)$/)?.[1] || "";
      if (!place) return t("wardrobeHowWonAny", lang);
      return finish ? tf("wardrobeHowWon", lang, { place, finish: t(FINISH_WORD[finish], lang).toLowerCase() }) : tf("wardrobeHowWonPlain", lang, { place });
    }
    if (item.id === profile.first_ace) return t("wardrobeAceFirstHow", lang);
    if (item.shop) return redeemedAt.has(item.id) ? tf("wardrobeHowRedeemed", lang, { month: monthText(new Date(redeemedAt.get(item.id)).toISOString().slice(0, 7)) }) : "";
    return item.defaultUnlocked ? item.unlockHint : t("wardrobeHowStamp", lang);
  };
  const names = useMemo(() => (renaming ? dealNames(save.device, round) : []), [renaming, save.device, round]);

  // A transfer link made before the Account had its own screen (/passport#restore=...): the Account takes it.
  useEffect(() => {
    if (RESTORE_HASH.test(window.location.hash)) navigate({ to: "/account", hash: window.location.hash.slice(1), replace: true });
  }, [navigate]);

  const equip = (item) => {
    if (!unlockedCosmetics.has(item.id)) {
      setPeek(item);
      return;
    }
    setPeek(null);
    if (item.id !== wearingId) updateSave((current) => withEquip(current, slot.slot, item.id));
  };

  // A shuffled look: another held piece in every section that has one (owner 2026-11-22), put on in one save.
  const looks = () => shuffledLooks({ sections, catalogue: COSMETICS_CATALOG, owned: profile.unlocked_cosmetics, worn: (entry) => profile[entry.field] });
  const canShuffle = shuffledLooks({ sections, catalogue: COSMETICS_CATALOG, owned: profile.unlocked_cosmetics, worn: (entry) => profile[entry.field], rng: () => 0 }).length > 0;
  const shuffle = () => {
    const changes = looks();
    if (!changes.length) return;
    setPeek(null);
    updateSave((current) => changes.reduce((next, { section: entry, item }) => withEquip(next, entry.slot, item.id), current));
    toast(tf("wardrobeShuffled", lang, { list: changes.map(({ item }) => item.name).join(", ") }));
  };

  const pickName = (parts) => {
    updateSave((current) => withName(current, parts));
    setRenaming(false);
    toast(t("passportSaved", lang));
  };

  const share = () => {
    const text = tf("passportShareText", lang, {
      name,
      streak: daysText(profile.current_streak, lang),
      aces: profile.aces,
      stamps: earned.size,
      total: ACHIEVEMENT_RULES.length,
    });
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    toast(t("passportShared", lang));
  };

  const stats = [
    [profile.holes_played, "statHoles"],
    [profile.aces, "statAces"],
    [daysText(profile.best_streak, lang), "statBest"],
    [daysText(profile.current_streak, lang), "statStreak"],
    [`${profile.streak_freezes}/${ECONOMY_CONFIG.maxStreakFreezes}`, "statFreezes"],
    // Once the shop is open, the coins there are to spend (src/economy/wallet.js); the lifetime total stays in the stats.
    shopOpen ? [wallet(save).balance.toLocaleString("en-US"), "statSpend"] : [profile.coins, "statCoins"],
  ];

  const wide = useWideScreen();
  const Shell = wide ? DeskScreen : Screen;
  const fold = (side) => (wide ? side : null);
  const wardrobe = (
      <Wardrobe
        section={section}
        onSection={(value) => {
          setSection(value);
          setPeek(null);
        }}
        sections={sections}
        shelves={shelves}
        unlocked={unlockedCosmetics}
        wearingId={wearingId}
        wearing={wearing}
        wearingHow={howGot(wearing)}
        none={aceSection ? { title: t("wardrobeAceNone", lang), sub: t("wardrobeAceNoneSub", lang) } : null}
        aside={
          aceSection && (aceDue || wearing) ? (
            <div className="flex flex-col gap-2">
              {aceDue && (
                <div className="flex flex-col gap-2 rounded-card bg-tint-butter px-4 py-3">
                  <p className="text-read font-bold leading-snug">{t("wardrobeAceWaiting", lang)}</p>
                  <button type="button" className="btn btn-primary" onClick={() => setPicking(true)}>
                    {t("wardrobeAceChoose", lang)}
                  </button>
                </div>
              )}
              {wearing && (
                <button type="button" className="btn btn-secondary self-start px-4" onClick={() => updateSave((current) => withEquip(current, "ace_party", ""))}>
                  {t("wardrobeAceOff", lang)}
                </button>
              )}
            </div>
          ) : null
        }
        footer={
          stage >= 2 && slot.category === "celebration"
            ? t("wardrobeCheersFoot", lang)
            : aceSection
              ? t("wardrobeAceFoot", lang)
              : tf(shopOpen ? "wardrobeWearingShop" : "wardrobeWearing", lang, { name: wearing?.name || "" })
        }
        peek={peek}
        champions={champions}
        onEquip={equip}
        onShuffle={canShuffle ? shuffle : null}
        lang={lang}
      />
  );
  const spreads = [
    {
      id: "identity",
      label: t("passportTabIdentity", lang),
      tint: "bg-gold",
      pages: (
        <>
          <DataPage
            name={name}
            citizen={settings.citizen}
            number={passportNumber(save)}
            issued={issued}
            stats={stats}
            wear={wearOf(save.days?.length || 0)}
            holes={profile.holes_played}
            aces={profile.aces}
            onRename={() => {
              setRound(0);
              setRenaming(true);
            }}
            fold={fold("right")}
            lang={lang}
          />
          <Stamps earned={earned} onOpen={setOpenStamp} walked={walked} fold={fold("left")} lang={lang} />
        </>
      ),
    },
    {
      id: "aces",
      label: t("passportTabAces", lang),
      tint: "bg-tint-mint",
      pages: (
        <>
          <BookletPage fold={fold("right")} n={wide ? 4 : null}>
            <Aces aces={save.aces || []} lang={lang} />
          </BookletPage>
          <BookletPage fold={fold("left")} n={wide ? 5 : null}>
            {won.length > 0 && <Champions won={won} lang={lang} />}
            {visas.length > 0 && <Visas visas={visas} lang={lang} />}
            {/* The garden's postcards, from Photo at the cottage: Ministry Permits' (empty with its flag off). */}
            <Slot name="passport.postcards" lang={lang} />
            {!won.length && !visas.length && (
              <>
                <PageHead title={t("championsTitle", lang)} count="0" />
                <p className="text-read font-bold text-dim">{t("passportCrownsNone", lang)}</p>
              </>
            )}
          </BookletPage>
        </>
      ),
    },
    {
      id: "wardrobe",
      label: t("passportTabWardrobe", lang),
      tint: "bg-tint-lilac",
      pages: (
        <>
          {wide && (
            <BookletPage fold="right" n={6} className="items-center justify-center text-center">
              <PageHead title={t("passportWearing", lang)} />
              {wearing && (
                <>
                  <Swatch item={wearing} finish={champions[wearing.id]} size={180} />
                  <span className="font-display text-page font-bold leading-tight">{wearing.name}</span>
                  {howGot(wearing) && <span className="text-read font-bold text-dim">{howGot(wearing)}</span>}
                </>
              )}
            </BookletPage>
          )}
          <BookletPage fold={fold("left")} n={wide ? 7 : null}>
            {wardrobe}
          </BookletPage>
        </>
      ),
    },
    // An optional layer's spreads (Ministry Permits' visa page and papers), each with its tab, while it has them.
    ...layerSpreads
      .filter((item) => !item.shown || item.shown())
      .map(({ id, tab, tint, Component }) => ({
        id,
        label: t(tab, lang),
        tint: tint || "bg-tint-blush",
        pages: <Component player={name} wide={wide} Page={BookletPage} lang={lang} />,
      })),
  ];
  const shownSpread = spreads.find((spread) => spread.id === spreadId) || spreads[0];
  // The ribbon tabs: down the booklet's edge on a computer (after it, so they lie on its cover), above it on a phone.
  const pageTabs = (
    <div role="tablist" aria-label={t("passportPages", lang)} aria-orientation={wide ? "vertical" : "horizontal"} className={cn("flex gap-1.5", wide ? "absolute right-0 top-16 w-[190px] flex-col gap-2.5" : "no-scrollbar -mb-2.5 overflow-x-auto scroll-smooth px-3 pr-24")}>
      {spreads.map((spread) => {
        const on = spread.id === shownSpread.id;
        return (
          <button
            key={spread.id}
            type="button"
            role="tab"
            id={`passport-tab-${spread.id}`}
            aria-selected={on}
            aria-controls="passport-spread"
            data-testid={`passport-tab-${spread.id}`}
            onClick={() => setSpreadId(spread.id)}
            className={cn(
              "shrink-0 whitespace-nowrap font-display text-label font-semibold text-ink shadow-[3px_3px_0_rgb(15_29_62/0.25)]",
              wide ? "h-12 rounded-r-tile pl-5 pr-4 text-left" : "h-11 rounded-t-tile px-3.5",
              on ? spread.tint : "bg-[#E9DFC6]",
              wide && !on && "-ml-2.5"
            )}
          >
            {spread.label}
          </button>
        );
      })}
    </div>
  );
  return (
    <Shell>
      <ScreenHeader
        title={t("passportTitle", lang)}
        lang={lang}
        action={
          <span className="flex items-center gap-2">
            {/* An icon on a phone, so the title keeps its room; the word as well on a wider screen. */}
            <Link to="/account" data-testid="passport-account" aria-label={t("accountKey", lang)} className="btn btn-icon sm:w-auto sm:gap-1.5 sm:px-3.5 sm:text-base">
              <UserRound aria-hidden="true" size={20} strokeWidth={2.6} />
              <span aria-hidden="true" className="hidden sm:inline">
                {t("accountKey", lang)}
              </span>
            </Link>
            <button type="button" aria-label={t("passportShare", lang)} onClick={share} className="btn btn-icon">
              <Share2 aria-hidden="true" size={20} strokeWidth={2.6} />
            </button>
          </span>
        }
      />

      {/* The passport as a booklet (owner, 2026-11-16): its spreads behind ribbon tabs, the pages side by side on a
          computer and one under the other on a phone. Ministry Permits adds a spread of its own (slot "passport.spreads"). */}
      <div className={cn("relative", wide && "pr-[180px]")}>
        {!wide && <TabScroller count={spreads.length} lang={lang}>{pageTabs}</TabScroller>}
        <BookletCover ribbon={wide ? "left-[calc(50%-9px)]" : "right-6"}>
          <div id="passport-spread" role="tabpanel" aria-labelledby={`passport-tab-${shownSpread.id}`} className={cn("grid gap-0", wide ? "min-h-[600px] grid-cols-2 [&>*]:rounded-none" : "grid-cols-1 gap-2.5")}>
            {shownSpread.pages}
          </div>
        </BookletCover>
        {wide && pageTabs}
      </div>
      {stage >= 2 && <FirstAcePick owned={(profile.redeemed).map((row) => row.key)} open={picking} onClose={() => setPicking(false)} lang={lang} />}

      <Modal open={Boolean(openStamp)} onOpenChange={(open) => !open && setOpenStamp(null)} title={openStamp?.title || ""} subtitle={openStamp?.ironicSubtitle} compact>
        {openStamp && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Stamp icon={openStamp.icon} color={openStamp.stampColor} earned={earned.has(openStamp.id)} size={96} />
            <p className="text-sm font-extrabold">
              {earned.has(openStamp.id) ? t("stampEarned", lang) : `${t("stampLocked", lang)}: ${openStamp.lockedHint}`}
            </p>
            {openStamp.rewardCosmeticId && (
              <p className="rounded-full bg-tint-butter px-3.5 py-1.5 text-note font-extrabold">
                {tf("stampReward", lang, { name: COSMETICS_CATALOG.find((item) => item.id === openStamp.rewardCosmeticId)?.name || "" })}
              </p>
            )}
            <button type="button" onClick={() => setOpenStamp(null)} className="btn btn-secondary mb-1 w-full">
              {t("close", lang)}
            </button>
          </div>
        )}
      </Modal>

      {/* A new name: three dealt at a time, as many times as the player likes. Nobody types a name. */}
      <Modal open={renaming} onOpenChange={setRenaming} title={t("passportRename", lang)} subtitle={t("passportRenameSub", lang)} compact>
        <ul className="flex flex-col gap-2.5" aria-label={t("passportRenameChoices", lang)}>
          {names.map((parts, i) => (
            <li key={parts.join(".")}>
              <button
                type="button"
                data-autofocus={i === 0 ? true : undefined}
                onClick={() => pickName(parts)}
                className="btn mb-1 h-14 w-full rounded-control bg-white px-4 font-display text-name font-semibold shadow-lip"
              >
                {renderName(parts)}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setRound((n) => n + 1)} className="btn btn-secondary mb-1 gap-2">
          <Shuffle aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("passportRenameMore", lang)}
        </button>
      </Modal>

    </Shell>
  );
}
// The passport's ribbon tabs on a phone run past the edge (mobile sweep #16). While there are more to the right, the
// strip fades out short of the cover's ribbon and a small key there scrolls it on; both go once the last tab is in view.
function TabScroller({ count, lang, children }) {
  const box = useRef(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const strip = box.current?.querySelector('[role="tablist"]');
    if (!strip) return undefined;
    const check = () => setMore(strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 4);
    check();
    strip.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(check) : null;
    observer?.observe(strip);
    return () => {
      strip.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      observer?.disconnect();
    };
    // A spread added later (a layer's, as it loads) widens the strip without resizing it: check again.
  }, [count]);
  const onward = () => box.current?.querySelector('[role="tablist"]')?.scrollBy({ left: 160 });
  return (
    <div ref={box} className="relative">
      <div className={cn(more && "[mask-image:linear-gradient(to_right,black_calc(100%-6.5rem),transparent_calc(100%-3.25rem))]")}>{children}</div>
      {more && (
        <button
          type="button"
          aria-label={t("passportMoreTabs", lang)}
          onClick={onward}
          className="btn absolute right-[45px] top-0 h-11 w-11 bg-transparent p-0 shadow-none"
        >
          <span aria-hidden="true" className="flex size-[30px] items-center justify-center rounded-full bg-white shadow-lip">
            <ChevronRight size={18} strokeWidth={3} />
          </span>
        </button>
      )}
    </div>
  );
}
