/**
 * About Taher: his personal site, inside the event site.
 *
 * The facts are carried over from taherelmoatazbellah.vercel.app and live in
 * src/lib/catalog/about.ts. The look is the event's: newspaper ink on warm
 * paper, the poster's red, Lalezar for Arabic and heavy Manrope for English,
 * so moving between the night and the man feels like one publication.
 *
 * English, as the personal site is. Arabic appears where it is his own:
 * his name and his book titles.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Mail, Ticket } from "lucide-react";

import { SiteFooter } from "@/components/home-sections";
import { Wordmark } from "@/components/wordmark";
import { BRAND, EVENT, UI, pageTitle } from "@/lib/catalog/copy";
import {
  ABOUT_IMAGES,
  AT_A_GLANCE,
  BIO,
  BOOKS,
  CONTACT_EMAIL,
  NOW,
  ROLES,
  SCREEN,
  SOCIALS,
  STANDFIRST,
  STATS,
  TIMELINE,
  WORKSHOP_CLIENTS,
} from "@/lib/catalog/about";
import { SITE_ORIGIN } from "@/lib/seo/structured-data";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: pageTitle("About") },
      {
        name: "description",
        content:
          "Taher El Moataz Bellah: screenwriter of 30 El Da7ee7 episodes, author of seven books, and founder of Heartbeat Productions.",
      },
      { property: "og:title", content: pageTitle("About") },
      { property: "og:image", content: `${SITE_ORIGIN}/images/about/taher-portrait.jpg` },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/about` }],
  }),
  component: AboutPage,
});

function Photo({
  image,
  sizes,
  eager,
  className,
}: {
  image: (typeof ABOUT_IMAGES)[keyof typeof ABOUT_IMAGES];
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <picture>
      <source
        type="image/webp"
        srcSet={`${image.base}-640.webp 640w, ${image.base}-1200.webp 1200w`}
        sizes={sizes}
      />
      <img
        src={`${image.base}.jpg`}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        className={className}
      />
    </picture>
  );
}

/** A section's masthead strip: the printed double rule, a label, a number. */
function Masthead({
  label,
  index,
  tone = "ink",
}: {
  label: string;
  index: string;
  tone?: "ink" | "paper";
}) {
  return (
    <div
      className={
        tone === "paper"
          ? "flex items-center justify-between gap-4 border-t-4 border-background pb-2 pt-3 shadow-[0_5px_0_-4px_var(--color-background)]"
          : "rule-double flex items-center justify-between gap-4 pb-2 pt-3"
      }
    >
      <span className="label-sm">{label}</span>
      <span className="label-sm opacity-60">{index}</span>
    </div>
  );
}

function External({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={
        className ??
        "label inline-flex items-center gap-1.5 text-poster underline decoration-poster/30 underline-offset-4 transition-colors hover:decoration-poster"
      }
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}

function AboutPage() {
  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden bg-foreground text-background">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_30%,oklch(0.5_0.17_28/0.3),transparent_55%)]"
        />
        <div className="relative mx-auto grid max-w-page items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-20">
          <div>
            <ul className="flex flex-wrap gap-2">
              {ROLES.map((role) => (
                <li
                  key={role}
                  className="label-sm border border-background/30 px-2.5 py-1.5 text-background/80"
                >
                  {role}
                </li>
              ))}
            </ul>

            <h1 className="mt-8">
              <span
                lang="ar"
                dir="rtl"
                className="headline-ar block text-left text-[3.4rem] leading-[1.05] sm:text-[5rem] lg:text-[6.2rem]"
              >
                {BRAND.nameAr}
              </span>
              <span className="font-display mt-3 block text-2xl text-background/85 sm:text-3xl">
                {BRAND.name}
              </span>
            </h1>

            <p className="mt-6 max-w-xl font-sans text-lg leading-8 text-background/75">
              {STANDFIRST}
            </p>

            <dl className="mt-10 grid max-w-2xl grid-cols-2 border-t border-background/20 sm:grid-cols-4">
              {STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="border-b border-background/20 py-5 pr-4 sm:border-b-0"
                >
                  <dd className="font-mono text-4xl font-bold leading-none text-background">
                    {stat.value}
                  </dd>
                  <dt className="mt-2 font-sans text-xs leading-snug text-background/60">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-[520px]">
            <div className="rotate-[1.5deg] bg-background p-2 shadow-[0_40px_80px_-20px_oklch(0_0_0/0.7)]">
              <Photo
                image={ABOUT_IMAGES.portrait}
                sizes="(min-width: 1024px) 520px, 92vw"
                eager
                className="aspect-square h-auto w-full object-cover"
              />
            </div>
            <span className="tape absolute -top-3 left-1/2 h-7 w-28 -translate-x-1/2" aria-hidden />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- Event strap */}
      <section className="border-y-4 border-foreground bg-poster text-poster-foreground">
        <div className="mx-auto flex max-w-page flex-col items-start justify-between gap-5 px-5 py-6 sm:flex-row sm:items-center sm:px-8">
          <p dir="rtl" className="font-headline text-2xl leading-snug sm:text-3xl">
            {EVENT.occasion} · {EVENT.dateLine}
          </p>
          <Link
            to="/"
            hash="tickets"
            className="cta inline-flex h-12 shrink-0 items-center gap-2 bg-foreground px-5 text-background transition-colors hover:bg-background hover:text-foreground"
          >
            <Ticket className="h-4 w-4" aria-hidden />
            {UI.getTickets}
          </Link>
        </div>
      </section>

      {/* ------------------------------------------------------------ Profile */}
      <section id="profile" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-page">
          <Masthead label="Profile" index="01" />
          <div className="mt-12 grid gap-14 lg:grid-cols-[1.2fr_0.8fr] lg:gap-20">
            <div>
              <h2 className="font-display text-headline leading-tight">
                An engineer by training, a political scientist by instinct, and a storyteller by
                trade.
              </h2>
              <div className="mt-8 flex flex-col gap-5 font-sans text-lg leading-8 text-foreground/80">
                {BIO.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>
            </div>

            <aside className="border border-foreground bg-card p-7 sm:p-8">
              <p className="label">At a glance</p>
              <dl className="mt-5 divide-y divide-border">
                <div className="py-4">
                  <dt className="label-sm text-muted">Name</dt>
                  <dd className="mt-1 font-sans text-base font-bold">
                    {BRAND.name} ·{" "}
                    <span lang="ar" dir="rtl" className="font-arabic">
                      {BRAND.nameAr}
                    </span>
                  </dd>
                </div>
                {AT_A_GLANCE.map((row) => (
                  <div key={row.value} className="py-4">
                    {row.label && <dt className="label-sm text-muted">{row.label}</dt>}
                    <dd className="mt-1 font-sans text-base font-bold">{row.value}</dd>
                    {"note" in row && row.note && (
                      <dd className="mt-1 font-sans text-sm leading-relaxed text-muted">
                        {row.note}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </aside>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- Screen */}
      <section id="daheeh" className="bg-foreground px-5 py-20 text-background sm:px-8 lg:py-28">
        <div className="mx-auto max-w-page">
          <Masthead label="Screen & audio" index="02" tone="paper" />
          <div className="mt-12 flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-display text-headline leading-tight">
              Thirty episodes of the biggest show in the Arab world.
            </h2>
            <p lang="ar" dir="rtl" className="headline-ar text-6xl text-poster sm:text-7xl">
              الدحيح
            </p>
          </div>

          <div className="mt-12 grid gap-px bg-background/15 md:grid-cols-3">
            {SCREEN.map((item) => (
              <article key={item.title} className="flex flex-col bg-foreground p-7 sm:p-8">
                <p className="label-sm text-background/50">{item.where}</p>
                <h3 className="mt-4 flex items-baseline justify-between gap-3">
                  <span className="font-display text-2xl">{item.title}</span>
                  <span lang="ar" dir="rtl" className="font-headline text-2xl text-background/70">
                    {item.titleAr}
                  </span>
                </h3>
                <p className="mt-4 flex-1 font-sans text-base leading-7 text-background/70">
                  {item.body}
                </p>
                <p className="mt-8 border-t border-background/15 pt-5">
                  <span className="font-mono text-4xl font-bold text-poster">{item.figure}</span>
                  <span className="label-sm mt-2 block text-background/50">{item.figureLabel}</span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- Books */}
      <section id="books" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-page">
          <Masthead label="Books" index="03" />
          <div className="mt-12 max-w-3xl">
            <h2 className="font-display text-headline leading-tight">
              Seven books on <span className="text-poster">power</span>, genius and the stories
              history left out.
            </h2>
            <p className="mt-4 font-sans text-base leading-7 text-muted">
              Published with Kayan and Dar El Shorouk. Biography written with the pace of a thriller
              and the rigour of an analyst.
            </p>
          </div>

          <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4">
            {BOOKS.map((book) => (
              <li key={book.cover} className="flex flex-col">
                <div className="flex aspect-[2/3] items-end justify-center bg-surface p-4 sm:p-6">
                  <picture>
                    <source
                      type="image/webp"
                      srcSet={`/images/about/cover-${book.cover}-360.webp`}
                    />
                    <img
                      src={`/images/about/cover-${book.cover}.jpg`}
                      alt={`Cover of ${book.title} (${book.titleAr})`}
                      loading="lazy"
                      decoding="async"
                      className="max-h-full w-auto shadow-[0_18px_30px_-12px_oklch(0.18_0.01_65/0.55)] transition-transform duration-300 hover:-translate-y-1"
                    />
                  </picture>
                </div>
                <p className="label-sm mt-4 text-muted">{book.subject}</p>
                <p
                  lang="ar"
                  dir="rtl"
                  className="mt-2 text-right font-headline text-2xl leading-snug"
                >
                  {book.titleAr}
                </p>
                <p className="mt-1 font-sans text-sm font-bold leading-snug">{book.title}</p>
                <p className="mt-2 font-sans text-sm leading-6 text-muted">{book.blurb}</p>
                <p className="label-sm mt-3 text-poster">{book.note}</p>
                {book.link && (
                  <span className="mt-3">
                    <External href={book.link.href}>{book.link.label}</External>
                  </span>
                )}
              </li>
            ))}

            {/* The new one, launched on the night. */}
            <li className="flex flex-col">
              <Link
                to="/"
                className="group flex aspect-[2/3] flex-col items-center justify-center gap-4 border-2 border-dashed border-poster bg-poster/5 p-5 text-center transition-colors hover:bg-poster hover:text-poster-foreground"
              >
                <span className="label-sm text-poster group-hover:text-poster-foreground">
                  New · Novel
                </span>
                <span lang="ar" dir="rtl" className="font-headline text-3xl leading-tight">
                  الحرب العالمية الثانية
                </span>
                <span lang="ar" dir="rtl" className="font-arabic text-sm">
                  الإطلاق {EVENT.dateLine}
                </span>
              </Link>
              <p className="label-sm mt-4 text-muted">Launch night</p>
              <p className="mt-2 font-sans text-sm font-bold leading-snug">
                Comedy night, meet &amp; greet and signing
              </p>
              <span className="mt-3">
                <Link
                  to="/"
                  hash="tickets"
                  className="label inline-flex items-center gap-1.5 text-poster underline decoration-poster/30 underline-offset-4 hover:decoration-poster"
                >
                  {UI.getTickets}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* ----------------------------------------------------------- Timeline */}
      <section
        id="timeline"
        className="border-t border-border bg-surface px-5 py-20 sm:px-8 lg:py-28"
      >
        <div className="mx-auto max-w-page">
          <Masthead label="Timeline" index="04" />
          <h2 className="font-display mt-12 text-headline leading-tight">
            From engineering to the screen.
          </h2>

          <ol className="mt-12 border-t border-foreground">
            {TIMELINE.map((entry) => (
              <li
                key={entry.year + entry.title}
                className="grid gap-2 border-b border-foreground/15 py-7 md:grid-cols-[8rem_16rem_1fr] md:gap-8"
              >
                <span className="font-mono text-3xl font-bold leading-none text-poster">
                  {entry.year}
                </span>
                <span>
                  <span className="label-sm block text-muted">{entry.where}</span>
                  <span className="mt-1 block font-sans text-lg font-extrabold leading-snug">
                    {entry.title}
                  </span>
                </span>
                <p className="font-sans text-base leading-7 text-foreground/75">{entry.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Now */}
      <section id="now" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-page">
          <Masthead label="Now" index="05" />
          <h2 className="font-display mt-12 text-headline leading-tight">
            Film, geopolitics, and a Harvard case.
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {NOW.map((item) => (
              <article
                key={item.title}
                className="flex flex-col border border-foreground bg-card p-7"
              >
                <p className="label-sm text-muted">{item.kicker}</p>
                <h3 className="mt-4 flex items-baseline justify-between gap-3">
                  <span className="font-display text-2xl">{item.title}</span>
                  <span className="font-mono text-sm text-muted">{item.years}</span>
                </h3>
                <p className="mt-4 flex-1 font-sans text-base leading-7 text-foreground/75">
                  {item.body}
                </p>
                <span className="mt-6">
                  <External href={item.link.href}>{item.link.label}</External>
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- Workshops */}
      <section className="bg-foreground text-background">
        <div className="mx-auto grid max-w-page items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:py-28">
          <div className="relative mx-auto w-full max-w-md">
            <Photo
              image={ABOUT_IMAGES.books}
              sizes="(min-width: 1024px) 448px, 90vw"
              className="h-auto w-full -rotate-[1.5deg] bg-background p-2"
            />
            <span className="tape absolute -top-3 right-8 h-7 w-24" aria-hidden />
          </div>
          <div>
            <p className="label-sm text-background/50">Talks, signings &amp; workshops</p>
            <h2 className="font-display mt-4 text-headline leading-tight">
              On stage, at the book fair, and in the room.
            </h2>
            <p className="mt-5 max-w-xl font-sans text-lg leading-8 text-background/75">
              Since 2020 Taher has run storytelling workshops at Sync School for Creative Learning,
              for new writers and for corporate teams who need their ideas to land.
            </p>
            <ul className="mt-8 flex flex-wrap gap-2">
              {WORKSHOP_CLIENTS.map((client) => (
                <li key={client} className="label border border-background/30 px-3 py-2">
                  {client}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Contact */}
      <section id="contact" className="px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-page">
          <Masthead label="Get in touch" index="06" />
          <div className="mt-12 grid gap-12 lg:grid-cols-2">
            <div>
              <h2 className="font-display text-headline leading-tight">
                Bookings, rights &amp; collaborations.
              </h2>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-8 inline-flex items-center gap-3 break-all font-sans text-xl font-extrabold text-poster underline decoration-poster/30 underline-offset-[6px] transition-colors hover:decoration-poster sm:text-2xl"
              >
                <Mail className="h-6 w-6 shrink-0" aria-hidden />
                {CONTACT_EMAIL}
              </a>
              <div className="mt-10">
                <Wordmark size="lg" />
              </div>
            </div>
            <ul className="border-t border-foreground">
              {SOCIALS.map((social) => (
                <li key={social.href} className="border-b border-foreground/15">
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-4 py-5 transition-colors hover:text-poster"
                  >
                    <span className="label">{social.label}</span>
                    <span className="inline-flex items-center gap-2 font-sans text-sm font-bold">
                      {social.handle}
                      <ArrowUpRight
                        className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
