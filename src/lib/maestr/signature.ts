/**
 * Maestr webhook signatures.
 *
 * From Maestr's integration guide: read X-Maestr-Timestamp (Unix seconds) as
 * sent, sign `timestamp + "." + rawBody` with HMAC-SHA256 using the webhook
 * endpoint's signing secret, and compare "sha256=" + hex digest with
 * X-Maestr-Signature in constant time. Reject a timestamp older than five
 * minutes, so a captured request cannot be replayed later.
 */

const encoder = new TextEncoder();

export const MAX_AGE_SECONDS = 5 * 60;

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signMaestr(secret: string, timestamp: string, rawBody: string) {
  return `sha256=${await hmacHex(secret, `${timestamp}.${rawBody}`)}`;
}

export async function verifyMaestrSignature(input: {
  secret: string;
  timestamp: string | null;
  signature: string | null;
  rawBody: string;
  nowSeconds?: number;
}): Promise<boolean> {
  const { secret, timestamp, signature, rawBody } = input;
  if (!secret || !timestamp || !signature) return false;
  if (!/^\d{1,12}$/.test(timestamp)) return false;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > MAX_AGE_SECONDS) return false;
  const expected = await signMaestr(secret, timestamp, rawBody);
  return constantTimeEqual(expected, signature.trim().toLowerCase());
}
