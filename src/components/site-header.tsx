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
  const base = "label whitespace-nowrap text-foreground/70 transition-colors hover:text-poster";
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
              activeProps={{ className: "label whitespace-nowrap text-poster" }}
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

      <header className="sticky top-0 z-40 border-b border-foreground bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-5 px-5 sm:px-8 lg:h-20">
          <Link to="/" aria-label="طاهر المعتز بالله — Home" className="shrink-0">
            <Wordmark />
          </Link>

          <nav aria-label="Main" className="hidden md:block">
            <NavLinks className="gap-8 lg:gap-10" />
          </nav>

          <Link
            to="/"
            hash="tickets"
            className="cta flex h-11 shrink-0 items-center gap-2 rounded-sm bg-poster px-4 text-poster-foreground transition-colors hover:bg-foreground sm:px-5"
          >
            <Ticket className="h-4 w-4" strokeWidth={2.25} aria-hidden />
            {UI.getTickets}
          </Link>
        </div>

        <nav aria-label="Main" className="overflow-x-auto border-t border-border md:hidden">
          <NavLinks className="h-10 justify-between gap-6 px-5" />
        </nav>
      </header>
    </>
  );
}
