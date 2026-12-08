import React, { useState, useEffect, useRef } from 'react';
import { Menu, Search, Bookmark, Sparkles, X, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { WpPost } from '../../types/wordpress';
import { getLocalizedPost } from '../../data/mockWpData';
import { getBookmarkedPosts, removeBookmarkedPost, BOOKMARKS_UPDATED_EVENT } from '../../utils/newsStorage';

interface MainHeaderProps {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onOpenNewsletter: () => void;
  onNavigateHome: () => void;
  onOpenAdmin?: () => void;
  onSelectPost?: (post: WpPost) => void;
  savedArticlesCount?: number;
}

export const MainHeader: React.FC<MainHeaderProps> = ({
  onOpenMenu,
  onOpenSearch,
  onOpenNewsletter,
  onNavigateHome,
  onSelectPost,
  savedArticlesCount,
}) => {
  const { t, isHindi, language } = useLanguage();
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<WpPost[]>(() => getBookmarkedPosts());
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncBookmarks = () => {
      setBookmarks(getBookmarkedPosts());
    };
    window.addEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
    window.addEventListener('storage', syncBookmarks);
    return () => {
      window.removeEventListener(BOOKMARKS_UPDATED_EVENT, syncBookmarks);
      window.removeEventListener('storage', syncBookmarks);
    };
  }, []);

  useEffect(() => {
    if (!bookmarksOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setBookmarksOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBookmarksOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [bookmarksOpen]);

  const activeCount = savedArticlesCount !== undefined ? savedArticlesCount : bookmarks.length;

  return (
    <header className="bg-canvas border-b border-border-subtle py-2.5 sm:py-3.5 px-3 sm:px-4 relative z-40">
      <div className="max-w-site mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Navigation Drawer Trigger & Quick Links */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open Navigation Menu"
            className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-sm border border-border-subtle hover:bg-surface-lowest hover:border-primary transition-all text-[11px] sm:text-xs font-semibold text-ink uppercase tracking-wider shadow-subtle cursor-pointer"
          >
            <Menu className="w-4 h-4 text-primary" />
            <span className="hidden xs:inline sm:inline">{t.sections}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-sm bg-surface-lowest border border-border-subtle hover:border-primary text-ink-muted text-xs transition-colors w-44 lg:w-56 cursor-pointer"
            aria-label="Search stories, topics, authors"
          >
            <Search className="w-3.5 h-3.5 text-ink-muted" />
            <span className="truncate">{t.searchPlaceholder}</span>
            <kbd className="hidden lg:inline-block ml-auto text-[10px] bg-surface-container px-1.5 py-0.5 rounded text-ink-secondary border border-border-subtle font-mono">
              /
            </kbd>
          </button>
        </div>

        {/* Center: NP News Metro Master Brand Header */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="text-center flex-1 max-w-2xl cursor-pointer flex items-center justify-center px-1 sm:px-2 min-w-0"
        >
          <div className="inline-flex flex-col items-center group py-0.5 max-w-full">
            <img
              src="/logo.png"
              alt="NP NEWS METRO — Real News. Real Impact."
              className="h-9 xs:h-11 sm:h-14 md:h-16 lg:h-18 w-auto max-w-[170px] xs:max-w-[220px] sm:max-w-none object-contain transition-transform group-hover:scale-[1.01]"
            />
          </div>
        </a>

        {/* Right: Actions (Search Mobile, Saved Bookmarks Popover, Newsletter CTA) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search"
            className="md:hidden p-1.5 sm:p-2 rounded-sm border border-border-subtle text-ink hover:bg-surface-lowest hover:border-primary transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
          </button>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setBookmarksOpen((prev) => !prev)}
              aria-label={isHindi ? 'सहेजे गए समाचार' : 'Saved Stories'}
              aria-expanded={bookmarksOpen}
              className="flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 rounded-sm border border-border-subtle hover:bg-surface-lowest text-xs font-medium text-ink transition-colors cursor-pointer"
              title={isHindi ? 'सहेजे गए लेख' : 'Saved Reading List'}
            >
              <Bookmark className={`w-3.5 h-3.5 text-secondary-gold ${activeCount > 0 ? 'fill-current' : ''}`} />
              <span className="hidden md:inline">{t.saved}</span>
              {activeCount > 0 && (
                <span className="bg-primary text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                  {activeCount}
                </span>
              )}
            </button>

            {bookmarksOpen && (
              <div
                role="dialog"
                aria-label={isHindi ? 'सहेजे गए समाचारों की सूची' : 'Saved Reading List'}
                className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-surface-lowest border border-border-subtle rounded-md shadow-2xl z-50 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-border-subtle bg-canvas flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-secondary-gold fill-current" />
                    <span className="font-serif font-bold text-sm text-ink">
                      {isHindi ? `सहेजे गए लेख (${bookmarks.length})` : `Saved Stories (${bookmarks.length})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBookmarksOpen(false)}
                    aria-label={isHindi ? 'बंद करें' : 'Close'}
                    className="p-1 rounded text-ink-muted hover:text-ink hover:bg-surface-container cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {bookmarks.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <Bookmark className="w-7 h-7 text-ink-muted/60 mx-auto" />
                    <p className="text-xs font-semibold text-ink">
                      {isHindi ? 'अभी कोई लेख सहेजा नहीं गया है' : 'No saved stories yet'}
                    </p>
                    <p className="text-[11px] text-ink-muted leading-relaxed">
                      {isHindi
                        ? 'बाद में पढ़ने के लिए किसी भी समाचार पृष्ठ पर बुकमार्क आइकन दबाएं।'
                        : 'Tap the bookmark icon on any article to save it to your reading list.'}
                    </p>
                  </div>
                ) : (
                  <ul className="max-h-80 overflow-y-auto divide-y divide-border-subtle">
                    {bookmarks.map((item) => {
                      const loc = getLocalizedPost(item, language);
                      const href = `/${item.category || 'india'}/${item.slug}`;
                      return (
                        <li key={item.id || item.slug} className="p-3 hover:bg-surface-container/60 transition-colors flex items-start justify-between gap-2.5">
                          <a
                            href={href}
                            onClick={(e) => {
                              if (onSelectPost) {
                                e.preventDefault();
                                onSelectPost(item);
                              }
                              setBookmarksOpen(false);
                            }}
                            className="flex-1 min-w-0 group"
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                              {loc.category || item.category}
                            </span>
                            <span className="font-serif text-xs font-bold text-ink group-hover:text-primary line-clamp-2 leading-snug">
                              {loc.title}
                            </span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setBookmarks(removeBookmarkedPost(item.id || item.slug))}
                            aria-label={isHindi ? 'सूची से हटाएं' : 'Remove bookmark'}
                            title={isHindi ? 'हटाएं' : 'Remove'}
                            className="p-1.5 rounded text-ink-muted hover:text-editorial-red hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNewsletter}
            className="bg-primary hover:bg-primary-container text-white px-2.5 sm:px-4 py-1.5 rounded-sm text-[11px] sm:text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-1.5 shadow-subtle cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-secondary-gold hidden xs:inline" />
            <span>{t.subscribe}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
