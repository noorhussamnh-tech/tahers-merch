/**
 * The launch-night page: ticker, hero, the night, tickets, FAQ, footer.
 *
 * The look is the poster's: an old newspaper front page, black ink on warm
 * paper, the poster's brick red for anything that should be acted on, and a
 * heavy Arabic display face for headlines. Every Arabic line comes from
 * `EVENT` in copy.ts, which is itself taken from the poster. Nothing here may
 * invent a line attributed to Taher.
 *
 * RTL is applied per block, so English controls keep their direction while
 * the editorial copy reads right to left around them.
 */
import { ArrowRight, MapPin, Minus, Plus } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { BRAND, EVENT, FAQ, UI } from "@/lib/catalog/copy";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product-image";
import { formatEGP } from "@/lib/domain/money";
import { mainImage, productContent } from "@/lib/catalog/products";
import { MAX_QUANTITY_PER_LINE } from "@/lib/domain/validation";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/domain/types";

const SLUG = "launch-ticket" as const;

/** The red strip under the header. Duplicated once so the loop is seamless. */
export function Ticker() {
  const items = [...EVENT.ticker, ...EVENT.ticker];
  return (
    <div
      className="ticker overflow-hidden border-b border-foreground bg-poster py-2.5 text-poster-foreground"
      aria-label={EVENT.ticker.join("، ")}
    >
      <div className="ticker-track" dir="ltr" aria-hidden>
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0">
            {items.map((item, index) => (
              <span
                key={`${copy}-${index}`}
                dir="rtl"
                className="flex items-center gap-6 whitespace-nowrap px-3 font-headline text-lg leading-none"
              >
                {item}
                <span className="text-poster-foreground/60">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The hero: a newspaper front page. Masthead and headline on one side, the
 * poster itself, pinned slightly askew, on the other. On a phone the headline
 * comes first -- it says what this is in two seconds; the poster follows.
 */
export function Hero({ product }: { product: Product | undefined }) {
  const image = mainImage(SLUG);

  return (
    <section className="relative overflow-hidden px-5 pb-16 pt-8 sm:px-8 lg:pb-24 lg:pt-12">
      <div className="mx-auto max-w-page">
        {/* Masthead line, as at the top of a front page. */}
        <div className="rule-double flex items-center justify-between gap-4 pb-2 pt-3">
          <span className="label-sm">Special edition</span>
          <span dir="rtl" className="font-arabic text-xs text-muted">
            عدد خاص · {EVENT.dateLine}
          </span>
        </div>

        <div className="mt-8 grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div lang="ar" dir="rtl" className="text-right">
            <p className="inline-block bg-foreground px-3 py-1 font-headline text-xl text-background sm:text-2xl">
              {EVENT.kicker}
            </p>

            <h1 className="headline-ar mt-5 text-[3.4rem] sm:text-[5rem] lg:text-[6.2rem]">
              {EVENT.title}
            </h1>

            <p className="mt-4 font-arabic text-xl font-semibold leading-9 sm:text-2xl">
              {EVENT.occasion}
            </p>

            <p className="mt-6 flex flex-wrap items-center gap-x-3 font-headline text-2xl sm:text-3xl">
              <span>{EVENT.lineup[0]}</span>
              <span className="text-poster" aria-label="و">
                ×
              </span>
              <span>{EVENT.lineup[1]}</span>
            </p>

            <EventFacts className="mt-8 max-w-md border-y border-foreground" />

            <div dir="ltr" className="mt-9 flex flex-wrap items-center justify-end gap-5">
              {product && product.price > 0 && (
                <span className="font-mono text-sm tracking-[0.14em] text-muted">
                  {formatEGP(product.price)} / ticket
                </span>
              )}
              <Button asChild size="lg" variant="poster">
                <Link to="/" hash="tickets">
                  {UI.getTickets}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>

          {/* The poster, pinned to the page. */}
          <div className="relative mx-auto w-full max-w-[440px]">
            <div className="rotate-[1.5deg] border border-foreground/20 bg-card p-2 shadow-[0_30px_60px_-25px_oklch(0.18_0.01_65/0.55)] transition-transform duration-500 hover:rotate-0">
              <ProductImage
                image={image}
                sizes="(min-width: 1024px) 440px, 92vw"
                priority
                className="h-auto w-full"
              />
            </div>
            <span className="tape absolute -top-3 left-1/2 h-7 w-28 -translate-x-1/2" aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Day, time and place, in that order. The venue opens Google Maps -- the app,
 * on a phone -- because "where is it" is the question people actually have.
 */
export function EventFacts({ className }: { className?: string }) {
  return (
    <dl dir="rtl" className={cn("grid grid-cols-[auto_auto_1fr] text-right", className)}>
      <div className="border-l border-foreground/20 py-3 pl-4">
        <dt className="font-arabic text-xs text-muted">اليوم</dt>
        <dd className="mt-1 font-arabic text-sm font-semibold leading-snug">{EVENT.dateLine}</dd>
      </div>
      <div className="border-l border-foreground/20 px-4 py-3">
        <dt className="font-arabic text-xs text-muted">الساعة</dt>
        <dd className="mt-1 font-arabic text-sm font-semibold leading-snug">{EVENT.timeLine}</dd>
      </div>
      <div className="py-3 pr-4">
        <dt className="font-arabic text-xs text-muted">المكان</dt>
        <dd className="mt-1">
          <a
            href={EVENT.venueUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-sans text-sm font-bold leading-snug text-poster underline decoration-poster/40 underline-offset-4 transition-colors hover:decoration-poster"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span dir="ltr">{EVENT.venue}</span>
          </a>
        </dd>
      </div>
    </dl>
  );
}

/**
 * The night: what happens, in order -- the comedy, then the meet-and-greet
 * and the signing -- and the line on the tape.
 */
export function NightSection() {
  return (
    <section id="night" className="scroll-mt-28 bg-foreground text-background">
      <div className="mx-auto grid max-w-page gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
        <div dir="rtl" className="text-right">
          <p className="label-sm text-background/60" dir="ltr">
            The night
          </p>
          <h2 className="headline-ar mt-4 text-5xl sm:text-6xl">
            حفل إطلاق رواية
            <span className="block text-poster-foreground/90">الحرب العالمية الثانية</span>
          </h2>
          <p className="mt-6 max-w-lg font-arabic text-lg leading-9 text-background/80">
            ليلة كوميدية مع {EVENT.lineup[0]} و{EVENT.lineup[1]}، وبعدها لقاء مع الكاتب وتوقيع
            الرواية.
          </p>
          <p className="mt-6 font-arabic text-base text-background/70">
            {EVENT.dateLine} · {EVENT.timeLine} ·{" "}
            <a
              href={EVENT.venueUrl}
              target="_blank"
              rel="noreferrer"
              className="font-sans font-bold text-background underline decoration-background/40 underline-offset-4 hover:decoration-background"
            >
              <span dir="ltr">{EVENT.venue}</span>
            </a>
          </p>
        </div>

        <div className="flex flex-col justify-center gap-10" dir="rtl">
          <ol className="flex flex-col divide-y divide-background/15 border-y border-background/15">
            {EVENT.programme.map((item, index) => (
              <li key={item.title} className="flex items-baseline gap-5 py-5">
                <span className="font-mono text-xs text-background/50" dir="ltr">
                  0{index + 1}
                </span>
                <span>
                  <span className="headline-ar block text-3xl sm:text-4xl">{item.title}</span>
                  <span className="mt-1 block font-arabic text-sm text-background/70">
                    {item.detail}
                  </span>
                </span>
              </li>
            ))}
          </ol>

          {/* The line on the tape across Taher's mouth, as on the poster. */}
          <p className="self-start">
            <span className="tape inline-block px-6 py-3 font-headline text-3xl text-foreground sm:text-4xl">
              {EVENT.tape}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * The ticket itself, drawn as a ticket: a body with the event on it, a
 * perforation, and a stub with the price and the booking control.
 *
 * Every state is handled: not configured, not on sale yet, sold out, a few
 * left, and on sale. Silence in any of them reads as a broken page.
 */
export function TicketSection({ product }: { product: Product | undefined }) {
  const content = productContent(SLUG);

  return (
    <section id="tickets" className="scroll-mt-28 px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-page">
        <div className="flex items-end justify-between gap-6">
          <h2 className="font-display text-headline">Tickets</h2>
          <span className="label-sm text-muted">Admit one per ticket</span>
        </div>

        <div className="ticket-edge mt-10 grid border border-foreground bg-card md:grid-cols-[1fr_auto_22rem]">
          <div dir="rtl" className="p-7 text-right sm:p-10">
            <p className="font-headline text-xl text-poster">{EVENT.kicker}</p>
            <h3 className="headline-ar mt-2 text-4xl sm:text-5xl">{content.name}</h3>
            <p className="mt-4 font-arabic text-base leading-8 text-muted">{content.description}</p>
            {content.detail && (
              <p className="mt-3 font-arabic text-sm leading-7">{content.detail}</p>
            )}
            <EventFacts className="mt-7 border-t border-border pt-2" />
          </div>

          <div className="perforation hidden md:block" aria-hidden />
          <div className="mx-7 border-t border-dashed border-border md:hidden" aria-hidden />

          <BookingStub product={product} />
        </div>
      </div>
    </section>
  );
}

function BookingStub({ product }: { product: Product | undefined }) {
  const cart = useCart();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);

  if (!product || !product.active) {
    return (
      <Stub>
        <p className="label text-muted">Tickets</p>
        <p dir="rtl" className="mt-4 font-headline text-3xl">
          الحجز يفتح قريبًا
        </p>
        <p className="mt-3 font-sans text-xs leading-relaxed text-muted">
          Booking opens soon. Follow @taherelmoataz for the announcement.
        </p>
      </Stub>
    );
  }

  const soldOut = product.available <= 0;
  const max = Math.max(1, Math.min(MAX_QUANTITY_PER_LINE, product.available));
  const step = (delta: number) => setQuantity((q) => Math.min(max, Math.max(1, q + delta)));

  const book = () => {
    // The booking is the cart: one line, the seat count. Straight on to the
    // checkout -- there is nothing else to add.
    cart.clear();
    cart.add(SLUG, Math.min(quantity, max));
    void navigate({ to: "/checkout" });
  };

  return (
    <Stub>
      <div className="flex items-baseline justify-between gap-3">
        <p className="label text-muted">Entry ticket</p>
        <Availability available={product.available} soldOut={soldOut} />
      </div>
      <p className="mt-3 font-mono text-3xl tracking-tight">
        {product.price > 0 ? formatEGP(product.price) : "—"}
      </p>

      {soldOut ? (
        <p className="control mt-8 text-poster">{UI.soldOut}</p>
      ) : (
        <>
          <div className="mt-7 flex items-center justify-between border border-border">
            <button
              type="button"
              aria-label="One ticket fewer"
              onClick={() => step(-1)}
              disabled={quantity <= 1}
              className="flex h-12 w-12 items-center justify-center transition-colors hover:bg-foreground hover:text-background disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground"
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <span aria-live="polite" className="font-mono text-sm">
              {quantity} {quantity === 1 ? "ticket" : "tickets"}
            </span>
            <button
              type="button"
              aria-label="One more ticket"
              onClick={() => step(1)}
              disabled={quantity >= max}
              className="flex h-12 w-12 items-center justify-center transition-colors hover:bg-foreground hover:text-background disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <Button size="lg" variant="poster" className="mt-4 w-full" onClick={book}>
            {UI.bookNow}
            {product.price > 0 && ` — ${formatEGP(product.price * quantity)}`}
          </Button>
          <p className="mt-3 font-sans text-[11px] leading-relaxed text-muted">
            Pay by card. Your QR ticket appears as soon as payment goes through.
          </p>
        </>
      )}
    </Stub>
  );
}

function Stub({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col justify-center p-7 sm:p-10">{children}</div>;
}

function Availability({ available, soldOut }: { available: number; soldOut: boolean }) {
  if (soldOut) return null;
  if (available <= 20) {
    return (
      <span dir="rtl" className="font-arabic text-xs font-semibold text-poster">
        {available === 1 ? "بقيت تذكرة واحدة" : `بقي ${available} تذكرة فقط`}
      </span>
    );
  }
  return <span className="label-sm text-success">On sale</span>;
}

/**
 * FAQ. English throughout, built on <details> so it works before hydration
 * and is keyboard accessible for free.
 */
export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-28 border-t border-border">
      <div className="mx-auto max-w-page px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="font-display text-headline">FAQ</h2>

        <div className="mt-10 border-t border-border">
          {FAQ.map((entry) => (
            <details key={entry.id} className="group border-b border-border">
              <summary className="label flex cursor-pointer items-center justify-between gap-6 py-6 transition-colors hover:text-poster [&::-webkit-details-marker]:hidden">
                {entry.question}
                <span
                  className="shrink-0 font-mono text-lg leading-none text-muted transition-transform group-open:rotate-45"
                  aria-hidden
                >
                  +
                </span>
              </summary>
              <p className="max-w-3xl pb-7 font-sans text-base leading-7 text-muted">
                {entry.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-foreground px-5 py-14 text-background sm:px-8">
      <div className="mx-auto grid max-w-page gap-10 md:grid-cols-3">
        <div>
          <p className="wordmark text-2xl sm:text-3xl">{BRAND.name}</p>
          <p dir="rtl" className="mt-3 font-headline text-xl text-background/70">
            {EVENT.title}
          </p>
        </div>

        <div className="font-mono text-xs text-background/55">
          <p className="label text-background">Follow</p>
          <ul className="mt-3 flex flex-col gap-1">
            <li>
              <a
                href="https://instagram.com/taherelmoataz"
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-background"
              >
                Instagram — @taherelmoataz
              </a>
            </li>
            <li>
              <a
                href="https://www.youtube.com/@taherelmoatazbellah"
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-background"
              >
                YouTube
              </a>
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-3 md:items-end">
          <nav aria-label="Footer">
            <ul className="flex flex-wrap items-center gap-5">
              <li>
                <Link
                  to="/track"
                  className="label text-background/55 transition-colors hover:text-background"
                >
                  {UI.trackOrder}
                </Link>
              </li>
              <li>
                <Link
                  to="/"
                  hash="faq"
                  className="label text-background/55 transition-colors hover:text-background"
                >
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="label text-background/55 transition-colors hover:text-background"
                >
                  TERMS &amp; PRIVACY
                </Link>
              </li>
            </ul>
          </nav>
          <p className="label-sm text-background/55 md:text-end">
            © {new Date().getFullYear()} {BRAND.name}
          </p>
        </div>
      </div>
    </footer>
  );
}
