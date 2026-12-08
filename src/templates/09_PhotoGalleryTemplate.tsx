import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Flame, ArrowRight, Newspaper } from 'lucide-react';
import { WpGallery, WpPost, GalleryItem } from '../types/wordpress';
import { getLocalizedPost } from '../data/mockWpData';
import { getStoredPosts, isPostPublished } from '../utils/newsStorage';
import { getPublishedArticles } from '../services/articleService';
import { GalleryViewer } from '../components/media/GalleryViewer';
import { ArticleShareBar } from '../components/article/ArticleShareBar';
import { MediumStoryCard } from '../components/cards/MediumStoryCard';
import { RankingItem } from '../components/cards/RankingItem';
import { AdSlot } from '../components/commercial/AdSlot';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { useLanguage } from '../context/LanguageContext';

interface PhotoGalleryTemplateProps {
  posts?: WpPost[];
  gallery?: WpGallery;
  onSelectPost: (post: WpPost) => void;
  onNavigateHome: () => void;
  onSelectCategory: (category: string) => void;
  showAds?: boolean;
}

export const PhotoGalleryTemplate: React.FC<PhotoGalleryTemplateProps> = ({
  posts: externalPosts,
  gallery: explicitGallery,
  onSelectPost,
  onNavigateHome,
  onSelectCategory,
  showAds = true,
}) => {
  const { language, isHindi } = useLanguage();
  const [fetchedPosts, setFetchedPosts] = useState<WpPost[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);

  const cachedOrPropPosts = useMemo(() => {
    const source = externalPosts && externalPosts.length > 0 ? externalPosts : getStoredPosts();
    return source.filter(isPostPublished);
  }, [externalPosts]);

  useEffect(() => {
    if (cachedOrPropPosts.length > 0) return;
    let isMounted = true;
    setIsLoading(true);
    getPublishedArticles(true)
      .then((res) => {
        if (isMounted && Array.isArray(res)) {
          setFetchedPosts(res.filter(isPostPublished));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [cachedOrPropPosts.length]);

  const allPublishedPosts = cachedOrPropPosts.length > 0 ? cachedOrPropPosts : fetchedPosts;

  const photoStories = useMemo(() => {
    return [...allPublishedPosts]
      .filter((p) => Boolean(p.featuredImage && p.featuredImage.trim()))
      .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime());
  }, [allPublishedPosts]);

  const activeLeadStory = useMemo(() => {
    if (selectedStoryId) {
      const match = photoStories.find((p) => p.id === selectedStoryId);
      if (match) return match;
    }
    return photoStories[0] || null;
  }, [photoStories, selectedStoryId]);

  const derivedGallery: WpGallery | null = useMemo(() => {
    if (explicitGallery && explicitGallery.items && explicitGallery.items.length > 0) {
      return explicitGallery;
    }
    if (photoStories.length === 0) return null;

    const lead = activeLeadStory || photoStories[0];
    const leadLoc = getLocalizedPost(lead, language);

    const items: GalleryItem[] = [];
    // Include lead featured image + any inline image blocks on the selected story, plus top photo dispatches
    if (lead.featuredImage) {
      items.push({
        id: `slide-${lead.id}`,
        url: lead.featuredImage,
        caption: leadLoc.imageCaption || leadLoc.dek || leadLoc.title,
        captionHi: lead.imageCaptionHi || lead.dekHi || lead.titleHi,
        credit: lead.imageCredit || 'NP News Metro Photo Desk',
        alt: leadLoc.imageAlt || leadLoc.title,
      });
    }

    (lead.blocks || []).forEach((b, idx) => {
      if (b.type === 'image' && b.imageUrl && b.imageUrl.trim()) {
        items.push({
          id: `slide-${lead.id}-b-${idx}`,
          url: b.imageUrl,
          caption: b.imageCaption || leadLoc.title,
          credit: b.imageCredit || lead.imageCredit || 'NP News Metro Photo Desk',
          alt: b.imageCaption || leadLoc.title,
        });
      }
    });

    photoStories.slice(0, 10).forEach((p) => {
      if (p.id === lead.id || !p.featuredImage) return;
      const loc = getLocalizedPost(p, language);
      items.push({
        id: `slide-${p.id}`,
        url: p.featuredImage,
        caption: `${loc.title}${loc.imageCaption ? ` — ${loc.imageCaption}` : ''}`,
        captionHi: p.titleHi ? `${p.titleHi}${p.imageCaptionHi ? ` — ${p.imageCaptionHi}` : ''}` : undefined,
        credit: p.imageCredit || 'NP News Metro Photo Desk',
        alt: loc.imageAlt || loc.title,
      });
    });

    return {
      id: `gallery-${lead.id}`,
      title: isHindi ? 'एनपी न्यूज़ मेट्रो दृश्य रिपोर्ट एवं फ़ोटो समाचार' : 'NP News Metro Visual Dispatches & Photo Stories',
      slug: 'photos',
      category: leadLoc.category || 'Photojournalism',
      description: isHindi
        ? 'हमारी प्रकाशित राष्ट्रीय, प्रादेशिक और विशेष रिपोर्टों से चुने गए सत्यापित छायाचित्र और दृश्य विवरण।'
        : 'Verified photojournalism frames and visual dispatches curated directly from published NP News Metro reports.',
      featuredImage: lead.featuredImage,
      publishedAt: lead.publishedAt,
      authorId: lead.authorId || 'author-editorial',
      items,
    };
  }, [explicitGallery, photoStories, activeLeadStory, language, isHindi]);

  const relatedPosts = photoStories.slice(0, 6);
  const trendingRanking = [...allPublishedPosts]
    .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
    .slice(0, 5);

  const galleryTitle = derivedGallery?.title || (isHindi ? 'फ़ोटो समाचार एवं दृश्य रिपोर्ट' : 'Photo Dispatches & Visual Stories');
  const galleryDesc =
    derivedGallery?.description ||
    (isHindi
      ? 'एनपी न्यूज़ मेट्रो के संवाददाताओं द्वारा प्रकाशित दृश्य रिपोर्ट एवं फ़ोटो समाचार।'
      : 'Visual journalism and field photography from published NP News Metro stories.');

  return (
    <div className="bg-canvas min-h-screen">
      <Breadcrumbs
        items={[
          { label: 'Home', onClick: onNavigateHome },
          { label: isHindi ? 'फ़ोटो समाचार एवं गैलरी' : 'Photo Essays & Galleries', isActive: true },
        ]}
      />

      <main className="max-w-site mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Main Gallery Column (8 cols) */}
          <article className="lg:col-span-8">
            <header className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <span className="bg-secondary text-white text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-sm flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-secondary-gold" />
                  <span>{isHindi ? 'फ़ोटो पत्रकारिता' : 'Photojournalism'}</span>
                </span>
                {derivedGallery && (
                  <span className="text-xs text-ink-muted">
                    {isHindi
                      ? `श्रृंखला में ${derivedGallery.items.length} छायाचित्र`
                      : `${derivedGallery.items.length} Photographs in Desk Feed`}
                  </span>
                )}
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-ink leading-tight mb-4">
                {galleryTitle}
              </h1>

              <p className="text-base sm:text-lg text-ink-secondary leading-relaxed mb-4">
                {galleryDesc}
              </p>

              <div className="flex items-center justify-between text-xs text-ink-muted border-y border-border-subtle py-3 flex-wrap gap-2">
                <span className="font-semibold text-ink">
                  {isHindi ? 'एनपी न्यूज़ मेट्रो फ़ोटो डेस्क द्वारा संकलित' : 'Curated by NP News Metro Photo Desk'}
                </span>
                <span>{isHindi ? 'प्रकाशित समाचार अभिलेख' : 'Live Published Dispatches'}</span>
              </div>
            </header>

            {isLoading && !derivedGallery ? (
              <div className="my-8 p-10 bg-surface-lowest border border-border-subtle rounded-sm text-center text-sm text-ink-muted">
                {isHindi ? 'फ़ोटो समाचार लोड हो रहे हैं...' : 'Loading published photo dispatches...'}
              </div>
            ) : derivedGallery && derivedGallery.items.length > 0 ? (
              <>
                <GalleryViewer gallery={derivedGallery} />

                {activeLeadStory && (
                  <div className="my-4 p-4 bg-surface-lowest border border-border-subtle rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                        {isHindi ? 'प्रमुख दृश्य कथा' : 'Featured Photo Story'}
                      </span>
                      <p className="font-serif font-bold text-sm text-ink truncate">
                        {getLocalizedPost(activeLeadStory, language).title}
                      </p>
                    </div>
                    <a
                      href={`/${activeLeadStory.category}/${activeLeadStory.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectPost(activeLeadStory);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider rounded-sm shrink-0 transition-colors"
                    >
                      <span>{isHindi ? 'पूरी रिपोर्ट पढ़ें' : 'Read Full Story'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                <ArticleShareBar
                  title={galleryTitle}
                  url={typeof window !== 'undefined' ? `${window.location.origin}/photos` : 'https://www.npnewsmetro.com/photos'}
                  featuredImage={derivedGallery.featuredImage || derivedGallery.items[0]?.url}
                  summary={galleryDesc}
                  category="photos"
                />
              </>
            ) : (
              <div className="my-8 p-8 bg-surface-lowest border border-border-subtle rounded-sm text-center space-y-3">
                <Newspaper className="w-10 h-10 text-ink-muted mx-auto" />
                <h2 className="font-serif text-lg font-bold text-ink">
                  {isHindi ? 'अभी कोई फ़ोटो रिपोर्ट उपलब्ध नहीं है' : 'No Published Photo Dispatches Yet'}
                </h2>
                <p className="text-xs text-ink-secondary max-w-md mx-auto">
                  {isHindi
                    ? 'प्रकाशित समाचारों के साथ संलग्न छायाचित्र यहाँ स्वतः प्रदर्शित होते हैं।'
                    : 'Featured photographs and visual captions from published reports appear here automatically.'}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectCategory('latest')}
                  className="px-4 py-2 bg-primary text-white text-xs font-bold rounded-sm cursor-pointer"
                >
                  {isHindi ? 'ताज़ा समाचार देखें' : 'Browse Latest News'}
                </button>
              </div>
            )}

            {/* Published Photo Stories Grid */}
            {relatedPosts.length > 0 && (
              <section className="my-10 pt-8 border-t-2 border-primary/20">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="font-serif text-xl font-bold text-ink">
                    {isHindi ? 'प्रकाशित दृश्य समाचार एवं फ़ोटो कथाएँ' : 'Published Visual Stories & Photo Reports'}
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {relatedPosts.map((post) => (
                    <div key={post.id} className="space-y-2">
                      <MediumStoryCard
                        post={post}
                        onSelect={onSelectPost}
                        showImage={true}
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedStoryId(post.id)}
                        className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {isHindi ? 'ऊपर गैलरी में देखें ↑' : 'Focus in Gallery Viewer ↑'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>

          {/* Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            {showAds && <AdSlot zone="A3" />}

            {trendingRanking.length > 0 && (
              <div className="bg-surface-lowest border border-border-subtle p-4 rounded-sm shadow-subtle">
                <div className="flex items-center justify-between pb-2 border-b-2 border-secondary mb-3">
                  <h3 className="font-serif text-base font-bold text-ink flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-secondary" />
                    <span>{isHindi ? 'सर्वाधिक पढ़ी गई रिपोर्ट' : 'Most Read Stories'}</span>
                  </h3>
                </div>
                <div className="divide-y divide-border-subtle">
                  {trendingRanking.map((p, idx) => (
                    <RankingItem
                      key={p.id}
                      rank={idx + 1}
                      post={p}
                      onSelect={onSelectPost}
                    />
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
};
