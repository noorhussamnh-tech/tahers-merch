/**
 * The homepage: the launch night of «الحرب العالمية الثانية».
 *
 * One page: what the night is, who is on, the ticket, the FAQ.
 */
import { createFileRoute } from "@tanstack/react-router";

import {
  AuthorTeaser,
  FactsBand,
  FaqSection,
  Hero,
  NightSection,
  SiteFooter,
  StickyTicketBar,
  TicketSection,
} from "@/components/home-sections";
import { Route as RootRoute } from "./__root";
import { SITE_ORIGIN, eventJsonLd } from "@/lib/seo/structured-data";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/` }],
  }),
  component: HomePage,
});

function HomePage() {
  const { products, configured } = RootRoute.useLoaderData();
  const ticket = products.find((product) => product.slug === "launch-ticket");

  return (
    <>
      <Hero product={ticket} />
      <FactsBand />
      <NightSection product={ticket} />
      <TicketSection product={ticket} />
      <FaqSection />
      <AuthorTeaser />
      <SiteFooter />
      <StickyTicketBar product={ticket} />

      {!configured && <SetupNotice />}

      {/* Event structured data, built from our own data only. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd(ticket)) }}
      />
    </>
  );
}

/**
 * Shown when the app is running without Supabase credentials.
 *
 * The storefront still renders -- the copy and the photography are static --
 * so this says plainly why nothing can be bought, rather than leaving a
 * developer to wonder why the ticket reads as unavailable.
 */
function SetupNotice() {
  return (
    <div className="fixed bottom-4 left-4 z-30 max-w-sm border border-border bg-card p-4">
      <p className="eyebrow">Setup</p>
      <p className="mt-2 font-sans text-sm text-muted">
        Supabase is not configured, so prices and stock cannot be loaded. Set VITE_SUPABASE_URL and
        VITE_SUPABASE_PUBLISHABLE_KEY.
      </p>
    </div>
  );
}
