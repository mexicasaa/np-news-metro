import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldCheck, Award, Mail, Phone, Send, CheckCircle2, 
  FileText, Users, DollarSign, AlertCircle, Building, Globe, 
  ExternalLink, Rss, Scale, Lock, AlertTriangle, 
  CheckCircle, ChevronRight, Copy, Check, ArrowRight, Newspaper,
  Search, Printer, SlidersHorizontal, Loader2
} from 'lucide-react';
import { WpPost } from '../types/wordpress';
import { mockCategories, getLocalizedPost } from '../data/mockWpData';
import { getStoredPosts, isPostPublished } from '../utils/newsStorage';
import { getPublishedArticles } from '../services/articleService';
import { getFormattedTodayDate } from '../i18n/translations';
import { getOptimizedImageUrl, handleImageError } from '../utils/imageFallback';
import { openCookieSettingsModal } from '../components/common/CookieConsentBanner';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { useLanguage } from '../context/LanguageContext';
import { getAuthorAvatarUrl, handleAvatarError } from '../utils/imageFallback';

export type StaticPageType = 
  | 'about' 
  | 'editorial-team' 
  | 'ethics' 
  | 'corrections' 
  | 'contact' 
  | 'advertise' 
  | 'privacy' 
  | 'disclaimer'
  | 'terms'
  | 'cookie-policy'
  | 'sitemap'
  | 'epaper';

interface StaticInfoTemplateProps {
  initialPage?: StaticPageType;
  posts?: WpPost[];
  onNavigateHome: () => void;
  onSelectAuthor: (authorId: string) => void;
  onNavigateCategory?: (category: string) => void;
  onSelectPost?: (post: WpPost) => void;
}

const CANONICAL_EMAIL = 'editorial@npnewsmetro.in';
const CANONICAL_ENTITY = 'NP News Metro Media Network Pvt. Ltd.';
const GRIEVANCE_OFFICER = 'Mr. Anuj Sharma';

export const StaticInfoTemplate: React.FC<StaticInfoTemplateProps> = ({
  initialPage = 'about',
  posts: externalPosts,
  onNavigateHome,
  onSelectAuthor,
  onNavigateCategory,
  onSelectPost,
}) => {
  const [currentPage, setCurrentPage] = useState<StaticPageType>(initialPage);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [isSubmittingContact, setIsSubmittingContact] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactDesk, setContactDesk] = useState('Editorial News Desk / Story Idea');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactWebsite, setContactWebsite] = useState('');

  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [activeDept, setActiveDept] = useState<string>('all');
  const [teamSearchQuery, setTeamSearchQuery] = useState<string>('');
  const [epaperFetchedPosts, setEpaperFetchedPosts] = useState<WpPost[]>([]);
  const [isLoadingEpaper, setIsLoadingEpaper] = useState<boolean>(false);
  const { isHindi, language } = useLanguage();

  useEffect(() => {
    setCurrentPage(initialPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialPage]);

  const cachedEpaperPosts = useMemo(() => {
    const src = externalPosts && externalPosts.length > 0 ? externalPosts : getStoredPosts();
    return src
      .filter(isPostPublished)
      .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime());
  }, [externalPosts]);

  useEffect(() => {
    if (currentPage !== 'epaper' || cachedEpaperPosts.length > 0) return;
    let isMounted = true;
    setIsLoadingEpaper(true);
    getPublishedArticles(true)
      .then((res) => {
        if (isMounted && Array.isArray(res)) {
          setEpaperFetchedPosts(
            res
              .filter(isPostPublished)
              .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime())
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoadingEpaper(false);
      });
    return () => {
      isMounted = false;
    };
  }, [currentPage, cachedEpaperPosts.length]);

  const epaperPosts = cachedEpaperPosts.length > 0 ? cachedEpaperPosts : epaperFetchedPosts;

  const handleCopy = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
      setCopiedEmail(text);
      setTimeout(() => setCopiedEmail(null), 2000);
    }
  };

  const navigateStaticTab = (pageId: StaticPageType) => {
    setCurrentPage(pageId);
    setFormSubmitted(false);
    setContactError(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({ view: 'public', static: pageId }, '', `/${pageId}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const menuItems = [
    { id: 'about', label: isHindi ? 'एनपी न्यूज़ मेट्रो के बारे में' : 'About NP News Metro', icon: Building },
    { id: 'editorial-team', label: isHindi ? 'संपादकीय बोर्ड एवं नेतृत्व' : 'Editorial Board & Leadership', icon: Users },
    { id: 'ethics', label: isHindi ? 'आचार संहिता एवं मानक' : 'Code of Ethics & Standards', icon: ShieldCheck },
    { id: 'corrections', label: isHindi ? 'सुधार एवं निवारण नीति' : 'Corrections & Grievance', icon: AlertCircle },
    { id: 'epaper', label: isHindi ? 'ई-पेपर (डिजिटल संस्करण)' : 'Daily Digital e-Paper', icon: Newspaper },
    { id: 'contact', label: isHindi ? 'न्यूज़रूम संपर्क एवं सुझाव' : 'Contact Us & Tip-Offs', icon: Mail },
    { id: 'advertise', label: isHindi ? 'विज्ञापन एवं साझेदारी' : 'Advertise with Us', icon: DollarSign },
    { id: 'privacy', label: isHindi ? 'गोपनीयता नीति' : 'Privacy Policy', icon: Lock },
    { id: 'disclaimer', label: isHindi ? 'अस्वीकरण (डिस्क्लेमर)' : 'Disclaimer', icon: AlertTriangle },
    { id: 'terms', label: isHindi ? 'सेवा की शर्तें एवं नियम' : 'Terms & Conditions', icon: Scale },
    { id: 'cookie-policy', label: isHindi ? 'कुकी नीति एवं सेटिंग्स' : 'Cookie Policy', icon: FileText },
    { id: 'sitemap', label: isHindi ? 'साइट डायरेक्टरी एवं साइटमैप' : 'Sitemap Directory', icon: Globe },
  ];

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);

    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedSubject = contactSubject.trim();
    const trimmedMessage = contactMessage.trim();

    if (trimmedName.length < 2) {
      setContactError(isHindi ? 'कृपया अपना पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।' : 'Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setContactError(isHindi ? 'कृपया एक मान्य ईमेल पता दर्ज करें।' : 'Please enter a valid email address.');
      return;
    }
    if (trimmedSubject.length < 3) {
      setContactError(isHindi ? 'कृपया संदेश का विषय दर्ज करें।' : 'Please provide a brief subject (at least 3 characters).');
      return;
    }
    if (trimmedMessage.length < 10) {
      setContactError(isHindi ? 'कृपया कम से कम 10 अक्षरों का विस्तृत संदेश लिखें।' : 'Please write a message of at least 10 characters.');
      return;
    }

    setIsSubmittingContact(true);
    try {
      const response = await fetch('/api/engagement?action=contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'contact',
          name: trimmedName,
          email: trimmedEmail,
          phone: contactPhone.trim(),
          desk: contactDesk,
          subject: trimmedSubject,
          message: trimmedMessage,
          website: contactWebsite,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.error || data?.ok === false) {
        throw new Error(
          data?.error ||
            (isHindi
              ? `संदेश प्रेषित नहीं हो सका (HTTP ${response.status})।`
              : `Unable to submit inquiry right now (HTTP ${response.status}).`)
        );
      }

      setFormSubmitted(true);
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactSubject('');
      setContactMessage('');
      setContactWebsite('');
    } catch (err: any) {
      setContactError(
        err?.message ||
          (isHindi
            ? 'नेटवर्क त्रुटि के कारण संदेश नहीं भेजा जा सका। कृपया नीचे दिए गए आधिकारिक ईमेल पर संपर्क करें।'
            : 'We could not transmit your message over the network. Please use our direct editorial email below.')
      );
    } finally {
      setIsSubmittingContact(false);
    }
  };

  
  const renderEditorialTeamFullPage = () => {
    const query = teamSearchQuery.toLowerCase().trim();
    const matchesSearch = (...terms: (string | undefined)[]) => {
      if (!query) return true;
      return terms.some((t) => t && t.toLowerCase().includes(query));
    };

    const showExecutive = (activeDept === 'all' || activeDept === 'executive') && 
      matchesSearch('Umang Pandey', 'उमंग पाण्डेय', 'Founder', 'संस्थापक', 'Chief Technology Officer', 'CTO', 'Technology', 'AI', 'Architecture');
    
    const showNeelima = (activeDept === 'all' || activeDept === 'advisory') && 
      matchesSearch('Dr. Neelima Pandey', 'डॉ. नीलिमा पाण्डेय', 'Chief Mentor', 'मार्गदर्शक', 'Educator', 'Literary', 'Poet', 'कवयित्री', 'साहित्यकार');

    const showArya = (activeDept === 'all' || activeDept === 'advisory') && 
      matchesSearch('Diwan Chand Arya', 'D. C. Arya', 'दीवान चंद आर्य', 'Advisory', 'सलाहकार', 'Governance', 'Policy');

    const showAgarwal = (activeDept === 'all' || activeDept === 'advisory') && 
      matchesSearch('Raj Kumar Agarwal', 'राज कुमार अग्रवाल', 'Advisory', 'सलाहकार', 'Economic', 'Enterprise');

    const showKrishna = (activeDept === 'all' || activeDept === 'advisory') && 
      matchesSearch('Krishna Nand Shastri', 'Pt. Krishna nand shastri', 'कृष्ण नंद शास्त्री', 'Advocate', 'अधिवक्ता', 'Financial', 'Law', 'विधि', 'कानून', 'Advisory', 'सलाहकार');

    const showUpmanyu = (activeDept === 'all' || activeDept === 'advisory') && 
      matchesSearch('Bholeshwar Upmanyu', 'भोलेश्वर उपमन्यु', 'Advisory', 'सलाहकार', 'Journalist', 'पत्रकार', 'Grassroots', 'Braj');

    const showNeeraj = (activeDept === 'all' || activeDept === 'editorial') && 
      matchesSearch('Neeraj Kumar Pandey', 'नीरज कुमार पाण्डेय', 'Editor-in-Chief', 'प्रधान संपादक', 'Politics', 'Investigations');

    const showChetan = (activeDept === 'all' || activeDept === 'editorial') && 
      matchesSearch('Chetan Sharma', 'चेतन शर्मा', 'Editor-in-Chief', 'प्रधान संपादक', 'Policy', 'Governance');

    const showBhawana = (activeDept === 'all' || activeDept === 'digital') && 
      matchesSearch('Bhawana Pandey', 'भावना पाण्डेय', 'Social Media', 'सोशल मीडिया', 'Audience');

    const showPurnima = (activeDept === 'all' || activeDept === 'reporting') && 
      matchesSearch('Purnima Mishra', 'पूर्णिमा मिश्रा', 'Senior Reporter', 'वरिष्ठ संवाददाता', 'Public Policy', 'Social');

    const showTripathi = (activeDept === 'all' || activeDept === 'reporting') && 
      matchesSearch('CL Tripathi', 'C. L. Tripathi', 'सी. एल. त्रिपाठी', 'Senior Reporter', 'वरिष्ठ संवाददाता', 'Political', 'Ground');

    const showLaxmi = (activeDept === 'all' || activeDept === 'reporting') && 
      matchesSearch('Laxmi Kant Mishra', 'लक्ष्मी कांत मिश्रा', 'Reporter', 'संवाददाता', 'Civic', 'Regional', 'Legal');

    const showAdvisorySection = showNeelima || showArya || showAgarwal || showKrishna || showUpmanyu;
    const showEditorialSection = showNeeraj || showChetan;
    const showReportingSection = showPurnima || showTripathi || showLaxmi;

    const totalVisible = [showExecutive, showNeelima, showArya, showAgarwal, showKrishna, showUpmanyu, showNeeraj, showChetan, showBhawana, showPurnima, showTripathi, showLaxmi].filter(Boolean).length;

    return (
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fadeIn text-slate-900 font-sans">
        
        {/* Top Header Section */}
        <header className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-red-50 text-red-700 rounded-full text-xs font-semibold uppercase tracking-wider mb-4 border border-red-100 shadow-3xs">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            {isHindi ? 'एनपी न्यूज़ मेट्रो' : 'NP News Metro'} • RNI: DEL HIN/2010/31544 • MSME: UDYAM-DL-02-0131551
          </div>
          
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 tracking-tight mb-4">
            {isHindi ? (
              <>मिलिए हमारी <span className="relative inline-block text-slate-950">संपादकीय टीम<svg className="absolute -bottom-1.5 left-0 w-full h-2 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span> से</>
            ) : (
              <>Meet Our <span className="relative inline-block text-slate-950">Editorial Board<svg className="absolute -bottom-1.5 left-0 w-full h-2 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span> & Leadership</>
            )}
          </h1>
          
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            {isHindi 
              ? 'स्वतंत्र रिपोर्टिंग, तथ्यात्मक सटीकता और संवैधानिक मूल्यों को बनाए रखने वाले हमारे संपादक, मार्गदर्शक एवं न्यूज़रूम पत्रकार।'
              : 'The masthead, editors, and newsroom journalists upholding independent reporting, factual accuracy, and constitutional values.'}
          </p>

          {/* Trust Strip */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 mt-6 pt-6 border-t border-slate-200/80 text-xs font-semibold text-slate-600">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-red-600" />
              <span>Verified Staff</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-red-600" />
              <span>Press Council Code</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-red-600" />
              <span>Fact-Check Verified</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-red-600" />
              <span>Editorial Autonomy</span>
            </div>
          </div>
        </header>

        {/* Filter & Search Bar */}
        <div className="bg-white/80 backdrop-blur-md rounded-2xl p-3 sm:p-4 border border-slate-200/80 shadow-xs mb-16 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar w-full md:w-auto pb-1 md:pb-0">
            {[
              { id: 'all', label: isHindi ? 'सभी सदस्य' : 'All Team' },
              { id: 'executive', label: isHindi ? 'संस्थापक एवं CTO' : 'Founder & CTO' },
              { id: 'advisory', label: isHindi ? 'मार्गदर्शक एवं सलाहकार' : 'Advisory Board' },
              { id: 'editorial', label: isHindi ? 'संपादकीय नेतृत्व' : 'Editorial Leadership' },
              { id: 'digital', label: isHindi ? 'डिजिटल रणनीति' : 'Digital Media' },
              { id: 'reporting', label: isHindi ? 'रिपोर्टिंग ब्यूरो' : 'Reporting Bureau' },
            ].map((dept) => {
              const isActive = activeDept === dept.id;
              return (
                <button
                  key={dept.id}
                  onClick={() => setActiveDept(dept.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-slate-950 text-white shadow-xs font-bold'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {dept.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 flex-shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={teamSearchQuery}
              onChange={(e) => setTeamSearchQuery(e.target.value)}
              placeholder={isHindi ? 'नाम या पद खोजें...' : 'Search leaders...'}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:bg-white focus:border-red-600 transition-colors"
            />
            {teamSearchQuery && (
              <button
                onClick={() => setTeamSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Empty Search State */}
        {totalVisible === 0 && (
          <div className="py-16 text-center bg-white rounded-3xl border border-dashed border-slate-200 space-y-3">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">
              {isHindi ? 'कोई सदस्य नहीं मिला' : 'No team members matched your search'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {isHindi ? 'कृपया दूसरा कीवर्ड खोजें या फ़िल्टर रीसेट करें।' : 'Try clearing your search query or switching department filter.'}
            </p>
            <button
              onClick={() => { setActiveDept('all'); setTeamSearchQuery(''); }}
              className="px-4 py-2 bg-slate-950 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isHindi ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
            </button>
          </div>
        )}

        {/* 1. Founder & Executive Leadership - BORDERLESS, ULTRA-CREATIVE UI */}
        {showExecutive && (
          <section className="mb-24 relative">
            
            {/* Ambient Background Accent Glow (Subtle and Organic) */}
            <div className="absolute -top-12 -left-12 w-96 h-96 bg-red-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute top-1/2 right-0 w-80 h-80 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              
              {/* Left Column: Creative Portrait Composition without Rigid Box Borders */}
              <div className="lg:col-span-5 flex justify-center lg:justify-start">
                <div className="relative group w-full max-w-md">
                  
                  {/* Organic Background Shape behind Portrait */}
                  <div className="absolute -inset-2 sm:-inset-3 bg-gradient-to-tr from-sky-100/70 via-rose-50/50 to-amber-50/60 rounded-3xl sm:rounded-[2rem] transform -rotate-1 group-hover:rotate-0 transition-transform duration-500" />
                  
                  {/* Portrait Container */}
                  <div className="relative rounded-2xl sm:rounded-[1.75rem] overflow-hidden shadow-md bg-white">
                    <img
                      src={getAuthorAvatarUrl('/uploads/umang-pandey.jpg')}
                      alt="Umang Pandey"
                      className="w-full aspect-[4/5] object-cover transition-transform duration-700 group-hover:scale-105"
                      onError={handleAvatarError}
                    />

                    {/* Modern Floating Role Pill */}
                    <div className="absolute top-4 left-4 z-10 px-4 py-1.5 bg-slate-950/85 backdrop-blur-md rounded-full text-xs font-bold text-white shadow-sm flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      <span>Founder & CTO</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Creative Fluid Typography & Highlights */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* Name & Role Header */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2
                        onClick={() => onSelectAuthor('author-umang-pandey')}
                        className="font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 hover:text-red-700 cursor-pointer transition-colors tracking-tight"
                      >
                        {isHindi ? 'उमंग पाण्डेय' : 'Umang Pandey'}
                      </h2>
                      <div className="text-xs sm:text-sm font-bold uppercase tracking-widest text-red-700 mt-1.5 flex items-center gap-2">
                        <span>Founder & Chief Technology Officer (CTO)</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-500">NP News Metro</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={`mailto:${CANONICAL_EMAIL}`}
                        className="w-10 h-10 rounded-full bg-white hover:bg-red-50 hover:text-red-700 flex items-center justify-center text-slate-600 transition-all shadow-xs hover:shadow-sm cursor-pointer border border-slate-100"
                        title="Send Email"
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy(CANONICAL_EMAIL)}
                        className="w-10 h-10 rounded-full bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-all shadow-xs hover:shadow-sm cursor-pointer border border-slate-100"
                        title="Copy Email"
                      >
                        {copiedEmail === CANONICAL_EMAIL ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Pull Quote with Subtle Left Accent Bar */}
                  <div className="pl-4 border-l-2 border-red-700/80 my-3">
                    <p className="font-serif italic text-slate-700 text-sm sm:text-base leading-relaxed">
                      {isHindi 
                        ? '“हमारा लक्ष्य केवल समाचार देना नहीं, बल्कि आधुनिक प्रौद्योगिकी, निष्पक्षता और संवैधानिक मूल्यों के साथ डिजिटल पत्रकारिता में एक नया मानक स्थापित करना है।”'
                        : '“Our mission is to architect next-generation digital news infrastructure, pairing fearless factual journalism with cutting-edge technology and constitutional integrity.”'}
                    </p>
                  </div>

                  <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो के संस्थापक एवं मुख्य प्रौद्योगिकी अधिकारी (CTO), जो डिजिटल मीडिया में स्वतंत्र, निर्भीक और प्रमाण-आधारित पत्रकारिता, उच्च-प्रदर्शन डिजिटल पब्लिशिंग अवसंरचना, एआई प्रणालियों तथा तकनीकी नवाचार का नेतृत्व कर रहे हैं।'
                      : 'Founder & Chief Technology Officer (CTO) of NP News Metro, architecting high-performance digital publishing infrastructure, AI-driven news systems, media innovation, and uncompromised journalistic integrity.'}
                  </p>
                </div>

                {/* Leadership & Experience - Clean Micro-Highlights Grid */}
                <div className="space-y-3 pt-4 border-t border-slate-200/70">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                    {isHindi ? 'तकनीकी नेतृत्व एवं विशेषज्ञता' : 'Leadership & Technical Expertise'}
                  </h3>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    
                    <div className="p-3.5 bg-white/90 rounded-2xl border border-slate-100 shadow-xs hover:shadow-sm transition-all duration-300 space-y-1">
                      <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">
                        01
                      </div>
                      <h4 className="text-xs font-bold text-slate-900">Publishing Architecture</h4>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        High-scale media infrastructure, sub-second latency, and digital systems.
                      </p>
                    </div>

                    <div className="p-3.5 bg-white/90 rounded-2xl border border-slate-100 shadow-xs hover:shadow-sm transition-all duration-300 space-y-1">
                      <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">
                        02
                      </div>
                      <h4 className="text-xs font-bold text-slate-900">AI & Automation</h4>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        AI-driven newsroom pipelines, automated distribution, and semantic discovery.
                      </p>
                    </div>

                    <div className="p-3.5 bg-white/90 rounded-2xl border border-slate-100 shadow-xs hover:shadow-sm transition-all duration-300 space-y-1">
                      <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">
                        03
                      </div>
                      <h4 className="text-xs font-bold text-slate-900">Ethical Standards</h4>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Fact-checking verification, Press Council compliance, and editorial autonomy.
                      </p>
                    </div>

                  </div>
                </div>

                {/* Focus Badges & Action */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3">
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-600">
                    <span className="px-3 py-1 bg-slate-100/90 rounded-full">Institutional Leadership</span>
                    <span className="px-3 py-1 bg-slate-100/90 rounded-full">CTO</span>
                    <span className="px-3 py-1 bg-slate-100/90 rounded-full">AI & Digital Systems</span>
                    <span className="px-3 py-1 bg-slate-100/90 rounded-full">Media Strategy</span>
                  </div>

                  <button
                    onClick={() => onSelectAuthor('author-umang-pandey')}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-full transition-all shadow-xs hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span>{isHindi ? 'प्रोफ़ाइल एवं लेख देखें' : 'View Profile & Articles'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

              </div>
            </div>
          </section>
        )}

        {/* 2. Mentorship & Advisory Board (3-Column Compact Grid) */}
        {showAdvisorySection && (
          <section className="mb-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  {isHindi ? (
                    <>मार्गदर्शक एवं <span className="relative inline-block">सलाहकार मंडल<svg className="absolute -bottom-1 left-0 w-full h-1.5 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></>
                  ) : (
                    <>Mentorship & <span className="relative inline-block">Advisory Board<svg className="absolute -bottom-1 left-0 w-full h-1.5 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></>
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Guiding our institutional governance, ethics, cultural discourse, and public trust.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
              
              {/* 1. Diwan Chand Arya (D. C. Arya) */}
              {showArya && (
                <article className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group border border-slate-100/90">
                  <div>
                    <div className="relative rounded-xl bg-gradient-to-b from-sky-50/70 to-slate-100/60 p-3 pb-0 flex justify-center overflow-hidden aspect-[4/3] max-h-48">
                      <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Advisory Board Member
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/uploads/diwan-chand-arya.jpg')}
                        alt="Diwan Chand Arya (D. C. Arya)"
                        className="w-full h-full object-cover object-top rounded-t-lg group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-diwan-chand-arya')}
                          className="font-serif text-base sm:text-lg font-bold text-slate-955 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'दीवान चंद आर्य (डी. सी. आर्य)' : 'Diwan Chand Arya (D. C. Arya)'}
                        </h3>
                        <span className="text-[11px] font-semibold text-red-700 block mt-0.5">
                          {isHindi ? 'सलाहकार मंडल सदस्य' : 'Advisory Board Member'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {isHindi
                          ? 'संस्थागत प्रशासन, सामाजिक सरोकारों और सार्वजनिक शुचिता पर रणनीतिक मार्गदर्शन प्रदान करते हैं।'
                          : 'Providing strategic guidance on institutional governance, public policy, community affairs, and integrity.'}
                      </p>

                      <div className="flex flex-wrap gap-1 text-[9px] font-semibold text-slate-500 pt-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Governance</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Public Policy</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Strategy</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 pt-2 border-t border-slate-100 mt-1 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer text-[11px]"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-diwan-chand-arya')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <span>Profile & Articles</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              )}

              {/* 2. Raj Kumar Agarwal */}
              {showAgarwal && (
                <article className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group border border-slate-100/90">
                  <div>
                    <div className="relative rounded-xl bg-gradient-to-b from-emerald-50/70 to-teal-50/40 p-3 pb-0 flex justify-center overflow-hidden aspect-[4/3] max-h-48">
                      <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Advisory Board Member
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/uploads/raj-kumar-agarwal.png')}
                        alt="Raj Kumar Agarwal"
                        className="w-full h-full object-cover object-top rounded-t-lg group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-raj-kumar-agarwal')}
                          className="font-serif text-base sm:text-lg font-bold text-slate-955 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'राज कुमार अग्रवाल' : 'Raj Kumar Agarwal'}
                        </h3>
                        <span className="text-[11px] font-semibold text-red-700 block mt-0.5">
                          {isHindi ? 'सलाहकार मंडल सदस्य' : 'Advisory Board Member'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {isHindi
                          ? 'आर्थिक नीतियों, उद्यम स्थिरता, मीडिया आचार संहिता और सामाजिक विकास के विशेषज्ञ सलाहकार।'
                          : 'Advising on economic policy, enterprise sustainability, media ethics, and societal development.'}
                      </p>

                      <div className="flex flex-wrap gap-1 text-[9px] font-semibold text-slate-500 pt-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Economic Policy</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Enterprise</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Ethics</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 pt-2 border-t border-slate-100 mt-1 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer text-[11px]"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-raj-kumar-agarwal')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <span>Profile & Articles</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              )}

              {/* 3. Pt. Krishna Nand Shastri (Advocate) */}
              {showKrishna && (
                <article className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group border border-slate-100/90">
                  <div>
                    <div className="relative rounded-xl bg-gradient-to-b from-indigo-50/70 to-slate-100/60 p-3 pb-0 flex justify-center overflow-hidden aspect-[4/3] max-h-48">
                      <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Advisory Board Member
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/uploads/krishna-nand-shastri.jpg')}
                        alt="Pt. Krishna Nand Shastri (Advocate)"
                        className="w-full h-full object-cover object-top rounded-t-lg group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-krishna-nand-shastri')}
                          className="font-serif text-base sm:text-lg font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'पं. कृष्ण नंद शास्त्री (अधिवक्ता)' : 'Pt. Krishna Nand Shastri (Advocate)'}
                        </h3>
                        <span className="text-[11px] font-semibold text-red-700 block mt-0.5">
                          {isHindi ? 'वित्तीय एवं विधि सलाहकार मंडल सदस्य' : 'Financial and Law Advisory Board Member'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {isHindi
                          ? 'विधिक मामलों, विनियामक अनुपालन, वित्तीय अनुशासन और संस्थागत सुशासन पर रणनीतिक मार्गदर्शन।'
                          : 'Advising on legal affairs, regulatory compliance, financial governance, and institutional standards.'}
                      </p>

                      <div className="flex flex-wrap gap-1 text-[9px] font-semibold text-slate-500 pt-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Financial Advisory</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Legal Affairs</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Compliance</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 pt-2 border-t border-slate-100 mt-1 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer text-[11px]"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-krishna-nand-shastri')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <span>Profile & Articles</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              )}

              {/* 4. Bholeshwar Upmanyu */}
              {showUpmanyu && (
                <article className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group border border-slate-100/90">
                  <div>
                    <div className="relative rounded-xl bg-gradient-to-b from-amber-50/70 to-orange-50/40 p-3 pb-0 flex justify-center overflow-hidden aspect-[4/3] max-h-48">
                      <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Advisory Board Member
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/uploads/bholeshwar-upmanyu.jpg')}
                        alt="Bholeshwar Upmanyu"
                        className="w-full h-full object-cover object-top rounded-t-lg group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-bholeshwar-upmanyu')}
                          className="font-serif text-base sm:text-lg font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'भोलेश्वर उपमन्यु' : 'Bholeshwar Upmanyu'}
                        </h3>
                        <span className="text-[11px] font-semibold text-red-700 block mt-0.5">
                          {isHindi ? 'सलाहकार मंडल सदस्य' : 'Advisory Board Member'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {isHindi
                          ? 'वरिष्ठ पत्रकार एवं लेखक, ब्रज क्षेत्र में ज़मीनी रिपोर्टिंग, प्रादेशिक मामलों और निष्पक्ष पत्रकारीय शुचिता के मार्गदर्शक।'
                          : 'Veteran journalist and publisher guiding regional ground reporting, civic scrutiny, and editorial ethics in Braj & NCR.'}
                      </p>

                      <div className="flex flex-wrap gap-1 text-[9px] font-semibold text-slate-500 pt-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Regional Affairs</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Grassroots</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Media Ethics</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 pt-2 border-t border-slate-100 mt-1 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer text-[11px]"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-bholeshwar-upmanyu')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <span>Profile & Articles</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              )}

              {/* 5. Dr. Neelima Pandey */}
              {showNeelima && (
                <article className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group border border-slate-100/90">
                  <div>
                    {/* Portrait with Soft Warm Backdrop & Pill Badge */}
                    <div className="relative rounded-xl bg-gradient-to-b from-amber-50/70 to-rose-50/40 p-3 pb-0 flex justify-center overflow-hidden aspect-[4/3] max-h-48">
                      <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Advisory Board Member
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/uploads/dr-neelima-pandey.jpg')}
                        alt="Dr. Neelima Pandey"
                        className="w-full h-full object-cover object-top rounded-t-lg group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-dr-neelima-pandey')}
                          className="font-serif text-base sm:text-lg font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'डॉ. नीलिमा पाण्डेय' : 'Dr. Neelima Pandey'}
                        </h3>
                        <span className="text-[11px] font-semibold text-red-700 block mt-0.5">
                          {isHindi ? 'सलाहकार मंडल सदस्य' : 'Advisory Board Member'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {isHindi
                          ? 'प्रतिष्ठित शिक्षिका, प्रख्यात साहित्यकार एवं कवयित्री। शिक्षा, सामाजिक मूल्य और साहित्यिक चेतना में मार्गदर्शक भूमिका।'
                          : 'Distinguished educator, accomplished litterateur, and celebrated poet guiding our ethical, educational, and cultural vision.'}
                      </p>

                      <div className="flex flex-wrap gap-1 text-[9px] font-semibold text-slate-500 pt-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Literature</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Ethics</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded-full">Education</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 pt-2 border-t border-slate-100 mt-1 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer text-[11px]"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-dr-neelima-pandey')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <span>Profile & Articles</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              )}

            </div>
          </section>
        )}

        {/* 3. Editorial Leadership (2-Column Grid) */}
        {showEditorialSection && (
          <section className="mb-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  {isHindi ? (
                    <>संपादकीय <span className="relative inline-block">नेतृत्व<svg className="absolute -bottom-1 left-0 w-full h-1.5 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></>
                  ) : (
                    <>Editorial <span className="relative inline-block">Leadership<svg className="absolute -bottom-1 left-0 w-full h-1.5 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></>
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Guiding newsroom policy, investigations, and verified journalistic coverage.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Neeraj Kumar Pandey */}
              {showNeeraj && (
                <article className="bg-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row gap-6 items-center shadow-xs hover:shadow-md transition-all duration-300 group border border-slate-100">
                  <div className="relative w-full sm:w-48 aspect-[4/5] rounded-2xl overflow-hidden bg-gradient-to-b from-blue-50 to-indigo-100/60 flex-shrink-0">
                    <div className="absolute top-2.5 left-2.5 z-10 px-3 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs">
                      Editor-in-Chief
                    </div>
                    <img
                      src={getAuthorAvatarUrl('/uploads/neeraj-pandey.jpg')}
                      alt="Neeraj Kumar Pandey"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={handleAvatarError}
                    />
                  </div>

                  <div className="flex-1 space-y-3">
                    <div>
                      <h3
                        onClick={() => onSelectAuthor('author-neeraj-pandey')}
                        className="font-serif text-xl font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                      >
                        {isHindi ? 'नीरज कुमार पाण्डेय' : 'Neeraj Kumar Pandey'}
                      </h3>
                      <span className="text-xs font-semibold text-red-700 block mt-0.5">
                        Editor-in-Chief • NP News Metro
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isHindi
                        ? 'राष्ट्रीय राजनीति, संसदीय मामलों, ज़मीनी जांच और न्यूज़रूम संपादकीय अखंडता के प्रमुख।'
                        : 'Leading national reporting, field investigations, parliamentary coverage, and newsroom editorial standards.'}
                    </p>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500">
                      <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">National Politics</span>
                      <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Investigations</span>
                      <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">NCR</span>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <a
                        href={`mailto:${CANONICAL_EMAIL}`}
                        className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                      >
                        <span>{CANONICAL_EMAIL}</span>
                      </a>
                      <button
                        onClick={() => onSelectAuthor('author-neeraj-pandey')}
                        className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Articles</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              )}

              {/* Chetan Sharma */}
              {showChetan && (
                <article className="bg-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row gap-6 items-center shadow-xs hover:shadow-md transition-all duration-300 group border border-slate-100">
                  <div className="relative w-full sm:w-48 aspect-[4/5] rounded-2xl overflow-hidden bg-gradient-to-b from-sky-50 to-cyan-100/60 flex-shrink-0">
                    <div className="absolute top-2.5 left-2.5 z-10 px-3 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-slate-800 shadow-2xs">
                      Editor-in-Chief
                    </div>
                    <img
                      src={getAuthorAvatarUrl('/uploads/chetan-sharma.jpg')}
                      alt="Chetan Sharma"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={handleAvatarError}
                    />
                  </div>

                  <div className="flex-1 space-y-3">
                    <div>
                      <h3
                        onClick={() => onSelectAuthor('author-chetan-sharma')}
                        className="font-serif text-xl font-bold text-slate-955 group-hover:text-red-700 cursor-pointer transition-colors"
                      >
                        {isHindi ? 'चेतन शर्मा' : 'Chetan Sharma'}
                      </h3>
                      <span className="text-xs font-semibold text-red-700 block mt-0.5">
                        Editor-in-Chief • NP News Metro
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isHindi
                        ? 'न्यूज़रूम नीति, रणनीतिक जांच, ब्रेकिंग कवरेज और पत्रकारिता आचार संहिता के मार्गदर्शक।'
                        : 'Directing newsroom policy, strategic investigations, breaking coverage, and editorial integrity.'}
                    </p>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500">
                      <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Editorial Policy</span>
                      <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Governance</span>
                      <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Special Reports</span>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <a
                        href={`mailto:${CANONICAL_EMAIL}`}
                        className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                      >
                        <span>{CANONICAL_EMAIL}</span>
                      </a>
                      <button
                        onClick={() => onSelectAuthor('author-chetan-sharma')}
                        className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Articles</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              )}
            </div>
          </section>
        )}

        {/* 4. Digital Media & Audience Strategy (Bhawana Pandey) */}
        {showBhawana && (
          <section className="mb-24">
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row gap-6 items-center border border-slate-100">
              <div className="relative w-full md:w-40 aspect-[4/5] rounded-2xl overflow-hidden bg-gradient-to-b from-rose-50 to-pink-100/60 flex-shrink-0">
                <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 bg-white/90 backdrop-blur-md rounded-full text-[9px] font-bold text-slate-800 shadow-2xs">
                  Social Media
                </div>
                <img
                  src={getAuthorAvatarUrl('/np-author-default.png')}
                  alt="Bhawana Pandey"
                  className="w-full h-full object-cover"
                  onError={handleAvatarError}
                />
              </div>

              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3
                      onClick={() => onSelectAuthor('author-bhawana-pandey')}
                      className="font-serif text-xl font-bold text-slate-950 hover:text-red-700 cursor-pointer transition-colors"
                    >
                      {isHindi ? 'भावना पाण्डेय' : 'Bhawana Pandey'}
                    </h3>
                    <span className="text-xs font-semibold text-red-700">
                      Social Media Manager • NP News Metro
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(CANONICAL_EMAIL)}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-full transition-colors cursor-pointer"
                    >
                      {copiedEmail === CANONICAL_EMAIL ? 'Copied' : CANONICAL_EMAIL}
                    </button>
                    <button
                      onClick={() => onSelectAuthor('author-bhawana-pandey')}
                      className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-full transition-colors cursor-pointer"
                    >
                      View Articles →
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {isHindi
                    ? 'एनपी न्यूज़ मेट्रो की सोशल मीडिया मैनेजर, डिजिटल दर्शक सहभागिता, मल्टीमीडिया प्रसार और सोशल मीडिया रणनीतियों की प्रमुख।'
                    : 'Social Media Manager at NP News Metro, spearheading digital audience growth, multimedia engagement, and multi-channel content distribution.'}
                </p>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500">
                  <span className="px-3 py-0.5 bg-slate-100 rounded-full">Social Media Strategy</span>
                  <span className="px-3 py-0.5 bg-slate-100 rounded-full">Audience Growth</span>
                  <span className="px-3 py-0.5 bg-slate-100 rounded-full">Digital Distribution</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 5. Newsroom & Field Reporting Bureau (3-Column Clean Card Grid) */}
        {showReportingSection && (
          <section className="mb-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
                  {isHindi ? (
                    <>न्यूज़रूम एवं <span className="relative inline-block">रिपोर्टिंग ब्यूरो<svg className="absolute -bottom-1 left-0 w-full h-1.5 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></>
                  ) : (
                    <>Newsroom & <span className="relative inline-block">Field Reporters<svg className="absolute -bottom-1 left-0 w-full h-1.5 text-red-600" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0,10 Q50,0 100,10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></span></>
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Our dedicated ground reporters and investigative correspondents.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Purnima Mishra */}
              {showPurnima && (
                <article className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group border border-slate-100">
                  <div>
                    <div className="relative rounded-2xl bg-gradient-to-b from-slate-50 to-blue-50/50 p-4 pb-0 flex justify-center overflow-hidden">
                      <div className="absolute top-3 left-3 z-10 px-3 py-1 bg-white/90 backdrop-blur-md rounded-full text-[11px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Senior Reporter
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/np-author-default.png')}
                        alt="Purnima Mishra"
                        className="w-full aspect-[4/5] object-cover rounded-t-xl group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-4 space-y-3">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-purnima-mishra')}
                          className="font-serif text-xl font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'पूर्णिमा मिश्रा' : 'Purnima Mishra'}
                        </h3>
                        <span className="text-xs font-semibold text-slate-500 block mt-0.5">
                          Senior Reporter • Public Policy & Ground
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {isHindi
                          ? 'लोक नीति, सामाजिक-आर्थिक विकास, नागरिक मुद्दों और ज़मीनी रिपोर्टिंग में विशेषज्ञ संवाददाता।'
                          : 'Covering public policy, socio-economic developments, civic issues, and grassroots investigative journalism.'}
                      </p>

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500 pt-1">
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Public Policy</span>
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Social Affairs</span>
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Ground</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-2 border-t border-slate-100 mt-2 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-purnima-mishra')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Articles</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              )}

              {/* CL Tripathi */}
              {showTripathi && (
                <article className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group border border-slate-100">
                  <div>
                    <div className="relative rounded-2xl bg-gradient-to-b from-amber-50/50 to-slate-100/60 p-4 pb-0 flex justify-center overflow-hidden">
                      <div className="absolute top-3 left-3 z-10 px-3 py-1 bg-white/90 backdrop-blur-md rounded-full text-[11px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Senior Reporter
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/np-author-default.png')}
                        alt="CL Tripathi"
                        className="w-full aspect-[4/5] object-cover rounded-t-xl group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-4 space-y-3">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-cl-tripathi')}
                          className="font-serif text-xl font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'सी. एल. त्रिपाठी' : 'CL Tripathi'}
                        </h3>
                        <span className="text-xs font-semibold text-slate-500 block mt-0.5">
                          Senior Reporter • Politics & Ground
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {isHindi
                          ? 'ज़मीनी राजनीतिक पड़ताल, विधायी घटनाक्रम, नागरिक मामलों और निष्पक्ष जन-पत्रकारिता में विशेषज्ञ।'
                          : 'Specializing in ground-level political investigations, legislative developments, and grassroots reporting.'}
                      </p>

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500 pt-1">
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Political Affairs</span>
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Legislative</span>
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Ground</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-2 border-t border-slate-100 mt-2 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-cl-tripathi')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Articles</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              )}

              {/* Laxmi Kant Mishra */}
              {showLaxmi && (
                <article className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group border border-slate-100">
                  <div>
                    <div className="relative rounded-2xl bg-gradient-to-b from-sky-50/50 to-indigo-50/40 p-4 pb-0 flex justify-center overflow-hidden">
                      <div className="absolute top-3 left-3 z-10 px-3 py-1 bg-white/90 backdrop-blur-md rounded-full text-[11px] font-bold text-slate-800 shadow-2xs border border-white/60">
                        Reporter
                      </div>
                      <img
                        src={getAuthorAvatarUrl('/uploads/laxmi-kant-mishra.jpg')}
                        alt="Laxmi Kant Mishra"
                        className="w-full aspect-[4/5] object-cover rounded-t-xl group-hover:scale-105 transition-transform duration-500"
                        onError={handleAvatarError}
                      />
                    </div>

                    <div className="p-4 space-y-3">
                      <div>
                        <h3
                          onClick={() => onSelectAuthor('author-laxmi-kant-mishra')}
                          className="font-serif text-xl font-bold text-slate-950 group-hover:text-red-700 cursor-pointer transition-colors"
                        >
                          {isHindi ? 'लक्ष्मी कांत मिश्रा' : 'Laxmi Kant Mishra'}
                        </h3>
                        <span className="text-xs font-semibold text-slate-500 block mt-0.5">
                          Reporter • Civic & Regional
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {isHindi
                          ? 'क्षेत्रीय राजनीति, नागरिक अवसंरचना, कानून व न्याय और स्थानीय जनसरोकारों पर समर्पित रिपोर्टर।'
                          : 'Reporting on regional politics, civic infrastructure, law & justice, and local community updates.'}
                      </p>

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500 pt-1">
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Civic</span>
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Regional</span>
                        <span className="px-2.5 py-0.5 bg-slate-100 rounded-full">Legal</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-2 border-t border-slate-100 mt-2 flex items-center justify-between text-xs">
                    <a
                      href={`mailto:${CANONICAL_EMAIL}`}
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                    >
                      <span>{CANONICAL_EMAIL}</span>
                    </a>
                    <button
                      onClick={() => onSelectAuthor('author-laxmi-kant-mishra')}
                      className="text-red-700 hover:text-red-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Articles</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              )}
            </div>
          </section>
        )}

      </div>
    );
  };

  if (currentPage === 'editorial-team') {
    return (
      <div className="bg-[#fafbfc] min-h-screen">
        <Breadcrumbs
          items={[
            { label: 'Home', onClick: onNavigateHome },
            { label: isHindi ? 'संपादकीय बोर्ड एवं नेतृत्व' : 'Editorial Board & Leadership', isActive: true },
          ]}
        />
        {renderEditorialTeamFullPage()}
      </div>
    );
  }

  const activeItemLabel = menuItems.find((m) => m.id === currentPage)?.label || (isHindi ? 'परिचय' : 'About');

  return (
    <div className="bg-canvas min-h-screen">
      <Breadcrumbs
        items={[
          { label: 'Home', onClick: onNavigateHome },
          { label: isHindi ? 'संस्थागत नीतियां एवं जानकारी' : 'Institutional Information & Policies', onClick: () => setCurrentPage('about') },
          { label: activeItemLabel, isActive: true },
        ]}
      />

      <main className="max-w-site mx-auto px-4 py-6 sm:py-8">
        {/* Mobile Horizontal Navigation Carousel */}
        <div className="lg:hidden mb-6 overflow-x-auto hide-scrollbar flex items-center gap-2 pb-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <a
                key={item.id}
                href={`/${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateStaticTab(item.id as StaticPageType);
                }}
                className={`flex-shrink-0 px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white font-bold shadow-xs'
                    : 'bg-surface-lowest border border-border-subtle text-ink hover:bg-surface-container'
                }`}
              >
                {item.id === 'editorial-team' ? (
                  <img src="/logo-circle.png" alt="NP Logo" className="w-3.5 h-3.5 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-secondary-gold' : 'text-ink-muted'}`} />
                )}
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Navigation Sidebar - Modern Glassmorphic Directory */}
          <aside className="hidden lg:block lg:col-span-4 bg-white border border-slate-200/90 p-4 rounded-2xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] space-y-4 sticky top-24">
            {/* Brand Header */}
            <div className="p-3 bg-gradient-to-br from-slate-50 to-amber-50/40 rounded-xl border border-slate-200/70 flex items-center gap-3">
              <div className="relative flex-shrink-0">
                <img
                  src="/logo-circle.png"
                  alt="NP News Metro"
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-primary/20 shadow-xs"
                />
                <span className="absolute -bottom-0.5 -right-0.5 bg-emerald-500 w-2.5 h-2.5 rounded-full border border-white" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-editorial-red block">NP NEWS METRO</span>
                <h3 className="font-serif text-sm font-bold text-ink truncate leading-tight">
                  {isHindi ? 'संस्थागत निर्देशिका' : 'Institutional Directory'}
                </h3>
              </div>
            </div>

            {/* Categorized Navigation Groups */}
            <div className="space-y-3.5">
              {/* Group 1: Editorial & Standards */}
              <div className="space-y-1">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  {isHindi ? 'संपादकीय एवं मानक' : 'Editorial & Ethics'}
                </div>
                {[
                  { id: 'editorial-team', label: isHindi ? 'संपादकीय बोर्ड एवं नेतृत्व' : 'Editorial Board & Leadership', icon: Users },
                  { id: 'about', label: isHindi ? 'एनपी न्यूज़ मेट्रो के बारे में' : 'About NP News Metro', icon: Building },
                  { id: 'ethics', label: isHindi ? 'आचार संहिता एवं मानक' : 'Code of Ethics & Standards', icon: ShieldCheck },
                  { id: 'corrections', label: isHindi ? 'सुधार एवं निवारण नीति' : 'Corrections & Grievance', icon: AlertCircle },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`/${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateStaticTab(item.id as StaticPageType);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-[#0B1521] text-white shadow-md font-bold scale-[1.01]'
                          : 'text-slate-700 hover:bg-slate-100/80 hover:text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.id === 'editorial-team' ? (
                          <img src="/logo-circle.png" alt="NP Logo" className="w-4 h-4 rounded-full object-cover flex-shrink-0" />
                        ) : (
                          <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                        )}
                        <span className="truncate">{item.label}</span>
                      </div>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />}
                    </a>
                  );
                })}
              </div>

              {/* Group 2: Public Desks & Partnerships */}
              <div className="space-y-1 pt-1 border-t border-slate-100">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  {isHindi ? 'न्यूज़रूम व संपर्क' : 'Newsroom & Reach'}
                </div>
                {[
                  { id: 'epaper', label: isHindi ? 'ई-पेपर (डिजिटल संस्करण)' : 'Daily Digital e-Paper', icon: Newspaper },
                  { id: 'contact', label: isHindi ? 'न्यूज़रूम संपर्क एवं सुझाव' : 'Contact Us & Tip-Offs', icon: Mail },
                  { id: 'advertise', label: isHindi ? 'विज्ञापन एवं साझेदारी' : 'Advertise with Us', icon: DollarSign },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`/${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateStaticTab(item.id as StaticPageType);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-[#0B1521] text-white shadow-md font-bold scale-[1.01]'
                          : 'text-slate-700 hover:bg-slate-100/80 hover:text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />}
                    </a>
                  );
                })}
              </div>

              {/* Group 3: Policies & Compliance */}
              <div className="space-y-1 pt-1 border-t border-slate-100">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  {isHindi ? 'कानूनी एवं नीतियां' : 'Legal & Policies'}
                </div>
                {[
                  { id: 'privacy', label: isHindi ? 'गोपनीयता नीति' : 'Privacy Policy', icon: Lock },
                  { id: 'disclaimer', label: isHindi ? 'अस्वीकरण (डिस्क्लेमर)' : 'Disclaimer', icon: AlertTriangle },
                  { id: 'terms', label: isHindi ? 'सेवा की शर्तें एवं नियम' : 'Terms & Conditions', icon: Scale },
                  { id: 'cookie-policy', label: isHindi ? 'कुकी नीति' : 'Cookie Policy', icon: FileText },
                  { id: 'sitemap', label: isHindi ? 'साइट डायरेक्टरी' : 'Sitemap Directory', icon: Globe },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`/${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateStaticTab(item.id as StaticPageType);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-[#0B1521] text-white shadow-md font-bold scale-[1.01]'
                          : 'text-slate-700 hover:bg-slate-100/80 hover:text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />}
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Statutory Redressal Quick Callout */}
            <div className="pt-3 border-t border-slate-200/80">
              <div className="p-3 bg-gradient-to-br from-amber-50/70 via-slate-50 to-slate-50 border border-amber-200/70 rounded-xl text-xs text-ink-secondary space-y-2">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isHindi ? 'वैधानिक एवं संस्थागत साख' : 'Statutory & Regulatory Credentials'}</span>
                </div>
                
                <div className="bg-white p-2 rounded-lg border border-slate-200/80 text-[10px] space-y-0.5 shadow-2xs">
                  <span className="text-ink-muted uppercase font-bold text-[9px] tracking-wider block">
                    {isHindi ? 'आरएनआई पंजीकरण संख्या:' : 'RNI Registration No:'}
                  </span>
                  <span className="font-mono text-ink font-bold block">
                    DEL HIN/2010/31544
                  </span>
                  <span className="text-ink-secondary text-[10px] block">
                    {isHindi ? 'द्वारा: मैट्रो मत दिल्ली' : 'by Metromat Delhi'}
                  </span>
                </div>

                <div className="bg-white p-2 rounded-lg border border-slate-200/80 text-[10px] space-y-0.5 shadow-2xs">
                  <span className="text-ink-muted uppercase font-bold text-[9px] tracking-wider block">
                    {isHindi ? 'एमएसएमई / उद्यम पंजीकरण:' : 'MSME / Udyam Reg. No:'}
                  </span>
                  <span className="font-mono text-primary font-bold block">
                    UDYAM-DL-02-0131551
                  </span>
                  <span className="text-ink-secondary text-[10px] block">
                    {isHindi ? 'सूक्ष्म, लघु एवं मध्यम उद्यम मंत्रालय' : 'Ministry of MSME, Govt. of India'}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-white p-1.5 rounded-lg border border-slate-200/80 text-[10px] font-mono text-ink">
                  <a href={`mailto:${CANONICAL_EMAIL}`} className="truncate hover:text-primary">{CANONICAL_EMAIL}</a>
                  <button 
                    type="button"
                    onClick={() => handleCopy(CANONICAL_EMAIL)}
                    className="text-ink-muted hover:text-primary transition-colors cursor-pointer p-0.5 ml-1 flex-shrink-0"
                    title="Copy email"
                  >
                    {copiedEmail === CANONICAL_EMAIL ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Main Content Panel (8 cols) */}
          <section className="lg:col-span-8 bg-white border border-slate-200/90 p-6 sm:p-10 rounded-2xl shadow-sm">
            
            {/* =========================================================================
                1. ABOUT US
               ========================================================================= */}
            {currentPage === 'about' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Building className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-secondary">
                      {isHindi ? 'संस्थागत घोषणापत्र' : 'Institutional Charter & Mission'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'एनपी न्यूज़ मेट्रो के बारे में' : 'About NP News Metro'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'सटीक समाचार। वास्तविक प्रभाव। • राष्ट्रीय डिजिटल समाचार पत्र' : 'Real News. Real Impact. • Independent National Digital Newspaper'}
                  </p>
                </div>

                <div className="p-4 bg-primary/5 border-l-4 border-primary rounded-r text-sm text-ink font-serif italic leading-relaxed">
                  {isHindi
                    ? '“सटीक समाचार। वास्तविक प्रभाव।” — इस मूल लोकतांत्रिक सिद्धांत पर स्थापित कि एक स्वतंत्र, निष्पक्ष और निर्भीक प्रेस ही भारत के 140 करोड़ नागरिकों और संवैधानिक लोकतंत्र की सबसे सशक्त पहरेदार है।'
                    : '“Real News. Real Impact.” — Founded on the democratic conviction that a fearless, independent, and evidence-based press is the indispensable safeguard of constitutional democracy and an empowered citizenry.'}
                </div>

                <div className="prose text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <h3 className="font-serif text-lg font-bold text-ink">
                    {isHindi ? '१. हमारा परिचय एवं दृष्टिकोण' : '1. Who We Are & Our Editorial Vision'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'नई दिल्ली स्थित राष्ट्रीय मुख्यालय से संचालित, एनपी न्यूज़ मेट्रो (NP News Metro) भारत का एक अग्रणी और निष्पक्ष डिजिटल समाचार प्रकाशन है। हम संवेदनशील राजनीतिक रिपोर्टिंग, गहन व्यापक आर्थिक जांच, संसद एवं कानूनी विश्लेषण, रक्षा एवं विदेश नीति, पर्यावरण तथा आधुनिक प्रौद्योगिकी के क्षेत्र में बिना किसी भय या पक्षपात के निर्भीक पत्रकारिता प्रस्तुत करते हैं।'
                      : 'Headquartered in New Delhi, NP News Metro is a premier independent digital news publication delivering rigorous investigative journalism, macroeconomic scrutiny, parliamentary analysis, national security dispatches, and grassroots reporting from across India and the world.'}
                  </p>
                  <p>
                    {isHindi
                      ? 'आज के तेज़-तर्रार डिजिटल युग में जहां सनसनीखेज हेडलाइंस और क्लिकबेट हावी हैं, एनपी न्यूज़ मेट्रो प्राथमिक दस्तावेजी साक्ष्यों, ज़मीनी पड़ताल और निष्पक्ष संतुलन के साथ काम करता है। हमारे वरिष्ठ संवाददाता और ब्यूरो प्रमुख देश के प्रमुख महानगरों और राज्यों में तैनात हैं।'
                      : 'In an era overwhelmed by sensationalism and partisan noise, NP News Metro is engineered for depth, verification, and contextual clarity. Our veteran correspondents across major metropolitan hubs and state capitals provide factual context to key developments shaping modern India.'}
                  </p>

                  <h3 className="font-serif text-lg font-bold text-ink pt-2">
                    {isHindi ? '२. हमारे मुख्य संपादकीय स्तंभ' : '2. Core Editorial Pillars'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="p-4 bg-surface-container/70 rounded border border-border-subtle space-y-1.5">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-editorial-red" />
                        <h4 className="font-serif font-bold text-ink text-sm">
                          {isHindi ? 'प्राथमिक दस्तावेजी सत्यापन' : 'Primary Source Verification'}
                        </h4>
                      </div>
                      <p className="text-xs text-ink-secondary leading-normal">
                        {isHindi
                          ? 'हर रिपोर्ट को आरटीआई, अदालती रिकॉर्ड, आधिकारिक गजट और ऑन-रिकॉर्ड साक्षात्कारों द्वारा कम से कम दो स्वतंत्र स्तरों पर परखा जाता है।'
                          : 'Every report is corroborated across primary documentary records, court filings, official gazettes, and verified on-record sources.'}
                      </p>
                    </div>

                    <div className="p-4 bg-surface-container/70 rounded border border-border-subtle space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-editorial-red" />
                        <h4 className="font-serif font-bold text-ink text-sm">
                          {isHindi ? 'समाचार और विचार का स्पष्ट अंतर' : 'Strict News vs. Opinion Wall'}
                        </h4>
                      </div>
                      <p className="text-xs text-ink-secondary leading-normal">
                        {isHindi
                          ? 'वस्तुनिष्ठ समाचार रिपोर्टिंग और संपादकीय विचार निबंधों के बीच स्पष्ट विभाजन। सभी विश्लेषणात्मक लेख स्पष्ट रूप से चिह्नित होते हैं।'
                          : 'Uncompromising separation between objective factual reporting and signed analytical commentary or opinion essays.'}
                      </p>
                    </div>

                    <div className="p-4 bg-surface-container/70 rounded border border-border-subtle space-y-1.5">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-editorial-red" />
                        <h4 className="font-serif font-bold text-ink text-sm">
                          {isHindi ? 'व्यावसायिक स्वतंत्रता' : 'Commercial Independence'}
                        </h4>
                      </div>
                      <p className="text-xs text-ink-secondary leading-normal">
                        {isHindi
                          ? 'विज्ञापनों, प्रायोजनों या व्यावसायिक अनुबंधों का समाचार चयन या संपादकीय रुख पर शून्य प्रभाव होता है।'
                          : 'Advertisers and commercial sponsors exercise zero influence over editorial judgment, story assignments, or investigations.'}
                      </p>
                    </div>

                    <div className="p-4 bg-surface-container/70 rounded border border-border-subtle space-y-1.5">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-editorial-red" />
                        <h4 className="font-serif font-bold text-ink text-sm">
                          {isHindi ? 'त्वरित एवं पारदर्शी सुधार' : 'Transparent Corrections'}
                        </h4>
                      </div>
                      <p className="text-xs text-ink-secondary leading-normal">
                        {isHindi
                          ? 'यदि किसी तथ्य में अनजाने में कोई त्रुटि होती है, तो उसे छिपाने के बजाय तुरंत प्रमुखता से संशोधित किया जाता है।'
                          : 'Factual discrepancies are acknowledged promptly with prominent, public correction notices preserving full accountability.'}
                      </p>
                    </div>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-ink pt-2">
                    {isHindi ? '३. राष्ट्रीय ब्यूरो नेटवर्क एवं वैधानिक साख' : '3. National Bureau Network & Statutory Credentials'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो का आधिकारिक राष्ट्रीय मुख्यालय एवं पंजीकृत कार्यालय शिव मंदिर मार्ग, मंडावली, दिल्ली - 110092 में स्थित है। हमारे क्षेत्रीय ब्यूरो मुंबई (वित्तीय राजधानी), बेंगलुरु (प्रौद्योगिकी हब), चेन्नई, कोलकाता, हैदराबाद और चंडीगढ़ में सक्रिय हैं।'
                      : 'NP News Metro’s official headquarters and registered office is located at Shiv Mandir Marg, Mandawali, Delhi - 110092, supported by specialized bureaus in Mumbai (Financial Markets), Bengaluru (Technology & AI), Chennai, Kolkata, Hyderabad, and Chandigarh.'}
                  </p>

                  <div className="p-4 bg-amber-50/60 border border-amber-200 rounded text-xs text-ink space-y-2.5">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950">
                      <Building className="w-4 h-4 text-amber-700" />
                      <span>{isHindi ? 'वैधानिक एवं संस्थागत पंजीकरण विवरण:' : 'Statutory & Institutional Registration Credentials:'}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="bg-white p-3 rounded border border-amber-200/90 shadow-2xs space-y-0.5">
                        <span className="text-[10px] text-ink-muted uppercase font-bold tracking-wider block">
                          {isHindi ? 'आरएनआई पंजीकरण संख्या:' : 'RNI Title Code / Reg. No:'}
                        </span>
                        <span className="font-mono font-bold text-ink text-sm block">
                          DEL HIN/2010/31544
                        </span>
                        <span className="text-[11px] text-ink-secondary block">
                          {isHindi ? 'द्वारा: मैट्रो मत दिल्ली' : 'by Metromat Delhi / मैट्रो मत दिल्ली'}
                        </span>
                      </div>
                      <div className="bg-white p-3 rounded border border-amber-200/90 shadow-2xs space-y-0.5">
                        <span className="text-[10px] text-ink-muted uppercase font-bold tracking-wider block">
                          {isHindi ? 'एमएसएमई / उद्यम पंजीकरण संख्या:' : 'MSME / Udyam Reg. No:'}
                        </span>
                        <span className="font-mono font-bold text-primary text-sm block">
                          UDYAM-DL-02-0131551
                        </span>
                        <span className="text-[11px] text-ink-secondary block">
                          {isHindi ? 'सूक्ष्म, लघु एवं मध्यम उद्यम मंत्रालय, भारत सरकार' : 'Ministry of Micro, Small & Medium Enterprises, Govt. of India'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )}

            {/* =========================================================================
                2. CONTACT US & TIP-OFFS
               ========================================================================= */}
            {currentPage === 'contact' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Mail className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-primary">
                      {isHindi ? 'संपर्क केंद्र' : 'Newsroom Directory & Inquiries'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'संपर्क करें' : 'Contact Us'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'प्रधान कार्यालय संपर्क विवरण, आधिकारिक पत्राचार एवं संदेश प्रपत्र' : 'Head office contact details, official correspondence, and newsroom communications'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Head Office */}
                  <div className="p-5 bg-surface-container/60 rounded border border-border-subtle space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                        <Building className="w-4 h-4 text-editorial-red" />
                        <span>{isHindi ? 'आधिकारिक कार्यालय (Official Address)' : 'Official Head Office'}</span>
                      </div>
                      <p className="text-xs text-ink leading-relaxed font-medium">
                        Shiv Mandir Marg, Mandawali<br />
                        Delhi - 110092
                      </p>
                    </div>
                    <div className="text-[11px] text-ink-muted bg-white p-2.5 rounded border border-border-subtle font-mono space-y-1">
                      <div><strong>{isHindi ? 'आरएनआई सं.:' : 'RNI No:'}</strong> DEL HIN/2010/31544 (by Metromat Delhi)</div>
                      <div><strong>{isHindi ? 'उद्यम पंजी.:' : 'MSME Reg.:'}</strong> <span className="font-bold text-primary">UDYAM-DL-02-0131551</span></div>
                    </div>
                  </div>

                  {/* Phone No */}
                  <div className="p-5 bg-surface-container/60 rounded border border-border-subtle space-y-3">
                    <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                      <Phone className="w-4 h-4 text-editorial-red" />
                      <span>{isHindi ? 'फोन नंबर (Phone No.)' : 'Phone No.'}</span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {isHindi ? 'सीधे संपर्क या सहायता के लिए:' : 'Direct helpline and phone contacts:'}
                    </p>
                    <div className="space-y-2 pt-1">
                      <a 
                        href="tel:9716125425" 
                        className="flex items-center gap-2.5 text-xs font-semibold text-ink hover:text-primary transition-colors font-mono p-2.5 bg-white rounded border border-border-subtle hover:border-primary"
                      >
                        <Phone className="w-3.5 h-3.5 text-editorial-red" />
                        <span>9716125425</span>
                      </a>
                      <a 
                        href="tel:9968219486" 
                        className="flex items-center gap-2.5 text-xs font-semibold text-ink hover:text-primary transition-colors font-mono p-2.5 bg-white rounded border border-border-subtle hover:border-primary"
                      >
                        <Phone className="w-3.5 h-3.5 text-editorial-red" />
                        <span>9968219486</span>
                      </a>
                    </div>
                  </div>

                  {/* Email ID */}
                  <div className="p-5 bg-surface-container/60 rounded border border-border-subtle space-y-3">
                    <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                      <Mail className="w-4 h-4 text-editorial-red" />
                      <span>{isHindi ? 'ईमेल आईडी (Email ID)' : 'Email ID'}</span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {isHindi ? 'संपादकीय एवं आधिकारिक पत्राचार के लिए:' : 'For editorial inquiries and correspondence:'}
                    </p>
                    <div className="pt-1">
                      <div className="p-2.5 bg-white border border-border-subtle rounded flex items-center justify-between gap-2">
                        <a 
                          href={`mailto:${CANONICAL_EMAIL}`} 
                          className="text-xs font-semibold text-ink hover:text-primary transition-colors font-mono break-all"
                        >
                          {CANONICAL_EMAIL}
                        </a>
                        <button 
                          type="button"
                          onClick={() => handleCopy(CANONICAL_EMAIL)} 
                          title={isHindi ? 'कॉपी करें' : 'Copy Email'}
                          className="p-1.5 text-ink-muted hover:text-primary cursor-pointer shrink-0"
                        >
                          {copiedEmail === CANONICAL_EMAIL ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Direct Message Form */}
                <div className="pt-4 border-t border-border-subtle">
                  <h3 className="font-serif text-lg font-bold text-ink mb-3">
                    {isHindi ? 'सीधा संदेश या समाचार सुझाव भेजें' : 'Send a Direct Message or Story Tip'}
                  </h3>

                  {formSubmitted ? (
                    <div className="p-6 bg-emerald-50 border border-emerald-200 rounded text-center space-y-2">
                      <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
                      <h4 className="font-serif text-lg font-bold text-ink">
                        {isHindi ? 'संदेश सफलतापूर्वक प्राप्त हुआ' : 'Message Successfully Transmitted'}
                      </h4>
                      <p className="text-xs text-ink-secondary max-w-md mx-auto">
                        {isHindi
                          ? 'धन्यवाद। आपका संदेश संपादकीय डेस्क को प्राप्त हो गया है। आवश्यक सत्यापन के बाद हमारी टीम आपसे संपर्क करेगी।'
                          : 'Thank you for reaching out. Your inquiry has been logged for our editorial desk.'}
                      </p>
                      <button 
                        type="button"
                        onClick={() => setFormSubmitted(false)}
                        className="mt-2 px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded cursor-pointer"
                      >
                        {isHindi ? 'नया संदेश भेजें' : 'Send Another Message'}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
                      {contactError && (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-900 space-y-1">
                          <div className="flex items-center gap-2 font-semibold">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>{contactError}</span>
                          </div>
                          <p className="text-[11px] text-rose-800 pl-6">
                            {isHindi ? 'आप सीधे इस ईमेल पर भी लिख सकते हैं: ' : 'You can also write directly to: '}
                            <a
                              href={`mailto:${CANONICAL_EMAIL}?subject=${encodeURIComponent(contactSubject || 'Newsroom Inquiry')}`}
                              className="font-mono font-bold underline"
                            >
                              {CANONICAL_EMAIL}
                            </a>
                          </p>
                        </div>
                      )}

                      {/* Honeypot field for spam bots */}
                      <div className="hidden" aria-hidden="true">
                        <label htmlFor="contact-website">Website</label>
                        <input
                          id="contact-website"
                          type="text"
                          name="website"
                          tabIndex={-1}
                          autoComplete="off"
                          value={contactWebsite}
                          onChange={(e) => setContactWebsite(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-bold uppercase text-ink mb-1">
                            {isHindi ? 'पूरा नाम' : 'Your Full Name'} *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={120}
                            value={contactName}
                            onChange={(e) => setContactName(e.target.value)}
                            placeholder={isHindi ? 'उदा. राकेश कुमार' : 'e.g. Rakesh Kumar'}
                            className="w-full p-2.5 bg-surface-container border border-border-subtle rounded text-xs text-ink focus:outline-hidden focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-ink mb-1">
                            {isHindi ? 'ईमेल पता' : 'Email Address'} *
                          </label>
                          <input
                            type="email"
                            required
                            maxLength={160}
                            value={contactEmail}
                            onChange={(e) => setContactEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-full p-2.5 bg-surface-container border border-border-subtle rounded text-xs text-ink focus:outline-hidden focus:border-primary"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-bold uppercase text-ink mb-1">
                            {isHindi ? 'फोन / मोबाइल नंबर (वैकल्पिक)' : 'Phone Number (Optional)'}
                          </label>
                          <input
                            type="tel"
                            maxLength={30}
                            value={contactPhone}
                            onChange={(e) => setContactPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full p-2.5 bg-surface-container border border-border-subtle rounded text-xs text-ink focus:outline-hidden focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-ink mb-1">
                            {isHindi ? 'संबंधित विभाग / डेस्क' : 'Department / Desk'} *
                          </label>
                          <select 
                            aria-label="Select Desk" 
                            value={contactDesk}
                            onChange={(e) => setContactDesk(e.target.value)}
                            className="w-full p-2.5 bg-surface-container border border-border-subtle rounded text-xs text-ink focus:outline-hidden focus:border-primary"
                          >
                            <option value="Confidential News Tip / Whistleblower">{isHindi ? 'गोपनीय व्हिसलब्लोअर सुझाव / दस्तावेज' : 'Confidential News Tip / Whistleblower'}</option>
                            <option value="Editorial News Desk / Story Idea">{isHindi ? 'संपादकीय प्रश्न एवं समाचार कवरेज' : 'Editorial News Desk / Story Idea'}</option>
                            <option value="Correction / Fact-Check Request">{isHindi ? 'तथ्य सुधार एवं संशोधन अनुरोध' : 'Correction / Fact-Check Request'}</option>
                            <option value="Letters to the Editor">{isHindi ? 'संपादक के नाम पत्र (Letters to Editor)' : 'Letters to the Editor'}</option>
                            <option value="Advertising & Sponsorships">{isHindi ? 'विज्ञापन एवं ब्रांड साझेदारी' : 'Advertising & Sponsorships'}</option>
                            <option value="Legal & Grievance Redressal">{isHindi ? 'कानूनी एवं शिकायत निवारण' : 'Legal & Grievance Redressal'}</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold uppercase text-ink mb-1">
                          {isHindi ? 'विषय' : 'Subject'} *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={200}
                          value={contactSubject}
                          onChange={(e) => setContactSubject(e.target.value)}
                          placeholder={isHindi ? 'संदेश का संक्षिप्त शीर्षक...' : 'Brief summary of your query or tip...'}
                          className="w-full p-2.5 bg-surface-container border border-border-subtle rounded text-xs text-ink focus:outline-hidden focus:border-primary"
                        />
                      </div>

                      <div>
                        <label className="block font-bold uppercase text-ink mb-1">
                          {isHindi ? 'विस्तृत संदेश / साक्ष्य विवरण' : 'Detailed Message / Documentation Notes'} *
                        </label>
                        <textarea
                          rows={4}
                          required
                          maxLength={4000}
                          value={contactMessage}
                          onChange={(e) => setContactMessage(e.target.value)}
                          placeholder={isHindi ? 'कृपया सत्यापन योग्य विवरण, संदर्भ या प्रश्न लिखें...' : 'Provide background context, document references, or your specific questions...'}
                          className="w-full p-2.5 bg-surface-container border border-border-subtle rounded text-xs text-ink focus:outline-hidden focus:border-primary leading-relaxed"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="submit"
                          disabled={isSubmittingContact}
                          className="bg-primary hover:bg-primary-container disabled:opacity-60 text-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider rounded transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
                        >
                          {isSubmittingContact ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                          <span>{isSubmittingContact ? (isHindi ? 'भेजा जा रहा है...' : 'Submitting...') : (isHindi ? 'न्यूज़रूम को प्रेषित करें' : 'Submit to Newsroom')}</span>
                        </button>

                        <a
                          href={`mailto:${CANONICAL_EMAIL}`}
                          className="text-[11px] font-mono text-ink-secondary hover:text-primary underline"
                        >
                          {isHindi ? `वैकल्पिक ईमेल: ${CANONICAL_EMAIL}` : `Direct email: ${CANONICAL_EMAIL}`}
                        </a>
                      </div>
                    </form>
                  )}
                </div>
              </article>
            )}

            {/* =========================================================================
                3. PRIVACY POLICY
               ========================================================================= */}
            {currentPage === 'privacy' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Lock className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                      {isHindi ? 'डेटा सुरक्षा एवं निजता' : 'Data Protection & Compliance'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'गोपनीयता नीति (Privacy Policy)' : 'Privacy Policy'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'अंतिम अद्यतन: दिसंबर 2026 • डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम 2023 के अनुरूप' : 'Last Updated: December 2026 • Compliant with Digital Personal Data Protection Act, 2023 & IT Act, 2000'}
                  </p>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो (NP News Metro — npnewsmetro.com) अपने पाठकों, ग्राहकों और उपयोगकर्ताओं की निजता का पूर्ण सम्मान करता है। यह गोपनीयता नीति स्पष्ट करती है कि जब आप हमारी वेबसाइट, ई-पेपर, आरएसएस फ़ीड या डिजिटल सेवाओं का उपयोग करते हैं, तो हम आपकी जानकारी को किस प्रकार एकत्रित, उपयोग, सुरक्षित और संसाधित करते हैं।'
                      : 'NP News Metro ("we", "our", or "us", accessible via npnewsmetro.com) is committed to protecting the privacy, confidentiality, and data sovereignty of our readers. This Privacy Policy details the types of information we collect, how it is processed, and the measures we undertake to safeguard your personal data in accordance with the Digital Personal Data Protection Act, 2023 (DPDP Act) and the Information Technology Act, 2000.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '१. हम क्या जानकारी एकत्रित करते हैं' : '1. Information We Collect'}
                  </h3>
                  <div className="space-y-2">
                    <p>
                      <strong>A. {isHindi ? 'उपयोगकर्ता द्वारा स्वेच्छा से दी गई जानकारी:' : 'Information Voluntarily Provided:'}</strong>{' '}
                      {isHindi
                        ? 'जब आप हमारे दैनिक न्यूज़लेटर "The Morning Executive Briefing" की सदस्यता लेते हैं, टिप्पणी पोस्ट करते हैं, या संपर्क फ़ॉर्म के माध्यम से संदेश भेजते हैं, तो हम आपका नाम, ईमेल पता और संदेश विवरण प्राप्त करते हैं।'
                        : 'When you subscribe to executive newsletters, submit comments, or contact our newsroom, you may provide identifying data such as your name, email address, and message contents.'}
                    </p>
                    <p>
                      <strong>B. {isHindi ? 'स्वचालित तकनीकी डेटा (Log Data & Telemetry):' : 'Automated Log & Device Data:'}</strong>{' '}
                      {isHindi
                        ? 'वेबसाइट सुरक्षा, स्पैम नियंत्रण और कोर वेब विटल्स (Core Web Vitals) निगरानी के लिए हमारा सर्वर स्वचालित रूप से इंटरनेट प्रोटोकॉल (IP) पता, ब्राउज़र का प्रकार, ऑपरेटिंग सिस्टम, रेफ़रर यूआरएल और पृष्ठ दृश्य अवधि रिकॉर्ड कर सकता है।'
                        : 'For security monitoring, spam prevention, and Core Web Vitals optimization, our servers automatically log technical metadata such as anonymized IP addresses, browser user-agents, operating systems, referring URLs, and timestamps.'}
                    </p>
                  </div>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '२. कुकीज़, वेब बीकन और Google AdSense' : '2. Cookies, Web Beacons & Google AdSense'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो पाठक अनुभव को सुगम बनाने, भाषा प्राथमिकताएं (हिंदी/अंग्रेजी) सहेजने और प्रासंगिक डिजिटल सामग्री प्रदर्शित करने के लिए कुकीज़ का उपयोग करता है।'
                      : 'We utilize standard HTTP cookies, local storage identifiers, and web beacons to preserve language selections (Hindi/English), secure sessions, and deliver high-performance editorial feeds.'}
                  </p>
                  <div className="p-3.5 bg-surface-container/70 border border-border-subtle rounded text-xs space-y-1.5">
                    <strong className="text-ink block">{isHindi ? 'तृतीय-पक्ष विज्ञापन एवं Google AdSense प्रकटीकरण:' : 'Third-Party Advertising & Google AdSense Disclosure:'}</strong>
                    <p>
                      {isHindi
                        ? 'Google एक तृतीय-पक्ष विक्रेता के रूप में हमारी साइट पर विज्ञापन प्रदर्शित करने के लिए कुकीज़ (जैसे DART कुकी) का उपयोग करता है। उपयोगकर्ता Google के विज्ञापन सेटिंग्स (adssettings.google.com) पर जाकर व्यक्तिगत विज्ञापनों से बाहर निकलने (Opt-out) का विकल्प चुन सकते हैं।'
                        : 'Google, as a third-party vendor, uses cookies to serve advertisements on npnewsmetro.com. Google\'s use of advertising cookies enables it and its partners to serve ads based on your visits to our site and other destinations across the web. You may opt out of personalized advertising by visiting Google Ads Settings (https://adssettings.google.com) or www.aboutads.info.'}
                    </p>
                  </div>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '३. डेटा का उपयोग और नो-सेल गारंटी' : '3. How We Use Your Data & Zero-Sale Guarantee'}
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-xs">
                    <li>{isHindi ? 'मांगी गई समाचार सामग्री, संपादकीय विश्लेषण और दैनिक ब्रीफिंग वितरित करने के लिए।' : 'To deliver requested news dispatches, breaking alerts, and editorial newsletters.'}</li>
                    <li>{isHindi ? 'साइबर हमलों, डीडीओएस (DDoS) और स्पैम टिप्पणियों से वेबसाइट की सुरक्षा के लिए।' : 'To prevent malicious cyber attacks, unauthorized scraping, and spam submissions.'}</li>
                    <li>{isHindi ? 'हम पाठकों का व्यक्तिगत डेटा किसी भी तृतीय-पक्ष डेटा ब्रोकर या विज्ञापनदाता को कभी नहीं बेचते हैं।' : 'We NEVER sell, monetize, rent, or trade reader personal data to third-party brokers or aggregators.'}</li>
                  </ul>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '४. डेटा सुरक्षा एवं उपयोगकर्ता अधिकार' : '4. Data Security & Your Legal Rights'}
                  </h3>
                  <p>
                    {isHindi
                      ? `हम आपकी जानकारी को एन्क्रिप्टेड प्रोटोकॉल (TLS 1.3/HTTPS) और आधुनिक क्लाउड सुरक्षा के साथ सुरक्षित रखते हैं। पाठकों को अपनी व्यक्तिगत जानकारी देखने, सुधारने या स्थायी रूप से हटाने के लिए ${CANONICAL_EMAIL} पर संपर्क करने का पूरा अधिकार है।`
                      : `All data transmissions are protected via modern TLS 1.3 encryption. Under the DPDP Act 2023, you retain the full right to access, rectify, or request permanent deletion of your stored information by contacting our Data Protection Desk at ${CANONICAL_EMAIL}.`}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '५. बच्चों की गोपनीयता' : '5. Children\'s Privacy'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'हमारी वेबसाइट 13 वर्ष से कम आयु के बच्चों के लिए अभिप्रेत नहीं है और हम जानबूझकर बच्चों की व्यक्तिगत जानकारी एकत्र नहीं करते हैं।'
                      : 'NP News Metro is an adult news and current-affairs platform. We do not knowingly solicit or collect personal identifying data from children under 13.'}
                  </p>

                  <div className="p-3.5 bg-surface-container/70 border border-border-subtle rounded text-xs space-y-1.5 font-sans mt-4">
                    <strong className="text-ink block text-xs">
                      {isHindi ? 'डेटा नियंत्रक एवं प्रकाशक संस्था विवरण:' : 'Data Controller & Registered Publisher Details:'}
                    </strong>
                    <div className="font-mono text-[11px] text-ink-secondary flex flex-wrap gap-x-3 gap-y-1">
                      <span><strong>Entity:</strong> {CANONICAL_ENTITY}</span>
                      <span>•</span>
                      <span><strong>MSME Reg.:</strong> <span className="font-bold text-primary">UDYAM-DL-02-0131551</span></span>
                      <span>•</span>
                      <span><strong>RNI Reg.:</strong> DEL HIN/2010/31544</span>
                    </div>
                    <p className="text-[11px] font-mono text-ink-secondary">
                      <strong>Grievance Officer:</strong> {GRIEVANCE_OFFICER} • <strong>Email:</strong> {CANONICAL_EMAIL}
                    </p>
                    <p className="text-[11px] font-mono text-ink-secondary">
                      <strong>Official Address:</strong> Shiv Mandir Marg, Mandawali, Delhi - 110092
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {isHindi ? 'डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम 2023 और आईटी नियमों के तहत पंजीकृत एवं अनुपालित।' : 'Registered and compliant under the Digital Personal Data Protection Act, 2023 & Information Technology Rules.'}
                    </p>
                  </div>
                </div>
              </article>
            )}

            {/* =========================================================================
                4. DISCLAIMER
               ========================================================================= */}
            {currentPage === 'disclaimer' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-bold uppercase tracking-widest text-amber-800">
                      {isHindi ? 'कानूनी अस्वीकरण' : 'Legal & Editorial Disclaimer'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'अस्वीकरण (Disclaimer)' : 'Disclaimer & Terms of Notice'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'समाचार, वित्तीय बाज़ार विश्लेषण, राय एवं तृतीय-पक्ष संदर्भ संबंधी घोषणाएं' : 'Factual reporting, financial analysis, healthcare information, opinion columns, and external link disclaimers'}
                  </p>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-950 space-y-2">
                    <div>
                      <strong className="block font-bold mb-1">
                        {isHindi ? 'सामान्य सूचनात्मक प्रकटीकरण एवं वैधानिक पंजीकरण:' : 'General Information Disclosure & Statutory Registrations:'}
                      </strong>
                      <p>
                        {isHindi
                          ? 'एनपी न्यूज़ मेट्रो (npnewsmetro.com) पर प्रकाशित सभी समाचार, विश्लेषण, लेख और मल्टीमीडिया सामग्री केवल सामान्य जन-जागरूकता, शिक्षा और निष्पक्ष सूचना के उद्देश्य से प्रस्तुत की जाती है।'
                          : 'All news reports, investigative analyses, articles, and multimedia assets published on NP News Metro are provided for general informational, educational, and public interest purposes only.'}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-amber-200 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-amber-900">
                      <span><strong>RNI Reg.:</strong> DEL HIN/2010/31544</span>
                      <span>•</span>
                      <span><strong>MSME / Udyam Reg.:</strong> <span className="font-bold text-primary">UDYAM-DL-02-0131551</span></span>
                      <span>•</span>
                      <span>Govt. of India</span>
                    </div>
                  </div>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '१. वित्तीय, शेयर बाज़ार एवं निवेश अस्वीकरण' : '1. Financial Markets & Investment Disclaimer'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'शेयर बाज़ार (BSE Sensex, NSE Nifty), म्यूचुअल फंड, इक्विटी, क्रिप्टोकरेंसी, कमोडिटी और आर्थिक नीतियों पर प्रकाशित रिपोर्ट विशुद्ध रूप से पत्रकारिता विश्लेषण हैं। यह किसी भी प्रकार की वित्तीय सलाह, निवेश सिफ़ारिश या स्टॉक टिप नहीं है। एनपी न्यूज़ मेट्रो सेबी (SEBI) पंजीकृत निवेश सलाहकार नहीं है। कोई भी वित्तीय निर्णय लेने से पहले कृपया प्रमाणित वित्तीय योजनाकार (Certified Financial Planner) से परामर्श करें।'
                      : 'All coverage of stock markets (BSE Sensex, NSE Nifty), equities, mutual funds, cryptocurrency, macroeconomic trends, and corporate earnings is journalistic in nature and DOES NOT constitute financial, investment, legal, or tax advice. NP News Metro is NOT a SEBI-registered investment advisor. Readers must conduct independent due diligence or consult licensed financial advisors before executing any financial trades.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '२. स्वास्थ्य एवं चिकित्सा संबंधी अस्वीकरण' : '2. Health, Medical & Wellness Disclaimer'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'स्वास्थ्य, जीवनशैली और कल्याण से जुड़े लेख केवल सामान्य जानकारी के लिए हैं और यह पेशेवर चिकित्सा सलाह, निदान या नैदानिक उपचार का विकल्प नहीं हैं। स्वास्थ्य संबंधी किसी भी प्रश्न के लिए हमेशा योग्य चिकित्सक से संपर्क करें।'
                      : 'Articles addressing health, nutrition, wellness, and medical science are for general awareness and are not a substitute for professional medical advice, clinical diagnosis, or treatment by a qualified healthcare practitioner.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '३. विचार एवं स्तंभकारों की व्यक्तिगत राय' : '3. Opinion Columns & Guest Analyses'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'विचार (Opinion), संपादकीय स्तंभ और विश्लेषण अनुभाग में व्यक्त किए गए विचार पूरी तरह से संबंधित लेखकों के हैं। ये विचार आवश्यक रूप से एनपी न्यूज़ मेट्रो या इसके संपादकीय बोर्ड के आधिकारिक रुख को प्रतिबिंबित नहीं करते हैं।'
                      : 'Views and conclusions expressed in Opinion essays, Guest Columns, Letters to the Editor, and Editorial analyses are exclusively those of the individual authors and do not necessarily reflect the official editorial stance of NP News Metro.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '४. बाहरी वेबसाइट लिंक एवं तृतीय-पक्ष विज्ञापन' : '4. External Hyperlinks & Commercial Ads'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'हमारी वेबसाइट में संदर्भ या सूचना के लिए तृतीय-पक्ष वेबसाइटों के लिंक हो सकते हैं। हम बाहरी साइटों की सामग्री या गोपनीयता नीतियों के लिए उत्तरदायी नहीं हैं। प्रायोजित विज्ञापनों में किए गए दावों की संपूर्ण जिम्मेदारी संबंधित विज्ञापनदाता की होती है।'
                      : 'Our website may contain hyperlinks to external government portals, reference archives, or third-party platforms. NP News Metro does not endorse or assume liability for external content. Commercial claims within advertisements are the sole legal responsibility of the respective advertiser.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '५. फेयर यूज़ (Fair Dealing) कॉपीराइट प्रकटीकरण' : '5. Fair Dealing & Copyright Disclosure'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'समाचार समीक्षा, आलोचना और सार्वजनिक रिपोर्टिंग के दौरान उद्धृत सामग्री या स्क्रीनशॉट का उपयोग भारतीय कॉपीराइट अधिनियम, 1957 की धारा 52 के "Fair Dealing" प्रावधानों के तहत किया जाता है।'
                      : 'Quotes, brief excerpts, press photographs, and social media embeds utilized during news reviews and investigative commentary are published under the "Fair Dealing" statutory provisions of Section 52 of the Indian Copyright Act, 1957.'}
                  </p>
                </div>
              </article>
            )}

            {/* =========================================================================
                5. TERMS & CONDITIONS
               ========================================================================= */}
            {currentPage === 'terms' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Scale className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                      {isHindi ? 'कानूनी नियम एवं उपयोग की शर्तें' : 'Legal Agreement & User Terms'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'सेवा की शर्तें (Terms & Conditions)' : 'Terms & Conditions of Service'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'अंतिम अद्यतन: दिसंबर 2026 • वेबसाइट एवं डिजिटल सेवाओं के उपयोग संबंधी नियम' : 'Last Updated: December 2026 • Legally binding terms governing access to npnewsmetro.com'}
                  </p>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो (npnewsmetro.com) पर आने या इसका उपयोग करने पर, आप इन नियमों और शर्तों से पूर्णतः बंधे रहने के लिए सहमत होते हैं। यदि आप इन शर्तों से सहमत नहीं हैं, तो कृपया हमारी सेवाओं का उपयोग न करें।'
                      : 'By accessing, browsing, reading, or interacting with NP News Metro (npnewsmetro.com) and associated digital feeds, you agree to be legally bound by these Terms and Conditions. If you do not agree with any part of these terms, please discontinue use immediately.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '१. बौद्धिक संपदा अधिकार एवं कॉपीराइट' : '1. Intellectual Property & Copyright Protection'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'वेबसाइट पर उपलब्ध सभी समाचार रिपोर्ट, लेख, हेडलाइंस, ग्राफिक्स, लोगो, वीडियो, पॉडकास्ट और कोड एनपी न्यूज़ मेट्रो मीडिया नेटवर्क प्रा. लि. (उद्यम पंजी. सं.: UDYAM-DL-02-0131551, आरएनआई पंजी. सं.: DEL HIN/2010/31544) की अनन्य बौद्धिक संपदा हैं। पूर्व लिखित अनुमति के बिना किसी भी सामग्री की नकल, पुनर्प्रकाशन, सिंडिकेशन, वेब स्क्रैपिंग या एआई (AI) मॉडल प्रशिक्षण में उपयोग पूर्णतः प्रतिबंधित है।'
                      : 'All articles, investigative reports, photographs, graphics, videos, codebases, audio assets, trademarks, and masthead branding on npnewsmetro.com are the exclusive intellectual property of NP News Metro Media Network Pvt. Ltd. (MSME Udyam Reg. No.: UDYAM-DL-02-0131551, RNI Reg. No.: DEL HIN/2010/31544) and protected under Indian and international copyright treaties. Unauthorized reproduction, syndication, commercial scraping, or ingestion into Artificial Intelligence (AI) training datasets without explicit prior written license is strictly prohibited.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '२. उपयोगकर्ता आचरण एवं टिप्पणी नीति' : '2. User Conduct & Community Guidelines'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'पाठक टिप्पणियों या संवाद में मानहानिकारक, अश्लील, भड़काऊ, सांप्रदायिक, देशविरोधी या किसी तीसरे पक्ष के कॉपीराइट का उल्लंघन करने वाली सामग्री पोस्ट नहीं करेंगे। एनपी न्यूज़ मेट्रो को किसी भी आपत्तिजनक टिप्पणी को हटाने का पूर्ण अधिकार है।'
                      : 'When participating in comment threads or submitting letters to the editor, users agree not to post content that is defamatory, libelous, obscene, communally inciting, harassing, unlawful, or infringing upon third-party intellectual property. We reserve the absolute right to moderate, edit, or delete any comment violating these standards.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '३. दायित्व की सीमा (Limitation of Liability)' : '3. Limitation of Liability'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो या इसके कर्मचारी किसी भी प्रत्यक्ष, अप्रत्यक्ष, आकस्मिक या परिणामी नुकसान के लिए उत्तरदायी नहीं होंगे जो इस वेबसाइट के उपयोग या अनुपलब्धता से उत्पन्न हो सकता है।'
                      : 'To the maximum extent permitted under applicable law, NP News Metro, its directors, editors, journalists, and affiliates shall not be liable for any direct, indirect, incidental, punitive, or consequential damages resulting from the use or inability to access our digital platforms.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '४. डिजिटल मीडिया आचार संहिता एवं शिकायत निवारण अधिकारी' : '4. Statutory Grievance Redressal Mechanism (IT Rules 2021)'}
                  </h3>
                  <div className="p-4 bg-surface-container/70 border border-border-subtle rounded space-y-2 text-xs">
                    <p className="text-ink">
                      {isHindi
                        ? 'सूचना प्रौद्योगिकी (मध्यवर्ती दिशानिर्देश और डिजिटल मीडिया आचार संहिता) नियम, 2021 के अनुपालन में, हमारी संस्था ने एक समर्पित शिकायत निवारण अधिकारी नियुक्त किया है:'
                        : 'In accordance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, grievances regarding published digital content can be submitted to our designated Grievance Officer:'}
                    </p>
                    <div className="bg-white p-3 rounded border border-border-subtle space-y-1 font-mono text-[11px] text-ink">
                      <p><strong>Publisher Entity:</strong> {CANONICAL_ENTITY} (UDYAM-DL-02-0131551 | RNI: DEL HIN/2010/31544)</p>
                      <p><strong>Grievance Officer:</strong> {GRIEVANCE_OFFICER} (Legal & Editorial Compliance)</p>
                      <p><strong>Email:</strong> {CANONICAL_EMAIL}</p>
                      <p><strong>Official Address:</strong> {CANONICAL_ENTITY}, Shiv Mandir Marg, Mandawali, Delhi - 110092</p>
                      <p><strong>Response Timeline:</strong> Acknowledgment within 24 hours; resolution within 15 days as mandated by law.</p>
                    </div>
                  </div>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-2">
                    {isHindi ? '५. क्षेत्राधिकार एवं कानून' : '5. Governing Law & Jurisdiction'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'ये नियम भारत गणराज्य के कानूनों द्वारा शासित होंगे और किसी भी विवाद की स्थिति में केवल नई दिल्ली स्थित सक्षम न्यायालयों का विशेष क्षेत्राधिकार होगा।'
                      : 'These Terms shall be governed and interpreted under the laws of the Republic of India. Any legal disputes arising out of these terms shall be subject to the exclusive jurisdiction of the competent courts in New Delhi, India.'}
                  </p>
                </div>
              </article>
            )}

            {/* =========================================================================
                7. CODE OF ETHICS & STANDARDS
               ========================================================================= */}
            {currentPage === 'ethics' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span className="text-xs font-bold uppercase tracking-widest text-emerald-800">
                      {isHindi ? 'पत्रकारिता मानक' : 'Journalistic Integrity & Ethics'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'आचार संहिता एवं सत्यापन नीति' : 'Code of Ethics & Verification Policy'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'भारतीय प्रेस परिषद और अंतरराष्ट्रीय तथ्य-जांच मानकों के अनुरूप संपादकीय दिशानिर्देश' : 'Standards of sourcing, conflict of interest avoidance, and verified fact-checking'}
                  </p>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो भारतीय प्रेस परिषद (Press Council of India) द्वारा निर्धारित आचार संहिता और नैतिक पत्रकारिता के वैश्विक मानकों का कठोरता से पालन करता है।'
                      : 'NP News Metro operates in strict adherence to the professional norms articulated by the Press Council of India and independent journalistic fact-checking protocols.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-1">
                    {isHindi ? '१. स्रोत एवं उद्धरण मानक' : '1. Sourcing & Attribution Standards'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'प्रत्येक समाचार में प्राथमिक दस्तावेजी संदर्भ या ऑन-रिकॉर्ड अधिकारियों का नाम दिया जाता है। अनाम स्रोतों का उपयोग केवल तब किया जाता है जब स्रोत के जीवन या आजीविका को गंभीर खतरा हो।'
                      : 'Stories rely on named, on-the-record primary sources whenever feasible. Confidential sourcing is permitted only under strict editorial oversight when disclosing an identity exposes a whistleblower to severe professional or physical peril.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-1">
                    {isHindi ? '२. हितों का टकराव (Conflict of Interest)' : '2. Conflicts of Interest'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'हमारे पत्रकार उन कंपनियों, राजनीतिक दलों या संगठनों से उपहार, यात्रा प्रायोजन या वित्तीय लाभ स्वीकार नहीं करते हैं जिन्हें वे कवर करते हैं।'
                      : 'Our reporters and editors are strictly forbidden from accepting gifts, hospitality, subsidized travel, or financial consideration from entities or political entities they cover.'}
                  </p>

                  <h3 className="font-serif text-base sm:text-lg font-bold text-ink pt-1">
                    {isHindi ? '३. संस्थागत स्वामित्व एवं वैधानिक पंजीकरण' : '3. Institutional Ownership & Regulatory Disclosures'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'एनपी न्यूज़ मेट्रो भारत सरकार के सूक्ष्म, लघु एवं मध्यम उद्यम मंत्रालय के अंतर्गत पंजीकृत (उद्यम पंजीकरण संख्या: UDYAM-DL-02-0131551) तथा भारत के समाचार पत्रों के पंजीयक (आरएनआई पंजीकरण संख्या: DEL HIN/2010/31544) के तहत संचालित एक स्वतंत्र राष्ट्रीय डिजिटल समाचार पत्र है।'
                      : 'NP News Metro is an independent digital news organization operating under official Government of India registrations: MSME Udyam Registration No. UDYAM-DL-02-0131551 (Ministry of MSME) and RNI Title Code / Reg. No. DEL HIN/2010/31544 (by Metromat Delhi).'}
                  </p>
                </div>
              </article>
            )}

            {/* =========================================================================
                8. CORRECTIONS & GRIEVANCE
               ========================================================================= */}
            {currentPage === 'corrections' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertCircle className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-editorial-red">
                      {isHindi ? 'सटीकता एवं जवाबदेही' : 'Accuracy & Accountability'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'सुधार नीति एवं शिकायत निवारण' : 'Corrections Policy & Grievance Redressal'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'तथ्य संशोधन तंत्र और वैधानिक शिकायत निवारण प्रक्रिया' : 'Transparent correction workflow, retractation guidelines, and statutory redressal'}
                  </p>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <p>
                    {isHindi
                      ? 'जब किसी प्रकाशित लेख में तथ्यात्मक त्रुटि पाई जाती है, तो एनपी न्यूज़ मेट्रो तुरंत और पारदर्शी रूप से रिकॉर्ड को सही करता है।'
                      : 'When an error of fact occurs in any published report, NP News Metro rectifies the public record immediately and visibly with an unmissable correction notice.'}
                  </p>

                  <div className="p-4 bg-amber-50 border border-amber-200 rounded text-xs text-amber-950 space-y-1">
                    <strong className="block font-bold mb-1">{isHindi ? 'मानक सुधार सूचना प्रारूप:' : 'Standard Correction Notice Format:'}</strong>
                    <p className="font-mono bg-white p-2.5 rounded border border-amber-200 text-[11px]">
                      {isHindi
                        ? '“संशोधन सूचना: इस रिपोर्ट के पूर्व संस्करण में [तथ्य] दिया गया था। इसे सही तथ्य [सटीक विवरण] दर्शाने हेतु अपडेट किया गया है। संशोधित समय: [दिनांक एवं समय]”'
                        : '“Correction Notice: An earlier version of this dispatch incorrectly stated [Fact]. It has been updated to reflect [Verified Fact]. Updated on: [Timestamp]”'}
                    </p>
                  </div>

                  <p>
                    {isHindi ? 'पाठक किसी भी तथ्यात्मक त्रुटि की सूचना सीधे भेज सकते हैं:' : 'Readers can notify our fact-checking desk of any discrepancy directly at:'}{' '}
                    <a href={`mailto:${CANONICAL_EMAIL}`} className="text-ink font-mono text-xs font-bold underline">{CANONICAL_EMAIL}</a>
                  </p>

                  <div className="p-3 bg-surface-container/60 rounded border border-border-subtle text-xs space-y-1 font-mono">
                    <p className="text-ink font-sans font-bold text-[11px]">
                      {isHindi ? 'वैधानिक अनुपालन एवं शिकायत निवारण अधिकारी:' : 'Statutory Redressal & Grievance Officer:'}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      <strong>Entity:</strong> {CANONICAL_ENTITY} • <strong>Grievance Officer:</strong> {GRIEVANCE_OFFICER} • <strong>Email:</strong> {CANONICAL_EMAIL}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      MSME Reg: <strong className="text-primary font-bold">UDYAM-DL-02-0131551</strong> • RNI Reg: <strong>DEL HIN/2010/31544</strong>
                    </p>
                  </div>
                </div>
              </article>
            )}

            {/* =========================================================================
                9. ADVERTISE WITH US
               ========================================================================= */}
            {currentPage === 'advertise' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <DollarSign className="w-4 h-4 text-secondary-gold" />
                    <span className="text-xs font-bold uppercase tracking-widest text-secondary">
                      {isHindi ? 'वाणिज्यिक साझेदारी' : 'Commercial Partnerships & Reach'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'एनपी न्यूज़ मेट्रो के साथ विज्ञापन करें' : 'Advertise with NP News Metro'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'द्विभाषी (हिन्दी एवं अंग्रेजी) राष्ट्रीय समाचार मंच पर ब्रांड साझेदारी और प्रायोजित अभियान' : 'Brand-safe editorial sponsorships and direct advertising across our bilingual Hindi & English digital platform'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="p-4 bg-surface-container/70 rounded border border-border-subtle">
                    <span className="text-lg font-serif font-bold text-primary block mb-1">{isHindi ? 'द्विभाषी मंच' : 'Bilingual Edition'}</span>
                    <span className="text-xs font-bold text-ink">{isHindi ? 'हिन्दी एवं अंग्रेजी कवरेज' : 'Hindi & English Coverage'}</span>
                    <span className="text-[11px] text-ink-secondary block mt-0.5">{isHindi ? 'राष्ट्रीय और क्षेत्रीय पाठक वर्ग' : 'National & regional desks'}</span>
                  </div>
                  <div className="p-4 bg-surface-container/70 rounded border border-border-subtle">
                    <span className="text-lg font-serif font-bold text-primary block mb-1">{isHindi ? 'संपादकीय गुणवत्ता' : 'Brand-Safe Context'}</span>
                    <span className="text-xs font-bold text-ink">{isHindi ? 'तथ्य-आधारित पत्रकारिता' : 'Verified Journalism'}</span>
                    <span className="text-[11px] text-ink-secondary block mt-0.5">{isHindi ? 'स्पष्ट रूप से चिह्नित विज्ञापन' : 'Clearly labeled sponsored units'}</span>
                  </div>
                  <div className="p-4 bg-surface-container/70 rounded border border-border-subtle">
                    <span className="text-lg font-serif font-bold text-primary block mb-1">{isHindi ? 'सीधी साझेदारी' : 'Direct Campaigns'}</span>
                    <span className="text-xs font-bold text-ink">{isHindi ? 'लचीले डिस्प्ले प्रारूप' : 'Flexible Ad Formats'}</span>
                    <span className="text-[11px] text-ink-secondary block mt-0.5">{isHindi ? 'हेडर, आर्टिकल व न्यूज़लेटर' : 'Header, article & briefing slots'}</span>
                  </div>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-3 leading-relaxed">
                  <h3 className="font-serif text-base font-bold text-ink">
                    {isHindi ? 'उपलब्ध विज्ञापन एवं प्रायोजन प्रारूप' : 'Available Advertising Solutions'}
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-xs">
                    <li><strong>Display & Rich Media:</strong> Header leaderboards, sidebar units, and responsive in-article placements.</li>
                    <li><strong>Morning Briefing Sponsorships:</strong> Brand integration within our daily editorial email briefing.</li>
                    <li><strong>Sponsored Brand Features:</strong> Clearly labeled commercial features separate from independent newsroom reporting.</li>
                    <li><strong>Video Hub & Multimedia Sponsorships:</strong> Contextual brand placements alongside video journalism dispatches.</li>
                  </ul>

                  <p className="pt-2">
                    {isHindi ? 'मीडिया किट (Media Kit), दर कार्ड और कस्टमाइज़्ड प्रायोजन के लिए संपर्क करें:' : 'For our Media Kit, rate card, and bespoke brand solutions, contact our commercial desk at:'}{' '}
                    <a href={`mailto:${CANONICAL_EMAIL}`} className="text-ink font-mono text-xs font-bold underline">{CANONICAL_EMAIL}</a>
                  </p>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5 font-sans mt-3">
                    <span className="font-bold text-slate-800 uppercase tracking-wide text-[10px] block">
                      {isHindi ? 'कॉर्पोरेट बिलिंग एवं संस्थागत साख:' : 'Corporate Billing & Institutional Credentials:'}
                    </span>
                    <p className="font-mono text-[11px] text-slate-700">
                      <strong>Entity:</strong> {CANONICAL_ENTITY} • <strong>MSME / Udyam Reg.:</strong> <span className="font-bold text-primary">UDYAM-DL-02-0131551</span> • <strong>RNI Reg.:</strong> DEL HIN/2010/31544
                    </p>
                    <p className="font-mono text-[11px] text-slate-700">
                      <strong>Official Address:</strong> Shiv Mandir Marg, Mandawali, Delhi - 110092
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {isHindi ? 'सरकारी एवं निजी निविदाओं, डीएवीपी (CBC) और ब्रांड अभियानों हेतु पूर्णतः अनुपालित।' : 'Fully accredited and compliant for public sector tenders, Central Bureau of Communication (CBC/DAVP) rosters, and enterprise brand partnerships.'}
                    </p>
                  </div>
                </div>
              </article>
            )}

            {/* =========================================================================
                10. COOKIE POLICY
               ========================================================================= */}
            {currentPage === 'cookie-policy' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                      {isHindi ? 'कुकी सेटिंग्स एवं प्राथमिकताएं' : 'Cookie Preferences & Management'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'कुकी नीति (Cookie Policy)' : 'Cookie Policy'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'कुकीज़ के प्रकार, उनके उपयोग और ब्राउज़र नियंत्रण संबंधी जानकारी' : 'How we use essential, analytics, and advertising cookies on npnewsmetro.com'}
                  </p>
                </div>

                <div className="prose text-xs sm:text-sm text-ink-secondary space-y-4 leading-relaxed">
                  <p>
                    {isHindi
                      ? 'यह कुकी नीति बताती है कि जब आप हमारी वेबसाइट पर आते हैं तो हम कुकीज़ और समान तकनीकों का उपयोग कैसे करते हैं।'
                      : 'This Cookie Policy explains how NP News Metro uses cookies, local storage, and related technologies to recognize you when you visit our website.'}
                  </p>

                  <h3 className="font-serif text-base font-bold text-ink">
                    {isHindi ? 'हमारे द्वारा उपयोग की जाने वाली कुकीज़:' : 'Categories of Cookies We Use:'}
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div className="p-3 bg-surface-container/60 rounded border border-border-subtle">
                      <strong className="text-ink block mb-0.5">{isHindi ? '१. अनिवार्य कुकीज़ (Strictly Necessary Cookies):' : '1. Strictly Necessary Cookies:'}</strong>
                      <p>{isHindi ? 'साइट को सुरक्षित रूप से संचालित करने और भाषा चयन सहेजने हेतु आवश्यक।' : 'Essential for page navigation, security token validation, and language preference retention.'}</p>
                    </div>
                    <div className="p-3 bg-surface-container/60 rounded border border-border-subtle">
                      <strong className="text-ink block mb-0.5">{isHindi ? '२. प्रदर्शन एवं विश्लेषणात्मक कुकीज़ (Analytics Cookies):' : '2. Performance & Analytics Cookies:'}</strong>
                      <p>{isHindi ? 'Google Analytics (gtag.js) और प्रदर्शन मीट्रिक्स के माध्यम से साइट की गति और पाठकों के जुड़ाव को मापने हेतु।' : 'Aggregated telemetry through Google Analytics and Core Web Vitals to measure reader engagement and loading speeds.'}</p>
                    </div>
                    <div className="p-3 bg-surface-container/60 rounded border border-border-subtle">
                      <strong className="text-ink block mb-0.5">{isHindi ? '३. विज्ञापन कुकीज़ (Google AdSense):' : '3. Advertising Cookies:'}</strong>
                      <p>{isHindi ? 'Google AdSense और उसके भागीदारों द्वारा प्रासंगिक विज्ञापन प्रदर्शित करने हेतु DART कुकीज़ का उपयोग किया जाता है।' : 'Set by Google AdSense to serve relevant advertising based on previous visits to our and other websites.'}</p>
                    </div>
                  </div>

                  <h3 className="font-serif text-base font-bold text-ink pt-1">
                    {isHindi ? 'कुकीज़ को कैसे प्रबंधित करें:' : 'How to Control Cookies:'}
                  </h3>
                  <p>
                    {isHindi
                      ? 'आप नीचे दिए गए बटन से किसी भी समय अपनी कुकी सहमति बदल सकते हैं या अपने ब्राउज़र की सेटिंग्स से कुकीज़ को प्रबंधित कर सकते हैं।'
                      : 'You can update or withdraw your consent anytime using the Cookie Preferences button below, or manage cookies directly via your web browser settings.'}
                  </p>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => openCookieSettingsModal()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-bold rounded-sm transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-secondary-gold" />
                      <span>{isHindi ? 'कुकी प्राथमिकताएं बदलें / प्रबंधित करें' : 'Open Cookie Preferences'}</span>
                    </button>
                  </div>

                  <div className="p-3 bg-surface-container/60 rounded border border-border-subtle text-[11px] font-mono text-ink-muted mt-3">
                    <span>{CANONICAL_ENTITY} • MSME Reg. UDYAM-DL-02-0131551 • RNI Reg. DEL HIN/2010/31544 • {CANONICAL_EMAIL}</span>
                  </div>
                </div>
              </article>
            )}

            {/* =========================================================================
                10B. DAILY DIGITAL EDITION (E-PAPER / E-DIGEST)
               ========================================================================= */}
            {currentPage === 'epaper' && (
              <article className="space-y-6">
                <div className="border-b-4 border-double border-primary pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Newspaper className="w-4 h-4 text-editorial-red" />
                      <span className="text-xs font-bold uppercase tracking-widest text-editorial-red">
                        {isHindi ? 'दैनिक डिजिटल संस्करण (ई-पेपर)' : 'Daily Digital Edition • E-Digest'}
                      </span>
                    </div>
                    <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                      {isHindi ? 'एनपी न्यूज़ मेट्रो — दैनिक ई-पेपर' : 'NP News Metro — Daily e-Paper'}
                    </h1>
                    <p className="text-xs text-ink-muted mt-1 font-medium">
                      {getFormattedTodayDate(language, false)} • RNI: DEL HIN/2010/31544 • MSME: UDYAM-DL-02-0131551
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-container text-white text-xs font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer shrink-0 print:hidden"
                  >
                    <Printer className="w-3.5 h-3.5 text-secondary-gold" />
                    <span>{isHindi ? 'संस्करण प्रिंट करें' : 'Print Edition'}</span>
                  </button>
                </div>

                {isLoadingEpaper && epaperPosts.length === 0 ? (
                  <div className="p-8 text-center text-sm text-ink-muted border border-border-subtle rounded bg-surface-container/30">
                    {isHindi ? 'आज का डिजिटल संस्करण संकलित किया जा रहा है...' : 'Compiling today’s digital edition...'}
                  </div>
                ) : epaperPosts.length === 0 ? (
                  <div className="p-8 text-center space-y-3 border border-border-subtle rounded bg-surface-container/30">
                    <Newspaper className="w-10 h-10 text-ink-muted mx-auto" />
                    <h2 className="font-serif text-lg font-bold text-ink">
                      {isHindi ? 'संस्करण तैयार हो रहा है' : 'Edition Updating'}
                    </h2>
                    <p className="text-xs text-ink-secondary max-w-md mx-auto">
                      {isHindi
                        ? 'प्रकाशन फ़ीड से ताज़ा खबरें जुड़ते ही आज का ई-पेपर यहाँ उपलब्ध होगा।'
                        : 'Published headlines from our newsroom desks appear here automatically as stories publish.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Front Page Top Headlines */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between border-b-2 border-primary pb-1.5">
                        <h2 className="font-serif text-lg font-bold text-ink uppercase tracking-wide">
                          {isHindi ? 'प्रथम पृष्ठ — प्रमुख सुर्खियाँ' : 'Front Page — Lead Dispatches'}
                        </h2>
                        <span className="text-[11px] font-mono text-ink-muted">
                          {isHindi ? `${epaperPosts.length} प्रकाशित रिपोर्ट` : `${epaperPosts.length} Published Stories`}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {epaperPosts.slice(0, 4).map((post) => {
                          const loc = getLocalizedPost(post, language);
                          const articleHref = `/${post.category}/${post.slug}`;
                          return (
                            <a
                              key={post.id}
                              href={articleHref}
                              onClick={(e) => {
                                if (onSelectPost) {
                                  e.preventDefault();
                                  onSelectPost(post);
                                }
                              }}
                              className="group block border border-border-subtle rounded-sm overflow-hidden bg-surface-lowest hover:border-primary/50 transition-all shadow-2xs"
                            >
                              {loc.featuredImage && (
                                <div className="aspect-[16/9] bg-surface-container overflow-hidden">
                                  <img
                                    src={getOptimizedImageUrl(loc.featuredImage, 640)}
                                    alt={loc.imageAlt || loc.title}
                                    onError={handleImageError}
                                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                                    loading="lazy"
                                  />
                                </div>
                              )}
                              <div className="p-3.5 space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-secondary">
                                  <span>{loc.category}</span>
                                  <span className="font-mono text-ink-muted">
                                    {new Date(post.publishedAt).toLocaleDateString(isHindi ? 'hi-IN' : 'en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                    })}
                                  </span>
                                </div>
                                <h3 className="font-serif text-base font-bold text-ink group-hover:text-primary leading-snug line-clamp-2">
                                  {loc.title}
                                </h3>
                                {loc.dek && (
                                  <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                                    {loc.dek}
                                  </p>
                                )}
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    </section>

                    {/* Section-wise Newspaper Digest */}
                    <section className="space-y-4">
                      <h2 className="font-serif text-lg font-bold text-ink border-b-2 border-secondary pb-1.5">
                        {isHindi ? 'अनुभाग-वार समाचार संकलन' : 'Section-Wise Edition Digest'}
                      </h2>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {mockCategories
                          .filter((c) => c.slug !== 'economy' && c.slug !== 'videos' && c.slug !== 'photos')
                          .map((cat) => {
                            const sectionPosts = epaperPosts.filter((p) => p.category === cat.slug).slice(0, 5);
                            if (sectionPosts.length === 0) return null;
                            const secLabel = isHindi && cat.nameHi ? cat.nameHi : cat.name;
                            return (
                              <div key={cat.id} className="p-4 bg-surface-container/40 border border-border-subtle rounded-sm space-y-2.5">
                                <div className="flex items-center justify-between border-b border-border-subtle pb-1.5">
                                  <h3 className="font-serif text-sm font-bold text-primary uppercase tracking-wider">
                                    {secLabel}
                                  </h3>
                                  <a
                                    href={`/category/${cat.slug}`}
                                    onClick={(e) => {
                                      if (onNavigateCategory) {
                                        e.preventDefault();
                                        onNavigateCategory(cat.slug);
                                      }
                                    }}
                                    className="text-[11px] font-semibold text-secondary hover:underline"
                                  >
                                    {isHindi ? 'सभी पढ़ें →' : 'Desk →'}
                                  </a>
                                </div>

                                <ul className="divide-y divide-border-subtle/70">
                                  {sectionPosts.map((sp) => {
                                    const locSp = getLocalizedPost(sp, language);
                                    return (
                                      <li key={sp.id} className="py-2 first:pt-0 last:pb-0">
                                        <a
                                          href={`/${sp.category}/${sp.slug}`}
                                          onClick={(e) => {
                                            if (onSelectPost) {
                                              e.preventDefault();
                                              onSelectPost(sp);
                                            }
                                          }}
                                          className="block group"
                                        >
                                          <p className="font-serif text-xs sm:text-sm font-bold text-ink group-hover:text-primary leading-snug">
                                            {locSp.title}
                                          </p>
                                          <span className="text-[10px] text-ink-muted">
                                            {sp.readTime || '3 min read'}
                                          </span>
                                        </a>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            );
                          })}
                      </div>
                    </section>
                  </div>
                )}
              </article>
            )}

            {/* =========================================================================
                11. SITEMAP DIRECTORY
               ========================================================================= */}
            {currentPage === 'sitemap' && (
              <article className="space-y-6">
                <div className="border-b-2 border-primary pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Globe className="w-4 h-4 text-editorial-red" />
                    <span className="text-xs font-bold uppercase tracking-widest text-primary">
                      {isHindi ? 'साइट डायरेक्टरी' : 'Site Directory & Feeds'}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
                    {isHindi ? 'साइटमैप एवं संपूर्ण डायरेक्टरी' : 'Sitemap & Editorial Directory'}
                  </h1>
                  <p className="text-xs text-ink-muted mt-1">
                    {isHindi ? 'सभी श्रेणियों, विशेष डेस्क, कानूनी नीतियों और एक्सएमएल फ़ीड की पूरी सूची' : 'Complete index of editorial desks, policy documentation, and crawler XML feeds'}
                  </p>
                </div>

                <div className="space-y-6 text-xs">
                  {/* XML Crawler Sitemaps Section */}
                  <div className="p-4 bg-primary/5 rounded border border-primary/20 space-y-3">
                    <h3 className="font-serif text-sm font-bold text-primary flex items-center gap-1.5">
                      <Rss className="w-4 h-4 text-editorial-red" />
                      <span>{isHindi ? 'सर्च इंजन एक्सएमएल साइटमैप्स' : 'Search Engine XML Sitemaps'}</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <a href="/sitemap_index.xml" target="_blank" rel="noopener noreferrer" className="p-2 bg-white rounded border border-border-subtle hover:border-primary flex items-center justify-between font-mono text-ink">
                        <span>/sitemap_index.xml (Master Index)</span>
                        <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                      </a>
                      <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="p-2 bg-white rounded border border-border-subtle hover:border-primary flex items-center justify-between font-mono text-ink">
                        <span>/sitemap.xml (Main Sitemap)</span>
                        <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                      </a>
                      <a href="/news-sitemap.xml" target="_blank" rel="noopener noreferrer" className="p-2 bg-white rounded border border-border-subtle hover:border-primary flex items-center justify-between font-mono text-ink">
                        <span>/news-sitemap.xml (Google News)</span>
                        <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                      </a>
                      <a href="/image-sitemap.xml" target="_blank" rel="noopener noreferrer" className="p-2 bg-white rounded border border-border-subtle hover:border-primary flex items-center justify-between font-mono text-ink">
                        <span>/image-sitemap.xml (Image Assets)</span>
                        <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                      </a>
                      <a href="/video-sitemap.xml" target="_blank" rel="noopener noreferrer" className="p-2 bg-white rounded border border-border-subtle hover:border-primary flex items-center justify-between font-mono text-ink">
                        <span>/video-sitemap.xml (Video Desk)</span>
                        <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                      </a>
                      <a href="/rss.xml" target="_blank" rel="noopener noreferrer" className="p-2 bg-white rounded border border-border-subtle hover:border-primary flex items-center justify-between font-mono text-ink">
                        <span>/rss.xml (RSS 2.0 Syndication)</span>
                        <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                      </a>
                    </div>
                  </div>

                  {/* Editorial Categories Directory */}
                  <div className="space-y-2">
                    <h3 className="font-serif text-sm font-bold text-ink">
                      {isHindi ? 'संपादकीय श्रेणियां एवं डेस्क:' : 'Editorial News Desks:'}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { slug: 'india', href: '/category/india', label: isHindi ? 'राष्ट्रीय समाचार (India)' : 'National News (India)' },
                        { slug: 'politics', href: '/category/politics', label: isHindi ? 'राजनीति एवं संसद' : 'Politics & Parliament' },
                        { slug: 'business', href: '/category/business', label: isHindi ? 'व्यापार एवं अर्थव्यवस्था' : 'Business & Economy' },
                        { slug: 'technology', href: '/category/technology', label: isHindi ? 'तकनीक एवं एआई' : 'Technology & AI' },
                        { slug: 'world', href: '/category/world', label: isHindi ? 'वैश्विक मामले' : 'World & Diplomacy' },
                        { slug: 'sports', href: '/category/sports', label: isHindi ? 'खेल एवं क्रिकेट' : 'Sports & Cricket' },
                        { slug: 'entertainment', href: '/category/entertainment', label: isHindi ? 'सिनेमा एवं कला' : 'Cinema & Entertainment' },
                        { slug: 'lifestyle', href: '/category/lifestyle', label: isHindi ? 'जीवनशैली एवं पर्यावरण' : 'Lifestyle & Environment' },
                        { slug: 'opinion', href: '/category/opinion', label: isHindi ? 'संपादकीय विचार एवं विश्लेषण' : 'Opinion & Editorials' },
                        { slug: 'videos', href: '/videos', label: isHindi ? 'वीडियो एक्सप्लेनर्स' : 'Video Hub' },
                        { slug: 'photos', href: '/photos', label: isHindi ? 'फोटो गैलरी' : 'Photo Galleries' },
                        { slug: 'latest', href: '/latest', label: isHindi ? 'ताज़ा खबरें' : 'Latest News Wire' },
                      ].map((item) => (
                        <a
                          key={item.slug}
                          href={item.href}
                          onClick={(e) => {
                            e.preventDefault();
                            if (onNavigateCategory) onNavigateCategory(item.slug);
                            else onNavigateHome();
                          }}
                          className="text-left p-2 bg-surface-container/60 hover:bg-surface-container rounded border border-border-subtle text-ink font-semibold flex items-center justify-between cursor-pointer"
                        >
                          <span>{item.label}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-ink-muted" />
                        </a>
                      ))}
                    </div>
                  </div>

                  {/* Institutional & Legal Pages Directory */}
                  <div className="space-y-2 pt-2">
                    <h3 className="font-serif text-sm font-bold text-ink">
                      {isHindi ? 'संस्थागत एवं कानूनी नीतियां:' : 'Institutional & Policy Documentation:'}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {menuItems.filter(m => m.id !== 'sitemap').map((m) => (
                        <a
                          key={m.id}
                          href={`/${m.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateStaticTab(m.id as StaticPageType);
                          }}
                          className="text-left p-2 bg-surface-container/60 hover:bg-surface-container rounded border border-border-subtle text-ink font-semibold flex items-center justify-between cursor-pointer"
                        >
                          <span>{m.label}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-ink-muted" />
                        </a>
                      ))}
                    </div>
                  </div>

                  {/* Institutional Verification & Credentials Directory */}
                  <div className="p-4 bg-surface-container/70 rounded border border-border-subtle space-y-2 pt-3">
                    <h3 className="font-serif text-sm font-bold text-ink">
                      {isHindi ? 'वैधानिक एवं संस्थागत पंजीकरण विवरण:' : 'Statutory & Government Registrations:'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                      <div className="p-2.5 bg-white rounded border border-border-subtle">
                        <span className="text-[10px] text-ink-muted uppercase block font-sans font-bold">RNI Registration</span>
                        <span className="text-ink font-bold">DEL HIN/2010/31544</span>
                        <span className="text-[10px] text-ink-muted block font-sans">{isHindi ? 'द्वारा: मैट्रो मत दिल्ली' : 'by Metromat Delhi'}</span>
                      </div>
                      <div className="p-2.5 bg-white rounded border border-border-subtle">
                        <span className="text-[10px] text-ink-muted uppercase block font-sans font-bold">MSME / Udyam Registration</span>
                        <span className="text-primary font-bold">UDYAM-DL-02-0131551</span>
                        <span className="text-[10px] text-ink-muted block font-sans">{isHindi ? 'सूक्ष्म, लघु एवं मध्यम उद्यम मंत्रालय, भारत सरकार' : 'Ministry of MSME, Govt. of India'}</span>
                      </div>
                    </div>
                    <div className="p-2.5 bg-white rounded border border-border-subtle text-xs font-mono text-ink-secondary">
                      <span className="text-[10px] text-ink-muted uppercase block font-sans font-bold">{isHindi ? 'आधिकारिक पंजीकृत पता:' : 'Official Registered Address:'}</span>
                      <span>Shiv Mandir Marg, Mandawali, Delhi - 110092</span>
                    </div>
                  </div>
                </div>
              </article>
            )}

          </section>
        </div>
      </main>
    </div>
  );
};
