/**
 * The document shell.
 *
 * Holds the fonts, the base SEO tags, the cart provider and the header and
 * cart that every page shares.
 *
 * The page's own `lang`/`dir` is `en`/`ltr`, not Arabic, and that is
 * deliberate: the navigation, the buttons and the whole checkout are English,
 * and each Arabic block declares `dir="rtl"` for itself. Setting the document
 * to RTL would flip the form layouts and the English controls with it.
 */
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { Toaster } from "sonner";

import { BRAND, pageTitle } from "@/lib/catalog/copy";
import { CartProvider } from "@/lib/cart/store";
import { SiteHeader } from "@/components/site-header";
import { loadCatalog } from "@/lib/api/catalog";
import appCss from "@/styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#0C0606" },
      // Arabic, because the audience reads Arabic and this is what a share
      // card on WhatsApp or Instagram shows.
      { title: pageTitle("الحرب العالمية الثالثة · ٢٦ ديسمبر") },
      {
        name: "description",
        content:
          "ليلة كوميدية مع علاء يس وطاهر المعتز بالله، حفل إطلاق رواية «الحرب العالمية الثانية». ٢٦ ديسمبر. احجز تذكرتك.",
      },
      { property: "og:site_name", content: BRAND.nameAr },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_EG" },
      { property: "og:title", content: pageTitle("الحرب العالمية الثالثة · ٢٦ ديسمبر") },
      {
        property: "og:description",
        content: "علاء يس × طاهر المعتز بالله. حفل إطلاق رواية «الحرب العالمية الثانية».",
      },
      // The poster is the share card.
      {
        property: "og:image",
        content: "https://tahers-merch.vercel.app/images/products/launch-ticket/main.jpg",
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      // Preconnect before the stylesheet request goes out, so the font files
      // are not waiting on a fresh TLS handshake on a slow mobile connection.
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        // The four families the design uses, only the weights actually used.
        // `display=swap` so the Arabic renders in a fallback rather than not
        // at all while the serif loads.
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,500;1,600&family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Amiri:wght@400;700&display=swap",
      },
    ],
  }),

  // Loaded once at the root so the header's cart, the cart drawer and the
  // homepage all price from the same fetch.
  loader: () => loadCatalog(),

  component: RootDocument,
  notFoundComponent: NotFound,
});

/** Any address that is not a page: say so, and offer the way back. */
function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-page flex-col items-center justify-center gap-6 px-5 py-20 text-center">
      <p className="eyebrow">404</p>
      <h1 className="font-display text-headline">This page does not exist.</h1>
      <p dir="rtl" className="font-arabic text-base text-muted">
        الصفحة دي مش موجودة.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          hash="tickets"
          className="cta inline-flex h-12 items-center bg-poster px-6 text-white transition-colors hover:bg-foreground"
        >
          GET TICKETS
        </Link>
        <Link
          to="/"
          className="cta inline-flex h-12 items-center border border-foreground px-6 transition-colors hover:bg-foreground hover:text-background"
        >
          BACK TO THE EVENT
        </Link>
      </div>
    </section>
  );
}

function RootDocument() {
  return (
    <html lang="en" dir="ltr">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <CartProvider>
          <a
            href="#main"
            className="sr-only-focusable focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-signal focus:px-4 focus:py-2 focus:text-signal-foreground"
          >
            Skip to content
          </a>

          <div className="grain" aria-hidden />
          <SiteHeader />
          <main id="main">
            <Outlet />
          </main>
        </CartProvider>

        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: "#FBF7F4",
              color: "#0C0606",
              border: "1px solid rgba(10,9,9,.16)",
              borderRadius: "0.25rem",
              fontFamily: "Poppins, sans-serif",
            },
          }}
        />
        <Scripts />
      </body>
    </html>
  );
}
