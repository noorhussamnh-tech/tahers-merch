/**
 * The two photographs and the social links, shared by the homepage's author
 * section and the footer. The About page itself is Taher's personal site,
 * carried over verbatim in content/about.html.
 */

export const ABOUT_IMAGES = {
  portrait: {
    base: "/images/about/taher-portrait",
    width: 1370,
    height: 1374,
    alt: "Taher El Moataz Bellah in a dark suit, in a wood-panelled room",
  },
  books: {
    base: "/images/about/taher-books",
    width: 1215,
    height: 1387,
    alt: "Taher El Moataz Bellah smiling behind copies of his books Einstein, El Da7ee7 and Princess Diana",
  },
} as const;

export const SOCIALS = [
  { label: "Instagram", handle: "@taherelmoataz", href: "https://www.instagram.com/taherelmoataz" },
  {
    label: "YouTube · Geopolitics",
    handle: "@taherelmoataz",
    href: "https://www.youtube.com/@taherelmoataz",
  },
  {
    label: "YouTube",
    handle: "@taherelmoatazbellah",
    href: "https://www.youtube.com/@taherelmoatazbellah",
  },
  {
    label: "Facebook",
    handle: "Taher El Moataz Bellah",
    href: "https://www.facebook.com/share/1Bc3uPxJoP/",
  },
  {
    label: "LinkedIn",
    handle: "in/taher-el-moataz-bellah",
    href: "https://www.linkedin.com/in/taher-el-moataz-bellah-005b10206",
  },
] as const;
