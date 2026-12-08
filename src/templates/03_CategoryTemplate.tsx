import React, { useState, useEffect, useMemo } from 'react';
import { Flame, Newspaper, RotateCcw } from 'lucide-react';
import { WpPost } from '../types/wordpress';
import { mockCategories } from '../data/mockWpData';
import { getStoredPosts, isPostPublished } from '../utils/newsStorage';
import { HeroStory } from '../components/cards/HeroStory';
import { LargeStoryCard } from '../components/cards/LargeStoryCard';
import { HorizontalStoryCard } from '../components/cards/HorizontalStoryCard';
import { RankingItem } from '../components/cards/RankingItem';
import { AdSlot } from '../components/commercial/AdSlot';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Pagination } from '../components/common/Pagination';
import { MetromatPoll } from '../components/common/MetromatPoll';
import { useLanguage } from '../context/LanguageContext';
import { getCategoryArticles } from '../services/articleService';

interface CategoryTemplateProps {
  posts?: WpPost[];
  categorySlug: string;
  onSelectPost: (post: WpPost) => void;
  onNavigateHome: () => void;
  onSelectCategory: (categorySlug: string) => void;
  onNavigateTrending: () => void;
  showAds?: boolean;
}

const SUBCATEGORY_KEYWORDS_MAP: Record<string, string[]> = {
  'राष्ट्रीय': ['national', 'india', 'policy', 'राष्ट्रीय', 'भारत'],
  'विश्लेषण': ['analysis', 'critique', 'opinion', 'विश्लेषण'],
  'साक्षात्कार': ['interview', 'conversation', 'साक्षात्कार'],
  'विशेष रिपोर्ट': ['special', 'dispatch', 'investigation', 'विशेष'],
};

const matchesSubcategoryFilter = (post: WpPost, filterLabel: string): boolean => {
  const normFilter = filterLabel.trim().toLowerCase();
  if (!normFilter || normFilter === 'all' || normFilter === 'सभी') {
    return true;
  }

  if (post.subcategory && post.subcategory.toLowerCase().includes(normFilter)) {
    return true;
  }

  const mappedKeywords = SUBCATEGORY_KEYWORDS_MAP[filterLabel];
  const tokens = mappedKeywords
    ? mappedKeywords
    : normFilter
        .split(/[\s,&/]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 3);

  const haystack = [
    post.subcategory,
    post.title,
    post.titleHi,
    post.dek,
    post.dekHi,
    ...(post.tags || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return tokens.some((tok) => haystack.includes(tok));
};

export const CategoryTemplate: React.FC<CategoryTemplateProps> = ({
  posts: externalPosts,
  categorySlug,
  onSelectPost,
  onNavigateHome,
  onSelectCategory,
  showAds = true,
}) => {
  const resolvedSlug =
    categorySlug === 'economy'
      ? 'business'
      : categorySlug === 'metromat' || categorySlug === 'metro-mat'
      ? 'opinion'
      : categorySlug;

  const { isHindi } = useLanguage();
  const [activeSubcategory, setActiveSubcategory] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [categoryLivePosts, setCategoryLivePosts] = useState<WpPost[] | null>(null);
  const [isLoadingCategory, setIsLoadingCategory] = useState<boolean>(false);

  // Reset beat filter and page when switching categories
  useEffect(() => {
    setActiveSubcategory('All');
    setCurrentPage(1);
    setCategoryLivePosts(null);
  }, [resolvedSlug]);

  const allPosts = useMemo(() => {
    const src = externalPosts && externalPosts.length > 0 ? externalPosts : getStoredPosts();
    return src.filter(isPostPublished);
  }, [externalPosts]);

  const foundCategory = mockCategories.find((c) => c.slug === resolvedSlug);
  const categoryName =
    isHindi && foundCategory?.nameHi
      ? foundCategory.nameHi
      : foundCategory?.name || resolvedSlug.charAt(0).toUpperCase() + resolvedSlug.slice(1);

  // Purpose-specific category fetching from edge cache
  useEffect(() => {
    let isMounted = true;
    setIsLoadingCategory(true);
    getCategoryArticles(resolvedSlug, currentPage, 20, true)
      .then((res) => {
        if (isMounted) {
          setCategoryLivePosts(Array.isArray(res) ? res : []);
          setIsLoadingCategory(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoadingCategory(false);
      });
    return () => {
      isMounted = false;
    };
  }, [resolvedSlug, currentPage, externalPosts]);

  const category = foundCategory || {
    id: 'cat-default',
    name: categoryName,
    slug: resolvedSlug,
    description: `In-depth reporting, investigative news, policy analysis, and expert perspectives on ${resolvedSlug}.`,
    count: 0,
    subcategories: ['National', 'Analysis', 'Interviews', 'Special Reports'],
  };

  const subcategories = useMemo(() => {
    if (isHindi) {
      return ['सभी', 'राष्ट्रीय', 'विश्लेषण', 'साक्षात्कार', 'विशेष रिपोर्ट'];
    }
    const base = category.subcategories || ['National', 'Analysis', 'Interviews', 'Special Reports'];
    const withoutAll = base.filter((s) => s.toLowerCase() !== 'all');
    return ['All', ...withoutAll];
  }, [isHindi, category.subcategories]);

  const categoryPosts = useMemo(() => {
    const raw =
      categoryLivePosts && categoryLivePosts.length > 0
        ? categoryLivePosts
        : allPosts.filter((p) => p.category === resolvedSlug);
    return raw.filter(isPostPublished);
  }, [categoryLivePosts, allPosts, resolvedSlug]);

  const filteredPosts = useMemo(() => {
    return categoryPosts.filter((p) => matchesSubcategoryFilter(p, activeSubcategory));
  }, [categoryPosts, activeSubcategory]);

  const isFilteredActive = activeSubcategory !== 'All' && activeSubcategory !== 'सभी';
  const isPageOne = currentPage === 1;
  const heroPost = isPageOne ? filteredPosts[0] || null : null;
  const topGridPosts = isPageOne ? filteredPosts.slice(1, 4) : [];
  const feedPosts = isPageOne ? filteredPosts.slice(4) : filteredPosts;

  const mostReadSource = categoryPosts.length > 0 ? categoryPosts : allPosts;
  const trendingRanking = [...mostReadSource]
    .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
    .slice(0, 5);

  const isServerPaginated = Boolean(categoryLivePosts && categoryLivePosts.length > 0 && !isFilteredActive);
  const totalPages = isServerPaginated
    ? Math.max(currentPage, categoryLivePosts && categoryLivePosts.length === 20 ? currentPage + 1 : currentPage)
    : Math.max(1, Math.ceil(filteredPosts.length / 20));

  return (
    <div className="bg-canvas min-h-screen">
      <Breadcrumbs
        items={[
          { label: 'Home', onClick: onNavigateHome },
          { label: categoryName, isActive: true },
        ]}
      />

      <main className="max-w-site mx-auto px-4 py-8">
        {/* Category Header */}
        <div className="border-b-2 border-primary pb-5 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-3 h-3 bg-secondary rotate-45 inline-block"></span>
            <span className="text-xs font-bold uppercase tracking-widest text-secondary">
              {isHindi ? 'संपादकीय अनुभाग डेस्क' : 'Editorial Section Desk'}
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-extrabold text-ink tracking-tight mb-2">
            {categoryName}
          </h1>

          <p className="text-sm sm:text-base text-ink-secondary max-w-3xl leading-relaxed">
            {isHindi
              ? `${categoryName} से संबंधित गहन रिपोर्टिंग, खोजी पत्रकारिता, नीतिगत विश्लेषण और विशेषज्ञ दृष्टिकोण।`
              : category.description}
          </p>

          {(resolvedSlug === 'opinion' || categorySlug === 'metromat') && (
            <div className="mt-3 inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-xs text-ink">
              <span className="font-bold text-amber-900">RNI Reg. No:</span>
              <span className="font-mono font-bold text-ink">DEL HIN/2010/31544</span>
              <span className="text-ink-secondary">({isHindi ? 'मैट्रो मत दिल्ली' : 'by Metromat Delhi'})</span>
              <span className="text-amber-300">|</span>
              <span className="font-bold text-amber-900">{isHindi ? 'उद्यम पंजी.:' : 'MSME Reg.:'}</span>
              <span className="font-mono font-bold text-primary">UDYAM-DL-02-0131551</span>
            </div>
          )}

          {/* Subcategory Filter Tabs */}
          {subcategories.length > 0 && (
            <div className="flex items-center gap-2 mt-4 overflow-x-auto hide-scrollbar text-xs font-semibold">
              <span className="text-ink-muted text-[11px] uppercase font-bold mr-1">
                {isHindi ? 'उप-विषय:' : 'Beats:'}
              </span>
              {subcategories.map((sub, idx) => {
                const isAllBtn = idx === 0;
                const isSelected =
                  activeSubcategory === sub ||
                  (isAllBtn && (activeSubcategory === 'All' || activeSubcategory === 'सभी'));
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveSubcategory(isAllBtn ? 'All' : sub);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-white font-bold'
                        : 'bg-surface-container text-ink hover:bg-surface-high border border-border-subtle'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Metromat Signature Interactive Poll */}
        {(resolvedSlug === 'opinion' || categorySlug === 'metromat') && (
          <div className="mb-10">
            <MetromatPoll />
          </div>
        )}

        {/* Empty Category State (never silently masquerades unrelated stories as this category!) */}
        {!isLoadingCategory && categoryPosts.length === 0 ? (
          <section className="space-y-8 mb-10">
            <div className="p-8 bg-surface-lowest border border-border-subtle rounded-sm text-center space-y-3">
              <Newspaper className="w-10 h-10 text-ink-muted mx-auto" />
              <h2 className="font-serif text-xl font-bold text-ink">
                {isHindi
                  ? `${categoryName} अनुभाग में अभी कोई प्रकाशित रिपोर्ट नहीं है`
                  : `No published reports in ${categoryName} yet`}
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary max-w-md mx-auto">
                {isHindi
                  ? 'इस अनुभाग की नई रिपोर्ट प्रकाशित होते ही यहाँ स्वतः दिखाई देंगी। तब तक आप अन्य अनुभागों की ताज़ा खबरें पढ़ सकते हैं।'
                  : 'New verified stories for this desk will appear here as soon as they are published. Meanwhile, explore our latest newsroom coverage below.'}
              </p>
              <a
                href="/latest"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategory('latest');
                }}
                className="inline-block px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider rounded-sm transition-colors"
              >
                {isHindi ? 'ताज़ा समाचार देखें' : 'Browse Latest News'}
              </a>
            </div>

            {allPosts.length > 0 && (
              <div className="pt-6 border-t border-border-subtle space-y-4">
                <h3 className="font-serif text-xl font-bold text-ink">
                  {isHindi ? 'एनपी न्यूज़ मेट्रो की ताज़ा ख़बरें' : 'Latest Across NP News Metro'}
                </h3>
                <div className="space-y-4">
                  {allPosts.slice(0, 4).map((post: WpPost) => (
                    <HorizontalStoryCard
                      key={post.id}
                      post={post}
                      onSelect={onSelectPost}
                      onSelectCategory={onSelectCategory}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : filteredPosts.length === 0 && !isLoadingCategory ? (
          /* Subcategory Beat Filter Matched Zero Stories */
          <section className="p-8 bg-surface-lowest border border-border-subtle rounded-sm text-center space-y-3 mb-10">
            <h2 className="font-serif text-lg font-bold text-ink">
              {isHindi
                ? `"${activeSubcategory}" विषय में कोई रिपोर्ट नहीं मिली`
                : `No stories matched "${activeSubcategory}" in ${categoryName}`}
            </h2>
            <p className="text-xs text-ink-secondary">
              {isHindi
                ? 'इस अनुभाग की सभी प्रकाशित रिपोर्ट देखने के लिए फ़िल्टर रीसेट करें।'
                : 'Reset the beat filter to view all published dispatches in this section.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveSubcategory('All')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-bold rounded-sm cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isHindi ? 'सभी रिपोर्ट देखें' : `Show All ${categoryName} Stories`}</span>
            </button>
          </section>
        ) : (
          <>
            {/* Top Featured Hero of Category */}
            {heroPost && (
              <div className="mb-10">
                <HeroStory
                  post={heroPost}
                  onSelect={onSelectPost}
                  onSelectCategory={onSelectCategory}
                />
              </div>
            )}

            {/* Top Stories 3-Col Grid */}
            {topGridPosts.length > 0 && (
              <section className="mb-12">
                <div className="flex items-center justify-between pb-2 border-b-2 border-primary mb-6">
                  <h2 className="font-serif text-xl font-bold text-ink">
                    {isHindi ? `प्रमुख ${categoryName} विश्लेषण` : `Featured ${category.name} Analysis`}
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {topGridPosts.map((post) => (
                    <LargeStoryCard
                      key={post.id}
                      post={post}
                      onSelect={onSelectPost}
                      onSelectCategory={onSelectCategory}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 12-Col Layout: Category Feed (8 cols) + Right Rail (4 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-6 border-t border-border-subtle">
              {/* Main Feed */}
              <div className="lg:col-span-8 space-y-6">
                <div className="flex items-center justify-between pb-2 border-b-2 border-primary">
                  <h3 className="font-serif text-xl font-bold text-ink">
                    {isHindi ? `सभी ${categoryName} ख़बरें एवं अभिलेखागार` : `All ${category.name} Stories & Archives`}
                  </h3>
                  <span className="text-xs text-ink-muted">
                    {isHindi ? `पृष्ठ ${currentPage} / ${totalPages}` : `Page ${currentPage} of ${totalPages}`}
                  </span>
                </div>

                {feedPosts.length > 0 ? (
                  <div className="space-y-4">
                    {feedPosts.map((post: WpPost) => (
                      <HorizontalStoryCard
                        key={post.id}
                        post={post}
                        onSelect={onSelectPost}
                        onSelectCategory={onSelectCategory}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted py-4">
                    {isHindi
                      ? `${categoryName} अनुभाग की सभी उपलब्ध प्रमुख रिपोर्ट ऊपर प्रदर्शित हैं।`
                      : `All currently published stories in ${category.name} are featured above.`}
                  </p>
                )}

                {totalPages > 1 && (
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                )}
              </div>

              {/* Right Rail Sidebar */}
              <aside className="lg:col-span-4 space-y-6">
                {showAds && <AdSlot zone="A3" />}

                <div className="bg-surface-lowest border border-border-subtle p-4 rounded-sm shadow-subtle">
                  <div className="flex items-center justify-between pb-2 border-b-2 border-secondary mb-3">
                    <div className="flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-secondary" />
                      <h4 className="font-serif text-base font-bold text-ink">
                        {categoryPosts.length > 0
                          ? (isHindi ? `${categoryName} में सर्वाधिक पढ़े गए` : `Most Read in ${category.name}`)
                          : (isHindi ? 'सर्वाधिक पढ़े गए समाचार' : 'Most Read Across NP News Metro')}
                      </h4>
                    </div>
                  </div>

                  <div className="divide-y divide-border-subtle">
                    {trendingRanking.map((post, idx) => (
                      <RankingItem
                        key={post.id}
                        rank={idx + 1}
                        post={post}
                        onSelect={onSelectPost}
                      />
                    ))}
                  </div>
                </div>

                {showAds && <AdSlot zone="A7" variant="card" />}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
