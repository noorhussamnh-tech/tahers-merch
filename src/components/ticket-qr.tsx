/**
 * The entry QR. The SVG is generated on the server from our own signed
 * payload (see lib/tickets), never from user input, so injecting it is safe.
 *
 * With an orderNumber it also offers "Save ticket": the ticket is drawn on a
 * canvas in the browser (event, QR, code, admits, date, venue) and handed to
 * the phone's share sheet ("Save Image" puts it in Photos), or downloaded as
 * a PNG where there is no share sheet. Nothing leaves the device.
 */
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { noteTicketSaved } from "@/lib/api/order";
import { EVENT } from "@/lib/catalog/copy";
import { cn } from "@/lib/utils";

interface TicketQrProps {
  svg: string;
  className?: string;
  /** Turns on the Save ticket button. */
  orderNumber?: string;
  /** People the booking admits, for the saved image. */
  admits?: number;
}

export function TicketQr({ svg, className, orderNumber, admits }: TicketQrProps) {
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");

  async function save() {
    if (!orderNumber) return;
    setState("working");
    try {
      const blob = await drawTicket(svg, orderNumber, admits);
      const name = `ticket-${orderNumber}.png`;
      const file = new File([blob], name, { type: "image/png" });
      const touch = window.matchMedia?.("(pointer: coarse)").matches;
      let saved = true;
      if (touch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `Ticket ${orderNumber}` });
        } catch (error) {
          // Closing the share sheet is not a failure.
          if ((error as Error)?.name !== "AbortError") throw error;
          saved = false;
        }
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      setState("idle");
      // For the organisers' event-day sheet. Fire and forget.
      if (saved) void noteTicketSaved({ data: { orderNumber } }).catch(() => {});
    } catch (error) {
      console.error("[tickets] could not save the ticket image", error);
      setState("failed");
    }
  }

  return (
    <figure className={cn("flex flex-col items-center gap-3", className)}>
      <div
        role="img"
        aria-label="Entry QR code. Show it at the door."
        className="aspect-square w-full max-w-[220px] bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <figcaption className="max-w-[220px] text-center font-sans text-sm font-semibold leading-snug text-foreground">
        Screenshot or save this; it's your entry.
      </figcaption>
      {orderNumber && (
        <>
          <Button
            type="button"
            variant="poster"
            onClick={save}
            disabled={state === "working"}
            className="w-full max-w-[220px]"
          >
            {state === "working" ? "Saving…" : "Save ticket"}
          </Button>
          {state === "failed" && (
            <p role="alert" className="max-w-[220px] text-center font-sans text-xs text-error">
              Could not save the image. Take a screenshot instead.
            </p>
          )}
        </>
      )}
    </figure>
  );
}

const COLOURS = {
  bg: "#f2eae4",
  card: "#fbf7f4",
  ink: "#0c0606",
  muted: "#706260",
  poster: "#9e1620",
  border: "#e3d9d2",
};
const LATIN = '"Poppins", system-ui, sans-serif';
const ARABIC = '"IBM Plex Sans Arabic", "Poppins", system-ui, sans-serif';

async function drawTicket(svg: string, orderNumber: string, admits?: number): Promise<Blob> {
  const W = 1080;
  const H = 1720;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");

  // Make sure the brand fonts are ready before drawing text with them.
  await Promise.allSettled([
    document.fonts?.load(`700 72px ${ARABIC}`, EVENT.title),
    document.fonts?.load(`400 36px ${ARABIC}`, EVENT.occasion),
    document.fonts?.load(`600 40px ${LATIN}`, orderNumber),
    document.fonts?.load(`300 40px ${LATIN}`, "El Moataz Bellah"),
  ]);

  const qr = await loadSvg(svg);

  ctx.fillStyle = COLOURS.bg;
  ctx.fillRect(0, 0, W, H);

  const x = 60;
  const w = W - 120;
  let y = 60;

  // Header: wordmark.
  ctx.fillStyle = COLOURS.ink;
  ctx.fillRect(x, y, w, 130);
  ctx.textBaseline = "middle";
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 40px ${LATIN}`;
  ctx.fillText("Taher", x + 60, y + 65);
  const taherWidth = ctx.measureText("Taher ").width;
  ctx.font = `300 40px ${LATIN}`;
  ctx.fillText("El Moataz Bellah", x + 60 + taherWidth, y + 65);
  y += 130;

  // Red band: the event, in Arabic.
  ctx.fillStyle = COLOURS.poster;
  ctx.fillRect(x, y, w, 250);
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 34px ${ARABIC}`;
  ctx.fillText(EVENT.kicker, x + w - 60, y + 58);
  ctx.font = `700 72px ${ARABIC}`;
  ctx.fillText(EVENT.title, x + w - 60, y + 132);
  ctx.font = `400 32px ${ARABIC}`;
  ctx.fillText(EVENT.occasion, x + w - 60, y + 200, w - 120);
  y += 250;

  // Card body.
  const bodyTop = y;
  ctx.fillStyle = COLOURS.card;
  ctx.fillRect(x, y, w, H - 60 - y);
  ctx.strokeStyle = COLOURS.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, bodyTop, w - 2, H - 60 - bodyTop - 1);

  // QR on white.
  const qrSize = 600;
  const qrX = (W - qrSize) / 2;
  y += 70;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(qrX - 30, y - 30, qrSize + 60, qrSize + 60);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, qrX, y, qrSize, qrSize);
  y += qrSize + 30 + 80;

  // Code and admits.
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = COLOURS.ink;
  ctx.font = `600 52px ${LATIN}`;
  if ("letterSpacing" in ctx) (ctx as { letterSpacing: string }).letterSpacing = "4px";
  ctx.fillText(orderNumber, W / 2, y);
  if ("letterSpacing" in ctx) (ctx as { letterSpacing: string }).letterSpacing = "0px";
  y += 60;
  if (admits && admits > 0) {
    ctx.fillStyle = COLOURS.muted;
    ctx.font = `400 34px ${LATIN}`;
    ctx.fillText(admits === 1 ? "Admits 1 person" : `Admits ${admits} people`, W / 2, y);
  }
  y += 70;

  // Date and venue.
  ctx.strokeStyle = COLOURS.border;
  ctx.beginPath();
  ctx.moveTo(x + 60, y);
  ctx.lineTo(x + w - 60, y);
  ctx.stroke();
  y += 70;
  ctx.direction = "rtl";
  ctx.fillStyle = COLOURS.ink;
  ctx.font = `600 40px ${ARABIC}`;
  ctx.fillText(`${EVENT.dateLine} · ${EVENT.timeLine}`, W / 2, y);
  y += 62;
  ctx.direction = "ltr";
  ctx.font = `400 36px ${LATIN}`;
  ctx.fillText(EVENT.venue, W / 2, y);
  y += 90;

  // Footer line.
  ctx.fillStyle = COLOURS.poster;
  ctx.font = `600 30px ${LATIN}`;
  ctx.fillText("Show this QR at the door. Don't share it.", W / 2, y);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}

function loadSvg(svg: string): Promise<HTMLImageElement> {
  const markup = svg.includes("xmlns=")
    ? svg
    : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("QR image failed to load"));
    };
    image.width = 600;
    image.height = 600;
    image.src = url;
  });
}
