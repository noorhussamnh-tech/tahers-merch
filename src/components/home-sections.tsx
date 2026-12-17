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
import { SoldOutStamp } from "@/components/sold-out-stamp";
import { HELD_LINE, SOLD_OUT, heldTitle } from "@/lib/catalog/sold-out";
import { ArrowRight, MapPin, Minus, Plus, Ticket } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { BRAND, EVENT, FAQ, UI } from "@/lib/catalog/copy";
import { ABOUT_IMAGES, SOCIALS } from "@/lib/catalog/about";
import { Wordmark } from "@/components/wordmark";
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
      aria-hidden
    >
      <div className="ticker-track" dir="ltr">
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
 * The hero: black, loud, and the poster pinned to it. Everything someone
 * needs in the first screen -- what, who, when, how long to go, and the button
 * with the price on it.
 */
export function Hero({ product }: { product: Product | undefined }) {
  const image = mainImage(SLUG);
  const titleWords = EVENT.title.split(" ");
  const lastWord = titleWords.pop();

  return (
    <section className="relative overflow-hidden bg-foreground text-background">
      {/* A low red glow behind the poster, the only decoration. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_40%,rgb(158_22_32/0.22),transparent_55%)]"
      />

      <div className="relative mx-auto grid max-w-page items-center gap-14 px-5 pb-20 pt-12 sm:px-8 lg:min-h-[calc(100svh-8rem)] lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:py-20">
        <div lang="ar" dir="rtl" className="text-right">
          <p className="inline-flex items-center gap-3 bg-poster px-3 py-1.5 font-headline text-lg text-poster-foreground sm:text-xl">
            {EVENT.kicker}
            <span className="text-poster-foreground/60">✦</span>
            حفل إطلاق رواية
          </p>

          <h1 className="headline-ar mt-6 text-[3.6rem] leading-[1.2] sm:text-[5.5rem] lg:text-[7rem]">
            {titleWords.join(" ")} <span className="text-red-lit">{lastWord}</span>
          </h1>

          <p className="mt-5 font-arabic text-xl font-semibold leading-9 text-background/85 sm:text-2xl">
            {EVENT.occasion}
          </p>

          <p className="mt-5 flex flex-wrap items-center gap-x-3 font-headline text-2xl sm:text-3xl">
            <span>{EVENT.lineup[0]}</span>
            <span className="text-red-lit" aria-label="و">
              ×
            </span>
            <span>{EVENT.lineup[1]}</span>
          </p>

          <Countdown className="mt-9" />

          <div dir="ltr" className="mt-9 flex flex-wrap items-center justify-end gap-4">
            <Link
              to="/about"
              className="cta inline-flex h-14 items-center gap-2 border border-background/40 px-6 text-background transition-colors hover:border-background hover:bg-background hover:text-foreground"
            >
              MEET THE AUTHOR
            </Link>
            <Button asChild size="lg" variant="poster" className="h-14 px-7 text-base shadow-none">
              <Link to="/checkout">
                <Ticket className="h-5 w-5" aria-hidden />
                {ticketCta(product)}
              </Link>
            </Button>
          </div>
        </div>

        {/* The poster, pinned to the page. */}
        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="rotate-[2deg] bg-background p-2 shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)] transition-transform duration-500 hover:rotate-0">
            <ProductImage
              image={image}
              sizes="(min-width: 1024px) 460px, 92vw"
              priority
              className="h-auto w-full"
            />
          </div>
          <span className="tape absolute -top-3 left-1/2 h-7 w-28 -translate-x-1/2" aria-hidden />
        </div>
      </div>
    </section>
  );
}

/** "GET TICKETS — 600 EGP" once the price is known; just the verb before. */
function ticketCta(product: Product | undefined): string {
  return product && product.active && product.price > 0
    ? `${UI.getTickets} — ${formatEGP(product.price)}`
    : UI.getTickets;
}

/**
 * Days, hours, minutes and seconds to the doors. Rendered as dashes on the
 * server and filled in after hydration, so the two never disagree; gone
 * entirely once the night has started.
 */
export function Countdown({ className }: { className?: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const target = Date.parse(EVENT.startDate);
  const left = now === null ? null : Math.max(0, target - now);
  if (left === 0) return null;

  const parts =
    left === null
      ? null
      : [
          Math.floor(left / 86_400_000),
          Math.floor(left / 3_600_000) % 24,
          Math.floor(left / 60_000) % 60,
          Math.floor(left / 1000) % 60,
        ];
  const labels = ["يوم", "ساعة", "دقيقة", "ثانية"];

  return (
    <div className={className}>
      <p className="label-sm text-background/50" dir="ltr">
        Starts in
      </p>
      {/* Days first, reading left to right, even inside the Arabic hero. */}
      <div dir="ltr" className="mt-3 flex justify-end gap-2 sm:gap-3" role="timer" aria-live="off">
        {labels.map((label, index) => (
          <div
            key={label}
            className="flex w-[4.4rem] flex-col items-center border border-background/20 bg-background/[0.04] py-3 sm:w-24"
          >
            <span
              className="font-display font-medium text-4xl lining-nums tabular-nums leading-none sm:text-5xl"
              dir="ltr"
            >
              {parts === null ? "--" : String(parts[index]).padStart(2, "0")}
            </span>
            <span className="mt-2 font-arabic text-xs text-background/60">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The red band under the hero: day, time and place at headline size, as the
 * strap of a front page. The place opens Google Maps.
 */
export function FactsBand() {
  const facts = [
    { label: "اليوم", value: EVENT.dateLine },
    { label: "الساعة", value: EVENT.timeLine },
  ];
  return (
    <section className="bg-poster text-poster-foreground">
      <dl dir="rtl" className="mx-auto grid max-w-page sm:grid-cols-3">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="border-b border-poster-foreground/25 px-5 py-6 text-right sm:border-b-0 sm:border-l sm:px-8 sm:py-8"
          >
            <dt className="font-arabic text-sm text-poster-foreground/75">{fact.label}</dt>
            <dd className="mt-1 font-headline text-3xl leading-tight sm:text-4xl">{fact.value}</dd>
          </div>
        ))}
        <div className="px-5 py-6 text-right sm:px-8 sm:py-8">
          <dt className="font-arabic text-sm text-poster-foreground/75">المكان</dt>
          <dd className="mt-1">
            <a
              href={EVENT.venueUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 font-sans text-2xl font-extrabold leading-tight underline decoration-poster-foreground/40 underline-offset-[6px] transition-colors hover:decoration-poster-foreground sm:text-3xl"
            >
              <MapPin className="h-6 w-6 shrink-0" aria-hidden />
              <span dir="ltr">{EVENT.venue}</span>
            </a>
          </dd>
        </div>
      </dl>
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

const ARABIC_DIGITS = ["١", "٢", "٣"];

/**
 * The night, in three columns like a front page: the comedy, then the
 * meet-and-greet, then the signing. The line on the tape closes it.
 */
export function NightSection({ product }: { product?: Product | undefined }) {
  // Only when every seat is paid for: seats merely held may come back on sale.
  const soldOut = Boolean(product?.active && product.available <= 0 && (product.held ?? 0) === 0);
  return (
    <section id="night" className="scroll-mt-28 px-5 py-20 sm:px-8 lg:py-28">
      <div className="relative mx-auto max-w-page">
        {soldOut && (
          <SoldOutStamp className="absolute -top-10 left-0 z-10 w-36 opacity-90 sm:-top-6 sm:w-44 lg:-top-4 lg:left-4 lg:w-60" />
        )}
        <p className="eyebrow">The night</p>

        <h2 dir="rtl" className="headline-ar mt-6 text-right text-5xl sm:text-6xl lg:text-7xl">
          حفل إطلاق رواية <span className="text-poster">الحرب العالمية الثانية</span>
        </h2>

        <ol
          dir="rtl"
          className="mt-12 grid border-y border-foreground md:grid-cols-3 md:divide-x md:divide-x-reverse md:divide-foreground/25"
        >
          {EVENT.programme.map((item, index) => (
            <li
              key={item.title}
              className="border-b border-foreground/15 px-1 py-8 text-right last:border-b-0 md:border-b-0 md:px-8 md:py-10 md:first:pr-0 md:last:pl-0"
            >
              <span className="font-headline text-6xl leading-none text-poster">
                {ARABIC_DIGITS[index]}
              </span>
              <span className="headline-ar mt-4 block text-4xl">{item.title}</span>
              <span className="mt-2 block font-arabic text-base text-muted">{item.detail}</span>
            </li>
          ))}
        </ol>

        {/* The line on the tape across Taher's mouth, as on the poster. */}
        <p className="mt-14 text-center">
          <span
            dir="rtl"
            className="tape inline-block px-8 py-4 font-headline text-4xl text-foreground sm:text-5xl"
          >
            {EVENT.tape}
          </span>
        </p>
      </div>
    </section>
  );
}

/**
 * Who Taher is, in one screen, for anyone who came for Alaa Yassin. Facts
 * only, all from the About page; the link goes there for the rest.
 */
export function AuthorTeaser() {
  const photo = ABOUT_IMAGES.books;
  return (
    <section className="bg-foreground text-background">
      <div className="mx-auto grid max-w-page items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:py-28">
        <div className="relative mx-auto w-full max-w-md">
          <picture>
            <source
              type="image/webp"
              srcSet={`${photo.base}-640.webp 640w, ${photo.base}-1200.webp 1200w`}
              sizes="(min-width: 1024px) 448px, 90vw"
            />
            <img
              src={`${photo.base}.jpg`}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading="lazy"
              decoding="async"
              className="h-auto w-full -rotate-[1.5deg] bg-background p-2"
            />
          </picture>
          <span className="tape absolute -top-3 right-8 h-7 w-24" aria-hidden />
        </div>

        <div dir="rtl" className="text-right">
          <p className="label-sm text-background/50" dir="ltr">
            The author
          </p>
          <h2 className="headline-ar mt-4 text-5xl sm:text-6xl">{BRAND.nameAr}</h2>
          <p className="mt-5 max-w-xl font-arabic text-lg leading-9 text-background/80">
            كاتب ٣٠ حلقة من «الدحيح»، منها أكثر حلقة اتشافت في تاريخ البرنامج، ومؤلف سبعة كتب منها
            «القيصر» و«الأميرة ديانا» و«أينشتاين».
          </p>

          <dl className="mt-10 grid max-w-xl grid-cols-3 border-y border-background/20">
            {[
              { value: "30", label: "حلقة من الدحيح" },
              { value: "7", label: "كتب" },
              { value: "1B+", label: "مشاهدة للدحيح" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="border-l border-background/20 py-5 pl-3 last:border-l-0"
              >
                <dd
                  className="font-display font-medium text-4xl leading-none sm:text-5xl"
                  dir="ltr"
                >
                  {stat.value}
                </dd>
                <dt className="mt-2 font-arabic text-sm text-background/60">{stat.label}</dt>
              </div>
            ))}
          </dl>

          <div dir="ltr" className="mt-10 flex justify-end">
            <Link
              to="/about"
              className="cta inline-flex h-12 items-center gap-2 bg-background px-6 text-foreground transition-colors hover:bg-poster hover:text-poster-foreground"
            >
              MEET THE AUTHOR
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * On a phone, a ticket bar pinned to the bottom once the hero has scrolled
 * away, and out of the way again over the ticket itself and the footer.
 */
export function StickyTicketBar({ product }: { product: Product | undefined }) {
  const [pastHero, setPastHero] = useState(false);
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const targets = ["tickets", "site-footer"]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setCovered(visible.size > 0);
    });
    targets.forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  const shown = pastHero && !covered;

  return (
    <div
      aria-hidden={!shown}
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t-2 border-foreground bg-background px-4 py-3 transition-transform duration-300 md:hidden",
        shown ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div dir="rtl" className="text-right leading-tight">
          <p className="font-headline text-lg leading-none">{EVENT.title}</p>
          <p className="mt-1 font-arabic text-xs text-muted">
            {EVENT.dateLine} · {EVENT.timeLine}
          </p>
        </div>
        <Link
          to="/checkout"
          tabIndex={shown ? 0 : -1}
          className="cta flex h-11 shrink-0 items-center gap-2 rounded-sm bg-poster px-4 text-poster-foreground"
        >
          <Ticket className="h-4 w-4" aria-hidden />
          {ticketCta(product)}
        </Link>
      </div>
    </div>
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
        <div className="mt-8">
          <p dir="rtl" className="font-headline text-2xl text-poster">
            {(product.held ?? 0) > 0 ? heldTitle(product.held ?? 0) : SOLD_OUT.title}
          </p>
          <p dir="rtl" className="mt-2 font-arabic text-base text-foreground">
            {(product.held ?? 0) > 0 ? HELD_LINE : SOLD_OUT.line}
          </p>
          <p className="control mt-3 text-poster">{UI.soldOut}</p>
        </div>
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
            Pay by InstaPay. Your QR ticket appears as soon as payment is confirmed.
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
    <footer
      id="site-footer"
      className="border-t border-white/15 bg-foreground px-5 py-14 text-background sm:px-8"
    >
      <div className="mx-auto grid max-w-page gap-12 md:grid-cols-[1.2fr_1fr_1fr]">
        <div className="flex flex-col items-start gap-5">
          <Link to="/about">
            <Wordmark tone="paper" />
          </Link>
          <p dir="rtl" className="font-headline text-xl text-red-lit">
            {EVENT.title} · {EVENT.dateLine}
          </p>
        </div>

        <div>
          <p className="label text-background">Follow</p>
          <ul className="mt-3 flex flex-col font-mono text-xs text-background/70">
            {SOCIALS.map((social) => (
              <li key={social.href}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block py-1.5 transition-colors hover:text-background"
                >
                  {social.label} — {social.handle}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-4 md:items-end">
          <nav aria-label="Footer">
            <ul className="flex flex-col gap-3 md:items-end">
              {[
                { label: "THE NIGHT", to: "/" as const, hash: "night" },
                { label: UI.getTickets, to: "/checkout" as const },
                { label: "FAQ", to: "/" as const, hash: "faq" },
                { label: UI.trackOrder, to: "/track" as const },
                { label: "ABOUT TAHER", to: "/about" as const },
                { label: "TERMS & PRIVACY", to: "/privacy" as const },
              ].map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    {...(item.hash ? { hash: item.hash } : {})}
                    className="label inline-block py-1.5 text-background/70 transition-colors hover:text-background"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="label-sm mt-4 text-background/65 md:text-end">
            © {new Date().getFullYear()} {BRAND.name}
          </p>
        </div>
      </div>
    </footer>
  );
}
