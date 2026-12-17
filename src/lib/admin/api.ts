/**
 * Administration.
 *
 * These calls go straight from the browser to Postgres with the signed-in
 * administrator's own token -- no server function in between. That is not a
 * shortcut: every function called here re-derives the caller from their JWT
 * and raises `not_authorized` if they are not on the admin list, and the
 * tables underneath are guarded by row-level security besides. Putting a
 * server function in front would add a hop and nothing else, and it would
 * tempt somebody into using the service-role key where the user's own token
 * is the whole point.
 */
import { requireSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ApiError } from "@/lib/errors";
import { emailTicketAsAdmin } from "@/lib/api/ticket-email";
import type { FulfilmentStatus, PaymentMethod, PaymentStatus } from "@/lib/domain/types";

export interface AdminProduct {
  readonly slug: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
  readonly reserved: number;
  readonly available: number;
  readonly active: boolean;
}

export interface AdminOrder {
  readonly orderNumber: string;
  readonly customerName: string;
  readonly customerMobile: string;
  readonly customerEmail: string | null;
  readonly address: Record<string, string>;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly fulfilmentStatus: FulfilmentStatus;
  readonly subtotal: number;
  readonly shippingFee: number;
  readonly discount: number;
  readonly total: number;
  readonly paymobOrderId: string | null;
  readonly paymobTransactionId: string | null;
  /**
   * What the administrator who confirmed an Instapay transfer matched it
   * against. Null on every other kind of order, and on a transfer nobody has
   * confirmed yet -- which is exactly the state that must not be shipped.
   */
  readonly paymentReference: string | null;
  readonly placedAt: string;
  readonly lines: readonly {
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
}

export interface AdminZone {
  readonly governorate: string;
  readonly fee: number;
  readonly codAvailable: boolean;
  readonly minDays: number | null;
  readonly maxDays: number | null;
}

function fail(error: { message?: string } | null, context: string): never {
  const raw = error?.message ?? "";
  if (raw.includes("not_authorized")) {
    throw new ApiError("not_authorized", "You are not authorized to do that.");
  }
  if (raw.includes("stock_below_reserved")) {
    throw new ApiError(
      "stock_below_reserved",
      "Stock cannot go below the units already reserved for unpaid orders.",
    );
  }
  if (raw.includes("no_such_account")) {
    throw new ApiError(
      "no_such_account",
      "No account with that email. Create it in Supabase first (Authentication > Users > Add user).",
    );
  }
  if (raw.includes("order_not_found")) {
    throw new ApiError("order_not_found", "That order no longer exists.");
  }
  if (raw.includes("not_paid")) {
    throw new ApiError("not_paid", "This booking is not paid. Do not admit.");
  }
  if (raw.includes("over_admit")) {
    throw new ApiError("over_admit", "Everyone on this booking is already in.");
  }
  if (raw.includes("booking_cancelled")) {
    throw new ApiError("booking_cancelled", "This booking was cancelled. Do not admit.");
  }
  console.error(`[taher-caps] admin ${context} failed`, raw);
  throw new ApiError("unknown", "Something went wrong. Please try again.");
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const supabase = requireSupabaseBrowserClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) fail(error, fn);
  return data as T;
}

export async function isAdmin(): Promise<boolean> {
  const supabase = requireSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("tc_is_admin");
  // A signed-out caller gets an error rather than false; either way they are
  // not an administrator.
  if (error) return false;
  return data === true;
}

/** Admin or door staff: may use /door. */
export async function canWorkDoor(): Promise<boolean> {
  const supabase = requireSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("tc_can_work_door");
  if (error) return false;
  return data === true;
}

export function listProducts(): Promise<AdminProduct[]> {
  return rpc<AdminProduct[]>("tc_admin_products");
}

/** Largest page tc_admin_orders will return (the function caps p_limit at 200). */
const ORDERS_PAGE_SIZE = 200;

/**
 * Every order, newest first. tc_admin_orders returns one page at a time
 * (50 by default, 200 at most), so read pages until a short one comes back.
 * Without this the admin only ever saw the latest 50 orders.
 */
export async function listOrders(search?: string): Promise<AdminOrder[]> {
  const all: AdminOrder[] = [];
  for (let offset = 0; ; offset += ORDERS_PAGE_SIZE) {
    const page = await rpc<AdminOrder[]>("tc_admin_orders", {
      p_search: search?.trim() || null,
      p_limit: ORDERS_PAGE_SIZE,
      p_offset: offset,
    });
    all.push(...(page ?? []));
    if (!page || page.length < ORDERS_PAGE_SIZE) return all;
  }
}

export function updateProduct(input: {
  slug: string;
  price?: number | undefined;
  stock?: number | undefined;
  active?: boolean | undefined;
}): Promise<unknown> {
  return rpc("tc_admin_update_product", {
    p_slug: input.slug,
    // Undefined becomes null, which the function reads as "leave this alone".
    p_price: input.price ?? null,
    p_stock: input.stock ?? null,
    p_active: input.active ?? null,
  });
}

export function updateFulfilment(
  orderNumber: string,
  status: FulfilmentStatus,
  note?: string,
): Promise<unknown> {
  return rpc("tc_admin_update_fulfilment", {
    p_order_number: orderNumber,
    p_status: status,
    p_note: note?.trim() || null,
  });
}

/**
 * Records that an Instapay transfer arrived.
 *
 * The reference is optional but worth insisting on in practice: it is the
 * only trace of why somebody believed the money was there, and the question
 * "are we sure this one paid?" gets asked after the cap has shipped, not
 * before.
 *
 * Idempotent in the database, so two people confirming the same order on
 * launch day is harmless rather than a double-payment bug.
 */
export function confirmTransfer(orderNumber: string, reference?: string): Promise<unknown> {
  return rpc("tc_admin_confirm_transfer", {
    p_order_number: orderNumber,
    p_reference: reference?.trim() || null,
  });
}

export async function listZones(): Promise<AdminZone[]> {
  const supabase = requireSupabaseBrowserClient();
  // Shipping zones are publicly readable, so this is a plain select.
  const { data, error } = await supabase
    .from("tc_shipping_zones")
    .select("governorate, fee_piastres, cod_available, min_days, max_days")
    .order("governorate");

  if (error) fail(error, "listZones");

  return (data ?? []).map((row) => ({
    governorate: row["governorate"] as string,
    fee: row["fee_piastres"] as number,
    codAvailable: row["cod_available"] as boolean,
    minDays: row["min_days"] as number | null,
    maxDays: row["max_days"] as number | null,
  }));
}

export function updateZone(zone: AdminZone): Promise<unknown> {
  return rpc("tc_admin_update_shipping_zone", {
    p_governorate: zone.governorate,
    p_fee: zone.fee,
    p_cod_available: zone.codAvailable,
    p_min_days: zone.minDays,
    p_max_days: zone.maxDays,
  });
}

/* ------------------------------------------------------------------ door */

/** One booking as the door sees it. */
export interface DoorCard {
  readonly orderNumber: string;
  readonly customerName: string;
  readonly customerMobile: string;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly fulfilmentStatus: FulfilmentStatus;
  readonly isTicket: boolean;
  readonly seats: number;
  readonly admitted: number;
  readonly firstAdmittedAt: string | null;
  readonly lastAdmittedAt: string | null;
  /** From migration 0015; undefined before it runs. */
  readonly ticketSeenAt?: string | null;
  readonly ticketSavedAt?: string | null;
  readonly ticketSavedCount?: number;
}

/** Search by booking code, mobile number or part of a name. */
export function doorLookup(query: string): Promise<DoorCard[]> {
  return rpc<DoorCard[]>("tc_door_lookup", { p_query: query.trim() });
}

/** Admits `count` people on a booking. Refuses unpaid and over-full ones. */
export function doorAdmit(orderNumber: string, count: number): Promise<DoorCard> {
  return rpc<DoorCard>("tc_door_admit", { p_order_number: orderNumber, p_count: count });
}

export function doorGuestList(): Promise<DoorCard[]> {
  return rpc<DoorCard[]>("tc_door_guest_list");
}

/* ------------------------------------------------------------ door staff */

export interface DoorStaffMember {
  readonly email: string;
  readonly addedAt: string;
}

export function listDoorStaff(): Promise<DoorStaffMember[]> {
  return rpc<DoorStaffMember[]>("tc_admin_door_staff");
}

export function addDoorStaff(email: string): Promise<DoorStaffMember[]> {
  return rpc<DoorStaffMember[]>("tc_admin_add_door_staff", { p_email: email.trim() });
}

export function removeDoorStaff(email: string): Promise<DoorStaffMember[]> {
  return rpc<DoorStaffMember[]>("tc_admin_remove_door_staff", { p_email: email });
}

/* ------------------------------------------------------------ ticket email */

const EMAIL_RESULT: Record<string, string> = {
  sent: "Ticket emailed.",
  already_sent: "Ticket was already emailed.",
  no_email: "This booking has no email address.",
  not_eligible: "Only paid, live ticket bookings can be emailed a ticket.",
  not_configured: "Email is not set up (RESEND_API_KEY).",
  not_found: "That booking no longer exists.",
  failed:
    "The email was not accepted. Until a domain is verified in Resend, it can only reach the Resend account owner.",
};

/** Sends (or re-sends) a paid booking its QR ticket by email. */
export async function emailTicket(orderNumber: string): Promise<{ ok: boolean; message: string }> {
  const supabase = requireSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const { result } = await emailTicketAsAdmin({
    data: { orderNumber, accessToken: data.session?.access_token ?? "" },
  });
  return { ok: result === "sent", message: EMAIL_RESULT[result] ?? result };
}
