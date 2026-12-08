import React, { useState, useEffect, useRef } from 'react';
import { ExternalLink, Info, Phone } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { 
  getAdPlacement, 
  trackAdImpression, 
  trackAdClick, 
  ActiveAdPlacement, 
  getAdSenseSettings, 
  AdSenseSettings,
  isZoneVisible,
  isValidAdSenseSlotId
} from '../../services/adService';
import { DEFAULT_FALLBACK_IMAGE } from '../../utils/imageFallback';

export interface AdSlotProps {
  zone: 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7' | 'A8' | string;
  className?: string;
  variant?: 'banner' | 'card' | 'sidebar' | 'inline';
  onUnavailable?: () => void;
  placement?: ActiveAdPlacement | null;
}

export const AdSlot: React.FC<AdSlotProps> = ({
  zone,
  className = '',
  variant,
  onUnavailable,
  placement: preloadedPlacement,
}) => {
  const { isHindi } = useLanguage();
  const [directAd, setDirectAd] = useState<ActiveAdPlacement | null>(preloadedPlacement || null);
  const [isLoading, setIsLoading] = useState<boolean>(!preloadedPlacement);
  const [adSenseSettings, setAdSenseSettings] = useState<AdSenseSettings>(getAdSenseSettings());
  const [adSenseFailed, setAdSenseFailed] = useState<boolean>(false);
  const insRef = useRef<HTMLModElement | null>(null);

  // Sync preloaded placement if passed or updated
  useEffect(() => {
    if (preloadedPlacement) {
      setDirectAd(preloadedPlacement);
      setIsLoading(false);
    }
  }, [preloadedPlacement]);

  const fetchPlacement = () => {
    if (!preloadedPlacement) {
      setIsLoading(true);
    }
    getAdPlacement(zone)
      .then((placement) => {
        setDirectAd(placement);
        setIsLoading(false);
        if (placement && !(placement as any).isExplicitlyDisabled) {
          trackAdImpression(placement.campaignId, placement.placementId);
        }
      })
      .catch(() => {
        setIsLoading(false);
      });
    setAdSenseSettings(getAdSenseSettings());
  };

  useEffect(() => {
    if (!preloadedPlacement) {
      fetchPlacement();
    } else {
      setIsLoading(false);
    }

    // Listen for real-time ad updates from Admin panel or other tabs
    const handleUpdate = () => {
      fetchPlacement();
      setAdSenseFailed(false);
    };

    window.addEventListener('np_ads_updated', handleUpdate);

    // Periodic live synchronization for active readers (5m fallback, disabled for crawlers/headless)
    const isBot = typeof navigator !== 'undefined' && (/bot|crawler|spider|headless|ahrefs|semrush|lighthouse/i.test(navigator.userAgent) || navigator.webdriver);
    let pollInterval = null;
    if (!isBot) {
      pollInterval = setInterval(() => {
        if (typeof document !== 'undefined' && !document.hidden) {
          fetchPlacement();
        }
      }, 5 * 60 * 1000);
    }

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      window.removeEventListener('np_ads_updated', handleUpdate);
    };
  }, [zone, Boolean(preloadedPlacement)]);

  // Check if slot was explicitly closed/disabled in database or admin
  const isExplicitlyDisabled = Boolean((directAd as any)?.isExplicitlyDisabled) || !isZoneVisible(zone);
  const hasDirectCreative = Boolean(
    directAd &&
    !(directAd as any)?.isExplicitlyDisabled &&
    (
      (directAd.mediaUrl && directAd.mediaUrl.trim() !== '') ||
      (directAd.creativeText && directAd.creativeText.trim() !== '') ||
      (directAd.advertiserName && directAd.advertiserName.trim() !== '')
    )
  );

  // Determine AdSense vs Direct priority
  // Only allow manual AdSense <ins> rendering when BOTH a valid ca-pub clientId AND a verified non-placeholder slotId exist
  const zoneConfig = adSenseSettings.zones[zone];
  const isAdSenseGloballyEnabled = adSenseSettings.enabled;
  const hasValidClientId = /^ca-pub-\d{16}$/.test((adSenseSettings.clientId || '').trim());
  const hasRealSlotId = isValidAdSenseSlotId(zoneConfig?.slotId);
  const isAdSenseZoneEnabled = zoneConfig ? zoneConfig.enabled : false;
  const canShowAdSense =
    !isExplicitlyDisabled &&
    isAdSenseGloballyEnabled &&
    isAdSenseZoneEnabled &&
    hasValidClientId &&
    hasRealSlotId &&
    !adSenseFailed;

  let shouldShowAdSense = false;
  if (!isExplicitlyDisabled) {
    if (adSenseSettings.priority === 'adsense_only') {
      shouldShowAdSense = canShowAdSense;
    } else if (adSenseSettings.priority === 'adsense_first') {
      shouldShowAdSense = canShowAdSense;
    } else if (adSenseSettings.priority === 'direct_only') {
      shouldShowAdSense = false;
    } else {
      // direct_first (default recommended): only show AdSense if no direct ad exists and slot is not disabled
      shouldShowAdSense = !hasDirectCreative && canShowAdSense;
    }
  }

  // Google AdSense Push Effect with React 18 Double-Push Protection & Consent Awareness
  useEffect(() => {
    if (shouldShowAdSense && insRef.current) {
      const insEl = insRef.current;
      const status = insEl.getAttribute('data-adsbygoogle-status');
      if (!status) {
        try {
          // Respect saved advertising cookie consent if present
          try {
            const rawConsent = localStorage.getItem('np_cookie_consent_v1');
            if (rawConsent) {
              const parsed = JSON.parse(rawConsent);
              if (parsed && parsed.advertising === false) {
                ((window as any).adsbygoogle = (window as any).adsbygoogle || []).requestNonPersonalizedAds = 1;
              }
            }
          } catch {}
          ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
        } catch (err) {
          console.warn('[AdSense] Push notice for zone', zone, err);
          setAdSenseFailed(true);
        }
      }

      // Immediately collapse if Google marks the unit unfilled
      let observer: MutationObserver | null = null;
      if (typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver(() => {
          if (insEl.getAttribute('data-ad-status') === 'unfilled') {
            setAdSenseFailed(true);
          }
        });
        observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });
      }

      // Fallback monitor: if AdSense is blocked by ad-blocker or unfilled after 2.5s, collapse cleanly
      const timer = setTimeout(() => {
        const isUnfilled = insEl.getAttribute('data-ad-status') === 'unfilled';
        const hasChildren = insEl.children.length > 0;
        if (isUnfilled || (!hasChildren && !(window as any).adsbygoogle)) {
          setAdSenseFailed(true);
        }
      }, 2500);

      return () => {
        clearTimeout(timer);
        observer?.disconnect();
      };
    }
  }, [shouldShowAdSense, zone]);

  // Notify parent grid/layout ONLY when loading has completed and no active ad exists
  useEffect(() => {
    if (!isLoading) {
      if (isExplicitlyDisabled || (!shouldShowAdSense && !hasDirectCreative)) {
        onUnavailable?.();
      }
    }
  }, [isLoading, isExplicitlyDisabled, shouldShowAdSense, hasDirectCreative, onUnavailable]);

  // While loading initial ad data, return null
  if (isLoading) {
    return null;
  }

  // Strictly enforce: if slot is explicitly disabled or no active ad exists, collapse completely!
  if (isExplicitlyDisabled) {
    return null;
  }

  // Strictly enforce: if no AdSense and no active direct ad placement, return null (zero empty boxes!)
  if (!shouldShowAdSense && !hasDirectCreative) {
    return null;
  }

  const advertiserName = directAd ? directAd.advertiserName : 'Sponsored Partner';
  const creativeText = directAd ? directAd.creativeText : '';
  const ctaUrl = directAd ? directAd.destinationUrl : '#';
  const mediaUrl = directAd?.mediaUrl;
  const altText = directAd?.altText || advertiserName;
  const ctaText = directAd?.ctaText;

  // Check if creativeText is distinct and not just repeating the advertiser/brand name
  const isDuplicateBrand = (): boolean => {
    if (!creativeText || !creativeText.trim()) return true;
    const normAdv = advertiserName.trim().toLowerCase();
    const normCr = creativeText.trim().toLowerCase();
    if (normAdv === normCr) return true;

    // Clean non-alphanumeric chars (including unicode devanagari letters and numbers)
    const cleanAdv = normAdv.replace(/[^\p{L}\p{N}]/gu, '');
    const cleanCr = normCr.replace(/[^\p{L}\p{N}]/gu, '');
    if (!cleanCr || cleanCr === cleanAdv) return true;

    // If one contains the other and length difference is very small (e.g. omitting "LLP" or "Pvt Ltd")
    if (cleanAdv.includes(cleanCr) && cleanAdv.length - cleanCr.length < 5) return true;
    if (cleanCr.includes(cleanAdv) && cleanCr.length - cleanAdv.length < 5) return true;

    return false;
  };
  const hasDistinctDescription = !isDuplicateBrand();

  const isPhoneCta = typeof ctaUrl === 'string' && ctaUrl.startsWith('tel:');
  const isExternalLink = typeof ctaUrl === 'string' && ctaUrl.startsWith('http');
  const hasCtaUrl = Boolean(ctaUrl && ctaUrl !== '#' && ctaUrl.trim() !== '');
  const hasCustomLabel = Boolean(ctaText && ctaText.trim() !== '');

  // Only show CTA button if user explicitly configured button text and there is a destination link or phone
  const shouldShowButton = Boolean(hasCustomLabel && hasCtaUrl);
  const resolvedButtonLabel = hasCustomLabel 
    ? ctaText!.trim() 
    : (isPhoneCta ? (isHindi ? 'कॉल करें' : 'Call Now') : (isHindi ? 'और जानें' : 'Learn More'));

  const handleClick = (e: React.MouseEvent) => {
    if (directAd) {
      trackAdClick(directAd.campaignId, directAd.placementId);
    }
    if (!ctaUrl || ctaUrl === '#') {
      e.preventDefault();
    }
  };

  /* ======================================================================
     CASE 1: Render Google AdSense Unit
     ====================================================================== */
  if (shouldShowAdSense && zoneConfig && isValidAdSenseSlotId(zoneConfig.slotId)) {
    const isCard = variant === 'card' || variant === 'sidebar';
    return (
      <div
        className={`bg-white dark:bg-surface-lowest border border-border-subtle rounded-md p-3 sm:p-4 shadow-xs transition-all ${
          isCard ? 'h-full flex flex-col justify-between' : 'w-full max-w-[970px] mx-auto'
        } ${className}`}
        data-slot={zone}
        data-provider="adsense"
      >
        <div className="flex items-center justify-between text-[10px] sm:text-xs uppercase font-bold text-ink-muted tracking-wider pb-2 border-b border-border-subtle mb-2.5">
          <span className="text-secondary-gold font-sans font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary-gold inline-block"></span>
            {isHindi ? 'प्रायोजित साझेदार' : 'SPONSORED PARTNER'}
          </span>
          <span className="flex items-center gap-1 text-ink-muted/70 font-mono text-[10px] sm:text-[11px] font-semibold">
            <Info className="w-3.5 h-3.5" />
            <span>{isHindi ? 'विज्ञापन' : 'AD'}</span>
          </span>
        </div>

        <div className="w-full flex-1 flex items-center justify-center overflow-hidden">
          <ins
            ref={insRef}
            className="adsbygoogle block w-full text-center"
            style={{ display: 'block' }}
            data-ad-client={adSenseSettings.clientId}
            data-ad-slot={zoneConfig.slotId}
            data-ad-format={zoneConfig.format || (isCard ? 'rectangle' : 'auto')}
            data-full-width-responsive="true"
            data-ad-test={adSenseSettings.testMode ? 'on' : undefined}
          />
        </div>
      </div>
    );
  }

  /* ======================================================================
     CASE 2: Card Layout for 4-in-a-row multi-slot ad strips & grid cards
     ====================================================================== */
  if (variant === 'card') {
    return (
      <div
        className={`bg-white dark:bg-surface-lowest border border-border-subtle hover:border-primary/50 rounded-md p-3 sm:p-4 shadow-xs hover:shadow-subtle transition-all duration-200 flex flex-col justify-between group ${className}`}
        data-slot={zone}
        aria-label={`Sponsored: ${advertiserName}`}
      >
        <div className="flex-1 flex flex-col">
          {/* Compliant Ad Header */}
          <div className="flex items-center justify-between text-[9px] sm:text-[10px] lg:text-xs uppercase font-bold text-ink-muted tracking-wider pb-2 border-b border-border-subtle mb-2.5 flex-shrink-0">
            <span className="text-secondary-gold font-sans font-bold flex items-center gap-1 sm:gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary-gold inline-block flex-shrink-0"></span>
              <span className="truncate">{isHindi ? 'प्रायोजित साझेदार' : 'SPONSORED PARTNER'}</span>
            </span>
            <span className="flex items-center gap-1 text-ink-muted/70 font-mono text-[9px] sm:text-[10px] lg:text-[11px] font-semibold flex-shrink-0">
              <Info className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>{isHindi ? 'विज्ञापन' : 'AD'}</span>
            </span>
          </div>

          {/* Dynamic Creative Container: Sizes dynamically to the image's natural dimensions with zero extra space or grey letterboxing */}
          <div className="w-full overflow-hidden rounded-xs group/media">
            {mediaUrl ? (
              <a
                href={ctaUrl}
                target={isExternalLink ? '_blank' : undefined}
                rel={isExternalLink ? 'noopener noreferrer' : undefined}
                onClick={handleClick}
                className="w-full block"
                title={advertiserName}
              >
                <img
                  src={mediaUrl}
                  alt={altText}
                  className="w-full h-auto block rounded-xs transition-transform duration-300 group-hover/media:scale-[1.01]"
                  loading="lazy"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.src !== DEFAULT_FALLBACK_IMAGE) {
                      target.src = DEFAULT_FALLBACK_IMAGE;
                    }
                  }}
                />
              </a>
            ) : (
              <div className="w-full min-h-[140px] p-4 bg-gradient-to-br from-primary/5 via-surface-container to-secondary-gold/10 rounded-xs flex flex-col items-center justify-center text-center">
                <div className="w-8 h-8 rounded-full bg-secondary-gold/20 flex items-center justify-center mb-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary-gold inline-block"></span>
                </div>
                <span className="font-serif font-bold text-xs sm:text-sm text-primary uppercase tracking-wider line-clamp-2">
                  {advertiserName}
                </span>
                <span className="text-[10px] sm:text-[11px] text-ink-muted mt-1 font-sans">Official Partner Initiative</span>
              </div>
            )}
          </div>

          {/* Content Details: Only shown for text-only ads (no banner image) */}
          {!mediaUrl && (
            <div className="space-y-1 mb-2.5">
              <h4 className="font-sans font-bold text-xs sm:text-sm lg:text-[15px] text-ink block leading-snug hover:text-primary transition-colors">
                {advertiserName}
              </h4>
              {hasDistinctDescription && (
                <p className="font-serif text-[11px] sm:text-xs text-ink-secondary leading-relaxed line-clamp-2 mt-0.5">
                  {creativeText}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Action Button Area: Displayed only if custom label or valid CTA url is set */}
        {shouldShowButton && (
          <div className="mt-auto pt-2 border-t border-border-subtle/50 flex-shrink-0">
            <a
              href={ctaUrl}
              target={isExternalLink ? '_blank' : undefined}
              rel={isExternalLink ? 'noopener noreferrer' : undefined}
              onClick={handleClick}
              className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 sm:py-2 px-3 bg-primary hover:bg-primary-container text-white text-[10px] sm:text-xs font-bold uppercase tracking-wider rounded-xs shadow-2xs transition-colors cursor-pointer"
            >
              {isPhoneCta ? (
                <>
                  <Phone className="w-3.5 h-3.5 text-secondary-gold" />
                  <span>{resolvedButtonLabel}</span>
                </>
              ) : (
                <>
                  <span>{resolvedButtonLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </>
              )}
            </a>
          </div>
        )}
      </div>
    );
  }

  /* ======================================================================
     CASE 3: Sidebar Vertical Poster (A3 / variant='sidebar')
     ====================================================================== */
  if (variant === 'sidebar' || (!variant && zone === 'A3')) {
    return (
      <aside
        className={`my-3 sm:my-4 bg-white dark:bg-surface-lowest border border-border-subtle rounded-md p-3.5 sm:p-5 shadow-xs hover:border-primary/40 transition-all ${className}`}
        data-slot={zone}
        aria-label="Sponsored Partner"
      >
        <div className="flex items-center justify-between text-[10px] sm:text-xs uppercase font-bold text-ink-muted tracking-wider pb-2 border-b border-border-subtle mb-3">
          <span className="text-secondary-gold font-sans font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary-gold inline-block"></span>
            {isHindi ? 'प्रायोजित साझेदार' : 'SPONSORED PARTNER'}
          </span>
          <span className="flex items-center gap-1 text-ink-muted/70 font-mono text-[10px] sm:text-[11px] font-semibold">
            <Info className="w-3.5 h-3.5" />
            <span>{isHindi ? 'विज्ञापन' : 'AD'}</span>
          </span>
        </div>

        <div className="space-y-3">
          {mediaUrl && (
            <a
              href={ctaUrl}
              target={isExternalLink ? '_blank' : undefined}
              rel={isExternalLink ? 'noopener noreferrer' : undefined}
              onClick={handleClick}
              className="w-full flex items-center justify-center overflow-hidden rounded-xs group"
              title={advertiserName}
            >
              <img
                src={mediaUrl}
                alt={altText}
                className="w-full h-auto max-h-[460px] sm:max-h-[520px] lg:max-h-[580px] object-contain block mx-auto transition-transform duration-300 group-hover:scale-[1.01]"
                loading="lazy"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.src !== DEFAULT_FALLBACK_IMAGE) {
                    target.src = DEFAULT_FALLBACK_IMAGE;
                  }
                }}
              />
            </a>
          )}

          {!mediaUrl && (
            <div className="space-y-1">
              <h4 className="font-sans font-bold text-sm sm:text-base text-ink block leading-snug">
                {advertiserName}
              </h4>
              {hasDistinctDescription && (
                <p className="font-serif text-xs sm:text-[13px] text-ink-secondary leading-relaxed">
                  {creativeText}
                </p>
              )}
            </div>
          )}

          {shouldShowButton && (
            <a
              href={ctaUrl}
              target={isExternalLink ? '_blank' : undefined}
              rel={isExternalLink ? 'noopener noreferrer' : undefined}
              onClick={handleClick}
              className="inline-flex items-center justify-center gap-1.5 w-full mt-2.5 py-2 px-3.5 bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider rounded-xs shadow-2xs transition-colors cursor-pointer"
            >
              {isPhoneCta ? (
                <>
                  <Phone className="w-3.5 h-3.5 text-secondary-gold" />
                  <span>{resolvedButtonLabel}</span>
                </>
              ) : (
                <>
                  <span>{resolvedButtonLabel}</span>
                  <ExternalLink className="w-3 h-3" />
                </>
              )}
            </a>
          )}
        </div>
      </aside>
    );
  }

  /* ======================================================================
     CASE 4: In-Article Native Placement (A4 / variant='inline')
     ====================================================================== */
  if (variant === 'inline' || (!variant && zone === 'A4' && mediaUrl)) {
    return (
      <div
        className={`my-6 bg-white dark:bg-surface-lowest border border-border-subtle rounded-md p-4 sm:p-5 shadow-xs hover:border-primary/40 transition-all max-w-[820px] mx-auto ${className}`}
        data-slot={zone}
      >
        <div className="flex items-center justify-between text-[10px] sm:text-xs uppercase font-bold text-ink-muted tracking-wider pb-2.5 border-b border-border-subtle mb-3">
          <span className="text-secondary-gold font-sans font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary-gold inline-block"></span>
            {isHindi ? 'प्रायोजित साझेदार' : 'SPONSORED PARTNER'}
          </span>
          <span className="flex items-center gap-1 text-ink-muted/70 font-mono text-[10px] sm:text-[11px] font-semibold">
            <Info className="w-3.5 h-3.5" />
            <span>{isHindi ? 'विज्ञापन' : 'AD'}</span>
          </span>
        </div>

        {mediaUrl ? (
          <div className="w-full flex flex-col items-center justify-center">
            <a
              href={ctaUrl}
              target={isExternalLink ? '_blank' : undefined}
              rel={isExternalLink ? 'noopener noreferrer' : undefined}
              onClick={handleClick}
              className="w-full max-w-[640px] flex items-center justify-center overflow-hidden rounded-xs group"
              title={advertiserName}
            >
              <img
                src={mediaUrl}
                alt={altText}
                className="w-full h-auto max-h-[380px] sm:max-h-[440px] object-contain block mx-auto transition-transform duration-300 group-hover:scale-[1.01]"
                loading="lazy"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.src !== DEFAULT_FALLBACK_IMAGE) {
                    target.src = DEFAULT_FALLBACK_IMAGE;
                  }
                }}
              />
            </a>

            {shouldShowButton && (
              <a
                href={ctaUrl}
                target={isExternalLink ? '_blank' : undefined}
                rel={isExternalLink ? 'noopener noreferrer' : undefined}
                onClick={handleClick}
                className="inline-flex items-center justify-center gap-1.5 mt-3 py-2 px-5 bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider rounded-xs shadow-2xs transition-colors cursor-pointer"
              >
                {isPhoneCta ? (
                  <>
                    <Phone className="w-3.5 h-3.5 text-secondary-gold" />
                    <span>{resolvedButtonLabel}</span>
                  </>
                ) : (
                  <>
                    <span>{resolvedButtonLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </>
                )}
              </a>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
            <div className="space-y-1 text-center sm:text-left">
              <h4 className="font-sans font-bold text-sm sm:text-base text-ink block">
                {advertiserName}
              </h4>
              {hasDistinctDescription && (
                <p className="font-serif text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  {creativeText}
                </p>
              )}
            </div>

            {shouldShowButton && (
              <a
                href={ctaUrl}
                target={isExternalLink ? '_blank' : undefined}
                rel={isExternalLink ? 'noopener noreferrer' : undefined}
                onClick={handleClick}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-4 bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider rounded-xs shadow-2xs transition-colors cursor-pointer shrink-0"
              >
                {isPhoneCta ? (
                  <>
                    <Phone className="w-3.5 h-3.5 text-secondary-gold" />
                    <span>{resolvedButtonLabel}</span>
                  </>
                ) : (
                  <>
                    <span>{resolvedButtonLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </>
                )}
              </a>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ======================================================================
     CASE 5: Horizontal Banner Ad Layout (A1, A2, A5, A6, A7, or text fallback)
     ====================================================================== */
  return (
    <div
      className={`my-2 sm:my-3 flex flex-col items-center justify-center w-full ${className}`}
      data-slot={zone}
    >
      <div
        className="w-full bg-white dark:bg-surface-lowest border border-border-subtle rounded-md p-2.5 sm:p-3 flex flex-col items-center justify-between gap-2.5 text-center sm:text-left transition-all hover:border-primary/40 shadow-xs max-w-[970px]"
      >
        {mediaUrl ? (
          <div className="w-full flex flex-col items-center">
            <div className="w-full flex items-center justify-between text-[9px] sm:text-[10px] uppercase font-bold text-ink-muted tracking-wider pb-1.5 border-b border-border-subtle mb-2">
              <span className="text-secondary-gold font-sans font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary-gold inline-block"></span>
                <span>{isHindi ? 'प्रायोजित साझेदार' : 'SPONSORED PARTNER'}</span>
              </span>
              <span className="flex items-center gap-1 text-ink-muted/70 font-mono text-[9px] sm:text-[10px]">
                <Info className="w-3 h-3" />
                <span>{isHindi ? 'विज्ञापन' : 'AD'}</span>
              </span>
            </div>
            <a
              href={ctaUrl}
              target={isExternalLink ? '_blank' : undefined}
              rel={isExternalLink ? 'noopener noreferrer' : undefined}
              onClick={handleClick}
              className="w-full flex items-center justify-center overflow-hidden rounded-xs group"
              title={advertiserName}
            >
              <img
                src={mediaUrl}
                alt={altText}
                className="w-full h-auto max-h-[140px] sm:max-h-[180px] md:max-h-[220px] object-contain block mx-auto transition-transform duration-300 group-hover:scale-[1.01]"
                loading="lazy"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.src !== DEFAULT_FALLBACK_IMAGE) {
                    target.src = DEFAULT_FALLBACK_IMAGE;
                  }
                }}
              />
            </a>
            {shouldShowButton && (
              <a
                href={ctaUrl}
                target={isExternalLink ? '_blank' : undefined}
                rel={isExternalLink ? 'noopener noreferrer' : undefined}
                onClick={handleClick}
                className="mt-2 bg-primary hover:bg-primary-container text-white px-3 py-1.5 rounded-xs text-xs font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
              >
                {isPhoneCta ? (
                  <>
                    <Phone className="w-3 h-3" />
                    <span>{resolvedButtonLabel}</span>
                  </>
                ) : (
                  <>
                    <span>{resolvedButtonLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </>
                )}
              </a>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 flex-wrap sm:flex-nowrap">
              <span className="text-[10px] uppercase font-bold text-secondary-gold bg-secondary-gold/10 px-2 py-0.5 rounded-xs tracking-wider flex-shrink-0">
                {isHindi ? 'प्रायोजित' : 'SPONSORED'}
              </span>
              <div className="min-w-0 text-left">
                <span className="text-xs font-bold text-primary mr-1.5 inline">
                  {advertiserName}{hasDistinctDescription ? ':' : ''}
                </span>
                {hasDistinctDescription && (
                  <span className="text-xs sm:text-sm font-serif font-bold text-ink leading-tight">
                    {creativeText}
                  </span>
                )}
              </div>
            </div>

            {shouldShowButton && (
              <a
                href={ctaUrl}
                target={isExternalLink ? '_blank' : undefined}
                rel={isExternalLink ? 'noopener noreferrer' : undefined}
                onClick={handleClick}
                className="bg-primary hover:bg-primary-container text-white px-3 py-1.5 rounded-xs text-xs font-bold uppercase tracking-wider flex-shrink-0 flex items-center gap-1 transition-colors"
              >
                {isPhoneCta ? (
                  <>
                    <Phone className="w-3 h-3" />
                    <span>{resolvedButtonLabel}</span>
                  </>
                ) : (
                  <>
                    <span>{resolvedButtonLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </>
                )}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
