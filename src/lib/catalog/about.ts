/**
 * The About page: Taher's personal site, inside the event site.
 *
 * Every fact here is carried over from taherelmoatazbellah.vercel.app, which
 * Taher's team approved. Add nothing that is not on that page or confirmed by
 * him -- a wrong number on a biography is worse than a missing one.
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

export const ROLES = ["Screenwriter", "Author", "Founder, Heartbeat Productions"] as const;

export const STANDFIRST =
  "He writes about power, history and the people behind the headlines, with stories built on research and told like thrillers.";

export const STATS = [
  { value: "30", label: "El Da7ee7 episodes written" },
  { value: "07", label: "Books in print" },
  { value: "20M", label: "Views on his WWII episode, the show’s most watched" },
  { value: "1B+", label: "Views across El Da7ee7" },
] as const;

export const BIO = [
  "Taher El Moataz Bellah is the screenwriter and bestselling author behind some of the most-watched and most-listened Arabic stories on YouTube, Storytel, Shahid and in print.",
  "He wrote 30 episodes of El Da7ee7, the biggest online show in the Arab world, including its most-watched episode. His books profile the people who bent history: a Russian president, a British princess, two rival icons of Black America, and the geniuses who changed how the world writes and thinks.",
  "Before writing full time he was a drilling engineer at BP. He holds an MBA from Harvard Business School and now runs Heartbeat Productions, a film studio taking Arab stories to global audiences.",
] as const;

export const AT_A_GLANCE = [
  {
    label: "Occupation",
    value: "Screenwriter, author, founder",
    note: "Heartbeat Productions · The Geopolitical Channel",
  },
  {
    label: "Education",
    value: "MBA, Harvard Business School, 2023",
    note: "Onsi Sawiris full scholar. Co-authored the Mohamed Salah case with Prof. Anita Elberse, the top-rated case among HBS students in 2023.",
  },
  {
    label: "",
    value: "BSc, American University in Cairo, 2014",
    note: "Petroleum & Energy Engineering, minor in Political Science. Cum Laude. Ahmed Zewail Prize for Excellence in Science & Humanities.",
  },
  {
    label: "Prior post",
    value: "Drilling Engineer, BP",
    note: "Contributed to $12M+ in annual cost savings on the Khazan field, Oman.",
  },
  { label: "Base", value: "Cairo, Egypt" },
] as const;

export const SCREEN = [
  {
    where: "YouTube · 2018–2020",
    title: "El Da7ee7",
    titleAr: "الدحيح",
    body: "Scriptwriter on the biggest online show in MENA. Thirty episodes, including the World War II episode at 20M views. Five of the show’s ten most-watched episodes are his.",
    figure: "5/10",
    figureLabel: "of the all-time top ten",
  },
  {
    where: "Shahid · 2020",
    title: "El Da7ee7 Museum",
    titleAr: "متحف الدحيح",
    body: "Wrote the Steve Jobs episode for the Middle East’s leading streaming platform.",
    figure: "MBC",
    figureLabel: "Shahid original",
  },
  {
    where: "Storytel · 2021–2023",
    title: "El Da7ee7a",
    titleAr: "الدحيحة",
    body: "Creator and screenwriter of the biographical audio series. Most-listened series in Egypt, Saudi Arabia and the UAE in 2022.",
    figure: "#1",
    figureLabel: "Storytel, three markets, 2022",
  },
] as const;

const STORYTEL_CAESAR =
  "https://www.storytel.com/tv/books/%D8%A7%D9%84%D9%82%D9%8A%D8%B5%D8%B1-%D8%A7%D9%84%D8%AA%D8%A7%D8%B1%D9%8A%D8%AE-%D8%A7%D9%84%D8%B3%D8%B1%D9%8A-%D9%84%D9%81%D9%84%D8%A7%D8%AF%D9%8A%D9%85%D9%8A%D8%B1-%D8%A8%D9%88%D8%AA%D9%8A%D9%86-2782840";

export interface Book {
  readonly cover: string;
  readonly titleAr: string;
  readonly title: string;
  readonly subject: string;
  readonly blurb: string;
  readonly note: string;
  readonly link?: { label: string; href: string };
}

export const BOOKS: readonly Book[] = [
  {
    cover: "caesar",
    titleAr: "القيصر",
    title: "Caesar: The Secret History of Vladimir Putin",
    subject: "Vladimir Putin",
    blurb:
      "How a KGB officer from Leningrad became the most consequential and least understood man in modern Russia.",
    note: "#1 audiobook in the UAE and Egypt",
    link: { label: "Listen on Storytel", href: STORYTEL_CAESAR },
  },
  {
    cover: "daheeh",
    titleAr: "الدحيح",
    title: "El Da7ee7: Behind the Scenes",
    subject: "El Da7ee7",
    blurb: "The inside story of the show that taught a generation to love history.",
    note: "Most-read Arabic book on Goodreads, 2021–2022",
  },
  {
    cover: "diana",
    titleAr: "الأميرة ديانا",
    title: "Princess Diana",
    subject: "Princess Diana",
    blurb: "A palace, a press pack and a princess who refused the script.",
    note: "Bestseller list, Cairo International Book Fair",
  },
  {
    cover: "blood-brothers",
    titleAr: "الأخوة الأعداء",
    title: "Blood Brothers",
    subject: "Ali & Malcolm X",
    blurb:
      "Muhammad Ali and Malcolm X: a friendship, a faith and a split that shaped Black America.",
    note: "El Da7ee7a series · Kayan × Storytel",
  },
  {
    cover: "geniuses",
    titleAr: "عباقرة الكتابة",
    title: "Geniuses of Writing",
    subject: "Mahfouz · Rowling · Nolan",
    blurb:
      "Naguib Mahfouz, J.K. Rowling and Christopher Nolan, and how each built a world on the page.",
    note: "Kayan × Storytel",
  },
  {
    cover: "einstein",
    titleAr: "أينشتاين",
    title: "Einstein",
    subject: "Albert Einstein",
    blurb:
      "The patent clerk who rewrote time, and the politics that chased him across a continent.",
    note: "El Da7ee7a series · Kayan × Storytel",
  },
  {
    cover: "student-movement",
    titleAr: "الحركة الطلابية في الجامعة الأمريكية",
    title: "The Student Movement at the American University in Cairo",
    subject: "AUC, Cairo",
    blurb: "A history of campus activism, written by a former president of the AUC Student Union.",
    note: "Non-fiction · political history",
  },
];

export const TIMELINE = [
  {
    year: "2012",
    where: "American University in Cairo",
    title: "Student Union President",
    body: "Negotiated a cut in tuition fees and more student seats on university committees, and founded an Emergency Relief Fund for campus workers and staff.",
  },
  {
    year: "2014",
    where: "Graduation, AUC",
    title: "Ahmed Zewail Prize",
    body: "Cum Laude in Petroleum & Energy Engineering with a minor in Political Science, on the Dean’s List for eight semesters.",
  },
  {
    year: "2016",
    where: "Cairo · Oman",
    title: "Drilling Engineer, BP",
    body: "Four years in the oil industry, contributing to more than $12M in annual cost savings on the Khazan field in Oman.",
  },
  {
    year: "2018",
    where: "YouTube",
    title: "Writing El Da7ee7",
    body: "Joins the writers’ room of the biggest online show in the Arab world. His World War II episode becomes the show’s most watched at 20M views.",
  },
  {
    year: "2019",
    where: "Kayan · Dar El Shorouk",
    title: "The first books",
    body: "Starts publishing biographies of the people who shaped power and culture, from Vladimir Putin and Princess Diana to Muhammad Ali, Malcolm X and Einstein.",
  },
  {
    year: "2020",
    where: "Shahid · Sync School",
    title: "Shahid & the classroom",
    body: "Writes the Steve Jobs episode of El Da7ee7 Museum, and begins teaching storytelling workshops for writers and for teams at Roche, AstraZeneca and Apache.",
  },
  {
    year: "2021",
    where: "Boston · Storytel",
    title: "Harvard & Storytel",
    body: "Starts his MBA at Harvard Business School on the Onsi Sawiris full scholarship, and launches El Da7ee7a, 2022’s most-listened series in Egypt, Saudi Arabia and the UAE.",
  },
  {
    year: "2023",
    where: "Founder & Screenwriter",
    title: "Heartbeat Productions",
    body: "Graduates from HBS with a top-rated case study on Mohamed Salah, and founds a film studio to take Arab stories to global audiences. First feature, Unicorn, enters pre-production.",
  },
  {
    year: "2026",
    where: "Founder & Presenter",
    title: "The Geopolitical Channel",
    body: "Steps in front of the camera with his own YouTube channel on the conflicts, alliances and power plays shaping the region.",
  },
] as const;

export const NOW = [
  {
    kicker: "Film · Founder & Screenwriter",
    title: "Heartbeat Productions",
    years: "2023–",
    body: "A film studio making Arab stories the whole world feels. First film, Unicorn: What Are You Willing to Lose for a Billion Dollars?, is in pre-production.",
    link: {
      label: "Follow on LinkedIn",
      href: "https://www.linkedin.com/company/heartbeatproductions/",
    },
  },
  {
    kicker: "YouTube · Founder & Presenter",
    title: "The Geopolitical Channel",
    years: "2026–",
    body: "Taher in front of the camera, breaking down the conflicts, alliances and power plays that shape the region and the world.",
    link: { label: "Watch on YouTube", href: "https://www.youtube.com/@taherelmoataz" },
  },
  {
    kicker: "Harvard Business School · Case study",
    title: "Mohamed Salah",
    years: "2023",
    body: "Co-authored with Prof. Anita Elberse. The top-rated case among HBS students in 2023.",
    link: {
      label: "Read the case at HBS",
      href: "https://www.hbs.edu/faculty/Pages/item.aspx?num=64754",
    },
  },
] as const;

export const WORKSHOP_CLIENTS = ["Roche", "AstraZeneca", "Apache", "Sync School"] as const;

export const CONTACT_EMAIL = "taherelmoataz@gmail.com";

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
