/**
 * The name, set as on taherelmoatazbellah.vercel.app: "Taher El Moataz
 * Bellah" in Cormorant Garamond, with طاهر المعتز بالله in Amiri, in the
 * brand's red. Used in the header, the footer and the About page, so the
 * name is written one way everywhere.
 */
import { BRAND } from "@/lib/catalog/copy";
import { cn } from "@/lib/utils";

export function Wordmark({
  className,
  size = "md",
  tone = "paper",
}: {
  className?: string;
  size?: "md" | "lg";
  /** "paper" for light text on charcoal, "ink" for dark text on paper. */
  tone?: "ink" | "paper";
}) {
  return (
    <span className={cn("inline-flex flex-col items-start", className)}>
      <span
        className={cn(
          "whitespace-nowrap font-display font-semibold leading-none tracking-[-0.01em]",
          size === "lg" ? "text-4xl sm:text-5xl" : "text-[1.3rem] sm:text-[1.45rem]",
          tone === "paper" ? "text-white" : "text-foreground",
        )}
      >
        {BRAND.name}
      </span>
      <span
        lang="ar"
        dir="rtl"
        className={cn(
          "font-headline leading-tight",
          size === "lg" ? "mt-2 text-3xl" : "mt-0.5 text-sm",
          tone === "paper" ? "text-red-lit" : "text-signal",
        )}
      >
        {BRAND.nameAr}
      </span>
    </span>
  );
}
