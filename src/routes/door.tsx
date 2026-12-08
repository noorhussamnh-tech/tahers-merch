/**
 * The door: check-in for the launch night.
 *
 * Built for a phone in one hand at a busy entrance. Scan a ticket's QR (or
 * search by mobile number, code or name when a phone is dead), and the screen
 * goes one of three colours:
 *
 *   · GREEN  paid, people still to come in -- tap to admit some or all;
 *   · AMBER  booked but not paid -- do not admit;
 *   · RED    not a ticket, cancelled, or everyone already in (with the time).
 *
 * Administrators and door staff (tc_door_staff) only. Door staff sign in
 * here and can do nothing else in the admin. The QR's signature is checked on the server; payment and
 * admission are checked in the database on every scan, inside a row lock, so
 * two people scanning the same screenshot at two doors cannot both get in.
 */
import { createFileRoute } from "@tanstack/react-router";
import jsQR from "jsqr";
import { Camera, CameraOff, Download, Minus, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SignIn, SignOutButton } from "@/components/staff-sign-in";
import { doorAdmit, doorGuestList, doorLookup, canWorkDoor, type DoorCard } from "@/lib/admin/api";
import { verifyScannedTicket } from "@/lib/api/door";
import { normalizeEgyptianMobile } from "@/lib/domain/egypt";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { pageTitle } from "@/lib/catalog/copy";

export const Route = createFileRoute("/door")({
  head: () => ({
    meta: [{ title: pageTitle("Door check-in") }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: DoorPage,
});

type Gate = "checking" | "unconfigured" | "signedOut" | "notAllowed" | "ready";

function DoorPage() {
  const [gate, setGate] = useState<Gate>("checking");
  const [email, setEmail] = useState("");

  const check = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return setGate("unconfigured");
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setGate("signedOut");
    setEmail(data.session.user.email ?? "");
    // The database decides: an administrator or someone on the door-staff list.
    setGate((await canWorkDoor()) ? "ready" : "notAllowed");
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  if (gate === "ready") return <DoorConsole />;
  if (gate === "signedOut") {
    return (
      <SignIn
        onSignedIn={check}
        title="Door check-in"
        note="For the door team. Your account is set up by an organiser; ask them if you cannot sign in."
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-6 px-5 text-center">
      <p className="font-sans text-sm text-foreground">
        {gate === "checking" && "Checking…"}
        {gate === "unconfigured" && "Supabase is not configured."}
        {gate === "notAllowed" &&
          `${email} is signed in, but is not on the door team. Ask an organiser to add this email under Admin > Door staff.`}
      </p>
      {gate === "notAllowed" && <SignOutButton />}
    </div>
  );
}

/* ---------------------------------------------------------------- console */

type Result =
  { kind: "card"; card: DoorCard; message?: string } | { kind: "invalid"; message: string } | null;

function DoorConsole() {
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);
  const [totals, setTotals] = useState<{ admitted: number; seats: number } | null>(null);
  const [scanning, setScanning] = useState(true);

  const refreshTotals = useCallback(async () => {
    try {
      const list = await doorGuestList();
      const paid = list.filter((card) => card.paymentStatus === "paid");
      setTotals({
        admitted: paid.reduce((n, card) => n + card.admitted, 0),
        seats: paid.reduce((n, card) => n + card.seats, 0),
      });
    } catch {
      setTotals(null);
    }
  }, []);

  useEffect(() => {
    void refreshTotals();
  }, [refreshTotals]);

  const show = (next: Result) => {
    setResult(next);
    setScanning(false);
    // A buzz the person at the door can feel without looking down.
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(next?.kind === "card" && verdict(next.card) === "go" ? 60 : [80, 60, 80]);
    }
  };

  const openByCode = async (orderNumber: string) => {
    const [card] = await doorLookup(orderNumber);
    if (!card) show({ kind: "invalid", message: "No booking with that code." });
    else show({ kind: "card", card });
  };

  const onScan = async (payload: string) => {
    setBusy(true);
    try {
      const { orderNumber } = await verifyScannedTicket({ data: { payload } });
      if (!orderNumber) {
        show({ kind: "invalid", message: "Not a valid ticket QR." });
        return;
      }
      await openByCode(orderNumber);
    } catch (error) {
      show({ kind: "invalid", message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const admit = async (card: DoorCard, count: number) => {
    setBusy(true);
    try {
      const updated = await doorAdmit(card.orderNumber, count);
      show({
        kind: "card",
        card: updated,
        message: `${count} admitted. ${updated.admitted} of ${updated.seats} in.`,
      });
      void refreshTotals();
    } catch (error) {
      // Refresh the card so the screen shows why: already in, not paid, …
      const [fresh] = await doorLookup(card.orderNumber).catch(() => []);
      show(fresh ? { kind: "card", card: fresh, message: errorMessage(error) } : null);
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    setResult(null);
    setScanning(true);
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="font-display text-2xl">Door</h1>
        {totals && (
          <p className="font-mono text-sm">
            <span className="text-xl">{totals.admitted}</span>
            <span className="text-muted"> / {totals.seats} in</span>
          </p>
        )}
      </div>

      {result ? (
        <ResultPanel result={result} busy={busy} onAdmit={admit} onNext={next} />
      ) : (
        <Scanner active={scanning && !busy} onResult={onScan} />
      )}

      {busy && <p className="label text-center text-muted">Checking…</p>}

      <ManualSearch onPick={(card) => show({ kind: "card", card })} />

      <GuestListDownload />
    </div>
  );
}

/* ---------------------------------------------------------------- scanner */

function Scanner({ active, onResult }: { active: boolean; onResult: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let frame = 0;
    let lastScan = 0;
    let stopped = false;

    const tick = (now: number) => {
      if (stopped) return;
      frame = requestAnimationFrame(tick);
      const video = videoRef.current;
      const canvas = canvasRef.current;
      // Five decodes a second is plenty, and kind to a phone's battery.
      if (!video || !canvas || video.readyState < 2 || now - lastScan < 200) return;
      lastScan = now;

      const width = Math.min(video.videoWidth, 640);
      const height = Math.round((video.videoHeight / video.videoWidth) * width);
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(video, 0, 0, width, height);
      const code = jsQR(context.getImageData(0, 0, width, height).data, width, height, {
        inversionAttempts: "dontInvert",
      });
      if (code?.data) {
        stopped = true;
        onResultRef.current(code.data);
      }
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((media) => {
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = media;
        void video.play();
        setCameraError(null);
        frame = requestAnimationFrame(tick);
      })
      .catch(() =>
        setCameraError(
          "The camera is not available. Allow camera access for this site, or search below.",
        ),
      );

    if (!navigator.mediaDevices) {
      setCameraError("This browser cannot use the camera here. Search below instead.");
    }

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [active]);

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-foreground">
      <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
      <canvas ref={canvasRef} className="hidden" />
      {/* The aiming square. */}
      <div className="pointer-events-none absolute inset-[15%] border-2 border-background/80" />
      <p className="label absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 text-background">
        {cameraError ? (
          <CameraOff className="h-4 w-4" aria-hidden />
        ) : (
          <Camera className="h-4 w-4" aria-hidden />
        )}
        {cameraError ? "Camera off" : "Point at the ticket QR"}
      </p>
      {cameraError && (
        <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center font-sans text-sm text-background">
          {cameraError}
        </p>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- result */

type Verdict = "go" | "wait" | "stop";

function verdict(card: DoorCard): Verdict {
  if (card.fulfilmentStatus === "cancelled") return "stop";
  if (card.paymentStatus !== "paid") return "wait";
  if (card.admitted >= card.seats) return "stop";
  return "go";
}

function headline(card: DoorCard): string {
  if (card.fulfilmentStatus === "cancelled") return "CANCELLED — DO NOT ADMIT";
  if (card.paymentStatus !== "paid") {
    return card.paymentMethod === "instapay"
      ? "TRANSFER NOT CONFIRMED — DO NOT ADMIT"
      : "NOT PAID — DO NOT ADMIT";
  }
  if (card.admitted >= card.seats) return "ALREADY CHECKED IN";
  return card.admitted > 0 ? "PARTLY IN — ADMIT THE REST" : "VALID — ADMIT";
}

function ResultPanel({
  result,
  busy,
  onAdmit,
  onNext,
}: {
  result: NonNullable<Result>;
  busy: boolean;
  onAdmit: (card: DoorCard, count: number) => void;
  onNext: () => void;
}) {
  if (result.kind === "invalid") {
    return (
      <Panel tone="stop" title="NOT A VALID TICKET" onNext={onNext}>
        <p className="font-sans text-sm">{result.message}</p>
      </Panel>
    );
  }

  const { card } = result;
  const tone = verdict(card);
  const remaining = Math.max(card.seats - card.admitted, 0);

  return (
    <Panel tone={tone} title={headline(card)} onNext={onNext}>
      <p className="font-sans text-2xl font-semibold leading-tight">{card.customerName}</p>
      <p className="mt-1 font-mono text-sm opacity-80">
        {card.orderNumber} · {card.customerMobile}
      </p>
      <p className="mt-4 font-mono text-lg">
        {card.admitted} of {card.seats} in
      </p>
      {card.lastAdmittedAt && (
        <p className="mt-1 font-sans text-xs opacity-80">
          Last check-in {new Date(card.lastAdmittedAt).toLocaleTimeString("en-GB")}
        </p>
      )}
      {result.message && <p className="mt-3 font-sans text-sm font-semibold">{result.message}</p>}

      {tone === "go" && (
        <AdmitControls remaining={remaining} busy={busy} onAdmit={(n) => onAdmit(card, n)} />
      )}
    </Panel>
  );
}

function AdmitControls({
  remaining,
  busy,
  onAdmit,
}: {
  remaining: number;
  busy: boolean;
  onAdmit: (count: number) => void;
}) {
  const [count, setCount] = useState(remaining);
  useEffect(() => setCount(remaining), [remaining]);

  return (
    <div className="mt-5 flex flex-col gap-3">
      {remaining > 1 && (
        <div className="flex items-center justify-between border border-current/40">
          <button
            type="button"
            aria-label="Fewer"
            disabled={count <= 1}
            onClick={() => setCount((n) => Math.max(1, n - 1))}
            className="flex h-12 w-12 items-center justify-center disabled:opacity-30"
          >
            <Minus className="h-5 w-5" aria-hidden />
          </button>
          <span className="font-mono text-sm">
            {count} of {remaining} arriving now
          </span>
          <button
            type="button"
            aria-label="More"
            disabled={count >= remaining}
            onClick={() => setCount((n) => Math.min(remaining, n + 1))}
            className="flex h-12 w-12 items-center justify-center disabled:opacity-30"
          >
            <Plus className="h-5 w-5" aria-hidden />
          </button>
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => onAdmit(count)}
        className="control h-14 w-full bg-foreground text-background disabled:opacity-50"
      >
        Admit {count}
      </button>
    </div>
  );
}

const TONE: Record<Verdict, string> = {
  go: "bg-[oklch(0.55_0.14_150)] text-white",
  wait: "bg-[oklch(0.8_0.15_80)] text-foreground",
  stop: "bg-poster text-poster-foreground",
};

function Panel({
  tone,
  title,
  onNext,
  children,
}: {
  tone: Verdict;
  title: string;
  onNext: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col p-6", TONE[tone])} role="status" aria-live="assertive">
      <p className="control text-[0.8rem] font-bold">{title}</p>
      <div className="mt-4">{children}</div>
      <button
        type="button"
        onClick={onNext}
        className="control mt-6 h-12 w-full border border-current/50"
      >
        Scan next
      </button>
    </div>
  );
}

/* ---------------------------------------------------------- manual search */

function ManualSearch({ onPick }: { onPick: (card: DoorCard) => void }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<DoorCard[] | null>(null);
  const [error, setError] = useState("");

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    const raw = query.trim();
    if (!raw) return;
    try {
      // A mobile number typed any way (+20, spaces) is matched as stored.
      setFound(await doorLookup(normalizeEgyptianMobile(raw) ?? raw));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <div className="border-t border-border pt-5">
      <form onSubmit={search} className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Mobile, booking code or name"
          aria-label="Search bookings"
          className="h-12 flex-1 border border-border bg-background px-3 font-sans text-sm outline-none focus:border-signal"
        />
        <Button type="submit" className="h-12" aria-label="Search">
          <Search className="h-4 w-4" aria-hidden />
        </Button>
      </form>
      {error && <p className="mt-2 font-sans text-xs text-error">{error}</p>}
      {found && (
        <ul className="mt-3 flex flex-col divide-y divide-border border border-border">
          {found.length === 0 && (
            <li className="p-3 font-sans text-sm text-muted">No ticket booking found.</li>
          )}
          {found.map((card) => (
            <li key={card.orderNumber}>
              <button
                type="button"
                onClick={() => {
                  onPick(card);
                  setFound(null);
                  setQuery("");
                }}
                className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-card"
              >
                <span>
                  <span className="block font-sans text-sm">{card.customerName}</span>
                  <span className="font-mono text-xs text-muted">
                    {card.orderNumber} · {card.customerMobile}
                  </span>
                </span>
                <span className="font-mono text-xs">
                  {card.paymentStatus === "paid" ? `${card.admitted}/${card.seats}` : "UNPAID"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- guest list */

/**
 * The printed fallback: if the signal dies at the venue, the door still has
 * every name, mobile number and seat count on paper.
 */
function GuestListDownload() {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const list = await doorGuestList();
      const rows = [
        ["Name", "Mobile", "Booking code", "Seats", "Paid", "Admitted"],
        ...list.map((card) => [
          card.customerName,
          card.customerMobile,
          card.orderNumber,
          String(card.seats),
          card.paymentStatus === "paid" ? "yes" : `NO (${card.paymentMethod})`,
          String(card.admitted),
        ]),
      ];
      const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
      // The BOM makes Excel read the Arabic names as UTF-8.
      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `guest-list-${new Date().toISOString().slice(0, 16).replace(":", "")}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="control flex items-center justify-center gap-2 py-3 text-muted underline underline-offset-4 hover:text-signal"
    >
      <Download className="h-4 w-4" aria-hidden />
      {busy ? "Preparing…" : "Download guest list (CSV)"}
    </button>
  );
}

function csvCell(value: string): string {
  // Quote everything, and defuse a leading = + - @ so a spreadsheet never
  // runs a name as a formula.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
