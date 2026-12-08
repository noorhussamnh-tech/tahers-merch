/**
 * Staff sign-in, shared by /admin and /door. Email and password against
 * Supabase Auth; there is no sign-up. What the account may do is decided by
 * the database (tc_admins, tc_door_staff), never by this form.
 */
import { toast } from "sonner";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function SignIn({
  onSignedIn,
  title = "Admin",
  note = "There is no sign-up. Accounts are created in Supabase and added to the administrator list by hand.",
}: {
  onSignedIn: () => void;
  title?: string;
  note?: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);

    if (error) {
      // One message for a wrong password and an unknown address alike: the
      // sign-in form should not tell a stranger which addresses exist.
      toast.error("Those sign-in details were not accepted.");
      return;
    }
    onSignedIn();
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center px-5">
      <h1 className="font-display text-3xl text-foreground">{title}</h1>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="font-sans text-xs text-muted">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 border border-border bg-background px-3 font-sans text-sm text-foreground outline-none focus:border-signal"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="font-sans text-xs text-muted">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 border border-border bg-background px-3 font-sans text-sm text-foreground outline-none focus:border-signal"
          />
        </div>

        <Button type="submit" size="lg" disabled={busy} className="mt-2">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 font-sans text-xs leading-relaxed text-muted">{note}</p>
    </div>
  );
}

export function SignOutButton() {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await getSupabaseBrowserClient()?.auth.signOut();
        window.location.reload();
      }}
    >
      Sign out
    </Button>
  );
}
