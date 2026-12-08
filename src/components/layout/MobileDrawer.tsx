import React from 'react';
import { X, Search, ChevronRight, Newspaper, TrendingUp, Video, Camera } from 'lucide-react';
import { mockCategories } from '../../data/mockWpData';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSelector } from './LanguageSelector';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCategory: (slug: string) => void;
  onOpenSearch: () => void;
  onNavigateTrending: () => void;
  onNavigatePhotos: () => void;
  onNavigateStatic: (page: string) => void;
  onOpenAdmin?: () => void;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  onClose,
  onSelectCategory,
  onOpenSearch,
  onNavigateTrending,
  onNavigatePhotos,
  onNavigateStatic,
}) => {
  const { t, isHindi } = useLanguage();

  if (!isOpen) return null;

  const drawerCategories = mockCategories.filter(
    (cat) => cat.slug !== 'economy' && cat.slug !== 'videos' && cat.slug !== 'photos'
  );

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-ink/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      {/* Drawer panel */}
      <div className="relative z-10 w-full max-w-sm bg-surface-lowest h-full shadow-2xl flex flex-col overflow-y-auto">
        {/* Drawer Header */}
        <div className="p-4 border-b border-border-subtle flex items-center justify-between bg-canvas">
          <a
            href="/"
            className="cursor-pointer flex items-center py-0.5"
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory('home');
              onClose();
            }}
          >
            <img
              src="/logo.png"
              alt="NP NEWS METRO"
              className="h-8 sm:h-9 w-auto object-contain"
            />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="p-1.5 rounded-sm hover:bg-surface-container text-ink transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile Language Switcher Bar */}
        <div className="p-4 bg-surface-container border-b border-border-subtle">
          <LanguageSelector variant="mobile-drawer" />
        </div>

        {/* Search Input Bar */}
        <div className="p-4 border-b border-border-subtle">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSearch();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-surface-container rounded-sm border border-border-subtle text-xs text-ink-muted cursor-pointer"
          >
            <Search className="w-4 h-4 text-primary" />
            <span>{t.searchPlaceholder}</span>
          </button>
        </div>

        {/* Categories List */}
        <div className="flex-1 px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-2 px-2">
            {isHindi ? 'संपादकीय अनुभाग' : 'Editorial Desks'}
          </p>
          <div className="space-y-0.5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onSelectCategory('home');
                onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-sm text-sm font-semibold text-ink hover:bg-surface-container hover:text-primary transition-colors"
            >
              <span>{t.nav_home}</span>
              <ChevronRight className="w-4 h-4 text-ink-muted" />
            </a>

            <a
              href="/latest"
              onClick={(e) => {
                e.preventDefault();
                onSelectCategory('latest');
                onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-sm text-sm font-semibold text-ink hover:bg-surface-container hover:text-primary transition-colors"
            >
              <span>{t.latestNewsWire}</span>
              <span className="text-[10px] bg-editorial-red text-white px-1.5 py-0.5 rounded font-bold">24/7</span>
            </a>

            {drawerCategories.map((cat) => (
              <a
                key={cat.id}
                href={`/category/${cat.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategory(cat.slug);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-sm text-sm font-medium text-ink hover:bg-surface-container hover:text-primary transition-colors"
              >
                <span>
                  {cat.slug === 'india'
                    ? t.nav_india
                    : cat.slug === 'politics'
                    ? t.nav_politics
                    : cat.slug === 'business'
                    ? t.nav_business
                    : cat.slug === 'technology'
                    ? t.nav_tech
                    : cat.slug === 'world'
                    ? t.nav_world
                    : cat.slug === 'sports'
                    ? t.nav_sports
                    : cat.slug === 'entertainment'
                    ? t.nav_entertainment
                    : cat.slug === 'lifestyle'
                    ? t.nav_lifestyle
                    : cat.slug === 'opinion' || cat.slug === 'metromat'
                    ? t.nav_opinion
                    : cat.slug === 'crime'
                    ? t.nav_crime
                    : cat.slug === 'social'
                    ? t.nav_social
                    : cat.slug === 'astrology'
                    ? t.nav_astrology
                    : cat.slug === 'religion'
                    ? t.nav_religion
                    : cat.name}
                </span>
                <ChevronRight className="w-4 h-4 text-ink-muted" />
              </a>
            ))}
          </div>

          {/* Special Destinations */}
          <div className="mt-6 pt-4 border-t border-border-subtle space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-2 px-2">
              {isHindi ? 'मल्टीमीडिया एवं विशेष' : 'Multimedia & Features'}
            </p>
            <a
              href="/videos"
              onClick={(e) => {
                e.preventDefault();
                onSelectCategory('videos');
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-sm font-medium text-ink hover:bg-surface-container hover:text-primary transition-colors"
            >
              <Video className="w-4 h-4 text-editorial-red" />
              <span>{t.nav_videos}</span>
            </a>
            <a
              href="/photos"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePhotos();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-sm font-medium text-ink hover:bg-surface-container hover:text-primary transition-colors"
            >
              <Camera className="w-4 h-4 text-secondary-gold" />
              <span>{t.nav_photos}</span>
            </a>
            <a
              href="/trending"
              onClick={(e) => {
                e.preventDefault();
                onNavigateTrending();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-sm font-medium text-ink hover:bg-surface-container hover:text-primary transition-colors"
            >
              <TrendingUp className="w-4 h-4 text-editorial-red" />
              <span>{t.nav_trending}</span>
            </a>
            <a
              href="/epaper"
              onClick={(e) => {
                e.preventDefault();
                onNavigateStatic('epaper');
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-sm font-medium text-ink hover:bg-surface-container hover:text-primary transition-colors"
            >
              <Newspaper className="w-4 h-4 text-primary" />
              <span>{t.epaper}</span>
            </a>
          </div>
        </div>

        {/* Drawer Footer / Policy links */}
        <div className="p-4 bg-canvas border-t border-border-subtle text-xs space-y-2">
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-ink-secondary">
            <a href="/about" onClick={(e) => { e.preventDefault(); onNavigateStatic('about'); onClose(); }} className="hover:underline">{isHindi ? 'हमारे बारे में' : 'About Us'}</a>
            <a href="/ethics" onClick={(e) => { e.preventDefault(); onNavigateStatic('ethics'); onClose(); }} className="hover:underline">{t.factCheckDesk}</a>
            <a href="/corrections" onClick={(e) => { e.preventDefault(); onNavigateStatic('corrections'); onClose(); }} className="hover:underline">{isHindi ? 'संशोधन नीति' : 'Corrections Policy'}</a>
            <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigateStatic('contact'); onClose(); }} className="hover:underline">{t.contactUs}</a>
          </div>
          <p className="text-[10px] text-ink-muted mt-2">
            {t.footerCopyright} {t.allRightsReserved}
          </p>
          <p className="text-[9px] text-ink-muted mt-0.5 font-mono">
            RNI: DEL HIN/2010/31544 • UDYAM-DL-02-0131551
          </p>
          <p className="text-[9px] text-ink-muted font-sans">
            Shiv Mandir Marg, Mandawali, Delhi - 110092
          </p>
        </div>
      </div>
    </div>
  );
};
