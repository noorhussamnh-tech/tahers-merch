/**
 * Ticket checkout.
 *
 * English throughout, because every field here is something a customer
 * operates. A ticket is not delivered, so the form asks for exactly what the
 * door needs -- the name the booking is under and a mobile number -- plus how
 * many seats and how to pay. No address, no cash on delivery.
 *
 * The totals on this page come from `quoteOrder`, which prices the cart
 * server-side. Nothing here computes a total from a price held in the
 * browser -- the summary and the charge come from the same source, so they
 * cannot disagree.
 */
import { HELD_LINE, SOLD_OUT, heldTitle } from "@/lib/catalog/sold-out";
import { salesClosed } from "@/lib/catalog/sales";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Minus, Plus } from "lucide-react";

import { EVENT, UI, pageTitle } from "@/lib/catalog/copy";
import { Route as RootRoute } from "./__root";
import { MAX_QUANTITY_PER_LINE, checkoutSchema, fieldErrors } from "@/lib/domain/validation";
import { formatEGP } from "@/lib/domain/money";
import type { PaymentMethod } from "@/lib/domain/types";
import { placeOrder, quoteOrder } from "@/lib/api/checkout";
import { productContent } from "@/lib/catalog/products";
import { rememberOrder } from "@/lib/cart/confirmation";
import { useCart } from "@/lib/cart/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: pageTitle("Book tickets") },
      // A checkout page has nothing to offer a search engine and should never
      // appear in one.
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CheckoutPage,
});

type Quote = Awaited<ReturnType<typeof quoteOrder>>;

const EMPTY_FORM = {
  fullName: "",
  mobile: "",
  email: "",
};

function CheckoutPage() {
  const cart = useCart();
  const navigate = useNavigate();
  const { products } = RootRoute.useLoaderData();

  const [form, setForm] = useState(EMPTY_FORM);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paymob");
  const [discountCode, setDiscountCode] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /**
   * One key per checkout attempt.
   *
   * The server folds repeat submissions carrying the same key into one order,
   * which is what makes a double-click, a flaky connection or a browser retry
   * safe. A new key is minted only when a previous attempt failed in a way
   * that means the order was never created.
   */
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const items = useMemo(
    () => cart.lines.map((line) => ({ slug: line.slug, quantity: line.quantity })),
    [cart.lines],
  );

  // Arrived from a "Get tickets" button with nothing picked yet: one ticket.
  const ticketOnSale = products.some(
    (p) => p.slug === "launch-ticket" && p.active && p.available > 0,
  );
  useEffect(() => {
    if (cart.ready && cart.lines.length === 0 && ticketOnSale) cart.add("launch-ticket", 1);
  }, [cart, ticketOnSale]);

  // Re-price whenever the seat count or the discount code changes.
  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    quoteOrder({ data: { items, discountCode: appliedCode } })
      .then((result) => {
        if (!cancelled) setQuote(result);
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      });

    return () => {
      cancelled = true;
    };
  }, [items, appliedCode]);

  const ticket = products.find((p) => p.slug === "launch-ticket");
  const onSale = Boolean(ticket?.active && ticket.available > 0);
  // Never offer more seats than are left (or than one booking may hold).
  const maxSeats = Math.max(
    1,
    Math.min(MAX_QUANTITY_PER_LINE, ticket?.available ?? MAX_QUANTITY_PER_LINE),
  );
  const chosen = cart.lines.find((line) => line.slug === "launch-ticket")?.quantity ?? 0;
  useEffect(() => {
    if (onSale && chosen > maxSeats) cart.setQuantity("launch-ticket", maxSeats);
  }, [onSale, chosen, maxSeats, cart]);

  if (salesClosed()) return <EmptyCheckout state="closed" />;

  // Sold out (for now or for good): say so even if a ticket is still in the cart.
  if (ticket?.active && !onSale) {
    return (ticket.held ?? 0) > 0 ? (
      <EmptyCheckout state="held" title={heldTitle(ticket.held ?? 0)} />
    ) : (
      <EmptyCheckout state="soldOut" />
    );
  }

  if (cart.ready && cart.lines.length === 0) {
    // "Get tickets" lands here directly: start with one ticket picked, and
    // the count can be changed below. When sales are closed, say so instead.
    return onSale ? null : <EmptyCheckout state={ticket?.active ? "soldOut" : "soon"} />;
  }

  const set = (field: keyof typeof EMPTY_FORM) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    // Clear the error as soon as the customer edits the field it was about.
    setErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const payload = {
      items,
      customer: {
        fullName: form.fullName,
        mobile: form.mobile,
        email: form.email,
      },
      paymentMethod,
      discountCode: appliedCode || undefined,
      acceptedTerms,
      idempotencyKey,
    };

    // The same schema the server runs, so the customer sees field errors
    // before a round trip. The server checks again regardless.
    const parsed = checkoutSchema.safeParse(payload);
    if (!parsed.success) {
      const issues = fieldErrors(parsed.error);
      setErrors(mapIssuePaths(issues));
      toast.error("Please check the highlighted fields.");
      return;
    }

    setSubmitting(true);
    setErrors({});

    try {
      const order = await placeOrder({ data: payload });

      // Held for the confirmation page, which shows the name the booking was
      // placed under. Not fetched by order number: that lookup
      // deliberately returns no personal data.
      rememberOrder(order);
      cart.clear();

      if (order.checkoutUrl) {
        // A full navigation, not a router one: this leaves the site.
        window.location.href = order.checkoutUrl;
        return;
      }

      await navigate({ to: "/order/$orderNumber", params: { orderNumber: order.orderNumber } });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Something went wrong. Please try again.";
      toast.error(message);

      // Seats ran out or the cart changed: the booking was never created, so
      // the next attempt needs a fresh key.
      if (/stock|unavailable|cart/i.test(message)) {
        setIdempotencyKey(crypto.randomUUID());
      }
      setSubmitting(false);
    }
  }

  const lines = cart.lines.flatMap((line) => {
    const product = products.find((entry) => entry.slug === line.slug);
    return product ? [{ line, product }] : [];
  });

  return (
    <div className="mx-auto max-w-page px-5 py-12 md:px-10 md:py-16 lg:px-16">
      <p className="label-sm text-signal">Book tickets</p>
      <h1 dir="rtl" className="headline-ar mt-3 text-right text-5xl sm:text-6xl">
        {EVENT.title}
      </h1>
      <p dir="rtl" className="mt-2 text-right font-arabic text-base text-muted">
        {EVENT.dateLine}
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-16"
      >
        <div className="flex flex-col gap-10">
          <Fieldset legend="Tickets">
            <TicketCount
              max={maxSeats}
              left={ticket?.available ?? null}
              value={items[0]?.quantity ?? 1}
              onChange={(quantity) => cart.setQuantity("launch-ticket", quantity)}
            />
          </Fieldset>

          <Fieldset legend="Booking name">
            <p className="-mt-2 font-sans text-xs leading-relaxed text-muted">
              Your booking code and this name are your ticket at the door. One booking covers
              everyone in your group.
            </p>
            <Field label="Full name" name="fullName" error={errors["fullName"]} required>
              <input
                id="fullName"
                name="fullName"
                autoComplete="name"
                value={form.fullName}
                onChange={(e) => set("fullName")(e.target.value)}
                className={inputClass(errors["fullName"])}
              />
            </Field>

            <Field label="Mobile number" name="mobile" error={errors["mobile"]} required>
              <input
                id="mobile"
                name="mobile"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01012345678"
                value={form.mobile}
                onChange={(e) => set("mobile")(e.target.value)}
                className={inputClass(errors["mobile"])}
              />
            </Field>

            <Field label="Email" name="email" error={errors["email"]}>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={(e) => set("email")(e.target.value)}
                className={inputClass(errors["email"])}
              />
            </Field>
          </Fieldset>

          <Fieldset legend="Payment">
            <PaymentOption
              value="paymob"
              current={paymentMethod}
              onSelect={setPaymentMethod}
              title="Pay by InstaPay"
              note="You pay on our payment provider's secure page. Your ticket appears here once the transfer is confirmed."
            />
          </Fieldset>
        </div>

        {/* ------------------------------------------------- order summary */}
        <aside className="lg:sticky lg:top-32 lg:h-fit">
          <div className="border border-border bg-card p-6">
            <h2 className="control text-foreground">Your booking</h2>

            <ul className="mt-6 flex flex-col gap-4 border-b border-border pb-6">
              {lines.map(({ line, product }) => (
                <li key={line.slug} className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <span
                      dir="rtl"
                      className="block font-arabic text-sm leading-snug text-foreground"
                    >
                      {productContent(line.slug).name}
                    </span>
                    <span className="font-sans text-xs text-muted">× {line.quantity}</span>
                  </div>
                  <span className="shrink-0 font-sans text-sm text-foreground">
                    {formatEGP(product.price * line.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex gap-2 border-b border-border py-5">
              <input
                aria-label="Discount code"
                placeholder="Discount code"
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value)}
                className={cn(inputClass(undefined), "h-11 flex-1")}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11"
                onClick={() => {
                  setAppliedCode(discountCode.trim());
                  if (!discountCode.trim()) toast.error("Enter a code first.");
                }}
              >
                {UI.apply}
              </Button>
            </div>

            <dl className="flex flex-col gap-3 border-b border-border py-5 font-sans text-sm">
              <Row label="Subtotal" value={quote ? formatEGP(quote.subtotal) : "—"} />

              {quote && quote.discount > 0 && (
                <Row label="Discount" value={`− ${formatEGP(quote.discount)}`} accent />
              )}
            </dl>

            <div className="flex items-baseline justify-between py-5 font-sans">
              <span className="text-xs uppercase tracking-[0.14em] text-foreground">Total</span>
              <span className="text-lg text-foreground">
                {quote?.total != null ? formatEGP(quote.total) : "—"}
              </span>
            </div>

            {appliedCode && quote && !quote.discountApplied && (
              <p className="pb-4 font-sans text-xs text-error">That discount code did not apply.</p>
            )}

            <label className="flex cursor-pointer items-start gap-3 border-t border-border pt-5">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#7D252A]"
              />
              <span className="font-sans text-xs leading-relaxed text-muted">
                I accept the booking terms. Tickets are non-refundable.
              </span>
            </label>
            {errors["acceptedTerms"] && (
              <p className="mt-2 font-sans text-xs text-error">{errors["acceptedTerms"]}</p>
            )}

            <Button
              type="submit"
              size="lg"
              className="mt-6 w-full"
              disabled={submitting || quote?.total == null}
            >
              {submitting ? "Booking…" : UI.placeOrder}
            </Button>

            <p className="mt-4 text-center font-sans text-[11px] leading-relaxed text-muted">
              Prices and totals are calculated on the server.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

/** Seat count, bounded by the same limit the server enforces. */
function TicketCount({
  value,
  onChange,
  max,
  left,
}: {
  value: number;
  onChange: (value: number) => void;
  max: number;
  left: number | null;
}) {
  const step = (delta: number) => onChange(Math.min(max, Math.max(1, value + delta)));
  return (
    <div className="flex items-center justify-between gap-4 border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <span className="font-sans text-sm text-foreground">Entry ticket</span>
        <span className="font-sans text-xs text-muted">
          One person per ticket. Up to {MAX_QUANTITY_PER_LINE} per booking.
          {left !== null && left <= MAX_QUANTITY_PER_LINE && (
            <span className="font-semibold text-poster">
              {" "}
              {left === 1 ? "Only 1 seat left." : `Only ${left} seats left.`}
            </span>
          )}
        </span>
      </div>
      <div className="flex items-center">
        <button
          type="button"
          aria-label="One ticket fewer"
          onClick={() => step(-1)}
          disabled={value <= 1}
          className="flex h-11 w-11 items-center justify-center border border-border transition-colors hover:border-foreground disabled:opacity-30"
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span aria-live="polite" className="w-12 text-center font-mono text-lg">
          {value}
        </span>
        <button
          type="button"
          aria-label="One more ticket"
          onClick={() => step(1)}
          disabled={value >= max}
          className="flex h-11 w-11 items-center justify-center border border-border transition-colors hover:border-foreground disabled:opacity-30"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={accent ? "text-signal" : "text-foreground"}>{value}</dd>
    </div>
  );
}

function Fieldset({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="control mb-1 text-foreground">{legend}</legend>
      {children}
    </fieldset>
  );
}

function Field({
  label,
  name,
  error,
  required,
  children,
}: {
  label: string;
  name: string;
  error?: string | undefined;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="font-sans text-xs text-muted">
        {label}
        {required && <span className="text-signal"> *</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="font-sans text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}

function inputClass(error: string | undefined): string {
  return cn(
    "h-12 w-full border bg-background px-3 font-sans text-sm text-foreground",
    "outline-none transition-colors placeholder:text-muted/60",
    "focus:border-signal",
    error ? "border-error" : "border-border",
  );
}

function PaymentOption({
  value,
  current,
  onSelect,
  title,
  note,
  disabled,
}: {
  value: PaymentMethod;
  current: string;
  onSelect: (value: PaymentMethod) => void;
  title: string;
  note: string;
  disabled?: boolean;
}) {
  const selected = current === value;
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 border p-4 transition-colors",
        selected ? "border-signal bg-card" : "border-border",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <input
        type="radio"
        name="paymentMethod"
        value={value}
        checked={selected}
        disabled={disabled}
        onChange={() => onSelect(value)}
        className="mt-1 h-4 w-4 shrink-0 accent-[#7D252A]"
      />
      <span className="flex flex-col gap-1">
        <span className="font-sans text-sm text-foreground">{title}</span>
        <span className="font-sans text-xs leading-relaxed text-muted">{note}</span>
      </span>
    </label>
  );
}

const EMPTY_STATES = {
  closed: {
    ar: "الحجز أونلاين انتهى",
    en: "Online booking has closed: the show has started.",
  },
  soldOut: { ar: SOLD_OUT.title, arLine: SOLD_OUT.line },
  held: { ar: "", arLine: HELD_LINE },
  soon: {
    ar: "الحجز يفتح قريبًا",
    en: "Booking opens soon. Follow @taherelmoataz for the announcement.",
  },
} as const;

function EmptyCheckout({ state, title }: { state: keyof typeof EMPTY_STATES; title?: string }) {
  const copy: { ar: string; en?: string; arLine?: string } = EMPTY_STATES[state];
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-page flex-col items-center justify-center gap-6 px-5 text-center">
      <h1 dir="rtl" className="headline-ar text-headline text-foreground">
        {title ?? copy.ar}
      </h1>
      {copy.arLine && (
        <p dir="rtl" className="font-arabic text-lg text-foreground">
          {copy.arLine}
        </p>
      )}
      {copy.en && <p className="font-sans text-sm text-muted">{copy.en}</p>}
      <Link to="/" className="control text-signal underline underline-offset-4">
        Back to the event
      </Link>
    </div>
  );
}

/**
 * Turns Zod's nested paths ("customer.fullName") into the flat field names the
 * inputs use ("fullName"), so an error lands under the input it is about.
 */
function mapIssuePaths(issues: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [path, message] of Object.entries(issues)) {
    const leaf = path.split(".").at(-1) ?? path;
    mapped[leaf] = message;
  }
  return mapped;
}
