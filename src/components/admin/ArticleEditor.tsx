import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Camera, Link2, Quote, List, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Bold, Italic, Settings, X, ChevronDown, ChevronUp, Eye, FileText, Search,
  ImagePlus, ExternalLink, RefreshCw, ArrowLeft, CheckCircle2,
  HelpCircle, Globe, Clock, ShieldCheck, Tag, Layout, Type, AlertCircle,
  UserCheck, Calendar, User, Image as ImageIcon, Trash2, ArrowUp, ArrowDown,
  Plus, Check, MapPin, Newspaper, FileCheck, Award, Flame, Crop, UploadCloud, WrapText,
  Smartphone, Tablet, Monitor
} from 'lucide-react';
import { WpPost, EditorialCategorySlug, GutenbergBlock } from '../../types/wordpress';
import { UserRole, EditorialStatus } from '../../types/admin';
import { StandardArticleTemplate } from '../../templates/04_StandardArticleTemplate';
import { BreakingArticleTemplate } from '../../templates/05_BreakingArticleTemplate';
import { OpinionArticleTemplate } from '../../templates/06_OpinionArticleTemplate';
import { ImageEditorModal } from './ImageEditorModal';
import { AvatarCropModal } from './AvatarCropModal';
import { compressImageFile, compressAvatarFile } from '../../utils/imageCompressor';
import { uploadArticleImage } from '../../services/mediaService';
import { slugifyText } from '../../utils/slugify';
import { getAuthorAvatarUrl, DEFAULT_AUTHOR_AVATAR, handleAvatarError } from '../../utils/imageFallback';
import { saveAutoSaveSession, clearAutoSaveSession, saveDraftPost, setRefreshSession, isPostPublished } from '../../utils/newsStorage';
import { getNewsroomAuthors } from '../../services/authService';
import {
  formatArticleText,
  formatPastedContent,
  markdownToEditorHtml,
  htmlToEditorMarkdown,
  reconstructMarkdownFromBlocks,
  cleanParagraphFlow,
  plainTextToEditorHtml,
  sanitizePastedHtmlForEditor,
  editorHtmlToBlocks,
  blocksToEditorHtml,
} from '../../utils/editorFormatting';
import { EDITORIAL_DESKS, EditorialDesk, getDeskByIdOrCategory, getSubcategoriesForDeskOrCategory } from '../../data/editorialTaxonomy';

export interface EditorBlock {
  id: string;
  type: 'paragraph' | 'heading' | 'image' | 'pullquote';
  content?: string;
  level?: 2 | 3;
  imageUrl?: string;
  imageCaption?: string;
  imageCredit?: string;
}

interface ArticleEditorProps {
  initialPost?: WpPost;
  userRole: UserRole;
  currentAuthorId: string;
  onSaveDraft: (postData: Partial<WpPost>, options?: { silent?: boolean; isAutoSave?: boolean }) => Promise<WpPost | undefined> | void;
  onSubmitForReview?: (postData: Partial<WpPost>) => void;
  onApproveCopy?: (postData: Partial<WpPost>) => void;
  onSchedulePost?: (postData: Partial<WpPost>, scheduleTime: string) => void;
  onRunReadinessCheck?: (postData: Partial<WpPost>) => void;
  onPublishNow: (postData: Partial<WpPost>) => void;
  onBack?: () => void;
  onOpenRevisions?: () => void;
  onDeleteArticle?: (post: WpPost) => void;
  registerSaveDraft?: (saveFn: () => Promise<void>) => void;
  restoredFromMistakenRefresh?: boolean;
  onRedirectToDashboard?: () => void;
}

const CATEGORIES_LIST = EDITORIAL_DESKS.map(desk => ({
  slug: desk.mappedCategory,
  deskId: desk.id,
  label: desk.label,
  color: desk.badgeColor,
}));

const ARTICLE_TYPES = [
  'Standard News Report',
  'Breaking Flash',
  'In-Depth Analysis',
  'Editorial / Opinion',
  'Exclusive Investigation',
  'Explainer / Q&A',
  'Live Blog Dispatch'
];

export const DESIGNATION_ROLES = [
  'Newsroom',
  'News Bureau',
  'Reporter',
  'Senior Reporter',
  'Special Correspondent',
  'Chief of Bureau',
  'Editorial Desk',
  'Guest Columnist',
  'Special Contributor',
  'Writer',
  'Poet',
  'Author',
  'PTI (Press Trust of India)',
  'ANI (Asian News International)',
  'Reuters / Global Wire',
  'Investigative Desk',
  'Political Analyst',
  'Legal & Crime Desk',
  'Fact-Check Desk',
  'Photojournalist',
];

const DEFAULT_AUTHORS_LIST = [
  { id: 'author-neeraj-pandey', name: 'नीरज पाण्डेय', role: 'वरिष्ठ संवाददाता', designation: 'वरिष्ठ संवाददाता', avatar: '/uploads/neeraj-pandey.jpg', email: 'neeraj.pandey@npnewsmetro.com' },
  { id: 'author-deepak-goswami', name: 'डॉ. दीपक गोस्वामी', role: 'मानवीय व्यवहार वैज्ञानिक व लेखक', designation: 'मानवीय व्यवहार वैज्ञानिक व लेखक', avatar: '/uploads/dr-deepak-goswami.jpg', email: 'deepak.goswami@npnewsmetro.com' },
  { id: 'author-siddharth-varma', name: 'Siddharth Varma', role: 'Senior National Affairs Editor', designation: 'Senior Political Editor', avatar: DEFAULT_AUTHOR_AVATAR, email: 'siddharth.admin@npnewsmetro.com' },
  { id: 'author-ananya-deshmukh', name: 'Ananya Deshmukh', role: 'Chief Economics Correspondent', designation: 'Chief Copy Editor', avatar: DEFAULT_AUTHOR_AVATAR, email: 'ananya.copy@npnewsmetro.com' },
  { id: 'author-rohan-sen', name: 'Rohan Sen', role: 'Technology & Geopolitics Lead', designation: 'National Policy Correspondent', avatar: DEFAULT_AUTHOR_AVATAR, email: 'rohan.tech@npnewsmetro.com' },
  { id: 'author-desk', name: 'NP News Metro Desk', role: 'Editorial Staff Dispatch', designation: 'Editorial Staff Dispatch', avatar: DEFAULT_AUTHOR_AVATAR, email: 'desk@npnewsmetro.com' },
];

export const ArticleEditor: React.FC<ArticleEditorProps> = ({
  initialPost,
  userRole,
  currentAuthorId,
  onSaveDraft,
  onPublishNow,
  onBack,
  onDeleteArticle,
  registerSaveDraft,
  restoredFromMistakenRefresh = false,
  onRedirectToDashboard,
}) => {
  const featuredImageInputRef = useRef<HTMLInputElement>(null);
  const inlineImageInputRef = useRef<HTMLInputElement>(null);
  const authorAvatarInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const dekTextareaRef = useRef<HTMLTextAreaElement>(null);
  const isUserTypingRef = useRef(false);
  const lastEditorRangeRef = useRef<Range | null>(null);
  const lastFocusedZoneRef = useRef<'editor' | 'dek'>('editor');
  const loadedPostIdRef = useRef<string | undefined>(initialPost?.id);

  const [title, setTitle] = useState(initialPost?.title || '');
  const [dek, setDek] = useState(initialPost?.dek || '');

  const adjustTitleHeight = useCallback(() => {
    const el = titleTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 44)}px`;
  }, []);

  useEffect(() => {
    adjustTitleHeight();
  }, [title, adjustTitleHeight]);

  const adjustDekHeight = useCallback(() => {
    const el = dekTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 36)}px`;
  }, []);

  useEffect(() => {
    adjustDekHeight();
  }, [dek, adjustDekHeight]);

  const [isBoldActive, setIsBoldActive] = useState(false);
  const [isItalicActive, setIsItalicActive] = useState(false);
  const [currentAlignment, setCurrentAlignment] = useState<'left' | 'center' | 'right' | 'justify'>('left');

  const updateToolbarActiveStates = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // Check if user is currently working inside the Dek textarea
    if (lastFocusedZoneRef.current === 'dek' && dekTextareaRef.current && document.activeElement === dekTextareaRef.current) {
      const textarea = dekTextareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selText = dek.substring(start, end);
      const isDekBold = (selText.startsWith('**') && selText.endsWith('**') && selText.length >= 4) ||
        (start >= 2 && dek.substring(start - 2, start) === '**' && end + 2 <= dek.length && dek.substring(end, end + 2) === '**');
      setIsBoldActive(isDekBold);
      setIsItalicActive(false);
      setCurrentAlignment('left');
      return;
    }

    if (!editorRef.current) return;

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      setIsBoldActive(false);
      setIsItalicActive(false);
      setCurrentAlignment('left');
      return;
    }

    const range = selection.getRangeAt(0);
    // Check if selection / caret is within our contentEditable editor
    if (editorRef.current.contains(range.commonAncestorContainer) || editorRef.current.contains(range.startContainer)) {
      lastEditorRangeRef.current = range.cloneRange();
      lastFocusedZoneRef.current = 'editor';
      let isBold = false;
      let isItalic = false;

      try {
        isBold = Boolean(document.queryCommandState('bold'));
        isItalic = Boolean(document.queryCommandState('italic'));
      } catch {}

      // Fallback DOM walk if queryCommandState is inconclusive or for custom b/strong/font-bold tags
      if (!isBold && range.startContainer) {
        let node: Node | null = range.startContainer.nodeType === Node.TEXT_NODE
          ? range.startContainer.parentElement
          : (range.startContainer as HTMLElement);
        while (node && node !== editorRef.current) {
          if (node instanceof HTMLElement) {
            const tag = node.tagName.toLowerCase();
            const fw = (node.style.fontWeight || window.getComputedStyle(node).fontWeight || '').toLowerCase();
            const isTagBold = tag === 'b' || tag === 'strong';
            const isStyleBold = fw === 'bold' || fw === '700' || fw === '800' || fw === '900' || parseInt(fw, 10) >= 600 || node.classList.contains('font-bold');
            if ((isTagBold || isStyleBold) && fw !== 'normal' && fw !== '400') {
              isBold = true;
              break;
            }
          }
          node = node.parentElement;
        }
      }

      if (!isItalic && range.startContainer) {
        let node: Node | null = range.startContainer.nodeType === Node.TEXT_NODE
          ? range.startContainer.parentElement
          : (range.startContainer as HTMLElement);
        while (node && node !== editorRef.current) {
          if (node instanceof HTMLElement) {
            const tag = node.tagName.toLowerCase();
            const fs = window.getComputedStyle(node).fontStyle;
            if (tag === 'i' || tag === 'em' || fs === 'italic') {
              isItalic = true;
              break;
            }
          }
          node = node.parentElement;
        }
      }

      // Detect current block's text alignment (like MS Word)
      let align: 'left' | 'center' | 'right' | 'justify' = 'left';
      try {
        if (document.queryCommandState('justifyCenter')) align = 'center';
        else if (document.queryCommandState('justifyRight')) align = 'right';
        else if (document.queryCommandState('justifyFull')) align = 'justify';
        else if (document.queryCommandState('justifyLeft')) align = 'left';
      } catch {}

      if (range.startContainer) {
        let node: Node | null = range.startContainer.nodeType === Node.TEXT_NODE
          ? range.startContainer.parentElement
          : (range.startContainer as HTMLElement);
        while (node && node !== editorRef.current) {
          if (node instanceof HTMLElement) {
            const ta = (node.style.textAlign || window.getComputedStyle(node).textAlign || '').toLowerCase();
            if (ta === 'center' || node.classList.contains('text-center')) { align = 'center'; break; }
            if (ta === 'right' || node.classList.contains('text-right')) { align = 'right'; break; }
            if (ta === 'justify' || node.classList.contains('text-justify')) { align = 'justify'; break; }
            if (ta === 'left' || ta === 'start' || node.classList.contains('text-left')) { align = 'left'; break; }
          }
          node = node.parentElement;
        }
      }

      setIsBoldActive(isBold);
      setIsItalicActive(isItalic);
      setCurrentAlignment(align);
    } else {
      setIsBoldActive(false);
      setIsItalicActive(false);
      setCurrentAlignment('left');
    }
  }, [dek]);

  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editorRef.current) {
        const range = sel.getRangeAt(0);
        if (editorRef.current.contains(range.commonAncestorContainer) || editorRef.current.contains(range.startContainer)) {
          lastEditorRangeRef.current = range.cloneRange();
          lastFocusedZoneRef.current = 'editor';
        }
      }
      updateToolbarActiveStates();
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [updateToolbarActiveStates]);

  const [isEditorEmpty, setIsEditorEmpty] = useState(() => {
    if (initialPost?.blocks && initialPost.blocks.length > 0) return false;
    if (initialPost?.content && initialPost.content.trim()) return false;
    return true;
  });

  useEffect(() => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {}

    if (editorRef.current) {
      if (!editorRef.current.innerHTML || editorRef.current.innerHTML.trim() === '') {
        const hasInitialContent = (initialPost?.blocks && initialPost.blocks.length > 0 && !(initialPost.blocks.length === 1 && initialPost.blocks[0].id === 'b-default-1')) || Boolean(initialPost?.content?.trim());
        if (hasInitialContent) {
          editorRef.current.innerHTML = blocksToEditorHtml(initialPost?.blocks, initialPost?.content || '');
          setIsEditorEmpty(false);
        } else {
          editorRef.current.innerHTML = '<p><br></p>';
          setIsEditorEmpty(true);
        }
      }
    }
  }, []);
  
  const [content, setContent] = useState(() => {
    return reconstructMarkdownFromBlocks(initialPost?.blocks, initialPost?.content || '');
  });

  const [deskId, setDeskId] = useState<string>(() => {
    if (initialPost?.desk) return initialPost.desk;
    if (initialPost?.category) {
      const match = EDITORIAL_DESKS.find(d => d.id === initialPost.category || d.mappedCategory === initialPost.category);
      if (match) return match.id;
    }
    return 'india';
  });

  const [category, setCategory] = useState<EditorialCategorySlug>(() => {
    const loadedDesk = getDeskByIdOrCategory(initialPost?.desk || initialPost?.category || 'india');
    return loadedDesk.mappedCategory;
  });

  const [subcategory, setSubcategory] = useState<string>(() => {
    if (initialPost?.subcategory) return initialPost.subcategory;
    const loadedDesk = getDeskByIdOrCategory(initialPost?.desk || initialPost?.category || 'india');
    return loadedDesk.subcategories[0] || 'National Policy & Governance';
  });

  const [isCustomSubcategory, setIsCustomSubcategory] = useState<boolean>(() => {
    if (!initialPost?.subcategory) return false;
    const loadedDesk = getDeskByIdOrCategory(initialPost?.desk || initialPost?.category || 'india');
    return !loadedDesk.subcategories.includes(initialPost.subcategory);
  });

  const currentSubcategories = React.useMemo(() => {
    return getSubcategoriesForDeskOrCategory(deskId);
  }, [deskId]);

  const handleSelectDesk = (newDeskId: string) => {
    setDeskId(newDeskId);
    const chosenDesk = getDeskByIdOrCategory(newDeskId);
    setCategory(chosenDesk.mappedCategory);
    if (!chosenDesk.subcategories.includes(subcategory)) {
      setSubcategory(chosenDesk.subcategories[0] || '');
      setIsCustomSubcategory(false);
    }
  };
  const [articleType, setArticleType] = useState('Standard News Report');
  const [location, setLocation] = useState(initialPost?.location || 'New Delhi');
  const [sourceAgency, setSourceAgency] = useState(initialPost?.sourceAgency || 'NP News Metro Special Bureau');
  const [tags, setTags] = useState<string[]>(initialPost?.tags || ['National News', 'Policy', 'Breaking']);
  const [tagInput, setTagInput] = useState('');

  const [authorType, setAuthorType] = useState<'staff' | 'external'>('external');
  const [authorId, setAuthorId] = useState<string>(
    initialPost?.authorId || currentAuthorId || '04ad79d9-d871-4099-a633-bcb7a1e35055'
  );
  const [customAuthorName, setCustomAuthorName] = useState<string>(
    initialPost?.customAuthor?.name || ''
  );
  const [customAuthorRole, setCustomAuthorRole] = useState<string>(
    initialPost?.customAuthor?.role || 'Newsroom'
  );
  const [customAuthorAvatar, setCustomAuthorAvatar] = useState<string>(
    initialPost?.customAuthor?.avatar || ''
  );

  const [authorsList, setAuthorsList] = useState<Array<{
    id: string;
    name: string;
    role: string;
    designation?: string;
    avatar: string;
    email?: string;
    bio?: string;
  }>>(DEFAULT_AUTHORS_LIST);

  useEffect(() => {
    let isMounted = true;
    const fetchAuthors = async () => {
      try {
        const list = await getNewsroomAuthors();
        if (isMounted && list && list.length > 0) {
          const combined: Array<{
            id: string;
            name: string;
            role: string;
            designation?: string;
            avatar: string;
            email?: string;
            bio?: string;
          }> = [...list];
          DEFAULT_AUTHORS_LIST.forEach(def => {
            if (!combined.some(c => c.name.trim().toLowerCase() === def.name.trim().toLowerCase() || c.id === def.id)) {
              combined.push(def);
            }
          });
          setAuthorsList(combined);
        }
      } catch (err) {
        console.warn('Could not fetch newsroom authors, using fallback list:', err);
      }
    };

    fetchAuthors();

    const handleUpdated = () => {
      fetchAuthors();
    };

    window.addEventListener('NEWSROOM_USERS_UPDATED', handleUpdated);
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('np_news_users_channel');
        channel.onmessage = (msg) => {
          if (msg?.data?.type === 'USERS_UPDATED') {
            fetchAuthors();
          }
        };
      }
    } catch (e) {}

    return () => {
      isMounted = false;
      window.removeEventListener('NEWSROOM_USERS_UPDATED', handleUpdated);
      channel?.close();
    };
  }, []);

  const [status, setStatus] = useState<EditorialStatus>(
    initialPost?.editorialStatus || (initialPost as any)?.status || 'draft'
  );
  const [visibility, setVisibility] = useState('Public');
  const [isBreaking, setIsBreaking] = useState(initialPost?.isBreaking || false);
  const [isOpinion, setIsOpinion] = useState(initialPost?.isOpinion || false);
  const [publishDateType, setPublishDateType] = useState<'now' | 'custom'>('now');
  const [customPublishDate, setCustomPublishDate] = useState<string>(() => {
    if (initialPost?.publishedAt) {
      try {
        const d = new Date(initialPost.publishedAt);
        return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      } catch (e) {}
    }
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  const [featuredImage, setFeaturedImage] = useState(initialPost?.featuredImage || '');
  const [imageCredit, setImageCredit] = useState(initialPost?.imageCredit || 'NP News Metro Photo Desk');
  const [imageCaption, setImageCaption] = useState(initialPost?.imageCaption || '');
  const [imageAlt, setImageAlt] = useState(initialPost?.imageAlt || '');

  const [primaryTopic, setPrimaryTopic] = useState('National Affairs');
  const [focusKeyphrase, setFocusKeyphrase] = useState('');
  const [secondaryKeywords, setSecondaryKeywords] = useState('');
  const [seoTitle, setSeoTitle] = useState(initialPost?.seoTitle || '');
  const [metaDescription, setMetaDescription] = useState(initialPost?.seoDescription || '');
  const [slug, setSlug] = useState(initialPost?.slug || '');

  const [lastSavedTime, setLastSavedTime] = useState<string>('Just now');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [persistedDraftId, setPersistedDraftId] = useState<string | undefined>(initialPost?.id);
  const [isEditMode, setIsEditMode] = useState<boolean>(Boolean(initialPost?.id));
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const isSavingRef = useRef<boolean>(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isImageEditorOpen, setIsImageEditorOpen] = useState(false);
  const [isAvatarCropOpen, setIsAvatarCropOpen] = useState(false);
  const [cursorPos, setCursorPos] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<"content" | "settings">("content");

  const [boxesOpen, setBoxesOpen] = useState({
    publish: true,
    author: true,
    featuredImage: true,
    details: true,
    seo: true,
    seoCheck: true,
    tags: true
  });

  const [openSidebarDropdown, setOpenSidebarDropdown] = useState<string | null>(null);

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest?.('[data-editor-dropdown]')) {
        setOpenSidebarDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  const toggleBox = (box: keyof typeof boxesOpen) => {
    setBoxesOpen(prev => ({ ...prev, [box]: !prev[box] }));
  };

  // Auto-generate slug from title
  useEffect(() => {
    if (!initialPost && !persistedDraftId && title) {
      setSlug(slugifyText(title));
    }
  }, [title, initialPost, persistedDraftId]);

  // Synchronize state ONLY when switching to a different article or resetting to a brand new blank article.
  // Never overwrite the live writing area when an auto-save assigns an ID to the currently edited draft.
  useEffect(() => {
    if (initialPost) {
      const isSameActiveDraft =
        (loadedPostIdRef.current && loadedPostIdRef.current === initialPost.id) ||
        (persistedDraftId && persistedDraftId === initialPost.id);

      loadedPostIdRef.current = initialPost.id;
      setPersistedDraftId(initialPost.id);
      setIsEditMode(true);

      if (isSameActiveDraft) {
        return;
      }

      setTitle(initialPost.title || '');
      setDek(initialPost.dek || '');
      const targetContent = reconstructMarkdownFromBlocks(initialPost.blocks, initialPost.content || initialPost.dek || '');
      setContent(targetContent);
      setIsEditorEmpty(!targetContent.trim());
      if (editorRef.current) {
        editorRef.current.innerHTML = blocksToEditorHtml(initialPost.blocks, initialPost.content || initialPost.dek || '');
      }
      const loadedDesk = getDeskByIdOrCategory(initialPost.desk || initialPost.category || 'india');
      setDeskId(loadedDesk.id);
      setCategory(loadedDesk.mappedCategory);
      setSubcategory(initialPost.subcategory || loadedDesk.subcategories[0] || 'National Policy & Governance');
      setIsCustomSubcategory(Boolean(initialPost.subcategory && !loadedDesk.subcategories.includes(initialPost.subcategory)));
      setTags(initialPost.tags || ['National News', 'Policy', 'Breaking']);
      setAuthorType('external');
      setAuthorId(initialPost.authorId || currentAuthorId || '04ad79d9-d871-4099-a633-bcb7a1e35055');
      setCustomAuthorName(initialPost.customAuthor?.name || '');
      setCustomAuthorRole(initialPost.customAuthor?.role || 'Newsroom');
      setCustomAuthorAvatar(initialPost.customAuthor?.avatar || '');
      setLocation(initialPost.location || 'New Delhi');
      setSourceAgency(initialPost.sourceAgency || 'NP News Metro Special Bureau');
      setIsBreaking(initialPost.isBreaking || false);
      setIsOpinion(initialPost.isOpinion || false);
      setFeaturedImage(initialPost.featuredImage || '');
      setImageCredit(initialPost.imageCredit || 'NP News Metro Photo Desk');
      setImageCaption(initialPost.imageCaption || '');
      setImageAlt(initialPost.imageAlt || '');
      setSeoTitle(initialPost.seoTitle || '');
      setMetaDescription(initialPost.seoDescription || '');
      setSlug(initialPost.slug || '');
    } else {
      // Clear form when starting a brand new article
      loadedPostIdRef.current = undefined;
      setPersistedDraftId(undefined);
      setIsEditMode(false);
      setTitle('');
      setDek('');
      setContent('');
      setIsEditorEmpty(true);
      if (editorRef.current) {
        editorRef.current.innerHTML = '<p><br></p>';
      }
      setSlug('');
      setDeskId('india');
      setCategory('india');
      setSubcategory('National Policy & Governance');
      setIsCustomSubcategory(false);
      setLocation('New Delhi');
      setSourceAgency('NP News Metro Special Bureau');
      setTags(['National News', 'Policy', 'Breaking']);
      setFeaturedImage('');
      setImageCaption('');
      setImageAlt('');
      setSeoTitle('');
      setMetaDescription('');
      setIsBreaking(false);
      setIsOpinion(false);
    }
  }, [initialPost?.id]);

  const handleFeaturedImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const uploadRes = await uploadArticleImage(file, initialPost?.id);
        if (uploadRes.url) {
          setFeaturedImage(uploadRes.url);
          return;
        }
        if (uploadRes.error) {
          alert(`Featured image upload failed: ${uploadRes.error}`);
        }
      } catch (err: any) {
        console.error('Error uploading featured image:', err);
        alert(`Featured image upload error: ${err?.message || 'Upload failed'}`);
      }
    }
  };

  const handleAuthorAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const uploadRes = await uploadArticleImage(file, 'avatars');
        if (uploadRes.url) {
          setCustomAuthorAvatar(uploadRes.url);
          setIsAvatarCropOpen(true);
          return;
        }
        if (uploadRes.error) {
          alert(`Avatar upload failed: ${uploadRes.error}`);
        }
      } catch (err: any) {
        console.error('Error uploading author avatar:', err);
        alert(`Avatar upload error: ${err?.message || 'Upload failed'}`);
      }
    }
  };

  const syncContentFromDom = useCallback(() => {
    if (!editorRef.current) return;
    isUserTypingRef.current = true;
    const currentHtml = editorRef.current.innerHTML;
    const markdown = htmlToEditorMarkdown(currentHtml);
    setContent(markdown);

    const textLen = (editorRef.current.textContent || '').trim().length;
    const hasMedia = Boolean(editorRef.current.querySelector('img, iframe, blockquote, ul, ol, h2, h3'));
    setIsEditorEmpty(textLen === 0 && !hasMedia);

    setTimeout(() => {
      isUserTypingRef.current = false;
    }, 150);
  }, []);

  const handleDekBold = useCallback(() => {
    const textarea = dekTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = dek.substring(start, end);

    if (selected.length > 0) {
      // Check if selected is already bold: **text**
      if (selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4) {
        const unbolded = selected.slice(2, -2);
        const newDek = dek.substring(0, start) + unbolded + dek.substring(end);
        setDek(newDek);
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(start, start + unbolded.length);
          adjustDekHeight();
        }, 10);
      } else if (start >= 2 && dek.substring(start - 2, start) === '**' && end + 2 <= dek.length && dek.substring(end, end + 2) === '**') {
        const newDek = dek.substring(0, start - 2) + selected + dek.substring(end + 2);
        setDek(newDek);
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(start - 2, start - 2 + selected.length);
          adjustDekHeight();
        }, 10);
      } else {
        const bolded = `**${selected}**`;
        const newDek = dek.substring(0, start) + bolded + dek.substring(end);
        setDek(newDek);
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(start, start + bolded.length);
          adjustDekHeight();
        }, 10);
      }
    } else {
      const boldToken = '****';
      const newDek = dek.substring(0, start) + boldToken + dek.substring(end);
      setDek(newDek);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + 2, start + 2);
        adjustDekHeight();
      }, 10);
    }
  }, [dek, adjustDekHeight]);

  const handleToolbarAlign = useCallback((alignment: 'left' | 'center' | 'right' | 'justify') => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) {
      if (lastEditorRangeRef.current && editor.contains(lastEditorRangeRef.current.commonAncestorContainer)) {
        sel?.removeAllRanges();
        sel?.addRange(lastEditorRangeRef.current.cloneRange());
      }
    }

    const cmdMap = {
      left: 'justifyLeft',
      center: 'justifyCenter',
      right: 'justifyRight',
      justify: 'justifyFull'
    };

    try {
      document.execCommand(cmdMap[alignment], false);
    } catch {}

    // Find enclosing block elements (p, h2, h3, blockquote, div, li) across selection and apply class and style
    const currentSel = window.getSelection();
    if (currentSel && currentSel.rangeCount > 0) {
      const range = currentSel.getRangeAt(0);
      const findBlockAncestor = (n: Node | null): HTMLElement | null => {
        let cur: Node | null = n?.nodeType === Node.TEXT_NODE ? n.parentElement : n;
        while (cur && cur !== editor) {
          if (cur instanceof HTMLElement && /^(P|H[1-6]|BLOCKQUOTE|DIV|LI)$/i.test(cur.tagName)) {
            return cur;
          }
          cur = cur.parentElement;
        }
        return null;
      };

      const applyAlignToBlock = (el: HTMLElement) => {
        el.style.textAlign = alignment;
        el.classList.remove('text-left', 'text-center', 'text-right', 'text-justify');
        el.classList.add(`text-${alignment}`);
      };

      const startBlock = findBlockAncestor(range.startContainer);
      const endBlock = findBlockAncestor(range.endContainer);
      if (startBlock) applyAlignToBlock(startBlock);
      if (endBlock && endBlock !== startBlock) applyAlignToBlock(endBlock);

      Array.from(editor.querySelectorAll('p, h1, h2, h3, h4, h5, h6, blockquote, div, li')).forEach((el) => {
        if (range.intersectsNode(el)) {
          applyAlignToBlock(el as HTMLElement);
        }
      });

      lastEditorRangeRef.current = range.cloneRange();
    }

    setCurrentAlignment(alignment);
    syncContentFromDom();
    updateToolbarActiveStates();
  }, [syncContentFromDom, updateToolbarActiveStates]);

  const handleToolbarBold = useCallback(() => {
    if (lastFocusedZoneRef.current === 'dek' && dekTextareaRef.current && document.activeElement === dekTextareaRef.current) {
      handleDekBold();
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const sel = window.getSelection();
    if (!sel) return;

    let range: Range | null = null;
    if (sel.rangeCount > 0 && (editor.contains(sel.anchorNode) || editor.contains(sel.focusNode))) {
      range = sel.getRangeAt(0);
    } else if (lastEditorRangeRef.current && editor.contains(lastEditorRangeRef.current.commonAncestorContainer)) {
      range = lastEditorRangeRef.current.cloneRange();
      sel.removeAllRanges();
      sel.addRange(range);
    }

    if (!range) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }

    // 1. If range is collapsed, expand selection to surrounding word (including Hindi/Devanagari marks \p{M})
    if (range.collapsed) {
      const container = range.startContainer;
      if (container.nodeType === Node.TEXT_NODE && container.textContent) {
        const text = container.textContent;
        const offset = range.startOffset;

        // Unicode-aware word character regex (supports English letters, digits, and Hindi/Devanagari letters + marks/matras)
        const isWordChar = (char?: string) => Boolean(char && /[\p{L}\p{M}\p{N}_]/u.test(char));

        if (
          (offset > 0 && isWordChar(text[offset - 1])) ||
          (offset < text.length && isWordChar(text[offset]))
        ) {
          let start = offset;
          while (start > 0 && isWordChar(text[start - 1])) {
            start--;
          }
          let end = offset;
          while (end < text.length && isWordChar(text[end])) {
            end++;
          }
          if (end > start) {
            range.setStart(container, start);
            range.setEnd(container, end);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
      }
    }

    // 2. Detect if current selection or container is already bold
    let isCurrentlyBold = false;
    try {
      isCurrentlyBold = Boolean(document.queryCommandState('bold'));
    } catch {}

    let boldAncestor: HTMLElement | null = null;
    let node: Node | null = range.startContainer.nodeType === Node.TEXT_NODE
      ? range.startContainer.parentElement
      : (range.startContainer as HTMLElement);

    while (node && node !== editor) {
      if (node instanceof HTMLElement) {
        const tag = node.tagName.toLowerCase();
        const fw = (node.style.fontWeight || window.getComputedStyle(node).fontWeight || '').toLowerCase();
        const isTagBold = tag === 'b' || tag === 'strong';
        const isStyleBold = fw === 'bold' || fw === '700' || fw === '800' || fw === '900' || parseInt(fw, 10) >= 600 || node.classList.contains('font-bold');
        if ((isTagBold || isStyleBold) && fw !== 'normal' && fw !== '400') {
          isCurrentlyBold = true;
          boldAncestor = node;
          break;
        }
      }
      node = node.parentElement;
    }

    if (!isCurrentlyBold && !range.collapsed) {
      const clone = range.cloneContents();
      const boldInside = clone.querySelector('b, strong, .font-bold, [style*="font-weight"]');
      if (boldInside) {
        isCurrentlyBold = true;
      }
    }

    // 3. Execute standard bold command
    try {
      document.execCommand('bold', false);
    } catch {}

    // Verify if unbold was intended and whether execCommand unbolded it
    let stillBold = false;
    try {
      stillBold = Boolean(document.queryCommandState('bold'));
    } catch {}

    // If it was bold and user clicked to unbold, but execCommand didn't remove it (e.g. from an ancestor strong tag), unwrap cleanly
    if (isCurrentlyBold && stillBold && boldAncestor && editor.contains(boldAncestor)) {
      const parent = boldAncestor.parentNode;
      if (parent) {
        while (boldAncestor.firstChild) {
          parent.insertBefore(boldAncestor.firstChild, boldAncestor);
        }
        parent.removeChild(boldAncestor);
      }
    }

    // Clean up empty b/strong elements
    editor.querySelectorAll('b, strong').forEach(el => {
      if (!el.textContent?.trim() && !el.querySelector('img')) {
        el.remove();
      }
    });

    if (sel.rangeCount > 0) {
      lastEditorRangeRef.current = sel.getRangeAt(0).cloneRange();
    }

    syncContentFromDom();
    updateToolbarActiveStates();
    setTimeout(updateToolbarActiveStates, 20);
  }, [handleDekBold, syncContentFromDom, updateToolbarActiveStates]);

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // If typing a printable character into empty editor, hide placeholder immediately
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      setIsEditorEmpty(false);
    }

    // Bold: Ctrl+B or Cmd+B
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      handleToolbarBold();
      return;
    }
    // Italic: Ctrl+I or Cmd+I
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      handleToolbarItalic();
      return;
    }
    // Align Left: Ctrl+L or Cmd+L
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      handleToolbarAlign('left');
      return;
    }
    // Align Center: Ctrl+E or Cmd+E (MS Word standard)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      handleToolbarAlign('center');
      return;
    }
    // Align Right: Ctrl+R or Cmd+R (MS Word standard)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      handleToolbarAlign('right');
      return;
    }
    // Justify: Ctrl+J or Cmd+J (MS Word standard)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      handleToolbarAlign('justify');
      return;
    }
  };

  const handleToolbarItalic = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();

    // Ensure selection/range is inside editor
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(editorRef.current);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }

    document.execCommand('italic', false);
    syncContentFromDom();
    updateToolbarActiveStates();
    setTimeout(updateToolbarActiveStates, 10);
  };

  const handleToolbarHeading = (level: 2 | 3) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const tag = level === 2 ? '<h2>' : '<h3>';
    const currentBlock = document.queryCommandValue('formatBlock');
    if (currentBlock && currentBlock.toLowerCase() === (level === 2 ? 'h2' : 'h3')) {
      document.execCommand('formatBlock', false, '<p>');
    } else {
      document.execCommand('formatBlock', false, tag);
    }
    syncContentFromDom();
    updateToolbarActiveStates();
  };

  const handleToolbarQuote = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const currentBlock = document.queryCommandValue('formatBlock');
    if (currentBlock && currentBlock.toLowerCase() === 'blockquote') {
      document.execCommand('formatBlock', false, '<p>');
    } else {
      document.execCommand('formatBlock', false, '<blockquote>');
    }
    syncContentFromDom();
    updateToolbarActiveStates();
  };

  const handleToolbarList = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand('insertUnorderedList', false);
    syncContentFromDom();
  };

  const handleToolbarLink = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString() || '';
    const url = window.prompt('Enter URL:', 'https://');
    if (url && url.trim() && url !== 'https://') {
      const cleanUrl = url.trim();
      if (!selectedText) {
        document.execCommand('insertHTML', false, `<a href="${cleanUrl}" class="text-primary underline font-medium">${cleanUrl}</a>`);
      } else {
        document.execCommand('createLink', false, cleanUrl);
      }
      syncContentFromDom();
    }
  };

  const handleStartInlineImage = () => {
    if (textareaRef.current) {
      setCursorPos(textareaRef.current.selectionStart);
    }
    inlineImageInputRef.current?.click();
  };

  const handleInlineImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const cleanCaption = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      try {
        const uploadRes = await uploadArticleImage(file, initialPost?.id);
        if (!uploadRes.url) {
          alert(`Inline image upload failed: ${uploadRes.error || 'Upload failed'}`);
          e.target.value = '';
          return;
        }
        const finalUrl = uploadRes.url;
        if (editorRef.current) {
          editorRef.current.focus();
          document.execCommand('insertHTML', false, `<p><img src="${finalUrl}" alt="${cleanCaption}" class="my-4 rounded-xl max-w-full" /></p><p><br></p>`);
          syncContentFromDom();
        } else {
          const imageTag = `\n\n![${cleanCaption}](${finalUrl})\n\n`;
          const pos = cursorPos !== null ? cursorPos : (textareaRef.current?.selectionStart ?? content.length);
          const newContent = content.substring(0, pos) + imageTag + content.substring(pos);
          setContent(newContent);
          setCursorPos(null);
        }
      } catch (err: any) {
        console.error('Error uploading inline image:', err);
        alert(`Inline image upload error: ${err?.message || 'Upload failed'}`);
      }
      e.target.value = '';
    }
  };

  const insertTextFormatting = (before: string, after: string = '', defaultText: string = 'text') => {
    if (editorRef.current) {
      if (before === '**' && after === '**') {
        handleToolbarBold();
        return;
      }
      if (before === '*' && after === '*') {
        handleToolbarItalic();
        return;
      }
      if (before === '## ') {
        handleToolbarHeading(2);
        return;
      }
      if (before === '### ') {
        handleToolbarHeading(3);
        return;
      }
      if (before.includes('>')) {
        handleToolbarQuote();
        return;
      }
      if (before.includes('- ')) {
        handleToolbarList();
        return;
      }
    }
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const previousText = textarea.value;
    const selectedText = previousText.substring(start, end);
    const textToInsert = selectedText || defaultText;
    const replacement = `${before}${textToInsert}${after}`;
    const newContent = previousText.substring(0, start) + replacement + previousText.substring(end);
    setContent(newContent);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + textToInsert.length);
    }, 50);
  };

  const handleInsertLink = () => {
    if (editorRef.current) {
      handleToolbarLink();
      return;
    }
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const previousText = textarea.value;
    const selectedText = previousText.substring(start, end).trim();
    const linkText = selectedText || 'Link text';
    const replacement = `[${linkText}](https://)`;
    const newContent = previousText.substring(0, start) + replacement + previousText.substring(end);
    setContent(newContent);
    setTimeout(() => {
      textarea.focus();
      const urlStart = start + linkText.length + 3;
      textarea.setSelectionRange(urlStart, urlStart + 8);
    }, 50);
  };

  const parseBlocks = (textContent: string): GutenbergBlock[] => {
    const normalized = formatArticleText(textContent);
    return normalized.split(/\n\n+/).map(p => p.replace(/^\n+|\n+$/g, '')).filter(p => p.trim() || p.includes('\u00A0')).map((chunk, i) => {
      const imgMatch = chunk.trim().match(/^!\[([\s\S]*?)\]\(([\s\S]*?)\)$/);
      if (imgMatch) {
        return {
          id: `img-${i}-${Date.now()}`,
          type: 'image',
          imageUrl: imgMatch[2].trim(),
          imageCaption: imgMatch[1].trim(),
          imageCredit: imageCredit || 'NP News Metro Photo Desk',
          content: '',
        } as GutenbergBlock;
      }

      const h2Match = chunk.match(/^##\s+([\s\S]*)$/);
      const htmlH2Match = chunk.trim().match(/^<h2(?:\s+[^>]*)?>([\s\S]*?)<\/h2>$/i);
      if (h2Match || htmlH2Match) {
        return {
          id: `h2-${i}`,
          type: 'heading',
          level: 2,
          content: htmlH2Match ? chunk.trim() : h2Match![1].trim(),
        } as GutenbergBlock;
      }

      const h3Match = chunk.match(/^###\s+([\s\S]*)$/);
      const htmlH3Match = chunk.trim().match(/^<h3(?:\s+[^>]*)?>([\s\S]*?)<\/h3>$/i);
      if (h3Match || htmlH3Match) {
        return {
          id: `h3-${i}`,
          type: 'heading',
          level: 3,
          content: htmlH3Match ? chunk.trim() : h3Match![1].trim(),
        } as GutenbergBlock;
      }

      const quoteMatch = chunk.match(/^>\s+"?([\s\S]*?)"?$/);
      const htmlQuoteMatch = chunk.trim().match(/^<blockquote(?:\s+[^>]*)?>([\s\S]*?)<\/blockquote>$/i);
      if (quoteMatch || htmlQuoteMatch) {
        return {
          id: `quote-${i}`,
          type: 'pullquote',
          content: htmlQuoteMatch ? chunk.trim() : quoteMatch![1].trim(),
        } as GutenbergBlock;
      }

      const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
      const isOrderedList = lines.length > 0 && lines.every(l => /^\d+\.\s+/.test(l));
      if (isOrderedList) {
        const items = lines.map(l => l.replace(/^\d+\.\s+/, '').trim());
        return {
          id: `list-${i}`,
          type: 'list',
          ordered: true,
          items,
          content: chunk,
        } as GutenbergBlock;
      }

      const isBulletList = lines.length > 0 && lines.every(l => /^[-*]\s+/.test(l));
      if (isBulletList) {
        const items = lines.map(l => l.replace(/^[-*]\s+/, '').trim());
        return {
          id: `list-${i}`,
          type: 'list',
          ordered: false,
          items,
          content: chunk,
        } as GutenbergBlock;
      }

      if (chunk.trim() === '&nbsp;') {
        return {
          id: `p-${i}`,
          type: 'paragraph',
          content: '\u00A0',
        } as GutenbergBlock;
      }

      return {
        id: `p-${i}`,
        type: 'paragraph',
        content: chunk,
      } as GutenbergBlock;
    });
  };

  const parsedBlocks = editorRef.current
    ? editorHtmlToBlocks(editorRef.current.innerHTML, imageCredit || 'NP News Metro Photo Desk')
    : parseBlocks(content);
  const inlineImages = parsedBlocks.filter(b => b.type === 'image');

  const handleUpdateImageCaption = (oldUrl: string, newCaption: string) => {
    if (editorRef.current) {
      editorRef.current.querySelectorAll('img').forEach((img) => {
        if (img.getAttribute('src') === oldUrl) {
          img.setAttribute('alt', newCaption);
        }
      });
      syncContentFromDom();
      return;
    }
    const updated = content.replace(
      new RegExp(`!\\[(.*?)\\]\\(${oldUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'g'),
      `![${newCaption}](${oldUrl})`
    );
    setContent(updated);
  };

  const handleRemoveInlineImage = (urlToRemove: string) => {
    if (editorRef.current) {
      editorRef.current.querySelectorAll('img').forEach((img) => {
        if (img.getAttribute('src') === urlToRemove) {
          const parent = img.parentElement;
          img.remove();
          if (parent && parent.tagName.toLowerCase() === 'p' && !parent.textContent?.trim() && !parent.querySelector('img')) {
            parent.remove();
          }
        }
      });
      syncContentFromDom();
      return;
    }
    const updated = content.replace(
      new RegExp(`!\\[(.*?)\\]\\(${urlToRemove.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)(\\n\\n)?`, 'g'),
      ''
    );
    setContent(updated);
  };

  const insertCleanHtmlIntoEditor = (htmlToInsert: string, isBlockInsert: boolean) => {
    const editor = editorRef.current;
    if (!editor) return;

    const currentPlain = (editor.textContent || '').replace(/\u00A0/g, '').trim();
    const hasMedia = Boolean(editor.querySelector('img, iframe, blockquote, ul, ol, h2, h3, table'));
    const wasEmpty = currentPlain.length === 0 && !hasMedia;

    if (wasEmpty && isBlockInsert) {
      editor.innerHTML = htmlToInsert || '<p><br></p>';
      try {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(range);
        lastEditorRangeRef.current = range.cloneRange();
      } catch {}
      return;
    }

    if (wasEmpty) {
      editor.innerHTML = '<p><br></p>';
      try {
        const sel = window.getSelection();
        const range = document.createRange();
        const p = editor.querySelector('p');
        if (p) {
          range.selectNodeContents(p);
          range.collapse(true);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      } catch {}
    }

    let inserted = false;
    try {
      inserted = document.execCommand('insertHTML', false, htmlToInsert);
    } catch {}

    if (!inserted) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const frag = range.createContextualFragment(htmlToInsert);
        const lastNode = frag.lastChild;
        range.insertNode(frag);
        if (lastNode) {
          range.setStartAfter(lastNode);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } else {
        editor.innerHTML += htmlToInsert;
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<any>) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    const htmlData = clipboardData.getData('text/html');
    const plainData = clipboardData.getData('text/plain');

    if (editorRef.current) {
      if (htmlData && htmlData.trim()) {
        const sanitized = sanitizePastedHtmlForEditor(htmlData);
        if (sanitized.hasContent && sanitized.html) {
          e.preventDefault();
          insertCleanHtmlIntoEditor(sanitized.html, sanitized.isBlock);
          setIsEditorEmpty(false);
          syncContentFromDom();
          updateToolbarActiveStates();
          return;
        }
      }
      if (plainData !== undefined && plainData !== null && plainData.length > 0) {
        e.preventDefault();
        const plainHtml = plainTextToEditorHtml(plainData);
        const isBlockInsert = plainData.includes('\n');
        insertCleanHtmlIntoEditor(plainHtml, isBlockInsert);
        setIsEditorEmpty(false);
        syncContentFromDom();
        updateToolbarActiveStates();
        return;
      }
    }

    const formatted = formatPastedContent(htmlData, plainData);
    if (!formatted) return;

    e.preventDefault();
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent(prev => prev ? `${prev}\n\n${formatted}` : formatted);
      return;
    }

    const success = document.execCommand?.('insertText', false, formatted);
    if (!success) {
      const start = textarea.selectionStart ?? 0;
      const end = textarea.selectionEnd ?? 0;
      const prev = textarea.value;
      const nextVal = prev.substring(0, start) + formatted + prev.substring(end);
      setContent(nextVal);
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.selectionStart = textarea.selectionEnd = start + formatted.length;
      });
    }
  };

  const handleFormatParagraphSpacing = () => {
    if (editorRef.current) {
      const currentMarkdown = htmlToEditorMarkdown(editorRef.current.innerHTML);
      const formatted = cleanParagraphFlow(currentMarkdown);
      editorRef.current.innerHTML = markdownToEditorHtml(formatted);
      setContent(formatted);
      syncContentFromDom();
      return;
    }

    const textarea = textareaRef.current;
    if (!textarea) {
      setContent(prev => cleanParagraphFlow(prev));
      return;
    }

    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;

    if (start !== end) {
      const selected = content.substring(start, end);
      const formatted = cleanParagraphFlow(selected);
      const updated = content.substring(0, start) + formatted + content.substring(end);
      setContent(updated);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start, start + formatted.length);
      }, 50);
    } else {
      const formatted = cleanParagraphFlow(content);
      setContent(formatted);
      setTimeout(() => {
        textarea.focus();
      }, 50);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (t: string) => setTags(tags.filter(tag => tag !== t));

  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const readTimeMin = Math.max(1, Math.ceil(wordCount / 200));

  const getCalculatedPublishDate = (): string => {
    if (publishDateType === 'custom' && customPublishDate) {
      try {
        return new Date(customPublishDate).toISOString();
      } catch (e) {}
    }
    return new Date().toISOString();
  };

  const isDirty = (): boolean => {
    if (initialPost) {
      const initialBlocksContent = reconstructMarkdownFromBlocks(initialPost.blocks, initialPost.content || initialPost.dek || '');

      return (
        (title || '') !== (initialPost.title || '') ||
        (dek || '') !== (initialPost.dek || '') ||
        content !== initialBlocksContent ||
        category !== (initialPost.category || 'india') ||
        deskId !== (initialPost.desk || 'india') ||
        (subcategory || '') !== (initialPost.subcategory || '') ||
        (featuredImage || '') !== (initialPost.featuredImage || '') ||
        (imageCaption || '') !== (initialPost.imageCaption || '') ||
        (imageCredit || 'NP News Metro Photo Desk') !== (initialPost.imageCredit || 'NP News Metro Photo Desk') ||
        (imageAlt || '') !== (initialPost.imageAlt || '') ||
        isBreaking !== (initialPost.isBreaking || false) ||
        isOpinion !== (initialPost.isOpinion || false) ||
        (seoTitle || '') !== (initialPost.seoTitle || '') ||
        (metaDescription || '') !== (initialPost.seoDescription || '') ||
        (slug || '') !== (initialPost.slug || '')
      );
    }
    // Brand-new article: considered dirty if user typed any text or selected media
    return Boolean(
      title.trim() ||
      content.trim() ||
      dek.trim() ||
      featuredImage ||
      (authorType === 'external' && customAuthorName.trim())
    );
  };

  const getPostData = (overrideStatus?: EditorialStatus): Partial<WpPost> & { isEdit?: boolean } => {
    const liveHtml = editorRef.current ? editorRef.current.innerHTML : '';
    const liveContent = editorRef.current ? htmlToEditorMarkdown(liveHtml) : content;
    const domBlocks = editorRef.current
      ? editorHtmlToBlocks(liveHtml, imageCredit || 'NP News Metro Photo Desk')
      : [];
    const blocks = domBlocks.length > 0 ? domBlocks : parseBlocks(liveContent);
    const effectiveSlug = slug && slug !== 'auto-draft' ? slug : slugifyText(title || 'story');
    const effectiveId = persistedDraftId || initialPost?.id || `post-${Date.now()}`;
    const effectiveIsEdit = isEditMode || Boolean(initialPost?.id) || Boolean(persistedDraftId);
    const effectiveStatus = overrideStatus || status || 'draft';
    const isPublishingFromDraft =
      effectiveStatus === 'published' &&
      (!initialPost || (initialPost.status !== 'published' && initialPost.editorialStatus !== 'published'));

    return {
      id: effectiveId,
      isEdit: effectiveIsEdit,
      title: title || 'Untitled News Story',
      titleHi: title || 'Untitled News Story',
      slug: effectiveSlug,
      content: liveContent,
      desk: deskId,
      category,
      subcategory,
      location,
      sourceAgency,
      authorId: authorId,
      customAuthor: {
        name: customAuthorName.trim() || selectedAuthor.name,
        role: customAuthorRole.trim() || 'Newsroom',
        avatar: customAuthorAvatar || DEFAULT_AUTHOR_AVATAR,
        bio: (selectedAuthor as any)?.bio || '',
        isGuest: true,
      },
      tags: Array.from(new Set([...tags, subcategory].filter(Boolean))),
      featuredImage: featuredImage || '',
      imageCredit: imageCredit || 'NP News Metro Photo Desk',
      imageCaption: imageCaption || '',
      imageAlt: imageAlt || title,
      isBreaking: isBreaking,
      isOpinion: isOpinion || category === 'opinion' || deskId === 'opinion',
      seoTitle: seoTitle || title,
      seoDescription: metaDescription || dek || title,
      blocks: blocks.length > 0 ? blocks : [
        { id: 'b1', type: 'paragraph', content: dek || title }
      ],
      publishedAt: getCalculatedPublishDate(),
      updatedAt: new Date().toISOString(),
      viewsCount: initialPost?.viewsCount || 0,
      commentCount: initialPost?.commentCount || 0,
      dek: dek || '',
      dekHi: initialPost && dek === initialPost.dek ? initialPost.dekHi : undefined,
      readTime: `${readTimeMin} min read`,
      sharesCount: initialPost?.sharesCount || 0,
      isLead: isPublishingFromDraft ? true : (initialPost?.isLead !== undefined ? initialPost.isLead : true),
      isFeatured: true,
      editorialStatus: effectiveStatus,
      status: effectiveStatus,
    };
  };

  const performSaveDraft = async (options: { silent?: boolean; isAutoSave?: boolean } = { silent: true }): Promise<WpPost | undefined> => {
    // NEVER auto-save or revert a published story into a draft
    if (
      status === 'published' || 
      initialPost?.status === 'published' || 
      initialPost?.editorialStatus === 'published' || 
      isPostPublished(initialPost)
    ) {
      return undefined;
    }

    if (!isDirty() && !persistedDraftId && !initialPost) return undefined;
    if (isSavingRef.current) return undefined;

    isSavingRef.current = true;
    setIsSaving(true);
    setSaveStatus('saving');

    const postData = getPostData('draft');

    // 1. Immediately write to isolated draft storage for safe persistence without publishing
    try {
      saveDraftPost(postData as WpPost);
    } catch (e) {}

    // 2. Persist to database/parent
    try {
      const saved = await onSaveDraft(postData, options);
      if (saved && saved.id) {
        setPersistedDraftId(saved.id);
        setIsEditMode(true);
      }
      setSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      return saved || (postData as WpPost);
    } catch (err) {
      console.warn('Auto-save to database failed, saved in local cache:', err);
      setSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (locally)');
      return postData as WpPost;
    } finally {
      setIsSaving(false);
      isSavingRef.current = false;
    }
  };

  // 1-minute inactivity countdown if restored after an accidental refresh
  const [refreshInactivitySeconds, setRefreshInactivitySeconds] = useState<number | null>(
    restoredFromMistakenRefresh ? 60 : null
  );
  const userHasInteractedRef = useRef(false);

  const cancelInactivityTimer = React.useCallback(() => {
    userHasInteractedRef.current = true;
    setRefreshInactivitySeconds(null);
  }, []);

  // When user interacts or types anything, cancel the 1-minute countdown immediately
  useEffect(() => {
    if (!restoredFromMistakenRefresh || refreshInactivitySeconds === null) return;
    const handleActivity = () => {
      cancelInactivityTimer();
    };
    window.addEventListener('keydown', handleActivity, { once: true });
    window.addEventListener('input', handleActivity, { once: true });
    window.addEventListener('click', handleActivity, { once: true });
    return () => {
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('input', handleActivity);
      window.removeEventListener('click', handleActivity);
    };
  }, [restoredFromMistakenRefresh, refreshInactivitySeconds, cancelInactivityTimer]);

  // If user modifies any field state, cancel the timer
  useEffect(() => {
    if (userHasInteractedRef.current || refreshInactivitySeconds === null) return;
    if (
      (title && title !== (initialPost?.title || '')) ||
      (dek && dek !== (initialPost?.dek || '')) ||
      (content && content !== (initialPost?.blocks?.[0]?.content || initialPost?.dek || ''))
    ) {
      cancelInactivityTimer();
    }
  }, [title, dek, content, refreshInactivitySeconds, initialPost, cancelInactivityTimer]);

  // Countdown effect: if 60s elapse with no activity, save to draft and redirect to dashboard
  useEffect(() => {
    if (refreshInactivitySeconds === null) return;

    if (refreshInactivitySeconds <= 0) {
      performSaveDraft({ silent: true }).then(() => {
        if (onRedirectToDashboard) {
          onRedirectToDashboard();
        } else if (onBack) {
          onBack();
        }
      });
      return;
    }

    const timer = setInterval(() => {
      setRefreshInactivitySeconds(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [refreshInactivitySeconds, onRedirectToDashboard, onBack]);

  const handleBack = async () => {
    cancelInactivityTimer();
    if (isDirty()) {
      await performSaveDraft({ silent: true });
    }
    if (onBack) {
      onBack();
    }
  };

  // Register draft saving callback with parent component (for sidebar navigation intercept)
  useEffect(() => {
    if (registerSaveDraft) {
      registerSaveDraft(async () => {
        await performSaveDraft({ silent: true });
      });
    }
  }, [
    registerSaveDraft, title, dek, content, category, featuredImage, tags,
    persistedDraftId, isEditMode, authorType, customAuthorName, customAuthorRole,
    customAuthorAvatar, slug, seoTitle, metaDescription, isBreaking, isOpinion
  ]);

  // Continuous background auto-save to draft
  useEffect(() => {
    const postData = getPostData();
    try {
      localStorage.setItem('np_news_preview_draft', JSON.stringify(postData));
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('np_news_preview_channel');
        channel.postMessage({ type: 'UPDATE_PREVIEW', post: postData });
        channel.close();
      }
    } catch (err) {}

    if (!isDirty() || status === 'published' || isPostPublished(initialPost)) return;

    const timer = setTimeout(() => {
      performSaveDraft({ silent: true, isAutoSave: true });
    }, 30000);

    return () => clearTimeout(timer);
  }, [
    title, dek, content, category, deskId, subcategory, articleType, location, sourceAgency,
    authorType, authorId, customAuthorName, customAuthorRole, customAuthorAvatar,
    publishDateType, customPublishDate, tags, featuredImage, imageCredit,
    imageCaption, imageAlt, isBreaking, isOpinion, seoTitle, metaDescription, slug,
    primaryTopic, focusKeyphrase, secondaryKeywords, status, initialPost
  ]);

  // Lifecycle listeners: Save draft on accidental refresh (F5/reload) and page exit/hide
  useEffect(() => {
    const isAlreadyPublished = status === 'published' || isPostPublished(initialPost) || initialPost?.status === 'published';

    const handleBeforeUnload = () => {
      if (isDirty() && !isAlreadyPublished) {
        const postData = getPostData();
        try {
          setRefreshSession({
            post: postData,
            adminSection: (isEditMode || initialPost?.id) ? 'edit-article' : 'new-article',
            isEdit: isEditMode || Boolean(initialPost?.id),
            refreshedAt: Date.now(),
          });
          saveDraftPost(postData as WpPost);
        } catch (err) {}
        onSaveDraft(postData, { silent: true });
      }
    };

    const handlePageHide = () => {
      if (isDirty() && !isAlreadyPublished) {
        const postData = getPostData();
        try {
          saveDraftPost(postData as WpPost);
        } catch (err) {}
        onSaveDraft(postData, { silent: true });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isDirty() && !isAlreadyPublished) {
        performSaveDraft({ silent: true });
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    title, dek, content, category, deskId, subcategory, articleType, location, sourceAgency,
    authorType, authorId, customAuthorName, customAuthorRole, customAuthorAvatar,
    publishDateType, customPublishDate, tags, featuredImage, imageCredit,
    imageCaption, imageAlt, isBreaking, isOpinion, seoTitle, metaDescription, slug,
    primaryTopic, focusKeyphrase, secondaryKeywords, persistedDraftId, isEditMode
  ]);

  const handleOpenNewTabPreview = () => {
    const postData = getPostData();
    try {
      localStorage.setItem('np_news_preview_draft', JSON.stringify(postData));
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('np_news_preview_channel');
        channel.postMessage({ type: 'UPDATE_PREVIEW', post: postData });
        channel.close();
      }
    } catch (err) {}
    const previewUrl = window.location.origin + '/?preview=true';
    window.open(previewUrl, '_blank');
  };

  const selectedAuthor = authorsList.find(a => 
    a.id === authorId || 
    a.name === authorId ||
    (initialPost?.customAuthor?.name && a.name.trim().toLowerCase() === initialPost.customAuthor.name.trim().toLowerCase())
  ) || authorsList[0] || DEFAULT_AUTHORS_LIST[0];

  // Dynamic SEO Checklist
  const seoChecklist = [
    { label: 'Keyword / topic covered in story', passed: focusKeyphrase ? content.toLowerCase().includes(focusKeyphrase.toLowerCase()) || title.toLowerCase().includes(focusKeyphrase.toLowerCase()) : false },
    { label: 'Headline character length optimal (40-90)', passed: title.length >= 40 && title.length <= 90 },
    { label: 'Subheadline (Dek) or Meta description ready', passed: (metaDescription || dek).length >= 40 },
    { label: 'Featured hero image set (16:9 ratio)', passed: !!featuredImage },
    { label: 'Photo Alt text configured for accessibility', passed: !!(imageAlt || imageCaption) },
    { label: 'Author byline accreditation assigned', passed: !!customAuthorName.trim() },
    { label: 'Source accreditation established', passed: !!sourceAgency.trim() },
    { label: 'Desk category & subcategory mapped', passed: !!category && !!subcategory },
    { label: 'Canonical URL slug ready', passed: !!slug && slug.length >= 3 },
  ];

  const seoPassedCount = seoChecklist.filter(item => item.passed).length;
  const renderCustomDropdown = <T extends string>({
    id,
    value,
    options,
    onChange,
    placeholder,
    maxHeight = 'max-h-60',
  }: {
    id: string;
    value: T;
    options: Array<{ value: T; label: string }>;
    onChange: (val: T) => void;
    placeholder?: string;
    maxHeight?: string;
  }) => {
    const isOpen = openSidebarDropdown === id;
    const selectedOpt = options.find(o => o.value === value);

    return (
      <div data-editor-dropdown="true" className="relative w-full">
        <button
          type="button"
          onClick={() => setOpenSidebarDropdown(isOpen ? null : id)}
          className={`w-full bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 shadow-2xs hover:border-slate-300 flex items-center justify-between gap-2 cursor-pointer transition-all ${
            isOpen ? 'ring-2 ring-slate-900/10 border-slate-400 bg-slate-50' : ''
          }`}
        >
          <span className="truncate">{selectedOpt?.label || placeholder || value}</span>
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-slate-700' : ''}`} />
        </button>

        {isOpen && (
          <div className={`absolute left-0 right-0 top-full mt-1.5 bg-white/95 backdrop-blur-xl border border-slate-200/90 rounded-2xl shadow-xl p-1.5 z-50 text-xs animate-fadeIn space-y-0.5 overflow-y-auto ${maxHeight} hide-scrollbar`}>
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpenSidebarDropdown(null);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors text-left ${
                    isSelected
                      ? 'bg-slate-900 text-white font-semibold shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-white ml-2 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] font-sans text-slate-800 pb-24 antialiased selection:bg-blue-600 selection:text-white">
      {/* Hidden Upload Inputs */}
      <input type="file" ref={featuredImageInputRef} onChange={handleFeaturedImageUpload} accept="image/*" className="hidden" />
      <input type="file" ref={inlineImageInputRef} onChange={handleInlineImageSelected} accept="image/*" className="hidden" />
      <input type="file" ref={authorAvatarInputRef} onChange={handleAuthorAvatarUpload} accept="image/*" className="hidden" />

      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-white/80 shadow-xs">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-14 sm:h-16 py-2 sm:py-0 flex items-center justify-between gap-2 sm:gap-4 flex-wrap sm:flex-nowrap">
          
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={handleBack}
                className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 flex items-center justify-center text-slate-700 shadow-2xs transition-all cursor-pointer shrink-0"
                title="Save Draft & Back to Dashboard/Publishing Center"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="font-bold text-slate-900 text-base sm:text-lg tracking-tight">
                  {initialPost ? 'Edit Article' : 'Article Creator'}
                </h1>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border shadow-2xs ${
                  status === 'published' 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80' 
                    : 'bg-amber-50 text-amber-700 border-amber-200/70'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${status === 'published' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span>{status === 'published' ? 'Published' : 'Draft'}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span className="flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${isSaving ? 'bg-amber-400 animate-ping' : 'bg-emerald-500'}`} />
                  <span className={isSaving ? 'text-amber-600 font-medium' : 'text-slate-500'}>
                    {isSaving ? 'Saving...' : `Saved ${lastSavedTime ? '• ' + lastSavedTime : ''}`}
                  </span>
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500 truncate">
                  By <strong className="font-medium text-slate-700">{customAuthorName.trim() || selectedAuthor.name}</strong>
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500">{wordCount} words</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenNewTabPreview}
              className="h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
              title="Preview in new tab with real-time sync"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Preview Tab</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Modal View</span>
            </button>

            <button
              type="button"
              onClick={() => onPublishNow(getPostData('published'))}
              className="h-9 px-4 bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center cursor-pointer shrink-0"
            >
              <span>{initialPost ? 'Update Story' : 'Publish Story'}</span>
            </button>
          </div>
        </div>
      </header>

      {refreshInactivitySeconds !== null && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center justify-between text-xs text-amber-950 shadow-2xs">
          <div className="flex items-center gap-2 flex-wrap">
            <Clock className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
            <span>
              <strong>Restored after accidental refresh:</strong> Your article is preserved. If no changes are made within <strong className="text-amber-700 font-mono font-bold text-sm">{refreshInactivitySeconds}s</strong>, it will be kept in Drafts and you will return to the Dashboard.
            </span>
          </div>
          <button
            type="button"
            onClick={cancelInactivityTimer}
            className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-md font-semibold text-xs transition-colors cursor-pointer shrink-0 ml-3 shadow-2xs"
          >
            Continue Editing (रखें)
          </button>
        </div>
      )}

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-12">
        {/* Mobile Segmented Switcher (Visible on <lg screens) */}
        <div className="lg:hidden mb-4 bg-slate-200/80 p-1 rounded-full flex items-center gap-1 text-xs font-semibold shadow-inner">
          <button
            type="button"
            onClick={() => setMobileTab('content')}
            className={"flex-1 py-1.5 px-3 rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer " + (mobileTab === 'content' ? "bg-slate-900 text-white font-bold shadow-xs" : "text-slate-600 hover:text-slate-900")}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Story Writing (लेखन)</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('settings')}
            className={"flex-1 py-1.5 px-3 rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer " + (mobileTab === 'settings' ? "bg-slate-900 text-white font-bold shadow-xs" : "text-slate-600 hover:text-slate-900")}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings & SEO ({seoPassedCount}/{seoChecklist.length})</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          
          <div className={"flex-1 w-full min-w-0 space-y-6 " + (mobileTab === 'content' ? "block" : "hidden lg:block")}>
            
            <div className="bg-white/90 backdrop-blur-md rounded-3xl shadow-xs border border-white/80 overflow-hidden transition-all">
              
              <div className="pt-6 sm:pt-8 px-6 sm:px-10 pb-4">
                <textarea
                  ref={titleTextareaRef}
                  rows={1}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    adjustTitleHeight();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      dekTextareaRef.current?.focus();
                    }
                  }}
                  placeholder="Title"
                  style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
                  className="w-full text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-slate-900 placeholder:text-slate-300/80 border-none outline-none focus:outline-none focus:ring-0 ring-0 focus-visible:outline-none bg-transparent resize-none leading-tight tracking-tight selection:bg-blue-600 selection:text-white overflow-hidden block"
                />

                <div className="mt-3">
                  <textarea
                    ref={dekTextareaRef}
                    rows={1}
                    value={dek}
                    onChange={(e) => {
                      setDek(e.target.value);
                      adjustDekHeight();
                    }}
                    onFocus={() => {
                      lastFocusedZoneRef.current = 'dek';
                      updateToolbarActiveStates();
                    }}
                    onSelect={() => {
                      lastFocusedZoneRef.current = 'dek';
                      updateToolbarActiveStates();
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
                        e.preventDefault();
                        handleDekBold();
                        return;
                      }
                      if (e.key === 'Enter') {
                        e.stopPropagation();
                      }
                    }}
                    placeholder="Add a subtitle or lead summary..."
                    style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
                    className="w-full text-lg sm:text-xl text-slate-500 font-serif italic placeholder:text-slate-300/80 border-none outline-none focus:outline-none focus:ring-0 ring-0 focus-visible:outline-none bg-transparent resize-none leading-relaxed selection:bg-blue-600 selection:text-white overflow-hidden"
                  />
                </div>

                {title && (
                  <div className="mt-2 text-[11px] text-slate-400 font-mono flex items-center gap-2 select-none pt-1">
                    <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">npnewsmetro.com/{category}/<strong className="text-slate-600 font-semibold">{slug}</strong></span>
                    <span className="text-slate-400 ml-auto font-sans text-[10px]">{title.length}/90 chars</span>
                  </div>
                )}
              </div>

              <div className="sticky top-14 sm:top-16 z-30 flex items-center justify-between px-6 sm:px-10 py-2 border-y border-slate-100 bg-white/90 backdrop-blur-md overflow-x-auto whitespace-nowrap scrollbar-none">
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={handleStartInlineImage}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-900 hover:text-white rounded-lg transition-all cursor-pointer group"
                    title="Insert photo at cursor position"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-slate-600 group-hover:text-white transition-colors" />
                    <span>Photo</span>
                  </button>

                  <div className="w-px h-4 bg-slate-200/80 mx-1"></div>

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarHeading(2);
                    }}
                    className="px-2.5 py-1 text-xs font-serif font-bold text-slate-700 hover:bg-slate-900 hover:text-white rounded-md transition-all cursor-pointer"
                    title="Heading 2 (##)"
                  >
                    H2
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarHeading(3);
                    }}
                    className="px-2.5 py-1 text-xs font-serif font-bold text-slate-700 hover:bg-slate-900 hover:text-white rounded-md transition-all cursor-pointer"
                    title="Heading 3 (###)"
                  >
                    H3
                  </button>

                  <div className="w-px h-4 bg-slate-200/80 mx-1"></div>

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarBold();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToolbarBold();
                      }
                    }}
                    aria-label="Toggle bold text (Ctrl+B / Cmd+B)"
                    aria-pressed={isBoldActive}
                    className={`p-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                      isBoldActive
                        ? 'bg-slate-900 text-white shadow-xs ring-1 ring-slate-900 font-bold scale-[1.05]'
                        : 'text-slate-700 hover:bg-slate-900 hover:text-white'
                    }`}
                    title={isBoldActive ? 'Bold is ON (Click or Ctrl+B to remove bold)' : 'Bold (Ctrl+B / Cmd+B)'}
                  >
                    <Bold className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarItalic();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToolbarItalic();
                      }
                    }}
                    className={`p-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                      isItalicActive
                        ? 'bg-slate-900 text-white shadow-xs ring-1 ring-slate-900 font-bold scale-[1.05]'
                        : 'text-slate-700 hover:bg-slate-900 hover:text-white'
                    }`}
                    title={isItalicActive ? 'Italic is ON (Click or Ctrl+I to turn off)' : 'Italic (Ctrl+I / Cmd+I)'}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>

                  <div className="w-px h-4 bg-slate-200/80 mx-1"></div>

                  {/* Alignment buttons (MS Word style) */}
                  <div className="flex items-center gap-0.5 bg-slate-100/80 p-0.5 rounded-lg border border-slate-200/70">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToolbarAlign('left');
                      }}
                      className={`p-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                        currentAlignment === 'left'
                          ? 'bg-slate-900 text-white shadow-xs ring-1 ring-slate-900 scale-[1.05]'
                          : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                      title="Align Left (Ctrl+L)"
                      aria-label="Align Left"
                    >
                      <AlignLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToolbarAlign('center');
                      }}
                      className={`p-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                        currentAlignment === 'center'
                          ? 'bg-slate-900 text-white shadow-xs ring-1 ring-slate-900 scale-[1.05]'
                          : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                      title="Align Center (Ctrl+E)"
                      aria-label="Align Center"
                    >
                      <AlignCenter className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToolbarAlign('right');
                      }}
                      className={`p-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                        currentAlignment === 'right'
                          ? 'bg-slate-900 text-white shadow-xs ring-1 ring-slate-900 scale-[1.05]'
                          : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                      title="Align Right (Ctrl+R)"
                      aria-label="Align Right"
                    >
                      <AlignRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToolbarAlign('justify');
                      }}
                      className={`p-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                        currentAlignment === 'justify'
                          ? 'bg-slate-900 text-white shadow-xs ring-1 ring-slate-900 scale-[1.05]'
                          : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                      title="Justify (Ctrl+J)"
                      aria-label="Justify text"
                    >
                      <AlignJustify className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-px h-4 bg-slate-200/80 mx-1"></div>

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarQuote();
                    }}
                    className="p-1.5 text-slate-700 hover:bg-slate-900 hover:text-white rounded-md transition-all cursor-pointer"
                    title="Pull Quote (>)"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarList();
                    }}
                    className="p-1.5 text-slate-700 hover:bg-slate-900 hover:text-white rounded-md transition-all cursor-pointer"
                    title="Bullet List (-)"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToolbarLink();
                    }}
                    className="p-1.5 text-slate-700 hover:bg-slate-900 hover:text-white rounded-md transition-all cursor-pointer"
                    title="Add Link [Text](URL)"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="w-px h-4 bg-slate-200/80 mx-1"></div>

                  <button
                    type="button"
                    onClick={handleFormatParagraphSpacing}
                    className="px-2 py-1 text-slate-700 hover:bg-slate-900 hover:text-white rounded-md transition-all cursor-pointer flex items-center gap-1.5 group"
                    title="Format Paragraph Spacing (Add clean space between lines/paragraphs)"
                  >
                    <WrapText className="w-3.5 h-3.5 text-slate-600 group-hover:text-white transition-colors" />
                    <span className="text-[11px] font-semibold text-slate-600 group-hover:text-white transition-colors">Space Lines</span>
                  </button>
                </div>

                <div className="text-xs text-slate-400 font-medium select-none">
                  {wordCount} words • {readTimeMin} min read
                </div>
              </div>

              <div className="relative px-6 sm:px-10 py-6">
                {isEditorEmpty && (
                  <div className="absolute top-6 left-6 sm:left-10 text-base sm:text-lg text-slate-300 font-serif italic pointer-events-none select-none">
                    Tell your story...
                  </div>
                )}
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => {
                    const textLen = (editorRef.current?.textContent || '').trim().length;
                    const hasMedia = Boolean(editorRef.current?.querySelector('img, iframe, blockquote, ul, ol, h2, h3'));
                    setIsEditorEmpty(textLen === 0 && !hasMedia);
                    syncContentFromDom();
                    updateToolbarActiveStates();
                  }}
                  onKeyDown={handleEditorKeyDown}
                  onKeyUp={updateToolbarActiveStates}
                  onMouseUp={updateToolbarActiveStates}
                  onFocus={() => {
                    try {
                      document.execCommand('defaultParagraphSeparator', false, 'p');
                    } catch {}
                    lastFocusedZoneRef.current = 'editor';
                    updateToolbarActiveStates();
                  }}
                  onSelect={() => {
                    lastFocusedZoneRef.current = 'editor';
                    updateToolbarActiveStates();
                  }}
                  onPaste={handlePaste}
                  style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
                  className="w-full text-base sm:text-lg leading-relaxed text-slate-800 font-serif border-none outline-none focus:outline-none focus:ring-0 ring-0 focus-visible:outline-none min-h-[460px] bg-transparent selection:bg-blue-600 selection:text-white [&_b]:font-bold [&_b]:text-slate-950 [&_strong]:font-bold [&_strong]:text-slate-950 [&_em]:italic [&_i]:italic [&_u]:underline [&_s]:line-through [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-slate-900 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-slate-900 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_blockquote]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_ul]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1 [&_ol]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-2 [&_p]:mb-4 [&_.text-center]:text-center [&_.text-right]:text-right [&_.text-justify]:text-justify [&_.text-left]:text-left"
                />
              </div>

              {inlineImages.length > 0 && (
                <div className="px-6 sm:px-10 py-6 border-t border-slate-100 bg-slate-50/40 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span>Embedded Photos ({inlineImages.length})</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {inlineImages.map((img, idx) => (
                      <div key={idx} className="bg-white border border-slate-200/70 rounded-2xl p-3 shadow-2xs space-y-2 relative group">
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-100">
                          <img src={img.imageUrl} alt={img.imageCaption || 'Photo'} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleRemoveInlineImage(img.imageUrl || '')}
                            className="absolute top-2 right-2 p-1.5 bg-slate-900/80 hover:bg-red-600 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                            title="Delete photo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        
                        <input
                          type="text"
                          value={img.imageCaption || ''}
                          onChange={(e) => handleUpdateImageCaption(img.imageUrl || '', e.target.value)}
                          placeholder="Caption (optional)..."
                          className="w-full text-xs bg-slate-50/70 border border-slate-200/60 rounded-lg px-2.5 py-1.5 focus:bg-white focus:outline-hidden text-slate-700 placeholder:text-slate-400"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="px-6 sm:px-10 py-3 border-t border-slate-100/80 flex items-center justify-between text-xs text-slate-400 select-none">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span>Markdown supported • Autosaved</span>
                </div>
                <div>
                  {content.length} characters
                </div>
              </div>

            </div>

            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
              <div 
                className="px-6 py-4 border-b border-slate-100 flex items-center justify-between cursor-pointer select-none bg-slate-50/50"
                onClick={() => toggleBox('seo')}
              >
                <div className="flex items-center gap-2.5">
                  <Search className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-800">SEO & KEYWORDS</h3>
                </div>
                {boxesOpen.seo ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>

              {boxesOpen.seo && (
                <div className="p-6 space-y-6">
                  
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Google Search Live Preview
                    </span>
                    <div className="text-xs text-emerald-800 font-sans truncate">
                      https://www.npnewsmetro.com/{category}/{slug || 'story-url'}
                    </div>
                    <div className="text-lg font-medium text-blue-700 hover:underline cursor-pointer font-sans leading-snug">
                      {seoTitle || title || 'Story Title — NP News Metro'}
                    </div>
                    <div className="text-xs sm:text-sm text-slate-600 font-sans leading-relaxed line-clamp-2">
                      {metaDescription || dek || content.slice(0, 160) || 'NP News Metro dispatch reporting on latest development in national news, policy and politics.'}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Primary Topic</label>
                      <input
                        type="text"
                        value={primaryTopic}
                        onChange={(e) => setPrimaryTopic(e.target.value)}
                        placeholder="e.g. National Affairs"
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Primary Focus Keyword</label>
                      <input
                        type="text"
                        value={focusKeyphrase}
                        onChange={(e) => setFocusKeyphrase(e.target.value)}
                        placeholder="e.g. parliament budget 2026"
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Secondary Keywords</label>
                      <input
                        type="text"
                        value={secondaryKeywords}
                        onChange={(e) => setSecondaryKeywords(e.target.value)}
                        placeholder="Comma-separated keywords..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">URL Slug</label>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-hidden font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">SEO Title (Appears in Search Engines)</label>
                    <input
                      type="text"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      placeholder="Title for search engine results..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Meta Description (150-160 chars recommended)</label>
                    <textarea
                      rows={2}
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                      placeholder="Write description shown in Google search results..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs focus:border-blue-500 focus:bg-white focus:outline-hidden resize-none"
                    />
                  </div>

                </div>
              )}
            </div>

          </div>

          <div className={"w-full lg:w-[360px] shrink-0 space-y-5 " + (mobileTab === "settings" ? "block" : "hidden lg:block")}>
            
            <div className={`bg-white/80 backdrop-blur-md rounded-3xl shadow-xs border border-white/80 transition-all relative ${openSidebarDropdown === 'status' || openSidebarDropdown === 'visibility' ? 'z-40' : 'z-20'}`}>
              <div 
                className="px-5 py-4 border-b border-slate-100/80 flex items-center justify-between cursor-pointer select-none bg-white/40 hover:bg-white/60 backdrop-blur-xs transition-colors rounded-t-3xl"
                onClick={() => toggleBox('publish')}
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-slate-800" />
                  <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">PUBLISHING</h3>
                </div>
                {boxesOpen.publish ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>

              {boxesOpen.publish && (
                <div className="p-5 space-y-4 text-sm">
                  
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleOpenNewTabPreview}
                      className="w-full h-9 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-xl text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                    >
                      <ExternalLink className="w-4 h-4 text-slate-600" />
                      <span>Preview in New Tab (Live Sync)</span>
                    </button>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => performSaveDraft({ silent: false })}
                        className="h-9 py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-700 rounded-xl font-semibold text-xs transition-all text-center cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Save Draft</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPreviewOpen(true)}
                        className="h-9 py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-700 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>Modal Preview</span>
                      </button>
                    </div>
                    {initialPost && onDeleteArticle && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Are you sure you want to move \"" + title.slice(0, 40) + "...\" to Trash / Recovery?")) {
                            onDeleteArticle(initialPost);
                          }
                        }}
                        className="w-full h-9 py-2 px-3 bg-red-50/80 hover:bg-red-100 text-red-700 border border-red-200/80 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer mt-2 shadow-2xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Move to Trash (कचरे में डालें)</span>
                      </button>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100/80 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-600" />
                      <span>Publishing Timing:</span>
                    </div>

                    <div className="grid grid-cols-2 p-1 bg-slate-100/90 backdrop-blur-md rounded-full border border-slate-200/80 w-full shadow-inner">
                      <button
                        type="button"
                        onClick={() => setPublishDateType('now')}
                        className={`h-8 px-3 rounded-full font-bold text-xs transition-all cursor-pointer text-center flex items-center justify-center ${
                          publishDateType === 'now'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-500 hover:text-slate-800 font-semibold hover:bg-white/40'
                        }`}
                      >
                        Publish Immediately
                      </button>
                      <button
                        type="button"
                        onClick={() => setPublishDateType('custom')}
                        className={`h-8 px-3 rounded-full font-bold text-xs transition-all cursor-pointer text-center flex items-center justify-center ${
                          publishDateType === 'custom'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-500 hover:text-slate-800 font-semibold hover:bg-white/40'
                        }`}
                      >
                        Schedule Date
                      </button>
                    </div>

                    {publishDateType === 'custom' && (
                      <div className="mt-2 bg-white/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5 shadow-2xs">
                        <label className="block text-[11px] font-bold text-slate-600">Select Date & Time (IST):</label>
                        <input
                          type="datetime-local"
                          value={customPublishDate}
                          onChange={(e) => setCustomPublishDate(e.target.value)}
                          className="w-full text-xs bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-slate-800 font-medium focus:ring-1 focus:ring-slate-300 focus:outline-hidden shadow-2xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100/80 space-y-3.5 text-xs text-slate-600">
                    {/* Editorial Status */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Editorial Status:</label>
                      {renderCustomDropdown({
                        id: 'status',
                        value: status,
                        options: [
                          { value: 'draft', label: 'Draft' },
                          { value: 'review', label: 'Review / Copyedit' },
                          { value: 'scheduled', label: 'Scheduled' },
                          { value: 'published', label: 'Published' },
                        ],
                        onChange: (val) => setStatus(val as EditorialStatus),
                      })}
                    </div>

                    {/* Visibility */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Visibility:</label>
                      {renderCustomDropdown({
                        id: 'visibility',
                        value: visibility,
                        options: [
                          { value: 'Public', label: 'Public (All Readers)' },
                          { value: 'Subscribers', label: 'Subscribers Only' },
                          { value: 'Private', label: 'Private / Internal' },
                        ],
                        onChange: (val) => setVisibility(val),
                      })}
                    </div>

                    {/* Mark as Breaking Story Toggle */}
                    <div 
                      onClick={() => setIsBreaking(!isBreaking)}
                      className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer select-none ${
                        isBreaking 
                          ? 'bg-red-50/90 border-red-200/90 shadow-2xs' 
                          : 'bg-white border-slate-200/80 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Flame className={`w-4 h-4 ${isBreaking ? 'text-red-600 animate-pulse' : 'text-slate-400'}`} />
                        <span className={`text-xs font-bold ${isBreaking ? 'text-red-900' : 'text-slate-700'}`}>
                          Mark as Breaking Story
                        </span>
                      </div>
                      <div className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out ${isBreaking ? 'bg-red-600' : 'bg-slate-200'}`}>
                        <div className={`w-4 h-4 rounded-full bg-white shadow-xs transform transition-transform duration-200 ease-in-out ${isBreaking ? 'translate-x-4' : 'translate-x-0'}`} />
                      </div>
                    </div>

                    {/* Mark as Opinion / Column Toggle */}
                    <div 
                      onClick={() => setIsOpinion(!isOpinion)}
                      className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer select-none ${
                        isOpinion 
                          ? 'bg-amber-50/90 border-amber-200/90 shadow-2xs' 
                          : 'bg-white border-slate-200/80 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Quote className={`w-4 h-4 ${isOpinion ? 'text-amber-600' : 'text-slate-400'}`} />
                        <span className={`text-xs font-bold ${isOpinion ? 'text-amber-900' : 'text-slate-700'}`}>
                          Mark as Opinion / Column
                        </span>
                      </div>
                      <div className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out ${isOpinion ? 'bg-amber-600' : 'bg-slate-200'}`}>
                        <div className={`w-4 h-4 rounded-full bg-white shadow-xs transform transition-transform duration-200 ease-in-out ${isOpinion ? 'translate-x-4' : 'translate-x-0'}`} />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100/80">
                    <button
                      type="button"
                      onClick={() => onPublishNow(getPostData('published'))}
                      className="w-full h-11 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white rounded-2xl font-bold text-xs shadow-md transition-all flex items-center justify-center cursor-pointer"
                    >
                      <span>{initialPost ? 'Update Story (संपादित करें)' : 'Publish Story'}</span>
                    </button>
                  </div>

                </div>
              )}
            </div>



            <div className={`bg-white/80 backdrop-blur-md rounded-3xl shadow-xs border border-white/80 transition-all relative ${openSidebarDropdown === 'designation' ? 'z-30' : 'z-10'}`}>
              <div 
                className="px-5 py-4 border-b border-slate-100/80 flex items-center justify-between cursor-pointer select-none bg-white/40 hover:bg-white/60 backdrop-blur-xs transition-colors rounded-t-3xl"
                onClick={() => toggleBox('author')}
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-slate-800" />
                  <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">AUTHOR & BYLINE</h3>
                </div>
                {boxesOpen.author ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>

              {boxesOpen.author && (
                <div className="p-5 space-y-4 text-xs">
                  {/* Author / Agency Full Name: text input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Author / Agency Full Name:</label>
                    <input
                      type="text"
                      value={customAuthorName}
                      onChange={(e) => setCustomAuthorName(e.target.value)}
                      placeholder="e.g. Dr. Rajesh Sharma / PTI / Reuters / Special Correspondent"
                      className="w-full bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:ring-1 focus:ring-slate-300 focus:outline-hidden shadow-2xs"
                    />
                  </div>

                  {/* Designation / Wire Outlet (Optional): custom dropdown */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Designation / Wire Outlet (Optional):</label>
                    {renderCustomDropdown({
                      id: 'designation',
                      value: customAuthorRole,
                      options: [
                        ...DESIGNATION_ROLES.map(role => ({ value: role, label: role })),
                        ...(customAuthorRole && !DESIGNATION_ROLES.includes(customAuthorRole) ? [{ value: customAuthorRole, label: customAuthorRole }] : [])
                      ],
                      onChange: (val) => setCustomAuthorRole(val),
                    })}
                  </div>

                  {/* Author Photo / Avatar: Fixed to current media logo */}
                  <div className="pt-2 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Author Photo / Avatar:</label>
                    <div className="flex items-center gap-3 p-3 bg-slate-50/60 rounded-2xl border border-slate-200/70 shadow-2xs">
                      <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-slate-200 bg-white shrink-0 shadow-2xs">
                        <img
                          src={DEFAULT_AUTHOR_AVATAR}
                          alt="NP News Metro Official Media Logo"
                          className="w-full h-full object-cover"
                          onError={handleAvatarError}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900">NP News Metro Media Logo</span>
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium">
                          Fixed official brand watermark
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-xs border border-white/80 overflow-hidden transition-all">
              <div 
                className="px-5 py-4 border-b border-slate-100/80 flex items-center justify-between cursor-pointer select-none bg-white/40 hover:bg-white/60 backdrop-blur-xs transition-colors rounded-t-3xl"
                onClick={() => toggleBox('featuredImage')}
              >
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-slate-800" />
                  <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">FEATURED IMAGE</h3>
                </div>
                {boxesOpen.featuredImage ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>

              {boxesOpen.featuredImage && (
                <div className="p-5 space-y-3.5 text-xs">
                  {featuredImage ? (
                    <div className="space-y-3.5">
                      <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200/80 group bg-slate-950 shadow-2xs">
                        <img src={featuredImage} alt="Featured" className="w-full h-full object-cover" />
                        
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-slate-950/75 backdrop-blur-md rounded-full text-[10px] font-bold text-white border border-white/20 shadow-xs flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                          <span>16:9 Featured</span>
                        </div>

                        {/* Hover Overlay with Edit & Replace buttons */}
                        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-2xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                          <button
                            type="button"
                            onClick={() => setIsImageEditorOpen(true)}
                            className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-900 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer active:scale-95"
                            title="Crop and adjust photo"
                          >
                            <Crop className="w-3.5 h-3.5 text-slate-900" />
                            <span>Crop & Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => featuredImageInputRef.current?.click()}
                            className="px-3.5 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-xs"
                            title="Upload new image"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Replace</span>
                          </button>
                        </div>
                      </div>

                      {/* Prominent Action Toolbar */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setIsImageEditorOpen(true)}
                          className="h-9 py-2 px-3 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 font-bold rounded-xl border border-slate-200/80 transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs shadow-2xs"
                        >
                          <Crop className="w-3.5 h-3.5 text-slate-700" />
                          <span>Crop & Adjust</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => featuredImageInputRef.current?.click()}
                          className="h-9 py-2 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl border border-slate-200/80 transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs shadow-2xs"
                          title="Choose a different image file"
                        >
                          <Camera className="w-3.5 h-3.5 text-slate-500" />
                          <span>Replace</span>
                        </button>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Image Caption:</label>
                          <input
                            type="text"
                            value={imageCaption}
                            onChange={(e) => setImageCaption(e.target.value)}
                            placeholder="Enter image caption..."
                            className="w-full bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Photo Credit / Agency:</label>
                          <input
                            type="text"
                            value={imageCredit}
                            onChange={(e) => setImageCredit(e.target.value)}
                            placeholder="e.g. PTI / ANI / NP News Desk"
                            className="w-full bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Alt Text (SEO & Accessibility):</label>
                          <input
                            type="text"
                            value={imageAlt}
                            onChange={(e) => setImageAlt(e.target.value)}
                            placeholder="Descriptive Alt text for Google SEO..."
                            className="w-full bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden"
                          />
                        </div>
                      </div>

                      <button 
                        type="button"
                        onClick={() => setFeaturedImage('')} 
                        className="w-full py-2 px-3 rounded-xl border border-rose-200/70 bg-rose-50/60 hover:bg-rose-100/80 text-rose-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        <span>Remove Featured Image</span>
                      </button>
                    </div>
                  ) : (
                    <div 
                      onClick={() => featuredImageInputRef.current?.click()} 
                      className="border-2 border-dashed border-slate-200/90 hover:border-slate-400 rounded-2xl p-7 text-center cursor-pointer bg-gradient-to-b from-slate-50/50 to-white/80 hover:from-white hover:to-slate-50/80 transition-all group shadow-2xs"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-white shadow-xs border border-slate-200/80 flex items-center justify-center mx-auto mb-3 group-hover:scale-105 group-hover:border-slate-300 group-hover:shadow-sm transition-all text-slate-600 group-hover:text-slate-900">
                        <UploadCloud className="w-6 h-6 text-slate-700 group-hover:text-slate-900 transition-colors" />
                      </div>
                      <span className="text-slate-900 font-bold text-xs block group-hover:text-slate-950 transition-colors">Upload Featured Photo</span>
                      <span className="text-[11px] text-slate-500 mt-1 block">Drag & drop image file or click to browse</span>
                      <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/90 rounded-full border border-slate-200/80 text-[10px] font-semibold text-slate-500 shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                        <span>16:9 Aspect Ratio • JPG, PNG, WebP</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className={`bg-white/80 backdrop-blur-md rounded-3xl shadow-xs border border-white/80 transition-all relative ${openSidebarDropdown === 'category' || openSidebarDropdown === 'subcategory' || openSidebarDropdown === 'articleType' ? 'z-30' : 'z-10'}`}>
              <div 
                className="px-5 py-4 border-b border-slate-100/80 flex items-center justify-between cursor-pointer select-none bg-white/40 hover:bg-white/60 backdrop-blur-xs transition-colors rounded-t-3xl"
                onClick={() => toggleBox('details')}
              >
                <div className="flex items-center gap-2">
                  <Layout className="w-4 h-4 text-slate-800" />
                  <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">ARTICLE DETAILS</h3>
                </div>
                {boxesOpen.details ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>

              {boxesOpen.details && (
                <div className="p-5 space-y-4 text-xs">
                  
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700">Category / Desk:</label>
                      <span className="text-[10px] text-slate-500 font-medium bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                        Mapped Page: <strong className="text-slate-800 uppercase">{category}</strong>
                      </span>
                    </div>
                    {renderCustomDropdown({
                      id: 'category',
                      value: deskId,
                      options: EDITORIAL_DESKS.map(desk => ({
                        value: desk.id,
                        label: desk.label,
                      })),
                      onChange: (val) => handleSelectDesk(val),
                      maxHeight: 'max-h-72',
                    })}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700">Subcategory:</label>
                      <button
                        type="button"
                        onClick={() => setIsCustomSubcategory(!isCustomSubcategory)}
                        className="text-[10px] text-primary hover:underline font-semibold cursor-pointer"
                      >
                        {isCustomSubcategory ? '← Curated List' : '+ Custom Subcategory'}
                      </button>
                    </div>

                    {isCustomSubcategory ? (
                      <input
                        type="text"
                        value={subcategory}
                        onChange={(e) => setSubcategory(e.target.value)}
                        placeholder="Type custom subcategory..."
                        className="w-full bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden shadow-2xs"
                      />
                    ) : (
                      renderCustomDropdown({
                        id: 'subcategory',
                        value: subcategory,
                        options: [
                          ...currentSubcategories.map(sub => ({ value: sub, label: sub })),
                          ...(subcategory && !currentSubcategories.includes(subcategory) ? [{ value: subcategory, label: `${subcategory} (Current)` }] : []),
                          { value: '__CUSTOM__', label: '✏️ Type Custom Subcategory...' },
                        ],
                        onChange: (val) => {
                          if (val === '__CUSTOM__') {
                            setIsCustomSubcategory(true);
                          } else {
                            setSubcategory(val);
                          }
                        },
                        maxHeight: 'max-h-60',
                      })
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Article Type:</label>
                    {renderCustomDropdown({
                      id: 'articleType',
                      value: articleType,
                      options: ARTICLE_TYPES.map(type => ({ value: type, label: type })),
                      onChange: (val) => setArticleType(val),
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Location:</label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. New Delhi"
                        className="w-full bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden shadow-2xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Source:</label>
                      <input
                        type="text"
                        value={sourceAgency}
                        onChange={(e) => setSourceAgency(e.target.value)}
                        placeholder="e.g. PTI / ANI / Desk"
                        className="w-full bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden shadow-2xs"
                      />
                    </div>
                  </div>

                </div>
              )}
            </div>

            <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-xs border border-white/80 overflow-hidden transition-all">
              <div 
                className="px-5 py-4 border-b border-slate-100/80 flex items-center justify-between cursor-pointer select-none bg-white/40 hover:bg-white/60 backdrop-blur-xs transition-colors"
                onClick={() => toggleBox('tags')}
              >
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-slate-800" />
                  <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">TAGS</h3>
                </div>
                {boxesOpen.tags ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>

              {boxesOpen.tags && (
                <div className="p-5 space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                      placeholder="Add custom tag..."
                      className="flex-1 bg-white border border-slate-200/80 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-300 focus:outline-hidden shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all shadow-2xs cursor-pointer"
                    >
                      Add
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="flex items-center gap-1.5 bg-white border border-slate-200/80 hover:bg-slate-50 px-3 py-1.5 rounded-full text-xs font-semibold text-slate-700 shadow-2xs transition-all"
                      >
                        <span>{t}</span>
                        <button type="button" onClick={() => removeTag(t)} className="text-slate-400 hover:text-red-500 cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>
      </main>

      {isPreviewOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-0 md:p-4 animate-fadeIn">
          <div className="bg-slate-100 md:rounded-2xl w-full h-full md:h-[96vh] overflow-hidden shadow-2xl relative flex flex-col border border-slate-700">
            
            {/* Header Toolbar with Device Switchers */}
            <div className="sticky top-0 z-[110] bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md border-b border-slate-800">
              <div className="flex items-center gap-3">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600/30 text-blue-400">
                  <Eye className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-bold text-xs sm:text-sm tracking-wide flex items-center gap-2">
                    <span>LIVE ARTICLE PREVIEW</span>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                      {isBreaking ? 'Breaking News' : isOpinion ? 'Opinion Column' : 'Standard News'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 hidden sm:block">Full editorial layout with responsive ad placements</p>
                </div>
              </div>

              {/* Device Frame Switcher */}
              <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    previewDevice === 'desktop' ? 'bg-primary text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Desktop (Full)"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('tablet')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    previewDevice === 'tablet' ? 'bg-primary text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Tablet (768px)"
                >
                  <Tablet className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tablet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    previewDevice === 'mobile' ? 'bg-primary text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Mobile Phone (390px)"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mobile</span>
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenNewTabPreview}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open in Tab</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(false)}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Preview Frame Container */}
            <div className="flex-1 bg-slate-200/70 overflow-y-auto p-2 sm:p-6 flex justify-center items-start">
              <div
                className={`transition-all duration-300 bg-white shadow-2xl relative ${
                  previewDevice === 'mobile'
                    ? 'w-[390px] min-h-[844px] rounded-3xl border-8 border-slate-900 my-4 overflow-hidden shadow-2xl ring-1 ring-black/20'
                    : previewDevice === 'tablet'
                    ? 'w-[768px] min-h-[1024px] rounded-2xl border-8 border-slate-800 my-4 overflow-hidden shadow-2xl ring-1 ring-black/20'
                    : 'w-full rounded-none'
                }`}
              >
                {/* Mobile / Tablet Status Bar Mock */}
                {previewDevice !== 'desktop' && (
                  <div className="bg-slate-900 text-white text-[11px] px-5 py-1.5 flex items-center justify-between font-mono select-none">
                    <span>9:41</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px]">5G</span>
                      <div className="w-4 h-2 border border-white rounded-xs p-0.5">
                        <div className="w-full h-full bg-white rounded-2xs"></div>
                      </div>
                    </div>
                  </div>
                )}

                {(() => {
                  const postData = getPostData() as WpPost;
                  if (postData.isBreaking) {
                    return (
                      <BreakingArticleTemplate
                        post={postData}
                        onSelectPost={() => {}}
                        onNavigateHome={() => {}}
                        onSelectCategory={() => {}}
                        onSelectAuthor={() => {}}
                      />
                    );
                  }
                  if (postData.isOpinion) {
                    return (
                      <OpinionArticleTemplate
                        post={postData}
                        onSelectPost={() => {}}
                        onNavigateHome={() => {}}
                        onSelectCategory={() => {}}
                        onSelectAuthor={() => {}}
                      />
                    );
                  }
                  return (
                    <StandardArticleTemplate
                      post={postData}
                      onSelectPost={() => {}}
                      onNavigateHome={() => {}}
                      onSelectCategory={() => {}}
                      onSelectAuthor={() => {}}
                    />
                  );
                })()}
              </div>
            </div>
            
          </div>
        </div>
      )}

      {/* Featured Image Studio Modal */}
      {isImageEditorOpen && featuredImage && (
        <ImageEditorModal
          isOpen={isImageEditorOpen}
          imageUrl={featuredImage}
          onClose={() => setIsImageEditorOpen(false)}
          onSave={(editedImageUrl) => {
            setFeaturedImage(editedImageUrl);
            // Immediately sync updated postData to draft storage and live preview channel
            const updatedPostData = {
              ...getPostData(),
              featuredImage: editedImageUrl,
            };
            try {
              localStorage.setItem('np_news_preview_draft', JSON.stringify(updatedPostData));
              if (typeof BroadcastChannel !== 'undefined') {
                const channel = new BroadcastChannel('np_news_preview_channel');
                channel.postMessage({ type: 'UPDATE_PREVIEW', post: updatedPostData });
                channel.close();
              }
            } catch (err) {}
            // Debounced draft auto-save
            setTimeout(() => {
              performSaveDraft({ silent: true });
            }, 300);
          }}
        />
      )}

      {/* Author Avatar Crop Modal */}
      {isAvatarCropOpen && (
        <AvatarCropModal
          isOpen={isAvatarCropOpen}
          imageUrl={getAuthorAvatarUrl(customAuthorAvatar || (selectedAuthor as any)?.avatar)}
          onClose={() => setIsAvatarCropOpen(false)}
          onSave={(croppedAvatarUrl) => {
            setCustomAuthorAvatar(croppedAvatarUrl);
            const currentPost = getPostData();
            const updatedPostData = {
              ...currentPost,
              customAuthor: {
                ...((currentPost as any).customAuthor || {}),
                avatar: croppedAvatarUrl,
              },
            };
            try {
              localStorage.setItem('np_news_preview_draft', JSON.stringify(updatedPostData));
              if (typeof BroadcastChannel !== 'undefined') {
                const channel = new BroadcastChannel('np_news_preview_channel');
                channel.postMessage({ type: 'UPDATE_PREVIEW', post: updatedPostData });
                channel.close();
              }
            } catch (err) {}
            setTimeout(() => {
              performSaveDraft({ silent: true });
            }, 300);
          }}
        />
      )}

    </div>
  );
};
