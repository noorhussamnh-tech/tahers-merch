/**
 * The admin's "Email ticket" button: (re)sends a paid booking its QR ticket.
 *
 * Runs on the server because it needs the Resend key and the ticket signing
 * secret. The caller proves they are an administrator with their own session
 * token, which is checked against the database (tc_is_admin) before anything
 * is sent: being signed in is not enough.
 */
import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";

import { ApiError } from "@/lib/errors";
import { sendTicketEmail, type TicketEmailResult } from "@/lib/notify/ticket-email.server";

async function callerIsAdmin(accessToken: string): Promise<boolean> {
  const url = process.env["VITE_SUPABASE_URL"];
  const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key || !accessToken) return false;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data, error } = await client.rpc("tc_is_admin");
  return !error && data === true;
}

export const emailTicketAsAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: { orderNumber: string; accessToken: string }) => ({
    orderNumber: String(input?.orderNumber ?? "")
      .trim()
      .toUpperCase()
      .slice(0, 40),
    accessToken: String(input?.accessToken ?? "").slice(0, 4000),
  }))
  .handler(async ({ data }): Promise<{ result: TicketEmailResult }> => {
    if (!(await callerIsAdmin(data.accessToken))) {
      throw new ApiError("not_authorized", "You are not authorized to do that.");
    }
    return { result: await sendTicketEmail(data.orderNumber, { force: true }) };
  });
