/**
 * The header: the red ticker across the top, then the name, the section links
 * and the one action anybody came here for -- GET TICKETS.
 *
 * On a phone the links drop to a second, scrollable row rather than hiding
 * behind a menu: there are only four, and ABOUT must be one tap away.
 */
import { Link } from "@tanstack/react-router";
import { Ticket } from "lucide-react";

import { NAV, UI } from "@/lib/catalog/copy";
import { Ticker } from "@/components/home-sections";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";

function NavLinks({ className }: { className?: string }) {
  const base =
    "label inline-block whitespace-nowrap py-3 text-fog transition-colors hover:text-white";
  return (
    <ul className={cn("flex items-center", className)}>
      {NAV.map((item) => (
        <li key={item.label}>
          {item.hash ? (
            <Link to={item.to} hash={item.hash} className={base}>
              {item.label}
            </Link>
          ) : (
            <Link
              to={item.to}
              className={base}
              activeProps={{ className: "label inline-block whitespace-nowrap py-3 text-white" }}
            >
              {item.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export function SiteHeader() {
  return (
    <>
      <Ticker />

      <header className="sticky top-0 z-40 border-b border-white/15 bg-foreground/90 text-white backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-3 px-4 sm:gap-5 sm:px-8 lg:h-20">
          <Link to="/" className="min-w-0 shrink">
            <Wordmark />
          </Link>

          <nav aria-label="Main" className="hidden lg:block">
            <NavLinks className="gap-8 lg:gap-10" />
          </nav>

          <Link
            to="/"
            hash="tickets"
            className="cta flex h-11 shrink-0 items-center gap-2 border border-poster bg-poster px-3 text-white transition-colors hover:bg-transparent sm:px-5"
          >
            <Ticket className="hidden h-4 w-4 sm:block" strokeWidth={2.25} aria-hidden />
            {UI.getTickets}
          </Link>
        </div>

        <nav aria-label="Sections" className="overflow-x-auto border-t border-white/15 lg:hidden">
          <NavLinks className="h-11 justify-between gap-6 px-4 sm:justify-start sm:gap-10 sm:px-8" />
        </nav>
      </header>
    </>
  );
}
