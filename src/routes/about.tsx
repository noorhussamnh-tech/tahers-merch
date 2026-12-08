/**
 * About Taher: his personal site, as its own page inside the event site.
 *
 * The markup is taherelmoatazbellah.vercel.app's, unchanged except for image
 * paths (content/about.html), and its stylesheet is carried over scoped under
 * `.tem` (src/styles/about-tem.css). Keeping both verbatim is the point: the
 * About page IS his site, so the two can never drift into different brands.
 * To change a fact, edit content/about.html.
 *
 * The site's three small scripts -- the hero parallax, the timeline whose red
 * fill passes from one year's circle to the next as you scroll, and the
 * copy-email button -- are ported to the effect below.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { Ticket } from "lucide-react";
import { useEffect, useRef } from "react";

import aboutHtml from "../../content/about.html?raw";
import { SiteFooter } from "@/components/home-sections";
import { EVENT, UI, pageTitle } from "@/lib/catalog/copy";
import { SITE_ORIGIN } from "@/lib/seo/structured-data";

/** Split after the hero so the launch-night strap sits between it and the timeline. */
const SPLIT = "<!-- TIMELINE -->";
const HERO_HTML = aboutHtml.slice(0, aboutHtml.indexOf(SPLIT));
const REST_HTML = aboutHtml.slice(aboutHtml.indexOf(SPLIT));

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: pageTitle("About") },
      {
        name: "description",
        content:
          "Taher El Moataz Bellah: screenwriter of 30 El Da7ee7 episodes, author of seven books, and founder of Heartbeat Productions.",
      },
      { property: "og:title", content: pageTitle("About") },
      { property: "og:image", content: `${SITE_ORIGIN}/images/about/taher-portrait.jpg` },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/about` }],
  }),
  component: AboutPage,
});

function useAboutScripts(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cleanups: (() => void)[] = [];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Hero parallax.
    const hero = el.querySelector<HTMLElement>(".hero");
    const bg = el.querySelector<HTMLElement>(".hero-bg");
    if (hero && bg && !reduced) {
      let ticking = false;
      const move = () => {
        ticking = false;
        const h = hero.offsetHeight;
        const s = Math.min(window.scrollY, h);
        bg.style.transform = `translate3d(0,${(s * 0.3).toFixed(1)}px,0) scale(${(1 + (s / h) * 0.06).toFixed(4)})`;
      };
      const onScroll = () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(move);
        }
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      move();
      cleanups.push(() => window.removeEventListener("scroll", onScroll));
    }

    // Timeline: the red fill runs down the spine and each year's circle
    // turns red as it crosses the middle of the screen.
    const spine = el.querySelector<HTMLElement>("#spine");
    const fill = el.querySelector<HTMLElement>("#fill");
    if (spine && fill && fill.parentElement) {
      spine.classList.add("js");
      const track = fill.parentElement;
      const nodes = Array.from(spine.querySelectorAll<HTMLElement>(".node"));
      let tick = false;
      const update = () => {
        tick = false;
        const mark = window.innerHeight * 0.55;
        const r = track.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (mark - r.top) / r.height));
        fill.style.height = `${(p * 100).toFixed(2)}%`;
        for (const node of nodes) {
          const dot = node.querySelector(".dot")?.getBoundingClientRect();
          if (dot) node.classList.toggle("on", dot.top + dot.height / 2 <= mark);
        }
      };
      const onScroll = () => {
        if (!tick) {
          tick = true;
          requestAnimationFrame(update);
        }
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", update);
      update();
      cleanups.push(() => {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", update);
      });
    }

    // Copy the email address.
    const btn = el.querySelector<HTMLButtonElement>("#copy");
    const addr = el.querySelector<HTMLElement>("#addr");
    if (btn && addr) {
      const onClick = () => {
        const text = addr.textContent?.trim() ?? "";
        const done = () => {
          btn.textContent = "Copied";
          window.setTimeout(() => (btn.textContent = "Copy"), 1800);
        };
        void navigator.clipboard?.writeText(text).then(done, () => (btn.textContent = "Select it"));
      };
      btn.addEventListener("click", onClick);
      cleanups.push(() => btn.removeEventListener("click", onClick));
    }

    return () => cleanups.forEach((fn) => fn());
  }, [root]);
}

function AboutPage() {
  const root = useRef<HTMLDivElement>(null);
  useAboutScripts(root);

  return (
    <>
      <div ref={root} className="tem">
        <div dangerouslySetInnerHTML={{ __html: HERO_HTML }} />

        {/* The launch night, in his brand's red. */}
        <section className="border-y border-white/15 bg-poster text-white">
          <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-5 px-5 py-7 sm:flex-row sm:items-center sm:px-8">
            <div>
              <p className="label-sm text-white/75">New novel · Launch night</p>
              <p dir="rtl" className="mt-1 font-headline text-2xl leading-snug sm:text-3xl">
                {EVENT.occasion} · {EVENT.dateLine}
              </p>
            </div>
            <Link
              to="/"
              hash="tickets"
              className="cta inline-flex h-12 shrink-0 items-center gap-2 border border-white px-5 text-white transition-colors hover:bg-white hover:text-poster"
            >
              <Ticket className="h-4 w-4" aria-hidden />
              {UI.getTickets}
            </Link>
          </div>
        </section>

        <div dangerouslySetInnerHTML={{ __html: REST_HTML }} />
      </div>
      <SiteFooter />
    </>
  );
}
