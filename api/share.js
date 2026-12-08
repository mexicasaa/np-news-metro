// @ts-nocheck
import "./_suppressWarnings.js";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.VITE_SUPABASE_URL || "https://bogjmdyolhazzvicjrjl.supabase.co";
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvZ2ptZHlvbGhhenp2aWNqcmpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NDcxNDAsImV4cCI6MjEwNDAyMzE0MH0.taOdcGmN6pQ3sfuIC2UIVkSV-8j0Y_wuXS-7Un4xo_0";

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
  realtime: { createClient: () => null }
});

const SITE_ORIGIN = "https://www.npnewsmetro.com";
const DEFAULT_OG_IMAGE = "https://www.npnewsmetro.com/uploads/logo-circle.png";
const ENTITY_NAME = "NP News Metro Media Network Pvt. Ltd.";
const CANONICAL_EMAIL = "editorial@npnewsmetro.in";
const GRIEVANCE_OFFICER = "Mr. Anuj Sharma";
const POLICY_UPDATED_DATE = "December 2026";
const OFFICE_ADDRESS = "Shiv Mandir Marg, Mandawali, Delhi - 110092";
const ADSENSE_PUBLISHER_ID = "ca-pub-6758961188222479";

const shareWarmCache = new Map();
const SHARE_CACHE_TTL = 15 * 60 * 1000; // 15 minutes

// Shared related articles pool to eliminate repetitive DB queries across crawler requests
let cachedRelatedPool = null;
let cachedRelatedPoolTime = 0;
const RELATED_POOL_TTL = 15 * 60 * 1000; // 15 minutes

function normalizeCategorySlug(rawSlug) {
  const clean = String(rawSlug || "india").toLowerCase().trim();
  if (clean === "economy") return "business";
  if (clean === "metromat" || clean === "metro-mat") return "opinion";
  return clean || "india";
}

function isValidPublishedArticle(item) {
  if (!item || !item.slug || !item.title) return false;
  if (
    item.slug === "auto-draft" ||
    item.slug.startsWith("auto-draft") ||
    item.slug === "draft" ||
    item.slug.includes("unauthorized") ||
    item.title === "Unauthorized Article Attempt"
  ) {
    return false;
  }
  return true;
}

async function getRelatedArticlesPool() {
  if (cachedRelatedPool && (Date.now() - cachedRelatedPoolTime < RELATED_POOL_TTL)) {
    return cachedRelatedPool;
  }
  try {
    const { data } = await supabase
      .from("articles")
      .select("title, title_hi, slug, excerpt, dek_hi, categories(slug, name)")
      .eq("status", "published")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(15);
    if (data && data.length > 0) {
      const cleaned = data.filter(isValidPublishedArticle);
      cachedRelatedPool = cleaned;
      cachedRelatedPoolTime = Date.now();
      return cleaned;
    }
  } catch {}
  return cachedRelatedPool || [];
}

function setShareCache(key, html) {
  const htmlStr = typeof html === "string" ? html : html?.html;
  if (!htmlStr) return;
  if (shareWarmCache.size > 500) {
    const oldestKey = shareWarmCache.keys().next().value;
    if (oldestKey) shareWarmCache.delete(oldestKey);
  }
  shareWarmCache.set(key, { html: htmlStr, timestamp: Date.now() });
}

const KNOWN_AUTHOR_PROFILES = [
  {
    slug: "editorial",
    isEditorialDesk: true,
    matchSlugs: [
      "editorial", "author-editorial", "editorial-desk", "editorial-board",
      "np-news-metro-bureau", "np-news-desk", "np-bureau", "bureau",
      "staff-reporter", "staff-correspondent", "news-desk", "contributor"
    ],
    matchTokens: ["editorial", "bureau", "desk", "np news", "staff", "संपादकीय", "ब्यूरो", "डेस्क", "रिपोर्टर"],
    name: "NP News Metro Editorial Desk",
    nameHi: "एनपी न्यूज़ मेट्रो संपादकीय डेस्क",
    role: "Official Newsroom Bureau & Editorial Desk • NP News Metro",
    avatar: DEFAULT_OG_IMAGE,
    bio: "The NP News Metro Editorial Desk is our central newsroom collective of editors, bureau chiefs, policy analysts, and ground correspondents delivering fact-verified breaking news, governance analysis, and investigative journalism across India in Hindi and English.",
    orFilter: "author_name.ilike.%Editorial%,author_name.ilike.%Bureau%,author_name.ilike.%Desk%,author_name.ilike.%NP News%,author_name.ilike.%Staff%,author_name.ilike.%संपादकीय%,author_name.ilike.%ब्यूरो%,author_name.ilike.%डेस्क%,author_name.ilike.%रिपोर्टर%"
  },
  {
    slug: "neeraj-kumar-pandey",
    matchSlugs: ["author-1", "author-neeraj-pandey", "neeraj-kumar-pandey", "neeraj-pandey", "04ad79d9-d871-4099-a633-bcb7a1e35055"],
    matchTokens: ["neeraj", "नीरज"],
    name: "Neeraj Kumar Pandey",
    nameHi: "नीरज पाण्डेय",
    role: "Editor-in-Chief & Senior Correspondent • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/neeraj-pandey.jpg",
    bio: "Editor-in-Chief at NP News Metro, leading national reporting, field investigations, parliamentary coverage, and newsroom editorial standards.",
    orFilter: "author_name.ilike.%नीरज%,author_name.ilike.%Neeraj%"
  },
  {
    slug: "dr-deepak-goswami",
    matchSlugs: ["author-2", "author-deepak-goswami", "dr-deepak-goswami"],
    matchTokens: ["deepak", "दीपक"],
    name: "Dr. Deepak Goswami",
    nameHi: "डॉ. दीपक गोस्वामी",
    role: "मानवीय व्यवहार वैज्ञानिक व लेखक • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/dr-deepak-goswami.jpg",
    bio: "डॉ. दीपक गोस्वामी मानवीय व्यवहार वैज्ञानिक तथा आदर्श संस्कार शाला (भारत) के राष्ट्रीय समन्वयक हैं। वे कृषि अर्थशास्त्र, ऊर्जा नीति, जन-संस्कृति और सामाजिक-आर्थिक संतुलन पर विचारोत्तेजक शोध व लेखन करते हैं।",
    orFilter: "author_name.ilike.%दीपक गोस्वामी%,author_name.ilike.%Deepak Goswami%,author_name.ilike.%दीपक%"
  },
  {
    slug: "bholeshwar-upmanyu",
    matchSlugs: ["author-bholeshwar-upmanyu", "bholeshwar-upmanyu"],
    matchTokens: ["bholeshwar", "भोलेश्वर"],
    name: "Bholeshwar Upmanyu",
    nameHi: "भोलेश्वर उपमन्यु",
    role: "Advisory Board Member & Veteran Journalist • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/bholeshwar-upmanyu.jpg",
    bio: "Advisory Board Member at NP News Metro and veteran journalist, guiding grassroots reporting, regional investigative journalism, and journalistic integrity across Braj & NCR.",
    orFilter: "author_name.ilike.%भोलेश्वर%,author_name.ilike.%Bholeshwar%"
  },
  {
    slug: "chetan-sharma",
    matchSlugs: ["author-chetan-sharma", "chetan-sharma"],
    matchTokens: ["chetan", "चेतन"],
    name: "Chetan Sharma",
    nameHi: "चेतन शर्मा",
    role: "Editor-in-Chief • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/chetan-sharma.jpg",
    bio: "Editor-in-Chief at NP News Metro, directing newsroom policy, strategic investigations, breaking coverage, and editorial integrity.",
    orFilter: "author_name.ilike.%चेतन%,author_name.ilike.%Chetan%"
  },
  {
    slug: "umang-pandey",
    matchSlugs: ["author-umang-pandey", "umang-pandey"],
    matchTokens: ["umang", "उमंग"],
    name: "Umang Pandey",
    nameHi: "उमंग पाण्डेय",
    role: "Founder & Chief Technology Officer • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/umang-pandey.jpg",
    bio: "Founder & Chief Technology Officer (CTO) of NP News Metro, architecting high-performance digital publishing infrastructure, platform engineering, and editorial integrity frameworks.",
    orFilter: "author_name.ilike.%उमंग%,author_name.ilike.%Umang%"
  },
  {
    slug: "dr-neelima-pandey",
    matchSlugs: ["author-dr-neelima-pandey", "dr-neelima-pandey"],
    matchTokens: ["neelima", "नीलिमा"],
    name: "Dr. Neelima Pandey",
    nameHi: "डॉ. नीलिमा पाण्डेय",
    role: "Chief Mentor & Advisor • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/dr-neelima-pandey.jpg",
    bio: "Chief Mentor and Advisory Patron at NP News Metro; distinguished educator, accomplished litterateur, and celebrated poet guiding our ethical, educational, and cultural vision.",
    orFilter: "author_name.ilike.%नीलिमा%,author_name.ilike.%Neelima%"
  },
  {
    slug: "diwan-chand-arya",
    matchSlugs: ["author-diwan-chand-arya", "diwan-chand-arya"],
    matchTokens: ["diwan", "dc arya", "दीवान"],
    name: "Diwan Chand Arya (D. C. Arya)",
    nameHi: "दीवान चंद आर्य (डी. सी. आर्य)",
    role: "Advisory Board Member • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/diwan-chand-arya.jpg",
    bio: "Advisory Board Member at NP News Metro, providing strategic guidance on institutional governance, community affairs, and public integrity.",
    orFilter: "author_name.ilike.%दीवान%,author_name.ilike.%Diwan%"
  },
  {
    slug: "raj-kumar-agarwal",
    matchSlugs: ["author-raj-kumar-agarwal", "raj-kumar-agarwal"],
    matchTokens: ["raj kumar", "agarwal", "राज कुमार"],
    name: "Raj Kumar Agarwal",
    nameHi: "राज कुमार अग्रवाल",
    role: "Advisory Board Member • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/raj-kumar-agarwal.png",
    bio: "Advisory Board Member at NP News Metro, advising on economic policy, enterprise sustainability, media ethics, and societal development.",
    orFilter: "author_name.ilike.%राज कुमार%,author_name.ilike.%Raj Kumar%"
  },
  {
    slug: "krishna-nand-shastri",
    matchSlugs: ["author-krishna-nand-shastri", "krishna-nand-shastri"],
    matchTokens: ["krishna nand", "shastri", "कृष्ण नंद"],
    name: "Pt. Krishna Nand Shastri (Advocate)",
    nameHi: "पं. कृष्ण नंद शास्त्री (अधिवक्ता)",
    role: "Financial and Law Advisory Board Member • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/krishna-nand-shastri.jpg",
    bio: "Financial and Law Advisory Board Member at NP News Metro, providing strategic legal guidance, regulatory compliance, financial governance, and statutory oversight.",
    orFilter: "author_name.ilike.%कृष्ण नंद%,author_name.ilike.%Krishna Nand%"
  },
  {
    slug: "bhawana-pandey",
    matchSlugs: ["author-bhawana-pandey", "bhawana-pandey"],
    matchTokens: ["bhawana", "भावना"],
    name: "Bhawana Pandey",
    nameHi: "भावना पाण्डेय",
    role: "Social Media Manager • NP News Metro",
    avatar: DEFAULT_OG_IMAGE,
    bio: "Social Media Manager at NP News Metro, spearheading digital audience growth, multimedia engagement, and multi-channel content distribution.",
    orFilter: "author_name.ilike.%भावना%,author_name.ilike.%Bhawana%"
  },
  {
    slug: "purnima-mishra",
    matchSlugs: ["author-purnima-mishra", "purnima-mishra"],
    matchTokens: ["purnima", "पूर्णिमा", "पुर्णिमा"],
    name: "Purnima Mishra",
    nameHi: "पूर्णिमा मिश्रा",
    role: "Senior Reporter • NP News Metro",
    avatar: DEFAULT_OG_IMAGE,
    bio: "Senior Reporter at NP News Metro, covering public policy, socio-economic developments, civic issues, and grassroots investigative journalism.",
    orFilter: "author_name.ilike.%पूर्णिमा%,author_name.ilike.%पुर्णिमा%,author_name.ilike.%Purnima%"
  },
  {
    slug: "laxmi-kant-mishra",
    matchSlugs: ["author-laxmi-kant-mishra", "laxmi-kant-mishra"],
    matchTokens: ["laxmi", "लक्ष्मी"],
    name: "Laxmi Kant Mishra",
    nameHi: "लक्ष्मी कांत मिश्रा",
    role: "Reporter • NP News Metro",
    avatar: "https://www.npnewsmetro.com/uploads/laxmi-kant-mishra.jpg",
    bio: "Reporter at NP News Metro, reporting on regional politics, civic infrastructure, law & justice, and local community updates.",
    orFilter: "author_name.ilike.%लक्ष्मी%,author_name.ilike.%Laxmi%"
  },
  {
    slug: "cl-tripathi",
    matchSlugs: ["author-cl-tripathi", "cl-tripathi"],
    matchTokens: ["tripathi", "त्रिपाठी"],
    name: "CL Tripathi",
    nameHi: "सी. एल. त्रिपाठी",
    role: "Senior Reporter • NP News Metro",
    avatar: DEFAULT_OG_IMAGE,
    bio: "Senior Reporter at NP News Metro, specializing in ground-level political investigations, legislative developments, civic affairs, and grassroots reporting.",
    orFilter: "author_name.ilike.%त्रिपाठी%,author_name.ilike.%Tripathi%"
  },
  {
    slug: "siddharth-varma",
    matchSlugs: ["author-siddharth-varma", "siddharth-varma"],
    matchTokens: ["siddharth", "सिद्धार्थ"],
    name: "Siddharth Varma",
    nameHi: "सिद्धार्थ वर्मा",
    role: "Senior National Affairs Editor • NP News Metro",
    avatar: DEFAULT_OG_IMAGE,
    bio: "Senior National Affairs Editor covering Indian politics, parliamentary policy, and national security.",
    orFilter: "author_name.ilike.%सिद्धार्थ%,author_name.ilike.%Siddharth%"
  }
];

function resolveKnownAuthorBySlug(slug) {
  if (!slug) return null;
  const lower = String(slug).toLowerCase().trim();
  return KNOWN_AUTHOR_PROFILES.find(
    (p) =>
      p.matchSlugs.includes(lower) ||
      p.slug === lower ||
      p.matchTokens.some((tok) => lower.includes(tok))
  ) || null;
}

function resolveAuthorSlugFromName(authorName) {
  if (!authorName) return "editorial";
  const raw = String(authorName);
  const lower = raw.toLowerCase().trim();
  const matched = KNOWN_AUTHOR_PROFILES.find((p) =>
    p.matchTokens.some((tok) => lower.includes(tok) || raw.includes(tok))
  );
  if (matched) return matched.slug;
  return lower.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "editorial";
}

function getAbsoluteUrl(img, slug) {
  if (!img || typeof img !== "string" || !img.trim()) return DEFAULT_OG_IMAGE;
  const trimmed = img.trim();
  if (trimmed.startsWith("data:")) {
    if (slug) {
      return `${SITE_ORIGIN}/api/image?slug=${encodeURIComponent(slug)}`;
    }
    return DEFAULT_OG_IMAGE;
  }
  if (trimmed.includes("pub-a4495fe3c1c741f2a1c8d8cd43ce064f.r2.dev")) {
    return trimmed.replace("https://pub-a4495fe3c1c741f2a1c8d8cd43ce064f.r2.dev", "https://cdn.npnewsmetro.com");
  }
  if (/^https?:\/\/pub-[a-zA-Z0-9]+\.r2\.dev/.test(trimmed)) {
    return trimmed.replace(/^https?:\/\/pub-[a-zA-Z0-9]+\.r2\.dev/, "https://cdn.npnewsmetro.com");
  }
  if (trimmed.includes("supabase.co/storage/v1/object/public/")) {
    const pathAfter = trimmed.split("/storage/v1/object/public/")[1];
    if (pathAfter) {
      return `https://cdn.npnewsmetro.com/${pathAfter.replace(/^\/+/, "")}`;
    }
    return DEFAULT_OG_IMAGE;
  }
  if (trimmed.includes("supabase.co/storage/v1/render/image/public/")) {
    const pathAfter = trimmed.split("/storage/v1/render/image/public/")[1]?.split("?")[0];
    if (pathAfter) {
      return `https://cdn.npnewsmetro.com/${pathAfter.replace(/^\/+/, "")}`;
    }
    return DEFAULT_OG_IMAGE;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    if (trimmed.includes("images.unsplash.com")) {
      try {
        const u = new URL(trimmed);
        u.searchParams.set("w", "1200");
        u.searchParams.set("q", "75");
        u.searchParams.set("auto", "format");
        return u.toString();
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${SITE_ORIGIN}${cleanPath}`;
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function sendResponse(res, statusCode, contentType, body, isBypass = false) {
  res.statusCode = statusCode;
  if (typeof res.setHeader === "function") {
    res.setHeader("Content-Type", contentType);
    if (statusCode >= 400) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      if (statusCode === 503) {
        res.setHeader("Retry-After", "60");
      }
    } else {
      const cacheControl = isBypass
        ? "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
        : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
      res.setHeader("Cache-Control", cacheControl);
    }
  }
  if (typeof res.status === "function" && typeof res.send === "function") {
    return res.status(statusCode).send(body);
  }
  return res.end(body);
}

const REAL_CATEGORY_SLUGS = new Set([
  "india", "politics", "social", "opinion", "business", "lifestyle",
  "crime", "astrology", "entertainment", "sports", "religion", "technology", "world"
]);

const CATEGORY_NAMES = {
  india: "India & National",
  politics: "Politics",
  business: "Business & Economy",
  economy: "Business & Economy",
  technology: "Technology & AI",
  world: "World News",
  sports: "Sports",
  entertainment: "Entertainment",
  lifestyle: "Lifestyle & Health",
  opinion: "Opinion & Editorial",
  metromat: "Metromat — Editorial Voice, Opinions & Public Pulse",
  "metro-mat": "Metromat — Editorial Voice, Opinions & Public Pulse",
  videos: "Videos & Broadcasts",
  photos: "Photo Galleries & Visual Journalism",
  gallery: "Photo Galleries & Visual Journalism",
  social: "Social & Community",
  astrology: "Astrology & Horoscope",
  crime: "Crime & Legal",
  religion: "Spiritual & Religion",
  latest: "Latest News",
  trending: "Trending News"
};

function getOrganizationJsonLd() {
  return {
    "@type": "NewsMediaOrganization",
    "@id": `${SITE_ORIGIN}/#organization`,
    "name": "NP News Metro",
    "legalName": ENTITY_NAME,
    "email": CANONICAL_EMAIL,
    "url": SITE_ORIGIN,
    "logo": {
      "@type": "ImageObject",
      "url": `${SITE_ORIGIN}/logo.png`,
      "width": 600,
      "height": 120
    },
    "publishingPrinciples": `${SITE_ORIGIN}/ethics`,
    "correctionsPolicy": `${SITE_ORIGIN}/corrections`,
    "ethicsPolicy": `${SITE_ORIGIN}/ethics`,
    "masthead": `${SITE_ORIGIN}/editorial-team`,
    "diversityPolicy": `${SITE_ORIGIN}/about`,
    "identifier": [
      { "@type": "PropertyValue", "propertyID": "RNI", "name": "RNI Title Code", "value": "DEL HIN/2010/31544" },
      { "@type": "PropertyValue", "propertyID": "UDYAM", "name": "MSME Udyam Registration", "value": "UDYAM-DL-02-0131551" }
    ],
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Shiv Mandir Marg, Mandawali",
      "addressLocality": "Delhi",
      "postalCode": "110092",
      "addressRegion": "Delhi",
      "addressCountry": "IN"
    },
    "sameAs": [
      "https://twitter.com/NPNewsMetro",
      "https://www.youtube.com/@NPNewsMetro"
    ]
  };
}

// ---------------------------------------------------------------------------
// STATIC LEGAL & TRUST PAGES (Locked Contracts + Full E-E-A-T & AdSense Parity)
// ---------------------------------------------------------------------------
const STATIC_PAGES = {
  privacy: {
    slug: "privacy",
    title: "Privacy Policy | NP News Metro — Data Protection & AdSense Compliance",
    description: "NP News Metro Privacy Policy detailing data sovereignty, cookies, Google AdSense disclosures, and adherence to the Digital Personal Data Protection Act, 2023.",
    heading: "Privacy Policy (गोपनीयता नीति)",
    subheading: `Last Updated: ${POLICY_UPDATED_DATE} • Publisher: ${ENTITY_NAME} • Compliant with DPDP Act 2023, IT Act 2000 & Google Publisher Policies`,
    sections: [
      {
        heading: "1. Overview & Commitment to Data Privacy",
        paragraphs: [
          `${ENTITY_NAME} ("NP News Metro", "we", "our", or "us", accessible via https://www.npnewsmetro.com) is committed to protecting the privacy, confidentiality, and data sovereignty of our readers, subscribers, and partners. This Privacy Policy details how personal information is collected, processed, and safeguarded across our digital newspaper platform, mobile views, RSS feeds, and newsletters.`,
          `Our data handling practices conform to the Digital Personal Data Protection Act, 2023 (DPDP Act 2023), the Information Technology Act, 2000, and applicable digital publishing standards.`
        ]
      },
      {
        heading: "2. Information We Collect",
        paragraphs: [
          `A. Information Voluntarily Provided: When readers subscribe to our news briefings, comment on articles, or reach out via our Contact Us form, we collect identifying details including name, email address, subject, and message contents.`,
          `B. Automated Technical Metadata: For cybersecurity defense, spam prevention, and Core Web Vitals optimization, our edge network records anonymized IP addresses, browser types, device specifications, referring URLs, and timestamps.`
        ]
      },
      {
        heading: "3. Cookies, Web Beacons & Third-Party Advertising (Google AdSense Disclosure)",
        paragraphs: [
          `NP News Metro uses HTTP cookies and browser local storage to remember language selections (Hindi/English), consent preferences, and display settings.`,
          `IMPORTANT THIRD-PARTY ADVERTISING DISCLOSURE:`,
          `• Google, as a third-party vendor, uses cookies (including advertising cookies) to serve advertisements on npnewsmetro.com.`,
          `• Google's use of advertising cookies enables it and its certified advertising partners to serve relevant advertisements to readers based on their visits to this website and other destinations across the Internet.`,
          `• Readers may opt out of personalized advertising by visiting Google Ads Settings at https://adssettings.google.com or through www.aboutads.info.`,
          `• Readers can also manage Essential, Analytics, and Advertising cookie preferences at any time via our Cookie Settings control or browser preferences.`
        ]
      },
      {
        heading: "4. Zero-Sale Guarantee & Reader Data Security",
        paragraphs: [
          `We operate under an absolute Zero-Sale Guarantee: ${ENTITY_NAME} NEVER sells, rents, monetizes, or trades reader personal information with third-party data brokers, telemarketers, or marketing aggregators.`,
          `All network transmissions are safeguarded via TLS 1.3 encryption and access-controlled cloud infrastructure.`
        ]
      },
      {
        heading: "5. Legal Rights Under the DPDP Act 2023",
        paragraphs: [
          `Under India's Digital Personal Data Protection Act, 2023, readers have the right to access their stored personal records, request corrections of inaccuracies, or request erasure of their data from our systems. For data inquiries, please contact ${CANONICAL_EMAIL}.`
        ]
      },
      {
        heading: "6. Children's Privacy",
        paragraphs: [
          `NP News Metro is a general news and current-affairs publication. We do not knowingly solicit, collect, or retain personal data from children under 13 years of age. If you believe a minor has submitted personal data, notify us at ${CANONICAL_EMAIL} for prompt deletion.`
        ]
      },
      {
        heading: "7. Grievance Officer & Contact Information",
        paragraphs: [
          `In accordance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, inquiries, grievances, or legal notices may be addressed to:`,
          `Publisher Entity: ${ENTITY_NAME} (RNI: DEL HIN/2010/31544 | MSME Udyam: UDYAM-DL-02-0131551) | Grievance Officer: ${GRIEVANCE_OFFICER} | Email: ${CANONICAL_EMAIL} | Address: ${OFFICE_ADDRESS}.`
        ]
      }
    ]
  },
  about: {
    slug: "about",
    title: "About Us | NP News Metro — Real News. Real Impact.",
    description: "NP News Metro is an independent digital newspaper operated by NP News Metro Media Network Pvt. Ltd., delivering investigative journalism and public-interest reporting across India.",
    heading: "About NP News Metro (हमारे बारे में)",
    subheading: `Real News. Real Impact. Published by ${ENTITY_NAME} • RNI: DEL HIN/2010/31544 • MSME: UDYAM-DL-02-0131551`,
    sections: [
      {
        heading: "1. Mission & Editorial Philosophy",
        paragraphs: [
          `NP News Metro, published by ${ENTITY_NAME}, was established with a singular mission: to deliver independent, fearless, and fact-verified journalism that empowers citizens and strengthens democratic accountability.`,
          `Our newsroom covers national politics, state governance, business & economy, agriculture, technology, courts, sports, and cultural heritage, presenting stories in both Hindi and English.`
        ]
      },
      {
        heading: "2. Institutional Leadership & Governance",
        paragraphs: [
          `NP News Metro maintains an editorial firewall between journalism and commercial operations:`,
          `• Founder & Chief Technology Officer (CTO): Umang Pandey, architecting digital news infrastructure, editorial integrity systems, and platform security.`,
          `• Editors-in-Chief: Neeraj Kumar Pandey and Chetan Sharma, leading national reporting, newsroom policy, and investigative journalism.`,
          `• Chief Mentor & Advisory Patron: Dr. Neelima Pandey, guiding our ethical, educational, and cultural vision.`,
          `• Advisory Board Members: Diwan Chand Arya (D. C. Arya), Raj Kumar Agarwal, Pt. Krishna Nand Shastri (Advocate), and Bholeshwar Upmanyu.`
        ]
      },
      {
        heading: "3. Press Council Code & Fact Verification",
        paragraphs: [
          `NP News Metro adheres strictly to the Journalistic Code of Ethics established by the Press Council of India. Published reports undergo editorial verification against primary records and on-ground reporting.`
        ]
      },
      {
        heading: "4. Statutory Details & Headquarters",
        paragraphs: [
          `Publisher: ${ENTITY_NAME} | RNI Reg.: DEL HIN/2010/31544 (by Metromat Delhi) | MSME Udyam: UDYAM-DL-02-0131551 | Address: ${OFFICE_ADDRESS} | Editorial Contact: ${CANONICAL_EMAIL}.`
        ]
      }
    ]
  },
  contact: {
    slug: "contact",
    title: "Contact Us | NP News Metro Newsroom & Editorial Bureau",
    description: "Contact NP News Metro editors, investigative desks, and our Grievance Officer.",
    heading: "Contact the Newsroom (संपर्क सूत्र)",
    subheading: `Connect with ${ENTITY_NAME} editorial leadership, reporting desks, and statutory grievance redressal.`,
    sections: [
      {
        heading: "1. Official Editorial, News Tips & General Inquiries",
        paragraphs: [
          `For breaking news leads, story submissions, corrections, commercial inquiries, or general correspondence:`,
          `• Official Email: ${CANONICAL_EMAIL}`,
          `• Phone Helplines: 9716125425 / 9968219486`,
          `• Official Address: ${OFFICE_ADDRESS}`
        ]
      },
      {
        heading: "2. Grievance Officer & Statutory Desk (IT Rules 2021)",
        paragraphs: [
          `In compliance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021:`,
          `• Publisher Entity: ${ENTITY_NAME} (RNI: DEL HIN/2010/31544 | MSME Udyam: UDYAM-DL-02-0131551)`,
          `• Grievance Officer: ${GRIEVANCE_OFFICER}`,
          `• Email: ${CANONICAL_EMAIL}`,
          `• Address: ${OFFICE_ADDRESS}`,
          `• Response Timeline: Acknowledgment within 24 hours; resolution within 15 days as mandated by law.`
        ]
      },
      {
        heading: "3. Online Contact Form",
        paragraphs: [
          `Readers may also submit structured messages, news tips, or correction requests directly using the interactive Contact Form on https://www.npnewsmetro.com/contact.`
        ]
      }
    ]
  },
  terms: {
    slug: "terms",
    title: "Terms & Conditions | NP News Metro",
    description: "Terms and conditions governing reader access, intellectual property, and statutory grievance redressal for NP News Metro.",
    heading: "Terms & Conditions of Service (नियम एवं शर्तें)",
    subheading: `Last Updated: ${POLICY_UPDATED_DATE} • Publisher: ${ENTITY_NAME} • Legally binding terms governing npnewsmetro.com`,
    sections: [
      {
        heading: "1. Acceptance of Terms",
        paragraphs: [
          `By accessing, browsing, or subscribing to NP News Metro (https://www.npnewsmetro.com), operated by ${ENTITY_NAME}, you agree to be bound by these Terms & Conditions, our Privacy Policy, and applicable laws of the Republic of India.`
        ]
      },
      {
        heading: "2. Intellectual Property & Copyright",
        paragraphs: [
          `All articles, investigative reports, photographs, graphics, videos, and trademarks published on NP News Metro are the intellectual property of ${ENTITY_NAME} (MSME Udyam: UDYAM-DL-02-0131551 | RNI: DEL HIN/2010/31544) and protected under the Indian Copyright Act, 1957. Unauthorized reproduction, bulk automated scraping, or commercial syndication without written permission is prohibited.`
        ]
      },
      {
        heading: "3. Community Standards & User Conduct",
        paragraphs: [
          `Readers engaging with interactive comments or newsroom submissions must maintain civil conduct. Defamation, hate speech, harassment, commercial spam, and unlawful content are strictly prohibited.`
        ]
      },
      {
        heading: "4. Statutory Grievance Redressal (IT Rules 2021)",
        paragraphs: [
          `Grievance Officer: ${GRIEVANCE_OFFICER} | Email: ${CANONICAL_EMAIL} | Publisher: ${ENTITY_NAME} | Address: ${OFFICE_ADDRESS}.`
        ]
      },
      {
        heading: "5. Governing Law & Jurisdiction",
        paragraphs: [
          `These terms are governed by the laws of the Republic of India. Any dispute arising from these terms shall be subject to the exclusive jurisdiction of competent courts in New Delhi, India.`
        ]
      }
    ]
  },
  ethics: {
    slug: "ethics",
    title: "Code of Journalistic Ethics | NP News Metro",
    description: "Our standards on accuracy, editorial independence, conflict of interest, and investigative integrity.",
    heading: "Code of Journalistic Ethics (पत्रकारिता आचार संहिता)",
    subheading: `Published by ${ENTITY_NAME} • Standards of Truth, Independence, Impartiality & Public Accountability`,
    sections: [
      {
        heading: "1. Commitment to Truth & Verification",
        paragraphs: [
          `Factual accuracy is our primary duty. Our reporters corroborate claims with primary documents, official records, or on-the-record sources before publication.`
        ]
      },
      {
        heading: "2. Commercial Independence & Non-Partisanship",
        paragraphs: [
          `We enforce strict separation between our newsroom and commercial advertisers. Advertisers and sponsors have zero influence over editorial selection, reporting, or commentary.`
        ]
      },
      {
        heading: "3. Fairness & The Right to Reply",
        paragraphs: [
          `When an entity or individual is subject to critical reporting, our reporters provide reasonable opportunity to respond and incorporate relevant context.`
        ]
      },
      {
        heading: "4. Institutional Ownership & Regulatory Disclosures",
        paragraphs: [
          `Published by ${ENTITY_NAME} under Government of India registrations: RNI DEL HIN/2010/31544 (by Metromat Delhi) and MSME Udyam UDYAM-DL-02-0131551.`
        ]
      }
    ]
  },
  "editorial-team": {
    slug: "editorial-team",
    title: "Editorial Team & Masthead | NP News Metro",
    description: "Meet the editors, correspondents, and institutional leadership guiding NP News Metro.",
    heading: "Editorial Team & Masthead (संपादकीय मंडल)",
    subheading: `Masthead of ${ENTITY_NAME} • RNI: DEL HIN/2010/31544 • MSME: UDYAM-DL-02-0131551`,
    sections: [
      {
        heading: "1. Founder & Executive Leadership",
        paragraphs: [
          `• Umang Pandey — Founder & Chief Technology Officer (CTO): Architecting digital publishing infrastructure, platform security, and editorial technology systems.`
        ]
      },
      {
        heading: "2. Editors-in-Chief",
        paragraphs: [
          `• Neeraj Kumar Pandey — Editor-in-Chief: Leading national reporting, field investigations, parliamentary coverage, and newsroom editorial standards.`,
          `• Chetan Sharma — Editor-in-Chief: Directing newsroom policy, strategic investigations, breaking coverage, and editorial integrity.`
        ]
      },
      {
        heading: "3. Mentorship & Advisory Board",
        paragraphs: [
          `• Dr. Neelima Pandey — Chief Mentor & Advisor: Educator, literary scholar, and poet guiding cultural discourse and ethical standards.`,
          `• Diwan Chand Arya (D. C. Arya) — Advisory Board Member: Institutional governance and public affairs counsel.`,
          `• Raj Kumar Agarwal — Advisory Board Member: Economic policy, enterprise sustainability, and media ethics.`,
          `• Pt. Krishna Nand Shastri (Advocate) — Financial & Law Advisory Board Member: Legal compliance and statutory oversight.`,
          `• Bholeshwar Upmanyu — Advisory Board Member: Veteran journalist guiding regional ground reporting across Braj & NCR.`
        ]
      },
      {
        heading: "4. Digital Media & Field Reporting Bureau",
        paragraphs: [
          `• Bhawana Pandey — Social Media Manager`,
          `• Purnima Mishra — Senior Reporter (Public Policy & Civic Issues)`,
          `• CL Tripathi — Senior Reporter (Politics & Grassroots Reporting)`,
          `• Laxmi Kant Mishra — Reporter (Regional Politics, Civic & Legal Affairs)`,
          `• Editorial Contact: ${CANONICAL_EMAIL}`
        ]
      }
    ]
  },
  corrections: {
    slug: "corrections",
    title: "Corrections & Grievance Redressal Policy | NP News Metro",
    description: "Our transparent protocols for verifying reader feedback, addressing errors, and statutory grievance redressal.",
    heading: "Corrections Policy & Grievance Redressal (संशोधन एवं निवारण नीति)",
    subheading: `Accountability, Transparency, and Statutory Redressal under IT Rules 2021 • ${ENTITY_NAME}`,
    sections: [
      {
        heading: "1. Commitment to Prompt Rectification",
        paragraphs: [
          `When an error of fact, name, date, or data occurs in any published dispatch, NP News Metro rectifies the public record promptly and transparently with a visible correction notice.`
        ]
      },
      {
        heading: "2. How Readers Can Flag Corrections or Grievances",
        paragraphs: [
          `Readers who notice a factual inaccuracy or wish to file a content grievance can write directly to ${CANONICAL_EMAIL} with the article URL, the disputed statement, and supporting documentation.`
        ]
      },
      {
        heading: "3. Grievance Officer Details",
        paragraphs: [
          `Grievance Officer: ${GRIEVANCE_OFFICER} | Entity: ${ENTITY_NAME} | Email: ${CANONICAL_EMAIL} | Address: ${OFFICE_ADDRESS} | Acknowledgment within 24 hours; resolution within 15 days.`
        ]
      }
    ]
  },
  disclaimer: {
    slug: "disclaimer",
    title: "Editorial & Content Disclaimer | NP News Metro",
    description: "Official disclaimers regarding journalistic reporting, market coverage, health articles, and third-party advertising on NP News Metro.",
    heading: "Editorial Disclaimer (अस्वीकरण)",
    subheading: `Last Updated: ${POLICY_UPDATED_DATE} • Legal Disclosures, Financial Disclaimers & Third-Party Advertising Notices`,
    sections: [
      {
        heading: "1. General Information Purpose",
        paragraphs: [
          `The reports, analyses, articles, and multimedia published on NP News Metro (https://www.npnewsmetro.com) by ${ENTITY_NAME} are intended solely for general news, public-policy awareness, and educational purposes.`
        ]
      },
      {
        heading: "2. Financial & Investment Disclaimer",
        paragraphs: [
          `Market coverage, stock reports, and economic analyses published on our platform are journalistic dispatches. They DO NOT constitute financial advisory, investment recommendations, or SEBI-registered portfolio advice. Consult qualified financial advisors before making investment decisions.`
        ]
      },
      {
        heading: "3. Health & Medical Information",
        paragraphs: [
          `Health and wellness articles are compiled for public awareness and do not constitute professional medical diagnosis or clinical treatment.`
        ]
      },
      {
        heading: "4. Third-Party Advertisements & Sponsored Content",
        paragraphs: [
          `NP News Metro may display advertisements served via Google AdSense and direct brand campaigns. Commercial claims within third-party advertisements are the responsibility of the respective advertiser. For inquiries, contact ${CANONICAL_EMAIL}.`
        ]
      }
    ]
  },
  "cookie-policy": {
    slug: "cookie-policy",
    title: "Cookie Policy | NP News Metro",
    description: "Information regarding cookie utilization, consent preferences, advertising identifiers, and browser controls on NP News Metro.",
    heading: "Cookie Policy (कुकी नीति)",
    subheading: `Last Updated: ${POLICY_UPDATED_DATE} • How ${ENTITY_NAME} uses cookies and preference controls`,
    sections: [
      {
        heading: "1. What Are Cookies?",
        paragraphs: [
          `Cookies and local storage keys are small text tokens stored in your browser to preserve preferences, remember consent choices, and support reliable website functionality.`
        ]
      },
      {
        heading: "2. Cookie Categories We Use",
        paragraphs: [
          `• Essential Operational Cookies: Required for core site navigation, language preference (Hindi/English), theme state, and security.`,
          `• Analytics Cookies: Used to measure aggregate traffic patterns, loading performance, and Core Web Vitals.`,
          `• Advertising Cookies (Google AdSense): Used by Google and certified partners to deliver and measure advertisements when advertising consent is enabled.`
        ]
      },
      {
        heading: "3. Managing Your Cookie Preferences",
        paragraphs: [
          `You can accept, reject non-essential cookies, or customize Essential, Analytics, and Advertising preferences at any time via the Cookie Settings banner/modal on npnewsmetro.com, or manage cookies in your browser settings. To opt out of personalized Google ads, visit https://adssettings.google.com. Questions: ${CANONICAL_EMAIL}.`
        ]
      }
    ]
  },
  advertise: {
    slug: "advertise",
    title: "Advertise With Us | NP News Metro Media Partnerships",
    description: "Display advertising, editorial-safe sponsorships, and brand partnerships with NP News Metro Media Network Pvt. Ltd.",
    heading: "Advertise With NP News Metro (विज्ञापन समाधान)",
    subheading: `Partner with ${ENTITY_NAME} • Ethical, Brand-Safe Digital Journalism Partnerships`,
    sections: [
      {
        heading: "1. Brand-Safe Editorial Environment",
        paragraphs: [
          `NP News Metro connects brands and institutions with bilingual Hindi and English readers interested in national governance, public policy, business, technology, and regional civic affairs.`
        ]
      },
      {
        heading: "2. Available Sponsorship & Display Formats",
        paragraphs: [
          `• Responsive Display Placements: Header, sidebar, and in-content responsive slots engineered for low Cumulative Layout Shift (CLS).`,
          `• Newsletter & Digital Edition Sponsorships: Clearly labeled sponsor placements inside our reader briefings and Daily Digital Edition.`,
          `• Branded Features & Video Integrations: Transparently disclosed sponsored initiatives distinct from newsroom reporting.`
        ]
      },
      {
        heading: "3. Commercial & Media Kit Inquiries",
        paragraphs: [
          `Publisher: ${ENTITY_NAME} | RNI: DEL HIN/2010/31544 | MSME Udyam: UDYAM-DL-02-0131551 | Address: ${OFFICE_ADDRESS}.`,
          `For direct partnerships, rate cards, and public-sector notices, contact: ${CANONICAL_EMAIL}.`
        ]
      }
    ]
  },
  sitemap: {
    slug: "sitemap",
    title: "Sitemap & Editorial Directory | NP News Metro",
    description: "Complete directory of NP News Metro news desks, institutional pages, and XML feeds.",
    heading: "Sitemap & Editorial Directory (साइट डायरेक्टरी)",
    subheading: `Complete index of ${ENTITY_NAME} editorial desks, policy pages, and XML feeds`,
    sections: [
      {
        heading: "1. Editorial News Desks",
        paragraphs: [
          `India (/category/india), Politics (/category/politics), Business & Economy (/category/business), Technology & AI (/category/technology), World (/category/world), Sports (/category/sports), Entertainment (/category/entertainment), Lifestyle (/category/lifestyle), Opinion (/category/opinion), Metromat (/metromat), Social (/category/social), Crime (/category/crime), Religion (/category/religion), Astrology (/category/astrology).`
        ]
      },
      {
        heading: "2. Reader Editions & Multimedia Hubs",
        paragraphs: [
          `Latest News (/latest), Trending (/trending), Daily Digital Edition / e-Paper (/epaper), Video Hub (/videos), Photo Journalism (/photos).`
        ]
      },
      {
        heading: "3. Institutional & Trust Pages",
        paragraphs: [
          `About Us (/about), Editorial Team (/editorial-team), Code of Ethics (/ethics), Corrections Policy (/corrections), Contact Us (/contact), Advertise With Us (/advertise), Privacy Policy (/privacy), Disclaimer (/disclaimer), Terms & Conditions (/terms), Cookie Policy (/cookie-policy). Contact: ${CANONICAL_EMAIL}.`
        ]
      },
      {
        heading: "4. Search Engine XML Feeds",
        paragraphs: [
          `Sitemap Index (/sitemap_index.xml), Main Sitemap (/sitemap.xml), Google News Sitemap (/news-sitemap.xml), Image Sitemap (/image-sitemap.xml), Video Sitemap (/video-sitemap.xml), RSS 2.0 Feed (/rss.xml).`
        ]
      }
    ]
  }
};

const STATIC_ALIASES = {
  "privacy-policy": "privacy",
  "privacy_policy": "privacy",
  "about-us": "about",
  "about_us": "about",
  "contact-us": "contact",
  "contact_us": "contact",
  "terms-and-conditions": "terms",
  "terms-conditions": "terms",
  "terms_and_conditions": "terms",
  "terms-of-service": "terms",
  "cookies": "cookie-policy",
  "editorial-disclaimer": "disclaimer",
  "editorial-policy": "ethics",
  "code-of-ethics": "ethics",
  "team": "editorial-team",
  "masthead": "editorial-team",
  "grievance": "corrections",
  "advertise-with-us": "advertise",
  "advertising": "advertise",
  "e-paper": "epaper",
  "directory": "sitemap"
};

function buildCrawlerHtml({
  title,
  description,
  canonicalUrl,
  shareUrl,
  ogType = "article",
  ogImage = DEFAULT_OG_IMAGE,
  robotsMeta = "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1",
  googleNewsMeta = "index, follow",
  jsonLd,
  bodyHtml
}) {
  const imageExt = ogImage.split("?")[0].split(".").pop()?.toLowerCase();
  const imageMimeType = imageExt === "png" ? "image/png" : imageExt === "webp" ? "image/webp" : "image/jpeg";
  const isSquareImage = ogImage.includes("logo-circle");
  const imageWidth = isSquareImage ? "1024" : "1200";
  const imageHeight = isSquareImage ? "1024" : "630";
  const finalShareUrl = shareUrl || canonicalUrl;
  const formattedTitle = /np news metro/i.test(title || "") ? title : `${title} | NP News Metro`;

  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="google-adsense-account" content="${ADSENSE_PUBLISHER_ID}" />
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}" crossorigin="anonymous"></script>
  <title>${escapeHtml(formattedTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta name="robots" content="${escapeHtml(robotsMeta)}" />
  <meta name="googlebot" content="${escapeHtml(robotsMeta)}" />
  <meta name="googlebot-news" content="${escapeHtml(googleNewsMeta)}" />
  <meta http-equiv="content-language" content="hi, en" />

  <!-- Multilingual & Alternate Feeds -->
  <link rel="alternate" hreflang="hi" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="hi-IN" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="en-IN" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" type="application/rss+xml" title="NP News Metro RSS Wire" href="${SITE_ORIGIN}/rss.xml" />

  <meta property="og:site_name" content="NP News Metro" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(finalShareUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:url" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:type" content="${imageMimeType}" />
  <meta property="og:image:width" content="${imageWidth}" />
  <meta property="og:image:height" content="${imageHeight}" />
  <link rel="image_src" href="${escapeHtml(ogImage)}" />
  <meta property="og:image:alt" content="${escapeHtml(title)}" />
  <meta property="og:locale" content="hi_IN" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:domain" content="www.npnewsmetro.com" />
  <meta name="twitter:site" content="@NPNewsMetro" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:url" content="${escapeHtml(finalShareUrl)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />

  ${jsonLd ? `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n</script>` : ""}

  <style>
    :root { --primary: #990000; --ink: #0f172a; --ink-muted: #64748b; --border: #e2e8f0; --bg: #faf8f5; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, sans-serif; line-height: 1.75; color: var(--ink); max-width: 1040px; margin: 0 auto; padding: 20px; background-color: var(--bg); }
    header { border-bottom: 3px solid var(--primary); padding-bottom: 14px; margin-bottom: 24px; }
    .top-bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 12px; }
    .brand { font-family: Georgia, serif; font-size: 28px; font-weight: 900; color: var(--primary); text-decoration: none; letter-spacing: -0.5px; }
    .tagline { font-size: 13px; color: var(--ink-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
    nav { display: flex; flex-wrap: wrap; gap: 12px 18px; border-top: 1px solid var(--border); padding-top: 10px; }
    nav a { text-decoration: none; color: #334155; font-size: 13px; font-weight: 700; text-transform: uppercase; }
    nav a:hover, nav a.active { color: var(--primary); }
    .breadcrumbs { font-size: 12px; color: var(--ink-muted); margin-bottom: 20px; font-weight: 600; text-transform: uppercase; }
    .breadcrumbs a { color: var(--primary); text-decoration: none; }
    h1 { font-family: Georgia, serif; font-size: 32px; line-height: 1.25; color: var(--ink); margin: 12px 0 16px 0; font-weight: 800; }
    h2 { font-family: Georgia, serif; font-size: 22px; color: var(--ink); margin: 28px 0 12px 0; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
    .dek { font-size: 17px; color: #475569; line-height: 1.6; margin-bottom: 20px; border-left: 4px solid var(--primary); padding-left: 14px; }
    .byline { font-size: 13px; color: var(--ink-muted); margin-bottom: 24px; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
    .featured-img { width: 100%; height: auto; max-height: 520px; object-fit: cover; border-radius: 4px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.08); margin-bottom: 8px; }
    .caption { font-size: 12px; color: var(--ink-muted); font-style: italic; margin-bottom: 24px; }
    .article-body p { font-size: 17px; line-height: 1.8; margin-bottom: 20px; color: #1e293b; }
    .policy-section { margin-bottom: 28px; }
    .policy-section h2 { font-size: 20px; color: #1e293b; margin-top: 20px; margin-bottom: 10px; font-weight: 700; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
    .policy-section p { font-size: 15px; line-height: 1.7; margin-bottom: 12px; color: #334155; }
    .callout-box { background: #f1f5f9; border-left: 4px solid var(--primary); padding: 14px 18px; margin: 18px 0; border-radius: 2px; }
    .stories-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; margin: 24px 0; }
    .story-card { background: #ffffff; border: 1px solid var(--border); border-radius: 4px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .story-card h3 { font-family: Georgia, serif; font-size: 17px; line-height: 1.4; margin: 0 0 8px 0; }
    .story-card h3 a { color: var(--ink); text-decoration: none; }
    .story-card h3 a:hover { color: var(--primary); }
    .story-card p { font-size: 13px; color: #475569; line-height: 1.5; margin: 6px 0 10px 0; }
    .story-card .meta { font-size: 11px; color: var(--ink-muted); font-weight: 600; text-transform: uppercase; }
    footer { margin-top: 50px; padding-top: 24px; border-top: 2px solid var(--border); font-size: 13px; color: var(--ink-muted); text-align: center; }
    footer a { color: #334155; text-decoration: none; margin: 0 8px; font-weight: 600; }
    footer a:hover { color: var(--primary); }
    footer .legal-links { margin-top: 14px; font-size: 12px; color: var(--ink-muted); line-height: 2; }
  </style>
</head>
<body>
  <header>
    <div class="top-bar">
      <a href="${SITE_ORIGIN}/" class="brand">NP NEWS METRO</a>
      <span class="tagline">Real News. Real Impact.</span>
    </div>
    <nav>
      <a href="${SITE_ORIGIN}/">Home</a>
      <a href="${SITE_ORIGIN}/category/india">India</a>
      <a href="${SITE_ORIGIN}/category/politics">Politics</a>
      <a href="${SITE_ORIGIN}/category/business">Business</a>
      <a href="${SITE_ORIGIN}/category/technology">Tech &amp; AI</a>
      <a href="${SITE_ORIGIN}/category/world">World</a>
      <a href="${SITE_ORIGIN}/category/sports">Sports</a>
      <a href="${SITE_ORIGIN}/category/lifestyle">Lifestyle</a>
      <a href="${SITE_ORIGIN}/category/opinion">Opinion</a>
      <a href="${SITE_ORIGIN}/metromat">Metromat</a>
      <a href="${SITE_ORIGIN}/videos">Videos</a>
      <a href="${SITE_ORIGIN}/photos">Photos</a>
      <a href="${SITE_ORIGIN}/epaper">e-Paper</a>
      <a href="${SITE_ORIGIN}/latest">Latest</a>
    </nav>
  </header>

  <main>
    ${bodyHtml}
  </main>

  <footer>
    <p>&copy; ${new Date().getFullYear()} ${escapeHtml(ENTITY_NAME)}. Independent Digital Journalism. All rights reserved.</p>
    <div class="legal-links">
      <a href="${SITE_ORIGIN}/epaper">e-Paper</a> &bull;
      <a href="${SITE_ORIGIN}/about">About Us</a> &bull;
      <a href="${SITE_ORIGIN}/editorial-team">Editorial Team</a> &bull;
      <a href="${SITE_ORIGIN}/ethics">Code of Ethics</a> &bull;
      <a href="${SITE_ORIGIN}/corrections">Corrections Policy</a> &bull;
      <a href="${SITE_ORIGIN}/advertise">Advertise</a> &bull;
      <a href="${SITE_ORIGIN}/privacy">Privacy Policy</a> &bull;
      <a href="${SITE_ORIGIN}/terms">Terms &amp; Conditions</a> &bull;
      <a href="${SITE_ORIGIN}/cookie-policy">Cookie Policy</a> &bull;
      <a href="${SITE_ORIGIN}/disclaimer">Disclaimer</a> &bull;
      <a href="${SITE_ORIGIN}/contact">Contact Us</a> &bull;
      <a href="${SITE_ORIGIN}/sitemap.xml">XML Sitemap</a>
    </div>
  </footer>
</body>
</html>`;
}

function renderNotFoundHtml(title, heading, message, backUrl = `${SITE_ORIGIN}/`, backLabel = "मुख्य पृष्ठ पर वापस जाएं") {
  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="font-family: sans-serif; text-align: center; padding: 60px 20px; color: #0f172a; background: #faf8f5;">
  <h1 style="color: #990000;">${escapeHtml(heading)}</h1>
  <p>${escapeHtml(message)}</p>
  <p><a href="${escapeHtml(backUrl)}" style="color: #990000; font-weight: bold;">${escapeHtml(backLabel)} &rarr;</a></p>
</body>
</html>`;
}

function renderServiceUnavailableHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Temporarily Unavailable | NP News Metro</title>
</head>
<body style="font-family: sans-serif; text-align: center; padding: 60px 20px; color: #0f172a; background: #faf8f5;">
  <h1 style="color: #990000;">503 — Service Temporarily Unavailable</h1>
  <p>Our newsroom archive could not be reached right now. Please try again shortly.</p>
  <p><a href="${SITE_ORIGIN}/" style="color: #990000; font-weight: bold;">Return to Homepage &rarr;</a></p>
</body>
</html>`;
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url || "/", SITE_ORIGIN);
    const rawSlugParam = (req.query?.slug || url.searchParams.get("slug") || "").trim();
    const rawCatParam = (req.query?.category || url.searchParams.get("category") || "").trim().toLowerCase();
    const pathParam = (req.query?.path || url.searchParams.get("path") || "").trim();
    const rawVersionParam = (req.query?.v || url.searchParams.get("v") || "").trim();
    const isHomepageReq = req.query?.homepage === "true" || url.searchParams.get("homepage") === "true";

    let cleanSlug = rawSlugParam;
    let cleanCategory = rawCatParam;

    try {
      if (cleanSlug) cleanSlug = decodeURIComponent(cleanSlug).trim();
      if (cleanCategory) cleanCategory = decodeURIComponent(cleanCategory).trim().toLowerCase();
    } catch {}

    if (!cleanSlug && pathParam) {
      const parts = pathParam.replace(/^\/+|\/+$/g, "").split("/");
      if (parts.length >= 2) {
        cleanCategory = decodeURIComponent(parts[0]).toLowerCase();
        cleanSlug = decodeURIComponent(parts[1]);
      } else if (parts.length === 1) {
        cleanSlug = decodeURIComponent(parts[0]);
      }
    }

    const normalizedSlug = (cleanSlug || "").toLowerCase();

    // 0. RESTRICTED ROUTES (never index)
    if (["admin", "login", "auth", "wp-admin"].includes(normalizedSlug) || ["admin", "auth"].includes(cleanCategory)) {
      return sendResponse(
        res,
        404,
        "text/html; charset=utf-8",
        renderNotFoundHtml("404 - Page Not Found | NP News Metro", "404 — Page Not Available", "This path is not publicly indexed.")
      );
    }

    // 0B. SEARCH ROUTE (/search)
    if (normalizedSlug === "search" && !cleanCategory) {
      const searchHtml = buildCrawlerHtml({
        title: "Search News & Archive | NP News Metro",
        description: "Search breaking news, investigative reporting, and archives across NP News Metro.",
        canonicalUrl: `${SITE_ORIGIN}/search`,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        robotsMeta: "noindex, follow",
        googleNewsMeta: "noindex, follow",
        bodyHtml: `
          <div class="breadcrumbs"><a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <span>Search</span></div>
          <h1>Search NP News Metro</h1>
          <p class="dek">Explore breaking news, investigative reports, politics, business, technology, and regional dispatches from across India.</p>
        `
      });
      return sendResponse(res, 200, "text/html; charset=utf-8", searchHtml);
    }

    // 1. HOMEPAGE CRAWLER PRE-RENDERER
    if (isHomepageReq || (!cleanSlug && !cleanCategory && !pathParam)) {
      const homeCacheKey = "view:homepage_crawler";
      const cachedHome = shareWarmCache.get(homeCacheKey);
      if (cachedHome && Date.now() - cachedHome.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedHome.html);
      }

      let homeArticles = [];
      let homeDbOk = false;
      try {
        const { data, error } = await supabase
          .from("articles")
          .select("title, title_hi, slug, excerpt, dek_hi, featured_image_url, published_at, author_name, is_lead, is_breaking_news, categories(name, slug)")
          .eq("status", "published")
          .not("published_at", "is", null)
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(30);

        if (!error) {
          homeDbOk = true;
          if (data && data.length > 0) {
            homeArticles = data.filter(isValidPublishedArticle);
          }
        }
      } catch {}

      const leadStory = homeArticles[0] || null;
      const leadCat = leadStory ? normalizeCategorySlug(leadStory.categories?.slug) : "india";
      const leadImage = leadStory?.featured_image_url ? getAbsoluteUrl(leadStory.featured_image_url, leadStory.slug) : DEFAULT_OG_IMAGE;
      const secondaryStories = homeArticles.slice(1, 7);
      const categoryStories = homeArticles.slice(7);

      const homeBodyHtml = homeArticles.length > 0 ? `
        <div class="lead-section" style="margin-bottom: 32px; background: #ffffff; border: 1px solid var(--border); border-radius: 4px; padding: 24px; box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
          <span style="background: var(--primary); color: #fff; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 2px; text-transform: uppercase;">Lead Report</span>
          <h1 style="margin: 14px 0 10px 0;"><a href="${SITE_ORIGIN}/${leadCat}/${escapeHtml(leadStory.slug)}" style="color: var(--ink); text-decoration: none;">${escapeHtml(leadStory.title_hi || leadStory.title)}</a></h1>
          <p class="dek">${escapeHtml(leadStory.dek_hi || leadStory.excerpt || leadStory.title)}</p>
          <div class="byline">By ${escapeHtml(leadStory.author_name || "NP News Metro Bureau")} &bull; Published ${new Date(leadStory.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</div>
          ${leadImage ? `<a href="${SITE_ORIGIN}/${leadCat}/${escapeHtml(leadStory.slug)}"><img src="${escapeHtml(leadImage)}" alt="${escapeHtml(leadStory.title)}" class="featured-img" /></a>` : ""}
        </div>

        <h2 style="font-size: 24px;">Top National Headlines &amp; Ground Reports</h2>
        <div class="stories-grid">
          ${secondaryStories.map(a => {
            const catSlug = normalizeCategorySlug(a.categories?.slug);
            const catName = a.categories?.name || CATEGORY_NAMES[catSlug] || catSlug.toUpperCase();
            return `
              <article class="story-card">
                <span class="meta" style="color: var(--primary);">${escapeHtml(catName)}</span>
                <h3><a href="${SITE_ORIGIN}/${catSlug}/${escapeHtml(a.slug)}">${escapeHtml(a.title_hi || a.title)}</a></h3>
                <p>${escapeHtml(a.dek_hi || a.excerpt || a.title)}</p>
                <div class="meta">${new Date(a.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} &bull; By ${escapeHtml(a.author_name || "Staff Correspondent")}</div>
              </article>
            `;
          }).join("")}
        </div>

        <h2 style="font-size: 24px; margin-top: 36px;">Latest Dispatches Across Desks</h2>
        <div class="stories-grid">
          ${categoryStories.map(a => {
            const catSlug = normalizeCategorySlug(a.categories?.slug);
            const catName = a.categories?.name || CATEGORY_NAMES[catSlug] || catSlug.toUpperCase();
            return `
              <article class="story-card">
                <span class="meta" style="color: var(--primary);">${escapeHtml(catName)}</span>
                <h3><a href="${SITE_ORIGIN}/${catSlug}/${escapeHtml(a.slug)}">${escapeHtml(a.title_hi || a.title)}</a></h3>
                <p>${escapeHtml(a.dek_hi || a.excerpt || a.title)}</p>
                <div class="meta">${new Date(a.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
              </article>
            `;
          }).join("")}
        </div>

        <div class="editorial-statement" style="margin-top: 40px; padding: 24px; background: #ffffff; border: 1px solid var(--border); border-radius: 4px;">
          <h3 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: var(--primary);">About NP News Metro Journalism</h3>
          <p style="font-size: 15px; color: #334155; line-height: 1.7;">NP News Metro, published by ${escapeHtml(ENTITY_NAME)}, is an independent Indian digital newspaper committed to fact-verified journalism upholding public accountability, constitutional values, and democratic integrity across India in Hindi and English.</p>
        </div>
      ` : `
        <div class="editorial-statement" style="padding: 28px; background: #ffffff; border: 1px solid var(--border); border-radius: 4px;">
          <h1 style="margin-top: 0;">NP News Metro — Real News. Real Impact.</h1>
          <p class="dek">Independent Indian digital newspaper delivering verified reporting across politics, national affairs, business, technology, culture, and regional desks in Hindi and English.</p>
          <p style="font-size: 15px; color: #334155; line-height: 1.7;">Browse our primary coverage desks: <a href="${SITE_ORIGIN}/category/india">India</a>, <a href="${SITE_ORIGIN}/category/politics">Politics</a>, <a href="${SITE_ORIGIN}/category/business">Business</a>, <a href="${SITE_ORIGIN}/category/technology">Technology</a>, <a href="${SITE_ORIGIN}/metromat">Metromat</a>, and <a href="${SITE_ORIGIN}/epaper">Daily e-Paper</a>.</p>
        </div>
      `;

      const homeJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          getOrganizationJsonLd(),
          {
            "@type": "WebSite",
            "@id": `${SITE_ORIGIN}/#website`,
            "url": SITE_ORIGIN,
            "name": "NP News Metro",
            "publisher": { "@id": `${SITE_ORIGIN}/#organization` },
            "potentialAction": {
              "@type": "SearchAction",
              "target": `${SITE_ORIGIN}/search?q={search_term_string}`,
              "query-input": "required name=search_term_string"
            }
          },
          ...(homeArticles.length > 0 ? [{
            "@type": "ItemList",
            "name": "NP News Metro Top Stories",
            "itemListElement": homeArticles.slice(0, 10).map((a, idx) => ({
              "@type": "ListItem",
              "position": idx + 1,
              "url": `${SITE_ORIGIN}/${normalizeCategorySlug(a.categories?.slug)}/${a.slug}`,
              "name": a.title_hi || a.title
            }))
          }] : [])
        ]
      };

      const homeHtml = buildCrawlerHtml({
        title: "NP News Metro – Latest India, Politics & Business News",
        description: "NP News Metro delivers real news, investigative journalism, politics, business, technology, sports, and culture across India.",
        canonicalUrl: `${SITE_ORIGIN}/`,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLd: homeJsonLd,
        bodyHtml: homeBodyHtml
      });

      if (homeDbOk && homeArticles.length > 0) {
        setShareCache(homeCacheKey, homeHtml);
      }
      return sendResponse(res, 200, "text/html; charset=utf-8", homeHtml, !homeDbOk);
    }

    // 2A. DAILY DIGITAL EDITION / E-PAPER (/epaper, /e-paper)
    const resolvedStaticKey = STATIC_ALIASES[normalizedSlug] || normalizedSlug;
    if (resolvedStaticKey === "epaper" && !cleanCategory) {
      const epaperCacheKey = "static:epaper";
      const cachedEpaper = shareWarmCache.get(epaperCacheKey);
      if (cachedEpaper && Date.now() - cachedEpaper.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedEpaper.html);
      }

      let editionArticles = [];
      let dbOk = false;
      try {
        const { data, error } = await supabase
          .from("articles")
          .select("title, title_hi, slug, excerpt, dek_hi, featured_image_url, published_at, author_name, categories(slug, name)")
          .eq("status", "published")
          .not("published_at", "is", null)
          .order("published_at", { ascending: false })
          .limit(24);
        if (!error) {
          dbOk = true;
          if (data && data.length > 0) {
            editionArticles = data.filter(isValidPublishedArticle);
          }
        }
      } catch {}

      const editionDateLabel = new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      });

      const epaperBodyHtml = `
        <div class="breadcrumbs">
          <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <span>Daily Digital Edition (e-Paper)</span>
        </div>
        <div style="margin-bottom: 24px; background: #ffffff; border: 1px solid var(--border); border-radius: 4px; padding: 24px;">
          <span style="background: var(--primary); color: #fff; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 2px; text-transform: uppercase;">Daily Digital Edition • ${escapeHtml(editionDateLabel)}</span>
          <h1 style="margin: 12px 0 8px 0;">NP News Metro e-Paper &amp; Daily News Digest</h1>
          <p class="dek" style="margin-bottom: 10px;">Today's curated headlines, policy dispatches, and ground reports from ${escapeHtml(ENTITY_NAME)} (RNI: DEL HIN/2010/31544).</p>
        </div>
        ${editionArticles.length > 0 ? `
          <div class="stories-grid">
            ${editionArticles.map(a => {
              const aCat = normalizeCategorySlug(a.categories?.slug);
              const aCatName = a.categories?.name || CATEGORY_NAMES[aCat] || aCat.toUpperCase();
              return `
                <article class="story-card">
                  <span class="meta" style="color: var(--primary);">${escapeHtml(aCatName)}</span>
                  <h3><a href="${SITE_ORIGIN}/${aCat}/${escapeHtml(a.slug)}">${escapeHtml(a.title_hi || a.title)}</a></h3>
                  <p>${escapeHtml(a.dek_hi || a.excerpt || a.title)}</p>
                  <div class="meta">${new Date(a.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} &bull; By ${escapeHtml(a.author_name || "NP News Metro Desk")}</div>
                </article>
              `;
            }).join("\n")}
          </div>
        ` : `
          <div class="callout-box">
            <p style="margin: 0;">Explore our live news desks directly via <a href="${SITE_ORIGIN}/latest">Latest News</a>, <a href="${SITE_ORIGIN}/category/india">India</a>, <a href="${SITE_ORIGIN}/category/politics">Politics</a>, and <a href="${SITE_ORIGIN}/category/business">Business</a>.</p>
          </div>
        `}
      `;

      const epaperJsonLd = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "Daily Digital Edition (e-Paper) | NP News Metro",
        "description": "NP News Metro Daily Digital Edition & E-Digest presenting today's top verified news headlines across desks.",
        "url": `${SITE_ORIGIN}/epaper`,
        "publisher": getOrganizationJsonLd()
      };

      const epaperHtml = buildCrawlerHtml({
        title: "Daily Digital Edition (e-Paper) | NP News Metro",
        description: "NP News Metro Daily Digital Edition & E-Digest presenting today's verified news headlines across national, political, business, and regional desks.",
        canonicalUrl: `${SITE_ORIGIN}/epaper`,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLd: epaperJsonLd,
        bodyHtml: epaperBodyHtml
      });

      if (dbOk && editionArticles.length > 0) {
        setShareCache(epaperCacheKey, epaperHtml);
      }
      return sendResponse(res, 200, "text/html; charset=utf-8", epaperHtml, !dbOk);
    }

    // 2B. STATIC LEGAL & TRUST PAGES
    const staticKey = STATIC_ALIASES[normalizedSlug] || (STATIC_PAGES[normalizedSlug] ? normalizedSlug : null);

    if (staticKey && STATIC_PAGES[staticKey] && !cleanCategory) {
      const pageData = STATIC_PAGES[staticKey];
      const pageCacheKey = `static:${staticKey}`;
      const cachedStatic = shareWarmCache.get(pageCacheKey);
      if (cachedStatic && Date.now() - cachedStatic.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedStatic.html);
      }

      const pageCanonical = `${SITE_ORIGIN}/${staticKey}`;
      const staticBodyHtml = `
        <div class="breadcrumbs">
          <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <span>${escapeHtml(pageData.heading.split("(")[0].trim())}</span>
        </div>

        <article style="background: #ffffff; border: 1px solid var(--border); border-radius: 4px; padding: 32px; box-shadow: 0 1px 4px rgba(0,0,0,0.04);">
          <h1 style="margin-top: 0;">${escapeHtml(pageData.heading)}</h1>
          <p class="dek" style="margin-bottom: 28px;">${escapeHtml(pageData.subheading)}</p>

          ${pageData.sections.map(sec => `
            <section class="policy-section">
              <h2>${escapeHtml(sec.heading)}</h2>
              ${sec.paragraphs.map(p => {
                if (p.startsWith("IMPORTANT THIRD-PARTY ADVERTISING DISCLOSURE:")) {
                  return `<div class="callout-box"><strong style="color: var(--primary);">${escapeHtml(p)}</strong></div>`;
                }
                return `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`;
              }).join("\n")}
            </section>
          `).join("\n")}

          <div style="margin-top: 36px; padding: 20px; background: #f8fafc; border-top: 2px solid var(--primary); border-radius: 2px;">
            <p style="margin: 0; font-size: 13px; color: #475569;">
              <strong>Editorial Transparency:</strong> Published by ${escapeHtml(ENTITY_NAME)} (Grievance Officer: ${escapeHtml(GRIEVANCE_OFFICER)}). For editorial inquiries, corrections, or compliance matters, contact <a href="mailto:${CANONICAL_EMAIL}" style="color: var(--primary); font-weight: bold;">${CANONICAL_EMAIL}</a>.
            </p>
          </div>
        </article>
      `;

      const staticJsonLd = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": pageData.title,
        "description": pageData.description,
        "url": pageCanonical,
        "publisher": getOrganizationJsonLd()
      };

      const staticHtml = buildCrawlerHtml({
        title: pageData.title,
        description: pageData.description,
        canonicalUrl: pageCanonical,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLd: staticJsonLd,
        bodyHtml: staticBodyHtml
      });

      setShareCache(pageCacheKey, staticHtml);
      return sendResponse(res, 200, "text/html; charset=utf-8", staticHtml);
    }

    // 3A. VIDEOS HUB PRE-RENDERER (/videos)
    if ((normalizedSlug === "videos" && (!cleanCategory || cleanCategory === "videos")) || (cleanCategory === "videos" && !cleanSlug)) {
      const vidHubCacheKey = "hub:videos";
      const cachedVidHub = shareWarmCache.get(vidHubCacheKey);
      if (cachedVidHub && Date.now() - cachedVidHub.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedVidHub.html);
      }

      let hubVideos = [];
      let dbOk = false;
      try {
        const { data: vList, error } = await supabase
          .from("videos")
          .select("title, description, thumbnail_url, youtube_url, youtube_video_id, published_at, slug")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(30);
        if (!error) {
          dbOk = true;
          if (vList && vList.length > 0) {
            hubVideos = vList.filter(v => v.slug && v.title);
          }
        }
      } catch {}

      const topThumb = hubVideos[0]?.thumbnail_url
        ? getAbsoluteUrl(hubVideos[0].thumbnail_url, hubVideos[0].slug)
        : (hubVideos[0]?.youtube_video_id ? `https://img.youtube.com/vi/${hubVideos[0].youtube_video_id}/hqdefault.jpg` : DEFAULT_OG_IMAGE);
      const vidBodyHtml = `
        <div class="breadcrumbs">
          <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <span>Videos &amp; Broadcasts</span>
        </div>
        <div style="margin-bottom: 24px;">
          <h1 style="margin-bottom: 8px;">Videos &amp; Special Video Reports</h1>
          <p class="dek">Watch ground reports, investigative documentaries, executive interviews, and video journalism from NP News Metro.</p>
        </div>
        ${hubVideos.length > 0 ? `
          <div class="stories-grid">
            ${hubVideos.map(v => {
              const vDate = new Date(v.published_at || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
              const vImg = v.thumbnail_url || (v.youtube_video_id ? `https://img.youtube.com/vi/${v.youtube_video_id}/hqdefault.jpg` : DEFAULT_OG_IMAGE);
              return `
                <article class="story-card">
                  <a href="${SITE_ORIGIN}/videos/${escapeHtml(v.slug)}">
                    <img src="${escapeHtml(getAbsoluteUrl(vImg, v.slug))}" alt="${escapeHtml(v.title)}" style="width: 100%; height: 180px; object-fit: cover; border-radius: 4px; margin-bottom: 10px;" />
                  </a>
                  <span class="meta" style="color: var(--primary);">Video Dispatch</span>
                  <h3><a href="${SITE_ORIGIN}/videos/${escapeHtml(v.slug)}">${escapeHtml(v.title)}</a></h3>
                  <p>${escapeHtml(v.description || v.title)}</p>
                  <div class="meta">${vDate} &bull; NP News Metro Video Bureau</div>
                </article>
              `;
            }).join("\n")}
          </div>
        ` : `
          <div class="callout-box">
            <p style="margin: 0;">No published video broadcasts are currently available. Explore our latest reporting on <a href="${SITE_ORIGIN}/latest">Latest News</a>.</p>
          </div>
        `}
      `;

      const vidJsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Videos & Special Video Reports | NP News Metro",
        "url": `${SITE_ORIGIN}/videos`,
        "description": "Watch ground reports, investigative documentaries, executive interviews, and video journalism from NP News Metro.",
        "publisher": getOrganizationJsonLd()
      };

      const vidHtml = buildCrawlerHtml({
        title: "Videos & Special Video Reports | NP News Metro",
        description: "Watch ground reports, investigative documentaries, executive interviews, and video journalism from NP News Metro.",
        canonicalUrl: `${SITE_ORIGIN}/videos`,
        ogType: "website",
        ogImage: topThumb,
        jsonLd: vidJsonLd,
        bodyHtml: vidBodyHtml
      });

      if (dbOk && hubVideos.length > 0) {
        setShareCache(vidHubCacheKey, vidHtml);
      }
      return sendResponse(res, 200, "text/html; charset=utf-8", vidHtml, !dbOk);
    }

    // 3B. PHOTOS & VISUAL JOURNALISM HUB PRE-RENDERER (/photos, /gallery, /photos/:slug)
    if (normalizedSlug === "photos" || normalizedSlug === "gallery" || cleanCategory === "photos" || cleanCategory === "gallery") {
      const photoHubKey = "hub:photos";
      const cachedPhotos = shareWarmCache.get(photoHubKey);
      if (cachedPhotos && Date.now() - cachedPhotos.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedPhotos.html);
      }

      let photoArticles = [];
      let dbOk = false;
      try {
        const { data: pList, error } = await supabase
          .from("articles")
          .select("title, title_hi, slug, excerpt, dek_hi, featured_image_url, featured_image_caption, published_at, author_name, categories(slug, name)")
          .eq("status", "published")
          .not("featured_image_url", "is", null)
          .not("published_at", "is", null)
          .order("published_at", { ascending: false })
          .limit(24);
        if (!error) {
          dbOk = true;
          if (pList && pList.length > 0) {
            photoArticles = pList.filter(a => isValidPublishedArticle(a) && a.featured_image_url);
          }
        }
      } catch {}

      const topPhoto = photoArticles[0]?.featured_image_url ? getAbsoluteUrl(photoArticles[0].featured_image_url, photoArticles[0].slug) : DEFAULT_OG_IMAGE;
      const photoBodyHtml = `
        <div class="breadcrumbs">
          <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <span>Photo Galleries &amp; Visual Journalism</span>
        </div>
        <div style="margin-bottom: 24px;">
          <h1 style="margin-bottom: 8px;">Photo Galleries &amp; Visual Journalism</h1>
          <p class="dek">Curated photographic dispatches, featured field imagery, and visual journalism from published NP News Metro reports across India.</p>
        </div>
        ${photoArticles.length > 0 ? `
          <div class="stories-grid">
            ${photoArticles.map(p => {
              const pCat = normalizeCategorySlug(p.categories?.slug);
              const pCatName = p.categories?.name || CATEGORY_NAMES[pCat] || pCat.toUpperCase();
              const pDate = new Date(p.published_at || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
              const pImg = getAbsoluteUrl(p.featured_image_url, p.slug);
              const pCaption = p.featured_image_caption || p.dek_hi || p.excerpt || p.title;
              return `
                <article class="story-card">
                  <a href="${SITE_ORIGIN}/${pCat}/${escapeHtml(p.slug)}">
                    <img src="${escapeHtml(pImg)}" alt="${escapeHtml(p.title_hi || p.title)}" style="width: 100%; height: 200px; object-fit: cover; border-radius: 4px; margin-bottom: 10px;" />
                  </a>
                  <span class="meta" style="color: var(--primary);">${escapeHtml(pCatName)} &bull; Photo Dispatch</span>
                  <h3><a href="${SITE_ORIGIN}/${pCat}/${escapeHtml(p.slug)}">${escapeHtml(p.title_hi || p.title)}</a></h3>
                  <p>${escapeHtml(pCaption)}</p>
                  <div class="meta">${pDate} &bull; ${escapeHtml(p.author_name || "NP News Metro Photo Desk")}</div>
                </article>
              `;
            }).join("\n")}
          </div>
        ` : `
          <div class="callout-box">
            <p style="margin: 0;">No photo journalism dispatches are currently available. Visit <a href="${SITE_ORIGIN}/latest">Latest News</a> for current reports.</p>
          </div>
        `}
      `;

      const photoJsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Photo Galleries & Visual Journalism | NP News Metro",
        "url": `${SITE_ORIGIN}/photos`,
        "description": "Curated photographic dispatches and on-ground photojournalism from published NP News Metro reports across India.",
        "publisher": getOrganizationJsonLd()
      };

      const photoHtml = buildCrawlerHtml({
        title: "Photo Galleries & Visual Journalism | NP News Metro",
        description: "Curated photographic dispatches and on-ground photojournalism from published NP News Metro reports across India.",
        canonicalUrl: `${SITE_ORIGIN}/photos`,
        ogType: "website",
        ogImage: topPhoto,
        jsonLd: photoJsonLd,
        bodyHtml: photoBodyHtml
      });

      if (dbOk && photoArticles.length > 0) {
        setShareCache(photoHubKey, photoHtml);
      }
      return sendResponse(res, 200, "text/html; charset=utf-8", photoHtml, !dbOk);
    }

    // 3C. AUTHOR PROFILE PRE-RENDERER (/author/:id)
    if (cleanCategory === "author" && cleanSlug) {
      const slugLower = cleanSlug.toLowerCase();
      const authorCacheKey = `author:${slugLower}`;
      const cachedAuthor = shareWarmCache.get(authorCacheKey);
      if (cachedAuthor && Date.now() - cachedAuthor.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedAuthor.html);
      }

      const knownProfile = resolveKnownAuthorBySlug(cleanSlug);
      const isUuidSlug = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSlug);
      let authorArticles = [];
      let authorDbOk = false;
      let authorName = knownProfile?.name || decodeURIComponent(cleanSlug).replace(/^author-/, "").replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());
      let authorNameHi = knownProfile?.nameHi || authorName;
      let authorRole = knownProfile?.role || "Staff Correspondent • NP News Metro";
      let authorAvatar = knownProfile?.avatar || DEFAULT_OG_IMAGE;
      let authorBio = knownProfile?.bio || `${authorName} is a journalist and contributor at NP News Metro covering national news, public policy, and regional dispatches.`;
      const isEditorialDesk = !!knownProfile?.isEditorialDesk;

      try {
        let query = supabase
          .from("articles")
          .select("title, title_hi, slug, excerpt, dek_hi, featured_image_url, published_at, author_name, categories(slug, name)")
          .eq("status", "published")
          .not("published_at", "is", null);

        if (knownProfile?.orFilter) {
          query = query.or(knownProfile.orFilter);
        } else if (isUuidSlug) {
          query = query.eq("author_id", cleanSlug);
        } else {
          const safePattern = authorName.replace(/[%_]/g, "").trim();
          query = query.or(`author_name.ilike.%${safePattern}%`);
        }

        const { data: aList, error } = await query
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(20);

        if (!error) {
          authorDbOk = true;
          if (aList && aList.length > 0) {
            authorArticles = aList.filter(isValidPublishedArticle);
          }
        }
      } catch {}

      let isDeskFallbackFeed = false;
      if (isEditorialDesk && authorArticles.length < 6) {
        try {
          const { data: latestDesk } = await supabase
            .from("articles")
            .select("title, title_hi, slug, excerpt, dek_hi, featured_image_url, published_at, author_name, categories(slug, name)")
            .eq("status", "published")
            .not("published_at", "is", null)
            .order("published_at", { ascending: false, nullsFirst: false })
            .limit(18);
          if (latestDesk && latestDesk.length > 0) {
            const seen = new Set(authorArticles.map(a => a.slug));
            for (const item of latestDesk) {
              if (isValidPublishedArticle(item) && !seen.has(item.slug)) {
                authorArticles.push(item);
                seen.add(item.slug);
              }
            }
            isDeskFallbackFeed = true;
          }
        } catch {}
      } else if (!knownProfile && !isUuidSlug && authorArticles.length === 0) {
        if (!authorDbOk) {
          return sendResponse(res, 503, "text/html; charset=utf-8", renderServiceUnavailableHtml(), true);
        }
        return sendResponse(
          res,
          404,
          "text/html; charset=utf-8",
          renderNotFoundHtml(
            "404 - Author Not Found | NP News Metro",
            "404 — Journalist Profile Not Found",
            "The requested author profile could not be found on NP News Metro.",
            `${SITE_ORIGIN}/editorial-team`,
            "View Editorial Team & Masthead"
          )
        );
      }

      let supplementalDispatches = [];
      if (!isEditorialDesk && authorArticles.length === 0) {
        try {
          const pool = await getRelatedArticlesPool();
          if (pool && pool.length > 0) supplementalDispatches = pool.slice(0, 6);
        } catch {}
      }

      const canonicalAuthorSlug = knownProfile ? knownProfile.slug : cleanSlug;
      const authorCanonical = `${SITE_ORIGIN}/author/${canonicalAuthorSlug}`;
      const sectionHeading = isEditorialDesk
        ? `Editorial Desk &amp; Newsroom Dispatches (${authorArticles.length})`
        : `Published Dispatches &amp; Articles (${authorArticles.length})`;

      const storiesList = authorArticles.length > 0 ? authorArticles : supplementalDispatches;
      const renderStoryCards = (items) => items.map(a => {
        const aCat = normalizeCategorySlug(a.categories?.slug);
        const aTitle = a.title_hi || a.title;
        const aDate = new Date(a.published_at || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
        const bylineText = a.author_name ? ` &bull; By ${escapeHtml(a.author_name)}` : "";
        return `
          <article class="story-card">
            <span class="meta" style="color: var(--primary);">${escapeHtml(CATEGORY_NAMES[aCat] || aCat.toUpperCase())}</span>
            <h3><a href="${SITE_ORIGIN}/${aCat}/${escapeHtml(a.slug)}">${escapeHtml(aTitle)}</a></h3>
            <p>${escapeHtml(a.dek_hi || a.excerpt || a.title)}</p>
            <div class="meta">Published: ${aDate}${bylineText}</div>
          </article>
        `;
      }).join("\n");

      const authorBodyHtml = `
        <div class="breadcrumbs">
          <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <a href="${SITE_ORIGIN}/editorial-team">Editorial Team</a> &rsaquo; <span>${escapeHtml(authorName)}</span>
        </div>
        <div style="margin-bottom: 24px; background: #fff; padding: 24px; border: 1px solid var(--border); border-radius: 4px; display: flex; gap: 20px; align-items: center; flex-wrap: wrap;">
          <img src="${escapeHtml(authorAvatar)}" alt="${escapeHtml(authorName)}" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary);" onerror="this.src='${DEFAULT_OG_IMAGE}'" />
          <div style="flex: 1; min-width: 250px;">
            <h1 style="margin: 0 0 6px 0; font-size: 26px;">${escapeHtml(authorName)} ${authorNameHi && authorNameHi !== authorName ? `<span style="font-size: 20px; color: var(--ink-muted); font-weight: normal;">(${escapeHtml(authorNameHi)})</span>` : ""}</h1>
            <p class="dek" style="margin: 0 0 8px 0; font-weight: 600;">${escapeHtml(authorRole)}</p>
            <p style="margin: 0; font-size: 14px; color: #334155; line-height: 1.6;">${escapeHtml(authorBio)}</p>
          </div>
        </div>
        <h2>${authorArticles.length > 0 ? sectionHeading : "Recent Newsroom Dispatches &amp; Masthead Coverage"}</h2>
        ${isDeskFallbackFeed ? `<p style="font-size: 14px; color: var(--ink-muted); margin-top: -4px; margin-bottom: 18px;">Fact-verified dispatches edited, reviewed, and published by the NP News Metro Editorial Desk across national, regional, and policy beats.</p>` : ""}
        <div class="stories-grid">
          ${storiesList.length > 0 ? renderStoryCards(storiesList) : `
            <div class="story-card">
              <h3><a href="${SITE_ORIGIN}/editorial-team">NP News Metro Editorial Masthead &amp; Standards</a></h3>
              <p>Learn about our editorial leadership, Press Council code of ethics, and multi-bureau reporting network across India.</p>
              <div class="meta"><a href="${SITE_ORIGIN}/editorial-team" style="color: var(--primary);">Read Editorial Masthead &rarr;</a></div>
            </div>
          `}
        </div>
        <div style="margin-top: 32px; padding: 20px; background: #ffffff; border: 1px solid var(--border); border-radius: 4px;">
          <h3 style="font-family: Georgia, serif; font-size: 18px; margin-top: 0; color: var(--primary);">Editorial Standards &amp; Fact Verification</h3>
          <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 10px;">Every report published by ${escapeHtml(authorName)} at NP News Metro adheres to the Journalistic Code of Ethics of the Press Council of India, multi-source verification, and our transparent <a href="${SITE_ORIGIN}/corrections" style="color: var(--primary);">Corrections Policy</a>.</p>
          <p style="font-size: 13px; color: #64748b; margin: 0;">Explore our <a href="${SITE_ORIGIN}/editorial-team" style="color: var(--primary);">Full Editorial Masthead</a> &bull; <a href="${SITE_ORIGIN}/ethics" style="color: var(--primary);">Code of Ethics</a> &bull; <a href="${SITE_ORIGIN}/contact" style="color: var(--primary);">Contact Newsroom</a></p>
        </div>
      `;

      const authorJsonLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_ORIGIN },
              { "@type": "ListItem", "position": 2, "name": "Editorial Team", "item": `${SITE_ORIGIN}/editorial-team` },
              { "@type": "ListItem", "position": 3, "name": authorName, "item": authorCanonical }
            ]
          },
          {
            "@type": "ProfilePage",
            "name": `${authorName} | NP News Metro`,
            "url": authorCanonical,
            "mainEntity": isEditorialDesk ? {
              "@type": "Organization",
              "name": authorName,
              "alternateName": authorNameHi,
              "url": authorCanonical,
              "logo": authorAvatar,
              "description": authorBio,
              "parentOrganization": { "@type": "NewsMediaOrganization", "name": "NP News Metro", "url": SITE_ORIGIN }
            } : {
              "@type": "Person",
              "name": authorName,
              "alternateName": authorNameHi,
              "url": authorCanonical,
              "image": authorAvatar,
              "jobTitle": authorRole,
              "description": authorBio,
              "worksFor": { "@type": "NewsMediaOrganization", "name": "NP News Metro", "url": SITE_ORIGIN }
            }
          },
          ...(storiesList.length > 0 ? [{
            "@type": "ItemList",
            "name": `Dispatches by ${authorName}`,
            "itemListElement": storiesList.slice(0, 10).map((a, idx) => ({
              "@type": "ListItem",
              "position": idx + 1,
              "url": `${SITE_ORIGIN}/${normalizeCategorySlug(a.categories?.slug)}/${a.slug}`,
              "name": a.title_hi || a.title
            }))
          }] : [])
        ]
      };

      const authorHtml = buildCrawlerHtml({
        title: `${authorName} — Editorial Profile & Dispatches`,
        description: `Read investigative reports, ground dispatches, and news analysis from ${authorName} at NP News Metro.`,
        canonicalUrl: authorCanonical,
        ogType: "profile",
        ogImage: authorAvatar || DEFAULT_OG_IMAGE,
        jsonLd: authorJsonLd,
        bodyHtml: authorBodyHtml
      });

      if (authorDbOk) {
        setShareCache(authorCacheKey, authorHtml);
      }
      return sendResponse(res, 200, "text/html; charset=utf-8", authorHtml, !authorDbOk);
    }

    // 3D. CATEGORY & NEWS DESK PRE-RENDERER (/category/:slug, /latest, /trending, /metromat, or direct /:cat)
    const isCategoryOrDesk =
      (cleanCategory && !cleanSlug) ||
      cleanCategory === "category" ||
      (!cleanCategory && (
        normalizedSlug === "latest" ||
        normalizedSlug === "trending" ||
        normalizedSlug === "metromat" ||
        normalizedSlug === "metro-mat" ||
        normalizedSlug === "economy" ||
        REAL_CATEGORY_SLUGS.has(normalizedSlug)
      ));

    if (isCategoryOrDesk) {
      const requestedCatRaw = (cleanCategory === "category" ? (cleanSlug || cleanCategory) : (cleanCategory || cleanSlug)).toLowerCase();
      const isMetromatRoute = requestedCatRaw === "metromat" || requestedCatRaw === "metro-mat";
      const isLatest = requestedCatRaw === "latest";
      const isTrending = requestedCatRaw === "trending";
      const targetCat = isMetromatRoute
        ? "opinion"
        : (requestedCatRaw === "economy" ? "business" : requestedCatRaw);

      if (!isLatest && !isTrending && !isMetromatRoute && !REAL_CATEGORY_SLUGS.has(targetCat)) {
        return sendResponse(
          res,
          404,
          "text/html; charset=utf-8",
          renderNotFoundHtml(
            "404 - Category Not Found | NP News Metro",
            "404 — Category Not Found",
            "The requested news desk or category does not exist on NP News Metro."
          )
        );
      }

      const catCacheKey = isMetromatRoute ? "cat:metromat" : `cat:${targetCat}`;
      const cachedCat = shareWarmCache.get(catCacheKey);
      if (cachedCat && Date.now() - cachedCat.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedCat.html);
      }

      const catDisplayName = isMetromatRoute
        ? "Metromat — Editorial Voice, Opinions & Public Pulse"
        : isLatest
          ? "Latest News"
          : isTrending
            ? "Trending Stories"
            : (CATEGORY_NAMES[targetCat] || targetCat.toUpperCase());

      const canonicalCatUrl = isMetromatRoute
        ? `${SITE_ORIGIN}/metromat`
        : isLatest
          ? `${SITE_ORIGIN}/latest`
          : isTrending
            ? `${SITE_ORIGIN}/trending`
            : `${SITE_ORIGIN}/category/${targetCat}`;

      let catArticles = [];
      let catDbOk = false;
      try {
        let catQuery = supabase
          .from("articles")
          .select("title, title_hi, slug, excerpt, dek_hi, featured_image_url, published_at, author_name, categories(id, name, slug)")
          .eq("status", "published")
          .not("published_at", "is", null);

        let shouldQueryArticles = true;
        if (!isLatest && !isTrending) {
          const { data: catRow, error: catErr } = await supabase.from("categories").select("id").eq("slug", targetCat).maybeSingle();
          if (catErr) throw catErr;
          if (catRow?.id) {
            catQuery = catQuery.eq("category_id", catRow.id);
          } else {
            shouldQueryArticles = false;
            catArticles = [];
          }
        }

        if (shouldQueryArticles) {
          const { data: catData, error: listErr } = await catQuery.order("published_at", { ascending: false }).limit(30);
          if (!listErr) {
            catDbOk = true;
            if (catData && catData.length > 0) {
              catArticles = catData.filter(isValidPublishedArticle);
            }
          }
        }
      } catch {}

      const topCatImageItem = catArticles.find(a => a.featured_image_url);
      const catImage = topCatImageItem ? getAbsoluteUrl(topCatImageItem.featured_image_url, topCatImageItem.slug) : DEFAULT_OG_IMAGE;

      const catDescription = isMetromatRoute
        ? "The editorial, opinion and analytical desk of NP News Metro — independent analysis, columns, and public pulse."
        : `Latest breaking headlines, reports, and exclusive analysis in ${catDisplayName} from NP News Metro.`;

      const catBodyHtml = `
        <div class="breadcrumbs">
          <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; <span>${escapeHtml(catDisplayName)}</span>
        </div>

        <div style="margin-bottom: 24px;">
          <h1 style="margin-bottom: 8px;">${escapeHtml(catDisplayName)}</h1>
          <p class="dek">${escapeHtml(catDescription)}</p>
        </div>

        ${catArticles.length > 0 ? `
          <div class="stories-grid">
            ${catArticles.map(a => {
              const artCat = normalizeCategorySlug(a.categories?.slug || targetCat);
              const artTitle = a.title_hi || a.title;
              const artExcerpt = a.dek_hi || a.excerpt || a.title;
              const artDate = new Date(a.published_at || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
              const artAuthor = a.author_name || "Staff Journalist";

              return `
                <article class="story-card">
                  <span class="meta" style="color: var(--primary);">${escapeHtml(CATEGORY_NAMES[artCat] || catDisplayName)}</span>
                  <h3><a href="${SITE_ORIGIN}/${artCat}/${escapeHtml(a.slug)}">${escapeHtml(artTitle)}</a></h3>
                  <p>${escapeHtml(artExcerpt)}</p>
                  <div class="meta">Published: ${artDate} &bull; By ${escapeHtml(artAuthor)}</div>
                </article>
              `;
            }).join("\n")}
          </div>
        ` : `
          <div class="callout-box">
            <p style="margin: 0;">No published stories are currently filed under ${escapeHtml(catDisplayName)}. Browse <a href="${SITE_ORIGIN}/latest">Latest News</a> across all desks.</p>
          </div>
        `}

        <div style="margin-top: 36px; padding: 20px; background: #ffffff; border: 1px solid var(--border); border-radius: 4px;">
          <h3 style="font-family: Georgia, serif; font-size: 18px; margin-top: 0; color: var(--primary);">Editorial Standards for ${escapeHtml(catDisplayName)}</h3>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">Our correspondents and beat editors adhere strictly to on-ground factual verification, impartial sourcing, and statutory Press Council guidelines across all ${escapeHtml(catDisplayName)} coverage.</p>
        </div>
      `;

      const catJsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": `${catDisplayName} | NP News Metro`,
        "url": canonicalCatUrl,
        "description": catDescription,
        "publisher": getOrganizationJsonLd(),
        "mainEntity": {
          "@type": "ItemList",
          "itemListElement": catArticles.map((a, idx) => ({
            "@type": "ListItem",
            "position": idx + 1,
            "url": `${SITE_ORIGIN}/${normalizeCategorySlug(a.categories?.slug || targetCat)}/${a.slug}`,
            "name": a.title_hi || a.title
          }))
        }
      };

      const catHtml = buildCrawlerHtml({
        title: `${catDisplayName} | NP News Metro`,
        description: catDescription,
        canonicalUrl: canonicalCatUrl,
        ogType: "website",
        ogImage: catImage,
        jsonLd: catJsonLd,
        bodyHtml: catBodyHtml
      });

      if (catDbOk && catArticles.length > 0) {
        setShareCache(catCacheKey, catHtml);
      }
      return sendResponse(res, 200, "text/html; charset=utf-8", catHtml, !catDbOk);
    }

    // 4. SINGLE VIDEO / ARTICLE PRE-RENDERER
    let mediaItem = null;
    let dbErrorOccurred = false;
    const bypassCache = !!rawVersionParam || req.query?.fresh === "true" || url.searchParams.get("fresh") === "true";
    const articleCacheKey = `item:${cleanCategory}:${cleanSlug || rawSlugParam}:${rawVersionParam || "default"}`;

    if (!bypassCache) {
      const cachedItem = shareWarmCache.get(articleCacheKey);
      if (cachedItem && Date.now() - cachedItem.timestamp < SHARE_CACHE_TTL) {
        return sendResponse(res, 200, "text/html; charset=utf-8", cachedItem.html);
      }
    }

    if (cleanCategory === "videos" && cleanSlug) {
      try {
        const { data: vData, error: vErr } = await supabase
          .from("videos")
          .select("title, description, thumbnail_url, youtube_url, youtube_video_id, published_at, slug")
          .eq("slug", cleanSlug)
          .eq("status", "published")
          .maybeSingle();

        if (vErr) {
          dbErrorOccurred = true;
        } else if (vData) {
          const ytId = vData.youtube_video_id;
          const videoUrl = vData.youtube_url || (ytId ? `https://www.youtube.com/watch?v=${ytId}` : `${SITE_ORIGIN}/videos/${cleanSlug}`);
          const thumb = vData.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : DEFAULT_OG_IMAGE);
          mediaItem = {
            title: vData.title,
            dek: vData.description || vData.title,
            category: "videos",
            image: thumb,
            slug: vData.slug || cleanSlug,
            type: "video.other",
            videoUrl,
            publishedAt: vData.published_at || new Date().toISOString(),
            author: "NP News Metro Video Bureau",
            paragraphs: [vData.description || vData.title]
          };
        }
      } catch {
        dbErrorOccurred = true;
      }
    }

    if (!mediaItem && cleanSlug && cleanCategory !== "videos") {
      try {
        const ARTICLE_FIELDS = `
          title,
          title_hi,
          seo_title,
          excerpt,
          dek_hi,
          content,
          meta_description,
          featured_image_url,
          featured_image_caption,
          author_name,
          author_role,
          author_avatar,
          custom_author,
          published_at,
          updated_at,
          robots_index,
          slug,
          categories (slug)
        `;

        let { data, error: artErr } = await supabase
          .from("articles")
          .select(ARTICLE_FIELDS)
          .eq("slug", cleanSlug)
          .eq("status", "published")
          .maybeSingle();

        if (artErr) {
          dbErrorOccurred = true;
        }

        if (!data && !artErr && rawSlugParam && rawSlugParam !== cleanSlug) {
          const { data: rawData, error: rawErr } = await supabase
            .from("articles")
            .select(ARTICLE_FIELDS)
            .eq("slug", rawSlugParam)
            .eq("status", "published")
            .maybeSingle();
          if (rawErr) {
            dbErrorOccurred = true;
          } else if (rawData) {
            data = rawData;
          }
        }

        if (data && isValidPublishedArticle(data)) {
          const rawCat = data.categories;
          const resolvedCat = normalizeCategorySlug((Array.isArray(rawCat) ? rawCat[0]?.slug : rawCat?.slug) || cleanCategory);

          let bodyParagraphs = [];
          if (typeof data.content === "string" && data.content.trim()) {
            bodyParagraphs = data.content.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
          }
          if (bodyParagraphs.length === 0) {
            bodyParagraphs = [data.meta_description || data.dek_hi || data.excerpt || data.title].filter(Boolean);
          }

          const authorName = data.custom_author?.name || data.author_name || "NP News Metro Bureau";
          mediaItem = {
            title: data.seo_title || data.title_hi || data.title,
            title_hi: data.title_hi || null,
            dek: data.meta_description || data.dek_hi || data.excerpt || data.title,
            category: resolvedCat || "india",
            image: data.featured_image_url,
            caption: data.featured_image_caption || data.title,
            slug: data.slug || cleanSlug,
            publishedAt: data.published_at || new Date().toISOString(),
            modifiedAt: data.updated_at || data.published_at || new Date().toISOString(),
            robotsIndex: data.robots_index !== false,
            author: authorName,
            authorRole: data.custom_author?.role || data.author_role || "Staff Journalist",
            paragraphs: bodyParagraphs,
            type: "article"
          };
        }
      } catch {
        dbErrorOccurred = true;
      }
    }

    if (!mediaItem) {
      if (dbErrorOccurred) {
        return sendResponse(res, 503, "text/html; charset=utf-8", renderServiceUnavailableHtml(), true);
      }
      return sendResponse(
        res,
        404,
        "text/html; charset=utf-8",
        renderNotFoundHtml(
          "404 - पृष्ठ नहीं मिला | NP News Metro",
          "404 — सामग्री नहीं मिली",
          "यह पृष्ठ या समाचार लेख उपलब्ध नहीं है।"
        )
      );
    }

    const title = mediaItem.title;
    const category = mediaItem.category;
    const slug = mediaItem.slug;
    const description = mediaItem.dek || mediaItem.title;
    const imageVersion = mediaItem.modifiedAt ? `${new Date(mediaItem.modifiedAt).getTime()}_v3` : `${Date.now()}_v3`;
    let image = getAbsoluteUrl(mediaItem.image, slug);
    image = image.includes("?") ? `${image}&v=${imageVersion}` : `${image}?v=${imageVersion}`;
    const isVideo = category === "videos";
    const canonicalUrl = isVideo ? `${SITE_ORIGIN}/videos/${slug}` : `${SITE_ORIGIN}/${category}/${slug}`;
    const publishedIso = mediaItem.publishedAt;
    const modifiedIso = mediaItem.modifiedAt || publishedIso;
    const authorName = mediaItem.author || "NP News Metro Desk";
    const authorRole = mediaItem.authorRole || "Editorial";
    const paragraphs = mediaItem.paragraphs && mediaItem.paragraphs.length > 0 ? mediaItem.paragraphs : [description];
    const robotsMeta = mediaItem.robotsIndex === false
      ? "noindex, nofollow"
      : "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1";
    const googleNewsMeta = mediaItem.robotsIndex === false ? "noindex, nofollow" : "index, follow";

    let relatedArticles = [];
    try {
      const pool = await getRelatedArticlesPool();
      if (pool && pool.length > 0) {
        relatedArticles = pool.filter(a => a.slug !== slug).slice(0, 6);
      }
    } catch {}

    const authorSlug = resolveAuthorSlugFromName(authorName);
    const categoryName = CATEGORY_NAMES[category] || category.toUpperCase();
    const isHindiArticle = !!(mediaItem.title_hi || /[\u0900-\u097F]/.test(title));
    const langCode = isHindiArticle ? "hi-IN" : "en-IN";

    // Direct Answer / Key Takeaways for AEO (Featured Snippets) and GEO (AI Overviews)
    const rawHighlights = [];
    if (description && description !== title) rawHighlights.push(description);
    if (paragraphs.length > 0 && paragraphs[0] && paragraphs[0] !== description) rawHighlights.push(paragraphs[0]);
    if (paragraphs.length > 1 && paragraphs[1]) rawHighlights.push(paragraphs[1]);
    const keyHighlights = rawHighlights.slice(0, 3);

    const articleBodyHtml = `
      <div class="breadcrumbs">
        <a href="${SITE_ORIGIN}/">Home</a> &rsaquo; 
        <a href="${SITE_ORIGIN}/${isVideo ? "videos" : `category/${category}`}">${escapeHtml(categoryName)}</a> &rsaquo; 
        <span>Report</span>
      </div>

      <article>
        <h1 style="margin-top: 0; font-family: Georgia, serif; font-size: 32px; line-height: 1.25; color: var(--ink); margin-bottom: 14px;">${escapeHtml(title)}</h1>
        <p class="dek" style="font-size: 18px; color: #475569; line-height: 1.6; border-left: 4px solid var(--primary); padding-left: 16px; margin-bottom: 20px;">${escapeHtml(description)}</p>
        
        <div class="byline" style="font-size: 13px; color: var(--ink-muted); margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid var(--border);">
          <strong>By <a href="${SITE_ORIGIN}/author/${escapeHtml(authorSlug)}" style="color: var(--primary); text-decoration: none;">${escapeHtml(authorName)}</a></strong> &bull; ${escapeHtml(authorRole)} &bull; 
          <time datetime="${escapeHtml(publishedIso)}" class="published-time">Published: ${new Date(publishedIso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</time>
          ${modifiedIso && modifiedIso !== publishedIso ? ` &bull; <time datetime="${escapeHtml(modifiedIso)}">Updated: ${new Date(modifiedIso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</time>` : ""}
        </div>

        ${image ? `
          <div style="margin-bottom: 24px;">
            <img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" class="featured-img" style="width: 100%; max-height: 520px; object-fit: cover; border-radius: 4px;" />
            <div class="caption" style="font-size: 12px; color: var(--ink-muted); font-style: italic; margin-top: 6px;">${escapeHtml(mediaItem.caption || title)} &bull; Credit: NP News Metro Photo Desk</div>
          </div>
        ` : ""}

        ${keyHighlights.length > 0 ? `
          <div class="key-takeaways" style="background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid var(--primary); padding: 18px 22px; border-radius: 4px; margin: 24px 0 28px 0;">
            <strong style="font-size: 13px; text-transform: uppercase; color: var(--primary); letter-spacing: 0.5px; display: block; margin-bottom: 8px;">
              📌 मुख्य बिंदु (Key Highlights &amp; Summary)
            </strong>
            <ul style="margin: 0; padding-left: 20px; font-size: 15px; color: #1e293b; line-height: 1.7;">
              ${keyHighlights.map(h => `<li>${escapeHtml(h)}</li>`).join("\n              ")}
            </ul>
          </div>
        ` : ""}

        <div class="article-body" style="font-size: 17px; line-height: 1.8; color: #1e293b;">
          ${paragraphs.map(p => `<p style="margin-bottom: 20px;">${escapeHtml(p)}</p>`).join("\n        ")}
        </div>

        <div class="editorial-trust-badge" style="margin-top: 32px; padding: 16px 20px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 4px; font-size: 13px; color: #166534; line-height: 1.6;">
          <strong>✓ संपादकीय सत्यनिष्ठा एवं तथ्य सत्यापन (Editorial Verification):</strong> यह रिपोर्ट NP News Metro के निष्पक्ष संपादकीय मानकों और प्रेस काउंसिल ऑफ इंडिया (Press Council of India) की पत्रकारिता आचार संहिता के तहत प्राथमिक स्रोतों एवं ऑन-ग्राउंड संवाददाताओं द्वारा सत्यापित की गई है।
        </div>

        <div style="margin: 36px 0 20px 0; text-align: center;">
          <a href="${canonicalUrl}" style="display: inline-block; background-color: var(--primary); color: #ffffff; padding: 12px 24px; font-size: 15px; font-weight: bold; text-decoration: none; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">ताज़ा ख़बरें और पूरा डिजिटल संस्करण पढ़ें &rarr;</a>
        </div>

        ${relatedArticles.length > 0 ? `
          <div class="related-stories" style="margin-top: 40px; padding-top: 24px; border-top: 2px solid var(--border);">
            <h2 style="font-family: Georgia, serif; font-size: 20px; color: var(--primary); margin-bottom: 16px;">
              संबंधित और प्रमुख समाचार (Related &amp; Top Stories)
            </h2>
            <div class="stories-grid">
              ${relatedArticles.map(rel => {
                const relCat = normalizeCategorySlug(rel.categories?.slug || category || "india");
                const relTitle = rel.title_hi || rel.title;
                return `
                  <article class="story-card">
                    <span class="meta" style="color: var(--primary);">${escapeHtml(CATEGORY_NAMES[relCat] || relCat.toUpperCase())}</span>
                    <h3><a href="${SITE_ORIGIN}/${relCat}/${escapeHtml(rel.slug)}">${escapeHtml(relTitle)}</a></h3>
                    <div class="meta"><a href="${SITE_ORIGIN}/${relCat}/${escapeHtml(rel.slug)}" style="color: var(--primary); text-decoration: none;">पूरा समाचार पढ़ें &rarr;</a></div>
                  </article>
                `;
              }).join("\n")}
            </div>
          </div>
        ` : ""}
      </article>
    `;

    const shareUrl = rawVersionParam ? `${canonicalUrl}?v=${encodeURIComponent(rawVersionParam)}` : `${canonicalUrl}?v=${imageVersion}`;

    const structuredData = isVideo ? {
      "@context": "https://schema.org",
      "@graph": [
        getOrganizationJsonLd(),
        {
          "@type": "WebSite",
          "@id": `${SITE_ORIGIN}/#website`,
          "name": "NP News Metro",
          "url": SITE_ORIGIN,
          "publisher": { "@id": `${SITE_ORIGIN}/#organization` }
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${canonicalUrl}#breadcrumb`,
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_ORIGIN },
            { "@type": "ListItem", "position": 2, "name": "Videos", "item": `${SITE_ORIGIN}/videos` },
            { "@type": "ListItem", "position": 3, "name": title, "item": canonicalUrl }
          ]
        },
        {
          "@type": "VideoObject",
          "@id": `${canonicalUrl}#video`,
          "name": title,
          "description": description,
          "thumbnailUrl": [image],
          "uploadDate": publishedIso,
          "contentUrl": mediaItem.videoUrl || canonicalUrl,
          "embedUrl": mediaItem.videoUrl?.includes("watch?v=")
            ? mediaItem.videoUrl.replace("watch?v=", "embed/")
            : (mediaItem.videoUrl || canonicalUrl),
          "publisher": { "@id": `${SITE_ORIGIN}/#organization` },
          "inLanguage": langCode
        }
      ]
    } : {
      "@context": "https://schema.org",
      "@graph": [
        getOrganizationJsonLd(),
        {
          "@type": "WebSite",
          "@id": `${SITE_ORIGIN}/#website`,
          "name": "NP News Metro",
          "url": SITE_ORIGIN,
          "publisher": { "@id": `${SITE_ORIGIN}/#organization` },
          "potentialAction": {
            "@type": "SearchAction",
            "target": `${SITE_ORIGIN}/search?q={search_term_string}`,
            "query-input": "required name=search_term_string"
          }
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${canonicalUrl}#breadcrumb`,
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_ORIGIN },
            { "@type": "ListItem", "position": 2, "name": categoryName, "item": `${SITE_ORIGIN}/category/${category}` },
            { "@type": "ListItem", "position": 3, "name": title, "item": canonicalUrl }
          ]
        },
        {
          "@type": "NewsArticle",
          "@id": `${canonicalUrl}#article`,
          "isPartOf": { "@id": `${SITE_ORIGIN}/#website` },
          "mainEntityOfPage": { "@type": "WebPage", "@id": canonicalUrl },
          "headline": title,
          "description": description,
          "image": [image],
          "datePublished": publishedIso,
          "dateModified": modifiedIso,
          "articleSection": categoryName,
          "inLanguage": langCode,
          "isAccessibleForFree": "True",
          "copyrightYear": new Date(publishedIso).getFullYear(),
          "copyrightHolder": { "@id": `${SITE_ORIGIN}/#organization` },
          "publisher": { "@id": `${SITE_ORIGIN}/#organization` },
          "author": [
            {
              "@type": "Person",
              "name": authorName,
              "jobTitle": authorRole,
              "url": `${SITE_ORIGIN}/author/${authorSlug}`,
              "worksFor": { "@id": `${SITE_ORIGIN}/#organization` }
            }
          ],
          "speakable": {
            "@type": "SpeakableSpecification",
            "cssSelector": ["h1", ".dek", ".key-takeaways", ".article-body p:first-of-type"]
          },
          "spatialCoverage": {
            "@type": "Place",
            "name": "India",
            "geo": {
              "@type": "GeoCoordinates",
              "latitude": 28.6139,
              "longitude": 77.2090
            }
          }
        }
      ]
    };

    const articleHtml = buildCrawlerHtml({
      title,
      description,
      canonicalUrl,
      shareUrl,
      ogType: mediaItem.type || "article",
      ogImage: image,
      robotsMeta,
      googleNewsMeta,
      jsonLd: structuredData,
      bodyHtml: articleBodyHtml
    });

    if (!bypassCache) {
      setShareCache(articleCacheKey, articleHtml);
    }
    return sendResponse(res, 200, "text/html; charset=utf-8", articleHtml, bypassCache);
  } catch (err) {
    console.error("Crawler share pre-renderer error:", err);
    return sendResponse(res, 500, "text/html; charset=utf-8", `<!DOCTYPE html><html><head><meta name="robots" content="noindex, nofollow" /></head><body><h1>Internal Server Error</h1></body></html>`);
  }
}
