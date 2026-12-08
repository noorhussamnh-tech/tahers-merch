/**
 * The name, as it is printed on his book covers: Arabic first and in full,
 * the English transliteration letterspaced underneath. Used in the header,
 * the footer and the About page so the name is written one way everywhere.
 */
import { BRAND } from "@/lib/catalog/copy";
import { cn } from "@/lib/utils";

export function Wordmark({
  className,
  size = "md",
  tone = "ink",
}: {
  className?: string;
  size?: "md" | "lg";
  tone?: "ink" | "paper";
}) {
  return (
    <span className={cn("inline-flex flex-col items-center leading-none", className)}>
      <span
        lang="ar"
        dir="rtl"
        className={cn(
          "font-headline leading-none",
          size === "lg" ? "text-4xl sm:text-5xl" : "text-[1.6rem] sm:text-[1.9rem]",
        )}
      >
        {BRAND.nameAr}
      </span>
      <span
        className={cn(
          "mt-1.5 whitespace-nowrap font-mono uppercase",
          size === "lg"
            ? "text-[0.7rem] tracking-[0.34em]"
            : "text-[0.5rem] tracking-[0.3em] sm:text-[0.56rem]",
          tone === "paper" ? "text-background/60" : "text-muted",
        )}
      >
        {BRAND.name}
      </span>
    </span>
  );
}
