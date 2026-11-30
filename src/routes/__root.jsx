import { HeadContent, Outlet, Scripts, createRootRoute, useRouter } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import GuestPrompt from "@/components/game/GuestPrompt";
import NewerSaveNotice from "@/components/game/NewerSaveNotice";
import PadMenus from "@/components/game/PadMenus";
import { useEffect } from "react";
import { AuthProvider } from "@/lib/AuthContext";
import { installInputModality } from "@/lib/input-modality";
import { listenForInstallPrompt } from "@/lib/install";
import { openMinistryDoor } from "@/lib/ministry-door";
import { Slot } from "@/lib/slots";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";
import { COLOR } from "@/design/tokens";
import { armMusic } from "@/lib/settings";
import { noteVisit } from "@/lib/nav-trail";
import { noteSettingsRoute } from "@/lib/settings-return";
import { ambienceFor } from "@/lib/ambience";
import { dayKey, localHour } from "@/lib/clock";
import { weatherOn } from "@/weather/weather";
import { soundFX } from "@/lib/sound";

// How the game introduces itself to search engines and link previews.
const SHARE = {
  url: "https://puttlandia.base44.app",
  title: "Puttlandia: a tiny nation of eccentric mini golf",
  description:
    "A tiny, eccentric nation of 3D mini golf, with a storybook RPG layered in. Putt your way across themed provinces, then stay a while: meet the locals, run their errands and make a home. Free in your browser.",
  imageAlt: "The Grand Old Hole: a mini golf island with a windmill, a lighthouse, a pink dinosaur and townsfolk strolling the course.",
};

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" },
      { name: "theme-color", content: COLOR.paper },
      // Added to a home screen, the game opens full screen with its own icon (public/manifest.webmanifest).
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Puttlandia" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { title: SHARE.title },
      {
        name: "description",
        content: SHARE.description,
      },
      // The card shown when a link to the game is shared (public/og-image.png, source scripts/og-image.html).
      // Crawlers need absolute URLs, so the image is named on the live site.
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Puttlandia" },
      { property: "og:title", content: SHARE.title },
      { property: "og:description", content: SHARE.description },
      { property: "og:url", content: SHARE.url },
      { property: "og:image", content: `${SHARE.url}/og-image.png` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: SHARE.imageAlt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: SHARE.title },
      { name: "twitter:description", content: SHARE.description },
      { name: "twitter:image", content: `${SHARE.url}/og-image.png` },
      { name: "twitter:image:alt", content: SHARE.imageAlt },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/icons/icon-64.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // The game's three.js runtime and Polyfork models are fetched from these two hosts.
      { rel: "preconnect", href: "https://unpkg.com", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://polyfork.dev", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        // DynaPuff for display, Atkinson Hyperlegible Next for everything read at small sizes. The town's paper
        // (docs/paper-look.md): Newsreader for the Gazette, UnifrakturMaguntia for its masthead, Caveat for handwriting.
        // A face is only downloaded when something on screen uses it.
        href: "https://fonts.googleapis.com/css2?family=DynaPuff:wght@500;600;700&family=Atkinson+Hyperlegible+Next:wght@500;700;800&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,700;0,6..72,800;1,6..72,500&family=UnifrakturMaguntia&family=Caveat:wght@600;700&display=swap",
      },
    ],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  useEffect(installInputModality, []);
  useEffect(listenForInstallPrompt, []);
  // Music, on by default, starts on the first tap anywhere but the owner's desk (browsers allow no sound before one).
  useEffect(armMusic, []);
  // Where the player has been this visit, so Back goes where they were (src/lib/nav-trail.js).
  const router = useRouter();
  useEffect(() => {
    noteVisit(router.state.location.href);
    noteSettingsRoute(router.state.location.href);
    return router.subscribe("onResolved", ({ toLocation }) => {
      noteVisit(toLocation.href);
      noteSettingsRoute(toLocation.href);
    });
  }, [router]);
  // Which nature sounds the place, the hour and the day's weather call for (src/lib/ambience.js): told to the sound as the player moves
  // about, and again every few minutes for the clock. They only play if the player has turned them on.
  useEffect(() => {
    const tell = (pathname) => soundFX.setAmbience({ kind: ambienceFor(pathname, localHour(), weatherOn(dayKey())) });
    tell(router.state.location.pathname);
    const off = router.subscribe("onResolved", ({ toLocation }) => tell(toLocation.pathname));
    const clock = window.setInterval(() => tell(router.state.location.pathname), 5 * 60 * 1000);
    return () => {
      off();
      window.clearInterval(clock);
    };
  }, [router]);
  // Ministry Permits, the optional RPG layer: loaded only with its flag on, after hydration (src/lib/ministry-door.js).
  useEffect(() => {
    openMinistryDoor();
  }, []);
  return (
    <AuthProvider>
      <Outlet />
      <GuestPrompt />
      <NewerSaveNotice />
      {/* A controller over a dialog: A, B and the cross (the scenes read it themselves). */}
      <PadMenus />
      {/* Anything an optional layer draws over every screen (empty unless one fills it: src/lib/slots.jsx). */}
      <Slot name="app.overlay" />
      <Toaster
        theme="light"
        position="top-center"
        offset={84}
        mobileOffset={84}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: "flex w-full items-center gap-2 rounded-control bg-ink px-4 py-3 text-paper shadow-lg",
            title: "text-read font-bold leading-snug",
          },
        }}
      />
    </AuthProvider>
  );
}

function RootDocument({ children }) {
  return (
    // data-visitor is set in the page head before React starts (src/lib/visitor.js), so React is told not to mind it.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The three.js import map is written here, first in <head>, by src/lib/import-map-middleware.js. */}
        <HeadContent />
      </head>
      <body data-react-root="true">
        {children}
        <Base44Scripts />
        <Scripts />
      </body>
    </html>
  );
}