/**
 * /product/<slug>.
 *
 * The shop used to give each cap its own page, and those links live on in
 * video descriptions and old posts. Every one of them now lands on the
 * tickets, rather than on a 404.
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/product/$slug")({
  loader: () => {
    throw redirect({ to: "/", hash: "tickets" });
  },
});
