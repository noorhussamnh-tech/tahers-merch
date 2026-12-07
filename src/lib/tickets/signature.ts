/**
 * The signed payload inside a ticket's QR code.
 *
 *   TEB1.TC-ABCD1234.<signature>
 *
 * The signature is an HMAC of the booking code, so a QR cannot be made up by
 * typing a plausible code into a QR generator: only the server can produce
 * one. It proves the code is genuine, not that the booking is paid or unused
 * -- the door checks both against the database on every scan.
 *
 * Pure and isomorphic (Web Crypto), so it is unit-tested without a server.
 */
const PREFIX = "TEB1";
const SIGNATURE_LENGTH = 22; // 132 bits of base64url: plenty, and a small QR

const encoder = new TextEncoder();

function base64url(bytes: ArrayBuffer): string {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`ticket:${message}`));
  return base64url(signature).slice(0, SIGNATURE_LENGTH);
}

/** Constant-time string comparison, so timing does not leak the signature. */
function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signTicket(secret: string, orderNumber: string): Promise<string> {
  if (!secret) throw new Error("A signing secret is required.");
  return `${PREFIX}.${orderNumber}.${await hmac(secret, orderNumber)}`;
}

/** Returns the booking code when the payload is genuine, otherwise null. */
export async function verifyTicket(secret: string, payload: string): Promise<string | null> {
  if (!secret) return null;
  const parts = payload.trim().split(".");
  if (parts.length !== 3) return null;
  const [prefix, orderNumber, signature] = parts as [string, string, string];
  if (prefix !== PREFIX || !/^TC-[A-Z0-9]{4,16}$/.test(orderNumber)) return null;
  return equal(signature, await hmac(secret, orderNumber)) ? orderNumber : null;
}
