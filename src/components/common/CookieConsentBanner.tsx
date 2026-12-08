import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, Check, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export interface CookieConsentPreferences {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
  version: number;
}

export const COOKIE_CONSENT_STORAGE_KEY = 'np_cookie_consent_v1';
export const OPEN_COOKIE_SETTINGS_EVENT = 'np-open-cookie-settings';
export const COOKIE_CONSENT_UPDATED_EVENT = 'np-cookie-consent-updated';

export const getStoredCookieConsent = (): CookieConsentPreferences | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      advertising: Boolean(parsed.advertising),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      version: 1,
    };
  } catch {
    return null;
  }
};

export const openCookieSettingsModal = (): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
};

function applyConsentSignals(prefs: CookieConsentPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    const win = window as any;
    if (typeof win.gtag === 'function') {
      win.gtag('consent', 'update', {
        analytics_storage: prefs.analytics ? 'granted' : 'denied',
        ad_storage: prefs.advertising ? 'granted' : 'denied',
        ad_user_data: prefs.advertising ? 'granted' : 'denied',
        ad_personalization: prefs.advertising ? 'granted' : 'denied',
      });
    }
    win.adsbygoogle = win.adsbygoogle || [];
    win.adsbygoogle.requestNonPersonalizedAds = prefs.advertising ? 0 : 1;
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_UPDATED_EVENT, { detail: prefs }));
  } catch {}
}

interface CookieConsentBannerProps {
  onNavigateCookiePolicy?: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  onNavigateCookiePolicy,
}) => {
  const { isHindi } = useLanguage();
  const [showBanner, setShowBanner] = useState<boolean>(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState<boolean>(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState<boolean>(true);
  const [advertisingEnabled, setAdvertisingEnabled] = useState<boolean>(true);

  useEffect(() => {
    const saved = getStoredCookieConsent();
    if (!saved) {
      setShowBanner(true);
    } else {
      setAnalyticsEnabled(saved.analytics);
      setAdvertisingEnabled(saved.advertising);
      applyConsentSignals(saved);
    }

    const handleOpenSettings = () => {
      const latest = getStoredCookieConsent();
      if (latest) {
        setAnalyticsEnabled(latest.analytics);
        setAdvertisingEnabled(latest.advertising);
      }
      setIsPreferencesOpen(true);
    };

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    };
  }, []);

  useEffect(() => {
    if (!isPreferencesOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPreferencesOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreferencesOpen]);

  const persistConsent = (analytics: boolean, advertising: boolean) => {
    const prefs: CookieConsentPreferences = {
      essential: true,
      analytics,
      advertising,
      updatedAt: new Date().toISOString(),
      version: 1,
    };
    try {
      localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
    setAnalyticsEnabled(analytics);
    setAdvertisingEnabled(advertising);
    setShowBanner(false);
    setIsPreferencesOpen(false);
    applyConsentSignals(prefs);
  };

  const handleAcceptAll = () => persistConsent(true, true);
  const handleRejectNonEssential = () => persistConsent(false, false);
  const handleSavePreferences = () => persistConsent(analyticsEnabled, advertisingEnabled);

  return (
    <>
      {showBanner && !isPreferencesOpen && (
        <aside
          role="dialog"
          aria-live="polite"
          aria-label={isHindi ? 'कुकी सहमति सूचना' : 'Cookie Consent Notice'}
          className="fixed bottom-0 inset-x-0 z-[70] bg-surface-lowest border-t-2 border-primary shadow-2xl px-4 py-4 sm:py-5"
        >
          <div className="max-w-site mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3 max-w-3xl">
              <div className="w-9 h-9 rounded-sm bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Cookie className="w-5 h-5 text-secondary" />
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-serif font-bold text-sm text-ink">
                  {isHindi ? 'आपकी निजता एवं कुकी प्राथमिकताएं' : 'Your Privacy & Cookie Choices'}
                </p>
                <p className="text-ink-secondary leading-relaxed">
                  {isHindi
                    ? 'एनपी न्यूज़ मेट्रो आवश्यक साइट संचालन, भाषा चयन, एनालिटिक्स (Google Analytics) और प्रासंगिक विज्ञापन (Google AdSense) हेतु कुकीज़ का उपयोग करता है। आप सभी स्वीकार कर सकते हैं, गैर-आवश्यक अस्वीकार कर सकते हैं, या अपनी प्राथमिकताएं चुन सकते हैं।'
                    : 'NP News Metro uses cookies for essential site functions, language settings, performance analytics, and advertising (Google AdSense). You can accept all, reject non-essential cookies, or customize your preferences anytime.'}{' '}
                  <a
                    href="/cookie-policy"
                    onClick={(e) => {
                      if (onNavigateCookiePolicy) {
                        e.preventDefault();
                        onNavigateCookiePolicy();
                      }
                    }}
                    className="text-primary font-semibold underline hover:text-editorial-red"
                  >
                    {isHindi ? 'कुकी नीति पढ़ें' : 'Cookie Policy'}
                  </a>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPreferencesOpen(true)}
                className="px-3 py-2 rounded-sm border border-border-subtle bg-surface-container hover:bg-surface-high text-ink text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                <span>{isHindi ? 'प्राथमिकताएं प्रबंधित करें' : 'Cookie Settings'}</span>
              </button>

              <button
                type="button"
                onClick={handleRejectNonEssential}
                className="px-3.5 py-2 rounded-sm border border-border-strong bg-surface-lowest hover:bg-surface-container text-ink text-xs font-bold transition-colors cursor-pointer"
              >
                {isHindi ? 'गैर-आवश्यक अस्वीकार करें' : 'Reject Non-Essential'}
              </button>

              <button
                type="button"
                onClick={handleAcceptAll}
                className="px-4 py-2 rounded-sm bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-xs cursor-pointer"
              >
                {isHindi ? 'सभी स्वीकार करें' : 'Accept All'}
              </button>
            </div>
          </div>
        </aside>
      )}

      {isPreferencesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isHindi ? 'कुकी प्राथमिकताएं' : 'Cookie Preferences'}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-ink/70 backdrop-blur-xs"
            onClick={() => setIsPreferencesOpen(false)}
          />

          <div className="relative z-10 w-full max-w-lg bg-surface-lowest border border-border-subtle rounded-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between bg-canvas">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h2 className="font-serif text-lg font-bold text-ink">
                  {isHindi ? 'कुकी प्राथमिकता केंद्र' : 'Cookie Consent Preferences'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsPreferencesOpen(false)}
                aria-label={isHindi ? 'बंद करें' : 'Close'}
                className="p-1.5 rounded-sm text-ink-muted hover:text-ink hover:bg-surface-container transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-ink-secondary leading-relaxed">
                {isHindi
                  ? 'नीचे दी गई श्रेणियों के लिए अपनी कुकी सहमति प्रबंधित करें। अनिवार्य कुकीज़ साइट की सुरक्षा और बुनियादी कार्यक्षमता के लिए हमेशा सक्रिय रहती हैं।'
                  : 'Manage your privacy preferences below. Essential cookies remain active so navigation, security, and language selection function properly.'}
              </p>

              {/* Category 1: Essential */}
              <div className="p-3.5 rounded-sm border border-border-subtle bg-surface-container/60 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-ink text-sm">
                    {isHindi ? '१. अनिवार्य कुकीज़ (Essential)' : '1. Essential Cookies'}
                  </div>
                  <p className="text-ink-secondary leading-snug">
                    {isHindi
                      ? 'पृष्ठ नेविगेशन, भाषा चयन (EN/HI), बुकमार्क और सुरक्षा के लिए आवश्यक।'
                      : 'Required for core page navigation, security, language preference, and saved reading lists.'}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-sm bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase shrink-0">
                  {isHindi ? 'सदैव सक्रिय' : 'Always Active'}
                </span>
              </div>

              {/* Category 2: Analytics */}
              <label className="p-3.5 rounded-sm border border-border-subtle bg-surface-lowest flex items-start justify-between gap-4 cursor-pointer hover:border-primary/40 transition-colors">
                <div className="space-y-1">
                  <div className="font-bold text-ink text-sm">
                    {isHindi ? '२. एनालिटिक्स एवं प्रदर्शन (Analytics)' : '2. Analytics & Performance'}
                  </div>
                  <p className="text-ink-secondary leading-snug">
                    {isHindi
                      ? 'पाठक पठनीयता और साइट गति को मापने हेतु Google Analytics का समेकित डेटा।'
                      : 'Aggregated telemetry via Google Analytics to understand readership and improve site performance.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-primary cursor-pointer shrink-0"
                />
              </label>

              {/* Category 3: Advertising */}
              <label className="p-3.5 rounded-sm border border-border-subtle bg-surface-lowest flex items-start justify-between gap-4 cursor-pointer hover:border-primary/40 transition-colors">
                <div className="space-y-1">
                  <div className="font-bold text-ink text-sm">
                    {isHindi ? '३. विज्ञापन एवं वैयक्तिकरण (Advertising)' : '3. Advertising & Personalization'}
                  </div>
                  <p className="text-ink-secondary leading-snug">
                    {isHindi
                      ? 'Google AdSense और विज्ञापन साझेदारों द्वारा प्रासंगिक विज्ञापन दिखाने हेतु उपयोग की जाती हैं।'
                      : 'Used by Google AdSense and commercial partners to deliver relevant advertising or non-personalized alternatives.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={advertisingEnabled}
                  onChange={(e) => setAdvertisingEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-primary cursor-pointer shrink-0"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-border-subtle bg-canvas flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRejectNonEssential}
                className="px-3 py-2 rounded-sm border border-border-strong bg-surface-lowest hover:bg-surface-container text-ink text-xs font-semibold transition-colors cursor-pointer"
              >
                {isHindi ? 'गैर-आवश्यक अस्वीकार करें' : 'Reject Non-Essential'}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSavePreferences}
                  className="px-3.5 py-2 rounded-sm border border-primary text-primary hover:bg-primary/5 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'प्राथमिकताएं सहेजें' : 'Save Preferences'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="px-4 py-2 rounded-sm bg-primary hover:bg-primary-container text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {isHindi ? 'सभी स्वीकार करें' : 'Accept All'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
