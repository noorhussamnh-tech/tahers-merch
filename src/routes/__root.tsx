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
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { Toaster } from "sonner";

import { CartProvider } from "@/lib/cart/store";
import { SiteHeader } from "@/components/site-header";
import { loadCatalog } from "@/lib/api/catalog";
import appCss from "@/styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#F2EBDD" },
      // Arabic, because the audience reads Arabic and this is what a share
      // card on WhatsApp or Instagram shows.
      { title: "الحرب العالمية الثالثة | ليلة كوميدية ٢٦ ديسمبر" },
      {
        name: "description",
        content:
          "ليلة كوميدية مع علاء يس وطاهر المعتز بالله، حفل إطلاق رواية «الحرب العالمية الثانية». ٢٦ ديسمبر. احجز تذكرتك.",
      },
      { property: "og:site_name", content: "Taher El Moataz" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_EG" },
      { property: "og:title", content: "الحرب العالمية الثالثة | ليلة كوميدية ٢٦ ديسمبر" },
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
        href: "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,900&family=Libre+Baskerville:wght@400;700&family=Manrope:wght@400;500;600;700;800&family=Courier+Prime:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Lalezar&display=swap",
      },
    ],
  }),

  // Loaded once at the root so the header's cart, the cart drawer and the
  // homepage all price from the same fetch.
  loader: () => loadCatalog(),

  component: RootDocument,
});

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

          <SiteHeader />
          <main id="main">
            <Outlet />
          </main>
        </CartProvider>

        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: "oklch(0.985 0.006 83)",
              color: "oklch(0.18 0.01 65)",
              border: "1px solid oklch(0.79 0.018 75)",
              borderRadius: "0.25rem",
              fontFamily: "Manrope, sans-serif",
            },
          }}
        />
        <Scripts />
      </body>
    </html>
  );
}
