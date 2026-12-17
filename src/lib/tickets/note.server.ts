/**
 * Records that a buyer opened or saved their ticket (migration 0015).
 * Never throws and never slows the page: a failed note is only logged.
 */
import { getServiceClient } from "@/lib/supabase/service.server";

export async function noteTicket(orderNumber: string, kind: "seen" | "saved"): Promise<void> {
  try {
    const { error } = await getServiceClient().rpc("tc_note_ticket", {
      p_order_number: orderNumber,
      p_kind: kind,
    });
    if (error) console.warn("[tickets] could not note ticket", kind, orderNumber, error.message);
  } catch (error) {
    console.warn("[tickets] could not note ticket", kind, orderNumber, error);
  }
}
