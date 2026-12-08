// @ts-nocheck
import './_suppressWarnings.js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://bogjmdyolhazzvicjrjl.supabase.co';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvZ2ptZHlvbGhhenp2aWNqcmpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NDcxNDAsImV4cCI6MjEwNDAyMzE0MH0.taOdcGmN6pQ3sfuIC2UIVkSV-8j0Y_wuXS-7Un4xo_0';

let supabaseClient = null;

async function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  try {
    const { createClient } = await import('@supabase/supabase-js');
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      realtime: { createClient: () => null }
    });
    return supabaseClient;
  } catch {
    return null;
  }
}

async function querySupabaseRest(pathAndQuery) {
  const res = await fetch(`${supabaseUrl}/rest/v1/${pathAndQuery}`, {
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      Accept: 'application/json'
    }
  });
  if (!res.ok) {
    throw new Error(`Supabase REST error: HTTP ${res.status}`);
  }
  return res.json();
}

export const BASE_URL = 'https://www.npnewsmetro.com';

export const escapeXml = (unsafe) => {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

export const DEFAULT_CATEGORIES = [
  'india', 'politics', 'social', 'opinion', 'business', 'lifestyle',
  'crime', 'astrology', 'entertainment', 'sports', 'religion', 'technology', 'world'
];

export const HUB_PAGES = ['latest', 'trending', 'videos', 'photos', 'metromat'];

export const STATIC_PAGES = [
  'about', 'contact', 'privacy', 'disclaimer', 'terms',
  'ethics', 'editorial-team', 'corrections', 'advertise',
  'cookie-policy', 'epaper'
];

// Kept empty for backwards compatibility — mock fallbacks are never emitted into live sitemaps or feeds
export const FALLBACK_ARTICLES = [];
export const FALLBACK_VIDEOS = [];

const normalizeArticleCategory = (rawSlug) => {
  const clean = String(rawSlug || 'india').toLowerCase().trim();
  if (clean === 'economy') return 'business';
  if (clean === 'metromat' || clean === 'metro-mat') return 'opinion';
  return clean || 'india';
};

const resolveSitemapImageUrl = (img, slug) => {
  if (!img || typeof img !== 'string' || !img.trim()) return '';
  const trimmed = img.trim();
  if (trimmed.startsWith('data:')) {
    return slug ? `${BASE_URL}/api/image?slug=${encodeURIComponent(slug)}` : '';
  }
  if (/^https?:\/\/pub-[a-zA-Z0-9]+\.r2\.dev/.test(trimmed)) {
    return trimmed.replace(/^https?:\/\/pub-[a-zA-Z0-9]+\.r2\.dev/, 'https://cdn.npnewsmetro.com');
  }
  if (trimmed.includes('supabase.co/storage/v1/object/public/')) {
    const pathAfter = trimmed.split('/storage/v1/object/public/')[1];
    return pathAfter ? `https://cdn.npnewsmetro.com/${pathAfter.replace(/^\/+/, '')}` : '';
  }
  if (trimmed.includes('supabase.co/storage/v1/render/image/public/')) {
    const pathAfter = trimmed.split('/storage/v1/render/image/public/')[1]?.split('?')[0];
    return pathAfter ? `https://cdn.npnewsmetro.com/${pathAfter.replace(/^\/+/, '')}` : '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `${BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

let cachedLiveArticles = null;
let cachedLiveArticlesTime = 0;
let cachedLiveVideos = null;
let cachedLiveVideosTime = 0;
const SITEMAP_CACHE_TTL = 30 * 60 * 1000; // 30 minutes in-memory

export async function fetchLiveArticles() {
  if (cachedLiveArticles && (Date.now() - cachedLiveArticlesTime < SITEMAP_CACHE_TTL)) {
    return cachedLiveArticles;
  }

  try {
    let data = null;
    const client = await getSupabaseClient();
    if (client) {
      const result = await client
        .from('articles')
        .select(`
          slug, title, title_hi, seo_title, excerpt, dek_hi,
          published_at, updated_at, featured_image_url,
          featured_image_caption, author_name, robots_index,
          categories(slug)
        `)
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .order('published_at', { ascending: false, nullsFirst: false })
        .limit(500);
      if (result.error) throw result.error;
      data = result.data;
    } else {
      data = await querySupabaseRest(
        'articles?select=slug,title,title_hi,seo_title,excerpt,dek_hi,published_at,updated_at,featured_image_url,featured_image_caption,author_name,robots_index,categories(slug)&status=eq.published&published_at=not.is.null&order=published_at.desc.nullslast&limit=500'
      );
    }

    if (!Array.isArray(data) || data.length === 0) {
      return cachedLiveArticles || [];
    }

    const nowMs = Date.now();
    const liveArticles = data
      .filter(item => {
        if (!item?.slug || !item?.title) return false;
        if (
          item.slug === 'auto-draft' ||
          item.slug.startsWith('auto-draft') ||
          item.slug === 'draft' ||
          item.slug.includes('unauthorized') ||
          item.title === 'Unauthorized Article Attempt'
        ) {
          return false;
        }
        if (item.robots_index === false) return false;
        if (item.published_at) {
          const pubMs = new Date(item.published_at).getTime();
          if (!isNaN(pubMs) && pubMs > nowMs + 60000) return false;
        }
        return true;
      })
      .map(item => {
        const rawCat = Array.isArray(item.categories) ? item.categories[0]?.slug : item.categories?.slug;
        const catSlug = normalizeArticleCategory(rawCat);
        const resolvedTitle = item.title_hi || item.title;
        return {
          slug: item.slug,
          category: catSlug,
          title: resolvedTitle,
          seoTitle: item.seo_title || resolvedTitle,
          titleHi: item.title_hi || null,
          excerpt: item.dek_hi || item.excerpt || item.featured_image_caption || resolvedTitle,
          publishedAt: item.published_at || new Date().toISOString(),
          updatedAt: item.updated_at || item.published_at || new Date().toISOString(),
          featuredImage: resolveSitemapImageUrl(item.featured_image_url, item.slug),
          caption: item.featured_image_caption || item.dek_hi || item.excerpt || resolvedTitle,
          authorName: item.author_name || 'NP News Metro Desk',
          tags: []
        };
      });

    cachedLiveArticles = liveArticles;
    cachedLiveArticlesTime = Date.now();
    return liveArticles;
  } catch {
    return cachedLiveArticles || [];
  }
}

export async function fetchLiveVideos() {
  if (cachedLiveVideos && (Date.now() - cachedLiveVideosTime < SITEMAP_CACHE_TTL)) {
    return cachedLiveVideos;
  }

  try {
    let data = null;
    const client = await getSupabaseClient();
    if (client) {
      const result = await client
        .from('videos')
        .select('slug, title, description, thumbnail_url, youtube_url, youtube_video_id, published_at, duration_seconds')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(200);
      if (result.error) throw result.error;
      data = result.data;
    } else {
      data = await querySupabaseRest(
        'videos?select=slug,title,description,thumbnail_url,youtube_url,youtube_video_id,published_at,duration_seconds&status=eq.published&order=published_at.desc&limit=200'
      );
    }

    if (!Array.isArray(data) || data.length === 0) {
      return cachedLiveVideos || [];
    }

    const liveVideos = data
      .filter(v => v?.slug && v?.title && (v.youtube_url || v.youtube_video_id))
      .map(v => {
        const ytId = v.youtube_video_id;
        const videoUrl = v.youtube_url || `https://www.youtube.com/watch?v=${ytId}`;
        const playerLoc = ytId
          ? `https://www.youtube.com/embed/${ytId}`
          : (videoUrl.includes('watch?v=') ? videoUrl.replace('watch?v=', 'embed/') : videoUrl);
        const thumbnailUrl = resolveSitemapImageUrl(
          v.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : `${BASE_URL}/uploads/logo-circle.png`),
          v.slug
        );
        return {
          slug: v.slug,
          title: v.title,
          description: v.description || v.title,
          videoUrl,
          playerLoc,
          thumbnailUrl,
          durationSeconds: v.duration_seconds || undefined,
          publishedAt: v.published_at || new Date().toISOString()
        };
      });

    cachedLiveVideos = liveVideos;
    cachedLiveVideosTime = Date.now();
    return liveVideos;
  } catch {
    return cachedLiveVideos || [];
  }
}

export function buildSitemapIndexXml() {
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${BASE_URL}/sitemap.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${BASE_URL}/news-sitemap.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${BASE_URL}/image-sitemap.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${BASE_URL}/video-sitemap.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
</sitemapindex>
`;
}

export function buildMainSitemapXml(articles = [], videos = []) {
  const today = new Date().toISOString().slice(0, 10);
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${BASE_URL}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>always</changefreq>
    <priority>1.0</priority>
  </url>
`;

  for (const hub of HUB_PAGES) {
    xml += `  <url>
    <loc>${BASE_URL}/${escapeXml(hub)}</loc>
    <changefreq>hourly</changefreq>
    <priority>0.85</priority>
  </url>
`;
  }

  for (const cat of DEFAULT_CATEGORIES) {
    xml += `  <url>
    <loc>${BASE_URL}/category/${escapeXml(cat)}</loc>
    <changefreq>hourly</changefreq>
    <priority>0.8</priority>
  </url>
`;
  }

  for (const page of STATIC_PAGES) {
    xml += `  <url>
    <loc>${BASE_URL}/${escapeXml(page)}</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
`;
  }

  const seen = new Set();
  for (const article of articles) {
    if (!article?.slug) continue;
    const cat = normalizeArticleCategory(article.category);
    const loc = `${BASE_URL}/${cat}/${article.slug}`;
    if (!seen.has(loc)) {
      seen.add(loc);
      const rawDate = article.updatedAt || article.publishedAt;
      const parsedDate = rawDate ? new Date(rawDate) : new Date();
      const lastmod = (!isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : new Date().toISOString()).slice(0, 10);
      xml += `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
`;
    }
  }

  for (const video of videos) {
    if (!video?.slug) continue;
    const loc = `${BASE_URL}/videos/${video.slug}`;
    if (!seen.has(loc)) {
      seen.add(loc);
      xml += `  <url>
    <loc>${escapeXml(loc)}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
`;
    }
  }

  xml += `</urlset>\n`;
  return xml;
}

export function buildNewsSitemapXml(articles = []) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
`;

  const nowMs = Date.now();
  const twoDaysAgo = nowMs - 48 * 60 * 60 * 1000;
  const recentArticles = [...articles]
    .filter(a => {
      if (!a?.slug || !a?.title) return false;
      const pubMs = new Date(a.publishedAt || 0).getTime();
      return !isNaN(pubMs) && pubMs >= twoDaysAgo && pubMs <= nowMs + 60000;
    })
    .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime());

  const seen = new Set();
  for (const article of recentArticles) {
    const cat = normalizeArticleCategory(article.category);
    const loc = `${BASE_URL}/${cat}/${article.slug}`;
    if (!seen.has(loc)) {
      seen.add(loc);
      const pubDate = new Date(article.publishedAt).toISOString();
      const headline = article.seoTitle || article.title;
      const lang = article.titleHi || /[\u0900-\u097F]/.test(headline) ? 'hi' : 'en';

      xml += `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>NP News Metro</news:name>
        <news:language>${lang}</news:language>
      </news:publication>
      <news:publication_date>${pubDate}</news:publication_date>
      <news:title>${escapeXml(headline)}</news:title>
`;
      if (Array.isArray(article.tags) && article.tags.length > 0) {
        xml += `      <news:keywords>${escapeXml(article.tags.slice(0, 5).join(', '))}</news:keywords>\n`;
      }
      xml += `    </news:news>
  </url>
`;
    }
  }

  xml += `</urlset>\n`;
  return xml;
}

export function buildImageSitemapXml(articles = []) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
`;

  const seen = new Set();
  for (const article of articles) {
    if (!article?.slug || !article?.featuredImage) continue;
    const imgUrl = resolveSitemapImageUrl(article.featuredImage, article.slug);
    if (!imgUrl || !/^https?:\/\//i.test(imgUrl)) continue;
    const cat = normalizeArticleCategory(article.category);
    const loc = `${BASE_URL}/${cat}/${article.slug}`;
    if (!seen.has(loc)) {
      seen.add(loc);
      xml += `  <url>
    <loc>${escapeXml(loc)}</loc>
    <image:image>
      <image:loc>${escapeXml(imgUrl)}</image:loc>
      <image:caption>${escapeXml(article.caption || article.title)}</image:caption>
      <image:title>${escapeXml(article.title)}</image:title>
    </image:image>
  </url>
`;
    }
  }

  xml += `</urlset>\n`;
  return xml;
}

export function buildVideoSitemapXml(videos = []) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
`;

  const seen = new Set();
  for (const video of videos) {
    if (!video?.slug || !video?.title) continue;
    const playerLoc = video.playerLoc || video.videoUrl;
    const thumbnailUrl = video.thumbnailUrl;
    if (!playerLoc || !thumbnailUrl) continue;
    const loc = `${BASE_URL}/videos/${video.slug}`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    const pubDate = video.publishedAt ? new Date(video.publishedAt).toISOString() : new Date().toISOString();
    xml += `  <url>
    <loc>${escapeXml(loc)}</loc>
    <video:video>
      <video:thumbnail_loc>${escapeXml(thumbnailUrl)}</video:thumbnail_loc>
      <video:title>${escapeXml(video.title)}</video:title>
      <video:description>${escapeXml(video.description || video.title)}</video:description>
      <video:player_loc>${escapeXml(playerLoc)}</video:player_loc>
${video.durationSeconds && Number(video.durationSeconds) > 0 ? `      <video:duration>${Math.round(Number(video.durationSeconds))}</video:duration>\n` : ''}      <video:publication_date>${pubDate}</video:publication_date>
      <video:family_friendly>yes</video:family_friendly>
    </video:video>
  </url>
`;
  }

  xml += `</urlset>\n`;
  return xml;
}

export function buildRssXml(articles = []) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>NP News Metro</title>
    <link>${BASE_URL}</link>
    <description>National News, Policy, Governance &amp; Investigative Journalism</description>
    <language>hi-IN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />
`;

  const seen = new Set();
  for (const article of articles) {
    if (!article?.slug || !article?.title) continue;
    const cat = normalizeArticleCategory(article.category);
    const link = `${BASE_URL}/${cat}/${article.slug}`;
    if (seen.has(link)) continue;
    seen.add(link);
    const pubDate = article.publishedAt ? new Date(article.publishedAt).toUTCString() : new Date().toUTCString();

    xml += `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(article.excerpt || article.caption || article.title)}</description>
      <dc:creator>${escapeXml(article.authorName || 'NP News Metro Desk')}</dc:creator>
      <category>${escapeXml(cat.toUpperCase())}</category>
    </item>
`;
  }

  xml += `  </channel>
</rss>
`;
  return xml;
}

export function buildRobotsTxt() {
  return `# Robots.txt - NP News Metro Search Engine & Social Crawler Directives
User-agent: *
Allow: /
Allow: /api/image/
Allow: /api/image
Disallow: /admin/
Disallow: /admin
Disallow: /api/
Disallow: /login
Disallow: /auth/

# Twitter / X Social Previews & Featured Images
User-agent: Twitterbot
Allow: /

User-agent: Xbot
Allow: /

# Social Media & Messaging Platforms
User-agent: facebookexternalhit
Allow: /

User-agent: WhatsApp
Allow: /

User-agent: TelegramBot
Allow: /

User-agent: LinkedInBot
Allow: /

User-agent: Discordbot
Allow: /

User-agent: Applebot
Allow: /

User-agent: Pinterest
Allow: /

# Search Engine & AdSense Primary Directives (Fast indexing, zero delay)
User-agent: Googlebot
Allow: /

User-agent: Googlebot-News
Allow: /

User-agent: Mediapartners-Google
Allow: /

User-agent: AdsBot-Google
Allow: /

User-agent: Bingbot
Allow: /

# Commercial SEO Crawlers (Rate Throttled to protect bandwidth)
User-agent: AhrefsBot
Crawl-delay: 2

User-agent: SemrushBot
Crawl-delay: 2

User-agent: PetalBot
Crawl-delay: 3

User-agent: Bytespider
Crawl-delay: 3

# XML Sitemaps (Canonical Domain)
Sitemap: ${BASE_URL}/sitemap_index.xml
Sitemap: ${BASE_URL}/sitemap.xml
Sitemap: ${BASE_URL}/news-sitemap.xml
Sitemap: ${BASE_URL}/image-sitemap.xml
Sitemap: ${BASE_URL}/video-sitemap.xml
Sitemap: ${BASE_URL}/rss.xml
`;
}

export function sendXmlResponse(res, xmlBody) {
  res.statusCode = 200;
  if (typeof res.setHeader === 'function') {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
  }
  if (typeof res.status === 'function' && typeof res.send === 'function') {
    return res.status(200).send(xmlBody);
  }
  return res.end(xmlBody);
}

export function sendTextResponse(res, textBody) {
  res.statusCode = 200;
  if (typeof res.setHeader === 'function') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400');
  }
  if (typeof res.status === 'function' && typeof res.send === 'function') {
    return res.status(200).send(textBody);
  }
  return res.end(textBody);
}
