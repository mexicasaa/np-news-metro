import { supabase } from '../lib/supabase';
import { WpPost, GutenbergBlock, EditorialCategorySlug } from '../types/wordpress';
import { EditorialStatus } from '../types/admin';
import { ensureAuthenticatedSession } from './authService';
import { slugifyText } from '../utils/slugify';
import { getAuthorAvatarUrl, DEFAULT_AUTHOR_AVATAR } from '../utils/imageFallback';
import { isPostPublished, removeStoredDraft, getStoredPosts, saveLiveArticlesCache, savePublishedPost } from '../utils/newsStorage';

// Category mapping helper
const CATEGORY_SLUG_TO_ID: Record<string, string> = {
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

const CATEGORY_ID_TO_SLUG: Record<string, EditorialCategorySlug> = {
  '11111111-1111-1111-1111-111111110001': 'india',
  '11111111-1111-1111-1111-111111110002': 'politics',
  '11111111-1111-1111-1111-111111110003': 'business',
  '11111111-1111-1111-1111-111111110004': 'technology',
  '11111111-1111-1111-1111-111111110005': 'world',
  '11111111-1111-1111-1111-111111110006': 'sports',
  '11111111-1111-1111-1111-111111110007': 'entertainment',
  '11111111-1111-1111-1111-111111110008': 'lifestyle',
  '11111111-1111-1111-1111-111111110009': 'opinion',
  '11111111-1111-1111-1111-111111110010': 'crime',
  '11111111-1111-1111-1111-111111110011': 'social',
  '11111111-1111-1111-1111-111111110012': 'astrology',
  '11111111-1111-1111-1111-111111110013': 'religion',
};

const isValidUUID = (str?: string): boolean => {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
};

const getAuthHeaders = async (includeJsonContentType = true): Promise<Record<string, string>> => {
  const headers: Record<string, string> = includeJsonContentType
    ? { 'Content-Type': 'application/json' }
    : {};
  try {
    let { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      // Silently attempt refresh without requiring signout
      const { data: refreshData } = await supabase.auth.refreshSession();
      session = refreshData?.session || null;
    }
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
  } catch {
    // Fall through cleanly; server endpoint will use resilient fallback
  }
  return headers;
};

export const mapDbToWpPost = (row: any, joinedTags?: string[]): WpPost => {
  const categorySlug = row.categories?.slug || CATEGORY_ID_TO_SLUG[row.category_id] || (row.category_id as string) || 'india';
  
  const tagList = joinedTags && joinedTags.length > 0 
    ? joinedTags 
    : (Array.isArray(row.article_tags) 
        ? row.article_tags.map((at: any) => at.tags?.name || at.tag_id).filter(Boolean)
        : (Array.isArray(row.tags) ? row.tags : ['National', 'Policy']));

  let parsedBlocks: GutenbergBlock[] = [];
  let rawBlocks = row.blocks;
  if (typeof rawBlocks === 'string') {
    try { rawBlocks = JSON.parse(rawBlocks); } catch (e) {}
  }

  if (Array.isArray(rawBlocks) && rawBlocks.length > 0) {
    parsedBlocks = rawBlocks;
  } else if (typeof row.content === 'string' && row.content.trim()) {
    const paragraphs = row.content.split(/\n\s*\n/).map((p: string) => p.trim()).filter(Boolean);
    if (paragraphs.length > 0) {
      parsedBlocks = paragraphs.map((p: string, idx: number) => ({
        id: `b-content-${idx}`,
        type: 'paragraph' as const,
        content: p,
      }));
    } else {
      parsedBlocks = [
        {
          id: 'b-content-1',
          type: 'paragraph' as const,
          content: row.content,
        },
      ];
    }
  } else {
    parsedBlocks = [
      {
        id: 'b-default-1',
        type: 'paragraph' as const,
        content: row.excerpt || 'News dispatch from editorial desk.',
      },
    ];
  }

  const readTimeStr = row.reading_time_minutes 
    ? `${row.reading_time_minutes} min read` 
    : '3 min read';

  // Construct author object with reporter name and organizational position
  const authorName = row.custom_author?.name || row.author_name || (row.profiles?.full_name) || 'NP News Metro Bureau';
  const authorRole = row.custom_author?.role || row.author_role || (row.profiles?.position || row.profiles?.designation || row.profiles?.role) || 'Staff Reporter';
  const authorAvatar = getAuthorAvatarUrl(row.custom_author?.avatar || row.author_avatar || row.profiles?.avatar_url);
  const authorBio = row.custom_author?.bio || row.author_bio || row.profiles?.bio || undefined;

  const authorObj = {
    name: authorName,
    role: authorRole,
    avatar: authorAvatar,
    bio: authorBio,
    isGuest: row.custom_author?.isGuest || false,
  };

  return {
    id: row.id,
    title: row.title,
    titleHi: row.title_hi || undefined,
    slug: row.slug,
    dek: row.excerpt || '',
    dekHi: row.dek_hi || undefined,
    category: categorySlug as EditorialCategorySlug,
    categoryHi: undefined,
    desk: row.desk || undefined,
    subcategory: row.subcategory || undefined,
    location: row.location || 'New Delhi',
    tags: tagList,
    authorId: row.author_id || '04ad79d9-d871-4099-a633-bcb7a1e35055',
    customAuthor: authorObj,
    publishedAt: row.published_at || row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined,
    readTime: readTimeStr,
    featuredImage: row.featured_image_url || '',
    imageCaption: row.featured_image_caption || '',
    imageCaptionHi: undefined,
    imageCredit: row.image_credit || 'NP News Metro Photo Desk',
    imageAlt: row.featured_image_alt || row.title,
    isBreaking: !!row.is_breaking_news,
    isLead: !!row.is_lead,
    isFeatured: !!row.is_featured,
    isOpinion: !!row.is_opinion,
    isSponsored: !!row.is_sponsored,
    sponsorName: row.sponsor_name || undefined,
    keyTakeaways: Array.isArray(row.key_takeaways) ? row.key_takeaways : undefined,
    blocks: parsedBlocks,
    content: typeof row.content === 'string' ? row.content : undefined,
    viewsCount: Number(row.view_count) || 140,
    sharesCount: 14,
    commentCount: 0,
    seoTitle: row.seo_title || undefined,
    seoDescription: row.meta_description || undefined,
    editorialStatus: (row.status || 'published') as EditorialStatus,
    status: row.status || 'published',
  };
};

export const generateUniqueSlug = async (
  titleOrSlug: string,
  currentArticleId?: string
): Promise<string> => {
  const baseSlug = slugifyText(titleOrSlug, 65);

  try {
    let candidate = baseSlug;
    let counter = 1;
    let isUnique = false;

    while (!isUnique && counter <= 50) {
      let query = supabase
        .from('articles')
        .select('id')
        .eq('slug', candidate);

      if (currentArticleId && isValidUUID(currentArticleId)) {
        query = query.neq('id', currentArticleId);
      }

      const { data, error } = await query;

      if (error || !data || data.length === 0) {
        isUnique = true;
        return candidate;
      }

      counter++;
      candidate = `${baseSlug}-${counter}`;
    }

    return `${baseSlug}-${Date.now().toString(36)}`;
  } catch (err) {
    return `${baseSlug}-${Date.now().toString(36)}`;
  }
};

export const CARD_PROJECTION_SELECT = `
  id, slug, title, title_hi, excerpt, dek_hi, category_id,
  categories (id, name, slug),
  author_id, author_name, author_role, author_avatar,
  published_at, updated_at, status,
  is_breaking_news, is_lead, is_featured, is_opinion, is_sponsored,
  reading_time_minutes, view_count,
  featured_image_url, featured_image_alt, featured_image_caption
`;

export const ARTICLE_DETAIL_SELECT = `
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

export const EDITORIAL_LIST_SELECT = `
  id, slug, title, title_hi, excerpt, category_id,
  categories (id, name, slug),
  author_id, author_name, author_role, author_avatar,
  published_at, updated_at, status, created_at,
  is_breaking_news, is_lead, is_featured,
  reading_time_minutes, view_count,
  featured_image_url, featured_image_alt, custom_author
`;

export const EDITORIAL_SELECT = EDITORIAL_LIST_SELECT;

// Client-side in-memory cache to strictly protect Supabase DB and Egress limits
let cachedHomepageArticles: { data: WpPost[]; timestamp: number } | null = null;
const cachedCategoryArticles = new Map<string, { data: WpPost[]; timestamp: number }>();
const cachedLatestArticles = new Map<string, { data: WpPost[]; timestamp: number }>();
const cachedAuthorArticles = new Map<string, { data: WpPost[]; timestamp: number }>();
const cachedArticleBySlug = new Map<string, { data: WpPost; timestamp: number }>();

const CLIENT_ARTICLE_TTL = 30 * 1000; // 30 seconds
const CLIENT_SLUG_TTL = 30 * 1000;    // 30 seconds
const PUBLISH_TS_KEY = 'np_news_last_publish_ts';

export const markContentUpdated = () => {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PUBLISH_TS_KEY, String(Date.now()));
    }
  } catch {}
};

export const getLastPublishTimestamp = (): number => {
  try {
    if (typeof window !== 'undefined') {
      const val = Number(localStorage.getItem(PUBLISH_TS_KEY) || '0');
      return isNaN(val) ? 0 : val;
    }
  } catch {}
  return 0;
};

export const hasRecentPublishUpdate = (windowMs: number = 60 * 1000): boolean => {
  const ts = getLastPublishTimestamp();
  return ts > 0 && Date.now() - ts < windowMs;
};

export const invalidateArticleClientCache = () => {
  cachedHomepageArticles = null;
  cachedCategoryArticles.clear();
  cachedLatestArticles.clear();
  cachedAuthorArticles.clear();
  cachedArticleBySlug.clear();
};

export const getPublishedArticles = async (forceRefresh: boolean = false): Promise<WpPost[]> => {
  const shouldForce = forceRefresh || hasRecentPublishUpdate();
  if (!shouldForce && cachedHomepageArticles && Date.now() - cachedHomepageArticles.timestamp < CLIENT_ARTICLE_TTL) {
    return cachedHomepageArticles.data;
  }

  // 1. Fetch from Edge-cached public API (Zero direct DB connection from browser)
  try {
    if (typeof window !== 'undefined') {
      const url = shouldForce ? `/api/articles?view=homepage&fresh=true&_t=${Date.now()}` : '/api/articles?view=homepage';
      const res = await fetch(url, {
        cache: shouldForce ? 'no-store' : 'default',
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (json?.posts && Array.isArray(json.posts) && json.posts.length > 0) {
          const livePosts = json.posts.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
          if (livePosts.length > 0) {
            cachedHomepageArticles = { data: livePosts, timestamp: Date.now() };
            saveLiveArticlesCache(livePosts);
            return livePosts;
          }
        }
      }
    }
  } catch (apiErr) {
    console.warn('Edge API fetch note:', apiErr);
  }

  // 2. Fetch directly from Supabase database
  try {
    const { data: dbData } = await supabase
      .from('articles')
      .select(EDITORIAL_LIST_SELECT)
      .eq('status', 'published')
      .not('published_at', 'is', null)
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(60);

    if (dbData && dbData.length > 0) {
      const livePosts = dbData.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
      if (livePosts.length > 0) {
        cachedHomepageArticles = { data: livePosts, timestamp: Date.now() };
        saveLiveArticlesCache(livePosts);
        return livePosts;
      }
    }
  } catch (dbErr) {
    console.warn('Direct Supabase articles query note:', dbErr);
  }

  // 3. Fallback to stored live cache only if API and Supabase are both offline
  const stored = getStoredPosts();
  if (stored && stored.length > 0) {
    return stored;
  }

  return [];
};

export const getCategoryArticles = async (
  categorySlug: string,
  page: number = 1,
  limit: number = 20,
  forceRefresh: boolean = false
): Promise<WpPost[]> => {
  const shouldForce = forceRefresh || hasRecentPublishUpdate();
  const cacheKey = `${categorySlug.toLowerCase()}:${page}:${limit}`;
  const cached = cachedCategoryArticles.get(cacheKey);
  if (!shouldForce && cached && Date.now() - cached.timestamp < CLIENT_ARTICLE_TTL) {
    return cached.data;
  }

  // Fetch from Edge-cached public API (Zero direct DB connection from browser)
  try {
    if (typeof window !== 'undefined') {
      const url = `/api/articles?category=${encodeURIComponent(categorySlug)}&page=${page}&limit=${limit}${shouldForce ? `&fresh=true&_t=${Date.now()}` : ''}`;
      const res = await fetch(url, { cache: shouldForce ? 'no-store' : 'default' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (json?.posts && Array.isArray(json.posts)) {
          const mapped = json.posts.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
          cachedCategoryArticles.set(cacheKey, { data: mapped, timestamp: Date.now() });
          return mapped;
        }
      }
    }
  } catch (apiErr) {}

  // Direct Supabase fallback if edge API was temporarily warming or unavailable
  try {
    let query = supabase
      .from('articles')
      .select(EDITORIAL_LIST_SELECT)
      .eq('status', 'published')
      .not('published_at', 'is', null);

    const { data: catRow } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', categorySlug.toLowerCase())
      .maybeSingle();

    if (catRow?.id) {
      query = query.eq('category_id', catRow.id);
    }

    const { data: catData } = await query
      .order('published_at', { ascending: false, nullsFirst: false })
      .range((page - 1) * limit, page * limit - 1);

    if (catData && catData.length > 0) {
      const mapped = catData.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
      cachedCategoryArticles.set(cacheKey, { data: mapped, timestamp: Date.now() });
      return mapped;
    }
  } catch {}

  return cachedCategoryArticles.get(cacheKey)?.data || [];
};

export const getLatestArticles = async (
  page: number = 1,
  limit: number = 20,
  forceRefresh: boolean = false
): Promise<WpPost[]> => {
  const shouldForce = forceRefresh || hasRecentPublishUpdate();
  const cacheKey = `${page}:${limit}`;
  const cached = cachedLatestArticles.get(cacheKey);
  if (!shouldForce && cached && Date.now() - cached.timestamp < CLIENT_ARTICLE_TTL) {
    return cached.data;
  }

  // Fetch from Edge-cached public API (Zero direct DB connection from browser)
  try {
    if (typeof window !== 'undefined') {
      const url = `/api/articles?view=latest&page=${page}&limit=${limit}${shouldForce ? `&fresh=true&_t=${Date.now()}` : ''}`;
      const res = await fetch(url, { cache: shouldForce ? 'no-store' : 'default' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (json?.posts && Array.isArray(json.posts)) {
          const mapped = json.posts.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
          cachedLatestArticles.set(cacheKey, { data: mapped, timestamp: Date.now() });
          return mapped;
        }
      }
    }
  } catch (apiErr) {}

  // Direct Supabase fallback if edge API was temporarily warming or unavailable
  try {
    const { data: latestData } = await supabase
      .from('articles')
      .select(EDITORIAL_LIST_SELECT)
      .eq('status', 'published')
      .not('published_at', 'is', null)
      .order('published_at', { ascending: false, nullsFirst: false })
      .range((page - 1) * limit, page * limit - 1);

    if (latestData && latestData.length > 0) {
      const mapped = latestData.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
      cachedLatestArticles.set(cacheKey, { data: mapped, timestamp: Date.now() });
      return mapped;
    }
  } catch {}

  return cachedLatestArticles.get(cacheKey)?.data || [];
};

export const getAuthorArticles = async (
  authorNameOrId: string,
  page: number = 1,
  limit: number = 30
): Promise<WpPost[]> => {
  if (!authorNameOrId || !authorNameOrId.trim()) return [];

  const cleanAuthor = authorNameOrId.trim().toLowerCase();
  const cacheKey = `${cleanAuthor}:${page}:${limit}`;
  const cached = cachedAuthorArticles.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CLIENT_ARTICLE_TTL) {
    return cached.data;
  }

  // Fetch from Edge-cached public API (Zero direct DB connection from browser)
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch(`/api/articles?author=${encodeURIComponent(authorNameOrId.trim())}&page=${page}&limit=${limit}`);
      if (res.ok) {
        const json = await res.json();
        if (json?.posts && Array.isArray(json.posts)) {
          const mapped = json.posts.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
          cachedAuthorArticles.set(cacheKey, { data: mapped, timestamp: Date.now() });
          return mapped;
        }
      }
    }
  } catch (apiErr) {}

  return cachedAuthorArticles.get(cacheKey)?.data || [];
};

export const searchArticles = async (
  queryText: string,
  limit: number = 20
): Promise<WpPost[]> => {
  if (!queryText.trim()) return [];

  // 1. Fetch from Edge-cached public API (Zero direct DB connection from browser)
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch(`/api/articles?search=${encodeURIComponent(queryText)}&limit=${limit}`);
      if (res.ok) {
        const json = await res.json();
        if (json?.posts && Array.isArray(json.posts)) {
          return json.posts.map((row: any) => mapDbToWpPost(row)).filter(isPostPublished);
        }
      }
    }
  } catch (apiErr) {}

  // 2. Offline / local fallback using cached stored articles (Zero direct DB connection)
  const stored = getStoredPosts();
  if (stored && stored.length > 0) {
    const q = queryText.toLowerCase().trim();
    return stored.filter(p => 
      p.title.toLowerCase().includes(q) ||
      (p.dek && p.dek.toLowerCase().includes(q)) ||
      (p.titleHi && p.titleHi.toLowerCase().includes(q))
    ).slice(0, limit);
  }

  return [];
};

export const getArticleBySlug = async (
  slug: string, 
  allowDraft: boolean = false,
  forceFresh: boolean = false,
  versionHint?: string
): Promise<WpPost | null> => {
  // Check if browser URL has cache-busting version parameter
  let urlVersion = versionHint || '';
  if (typeof window !== 'undefined') {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('v')) urlVersion = sp.get('v') || urlVersion;
      if (sp.get('fresh') === 'true') forceFresh = true;
    } catch (e) {}
  }

  const shouldForceFresh = forceFresh || hasRecentPublishUpdate();

  // Check client cache if not in draft mode and not forced fresh
  if (!allowDraft && !shouldForceFresh) {
    const cached = cachedArticleBySlug.get(slug);
    if (
      cached &&
      Date.now() - cached.timestamp < CLIENT_SLUG_TTL &&
      (!urlVersion || cached.data.updatedAt === urlVersion)
    ) {
      return cached.data;
    }
  }

  // 1. For public visitors (not in draft preview), fetch via Edge-cached API (or bypass cache when fresh)
  if (!allowDraft) {
    try {
      if (typeof window !== 'undefined') {
        const queryParams = new URLSearchParams();
        queryParams.set('slug', slug);
        if (urlVersion) queryParams.set('v', urlVersion);
        if (shouldForceFresh) {
          queryParams.set('fresh', 'true');
          queryParams.set('_t', String(Date.now()));
        }

        const res = await fetch(`/api/articles?${queryParams.toString()}`, {
          cache: shouldForceFresh ? 'no-store' : 'default',
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const json = await res.json();
          if (json?.post) {
            const mapped = mapDbToWpPost(json.post);
            if (isPostPublished(mapped)) {
              cachedArticleBySlug.set(slug, { data: mapped, timestamp: Date.now() });
              savePublishedPost(mapped);
              return mapped;
            }
          }
        }
      }
    } catch (apiErr) {}

    // 2. Direct Supabase query if edge API was unavailable or when forced fresh
    try {
      let query = supabase
        .from('articles')
        .select(ARTICLE_DETAIL_SELECT);

      if (isValidUUID(slug)) {
        query = query.or(`id.eq.${slug},slug.eq.${slug}`);
      } else {
        query = query.eq('slug', slug);
      }
      query = query.eq('status', 'published');

      const { data, error } = await query.maybeSingle();

      if (!error && data) {
        const mapped = mapDbToWpPost(data);
        if (isPostPublished(mapped)) {
          cachedArticleBySlug.set(slug, { data: mapped, timestamp: Date.now() });
          savePublishedPost(mapped);
          return mapped;
        }
      }
    } catch (dbErr) {}

    // 3. Fallback to client stored posts only if offline or Supabase was unreachable
    const stored = getStoredPosts();
    const foundInStored = stored.find(p => p.slug === slug || p.id === slug);
    if (foundInStored) {
      const hasFullContent = (Array.isArray(foundInStored.blocks) && foundInStored.blocks.length > 0 && foundInStored.blocks[0].id !== 'b-default-1') ||
        (typeof foundInStored.content === 'string' && foundInStored.content.trim().length > 0);
      if (hasFullContent) {
        return foundInStored;
      }
    }

    return foundInStored || null;
  }

  // 2. Draft preview / Admin editing for authenticated editors ONLY
  try {
    let query = supabase
      .from('articles')
      .select(ARTICLE_DETAIL_SELECT);

    if (isValidUUID(slug)) {
      query = query.or(`id.eq.${slug},slug.eq.${slug}`);
    } else {
      query = query.eq('slug', slug);
    }

    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      return mapDbToWpPost(data);
    }
  } catch (err) {}

  // Fallback to API for published articles if direct query had network issues
  try {
    if (typeof window !== 'undefined' && !isValidUUID(slug)) {
      const res = await fetch(`/api/articles?slug=${encodeURIComponent(slug)}&fresh=true&_t=${Date.now()}`, { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (json?.post) return mapDbToWpPost(json.post);
      }
    }
  } catch {}

  return null;
};

export const getEditorialArticles = async (
  statusFilter?: string,
  limit?: number
): Promise<(WpPost & { editorialStatus: EditorialStatus; rawId: string })[]> => {
  try {
    let query = (supabase.from('articles') as any)
      .select(EDITORIAL_SELECT)
      .order('updated_at', { ascending: false });

    // Dynamic variable limit: if passed, apply limit; if omitted, load the whole list
    if (typeof limit === 'number' && limit > 0) {
      query = query.limit(limit);
    }

    if (statusFilter && statusFilter !== 'all') {
      if (statusFilter === 'breaking') {
        query = query.or('is_breaking_news.eq.true,is_lead.eq.true');
      } else {
        query = query.eq('status', statusFilter);
      }
    }

    const { data, error } = await query;

    if (error || !data || data.length === 0) {
      // Resilient fallback: fetch via serverless API if direct browser Supabase query encounters errors
      try {
        if (typeof window !== 'undefined') {
          const limitQuery = typeof limit === 'number' && limit > 0 ? `&limit=${limit}` : '';
          const res = await fetch(`/api/articles?view=all${limitQuery}`);
          if (res.ok) {
            const json = await res.json();
            if (json?.posts && Array.isArray(json.posts) && json.posts.length > 0) {
              return json.posts.map((row: any) => {
                const isPub = (row.status || '').toLowerCase() === 'published';
                const statusVal = isPub ? 'published' : (row.status || 'draft');
                return {
                  ...mapDbToWpPost(row),
                  rawId: row.id,
                  editorialStatus: statusVal as EditorialStatus,
                  status: statusVal,
                };
              });
            }
          }
        }
      } catch (fallbackErr) {}

      return [];
    }

    const liveEditorial = (data as any[]).map((row: any) => {
      const isPub = (row.status || '').toLowerCase() === 'published';
      const statusVal = isPub ? 'published' : (row.status || 'draft');
      return {
        ...mapDbToWpPost(row),
        rawId: row.id,
        editorialStatus: statusVal as EditorialStatus,
        status: statusVal,
      };
    });

    return liveEditorial;
  } catch (err) {
    console.error('Error fetching editorial articles:', err);
    return [];
  }
};

export const saveArticle = async (
  postData: Partial<WpPost> & { isEdit?: boolean; isAutoSave?: boolean },
  targetStatus: EditorialStatus = 'draft'
): Promise<{ post?: WpPost; error?: string; requiresAuth?: boolean }> => {
  const blocksContentFallback = postData.blocks && postData.blocks.length > 0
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

  // 1. Serverless Edge API first (Zero direct DB connection from browser, automatic warm cache & Cloudflare purge)
  try {
    if (typeof window !== 'undefined') {
      const headers = await getAuthHeaders(true);
      const apiRes = await fetch('/api/articles', {
        method: 'POST',
        headers,
        body: JSON.stringify({ postData: { ...postData, content: contentText }, targetStatus }),
      });
      const contentType = apiRes.headers.get('content-type') || '';
      if (apiRes.ok && contentType.includes('application/json')) {
        const json = await apiRes.json();
        if (json?.post) {
          const mapped = mapDbToWpPost(json.post, postData.tags);
          const finalPost: WpPost = {
            ...mapped,
            desk: postData.desk || mapped.desk,
            subcategory: postData.subcategory || mapped.subcategory,
            sourceAgency: postData.sourceAgency || mapped.sourceAgency,
            blocks: postData.blocks && postData.blocks.length > 0 ? postData.blocks : mapped.blocks,
            content: contentText || mapped.content,
            editorialStatus: (json.post.status || targetStatus) as EditorialStatus,
            status: json.post.status || targetStatus,
          };

          invalidateArticleClientCache();
          markContentUpdated();

          if (targetStatus === 'published') {
            try {
              savePublishedPost(finalPost);
              removeStoredDraft(finalPost.id, finalPost.title);
              if (finalPost.slug) removeStoredDraft(finalPost.slug, finalPost.title);
            } catch {}
          }

          try {
            if (typeof BroadcastChannel !== 'undefined') {
              const channel = new BroadcastChannel('np_news_feed_channel');
              if (targetStatus === 'published') {
                channel.postMessage({ type: 'NEWS_PUBLISHED', articleId: finalPost.id, slug: finalPost.slug });
              } else {
                channel.postMessage({ type: 'ARTICLE_DRAFT_SAVED', articleId: finalPost.id });
              }
              channel.close();
            }

            if (finalPost.slug) {
              const catSlug = finalPost.category || 'india';
              fetch('/api/revalidate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ slug: finalPost.slug, category: catSlug, action: targetStatus }),
              }).catch(() => {});
            }

            if (targetStatus === 'published' && finalPost.slug) {
              const catSlug = finalPost.category || 'india';
              const articleUrl = `https://www.npnewsmetro.com/${catSlug}/${finalPost.slug}`;
              fetch('/api/indexnow', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls: [articleUrl, 'https://www.npnewsmetro.com/'] }),
              }).catch(() => {});
            }
          } catch (e) {}

          return { post: finalPost };
        }
      } else if (apiRes.status === 401 && contentType.includes('application/json')) {
        const errJson = await apiRes.json().catch(() => ({}));
        if (errJson?.requiresAuth) {
          return {
            error: errJson.error || 'Session expired. Please sign in again.',
            requiresAuth: true,
          };
        }
      }
    }
  } catch (apiErr) {
    console.warn('API saveArticle notice, proceeding to client fallback:', apiErr);
  }

  // 2. Direct Supabase fallback
  try {
    const title = postData.title?.trim() || 'Untitled News Story';
    const categoryId = CATEGORY_SLUG_TO_ID[postData.category || 'india'] || '11111111-1111-1111-1111-111111110001';
    
    // Ensure active authenticated session before Supabase write
    const activeUserId = (await ensureAuthenticatedSession()) || '04ad79d9-d871-4099-a633-bcb7a1e35055';

    // Determine author information (writer name and position in organization)
    const authorName = postData.customAuthor?.name || 'Umang Sharma';
    const authorRole = postData.customAuthor?.role || 'Editor-in-Chief';
    const authorAvatar = getAuthorAvatarUrl(postData.customAuthor?.avatar);
    const authorBio = postData.customAuthor?.bio || null;

    const customAuthorPayload = {
      name: authorName,
      role: authorRole,
      avatar: authorAvatar,
      bio: authorBio,
      isGuest: postData.customAuthor?.isGuest || false,
    };

    const readTimeMinutes = postData.readTime 
      ? parseInt(postData.readTime.replace(/[^\d]/g, ''), 10) || 3 
      : 3;

    // Check if an existing article exists for update (by UUID, slug, ID, or draft title)
    const isEdit = Boolean(postData.isEdit);
    let existingId: string | null = null;
    if (postData.id && isValidUUID(postData.id)) {
      existingId = postData.id;
    } else {
      try {
        if (postData.slug && postData.slug !== 'auto-draft') {
          let slugQ = supabase
            .from('articles')
            .select('id')
            .eq('slug', postData.slug.trim());
          if (!isEdit) {
            slugQ = slugQ.eq('status', 'draft');
          }
          const { data: slugMatches } = await slugQ.limit(1);
          if (slugMatches && slugMatches.length > 0) {
            existingId = slugMatches[0].id;
          }
        }
        if (!existingId && postData.id && isValidUUID(postData.id)) {
          existingId = postData.id;
        }
        if (!existingId && targetStatus === 'published' && title) {
          const { data: titleMatches } = await supabase
            .from('articles')
            .select('id')
            .eq('title', title)
            .eq('status', 'draft')
            .order('created_at', { ascending: false })
            .limit(1);
          if (titleMatches && titleMatches.length > 0) {
            existingId = titleMatches[0].id;
          }
        }
      } catch (e) {}
    }

    // Always generate a unique slug to guarantee no duplicates or collisions
    const rawSlugCandidate = postData.slug && postData.slug !== 'auto-draft' && postData.slug.trim().length > 1
      ? postData.slug.trim()
      : title;

    const slug = await generateUniqueSlug(rawSlugCandidate, existingId || undefined);

    const dbPayload: any = {
      title,
      title_hi: postData.titleHi || title,
      slug,
      excerpt: postData.dek || null,
      dek_hi: postData.dekHi !== undefined ? postData.dekHi : null,
      content: contentText,
      category_id: categoryId,
      status: targetStatus,
      featured_image_url: postData.featuredImage || null,
      featured_image_alt: postData.imageAlt || title,
      featured_image_caption: postData.imageCaption || null,
      image_credit: postData.imageCredit || 'NP News Metro Photo Desk',
      is_breaking_news: !!postData.isBreaking,
      is_lead: postData.isLead !== undefined ? !!postData.isLead : true,
      is_featured: postData.isFeatured !== undefined ? !!postData.isFeatured : true,
      is_opinion: !!postData.isOpinion,
      is_sponsored: !!postData.isSponsored,
      sponsor_name: postData.sponsorName || null,
      location: postData.location || 'New Delhi',
      author_id: activeUserId,
      author_name: authorName,
      author_role: authorRole,
      author_avatar: authorAvatar,
      author_bio: authorBio,
      custom_author: customAuthorPayload,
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

    let resultArticle: any = null;

    // Full confirmation select to guarantee complete updated payload
    const SAVE_CONFIRMATION_SELECT = `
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

    if (existingId) {
      const { data, error } = await supabase
        .from('articles')
        .update(dbPayload)
        .eq('id', existingId)
        .select(SAVE_CONFIRMATION_SELECT)
        .single();

      if (error) {
        const isAuthErr = error.code === '42501' || /row-level security|JWT|unauthorized|permission/i.test(error.message || '');
        return { error: `Database update error: ${error.message}`, requiresAuth: isAuthErr };
      }
      if (!data) {
        return { error: 'Database update failed: No article row returned from Supabase.' };
      }
      resultArticle = data;
    } else {
      const { data, error } = await supabase
        .from('articles')
        .insert(dbPayload)
        .select(SAVE_CONFIRMATION_SELECT)
        .single();

      if (error) {
        const isAuthErr = error.code === '42501' || /row-level security|JWT|unauthorized|permission/i.test(error.message || '');
        return { error: `Database insert error: ${error.message}`, requiresAuth: isAuthErr };
      }
      if (!data) {
        return { error: 'Database insert failed: No article row created in Supabase.' };
      }
      resultArticle = data;
    }

    // Record revision in history ONLY on explicit publish or manual save, never on silent auto-saves
    const shouldRecordRevision = !postData.isAutoSave && (targetStatus === 'published' || !postData.isEdit);
    if (resultArticle?.id && shouldRecordRevision) {
      try {
        await supabase.from('article_revisions').insert({
          article_id: resultArticle.id,
          title: resultArticle.title || title,
          excerpt: resultArticle.excerpt || postData.dek,
          content: contentText,
          status: targetStatus,
        });
      } catch (revErr) {}
    }

    // When published, purge any lingering draft records with the same title or ID from Supabase and local drafts cache
    if (targetStatus === 'published' && resultArticle?.id) {
      try {
        await supabase
          .from('articles')
          .delete()
          .eq('status', 'draft')
          .eq('title', title)
          .neq('id', resultArticle.id);
      } catch (cleanErr) {}

      try {
        removeStoredDraft(resultArticle.id, title);
        if (resultArticle.slug) removeStoredDraft(resultArticle.slug, title);
      } catch (e) {}
    }

    invalidateArticleClientCache();
    markContentUpdated();

    // Broadcast across tabs/windows for instant sync
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('np_news_feed_channel');
        if (targetStatus === 'published') {
          channel.postMessage({ type: 'NEWS_PUBLISHED', articleId: resultArticle.id, slug: resultArticle.slug });
        } else {
          channel.postMessage({ type: 'ARTICLE_DRAFT_SAVED', articleId: resultArticle.id });
        }
        channel.close();
      }

      // Trigger edge cache invalidation
      if (resultArticle?.slug) {
        const catSlug = resultArticle.categories?.slug || CATEGORY_ID_TO_SLUG[resultArticle.category_id] || 'india';
        fetch('/api/revalidate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: resultArticle.slug, category: catSlug, action: targetStatus }),
        }).catch(() => {});
      }

      // Automatically ping IndexNow for instant search engine indexing (Bing, Yandex, etc.)
      if (targetStatus === 'published' && resultArticle?.slug) {
        const catSlug = resultArticle.categories?.slug || CATEGORY_ID_TO_SLUG[resultArticle.category_id] || 'india';
        const articleUrl = `https://www.npnewsmetro.com/${catSlug}/${resultArticle.slug}`;
        fetch('/api/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls: [articleUrl, 'https://www.npnewsmetro.com/'] }),
        }).catch(err => console.warn('IndexNow auto-ping failed (non-fatal):', err));
      }
    } catch (e) {}

    const mapped = mapDbToWpPost({
      ...dbPayload,
      ...resultArticle,
    }, postData.tags);
    const finalPost: WpPost = {
      ...mapped,
      desk: postData.desk || mapped.desk,
      subcategory: postData.subcategory || mapped.subcategory,
      sourceAgency: postData.sourceAgency || mapped.sourceAgency,
      blocks: postData.blocks && postData.blocks.length > 0 ? postData.blocks : mapped.blocks,
      content: contentText || mapped.content,
      editorialStatus: (resultArticle.status || targetStatus) as EditorialStatus,
      status: resultArticle.status || targetStatus,
    };
    if (targetStatus === 'published') {
      try {
        savePublishedPost(finalPost);
      } catch (e) {}
    }
    return { post: finalPost };
  } catch (err: any) {
    console.error('Unexpected error in saveArticle:', err);
    return { error: err?.message || 'Failed to save article in database.' };
  }
};

export interface DeletedArticle {
  id: string;
  originalArticleId?: string;
  title: string;
  slug: string;
  categorySlug?: string;
  authorId?: string;
  authorName?: string;
  status?: string;
  featuredImageUrl?: string;
  articlePayload: any;
  deletedAt: string;
  deletedBy?: string;
}

export const deleteArticleWithRecovery = async (
  idOrSlug: string
): Promise<{ success: boolean; recoveredId?: string; error?: string }> => {
  // 1. Try serverless Edge API first (Zero direct DB connection from browser)
  try {
    if (typeof window !== 'undefined') {
      const headers = await getAuthHeaders(false);
      const apiRes = await fetch(`/api/articles?id=${encodeURIComponent(idOrSlug)}`, {
        method: 'DELETE',
        headers,
      });
      if (apiRes.ok) {
        invalidateArticleClientCache();
        return { success: true };
      }
    }
  } catch (apiErr) {}

  try {
    const activeUserId = await ensureAuthenticatedSession();

    // 1. Find existing article first to capture complete snapshot
    let selectQuery = (supabase.from('articles') as any).select('*');
    if (isValidUUID(idOrSlug)) {
      selectQuery = selectQuery.eq('id', idOrSlug);
    } else {
      selectQuery = selectQuery.eq('slug', idOrSlug);
    }

    const { data: existingRows, error: findError } = await selectQuery;
    if (findError) {
      return { success: false, error: 'Failed to find article: ' + findError.message };
    }

    const articleToArchive = existingRows && existingRows[0];
    if (!articleToArchive) {
      return { success: false, error: 'Article not found in database.' };
    }

    // 2. Archive to deleted_articles recovery table
    const archivePayload = {
      original_article_id: articleToArchive.id,
      title: articleToArchive.title,
      slug: articleToArchive.slug,
      category_slug: articleToArchive.category_slug || null,
      author_id: articleToArchive.author_id || null,
      author_name: articleToArchive.author_name || null,
      status: articleToArchive.status || 'published',
      featured_image_url: articleToArchive.featured_image_url || null,
      article_payload: articleToArchive,
      deleted_at: new Date().toISOString(),
      deleted_by: isValidUUID(activeUserId || '') ? activeUserId : null,
    };

    const { data: archiveRes, error: archiveError } = await ((supabase as any)
      .from('deleted_articles') as any)
      .insert(archivePayload)
      .select('id')
      .single();

    if (archiveError) {
      console.warn('Warning: Archive insertion returned error:', archiveError.message);
    }

    // 3. Delete from active articles table
    let deleteQuery = (supabase.from('articles') as any).delete();
    if (isValidUUID(idOrSlug)) {
      deleteQuery = deleteQuery.eq('id', idOrSlug);
    } else {
      deleteQuery = deleteQuery.eq('slug', idOrSlug);
    }

    const { error: deleteError } = await deleteQuery;
    if (deleteError) {
      return { success: false, error: 'Failed to remove article from live table: ' + deleteError.message };
    }

    try {
      if (articleToArchive?.slug) {
        fetch('/api/revalidate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: articleToArchive.slug, category: articleToArchive.category_slug, action: 'delete' }),
        }).catch(() => {});
      }
    } catch (e) {}

    return { 
      success: true, 
      recoveredId: archiveRes?.id || articleToArchive.id 
    };
  } catch (err: any) {
    console.error('Error in deleteArticleWithRecovery:', err);
    return { success: false, error: err?.message || 'Failed to delete article.' };
  }
};

export const getDeletedArticles = async (): Promise<DeletedArticle[]> => {
  try {
    await ensureAuthenticatedSession();
    const { data, error } = await ((supabase as any)
      .from('deleted_articles') as any)
      .select('*')
      .order('deleted_at', { ascending: false })
      .limit(25);

    if (error || !data) {
      console.error('Error fetching deleted articles:', error);
      return [];
    }

    return data.map((row: any) => ({
      id: row.id,
      originalArticleId: row.original_article_id,
      title: row.title,
      slug: row.slug,
      categorySlug: row.category_slug,
      authorId: row.author_id,
      authorName: row.author_name,
      status: row.status,
      featuredImageUrl: row.featured_image_url,
      articlePayload: row.article_payload,
      deletedAt: row.deleted_at,
      deletedBy: row.deleted_by,
    }));
  } catch (err) {
    console.error('Unexpected error in getDeletedArticles:', err);
    return [];
  }
};

export const restoreDeletedArticle = async (
  recoveryId: string
): Promise<{ success: boolean; post?: WpPost; error?: string }> => {
  try {
    await ensureAuthenticatedSession();

    // 1. Fetch from deleted_articles
    const { data: recoveryRow, error: fetchErr } = await ((supabase as any)
      .from('deleted_articles') as any)
      .select('*')
      .eq('id', recoveryId)
      .single();

    if (fetchErr || !recoveryRow) {
      return { success: false, error: 'Deleted article recovery record not found.' };
    }

    const rawPayload = recoveryRow.article_payload;
    const restorePayload = {
      ...rawPayload,
      id: rawPayload.id || recoveryRow.original_article_id || undefined,
      status: rawPayload.status || 'draft',
      updated_at: new Date().toISOString(),
    };

    // 2. Upsert back into articles
    const { data: restoredArticle, error: insertErr } = await (supabase
      .from('articles') as any)
      .upsert(restorePayload)
      .select('*')
      .single();

    if (insertErr || !restoredArticle) {
      return { success: false, error: 'Failed to restore article: ' + (insertErr?.message || 'Database insert error') };
    }

    // 3. Remove from deleted_articles
    await ((supabase as any).from('deleted_articles') as any).delete().eq('id', recoveryId);

    const post = mapDbToWpPost(restoredArticle);
    return { success: true, post };
  } catch (err: any) {
    console.error('Error restoring article:', err);
    return { success: false, error: err?.message || 'Restore failed.' };
  }
};

export const permanentDeleteArticle = async (
  recoveryId: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    await ensureAuthenticatedSession();
    const { error } = await ((supabase as any)
      .from('deleted_articles') as any)
      .delete()
      .eq('id', recoveryId);

    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Permanent deletion failed.' };
  }
};

// Backward compatibility alias
export const deleteArticle = deleteArticleWithRecovery;
