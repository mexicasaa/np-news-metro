import React from 'react';
import { WpPost, GutenbergBlock } from '../../types/wordpress';
import { KeyPointsBlock } from './KeyPointsBlock';
import { PullQuote } from './PullQuote';
import { AdSlot } from '../commercial/AdSlot';
import { handleImageError, getOptimizedImageUrl } from '../../utils/imageFallback';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedPost } from '../../data/mockWpData';
import { isHindiText, getCachedTranslation } from '../../services/translationService';
import { markdownContentToBlocks, isSafeUrl } from '../../utils/editorFormatting';

interface ArticleBodyProps {
  post: WpPost;
  onSelectRelatedStory?: (storyId: string) => void;
  showAds?: boolean;
}

/**
 * Safely parses inline markdown & editorial HTML formatting (bold, italic, underline,
 * strikethrough, links, line breaks) into React elements without destroying spaces or newlines.
 */
export const renderInlineMarkdown = (text?: string): React.ReactNode => {
  if (!text) return '';

  const pattern = /(\[[^\]]+\]\([^)]+\)|<a\s+[^>]*href=["'][^"']+["'][^>]*>[\s\S]*?<\/a>|\*\*(?:[^*]|\*(?!\*))+?\*\*|<strong(?:\s+[^>]*)?>[\s\S]*?<\/strong>|<b(?:\s+[^>]*)?>[\s\S]*?<\/b>|<span\s+[^>]*(?:font-weight\s*:\s*(?:bold|[6-9]00)|font-bold)[^>]*>[\s\S]*?<\/span>|(?<!\*)\*(?!\*)(?:[^*]|\*(?!\*))+?(?<!\*)\*(?!\*)|<em(?:\s+[^>]*)?>[\s\S]*?<\/em>|<i(?:\s+[^>]*)?>[\s\S]*?<\/i>|<u(?:\s+[^>]*)?>[\s\S]*?<\/u>|<(?:s|del|strike)(?:\s+[^>]*)?>[\s\S]*?<\/(?:s|del|strike)>|<br\s*\/?>)/gi;
  const parts = text.split(pattern);

  return parts.map((part, index) => {
    if (!part) return null;

    // Explicit <br> line break
    if (/^<br\s*\/?>$/i.test(part)) {
      return <br key={index} />;
    }

    // Link: [text](url) or <a href="...">text</a>
    const mdLinkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    const htmlLinkMatch = part.match(/^<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>$/i);
    if (mdLinkMatch || htmlLinkMatch) {
      const linkText = mdLinkMatch ? mdLinkMatch[1] : htmlLinkMatch![2];
      const linkHref = (mdLinkMatch ? mdLinkMatch[2] : htmlLinkMatch![1]).trim();
      if (!isSafeUrl(linkHref, false)) {
        return <React.Fragment key={index}>{renderInlineMarkdown(linkText)}</React.Fragment>;
      }
      const isInternal = linkHref.startsWith('/') || linkHref.startsWith('#');
      return (
        <a
          key={index}
          href={linkHref}
          target={isInternal ? undefined : '_blank'}
          rel={isInternal ? undefined : 'noopener noreferrer'}
          className="text-primary underline hover:text-primary-dark font-medium transition-colors cursor-pointer"
        >
          {renderInlineMarkdown(linkText)}
        </a>
      );
    }

    // Bold: **text** or <strong>text</strong> or <b>text</b> or bold span
    const mdBoldMatch = part.match(/^\*\*([\s\S]+?)\*\*$/);
    const strongMatch = part.match(/^<strong(?:\s+[^>]*)?>([\s\S]*?)<\/strong>$/i);
    const bMatch = part.match(/^<b(?:\s+[^>]*)?>([\s\S]*?)<\/b>$/i);
    const spanBoldMatch = part.match(/^<span\s+[^>]*(?:font-weight\s*:\s*(?:bold|[6-9]00)|font-bold)[^>]*>([\s\S]*?)<\/span>$/i);

    const boldContent = mdBoldMatch
      ? mdBoldMatch[1]
      : strongMatch
        ? strongMatch[1]
        : bMatch
          ? bMatch[1]
          : spanBoldMatch
            ? spanBoldMatch[1]
            : null;

    if (boldContent !== null) {
      return (
        <strong key={index} className="font-bold text-ink">
          {renderInlineMarkdown(boldContent)}
        </strong>
      );
    }

    // Italic: *text* or <em>text</em> or <i>text</i>
    const mdItalicMatch = part.match(/^\*([\s\S]+?)\*$/);
    const emMatch = part.match(/^<em(?:\s+[^>]*)?>([\s\S]*?)<\/em>$/i);
    const iMatch = part.match(/^<i(?:\s+[^>]*)?>([\s\S]*?)<\/i>$/i);

    const italicContent = mdItalicMatch ? mdItalicMatch[1] : emMatch ? emMatch[1] : iMatch ? iMatch[1] : null;

    if (italicContent !== null) {
      return (
        <em key={index} className="italic">
          {renderInlineMarkdown(italicContent)}
        </em>
      );
    }

    // Underline: <u>text</u>
    const uMatch = part.match(/^<u(?:\s+[^>]*)?>([\s\S]*?)<\/u>$/i);
    if (uMatch) {
      return (
        <u key={index} className="underline">
          {renderInlineMarkdown(uMatch[1])}
        </u>
      );
    }

    // Strikethrough: <s>, <del>, <strike>
    const strikeMatch = part.match(/^<(?:s|del|strike)(?:\s+[^>]*)?>([\s\S]*?)<\/(?:s|del|strike)>$/i);
    if (strikeMatch) {
      return (
        <s key={index} className="line-through">
          {renderInlineMarkdown(strikeMatch[1])}
        </s>
      );
    }

    return part;
  });
};

export const ArticleBody: React.FC<ArticleBodyProps> = ({
  post,
  showAds = true,
}) => {
  const { language } = useLanguage();
  const localized = getLocalizedPost(post, language);

  // Compute active blocks with robust fallback to post.content if blocks are missing or only contains excerpt placeholder
  const rawBlocks = (localized.blocks && localized.blocks.length > 0)
    ? localized.blocks
    : (post.blocks && post.blocks.length > 0)
      ? post.blocks
      : [];

  const isOnlyPlaceholder = rawBlocks.length === 1 && rawBlocks[0].id === 'b-default-1';
  const hasFullContent = typeof post.content === 'string' && post.content.trim().length > (post.dek || '').trim().length;

  let activeBlocks: GutenbergBlock[] = rawBlocks;
  if ((rawBlocks.length === 0 || isOnlyPlaceholder) && hasFullContent && post.content) {
    const fallbackBlocks = markdownContentToBlocks(post.content, 'content', (chunk) => {
      if (language === 'en' && isHindiText(chunk)) {
        return getCachedTranslation(chunk, 'en', 'hi') || chunk;
      }
      if (language === 'hi' && !isHindiText(chunk)) {
        return getCachedTranslation(chunk, 'hi', 'en') || chunk;
      }
      return chunk;
    });
    if (fallbackBlocks.length > 0) {
      activeBlocks = fallbackBlocks;
    }
  }

  if (activeBlocks.length === 0) {
    activeBlocks = [
      {
        id: 'fallback-p-0',
        type: 'paragraph' as const,
        content: localized.dek || post.dek || '',
      },
    ];
  }

  // Insert Inside Article Story ad (Zone A4) ONLY on substantive articles (>= 4 blocks, after index >= 2)
  let finalBlocks = activeBlocks;
  const hasExplicitAd = activeBlocks.some((b) => b.type === 'ad_slot');
  if (showAds && !hasExplicitAd && activeBlocks.length >= 4) {
    const insertIdx = Math.max(3, Math.min(Math.floor(activeBlocks.length / 2), activeBlocks.length - 1));
    finalBlocks = [
      ...activeBlocks.slice(0, insertIdx),
      {
        id: 'native-inside-article-ad-a4',
        type: 'ad_slot' as const,
        adZone: 'A4',
      },
      ...activeBlocks.slice(insertIdx),
    ];
  }

  return (
    <div className="gutenberg-content font-body text-ink leading-relaxed break-words">
      {finalBlocks.map((block, index) => {
        switch (block.type) {
          case 'paragraph': {
            const isFirstParagraph = index === 0;
            const rawContent = block.content || '';

            // Intentional blank line spacer
            if (rawContent.trim() === '&nbsp;' || (!rawContent.replace(/\u00A0/g, '').trim() && rawContent.includes('\u00A0'))) {
              return <p key={block.id} className="mb-6 min-h-[1.5rem]" aria-hidden="true">&nbsp;</p>;
            }

            // Check if chunk is an inline image markdown (in case reconstructed from content fallback)
            const imgMatch = rawContent.trim().match(/^!\[([\s\S]*?)\]\(([\s\S]*?)\)$/);
            if (imgMatch && isSafeUrl(imgMatch[2].trim(), true)) {
              return (
                <figure key={block.id} className="my-8">
                  <div className="aspect-[16/9] overflow-hidden rounded-sm bg-surface-container border border-border-subtle">
                    <img
                      src={getOptimizedImageUrl(imgMatch[2].trim(), 800)}
                      alt={imgMatch[1].trim() || 'Article visual'}
                      onError={handleImageError}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                </figure>
              );
            }

            // Check if chunk is actually an HTML heading tag (e.g. <h2 class="text-justify">...</h2>)
            const hTagMatch = rawContent.trim().match(/^<h([1-6])\s+[^>]*class=["']([^"']*text-(center|right|justify|left)[^"']*)["'][^>]*>([\s\S]*?)<\/h\1>$/i) ||
              rawContent.trim().match(/^<h([1-6])(?:\s+[^>]*)?>([\s\S]*?)<\/h\1>$/i);
            if (hTagMatch) {
              const level = parseInt(hTagMatch[1], 10);
              const alignMatch = hTagMatch[0].match(/text-(center|right|justify|left)/i);
              const alignClass = alignMatch ? `text-${alignMatch[1].toLowerCase()}` : '';
              const innerText = hTagMatch[4] || hTagMatch[2];
              return level === 3 ? (
                <h3 key={block.id} className={`font-serif text-xl sm:text-2xl font-bold text-ink mt-8 mb-3 whitespace-pre-wrap ${alignClass}`}>
                  {renderInlineMarkdown(innerText)}
                </h3>
              ) : (
                <h2 key={block.id} className={`font-serif text-2xl sm:text-3xl font-bold text-ink mt-10 mb-4 whitespace-pre-wrap ${alignClass}`}>
                  {renderInlineMarkdown(innerText)}
                </h2>
              );
            }

            // Check if chunk is an HTML blockquote
            const bqTagMatch = rawContent.trim().match(/^<blockquote(?:\s+[^>]*)?>([\s\S]*?)<\/blockquote>$/i);
            if (bqTagMatch) {
              const alignMatch = rawContent.match(/text-(center|right|justify|left)/i);
              const alignClass = alignMatch ? `text-${alignMatch[1].toLowerCase()}` : '';
              return (
                <PullQuote
                  key={block.id}
                  content={bqTagMatch[1]}
                  author={block.author}
                  citation={block.citation}
                  alignClass={alignClass}
                />
              );
            }

            // Check if paragraph has text alignment wrapper (e.g. <p class="text-center">...</p>)
            let alignClass = '';
            let content = rawContent;
            const pAlignMatch = rawContent.trim().match(/^<p\s+[^>]*class=["']([^"']*text-(center|right|justify|left)[^"']*)["'][^>]*>([\s\S]*?)<\/p>$/i);
            if (pAlignMatch) {
              const align = pAlignMatch[2].toLowerCase();
              if (align === 'center') alignClass = 'text-center';
              else if (align === 'right') alignClass = 'text-right';
              else if (align === 'justify') alignClass = 'text-justify';
              else if (align === 'left') alignClass = 'text-left';
              content = pAlignMatch[3];
            }

            const startsWithLetter = /^[\p{L}]/u.test(content.replace(/<[^>]+>/g, '').trimStart());

            return (
              <p
                key={block.id}
                className={`text-base sm:text-lg text-ink-secondary mb-6 leading-relaxed whitespace-pre-wrap ${alignClass} ${
                  isFirstParagraph && !alignClass && startsWithLetter
                    ? 'first-letter:font-serif first-letter:text-4xl sm:first-letter:text-5xl first-letter:font-bold first-letter:text-primary first-letter:mr-2 sm:first-letter:mr-3 first-letter:float-left first-letter:leading-none'
                    : ''
                }`}
              >
                {renderInlineMarkdown(content)}
              </p>
            );
          }

          case 'heading': {
            let headingContent = block.content || '';
            let alignClass = '';
            const hAlignMatch = headingContent.trim().match(/^<h[1-6]\s+[^>]*class=["']([^"']*text-(center|right|justify|left)[^"']*)["'][^>]*>([\s\S]*?)<\/h[1-6]>$/i);
            if (hAlignMatch) {
              const align = hAlignMatch[2].toLowerCase();
              if (align === 'center') alignClass = 'text-center';
              else if (align === 'right') alignClass = 'text-right';
              else if (align === 'justify') alignClass = 'text-justify';
              else if (align === 'left') alignClass = 'text-left';
              headingContent = hAlignMatch[3];
            }

            const parsedHeading = renderInlineMarkdown(headingContent);
            if (block.level === 3) {
              return (
                <h3 key={block.id} className={`font-serif text-xl sm:text-2xl font-bold text-ink mt-8 mb-3 whitespace-pre-wrap ${alignClass}`}>
                  {parsedHeading}
                </h3>
              );
            }
            return (
              <h2 key={block.id} className={`font-serif text-2xl sm:text-3xl font-bold text-ink mt-10 mb-4 border-b border-border-subtle pb-2 whitespace-pre-wrap ${alignClass}`}>
                {parsedHeading}
              </h2>
            );
          }

          case 'list': {
            const rawLines = block.content ? block.content.split('\n').map(l => l.trim()).filter(Boolean) : [];
            const isOrdered = Boolean(block.ordered) || (rawLines.length > 0 && rawLines.every(l => /^\d+\.\s+/.test(l)));
            const listItems = block.items && block.items.length > 0
              ? block.items
              : rawLines.map(l => l.replace(/^([-*]|\d+\.)\s+/, '').trim()).filter(Boolean);

            if (isOrdered) {
              return (
                <ol key={block.id} className="list-decimal list-outside pl-6 sm:pl-8 mb-6 space-y-2 text-base sm:text-lg text-ink-secondary leading-relaxed">
                  {listItems.map((item, iIdx) => (
                    <li key={iIdx} className="whitespace-pre-wrap">
                      {renderInlineMarkdown(item)}
                    </li>
                  ))}
                </ol>
              );
            }

            return (
              <ul key={block.id} className="list-disc list-outside pl-6 sm:pl-8 mb-6 space-y-2 text-base sm:text-lg text-ink-secondary leading-relaxed">
                {listItems.map((item, iIdx) => (
                  <li key={iIdx} className="whitespace-pre-wrap">
                    {renderInlineMarkdown(item)}
                  </li>
                ))}
              </ul>
            );
          }

          case 'keypoints': {
            const points = localized.keyTakeaways || post.keyTakeaways;
            if (!points || points.length === 0) return null;
            return <KeyPointsBlock key={block.id} points={points} />;
          }

          case 'pullquote': {
            let quoteContent = block.content || '';
            let alignClass = '';
            const qAlignMatch = quoteContent.trim().match(/^<blockquote\s+[^>]*class=["']([^"']*text-(center|right|justify|left)[^"']*)["'][^>]*>([\s\S]*?)<\/blockquote>$/i);
            if (qAlignMatch) {
              const align = qAlignMatch[2].toLowerCase();
              if (align === 'center') alignClass = 'text-center';
              else if (align === 'right') alignClass = 'text-right';
              else if (align === 'justify') alignClass = 'text-justify';
              else if (align === 'left') alignClass = 'text-left';
              quoteContent = qAlignMatch[3];
            }
            return (
              <PullQuote
                key={block.id}
                content={quoteContent}
                author={block.author}
                citation={block.citation}
                alignClass={alignClass}
              />
            );
          }

          case 'table': {
            if (!block.tableData) return null;
            return (
              <div key={block.id} className="my-8 overflow-x-auto border border-border-subtle rounded-sm bg-surface-lowest shadow-subtle">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-primary text-white">
                      {block.tableData.headers.map((h, i) => (
                        <th key={i} className="py-3 px-4 font-serif font-bold uppercase tracking-wider text-xs">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-ink-secondary">
                    {block.tableData.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-surface-container/50 transition-colors">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-3 px-4 font-medium">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          case 'image': {
            return (
              <figure key={block.id} className="my-8">
                <div className="aspect-[16/9] overflow-hidden rounded-sm bg-surface-container border border-border-subtle">
                  <img
                    src={getOptimizedImageUrl(block.imageUrl, 800)}
                    alt={block.imageCaption || 'Article visual'}
                    onError={handleImageError}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                {(block.imageCaption || block.imageCredit) && (
                  <figcaption className="text-xs text-ink-muted mt-2 flex flex-wrap items-center justify-between gap-1">
                    <span>{block.imageCaption}</span>
                    <span className="font-semibold text-ink-secondary">{block.imageCredit}</span>
                  </figcaption>
                )}
              </figure>
            );
          }

          case 'ad_slot': {
            if (!showAds) return null;
            return (
              <AdSlot key={block.id} zone={block.adZone || 'A4'} variant="card" className="my-6 max-w-xl mx-auto w-full" />
            );
          }

          default:
            return null;
        }
      })}
    </div>
  );
};
