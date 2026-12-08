/**
 * The name, top left of every page.
 *
 * Set the way the Heartbeat Productions logo is set -- "heart" in Poppins
 * Light, "beat" in Poppins Bold -- so his name and his studio read as one
 * family: "Taher" bold and upright, "El Moataz Bellah" light beside it.
 * Bold where it should be, open and friendly everywhere else: a geometric
 * sans with round letters, title case rather than lowercase, so it is
 * confident and approachable without being casual. Poppins is one of the
 * deck's two faces, so nothing new comes into the brand.
 *
 * The Arabic follows the same bold/light split in IBM Plex Sans Arabic,
 * the Arabic sans that sits best beside Poppins.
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
  /** "paper" for light text on black, "ink" for dark text on paper. */
  tone?: "ink" | "paper";
}) {
  const [first, ...rest] = BRAND.name.split(" ");
  const [firstAr, ...restAr] = BRAND.nameAr.split(" ");
  return (
    <span className={cn("inline-flex flex-col items-start", className)}>
      <span
        className={cn(
          "whitespace-nowrap font-sans leading-none tracking-[-0.02em]",
          size === "lg"
            ? "text-4xl sm:text-5xl"
            : "text-[1.02rem] min-[400px]:text-[1.15rem] sm:text-[1.3rem]",
          tone === "paper" ? "text-white" : "text-foreground",
        )}
      >
        <span className="font-bold">{first}</span>{" "}
        <span className="font-light">{rest.join(" ")}</span>
      </span>
      <span
        lang="ar"
        dir="rtl"
        className={cn(
          "font-arabic leading-tight",
          size === "lg" ? "mt-2 text-2xl" : "mt-1 text-[0.8rem]",
          tone === "paper" ? "text-red-lit" : "text-signal",
        )}
      >
        <span className="font-bold">{firstAr}</span>{" "}
        <span className="font-light">{restAr.join(" ")}</span>
      </span>
    </span>
  );
}
