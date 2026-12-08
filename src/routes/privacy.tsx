/**
 * Privacy and terms.
 *
 * Written from what the code actually does, not from a template: the data
 * listed here is exactly the columns on tc_orders, and the companies listed
 * are exactly the four the site talks to. There is no analytics, no pixel and
 * no advertising tag anywhere in this project, so the page says so plainly --
 * that is a genuine thing to be able to claim, and it stays true only as long
 * as nobody adds one.
 *
 * If a field is ever added to checkout, or a service added to the stack, it
 * belongs here in the same commit. A privacy page that has drifted from the
 * code is worse than none, because it is a written claim that is false.
 *
 * English, matching the FAQ. The customers read Arabic and a translation
 * would serve them better -- noted in docs/MISSING-INFORMATION.md.
 */
import { SITE_ORIGIN } from "@/lib/seo/structured-data";
import { createFileRoute } from "@tanstack/react-router";

import { pageTitle } from "@/lib/catalog/copy";
import { SiteFooter } from "@/components/home-sections";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/privacy` }],
    meta: [
      { title: pageTitle("Privacy and terms") },
      {
        name: "description",
        content: "What we collect, why, who can see it, and the terms of sale.",
      },
    ],
  }),
  component: PrivacyPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="label text-foreground">{title}</h2>
      <div className="mt-4 flex flex-col gap-4 font-sans text-sm leading-relaxed text-muted">
        {children}
      </div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <>
      <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8 lg:py-24">
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">Privacy and terms</h1>
        <p className="mt-4 font-sans text-sm text-muted">
          Plain language, and accurate to how the shop actually works.
        </p>

        <Section title="WHAT WE COLLECT">
          <p>
            When you book tickets we ask for the name the booking is under and your mobile number.
            You can give an email address if you want one; it is optional and the booking works
            without it.
          </p>
          <p>
            That is everything. We do not ask for your address, date of birth, national ID or
            gender, because none of it is needed to let you in.
          </p>
        </Section>

        <Section title="WHAT WE DO NOT DO">
          <p>
            There is no analytics on this site. No advertising pixel, no tracker, no third-party
            script watching what you look at. Nobody is building a profile of you here.
          </p>
          <p>
            We do not sell, rent or share your details with anyone for marketing, and we do not send
            marketing messages. If we contact you it is about a booking you made.
          </p>
          <p>
            We never see or store your card details. If you pay online, your card is entered on the
            payment provider&rsquo;s own page and it never passes through this site.
          </p>
        </Section>

        <Section title="WHY WE NEED IT">
          <p>
            Your name and mobile number are checked at the door against your booking code. Your
            mobile number is also how &ldquo;find my booking&rdquo; works: it asks for the booking
            code and the mobile number you booked with, and both must match before it shows
            anything.
          </p>
          <p>
            We keep a record of bookings because we have to be able to answer questions about them
            later.
          </p>
        </Section>

        <Section title="WHO ELSE IS INVOLVED">
          <p>
            Four companies are part of running this site, and each one only touches what it needs:
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>
              <strong className="text-foreground">Supabase</strong> stores the bookings.
            </li>
            <li>
              <strong className="text-foreground">Vercel</strong> hosts the website.
            </li>
            <li>
              <strong className="text-foreground">Our card payment provider</strong> handles
              payments. Your card details go to them, not to us.
            </li>
            <li>
              <strong className="text-foreground">Resend</strong> sends the email that tells us a
              new booking has arrived.
            </li>
          </ul>
          <p>
            The site also loads its typefaces from Google Fonts, which means Google sees that a
            browser requested a font.
          </p>
        </Section>

        <Section title="HOW LONG WE KEEP IT">
          <p>
            Booking records are kept after the event, because a booking you made is something you
            may ask us about. If you want your details removed, ask and we will remove them once the
            event has passed and there is nothing outstanding on the booking.
          </p>
        </Section>

        <Section title="YOUR RIGHTS">
          <p>
            You can ask what we hold about you, ask us to correct it, or ask us to delete it. Ask
            through the contact on this page and we will answer.
          </p>
        </Section>

        <Section title="TERMS OF SALE">
          <p>
            <strong className="text-foreground">Tickets.</strong> Each ticket admits one person to
            the launch night on 26 December. One booking can hold up to six tickets, all under one
            name. Your booking code and the mobile number you booked with are your ticket.
          </p>
          <p>
            <strong className="text-foreground">Payment.</strong> By card, on our payment
            provider&rsquo;s secure page. Your booking is confirmed when the payment goes through.
            The price shown at checkout is the price you pay — the total is calculated by us, not by
            your browser.
          </p>
          <p>
            <strong className="text-foreground">Refunds.</strong> Tickets are non-refundable.
          </p>
          <p>
            <strong className="text-foreground">Seats.</strong> Seats are limited. If the last ones
            go while you are checking out, we will tell you rather than take your money.
          </p>
          <p>
            <strong className="text-foreground">Cancellation by us.</strong> If we cancel a booking,
            we will say so and refund what you paid.
          </p>
        </Section>

        <Section title="CONTACT">
          {/*
            The one thing on this page that is not yet true. It must be filled in
            before the shop is promoted -- a privacy page that tells somebody to
            get in touch and then gives them no way to is worse than silence.
            See docs/MISSING-INFORMATION.md.
          */}
          <p>
            Questions about a booking: message{" "}
            <a
              href="https://instagram.com/taherelmoataz"
              className="text-foreground underline underline-offset-4"
              target="_blank"
              rel="noreferrer"
            >
              @taherelmoataz
            </a>{" "}
            on Instagram with your booking code.
          </p>
        </Section>

        <p className="mt-16 font-mono text-xs text-muted">
          This page describes how the site works today. If that changes, this page changes with it.
        </p>
      </div>

      <SiteFooter />
    </>
  );
}
