export type Language = 'en' | 'hi';

export interface Translations {
  // Utility Bar & Header
  todayDate: string;
  selectEdition: string;
  weatherCity: string;
  aqiStatus: string;
  epaper: string;
  morningBriefing: string;
  factCheckDesk: string;
  sections: string;
  searchPlaceholder: string;
  search: string;
  saved: string;
  subscribe: string;

  // Primary Navigation
  nav_home: string;
  nav_latest: string;
  nav_india: string;
  nav_politics: string;
  nav_business: string;
  nav_tech: string;
  nav_world: string;
  nav_sports: string;
  nav_entertainment: string;
  nav_lifestyle: string;
  nav_opinion: string;
  nav_crime: string;
  nav_social: string;
  nav_astrology: string;
  nav_religion: string;
  metromat: string;
  metromatTagline: string;
  nav_videos: string;
  nav_photos: string;
  nav_trending: string;
  live: string;

  // Markets Ticker
  marketsLive: string;
  bseSensex: string;
  nseNifty: string;
  usdInr: string;
  brentCrude: string;
  gold10g: string;
  gsecYield: string;
  stable: string;

  // Breaking News
  breaking: string;
  topStories: string;
  paused: string;
  playing: string;

  // Homepage Section Titles
  latestNewsWire: string;
  viewAllUpdates: string;
  mostReadAcrossIndia: string;
  top10List: string;
  indiaPolitics: string;
  viewAllPolitics: string;
  businessMarketsEconomy: string;
  viewAllBusiness: string;
  videoExplainers: string;
  videoExplainerSubhead: string;
  videoHub: string;
  techDeepTech: string;
  moreTech: string;
  worldDiplomacy: string;
  moreWorld: string;

  // Card Meta & Actions
  readStory: string;
  readTimeSuffix: string;
  publishedPrefix: string;
  by: string;
  readers: string;
  shares: string;
  listen: string;
  playingAudio: string;
  linkCopied: string;
  exclusiveReport: string;
  leadStory: string;
  npNewsDesk: string;

  // Newsletter Box
  newsletterTitle: string;
  newsletterSubhead: string;
  newsletterPlaceholder: string;
  newsletterBtn: string;
  newsletterPrivacy: string;

  // Footer & Common
  footerAbout: string;
  footerAboutDesc: string;
  footerQuickLinks: string;
  footerCategories: string;
  footerLegal: string;
  footerCopyright: string;
  privacyPolicy: string;
  termsOfService: string;
  contactUs: string;
  careers: string;
  editorialPolicy: string;
  allRightsReserved: string;
}

const LOCALE_MAP: Record<Language, string> = {
  en: 'en-US',
  hi: 'hi-IN',
};

export const getFormattedTodayDate = (lang: Language = 'hi', isShort: boolean = false): string => {
  const now = new Date();
  const locale = LOCALE_MAP[lang] || 'en-US';
  try {
    return isShort
      ? new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(now)
      : new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(now);
  } catch (e) {
    return isShort ? '27 Sep 2026' : 'Sunday, September 27, 2026';
  }
};

const baseTranslations: Record<Language, Partial<Translations>> = {
  en: {
    selectEdition: 'National / New Delhi',
    weatherCity: 'New Delhi Edition',
    aqiStatus: 'Verified Newsroom',
    epaper: 'e-Paper',
    morningBriefing: 'Morning Briefing',
    factCheckDesk: 'Fact-Check Desk',
    sections: 'Sections',
    searchPlaceholder: 'Search news, topics, authors...',
    search: 'Search',
    saved: 'Saved',
    subscribe: 'Subscribe',
    nav_home: 'Home',
    nav_latest: 'Latest',
    nav_india: 'India',
    nav_politics: 'Politics',
    nav_business: 'Business',
    nav_tech: 'Technology',
    nav_world: 'World',
    nav_sports: 'Sports',
    nav_entertainment: 'Entertainment',
    nav_lifestyle: 'Lifestyle',
    nav_opinion: 'Metromat',
    nav_crime: 'Crime & Legal',
    nav_social: 'Social Issues',
    nav_astrology: 'Astrology',
    nav_religion: 'Religion & Culture',
    metromat: 'Metromat',
    metromatTagline: 'Editorial Voice, Public Pulse & Analysis',
    nav_videos: 'Videos',
    nav_photos: 'Photos',
    nav_trending: 'Trending',
    live: 'LIVE',
    marketsLive: 'Markets Live:',
    bseSensex: 'BSE SENSEX',
    nseNifty: 'NSE NIFTY 50',
    usdInr: 'USD / INR',
    brentCrude: 'Brent Crude',
    gold10g: 'Gold (10g)',
    gsecYield: '10-Yr G-Sec',
    stable: 'Stable',
    breaking: 'Breaking',
    topStories: 'Top Stories',
    paused: 'Paused',
    playing: 'Playing',
    latestNewsWire: 'Latest News',
    viewAllUpdates: 'View All 24/7 Updates',
    mostReadAcrossIndia: 'Most Read Across India',
    top10List: 'Top 10 Full List',
    indiaPolitics: 'India & National Politics',
    viewAllPolitics: 'View All Politics',
    businessMarketsEconomy: 'Business, Markets & Economy',
    viewAllBusiness: 'View All Business',
    videoExplainers: 'NP Newsroom Video & Explainers',
    videoExplainerSubhead: 'Independent investigative documentaries, explainers, and ground reports.',
    videoHub: 'Video Hub',
    techDeepTech: 'Technology & Deep Tech',
    moreTech: 'More Tech',
    worldDiplomacy: 'World & Diplomacy',
    moreWorld: 'More World',
    readStory: 'Read',
    readTimeSuffix: 'read',
    publishedPrefix: 'Published',
    by: 'By',
    readers: 'readers',
    shares: 'shares',
    listen: 'Listen',
    playingAudio: 'Playing Audio',
    linkCopied: 'Link Copied!',
    exclusiveReport: 'Exclusive Report',
    leadStory: 'Lead Story',
    npNewsDesk: 'NP News Desk',
    newsletterTitle: 'Get India’s Most Credible Morning Dispatch',
    newsletterSubhead: 'Daily verified national headlines, grassroots ground reports, policy scrutiny, and market briefings delivered directly to your inbox every morning at 7 AM IST.',
    newsletterPlaceholder: 'Enter your email address...',
    newsletterBtn: 'Subscribe Free',
    newsletterPrivacy: 'We respect your privacy. Unsubscribe anytime with 1-click.',
    footerAbout: 'NP News Metro',
    footerAboutDesc: 'Independent Indian digital newspaper providing daily verified reporting, policy analysis, grassroots ground coverage, and real-time news updates across national desks.',
    footerQuickLinks: 'Quick Links',
    footerCategories: 'News Categories',
    footerLegal: 'Legal & Standards',
    footerCopyright: '© 2026 NP News Metro Media Network Pvt. Ltd.',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    contactUs: 'Contact Us',
    careers: 'Careers',
    editorialPolicy: 'Editorial Ethics',
    allRightsReserved: 'All rights reserved.',
  },

  hi: {
    selectEdition: 'राष्ट्रीय / नई दिल्ली',
    weatherCity: 'नई दिल्ली संस्करण',
    aqiStatus: 'सत्यापित न्यूज़रूम',
    epaper: 'ई-पेपर',
    morningBriefing: 'दैनिक ब्रीफिंग',
    factCheckDesk: 'तथ्य-जांच डेस्क',
    sections: 'अनुभाग',
    searchPlaceholder: 'समाचार, विषय या लेखक खोजें...',
    search: 'खोजें',
    saved: 'सहेजे गए',
    subscribe: 'सदस्यता लें',
    nav_home: 'मुख्य पृष्ठ',
    nav_latest: 'ताज़ा ख़बरें',
    nav_india: 'भारत',
    nav_politics: 'राजनीति',
    nav_business: 'व्यापार',
    nav_tech: 'तकनीक',
    nav_world: 'विदेश',
    nav_sports: 'खेल',
    nav_entertainment: 'मनोरंजन',
    nav_lifestyle: 'लाइफस्टाइल',
    nav_opinion: 'मैट्रो मत',
    nav_crime: 'अपराध एवं कानून',
    nav_social: 'सामाजिक सरोकार',
    nav_astrology: 'ज्योतिष',
    nav_religion: 'धर्म एवं संस्कृति',
    metromat: 'मैट्रो मत',
    metromatTagline: 'संपादकीय विचार, जनमत एवं विश्लेषण',
    nav_videos: 'वीडियो',
    nav_photos: 'फ़ोटो',
    nav_trending: 'ट्रेंडिंग',
    live: 'लाइव',
    marketsLive: 'मार्केट्स लाइव:',
    bseSensex: 'बीएसई सेंसेक्स',
    nseNifty: 'एनएसई निफ्टी 50',
    usdInr: 'डॉलर / रुपया',
    brentCrude: 'ब्रेंट क्रूड',
    gold10g: 'सोना (10 ग्राम)',
    gsecYield: '10-वर्षीय जी-सेक',
    stable: 'स्थिर',
    breaking: 'ब्रेकिंग न्यूज़',
    topStories: 'प्रमुख ख़बरें',
    paused: 'रुका हुआ',
    playing: 'सक्रिय',
    latestNewsWire: 'ताज़ा समाचार',
    viewAllUpdates: 'सभी 24/7 अपडेट देखें',
    mostReadAcrossIndia: 'भारत में सर्वाधिक पढ़े गए',
    top10List: 'शीर्ष 10 पूरी सूची',
    indiaPolitics: 'भारत एवं राष्ट्रीय राजनीति',
    viewAllPolitics: 'सभी राजनीति ख़बरें',
    businessMarketsEconomy: 'व्यापार, बाजार एवं अर्थव्यवस्था',
    viewAllBusiness: 'सभी व्यापार ख़बरें',
    videoExplainers: 'एनपी न्यूज़रूम वीडियो एवं व्याख्यात्मक रिपोर्ट',
    videoExplainerSubhead: 'स्वतंत्र खोजी वृत्तचित्र, विशेषज्ञ विश्लेषण और ज़मीनी रिपोर्ट।',
    videoHub: 'वीडियो हब',
    techDeepTech: 'तकनीक एवं डीप टेक',
    moreTech: 'और तकनीक',
    worldDiplomacy: 'विदेश एवं कूटनीति',
    moreWorld: 'और विदेश',
    readStory: 'पढ़ें',
    readTimeSuffix: 'का समय',
    publishedPrefix: 'प्रकाशित',
    by: 'द्वारा',
    readers: 'पाठक',
    shares: 'शेयर',
    listen: 'सुनें',
    playingAudio: 'ऑडियो चालू है',
    linkCopied: 'लिंक कॉपी हो गया!',
    exclusiveReport: 'विशेष रिपोर्ट',
    leadStory: 'मुख्य समाचार',
    npNewsDesk: 'एनपी न्यूज़ डेस्क',
    newsletterTitle: 'भारत का सबसे विश्वसनीय प्रभात समाचार पत्र प्राप्त करें',
    newsletterSubhead: 'दैनिक सत्यापित राष्ट्रीय समाचार, ज़मीनी रिपोर्ट, नीतिगत विश्लेषण और प्रमुख बाज़ार अपडेट हर सुबह 7 बजे सीधे आपके इनबॉक्स में।',
    newsletterPlaceholder: 'अपना ईमेल पता दर्ज करें...',
    newsletterBtn: 'निःशुल्क सदस्यता लें',
    newsletterPrivacy: 'हम आपकी गोपनीयता का सम्मान करते हैं। 1-क्लिक में कभी भी सदस्यता समाप्त करें।',
    footerAbout: 'एनपी न्यूज़ मेट्रो',
    footerAboutDesc: 'स्वतंत्र राष्ट्रीय डिजिटल समाचार पत्र, जो दैनिक सत्यापित रिपोर्टिंग, नीतिगत विश्लेषण, निष्पक्ष ज़मीनी कवरेज और देश भर की ताज़ा ख़बरें प्रस्तुत करता है।',
    footerQuickLinks: 'त्वरित लिंक',
    footerCategories: 'समाचार श्रेणियां',
    footerLegal: 'कानूनी एवं मानक',
    footerCopyright: '© 2026 एनपी न्यूज़ मेट्रो मीडिया नेटवर्क प्रा. लि.',
    privacyPolicy: 'गोपनीयता नीति',
    termsOfService: 'सेवा की शर्तें',
    contactUs: 'संपर्क करें',
    careers: 'करियर',
    editorialPolicy: 'संपादकीय आचार संहिता',
    allRightsReserved: 'सर्वाधिकार सुरक्षित।',
  },
};

/**
 * Creates a language translation dictionary with fallback to English
 * and dynamic todayDate calculation.
 */
function createLanguageTranslations(lang: Language): Translations {
  const specific = baseTranslations[lang] || {};
  const en = baseTranslations.en as Translations;

  return new Proxy(specific as Translations, {
    get(target, prop: keyof Translations) {
      if (prop === 'todayDate') {
        return getFormattedTodayDate(lang);
      }
      if (target[prop] !== undefined) {
        return target[prop];
      }
      return en[prop] || '';
    },
  });
}

export const translations: Record<Language, Translations> = {
  en: createLanguageTranslations('en'),
  hi: createLanguageTranslations('hi'),
};
