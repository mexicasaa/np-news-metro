// @ts-nocheck
import './_suppressWarnings.js';
import {
  fetchLiveArticles,
  fetchLiveVideos,
  buildSitemapIndexXml,
  buildMainSitemapXml,
  buildNewsSitemapXml,
  buildImageSitemapXml,
  buildVideoSitemapXml,
  buildRssXml,
  buildRobotsTxt,
  sendXmlResponse,
  sendTextResponse,
  DEFAULT_CATEGORIES,
  HUB_PAGES,
  BASE_URL
} from './_sitemapHelper.js';

const xmlWarmCache = new Map();
const XML_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

export default async function handler(req, res) {
  const type = req.query?.type || 'index';

  // 1. Static Text/Auth Handlers
  if (type === 'BingSiteAuth') {
    return sendXmlResponse(res, `<?xml version="1.0"?>
<users>
  <user>A6AC5AC0DF7666DF72BEE1DC1E1D94C0</user>
</users>`);
  }

  if (type === 'indexnow-key') {
    return sendTextResponse(res, '968b4404627f469a8e29b9a607c4b1e7');
  }

  if (type === 'robots') {
    return sendTextResponse(res, buildRobotsTxt());
  }

  // Check warm cache for XML responses
  const cachedXml = xmlWarmCache.get(type);
  if (cachedXml && Date.now() - cachedXml.timestamp < XML_CACHE_TTL) {
    return sendXmlResponse(res, cachedXml.xml);
  }

  // 2. Video Sitemap (Queries live Supabase videos)
  if (type === 'video') {
    try {
      const videos = await fetchLiveVideos();
      const xml = buildVideoSitemapXml(videos);
      if (videos.length > 0) {
        xmlWarmCache.set(type, { xml, timestamp: Date.now() });
      }
      return sendXmlResponse(res, xml);
    } catch (err) {
      console.error('Error generating video sitemap:', err);
      return res.status(500).send('Internal Server Error generating video sitemap: ' + (err?.message || err));
    }
  }

  // 3. Sitemap Index
  if (type === 'index') {
    const xml = buildSitemapIndexXml();
    xmlWarmCache.set(type, { xml, timestamp: Date.now() });
    return sendXmlResponse(res, xml);
  }

  // 4. IndexNow Submission Webhook/Trigger
  if (type === 'indexnow') {
    if (req.method !== 'POST' && req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' });
    }
    try {
      const articles = await fetchLiveArticles();
      const recentUrls = articles.slice(0, 50).map(a => `${BASE_URL}/${a.category || 'india'}/${a.slug}`);
      const hubUrls = HUB_PAGES.map(h => `${BASE_URL}/${h}`);
      const categoryUrls = DEFAULT_CATEGORIES.map(c => `${BASE_URL}/category/${c}`);
      const urlList = [BASE_URL, ...hubUrls, ...categoryUrls, ...recentUrls];

      const payload = {
        host: 'www.npnewsmetro.com',
        key: '968b4404627f469a8e29b9a607c4b1e7',
        keyLocation: 'https://www.npnewsmetro.com/968b4404627f469a8e29b9a607c4b1e7.txt',
        urlList: urlList.slice(0, 100)
      };

      const response = await fetch('https://api.indexnow.org/IndexNow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload)
      });

      return res.status(200).json({
        success: true,
        status: response.status,
        submittedUrlsCount: payload.urlList.length
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'IndexNow submission failed' });
    }
  }

  // 5. Article-based Sitemaps & Feeds
  try {
    let xml = '';
    if (type === 'news') {
      const articles = await fetchLiveArticles();
      xml = buildNewsSitemapXml(articles);
    } else if (type === 'image') {
      const articles = await fetchLiveArticles();
      xml = buildImageSitemapXml(articles);
    } else if (type === 'rss') {
      const articles = await fetchLiveArticles();
      xml = buildRssXml(articles);
    } else {
      // Default: Main sitemap (articles + videos + categories + hubs + static)
      const [articles, videos] = await Promise.all([
        fetchLiveArticles(),
        fetchLiveVideos()
      ]);
      xml = buildMainSitemapXml(articles, videos);
    }

    xmlWarmCache.set(type, { xml, timestamp: Date.now() });
    return sendXmlResponse(res, xml);
  } catch (err) {
    console.error(`Error generating feed [${type}]:`, err);
    return res.status(500).send('Internal Server Error generating feed: ' + (err?.message || err));
  }
}
