/**
 * Structured data: one Event, built only from what the organisers confirmed.
 */
import { EVENT } from "@/lib/catalog/copy";
import { piastresToPounds } from "@/lib/domain/money";
import type { Product } from "@/lib/domain/types";

/** The live domain. Also update public/robots.txt if it changes. */
export const SITE_ORIGIN = "https://tahers-merch.vercel.app";

export function eventJsonLd(ticket: Product | undefined) {
  return {
    "@context": "https://schema.org",
    "@type": "ComedyEvent",
    name: EVENT.title,
    description: `${EVENT.kicker}، ${EVENT.occasion}.`,
    startDate: EVENT.startDate,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: [`${SITE_ORIGIN}/images/products/launch-ticket/main.jpg`],
    performer: EVENT.lineup.map((name) => ({ "@type": "Person", name })),
    location: {
      "@type": "Place",
      name: EVENT.venue,
      address: { "@type": "PostalAddress", addressLocality: "New Cairo", addressCountry: "EG" },
    },
    ...(ticket && ticket.price > 0
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: "EGP",
            price: piastresToPounds(ticket.price).toFixed(2),
            availability:
              ticket.available > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
            url: `${SITE_ORIGIN}/#tickets`,
          },
        }
      : {}),
  };
}
