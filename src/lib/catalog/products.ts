/**
 * The catalogue: product copy and photography, in one place.
 *
 * What lives here is everything the *design* owns -- Taher's phrases, the
 * Arabic descriptions, and which photograph goes where. What deliberately
 * does NOT live here is price, stock and active status: those come from the
 * database, because a price in a bundle is a price a customer can edit.
 *
 * The store now sells one thing: entry to the launch night of Taher's novel.
 * The caps it used to sell are deactivated in the database (migration 0010),
 * not deleted, because past orders still point at them. A slug that is not
 * listed below never renders, whatever the database holds.
 */

export const PRODUCT_SLUGS = ["launch-ticket"] as const;

export type ProductSlug = (typeof PRODUCT_SLUGS)[number];

export function isProductSlug(value: string): value is ProductSlug {
  return (PRODUCT_SLUGS as readonly string[]).includes(value);
}

/** Which photograph this is. The gallery orders itself by this sequence. */
export type ImageView = "main" | "front" | "side" | "back" | "detail";

export const IMAGE_VIEW_ORDER: readonly ImageView[] = [
  "main",
  "front",
  "side",
  "back",
  "detail",
] as const;

export interface ProductImage {
  /** Stable id, used as a React key and as the gallery's selected value. */
  readonly id: string;
  readonly view: ImageView;
  /**
   * Path without extension, relative to /public.
   * `scripts/optimize-images.mjs` writes `<basePath>-<width>.avif|webp` beside
   * the original it was given, and the gallery builds its srcset from that.
   */
  readonly basePath: string;
  /** Arabic alt text. Describes the photograph, not the product name again. */
  readonly alt: string;
  /** Intrinsic size of the original, so the layout reserves the right box. */
  readonly width: number;
  readonly height: number;
  /**
   * True until a real photograph replaces it. A placeholder renders as a flat
   * SVG with no srcset, and the production checklist fails while any remain.
   */
  readonly placeholder: boolean;
}

export interface ProductContent {
  readonly slug: ProductSlug;
  /** Arabic product name. Also the <h*> for the product's section. */
  readonly name: string;
  /**
   * The phrase that carries the product, set in the signal red under the name.
   * Optional: a product can stand on its name and its photograph alone, and
   * both currently do.
   */
  readonly primaryPhrase?: string;
  /** The line under it. Smaller, muted. Optional for the same reason. */
  readonly secondaryPhrase?: string;
  /**
   * Shown once, small, as a photographic annotation -- never at the weight of
   * the two lines above. Absent on a product that has no third line.
   */
  readonly accentPhrase?: string;
  /**
   * The two lines written out as Taher says them, displayed once per page.
   * Only set where the brief asks for the complete phrase.
   */
  readonly fullPhrase?: string;
  /** One sentence. Appears beside the buy controls. */
  readonly description: string;
  /** A detail line under the description, e.g. what the ticket admits. */
  readonly detail?: string;
  readonly images: readonly ProductImage[];
}

/**
 * Widths the optimiser emits and the gallery offers. The gallery filters this
 * list by an image's intrinsic width, so a 1024px poster is only ever offered
 * at 480 and 768 plus the full-size jpg.
 */
export const IMAGE_WIDTHS = [480, 768, 1200, 1800] as const;

function photo(
  slug: ProductSlug,
  view: ImageView,
  alt: string,
  size: { width: number; height: number },
  ready: boolean,
): ProductImage {
  return {
    id: `${slug}-${view}`,
    view,
    basePath: `/images/products/${slug}/${view}`,
    alt,
    width: size.width,
    height: size.height,
    placeholder: !ready,
  };
}

/** Measured from the supplied poster, not guessed. */
const POSTER_SIZE = { width: 1024, height: 1536 };

/**
 * THE TICKET -- one entry ticket to the launch night.
 *
 * Price, seat count and whether it is on sale live in the database and are
 * set from /admin. Venue and time are not known yet; see `EVENT` in copy.ts.
 */
const LAUNCH_TICKET: ProductContent = {
  slug: "launch-ticket",
  name: "تذكرة «الحرب العالمية الثالثة»",
  primaryPhrase: "ليلة كوميدية",
  secondaryPhrase: "حفل إطلاق رواية «الحرب العالمية الثانية»",
  description:
    "تذكرة دخول لشخص واحد لليلة كوميدية مع علاء يس وطاهر المعتز بالله، احتفالًا بإطلاق رواية «الحرب العالمية الثانية».",
  detail:
    "التذكرة لشخص واحد، وتشمل الليلة الكوميدية ولقاء الكاتب وتوقيع الرواية. كود الـQR اللي بيظهر بعد الدفع هو تذكرتك على الباب.",
  images: [
    photo(
      "launch-ticket",
      "main",
      "بوستر «الحرب العالمية الثالثة» بأسلوب جريدة قديمة: طاهر المعتز بالله وعلى فمه شريط لاصق مكتوب عليه «مش كاتبه لأمي!»، وبجانبه علاء يس يغمز وفي يده ميكروفون. ليلة كوميدية، ٢٦ ديسمبر.",
      POSTER_SIZE,
      true,
    ),
  ],
};

export const PRODUCT_CONTENT: readonly ProductContent[] = [LAUNCH_TICKET];

const BY_SLUG = new Map<ProductSlug, ProductContent>(PRODUCT_CONTENT.map((p) => [p.slug, p]));

export function productContent(slug: ProductSlug): ProductContent {
  const content = BY_SLUG.get(slug);
  if (!content) throw new Error(`No catalogue content for slug "${slug}"`);
  return content;
}

/** The image a listing or a cart line should use. */
export function mainImage(slug: ProductSlug): ProductImage {
  const [first] = productContent(slug).images;
  if (!first) throw new Error(`No images configured for "${slug}"`);
  return first;
}

/** True once every image is real. Gates the production checklist. */
export function allPhotographySupplied(): boolean {
  return PRODUCT_CONTENT.every((p) => p.images.every((i) => !i.placeholder));
}
