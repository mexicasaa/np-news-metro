// @ts-nocheck
import './_suppressWarnings.js';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://bogjmdyolhazzvicjrjl.supabase.co';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvZ2ptZHlvbGhhenp2aWNqcmpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NDcxNDAsImV4cCI6MjEwNDAyMzE0MH0.taOdcGmN6pQ3sfuIC2UIVkSV-8j0Y_wuXS-7Un4xo_0';

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
});

const contactRateMap = new Map();
const CONTACT_RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const CONTACT_RATE_MAX = 5;

function sanitizePlainText(value, maxLen, allowNewlines = false) {
  if (typeof value !== 'string') return '';
  const withoutDangerous = value
    .replace(/\r\n/g, '\n')
    .replace(allowNewlines ? /[\x00-\x09\x0B\x0C\x0E-\x1F\x7F]/g : /[\x00-\x1F\x7F]/g, ' ')
    .replace(/[<>]/g, '');
  const normalized = allowNewlines
    ? withoutDangerous.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
    : withoutDangerous.replace(/\s+/g, ' ');
  return normalized.trim().slice(0, maxLen + 1);
}

function isValidEmailAddress(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 180 || /[\r\n\s]/.test(trimmed)) return false;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(trimmed);
}

function checkContactRateLimit(clientKey) {
  const now = Date.now();
  if (contactRateMap.size > 500) {
    for (const [k, entry] of contactRateMap.entries()) {
      if (now - entry.windowStart > CONTACT_RATE_WINDOW_MS) {
        contactRateMap.delete(k);
      }
    }
  }
  const current = contactRateMap.get(clientKey);
  if (!current || now - current.windowStart > CONTACT_RATE_WINDOW_MS) {
    contactRateMap.set(clientKey, { count: 1, windowStart: now });
    return true;
  }
  if (current.count >= CONTACT_RATE_MAX) {
    return false;
  }
  current.count += 1;
  return true;
}

const adWarmCache = new Map();
const AD_CACHE_TTL = 15 * 60 * 1000; // 15 minutes

// In-memory warm RAM cache for translation (strictly NON-database)
const translationWarmCache = new Map();
const MAX_TRANSLATION_CACHE = 5000;

function getCacheKey(text, targetLang, sourceLang = 'auto') {
  return `${sourceLang}:${targetLang}:${text.trim()}`;
}

function getFromCache(text, targetLang, sourceLang = 'auto') {
  const key = getCacheKey(text, targetLang, sourceLang);
  return translationWarmCache.get(key) || null;
}

function setToCache(text, targetLang, translated, sourceLang = 'auto') {
  if (!text || !translated) return;
  if (translationWarmCache.size >= MAX_TRANSLATION_CACHE) {
    const oldest = translationWarmCache.keys().next().value;
    translationWarmCache.delete(oldest);
  }
  const key = getCacheKey(text, targetLang, sourceLang);
  translationWarmCache.set(key, translated);
}

// Single text translation via Google Translate client endpoint
async function translateWithGoogle(text, targetLang, sourceLang = 'auto') {
  const clean = text.trim();
  if (!clean) return clean;

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(clean)}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)',
      'Accept': '*/*',
    },
  });

  if (!res.ok) {
    throw new Error(`Google translate returned status ${res.status}`);
  }

  const data = await res.json();
  if (Array.isArray(data) && Array.isArray(data[0])) {
    const translated = data[0].map((item) => (item && item[0]) || '').join('');
    return translated || clean;
  }

  return clean;
}

// Fallback translation via MyMemory API
async function translateWithMyMemory(text, targetLang, sourceLang = 'auto') {
  const clean = text.trim();
  if (!clean) return clean;

  const src = sourceLang === 'auto' ? 'en' : sourceLang;
  const langpair = `${src}|${targetLang}`;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(langpair)}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Accept': 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`MyMemory returned status ${res.status}`);
  }

  const data = await res.json();
  if (data?.responseData?.translatedText) {
    return data.responseData.translatedText;
  }

  return clean;
}

async function translateSingle(text, targetLang, sourceLang = 'auto') {
  const clean = text?.trim();
  if (!clean) return text;

  // Check cache first
  const cached = getFromCache(clean, targetLang, sourceLang);
  if (cached) return cached;

  // 1. Try Google Translate gtx
  try {
    const result = await translateWithGoogle(clean, targetLang, sourceLang);
    if (result && result !== clean) {
      setToCache(clean, targetLang, result, sourceLang);
      return result;
    }
  } catch (err) {}

  // 2. Try MyMemory fallback
  try {
    const result = await translateWithMyMemory(clean, targetLang, sourceLang);
    if (result && result !== clean) {
      setToCache(clean, targetLang, result, sourceLang);
      return result;
    }
  } catch (err) {}

  return text;
}

export default async function handler(req, res) {
  // CORS support
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const method = req.method;

  let body = {};
  if (typeof req.body === 'string') {
    if (req.body.trim()) {
      try {
        body = JSON.parse(req.body);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON request body' });
      }
    }
  } else if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    body = req.body;
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    body = {};
  }

  const action = String(req.query?.action || body?.action || 'likes').trim().toLowerCase();

  // ==========================================
  // 1. LIKES HANDLER
  // ==========================================
  if (action === 'likes') {
    if (method === 'GET') {
      const articleId = (req.query?.articleId || '').trim();
      const userId = (req.query?.userId || '').trim();

      if (!articleId) {
        return res.status(400).json({ error: 'articleId required' });
      }

      try {
        const [countRes, likedRes] = await Promise.all([
          supabase.from('article_likes').select('id', { count: 'exact', head: true }).eq('article_id', articleId),
          userId ? supabase.from('article_likes').select('id').eq('article_id', articleId).eq('user_id', userId).maybeSingle() : Promise.resolve({ data: null }),
        ]);

        if (userId) {
          res.setHeader('Cache-Control', 'private, no-cache');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
        }

        return res.status(200).json({
          hasLiked: !!likedRes?.data,
          likeCount: countRes?.count || 0,
        });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    if (method === 'POST') {
      const articleId = (body.articleId || '').trim();
      const userId = (body.userId || '').trim();

      if (!articleId || !userId) {
        return res.status(400).json({ error: 'articleId and userId required' });
      }

      try {
        const { data: existing } = await supabase
          .from('article_likes')
          .select('id')
          .eq('article_id', articleId)
          .eq('user_id', userId)
          .maybeSingle();

        let hasLiked = false;
        if (existing) {
          await supabase.from('article_likes').delete().eq('id', existing.id);
          hasLiked = false;
        } else {
          await supabase.from('article_likes').insert({ article_id: articleId, user_id: userId });
          hasLiked = true;
        }

        const { count } = await supabase
          .from('article_likes')
          .select('id', { count: 'exact', head: true })
          .eq('article_id', articleId);

        const today = new Date().toISOString().split('T')[0];
        await supabase.rpc('increment_article_metric', {
          p_article_id: articleId,
          p_date: today,
          p_views: 0,
          p_likes: hasLiked ? 1 : 0,
          p_shares: 0,
          p_comments: 0,
        }).catch(() => {});

        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).json({ hasLiked, likeCount: count || 0 });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }
  }

  // ==========================================
  // 2. COMMENTS HANDLER
  // ==========================================
  if (action === 'comments') {
    if (method === 'GET') {
      const articleId = (req.query?.articleId || '').trim();
      if (!articleId) {
        return res.status(400).json({ error: 'articleId required' });
      }

      try {
        const { data, error } = await supabase
          .from('comments')
          .select('id, article_id, author_name, parent_id, body, status, created_at')
          .eq('article_id', articleId)
          .eq('status', 'approved')
          .order('created_at', { ascending: true })
          .limit(100);

        if (error) {
          return res.status(500).json({ error: error.message });
        }

        res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=300');
        return res.status(200).json({ comments: data || [] });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    if (method === 'POST') {
      const { articleId, authorName, authorEmail, body: commentBody, parentId } = body;

      if (!articleId || !authorName?.trim() || !authorEmail?.trim() || !commentBody?.trim()) {
        return res.status(400).json({ error: 'articleId, authorName, authorEmail, and body are required' });
      }

      try {
        const { data, error } = await supabase
          .from('comments')
          .insert({
            article_id: articleId,
            author_name: authorName.trim().slice(0, 100),
            author_email: authorEmail.trim().slice(0, 120),
            body: commentBody.trim().slice(0, 2000),
            parent_id: parentId || null,
            status: 'pending',
          })
          .select()
          .single();

        if (error) {
          return res.status(500).json({ error: error.message });
        }

        res.setHeader('Cache-Control', 'no-store');
        return res.status(201).json({
          comment: data,
          message: 'Your comment has been submitted and is pending moderation by the editorial desk.'
        });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }
  }

  // ==========================================
  // 3. SUBSCRIBE HANDLER
  // ==========================================
  if (action === 'subscribe') {
    if (method === 'POST') {
      const email = (body.email || '').trim().toLowerCase();
      const topics = Array.isArray(body.topics) ? body.topics : ['daily_morning'];

      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Valid email address required' });
      }

      try {
        let subscriberId;
        const { data: existing } = await supabase
          .from('subscribers')
          .select('id, status')
          .eq('email', email)
          .maybeSingle();

        if (existing) {
          subscriberId = existing.id;
          if (existing.status === 'unsubscribed') {
            await supabase
              .from('subscribers')
              .update({ status: 'confirmed', confirmed_at: new Date().toISOString(), unsubscribed_at: null })
              .eq('id', subscriberId);
          }
        } else {
          const { data: inserted, error: insertError } = await supabase
            .from('subscribers')
            .insert({
              email,
              status: 'confirmed',
              confirmed_at: new Date().toISOString(),
            })
            .select('id')
            .single();

          if (insertError) {
            return res.status(500).json({ error: insertError.message });
          }
          subscriberId = inserted.id;
        }

        await supabase.from('subscriber_preferences').delete().eq('subscriber_id', subscriberId);
        const preferenceRows = topics.map(t => ({
          subscriber_id: subscriberId,
          topic: t,
          is_active: true,
        }));
        await supabase.from('subscriber_preferences').insert(preferenceRows);

        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).json({
          success: true,
          message: 'Successfully subscribed to NP News Metro briefings.',
          subscriberId,
        });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }
  }

  // ==========================================
  // 4. ADS HANDLER
  // ==========================================
  if (action === 'ads') {
    if (method === 'GET') {
      const zone = (req.query?.zone || '').trim();
      if (!zone) {
        return res.status(400).json({ error: 'zone required' });
      }

      const cached = adWarmCache.get(zone);
      if (cached && Date.now() - cached.timestamp < AD_CACHE_TTL) {
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
        return res.status(200).json({ placement: cached.data });
      }

      try {
        const now = new Date().toISOString();
        const { data, error } = await supabase
          .from('ad_placements')
          .select(`
            id, zone, campaign_id,
            campaigns (
              id, name, start_at, end_at, status,
              advertisers (name),
              ad_creatives (id, type, headline, destination_url, alt_text, media_id, media(public_url))
            )
          `)
          .eq('zone', zone)
          .eq('is_active', true)
          .limit(1)
          .maybeSingle();

        if (error || !data || !data.campaigns) {
          adWarmCache.set(zone, { data: null, timestamp: Date.now() });
          res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
          return res.status(200).json({ placement: null });
        }

        const campaign = data.campaigns;
        if (campaign.status !== 'active' || (campaign.start_at && campaign.start_at > now) || (campaign.end_at && campaign.end_at < now)) {
          adWarmCache.set(zone, { data: null, timestamp: Date.now() });
          res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
          return res.status(200).json({ placement: null });
        }

        const creative = Array.isArray(campaign.ad_creatives) && campaign.ad_creatives.length > 0
          ? campaign.ad_creatives[0]
          : null;

        if (!creative) {
          adWarmCache.set(zone, { data: null, timestamp: Date.now() });
          res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
          return res.status(200).json({ placement: null });
        }

        const payload = {
          campaignId: campaign.id,
          placementId: data.id,
          advertiserName: campaign.advertisers?.name || 'Direct Advertiser',
          advertiser: campaign.advertisers?.name || 'Direct Advertiser',
          creativeText: creative.headline || campaign.name,
          destinationUrl: creative.destination_url,
          mediaUrl: creative.media?.public_url || null,
          altText: creative.alt_text,
          creative: {
            id: creative.id,
            type: creative.type,
            headline: creative.headline,
            destinationUrl: creative.destination_url,
            imageUrl: creative.media?.public_url || null,
            altText: creative.alt_text,
          }
        };

        adWarmCache.set(zone, { data: payload, timestamp: Date.now() });
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
        return res.status(200).json({ placement: payload });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    if (method === 'POST') {
      const { campaignId, placementId, type } = body;
      if (!campaignId) {
        return res.status(400).json({ error: 'campaignId required' });
      }

      try {
        const today = new Date().toISOString().split('T')[0];
        const isClick = type === 'click';

        await supabase.rpc('increment_ad_metric', {
          p_campaign_id: campaignId,
          p_placement_id: placementId || null,
          p_date: today,
          p_impressions: isClick ? 0 : 1,
          p_clicks: isClick ? 1 : 0,
        });

        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).json({ success: true, recorded: type || 'impression' });
      } catch (err) {
        return res.status(200).json({ success: false, error: err.message });
      }
    }
  }

  // ==========================================
  // 5. METRICS HANDLER
  // ==========================================
  if (action === 'metrics') {
    if (method === 'POST') {
      const articleId = (body.articleId || '').trim();
      const type = body.type || 'view';

      if (!articleId) {
        return res.status(400).json({ error: 'articleId required' });
      }

      try {
        const today = new Date().toISOString().split('T')[0];
        const isShare = type === 'share';

        await supabase.rpc('increment_article_metric', {
          p_article_id: articleId,
          p_date: today,
          p_views: isShare ? 0 : 1,
          p_shares: isShare ? 1 : 0,
          p_likes: 0,
          p_comments: 0,
        });

        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).json({ success: true, recorded: type });
      } catch (err) {
        return res.status(200).json({ success: false, error: err.message });
      }
    }
  }

  // ==========================================
  // 6. TRANSLATE HANDLER (Dynamic Multilingual)
  // ==========================================
  if (action === 'translate') {
    const payload = {
      ...(req.query || {}),
      ...body,
    };
    const { text, texts, targetLang, sourceLang = 'auto' } = payload;

    if (!targetLang) {
      return res.status(400).json({ error: 'Missing targetLang parameter' });
    }

    try {
      // Batch translation
      if (Array.isArray(texts)) {
        const results = await Promise.all(
          texts.map(async (t) => {
            if (typeof t !== 'string' || !t.trim()) return t;
            return translateSingle(t, targetLang, sourceLang);
          })
        );
        res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
        return res.status(200).json({ translations: results, targetLang, sourceLang });
      }

      // Single translation
      if (typeof text === 'string') {
        const result = await translateSingle(text, targetLang, sourceLang);
        res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
        return res.status(200).json({ translation: result, targetLang, sourceLang });
      }

      return res.status(400).json({ error: 'Missing text or texts in request body' });
    } catch (err) {
      console.error('Translation error in engagement handler:', err);
      return res.status(200).json({
        translation: text || '',
        translations: Array.isArray(texts) ? texts : [],
        fallback: true,
        error: err?.message || 'Translation failed',
      });
    }
  }

  // ==========================================
  // 7. CONTACT FORM HANDLER
  // ==========================================
  if (action === 'contact') {
    res.setHeader('Cache-Control', 'no-store');

    if (method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    // Honeypot check: automated bots filling hidden `website` field are rejected
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return res.status(400).json({ error: 'Invalid submission detected.' });
    }

    const rawName = typeof body.name === 'string' ? body.name : '';
    const rawEmail = typeof body.email === 'string' ? body.email : '';
    const rawSubject = typeof body.subject === 'string' ? body.subject : '';
    const rawMessage = typeof body.message === 'string' ? body.message : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone : '';
    const rawDepartment = typeof body.department === 'string' ? body.department : (typeof body.desk === 'string' ? body.desk : '');

    if (/[\r\n]/.test(rawEmail)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    const name = sanitizePlainText(rawName, 120, false);
    const email = rawEmail.trim().toLowerCase();
    const subject = sanitizePlainText(rawSubject, 200, false);
    const message = sanitizePlainText(rawMessage, 4000, true);
    const phone = sanitizePlainText(rawPhone, 30, false);
    const department = sanitizePlainText(rawDepartment, 100, false);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (minimum 2 characters).' });
    }
    if (name.length > 120) {
      return res.status(400).json({ error: 'Name must be 120 characters or fewer.' });
    }
    if (!isValidEmailAddress(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (subject.length < 2) {
      return res.status(400).json({ error: 'Please enter a subject (minimum 2 characters).' });
    }
    if (subject.length > 200) {
      return res.status(400).json({ error: 'Subject must be 200 characters or fewer.' });
    }
    if (message.length < 5) {
      return res.status(400).json({ error: 'Please enter your message (minimum 5 characters).' });
    }
    if (message.length > 4000) {
      return res.status(400).json({ error: 'Message must be 4000 characters or fewer.' });
    }
    if (phone.length > 30) {
      return res.status(400).json({ error: 'Phone number must be 30 characters or fewer.' });
    }

    const forwardedFor = req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || '';
    const clientIp = (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0].trim() : '') || req.socket?.remoteAddress || 'anon';
    if (!checkContactRateLimit(`${clientIp}:${email}`)) {
      return res.status(429).json({ error: 'Too many inquiries sent recently. Please try again in a few minutes.' });
    }

    const referenceId = `cnt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const dbClient = serviceKey
        ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } })
        : supabase;

      const { error } = await dbClient
        .from('contact_inquiries')
        .insert([
          {
            name,
            email,
            subject,
            message,
            status: 'new',
          },
        ]);

      if (error) {
        console.warn('[Contact API] Failed to persist contact inquiry:', error.code || error.message);
        return res.status(500).json({
          ok: false,
          error: 'Unable to save your inquiry right now. Please try again later.',
        });
      }
    } catch (err) {
      console.warn('[Contact API] Failed to persist contact inquiry:', err?.message || 'unknown');
      return res.status(500).json({
        ok: false,
        error: 'Unable to save your inquiry right now. Please try again later.',
      });
    }

    const webhookUrl = process.env.CONTACT_WEBHOOK_URL;
    if (webhookUrl && /^https:\/\//i.test(webhookUrl)) {
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: referenceId,
            name,
            email,
            phone: phone || undefined,
            department: department || undefined,
            subject,
            message,
            receivedAt: new Date().toISOString(),
          }),
        });
      } catch {}
    }

    return res.status(200).json({
      ok: true,
      id: referenceId,
      referenceId,
      persisted: true,
      message: 'Thank you. Your inquiry has been received by the NP News Metro editorial desk.',
    });
  }

  return res.status(400).json({ error: `Unknown action: ${action}` });
}
