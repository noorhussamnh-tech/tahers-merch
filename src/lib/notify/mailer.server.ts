/**
 * One way out for every email the site sends.
 *
 * Gmail first: with GMAIL_USER and GMAIL_APP_PASSWORD set (a Google "app
 * password", not the account password), mail goes out through Gmail's SMTP
 * server and reaches any address. Otherwise it falls back to Resend, whose
 * sandbox sender only delivers to the Resend account's own address.
 *
 * Never throws: returns whether the message was accepted.
 */
import nodemailer from "nodemailer";

export interface MailAttachment {
  filename: string;
  content: Buffer;
  /** Referenced from the HTML as cid:<contentId>. */
  contentId?: string;
}

export interface Mail {
  to: string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string | undefined;
  attachments?: MailAttachment[];
}

const SENDER_NAME = "Taher El Moataz Bellah";

function gmail(): { user: string; pass: string } | null {
  const user = process.env["GMAIL_USER"]?.trim();
  // Google shows app passwords in groups of four; spaces are not part of it.
  const pass = process.env["GMAIL_APP_PASSWORD"]?.replace(/\s+/g, "");
  return user && pass ? { user, pass } : null;
}

export function mailProvider(): "gmail" | "resend" | "off" {
  if (gmail()) return "gmail";
  if (process.env["RESEND_API_KEY"]) return "resend";
  return "off";
}

export function mailConfigured(): boolean {
  return mailProvider() !== "off";
}

export async function sendMail(mail: Mail, tag = "[mail]"): Promise<boolean> {
  if (mail.to.length === 0) return false;
  try {
    const account = gmail();
    if (account) {
      const transport = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: account,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
      });
      await transport.sendMail({
        from: { name: SENDER_NAME, address: account.user },
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        replyTo: mail.replyTo || undefined,
        attachments: mail.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          cid: a.contentId,
        })),
      });
      return true;
    }

    const apiKey = process.env["RESEND_API_KEY"];
    if (!apiKey) return false;
    const from = process.env["RESEND_FROM"] ?? `${SENDER_NAME} <onboarding@resend.dev>`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        ...(mail.text ? { text: mail.text } : {}),
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        ...(mail.attachments?.length
          ? {
              attachments: mail.attachments.map((a) => ({
                filename: a.filename,
                content: a.content.toString("base64"),
                ...(a.contentId ? { content_id: a.contentId } : {}),
              })),
            }
          : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(tag, "resend rejected", response.status, (await response.text()).slice(0, 400));
      return false;
    }
    return true;
  } catch (error) {
    console.error(tag, "send failed", error);
    return false;
  }
}
