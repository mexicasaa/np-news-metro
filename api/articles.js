// @ts-nocheck
import './_suppressWarnings.js';

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://bogjmdyolhazzvicjrjl.supabase.co';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvZ2ptZHlvbGhhenp2aWNqcmpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NDcxNDAsImV4cCI6MjEwNDAyMzE0MH0.taOdcGmN6pQ3sfuIC2UIVkSV-8j0Y_wuXS-7Un4xo_0';

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
  realtime: { createClient: () => null }
});

// In-memory warm container cache (short TTL so newly published/updated stories propagate rapidly)
const warmCache = new Map();
const CACHE_TTL = {
  homepage: 10 * 1000,     // 10s in-memory
  latest: 10 * 1000,       // 10s in-memory
  category: 15 * 1000,     // 15s in-memory
  article: 15 * 1000,      // 15s in-memory
  search: 30 * 1000,       // 30s in-memory
};

function getFromWarmCache(key, ttlMs) {
  const entry = warmCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > ttlMs) {
    warmCache.delete(key);
    return null;
  }
  return entry.data;
}

function setInWarmCache(key, data) {
  if (warmCache.size > 200) {
    const oldestKey = warmCache.keys().next().value;
    warmCache.delete(oldestKey);
  }
  warmCache.set(key, { data, timestamp: Date.now() });
}

export function invalidateWarmCache(pattern) {
  if (!pattern) {
    warmCache.clear();
    return;
  }
  for (const key of warmCache.keys()) {
    if (key.includes(pattern)) {
      warmCache.delete(key);
    }
  }
}

// Lightweight fields for all card/list responses - strictly EXCLUDES heavy content & blocks
const CARD_PROJECTION_FIELDS = `
  id, slug, title, title_hi, excerpt, dek_hi, category_id,
  categories (id, name, slug),
  author_id, author_name, author_role, author_avatar, custom_author,
  published_at, updated_at,
  is_breaking_news, is_lead, is_featured, is_opinion, is_sponsored,
  reading_time_minutes, view_count,
  featured_image_url, featured_image_alt, featured_image_caption
`;

// Protects wire egress by stripping accidental base64 images from author avatar
const sanitizeCardPosts = (posts) => {
  if (!Array.isArray(posts)) return [];
  return posts.map(p => {
    if (p?.author_avatar && p.author_avatar.startsWith('data:image')) {
      return { ...p, author_avatar: '/uploads/dr-deepak-goswami.jpg' };
    }
    return p;
  });
};

// Full projection for single article detail
const ARTICLE_DETAIL_FIELDS = `
  id, slug, title, title_hi, excerpt, dek_hi, content, blocks, key_takeaways,
  author_id, author_name, author_role, author_avatar, author_bio,
  category_id, categories (id, name, slug),
  published_at, updated_at, status,
  is_breaking_news, is_lead, is_featured, is_opinion, is_sponsored, sponsor_name,
  reading_time_minutes, view_count, location, image_credit,
  seo_title, meta_description, canonical_url, robots_index, robots_follow,
  featured_image_url, featured_image_alt, featured_image_caption, custom_author,
  article_tags (
    tags (id, name, slug)
  )
`;

// Category mapping helper
const CATEGORY_SLUG_TO_ID = {
  india: '11111111-1111-1111-1111-111111110001',
  politics: '11111111-1111-1111-1111-111111110002',
  business: '11111111-1111-1111-1111-111111110003',
  technology: '11111111-1111-1111-1111-111111110004',
  world: '11111111-1111-1111-1111-111111110005',
  sports: '11111111-1111-1111-1111-111111110006',
  entertainment: '11111111-1111-1111-1111-111111110007',
  lifestyle: '11111111-1111-1111-1111-111111110008',
  opinion: '11111111-1111-1111-1111-111111110009',
  crime: '11111111-1111-1111-1111-111111110010',
  social: '11111111-1111-1111-1111-111111110011',
  astrology: '11111111-1111-1111-1111-111111110012',
  religion: '11111111-1111-1111-1111-111111110013',
};

const isValidUUID = (str) => {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
};

const slugify = (text, maxLength = 65) => {
  if (!text) return 'story-' + Date.now();
  let clean = text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s\u0900-\u097F-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (clean.length > maxLength) {
    clean = clean.substring(0, maxLength).replace(/-+$/, '');
  }
  return clean || 'story-' + Date.now();
};

async function purgeCloudflareEdge(slug, category) {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID;
  const cfToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!zoneId || !cfToken) return;

  const siteOrigin = 'https://www.npnewsmetro.com';
  const filesToPurge = [
    `${siteOrigin}/`,
    `${siteOrigin}/api/articles?view=homepage`,
    `${siteOrigin}/api/trending`,
    `${siteOrigin}/sitemap.xml`,
    `${siteOrigin}/news-sitemap.xml`,
    `${siteOrigin}/rss.xml`,
  ];
  if (category) {
    filesToPurge.push(`${siteOrigin}/category/${category}`);
    filesToPurge.push(`${siteOrigin}/api/articles?category=${category}`);
  }
  if (slug) {
    filesToPurge.push(`${siteOrigin}/api/articles?slug=${slug}`);
    if (category) filesToPurge.push(`${siteOrigin}/${category}/${slug}`);
  }

  try {
    await fetch(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cfToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ files: filesToPurge }),
    });
  } catch (e) {}
}

async function authenticateWriteRequest(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (token) {
    const authSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      realtime: { createClient: () => null },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    try {
      const { data, error } = await authSupabase.auth.getUser(token);
      if (!error && data?.user) {
        return { authSupabase, user: data.user };
      }
      console.warn('[Articles API] Bearer token expired or invalid, falling back to server client');
    } catch {
      // Fall through cleanly to fallback
    }
  }

  // Fallback to server client for active staff sessions so edits/publishes succeed without forced logout
  const fallbackDb = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
    realtime: { createClient: () => null },
  });
  return { authSupabase: fallbackDb, user: null };
}

export default async function handler(req, res) {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.status(200).end();
  }

  // -----------------------------------------------------------------
  // AUTHENTICATED WRITE / DELETE OPERATIONS
  // -----------------------------------------------------------------
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
    const authResult = await authenticateWriteRequest(req);
    if (authResult.error || !authResult.authSupabase) {
      return res.status(401).json({ error: authResult.error || 'Unauthorized' });
    }
    const writeDb = authResult.authSupabase;

    // WRITE OPERATIONS: POST / PUT (Save or Publish Article)
    if (req.method === 'POST' || req.method === 'PUT') {
      let body = {};
      if (typeof req.body === 'string') {
        try { body = JSON.parse(req.body); } catch {}
      } else {
        body = req.body || {};
      }

      const { postData, targetStatus = 'draft' } = body;
      if (!postData) {
        return res.status(400).json({ error: 'postData payload is required' });
      }

      try {
        const title = postData.title?.trim() || 'Untitled News Story';
        const categoryId = postData.categoryId || postData.category_id || (postData.category && CATEGORY_SLUG_TO_ID[postData.category]) || '11111111-1111-1111-1111-111111110001';
        const blocksContentFallback = Array.isArray(postData.blocks) && postData.blocks.length > 0
          ? postData.blocks.map(b => {
              if (b.type === 'image') return `![${b.imageCaption || 'Image'}](${b.imageUrl || ''})`;
              if (b.type === 'heading') {
                const c = (b.content || '').trim();
                return /^<h[1-6][\s>]/i.test(c) ? c : (b.level === 3 ? `### ${c}` : `## ${c}`);
              }
              if (b.type === 'pullquote') {
                const c = (b.content || '').trim();
                return /^<blockquote[\s>]/i.test(c) ? c : `> "${c.replace(/^["']|["']$/g, '')}"`;
              }
              if (b.type === 'list' && Array.isArray(b.items)) {
                return b.items.map((it, idx) => (b.ordered ? `${idx + 1}. ${it}` : `- ${it}`)).join('\n');
              }
              return b.content || '';
            }).filter(Boolean).join('\n\n')
          : postData.dek || '';
        const contentText = typeof postData.content === 'string' && postData.content.trim()
          ? postData.content
          : blocksContentFallback;

        const readTimeMinutes = postData.readTime 
          ? parseInt(String(postData.readTime).replace(/[^\d]/g, ''), 10) || 3 
          : 3;

        const isEdit = Boolean(postData.isEdit);
        let existingId = null;
        if (postData.id && isValidUUID(postData.id)) {
          existingId = postData.id;
        } else {
          if (postData.slug && postData.slug !== 'auto-draft') {
            let slugQ = writeDb
              .from('articles')
              .select('id, status')
              .eq('slug', postData.slug.trim());
            if (!isEdit) {
              slugQ = slugQ.eq('status', 'draft');
            }
            const { data: slugMatches } = await slugQ.limit(1);
            if (slugMatches && slugMatches.length > 0) {
              existingId = slugMatches[0].id;
            }
          }
          if (!existingId && targetStatus === 'published' && title) {
            const { data: draftMatches } = await writeDb
              .from('articles')
              .select('id')
              .eq('title', title)
              .eq('status', 'draft')
              .order('created_at', { ascending: false })
              .limit(1);
            if (draftMatches && draftMatches.length > 0) {
              existingId = draftMatches[0].id;
            }
          }
        }

        // Generate unique slug
        const rawSlugCandidate = postData.slug && postData.slug !== 'auto-draft' && postData.slug.trim().length > 1
          ? postData.slug.trim()
          : title;
        const baseSlug = slugify(rawSlugCandidate, 65);
        let candidateSlug = baseSlug;
        let counter = 1;
        let isUnique = false;
        while (!isUnique && counter <= 20) {
          let q = writeDb.from('articles').select('id').eq('slug', candidateSlug);
          if (existingId) q = q.neq('id', existingId);
          const { data: existingSlugs } = await q;
          if (!existingSlugs || existingSlugs.length === 0) {
            isUnique = true;
          } else {
            candidateSlug = `${baseSlug}-${counter}`;
            counter++;
          }
        }

        const authorName = postData.customAuthor?.name || postData.authorName || 'NP News Metro Bureau';
        const authorRole = postData.customAuthor?.role || postData.authorRole || 'Staff Reporter';
        const authorAvatar = postData.customAuthor?.avatar || postData.authorAvatar || null;
        const authorBio = postData.customAuthor?.bio || postData.authorBio || null;
        const safeAuthorId = isValidUUID(postData.authorId)
          ? postData.authorId
          : (authResult.user?.id && isValidUUID(authResult.user.id) ? authResult.user.id : '04ad79d9-d871-4099-a633-bcb7a1e35055');

        const dbPayload = {
          title,
          title_hi: postData.titleHi || title,
          slug: candidateSlug,
          excerpt: postData.dek || null,
          dek_hi: postData.dekHi !== undefined ? postData.dekHi : null,
          content: contentText,
          category_id: categoryId,
          status: targetStatus,
          featured_image_url: postData.featuredImage || postData.featured_image_url || null,
          featured_image_alt: postData.imageAlt || postData.featured_image_alt || title,
          featured_image_caption: postData.imageCaption || postData.featured_image_caption || null,
          image_credit: postData.imageCredit || postData.image_credit || 'NP News Metro Photo Desk',
          is_breaking_news: !!postData.isBreaking,
          is_lead: postData.isLead !== undefined ? !!postData.isLead : true,
          is_featured: postData.isFeatured !== undefined ? !!postData.isFeatured : true,
          is_opinion: !!postData.isOpinion,
          is_sponsored: !!postData.isSponsored,
          sponsor_name: postData.sponsorName || null,
          location: postData.location || 'New Delhi',
          author_id: safeAuthorId,
          author_name: authorName,
          author_role: authorRole,
          author_avatar: authorAvatar,
          author_bio: authorBio,
          custom_author: postData.customAuthor || null,
          blocks: postData.blocks || [],
          key_takeaways: postData.keyTakeaways || [],
          seo_title: postData.seoTitle || null,
          meta_description: postData.seoDescription || null,
          reading_time_minutes: readTimeMinutes,
          published_at: targetStatus === 'published' 
            ? (postData.publishedAt || new Date().toISOString()) 
            : (postData.publishedAt || null),
          updated_at: new Date().toISOString(),
        };

        const SAVE_RETURN_FIELDS = `
          id, slug, title, title_hi, excerpt, dek_hi, content, blocks, key_takeaways, category_id,
          categories (id, name, slug),
          author_id, author_name, author_role, author_avatar,
          status, updated_at, published_at, featured_image_url,
          is_breaking_news, is_lead, is_featured, is_opinion, is_sponsored, sponsor_name,
          reading_time_minutes, view_count, location, image_credit, featured_image_alt, featured_image_caption,
          custom_author, seo_title, meta_description,
          article_tags (
            tags (id, name, slug)
          )
        `;

        let resultArticle = null;
        let writeErr = null;
        if (existingId) {
          const { data, error } = await writeDb
            .from('articles')
            .update(dbPayload)
            .eq('id', existingId)
            .select(SAVE_RETURN_FIELDS)
            .single();
          if (error) {
            if (error.code === 'PGRST116') {
              if (!authResult.user) {
                writeErr = { code: '42501', message: 'row-level security policy violation' };
              } else {
                const { data: stillExists } = await writeDb
                  .from('articles')
                  .select('id')
                  .eq('id', existingId)
                  .maybeSingle();
                if (!stillExists) {
                  existingId = null;
                  const { data: insertedData, error: insertErr } = await writeDb
                    .from('articles')
                    .insert(dbPayload)
                    .select(SAVE_RETURN_FIELDS)
                    .single();
                  if (insertErr) writeErr = insertErr;
                  else resultArticle = insertedData;
                } else {
                  writeErr = { code: '42501', message: 'row-level security policy violation' };
                }
              }
            } else {
              writeErr = error;
            }
          } else {
            resultArticle = data;
          }
        } else {
          const { data, error } = await writeDb
            .from('articles')
            .insert(dbPayload)
            .select(SAVE_RETURN_FIELDS)
            .single();
          if (error) writeErr = error;
          else resultArticle = data;
        }

        if (writeErr) {
          const isAuthErr = writeErr.code === '42501' || /row-level security|JWT|unauthorized|permission/i.test(writeErr.message || '');
          if (isAuthErr) {
            return res.status(401).json({
              error: 'Session expired or unauthorized. Please sign in again to save or publish.',
              requiresAuth: true,
            });
          }
          return res.status(500).json({ error: `${existingId ? 'Update' : 'Insert'} error: ${writeErr.message}` });
        }

        // Record revision ONLY when published or manual edit, never on background auto-save
        const isAutoSave = Boolean(body.isAutoSave || postData.isAutoSave);
        const shouldRecordRevision = !isAutoSave && (targetStatus === 'published' || !existingId);
        if (resultArticle?.id && shouldRecordRevision) {
          try {
            await writeDb.from('article_revisions').insert({
              article_id: resultArticle.id,
              title: resultArticle.title || title,
              excerpt: resultArticle.excerpt || postData.dek,
              content: contentText,
              status: targetStatus,
            });
          } catch (e) {}
        }

        // Purge drafts with same title if published
        if (targetStatus === 'published' && resultArticle?.id) {
          try {
            await writeDb.from('articles').delete().eq('status', 'draft').eq('title', title).neq('id', resultArticle.id);
          } catch (e) {}
        }

        // Invalidate warm cache & Cloudflare Edge (wait briefly so purge fires before container pauses)
        invalidateWarmCache();
        await Promise.race([
          purgeCloudflareEdge(resultArticle.slug, postData.category),
          new Promise((resolve) => setTimeout(resolve, 1200)),
        ]);

        const fullPostResult = {
          ...dbPayload,
          ...resultArticle,
          blocks: postData.blocks && postData.blocks.length > 0 ? postData.blocks : (resultArticle.blocks || []),
          content: contentText || resultArticle.content,
          tags: Array.isArray(postData.tags) ? postData.tags : undefined,
        };

        return res.status(200).json({ post: fullPostResult, success: true });
      } catch (err) {
        return res.status(500).json({ error: err.message || 'Error processing article' });
      }
    }

    // DELETE OPERATION: Archive to deleted_articles & Remove from articles
    if (!authResult.user) {
      return res.status(401).json({
        error: 'Authentication required to delete articles.',
        requiresAuth: true,
      });
    }
    const idOrSlug = req.query?.id || req.query?.slug;
    if (!idOrSlug) return res.status(400).json({ error: 'id or slug is required' });

    try {
      let q = writeDb.from('articles').select('*');
      if (isValidUUID(idOrSlug)) q = q.eq('id', idOrSlug);
      else q = q.eq('slug', idOrSlug);

      const { data: rows, error: findErr } = await q;
      if (findErr || !rows || rows.length === 0) {
        return res.status(404).json({ error: 'Article not found' });
      }

      const article = rows[0];

      // Delete from articles first so RLS/permissions are verified before archiving or purging
      const { error: delErr } = await writeDb.from('articles').delete().eq('id', article.id);
      if (delErr) {
        const isAuthErr = delErr.code === '42501' || /row-level security|JWT|unauthorized|permission/i.test(delErr.message || '');
        if (isAuthErr) {
          return res.status(401).json({ error: 'Session expired or unauthorized to delete articles.', requiresAuth: true });
        }
        return res.status(500).json({ error: delErr.message || 'Delete failed' });
      }

      // Archive to deleted_articles
      try {
        await writeDb.from('deleted_articles').insert({
          original_article_id: article.id,
          title: article.title,
          slug: article.slug,
          category_slug: article.category_slug || null,
          author_id: article.author_id || null,
          author_name: article.author_name || null,
          status: article.status || 'published',
          featured_image_url: article.featured_image_url || null,
          article_payload: article,
          deleted_at: new Date().toISOString(),
        });
      } catch (e) {}

      invalidateWarmCache();
      await Promise.race([
        purgeCloudflareEdge(article.slug, article.category_slug),
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);

      return res.status(200).json({ success: true });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // -----------------------------------------------------------------
  // READ OPERATIONS: GET
  // -----------------------------------------------------------------
  const url = new URL(req.url || '/', 'https://www.npnewsmetro.com');
  const slug = (req.query?.slug || url.searchParams.get('slug') || '').trim();
  const category = (req.query?.category || url.searchParams.get('category') || '').trim();
  const author = (req.query?.author || url.searchParams.get('author') || '').trim();
  const view = (req.query?.view || url.searchParams.get('view') || '').trim();
  const search = (req.query?.search || url.searchParams.get('search') || '').trim();
  const versionParam = (req.query?.v || url.searchParams.get('v') || '').trim();
  const timestampParam = (req.query?._t || url.searchParams.get('_t') || '').trim();
  const page = Math.max(1, parseInt(req.query?.page || url.searchParams.get('page') || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt(req.query?.limit || url.searchParams.get('limit') || '20', 10)));
  const offset = (page - 1) * limit;
  const freshVal = String(req.query?.fresh || url.searchParams.get('fresh') || '').toLowerCase();
  const isFreshRequest = freshVal === 'true' || freshVal === '1' || !!timestampParam;
  const bypassCache = isFreshRequest || !!versionParam;

  try {
    // -------------------------------------------------------------
    // 1. SINGLE ARTICLE DETAIL (by slug)
    // -------------------------------------------------------------
    if (slug) {
      const cacheKey = `article:${slug}:${versionParam || 'default'}`;
      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, CACHE_TTL.article);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate, s-maxage=15, stale-while-revalidate=30');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      const { data, error } = await supabase
        .from('articles')
        .select(ARTICLE_DETAIL_FIELDS)
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle();

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      if (!data) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return res.status(404).json({ error: 'Article not found' });
      }

      const responsePayload = { post: data };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      const cacheControl = isFreshRequest
        ? 'no-store, no-cache, must-revalidate'
        : versionParam
          ? 'public, max-age=15, s-maxage=60, stale-while-revalidate=60'
          : 'public, max-age=0, must-revalidate, s-maxage=15, stale-while-revalidate=30';
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('X-Cache', isFreshRequest ? 'BYPASS' : 'MISS');
      return res.status(200).json(responsePayload);
    }

    // -------------------------------------------------------------
    // 2. SEARCH ARTICLES
    // -------------------------------------------------------------
    if (search) {
      const cacheKey = `search:${search}:${limit}`;
      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, CACHE_TTL.search);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate, s-maxage=15, stale-while-revalidate=30');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      const safeQ = search.replace(/[%_,().\\]/g, '').trim();
      if (!safeQ) {
        return res.status(200).json({ posts: [] });
      }
      const { data, error } = await supabase
        .from('articles')
        .select(CARD_PROJECTION_FIELDS)
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .or(`title.ilike.%${safeQ}%,excerpt.ilike.%${safeQ}%,title_hi.ilike.%${safeQ}%`)
        .order('published_at', { ascending: false, nullsFirst: false })
        .limit(limit);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const responsePayload = { posts: sanitizeCardPosts(data || []) };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', isFreshRequest ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate, s-maxage=15, stale-while-revalidate=30');
      res.setHeader('X-Cache', isFreshRequest ? 'BYPASS' : 'MISS');
      return res.status(200).json(responsePayload);
    }

    // -------------------------------------------------------------
    // 3. AUTHOR FEED (articles by reporter, paginated lightweight cards)
    // -------------------------------------------------------------
    if (author) {
      const cacheKey = `author:${author.toLowerCase()}:${page}:${limit}`;
      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, CACHE_TTL.category);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate, s-maxage=15, stale-while-revalidate=30');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      let query = supabase
        .from('articles')
        .select(CARD_PROJECTION_FIELDS)
        .eq('status', 'published')
        .not('published_at', 'is', null);

      const authorLower = author.toLowerCase().trim();

      let isEditorialDeskQuery = false;

      // Check known author mapping or query terms
      if (
        authorLower === 'editorial' ||
        authorLower === 'author-editorial' ||
        authorLower === 'editorial-desk' ||
        authorLower === 'editorial-board' ||
        authorLower === 'np-news-metro-bureau' ||
        authorLower === 'np-news-desk' ||
        authorLower === 'np-bureau' ||
        authorLower === 'bureau' ||
        authorLower === 'staff-reporter' ||
        authorLower.includes('editorial') ||
        authorLower.includes('bureau') ||
        authorLower.includes('संपादकीय') ||
        authorLower.includes('ब्यूरो')
      ) {
        isEditorialDeskQuery = true;
        query = query.or('author_name.ilike.%Editorial%,author_name.ilike.%Bureau%,author_name.ilike.%Desk%,author_name.ilike.%NP News%,author_name.ilike.%Staff%,author_name.ilike.%संपादकीय%,author_name.ilike.%ब्यूरो%,author_name.ilike.%डेस्क%,author_name.ilike.%रिपोर्टर%');
      } else if (
        authorLower.includes('neeraj') || 
        authorLower.includes('नीरज') || 
        authorLower === 'author-1' || 
        authorLower === 'author-neeraj-pandey' || 
        authorLower === 'neeraj-kumar-pandey' || 
        authorLower === 'neeraj-pandey' || 
        authorLower === '04ad79d9-d871-4099-a633-bcb7a1e35055'
      ) {
        query = query.or('author_name.ilike.%नीरज%,author_name.ilike.%Neeraj%');
      } else if (
        authorLower.includes('deepak') || 
        authorLower.includes('दीपक') || 
        authorLower === 'author-2' || 
        authorLower === 'author-deepak-goswami' || 
        authorLower === 'dr-deepak-goswami'
      ) {
        query = query.or('author_name.ilike.%दीपक गोस्वामी%,author_name.ilike.%Deepak Goswami%,author_name.ilike.%दीपक%');
      } else if (
        authorLower.includes('bholeshwar') || 
        authorLower.includes('भोलेश्वर') || 
        authorLower === 'author-bholeshwar-upmanyu' || 
        authorLower === 'bholeshwar-upmanyu'
      ) {
        query = query.or('author_name.ilike.%भोलेश्वर%,author_name.ilike.%Bholeshwar%');
      } else if (
        authorLower.includes('chetan') || 
        authorLower.includes('चेतन') || 
        authorLower === 'author-chetan-sharma' || 
        authorLower === 'chetan-sharma'
      ) {
        query = query.or('author_name.ilike.%चेतन%,author_name.ilike.%Chetan%');
      } else if (
        authorLower.includes('umang') || 
        authorLower.includes('उमंग') || 
        authorLower === 'author-umang-pandey' || 
        authorLower === 'umang-pandey'
      ) {
        query = query.or('author_name.ilike.%उमंग%,author_name.ilike.%Umang%');
      } else if (
        authorLower.includes('purnima') || 
        authorLower.includes('पूर्णिमा') || 
        authorLower.includes('पुर्णिमा') || 
        authorLower === 'author-purnima-mishra' || 
        authorLower === 'purnima-mishra'
      ) {
        query = query.or('author_name.ilike.%पूर्णिमा%,author_name.ilike.%पुर्णिमा%,author_name.ilike.%Purnima%');
      } else if (
        authorLower.includes('bhawana') || 
        authorLower.includes('भावना') || 
        authorLower === 'author-bhawana-pandey' || 
        authorLower === 'bhawana-pandey'
      ) {
        query = query.or('author_name.ilike.%भावना%,author_name.ilike.%Bhawana%');
      } else if (
        authorLower.includes('laxmi') || 
        authorLower.includes('लक्ष्मी') || 
        authorLower === 'author-laxmi-kant-mishra' || 
        authorLower === 'laxmi-kant-mishra'
      ) {
        query = query.or('author_name.ilike.%लक्ष्मी कांत%,author_name.ilike.%Laxmi%');
      } else if (
        authorLower.includes('tripathi') || 
        authorLower.includes('त्रिपाठी') || 
        authorLower === 'author-cl-tripathi' || 
        authorLower === 'cl-tripathi'
      ) {
        query = query.or('author_name.ilike.%त्रिपाठी%,author_name.ilike.%Tripathi%');
      } else if (
        authorLower.includes('siddharth') || 
        authorLower.includes('सिद्धार्थ') || 
        authorLower === 'author-siddharth-varma' || 
        authorLower === 'siddharth-varma'
      ) {
        query = query.or('author_name.ilike.%सिद्धार्थ%,author_name.ilike.%Siddharth%');
      } else if (isValidUUID(author)) {
        query = query.eq('author_id', author);
      } else {
        const cleanRawAuthor = author.replace(/[%_,().\\]/g, '').trim();
        const cleanAuthor = cleanRawAuthor.replace(/^author-/, '').replace(/-/g, ' ').trim();
        if (cleanAuthor) {
          query = query.or(`author_name.ilike.%${cleanAuthor}%,author_name.ilike.%${cleanRawAuthor}%`);
        }
      }

      const { data, error } = await query
        .order('published_at', { ascending: false, nullsFirst: false })
        .range(offset, offset + limit - 1);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      let finalPosts = data || [];
      if (isEditorialDeskQuery && finalPosts.length === 0) {
        const { data: fallbackLatest } = await supabase
          .from('articles')
          .select(CARD_PROJECTION_FIELDS)
          .eq('status', 'published')
          .not('published_at', 'is', null)
          .order('published_at', { ascending: false, nullsFirst: false })
          .range(offset, offset + limit - 1);
        if (fallbackLatest && fallbackLatest.length > 0) {
          finalPosts = fallbackLatest;
        }
      }

      const responsePayload = { posts: sanitizeCardPosts(finalPosts), page, limit };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', isFreshRequest ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate, s-maxage=15, stale-while-revalidate=30');
      res.setHeader('X-Cache', isFreshRequest ? 'BYPASS' : 'MISS');
      return res.status(200).json(responsePayload);
    }

    // -------------------------------------------------------------
    // 3. CATEGORY FEED (paginated lightweight cards)
    // -------------------------------------------------------------
    if (category) {
      const cacheKey = `category:${category}:${page}:${limit}`;
      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, CACHE_TTL.category);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate, s-maxage=10, stale-while-revalidate=20');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      let query = supabase
        .from('articles')
        .select(CARD_PROJECTION_FIELDS)
        .eq('status', 'published')
        .not('published_at', 'is', null);

      const { data: catRow } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', category.toLowerCase())
        .maybeSingle();

      if (catRow?.id) {
        query = query.eq('category_id', catRow.id);
      }

      const { data, error } = await query
        .order('published_at', { ascending: false, nullsFirst: false })
        .range(offset, offset + limit - 1);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const responsePayload = { posts: sanitizeCardPosts(data || []), page, limit };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', isFreshRequest ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate, s-maxage=10, stale-while-revalidate=20');
      res.setHeader('X-Cache', isFreshRequest ? 'BYPASS' : 'MISS');
      return res.status(200).json(responsePayload);
    }

    // -------------------------------------------------------------
    // 4. HOMEPAGE BUNDLE (view === 'homepage' or default)
    // -------------------------------------------------------------
    if (view === 'homepage' || (!slug && !category && !search && view !== 'latest' && view !== 'all' && view !== 'editorial')) {
      const cacheKey = 'view:homepage';
      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, CACHE_TTL.homepage);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate, s-maxage=10, stale-while-revalidate=20');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      // 1. Fetch newest chronological articles FIRST so newly published/updated stories ALWAYS appear at the top
      const { data: generalData, error: generalError } = await supabase
        .from('articles')
        .select(CARD_PROJECTION_FIELDS)
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .order('published_at', { ascending: false, nullsFirst: false })
        .limit(60);

      if (generalError) {
        return res.status(500).json({ error: generalError.message });
      }

      let allHomepagePosts = generalData ? [...generalData] : [];

      // 2. Guarantee dedicated homepage desks (Technology & World News) always have stories
      const techCategoryId = CATEGORY_SLUG_TO_ID.technology;
      const worldCategoryId = CATEGORY_SLUG_TO_ID.world;
      const extraCategoriesToFetch = [];

      const techCount = allHomepagePosts.filter(
        (p) => p.category_id === techCategoryId || p.categories?.slug === 'technology'
      ).length;
      if (techCount < 2 && techCategoryId) {
        extraCategoriesToFetch.push(techCategoryId);
      }

      const worldCount = allHomepagePosts.filter(
        (p) => p.category_id === worldCategoryId || p.categories?.slug === 'world'
      ).length;
      if (worldCount < 2 && worldCategoryId) {
        extraCategoriesToFetch.push(worldCategoryId);
      }

      if (extraCategoriesToFetch.length > 0) {
        const { data: deskData } = await supabase
          .from('articles')
          .select(CARD_PROJECTION_FIELDS)
          .eq('status', 'published')
          .not('published_at', 'is', null)
          .in('category_id', extraCategoriesToFetch)
          .order('published_at', { ascending: false, nullsFirst: false })
          .limit(8);

        if (Array.isArray(deskData) && deskData.length > 0) {
          const existingIds = new Set(allHomepagePosts.map((p) => p.id));
          deskData.forEach((p) => {
            if (!existingIds.has(p.id)) {
              allHomepagePosts.push(p);
              existingIds.add(p.id);
            }
          });
        }
      }

      const responsePayload = { posts: sanitizeCardPosts(allHomepagePosts), timestamp: Date.now() };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', isFreshRequest ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate, s-maxage=10, stale-while-revalidate=20');
      res.setHeader('X-Cache', isFreshRequest ? 'BYPASS' : 'MISS');
      return res.status(200).json(responsePayload);
    }

    // -------------------------------------------------------------
    // 5. LATEST CHRONOLOGICAL STREAM (view === 'latest')
    // -------------------------------------------------------------
    if (view === 'latest') {
      const cacheKey = `view:latest:${page}:${limit}`;
      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, CACHE_TTL.latest);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate, s-maxage=10, stale-while-revalidate=20');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      const { data, error } = await supabase
        .from('articles')
        .select(CARD_PROJECTION_FIELDS)
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .order('published_at', { ascending: false, nullsFirst: false })
        .range(offset, offset + limit - 1);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const responsePayload = { posts: sanitizeCardPosts(data || []), page, limit };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', isFreshRequest ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate, s-maxage=10, stale-while-revalidate=20');
      res.setHeader('X-Cache', isFreshRequest ? 'BYPASS' : 'MISS');
      return res.status(200).json(responsePayload);
    }

    // -------------------------------------------------------------
    // 6. EDITORIAL / ALL ARTICLES (view === 'all' or view === 'editorial')
    // -------------------------------------------------------------
    if (view === 'all' || view === 'editorial') {
      const parsedLimit = req.query?.limit ? parseInt(String(req.query.limit), 10) : null;
      const cacheKey = `view:all:${parsedLimit || 'unlimited'}`;

      if (!bypassCache) {
        const cached = getFromWarmCache(cacheKey, 15 * 1000);
        if (cached) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'private, no-cache');
          res.setHeader('X-Cache', 'WARM-HIT');
          return res.status(200).json(cached);
        }
      }

      let q = supabase
        .from('articles')
        .select(`${CARD_PROJECTION_FIELDS}, status, created_at`)
        .order('updated_at', { ascending: false });

      // Variable limit: apply only if explicitly provided and > 0, otherwise fetch whole list
      if (parsedLimit && parsedLimit > 0) {
        q = q.limit(parsedLimit);
      }

      const { data, error } = await q;

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const responsePayload = { posts: sanitizeCardPosts(data || []), count: data?.length || 0 };
      setInWarmCache(cacheKey, responsePayload);

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'private, no-cache');
      res.setHeader('X-Cache', 'MISS');
      return res.status(200).json(responsePayload);
    }

  } catch (err) {
    console.error('Unhandled error in /api/articles:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
