import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, TrendingUp, Video, Camera } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface PrimaryNavProps {
  currentCategory?: string;
  onSelectCategory: (categorySlug: string) => void;
  onNavigateTrending: () => void;
  onNavigatePhotos: () => void;
  onNavigateStatic?: (page: string) => void;
}

const getCategoryHref = (slug: string): string => {
  if (slug === 'home') return '/';
  if (slug === 'latest') return '/latest';
  if (slug === 'videos') return '/videos';
  if (slug === 'photos') return '/photos';
  if (slug === 'trending') return '/trending';
  if (slug === 'metromat' || slug === 'metro-mat') return '/metromat';
  if (slug === 'economy') return '/category/business';
  return `/category/${slug}`;
};

export const PrimaryNav: React.FC<PrimaryNavProps> = ({
  currentCategory = 'home',
  onSelectCategory,
  onNavigateTrending,
  onNavigatePhotos,
  onNavigateStatic,
}) => {
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const { t, isHindi } = useLanguage();

  useEffect(() => {
    if (!moreDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMoreDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [moreDropdownOpen]);

  const mainItems = [
    { label: t.nav_home, slug: 'home', href: '/' },
    { label: t.nav_latest, slug: 'latest', href: '/latest' },
    { label: t.nav_india, slug: 'india', href: '/category/india' },
    { label: t.nav_politics, slug: 'politics', href: '/category/politics' },
    { label: t.nav_business, slug: 'business', href: '/category/business' },
    { label: t.nav_tech, slug: 'technology', href: '/category/technology' },
    { label: t.nav_world, slug: 'world', href: '/category/world' },
    { label: t.nav_sports, slug: 'sports', href: '/category/sports' },
    { label: t.nav_entertainment, slug: 'entertainment', href: '/category/entertainment' },
    { label: t.nav_lifestyle, slug: 'lifestyle', href: '/category/lifestyle' },
    { label: t.nav_opinion, slug: 'opinion', href: '/category/opinion' },
    { label: t.nav_videos, slug: 'videos', href: '/videos' },
  ];

  const secondaryItems: Array<{
    label: string;
    slug: string;
    href: string;
    icon?: React.ComponentType<{ className?: string }>;
    staticPage?: string;
  }> = [
    { label: t.nav_photos, slug: 'photos', href: '/photos', icon: Camera },
    { label: t.nav_trending, slug: 'trending', href: '/trending', icon: TrendingUp },
    { label: t.nav_crime, slug: 'crime', href: '/category/crime' },
    { label: t.nav_social, slug: 'social', href: '/category/social' },
    { label: t.nav_astrology, slug: 'astrology', href: '/category/astrology' },
    { label: t.nav_religion, slug: 'religion', href: '/category/religion' },
    { label: isHindi ? 'ई-पेपर (डिजिटल संस्करण)' : 'Daily Digital e-Paper', slug: 'epaper', href: '/epaper', staticPage: 'epaper' },
    { label: isHindi ? 'पर्यावरण एवं जलवायु' : 'Environment & Climate', slug: 'lifestyle', href: '/category/lifestyle' },
    { label: isHindi ? 'शिक्षा एवं रोज़गार' : 'Education & Jobs', slug: 'india', href: '/category/india' },
    { label: isHindi ? 'विज्ञान एवं अंतरिक्ष' : 'Science & Space', slug: 'technology', href: '/category/technology' },
    { label: isHindi ? 'तथ्य-जांच ब्यूरो' : 'Fact-Check Bureau', slug: 'ethics', href: '/ethics', staticPage: 'ethics' },
  ];

  return (
    <nav
      aria-label={isHindi ? 'मुख्य अनुभाग नेविगेशन' : 'Primary Navigation'}
      className="bg-canvas border-b-2 border-primary/20 sticky top-0 z-30 shadow-subtle w-full max-w-full"
    >
      <div className="max-w-site mx-auto px-2 sm:px-4 flex items-center justify-between gap-1">
        {/* Horizontal Navigation List */}
        <ul className="flex items-center overflow-x-auto hide-scrollbar whitespace-nowrap gap-0.5 sm:gap-1 py-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-ink scroll-smooth touch-pan-x flex-1 min-w-0">
          {mainItems.map((item) => {
            const isActive =
              currentCategory === item.slug ||
              (item.slug === 'opinion' && currentCategory === 'metromat');
            return (
              <li key={item.slug} className="flex-shrink-0">
                <a
                  href={item.href || getCategoryHref(item.slug)}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectCategory(item.slug);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-sm transition-all flex items-center gap-1 sm:gap-1.5 ${
                    isActive
                      ? 'text-primary bg-surface-lowest border-b-2 border-primary font-bold shadow-subtle'
                      : 'hover:text-primary hover:bg-surface-lowest/70 text-ink/80'
                  }`}
                >
                  {item.slug === 'videos' && <Video className="w-3 h-3 text-editorial-red" />}
                  <span>{item.label}</span>
                </a>
              </li>
            );
          })}

          {/* Photos Link */}
          <li className="flex-shrink-0">
            <a
              href="/photos"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePhotos();
              }}
              className={`px-3 py-2 rounded-sm transition-all flex items-center gap-1.5 ${
                currentCategory === 'photos'
                  ? 'text-primary bg-surface-lowest border-b-2 border-primary font-bold'
                  : 'hover:text-primary hover:bg-surface-lowest/70 text-ink/80'
              }`}
            >
              <Camera className="w-3 h-3 text-secondary-gold" />
              <span>{t.nav_photos}</span>
            </a>
          </li>
        </ul>

        {/* More Dropdown (outside horizontal scroll container so dropdown never clips) */}
        <div className="relative flex-shrink-0" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setMoreDropdownOpen(!moreDropdownOpen)}
            aria-expanded={moreDropdownOpen}
            className="px-2.5 sm:px-3 py-2 rounded-sm hover:text-primary hover:bg-surface-lowest/70 text-ink/80 transition-all flex items-center gap-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <span>{isHindi ? 'अन्य' : 'More'}</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${moreDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {moreDropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-56 bg-surface-lowest border border-border-subtle rounded-sm shadow-dropdown py-2 z-50 animate-fadeIn">
              <div className="px-3 py-1 text-[10px] uppercase font-bold text-ink-muted tracking-wider border-b border-border-subtle">
                {isHindi ? 'विशेष अनुभाग' : 'Special Coverage'}
              </div>
              {secondaryItems.map((sec, idx) => (
                <a
                  key={idx}
                  href={sec.href}
                  onClick={(e) => {
                    e.preventDefault();
                    if (sec.staticPage && onNavigateStatic) {
                      onNavigateStatic(sec.staticPage);
                    } else if (sec.slug === 'trending') {
                      onNavigateTrending();
                    } else if (sec.slug === 'photos') {
                      onNavigatePhotos();
                    } else {
                      onSelectCategory(sec.slug);
                    }
                    setMoreDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-medium text-ink hover:bg-surface-container hover:text-primary transition-colors flex items-center justify-between"
                >
                  <span>{sec.label}</span>
                  {sec.icon && <sec.icon className="w-3.5 h-3.5 text-secondary-gold" />}
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Right Action: Trending Hub Quick Trigger */}
        <div className="hidden xl:flex items-center pl-3 border-l border-border-subtle flex-shrink-0">
          <a
            href="/trending"
            onClick={(e) => {
              e.preventDefault();
              onNavigateTrending();
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors px-2 py-1 bg-surface-container/60 rounded-sm border border-border-subtle"
          >
            <TrendingUp className="w-3.5 h-3.5 text-editorial-red" />
            <span className="uppercase tracking-wider text-[10px]">Trending Today</span>
          </a>
        </div>
      </div>
    </nav>
  );
};
