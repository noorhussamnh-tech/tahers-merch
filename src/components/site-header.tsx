/**
 * The header: the red ticker across the top, then the wordmark, the section
 * links and the one action anybody came here for -- GET TICKETS.
 *
 * There is no cart. A booking is one line, a seat count, chosen on the ticket
 * itself and taken straight to the checkout.
 */
import { Link } from "@tanstack/react-router";
import { Ticket } from "lucide-react";

import { BRAND, NAV, UI } from "@/lib/catalog/copy";
import { Ticker } from "@/components/home-sections";

export function SiteHeader() {
  return (
    <>
      <Ticker />

      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-5 px-5 sm:px-8 lg:h-20">
          {/* The wordmark. Heavy italic, always English, even inside RTL. */}
          <Link
            to="/"
            className="wordmark truncate text-xl leading-none sm:text-2xl lg:text-[1.75rem]"
          >
            {BRAND.name}
          </Link>

          {NAV.length > 0 && (
            <nav aria-label="Main" className="hidden md:block">
              <ul className="flex items-center gap-8 lg:gap-10">
                {NAV.map((item) => (
                  <li key={item.label}>
                    {item.hash ? (
                      <Link
                        to={item.to}
                        hash={item.hash}
                        className="label text-foreground/70 transition-colors hover:text-signal"
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <Link
                        to={item.to}
                        className="label text-foreground/70 transition-colors hover:text-signal"
                        activeProps={{ className: "label text-signal" }}
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <Link
            to="/"
            hash="tickets"
            className="cta flex h-11 shrink-0 items-center gap-2 rounded-sm bg-poster px-4 text-poster-foreground transition-colors hover:bg-foreground sm:px-5"
          >
            <Ticket className="h-4 w-4" strokeWidth={2.25} aria-hidden />
            {UI.getTickets}
          </Link>
        </div>
      </header>
    </>
  );
}
