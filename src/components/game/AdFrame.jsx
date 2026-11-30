import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { createHouseAdapter } from "@/lib/ads/adapters/house";

// One ad on screen. The wrapper is labelled "Advertisement", sits at the creative's natural size, and is moved
// and scaled by `registry` (see WorldViewport) so it covers a 3D sign face; with no `registry` it is a plain
// block, as in the Gazette. The provider fills the inner box; if it will not, the house art does.
export default function AdFrame({ slot, size, adapter, lang = "en", live = true, registry }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [wantLive, setWantLive] = useState(Boolean(!registry && live));

  useEffect(() => {
    if (!registry) return undefined;
    const controller = {
      place(pin, allowed) {
        const el = outerRef.current;
        if (!el) return;
        el.style.visibility = pin.visible ? "visible" : "hidden";
        if (pin.visible) el.style.transform = `translate(${Math.round(pin.left)}px, ${Math.round(pin.top)}px) scale(${pin.scale.toFixed(3)})`;
        setWantLive((was) => (was === allowed ? was : allowed));
      },
    };
    registry.set(slot.id, controller);
    return () => registry.delete(slot.id);
  }, [registry, slot.id]);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || !wantLive || !adapter) return undefined;
    let cancelled = false;
    let mounted = null;
    let using = adapter;
    const fallback = createHouseAdapter({ label: t("adLabel", lang), line: t("adHouseLine", lang) });
    adapter.ready().then((ok) => {
      if (cancelled) return;
      if (ok) mounted = adapter.mount(inner, slot, size);
      if (!mounted) {
        using = fallback;
        mounted = fallback.mount(inner, slot, size);
      }
    });
    return () => {
      cancelled = true;
      if (mounted) using.unmount(inner, mounted);
    };
  }, [adapter, wantLive, slot, size, lang]);

  const pinned = Boolean(registry);
  return (
    <div
      ref={outerRef}
      role="region"
      aria-label={t("adLabel", lang)}
      data-ad-slot={slot.id}
      style={pinned ? { visibility: "hidden", width: size[0], height: size[1], transformOrigin: "0 0" } : { width: size[0], maxWidth: "100%", height: size[1] }}
      className={pinned ? "absolute left-0 top-0 z-sign overflow-hidden rounded-md bg-cream" : "relative mx-auto overflow-hidden rounded-md bg-cream"}
    >
      <div ref={innerRef} className="h-full w-full" />
    </div>
  );
}
