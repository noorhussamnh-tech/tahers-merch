import { EVENT } from "@/lib/catalog/copy";

/** Online sales close when the show starts. */
export const SALES_CLOSE_AT = Date.parse(EVENT.startDate);

export function salesClosed(now: number = Date.now()): boolean {
  return now >= SALES_CLOSE_AT;
}
