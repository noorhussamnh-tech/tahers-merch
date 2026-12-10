/**
 * Booking confirmation -- and the ticket itself.
 *
 * The booking code on this page is what gets somebody through the door, so it
 * is drawn as a ticket: the event, the name, the seat count, the code large.
 *
 * Reached twice: straight from checkout, and again when Paymob sends the
 * browser back. The second time is why nothing on this page may be taken as
 * proof of payment -- a customer can navigate here themselves, and so can
 * anyone else. The payment status shown is read from the database, where only
 * a verified webhook can have written "paid".
 *
 * The name comes from the browser's own record of the checkout it
 * just completed. When that is gone, the page shows the payment state and
 * sends the customer to tracking, which asks for their mobile number.
 */
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatEGP } from "@/lib/domain/money";
import { getOrderStatus, type OrderStatus } from "@/lib/api/order";
import { loadInstapayAccount, type InstapayAccount } from "@/lib/api/catalog";
import { recallOrder } from "@/lib/cart/confirmation";
import { EventFacts, SiteFooter } from "@/components/home-sections";
import { TicketQr } from "@/components/ticket-qr";
import { EVENT, UI, pageTitle } from "@/lib/catalog/copy";
import { cn } from "@/lib/utils";
import type { PaymentStatus, PlacedOrder } from "@/lib/domain/types";

export const Route = createFileRoute("/order/$orderNumber")({
  head: () => ({
    meta: [
      { title: pageTitle("Your ticket") },
      // Never indexed: the URL contains an order number.
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: async ({ params }) => ({
    status: await getOrderStatus({ data: { orderNumber: params.orderNumber } }),
    // Needed only for a transfer order, but fetched here so the account
    // details are on screen the instant the page is, not a render later.
    instapay: await loadInstapayAccount(),
  }),
  component: OrderPage,
});

function OrderPage() {
  const { status, instapay } = Route.useLoaderData();
  const { orderNumber } = Route.useParams();

  // Read after mount: sessionStorage does not exist during server rendering.
  const [remembered, setRemembered] = useState<PlacedOrder | null>(null);
  useEffect(() => setRemembered(recallOrder(orderNumber)), [orderNumber]);

  if (!status) return <UnknownOrder />;

  return (
    <>
      <div className="mx-auto max-w-3xl px-5 py-16 md:px-10 md:py-24">
        <p className="label-sm text-poster">
          {status.fulfilmentStatus === "cancelled"
            ? "Booking cancelled"
            : status.paymentStatus === "paid"
              ? "Booking confirmed"
              : "Booking received"}
        </p>

        <h1 className="mt-4 font-display text-headline text-foreground">
          {status.fulfilmentStatus === "cancelled"
            ? "This booking was cancelled."
            : status.paymentStatus === "paid"
              ? "You're in."
              : "Your seats are held."}
        </h1>

        {/* The ticket. */}
        <div className="ticket-edge mt-10 grid border border-foreground bg-card sm:grid-cols-[1fr_auto_13rem]">
          <div dir="rtl" className="p-6 text-right sm:p-8">
            <p className="font-headline text-lg text-poster">{EVENT.kicker}</p>
            <p className="headline-ar mt-1 text-4xl">{EVENT.title}</p>
            <p className="mt-2 font-arabic text-sm text-muted">{EVENT.occasion}</p>

            <EventFacts className="mt-6 border-t border-border pt-1" />

            {remembered && (
              <p className="mt-5 font-arabic text-base">
                <span className="text-muted">باسم: </span>
                <span className="font-semibold">{remembered.customerName}</span>
              </p>
            )}
          </div>

          <div className="perforation hidden sm:block" aria-hidden />
          <div className="mx-6 border-t border-dashed border-border sm:hidden" aria-hidden />

          <div className="flex flex-col justify-center gap-4 p-6 sm:p-8">
            {status.ticketQr ? (
              <TicketQr
                svg={status.ticketQr}
                orderNumber={status.orderNumber}
                admits={status.lines.reduce((total, line) => total + line.quantity, 0)}
              />
            ) : (
              status.paymentStatus !== "paid" && (
                <p className="border border-dashed border-border p-3 font-sans text-[11px] leading-relaxed text-muted">
                  Your entry QR appears here once the payment is confirmed.
                </p>
              )
            )}
            <div>
              <p className="label-sm text-muted">Booking code</p>
              <p className="mt-1 select-all font-mono text-xl tracking-wide text-foreground">
                {status.orderNumber}
              </p>
            </div>
            <div>
              <p className="label-sm text-muted">Admits</p>
              <p className="mt-1 font-mono text-xl">{seats(status.lines)}</p>
            </div>
            <PaymentBadge method={status.paymentMethod} status={status.paymentStatus} />
          </div>
        </div>

        <dl className="mt-6 flex flex-col gap-3 border-b border-border pb-5 font-sans text-sm">
          <SummaryRow label="Tickets" value={formatEGP(status.subtotal)} />
          {status.discount > 0 && (
            <SummaryRow label="Discount" value={`− ${formatEGP(status.discount)}`} />
          )}
          <SummaryRow label="Total" value={formatEGP(status.total)} />
        </dl>

        <PaymentGuidance
          method={status.paymentMethod}
          status={status.paymentStatus}
          instapay={instapay}
          total={status.total}
          orderNumber={status.orderNumber}
        />

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Button asChild size="lg">
            <Link to="/track">{UI.trackOrder}</Link>
          </Button>
          <Link
            to="/"
            className="control text-muted underline underline-offset-4 transition-colors hover:text-signal"
          >
            {UI.continueShopping}
          </Link>
        </div>

        <p className="mt-8 font-sans text-xs leading-relaxed text-muted">
          Save the ticket or screenshot it, and you can find it again any time with{" "}
          {UI.trackOrder.toLowerCase()}. At the door we scan the QR; if your phone is dead, your
          mobile number works too.
        </p>
      </div>

      <SiteFooter />
    </>
  );
}

/** "2 people", from the booking's lines. */
function seats(lines: readonly { quantity: number }[]): string {
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  return count === 1 ? "1 person" : `${count} people`;
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}

/**
 * The payment state, said plainly.
 *
 * An online order distinguishes confirmed, pending and failed, because those
 * mean three very different things to somebody who has just typed their card
 * number in. A cash order is always pending until the courier collects, and
 * saying "pending" without explaining it would read as a problem.
 */
function PaymentBadge({
  method,
  status,
}: {
  method: OrderStatus["paymentMethod"];
  status: PaymentStatus;
}) {
  const label = paymentLabel(method, status);
  return (
    <span
      className={cn(
        "self-start border px-3 py-1.5 font-sans text-[11px] uppercase tracking-[0.14em]",
        status === "paid" && "border-success text-success",
        status === "pending" && "border-border text-muted",
        (status === "failed" || status === "cancelled") && "border-error text-error",
        status === "refunded" && "border-border text-muted",
      )}
    >
      {label}
    </span>
  );
}

function paymentLabel(method: OrderStatus["paymentMethod"], status: PaymentStatus): string {
  if (method === "cod") {
    return status === "pending" ? "Cash on delivery" : `Payment ${status}`;
  }
  if (method === "instapay") {
    return status === "paid" ? "Transfer confirmed" : "Awaiting your transfer";
  }
  switch (status) {
    case "paid":
      return "Payment confirmed";
    case "pending":
      return "Payment pending";
    case "failed":
      return "Payment failed";
    case "cancelled":
      return "Payment cancelled";
    case "refunded":
      return "Refunded";
  }
}

function PaymentGuidance({
  method,
  status,
  instapay,
  total,
  orderNumber,
}: {
  method: OrderStatus["paymentMethod"];
  status: PaymentStatus;
  instapay: InstapayAccount | null;
  total: number;
  orderNumber: string;
}) {
  if (method === "instapay") {
    return (
      <InstapayInstructions
        account={instapay}
        status={status}
        total={total}
        orderNumber={orderNumber}
      />
    );
  }

  if (method === "cod") {
    return (
      <p dir="rtl" className="mt-8 font-arabic text-base leading-loose text-muted">
        سيتم تحصيل المبلغ عند الاستلام.
      </p>
    );
  }

  if (status === "paid") {
    return (
      <p dir="rtl" className="mt-8 font-arabic text-base leading-loose text-success">
        تم تأكيد الدفع.
      </p>
    );
  }

  if (status === "pending") {
    return (
      <div className="mt-8 border border-border bg-card p-5">
        <p dir="rtl" className="font-arabic text-base leading-loose text-foreground">
          لم يصلنا تأكيد الدفع بعد.
        </p>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted">
          Your seats are held for 15 minutes while you pay. A card payment confirms within a minute;
          refresh this page shortly. If you paid by InstaPay, confirmation can take longer while the
          transfer is matched. Please do not pay again: your QR appears here, and under Find my
          booking, once it is confirmed.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 border border-error/40 bg-card p-5">
      <p dir="rtl" className="font-arabic text-base leading-loose text-error">
        لم يتم الدفع.
      </p>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted">
        We did not receive a payment within 15 minutes, so the seats were released. If you already
        paid, please do not pay again: refresh this page in a few minutes and your ticket will
        appear. If you did not pay, you can book again.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-4">
        <Link to="/checkout">{UI.tryAgain}</Link>
      </Button>
    </div>
  );
}

function UnknownOrder() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-page flex-col items-center justify-center gap-8 px-5 text-center">
      <h1 className="font-display text-headline text-foreground">
        We could not find that booking.
      </h1>
      <p className="font-sans text-sm text-muted">
        Check the booking code, or look it up with your mobile number.
      </p>
      <Button asChild>
        <Link to="/track">{UI.trackOrder}</Link>
      </Button>
    </div>
  );
}

/**
 * What an Instapay customer has to do next.
 *
 * This is the only screen that tells them where to send the money, so it is
 * written to survive being read once, on a phone, in a hurry:
 *
 *   · The account and the exact amount are the two things that must be
 *     copyable and unmistakable, so they are large, monospaced and on their
 *     own lines rather than buried in a sentence.
 *   · The order number goes in the transfer note. It is what lets whoever
 *     checks the bank app match a transfer to an order without guessing from
 *     the amount -- and with a single price, the amount identifies nobody.
 *   · It says plainly that the cap is not shipped until the transfer is
 *     confirmed, because the alternative is a customer who believes ordering
 *     was enough and is angry three days later.
 *
 * If the account is somehow missing, it says so and points at support rather
 * than rendering an empty box that looks like a loading state.
 */
function InstapayInstructions({
  account,
  status,
  total,
  orderNumber,
}: {
  account: InstapayAccount | null;
  status: PaymentStatus;
  total: number;
  orderNumber: string;
}) {
  if (status === "paid") {
    return (
      <div className="mt-8 border border-success/40 bg-card p-5">
        <p dir="rtl" className="font-arabic text-base leading-loose text-success">
          تم تأكيد التحويل. نشوفك يوم ٢٦ ديسمبر.
        </p>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted">
          We have received your transfer. Your booking is confirmed.
        </p>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="mt-8 border border-error/40 bg-card p-5">
        <p className="font-sans text-sm leading-relaxed text-foreground">
          Your booking is saved, but the transfer details are not available on this page right now.
          Please get in touch with your booking code, {orderNumber}, and we will send them to you.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 border border-signal/40 bg-card p-6">
      <p className="control text-signal">Send the transfer to confirm your booking</p>

      <dl className="mt-5 flex flex-col gap-4">
        <div>
          <dt className="eyebrow">Instapay account</dt>
          <dd dir="ltr" className="mt-1 select-all font-mono text-lg leading-snug text-foreground">
            {account.handle}
          </dd>
          {account.name && (
            <dd className="mt-1 font-sans text-xs text-muted">Account name: {account.name}</dd>
          )}
        </div>

        <div>
          <dt className="eyebrow">Amount</dt>
          <dd dir="ltr" className="mt-1 select-all font-mono text-lg text-foreground">
            {formatEGP(total)}
          </dd>
        </div>

        <div>
          <dt className="eyebrow">Put this in the transfer note</dt>
          <dd dir="ltr" className="mt-1 select-all font-mono text-lg text-foreground">
            {orderNumber}
          </dd>
          <dd className="mt-1 font-sans text-xs text-muted">
            It is how we match your transfer to your booking.
          </dd>
        </div>
      </dl>

      <p className="mt-5 border-t border-border pt-4 font-sans text-xs leading-relaxed text-muted">
        Your seats are held. The booking is confirmed once we have checked the transfer — usually
        the same day. You can check its status any time with {UI.trackOrder.toLowerCase()}.
      </p>

      <p dir="rtl" className="mt-3 font-arabic text-sm leading-loose text-muted">
        مقاعدك محجوزة باسمك. الحجز يتأكد بعد ما نراجع التحويل.
      </p>
    </div>
  );
}
