/**
 * The entry QR. The SVG is generated on the server from our own signed
 * payload (see lib/tickets), never from user input, so injecting it is safe.
 */
import { cn } from "@/lib/utils";

export function TicketQr({ svg, className }: { svg: string; className?: string }) {
  return (
    <figure className={cn("flex flex-col items-center gap-2", className)}>
      <div
        role="img"
        aria-label="Entry QR code. Show it at the door."
        className="aspect-square w-full max-w-[220px] bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <figcaption className="label-sm text-muted">Show this at the door</figcaption>
    </figure>
  );
}
