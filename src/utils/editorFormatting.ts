import { GutenbergBlock } from '../types/wordpress';

/**
 * Utilities for lossless article text formatting, paste sanitization,
 * and WYSIWYG HTML <-> GutenbergBlock conversion.
 *
 * Guarantees that whatever the editor writes or copies/pastes stays
 * identical in the writing area, in the database, and on the live website.
 */

const ALLOWED_INLINE_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'del', 'strike', 'a', 'br', 'span', 'sub', 'sup', 'code'
]);

export const escapeHtmlText = (text: string): string => {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

/**
 * Validates that a URL uses an allowed safe scheme (http/https/mailto/tel, internal path,
 * or non-SVG base64 image when allowDataImage is true). Strips control chars before checking.
 */
export const isSafeUrl = (rawUrl: string, allowDataImage = false): boolean => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const cleaned = rawUrl.replace(/[\u0000-\u001F\u007F\s]+/g, ' ').trim();
  if (!cleaned) return false;
  if (cleaned.startsWith('//')) return false;
  if (cleaned.startsWith('/') || cleaned.startsWith('#')) return true;

  const lower = cleaned.toLowerCase();
  if (allowDataImage && /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(cleaned)) {
    return true;
  }
  const schemeMatch = lower.match(/^([a-z][a-z0-9+.-]*):/);
  if (!schemeMatch) {
    return !lower.startsWith('javascript:') && !lower.startsWith('vbscript:') && !lower.startsWith('data:');
  }
  const scheme = schemeMatch[1];
  if (allowDataImage) {
    return scheme === 'http' || scheme === 'https';
  }
  return scheme === 'http' || scheme === 'https' || scheme === 'mailto' || scheme === 'tel';
};

/**
 * Preserves leading spaces and consecutive spaces in plain text when rendering as HTML
 * by turning leading spaces and extra spaces in runs into &nbsp; while allowing line wrapping.
 */
export const preserveSpacesInHtmlLine = (line: string): string => {
  if (!line) return '';
  const expanded = line.replace(/\t/g, '    ');
  const escaped = escapeHtmlText(expanded);

  // Convert explicit non-breaking spaces to &nbsp;
  let out = escaped.replace(/\u00A0/g, '&nbsp;');

  // Preserve leading regular spaces on the line
  out = out.replace(/^ +/, (spaces) => '&nbsp;'.repeat(spaces.length));

  // Preserve consecutive spaces (2+) inside the line as space + (&nbsp;)...
  out = out.replace(/ {2,}/g, (spaces) => ' ' + '&nbsp;'.repeat(spaces.length - 1));

  return out;
};

/**
 * Trim only ASCII line breaks/spaces at the very end of a string while
 * preserving intentional leading \u00A0 indentation.
 */
const trimRightOnly = (str: string): string => str.replace(/[ \t\r\n]+$/g, '');

const trimEdgeNewlines = (str: string): string => str.replace(/^\n+|\n+$/g, '');

/**
 * Extracts text alignment from an HTML element (style, attribute, or Tailwind class).
 */
export const getElementAlignment = (element: HTMLElement): 'left' | 'center' | 'right' | 'justify' | '' => {
  const styleAlign = (element.style?.textAlign || element.getAttribute('align') || '').toLowerCase().trim();
  if (styleAlign === 'center' || styleAlign === 'right' || styleAlign === 'justify' || styleAlign === 'left') {
    return styleAlign === 'left' ? '' : styleAlign;
  }
  if (element.classList?.contains('text-center')) return 'center';
  if (element.classList?.contains('text-right')) return 'right';
  if (element.classList?.contains('text-justify')) return 'justify';
  return '';
};

/**
 * Explicit paragraph spacing helper (triggered ONLY when user clicks "Space Lines" button).
 * Normalizes messy single-line breaks inside plain paragraphs into continuous text
 * while keeping lists, headings, pullquotes, tables, and images intact.
 */
export const cleanParagraphFlow = (text: string): string => {
  if (!text) return '';
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.trim()) return '';

  const blocks = normalized.split(/\n\s*\n+/);

  const cleaned = blocks.map(block => {
    const trimmed = trimEdgeNewlines(block);
    if (!trimmed.trim()) return '';

    const htmlBlockMatch = trimmed.match(/^<([a-z0-9]+)(\s+[^>]*)?>([\s\S]*)<\/\1>$/i);
    if (htmlBlockMatch) {
      const tag = htmlBlockMatch[1].toLowerCase();
      const attrs = htmlBlockMatch[2] || '';
      const inner = htmlBlockMatch[3];
      if (['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'].includes(tag)) {
        const innerMerged = inner.split('\n').map(l => l.trim()).filter(Boolean).join(' ');
        return `<${tag}${attrs}>${innerMerged}</${tag}>`;
      }
      return trimmed;
    }

    if (
      /^[-*]\s+/m.test(trimmed) ||
      /^\d+\.\s+/m.test(trimmed) ||
      /^#{1,6}\s+/m.test(trimmed) ||
      /^>/m.test(trimmed) ||
      /^!\[/m.test(trimmed)
    ) {
      return trimmed;
    }

    const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    return lines.join(' ');
  });

  return cleaned.filter(Boolean).join('\n\n');
};

/**
 * Normalizes line endings while preserving exact spacing, indentation, and single line breaks.
 */
export const formatArticleText = (text: string): string => {
  if (!text) return '';
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
};

/**
 * Escapes any raw HTML tags that are NOT part of safe editorial inline formatting,
 * so literal characters like <name> or <100 typed/pasted by the user are never lost.
 */
const escapeUnsafeInlineTags = (text: string): string => {
  return text.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (full, slash, tagName) => {
    const lower = tagName.toLowerCase();
    if (ALLOWED_INLINE_TAGS.has(lower)) {
      return full;
    }
    return escapeHtmlText(full);
  });
};

/**
 * Converts plain text copied from Notepad, WhatsApp, PDF, etc. into clean editor HTML
 * preserving exact line breaks, blank lines, leading indentation, consecutive spaces,
 * and literal special characters (<, >, &, *, #, -).
 */
export const plainTextToEditorHtml = (plain: string): string => {
  if (!plain) return '';
  const normalized = plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // If there are no newlines at all, insert inline at the cursor without splitting the paragraph
  if (!normalized.includes('\n')) {
    return preserveSpacesInHtmlLine(normalized);
  }

  const lines = normalized.split('\n');
  const htmlBlocks: string[] = [];
  let currentParaLines: string[] = [];
  let consecutiveBlankLines = 0;

  const flushParagraph = () => {
    if (currentParaLines.length > 0) {
      const inner = currentParaLines.map(preserveSpacesInHtmlLine).join('<br>');
      htmlBlocks.push(`<p>${inner}</p>`);
      currentParaLines = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length === 0) {
      if (currentParaLines.length > 0) {
        flushParagraph();
        consecutiveBlankLines = 1;
      } else {
        consecutiveBlankLines++;
        if (consecutiveBlankLines > 1 || htmlBlocks.length === 0) {
          htmlBlocks.push('<p><br></p>');
        }
      }
    } else {
      consecutiveBlankLines = 0;
      currentParaLines.push(line);
    }
  }
  flushParagraph();

  // If the pasted text ended with trailing blank lines, preserve an extra spacer if needed
  if (consecutiveBlankLines > 1) {
    htmlBlocks.push('<p><br></p>');
  }

  return htmlBlocks.join('');
};

/**
 * Sanitizes rich HTML from clipboard (Word, Google Docs, Webpages, WhatsApp Web, etc.)
 * into clean WYSIWYG HTML for the contentEditable editor, preserving:
 * - Bold, Italic, Underline, Strikethrough, Links, Sub/Sup
 * - Headings (H1/H2 -> H2, H3-H6 -> H3), Paragraphs, Line breaks (<br>)
 * - Bullet lists (<ul>) AND Numbered lists (<ol>)
 * - Blockquotes (<blockquote>)
 * - Tables (<table>)
 * - Alignment (left, center, right, justify) on p, div, h2, h3, blockquote
 * - Exact non-breaking spaces and <pre> whitespace
 * - Inline fragment pasting without forced paragraph breaks
 */
export const sanitizePastedHtmlForEditor = (html: string): { html: string; isBlock: boolean; hasContent: boolean } => {
  if (!html || !html.trim()) return { html: '', isBlock: false, hasContent: false };

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Remove strictly non-content technical/interactive tags (do NOT remove <header>/<footer>/<article>/<section>)
    doc.querySelectorAll(
      'script, style, noscript, iframe, object, embed, svg, canvas, button, input, select, textarea, form, meta, link, title'
    ).forEach(el => el.remove());

    const BLOCK_TAGS = new Set([
      'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote',
      'ul', 'ol', 'li', 'pre', 'table', 'section', 'article', 'header', 'footer', 'aside', 'main', 'hr'
    ]);

    const hasDirectBlockChildren = (el: HTMLElement): boolean => {
      return Array.from(el.childNodes).some(
        child => child.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((child as HTMLElement).tagName.toLowerCase())
      );
    };

    const serializeTextNode = (text: string, inPre: boolean): string => {
      if (!text) return '';
      if (inPre) {
        return text
          .replace(/\r\n/g, '\n')
          .replace(/\r/g, '\n')
          .split('\n')
          .map(preserveSpacesInHtmlLine)
          .join('<br>');
      }
      // Outside <pre>, HTML source newlines/tabs/multiple ASCII spaces collapse to single space,
      // while \u00A0 (&nbsp;) is intentional and preserved.
      const collapsed = text.replace(/[\r\n\t ]+/g, ' ');
      return escapeHtmlText(collapsed).replace(/\u00A0/g, '&nbsp;');
    };

    const sanitizeInline = (node: Node, inPre = false): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return serializeTextNode(node.textContent || '', inPre);
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'br') return '<br>';

      if (tag === 'img') {
        const src = (el.getAttribute('src') || '').trim();
        const alt = escapeHtmlText(el.getAttribute('alt') || 'Photo');
        if (src && !src.toLowerCase().startsWith('data:') && isSafeUrl(src, false)) {
          return `<img src="${escapeHtmlText(src)}" alt="${alt}" class="my-3 rounded-xl max-w-full" />`;
        }
        return '';
      }

      const rawWhiteSpace = (el.style?.whiteSpace || '').toLowerCase();
      const childInPre = inPre || tag === 'pre' || rawWhiteSpace === 'pre' || rawWhiteSpace === 'pre-wrap';
      const inner = Array.from(el.childNodes).map(n => sanitizeInline(n, childInPre)).join('');

      if (tag === 'a') {
        const href = (el.getAttribute('href') || '').trim();
        if (isSafeUrl(href, false)) {
          return `<a href="${escapeHtmlText(href)}" class="text-primary underline font-medium">${inner || escapeHtmlText(href)}</a>`;
        }
        return inner;
      }

      // Check bold (handling Google Docs <b style="font-weight:normal"> wrapper!)
      const fw = (el.style?.fontWeight || '').toLowerCase().trim();
      const isExplicitNormal = fw === 'normal' || fw === '400' || fw === 'lighter';
      const isBoldTag = tag === 'b' || tag === 'strong';
      const isBoldStyle = fw === 'bold' || fw === 'bolder' || fw === '700' || fw === '800' || fw === '900' || parseInt(fw, 10) >= 600 || el.classList?.contains('font-bold') || el.classList?.contains('font-semibold');

      const fs = (el.style?.fontStyle || '').toLowerCase().trim();
      const isItalicTag = tag === 'i' || tag === 'em';
      const isItalicStyle = fs === 'italic' || fs === 'oblique';

      const td = (el.style?.textDecoration || el.style?.textDecorationLine || '').toLowerCase();
      const isUnderline = tag === 'u' || td.includes('underline');
      const isStrike = tag === 's' || tag === 'del' || tag === 'strike' || td.includes('line-through');

      let wrapped = inner;
      if (!wrapped) return '';

      if (tag === 'sub') wrapped = `<sub>${wrapped}</sub>`;
      else if (tag === 'sup') wrapped = `<sup>${wrapped}</sup>`;

      if (isStrike) wrapped = `<s>${wrapped}</s>`;
      if (isUnderline && tag !== 'a') wrapped = `<u>${wrapped}</u>`;
      if ((isItalicTag || isItalicStyle) && fs !== 'normal') wrapped = `<em>${wrapped}</em>`;
      if ((isBoldTag || isBoldStyle) && !isExplicitNormal) wrapped = `<b>${wrapped}</b>`;

      return wrapped;
    };

    const serializeListItems = (listEl: HTMLElement): string => {
      const items: string[] = [];
      Array.from(listEl.children).forEach(child => {
        if (child.tagName.toLowerCase() === 'li') {
          // Join multiple block children inside an <li> with <br> instead of mashing them together
          const parts: string[] = [];
          let inlineBuf = '';
          const flushBuf = () => {
            const cleaned = inlineBuf.replace(/^(<br>|\s)+|(<br>|\s)+$/g, '');
            if (cleaned) parts.push(cleaned);
            inlineBuf = '';
          };
          Array.from(child.childNodes).forEach(n => {
            if (n.nodeType === Node.ELEMENT_NODE && ['p', 'div', 'ul', 'ol'].includes((n as HTMLElement).tagName.toLowerCase())) {
              flushBuf();
              const subTag = (n as HTMLElement).tagName.toLowerCase();
              if (subTag === 'ul' || subTag === 'ol') {
                const subItems = Array.from((n as HTMLElement).querySelectorAll(':scope > li'))
                  .map(li => sanitizeInline(li).trim())
                  .filter(Boolean);
                if (subItems.length) parts.push(subItems.join('<br>'));
              } else {
                const pText = sanitizeInline(n).trim();
                if (pText) parts.push(pText);
              }
            } else {
              inlineBuf += sanitizeInline(n);
            }
          });
          flushBuf();
          const liHtml = parts.join('<br>').trim();
          if (liHtml) items.push(`<li>${liHtml}</li>`);
        }
      });
      return items.join('');
    };

    const outputBlocks: string[] = [];
    let inlineAccumulator = '';
    let sawBlock = false;

    const flushInlineAccumulator = () => {
      const trimmed = inlineAccumulator.replace(/^ +| +$/g, '');
      if (trimmed) {
        outputBlocks.push(`<p>${trimmed}</p>`);
      }
      inlineAccumulator = '';
    };

    const alignAttr = (align: string) =>
      align ? ` class="text-${align}" style="text-align: ${align};"` : '';

    const walkBlock = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const str = serializeTextNode(node.textContent || '', false);
        if (str) inlineAccumulator += str;
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'h1' || tag === 'h2') {
        sawBlock = true;
        flushInlineAccumulator();
        const align = getElementAlignment(el);
        const inner = sanitizeInline(el).trim();
        if (inner) outputBlocks.push(`<h2${alignAttr(align)}>${inner}</h2>`);
        return;
      }

      if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
        sawBlock = true;
        flushInlineAccumulator();
        const align = getElementAlignment(el);
        const inner = sanitizeInline(el).trim();
        if (inner) outputBlocks.push(`<h3${alignAttr(align)}>${inner}</h3>`);
        return;
      }

      if (tag === 'blockquote') {
        sawBlock = true;
        flushInlineAccumulator();
        const align = getElementAlignment(el);
        const parts: string[] = [];
        if (hasDirectBlockChildren(el)) {
          Array.from(el.childNodes).forEach(child => {
            const chunk = sanitizeInline(child).trim();
            if (chunk) parts.push(chunk);
          });
        } else {
          const inner = sanitizeInline(el).trim();
          if (inner) parts.push(inner);
        }
        const quoteHtml = parts.join('<br>');
        if (quoteHtml) outputBlocks.push(`<blockquote${alignAttr(align)}>${quoteHtml}</blockquote>`);
        return;
      }

      if (tag === 'ul' || tag === 'ol') {
        sawBlock = true;
        flushInlineAccumulator();
        const lis = serializeListItems(el);
        if (lis) outputBlocks.push(`<${tag}>${lis}</${tag}>`);
        return;
      }

      if (tag === 'table') {
        sawBlock = true;
        flushInlineAccumulator();
        const rows = Array.from(el.querySelectorAll('tr'));
        if (rows.length > 0) {
          const cleanRows: string[] = [];
          rows.forEach((tr, rIdx) => {
            const cells = Array.from(tr.querySelectorAll('th, td'));
            if (cells.length === 0) return;
            const tagCell = rIdx === 0 && tr.querySelector('th') ? 'th' : 'td';
            const cellsHtml = cells.map(c => `<${tagCell}>${sanitizeInline(c).trim()}</${tagCell}>`).join('');
            cleanRows.push(`<tr>${cellsHtml}</tr>`);
          });
          if (cleanRows.length > 0) {
            outputBlocks.push(`<table><tbody>${cleanRows.join('')}</tbody></table>`);
          }
        }
        return;
      }

      if (tag === 'pre') {
        sawBlock = true;
        flushInlineAccumulator();
        const inner = Array.from(el.childNodes).map(n => sanitizeInline(n, true)).join('');
        if (inner.trim()) {
          outputBlocks.push(`<p>${inner}</p>`);
        }
        return;
      }

      if (tag === 'hr') {
        sawBlock = true;
        flushInlineAccumulator();
        outputBlocks.push('<p>---</p>');
        return;
      }

      if (tag === 'p') {
        sawBlock = true;
        flushInlineAccumulator();
        const align = getElementAlignment(el);
        const inner = sanitizeInline(el);
        const trimmed = inner.replace(/^ +| +$/g, '');
        if (trimmed === '<br>' || trimmed === '&nbsp;' || trimmed === '') {
          outputBlocks.push('<p><br></p>');
        } else {
          outputBlocks.push(`<p${alignAttr(align)}>${trimmed}</p>`);
        }
        return;
      }

      if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'header' || tag === 'footer' || tag === 'aside' || tag === 'main') {
        if (hasDirectBlockChildren(el)) {
          sawBlock = true;
          flushInlineAccumulator();
          Array.from(el.childNodes).forEach(walkBlock);
          flushInlineAccumulator();
        } else {
          sawBlock = true;
          flushInlineAccumulator();
          const align = getElementAlignment(el);
          const inner = sanitizeInline(el);
          const trimmed = inner.replace(/^ +| +$/g, '');
          if (trimmed === '<br>' || trimmed === '&nbsp;') {
            outputBlocks.push('<p><br></p>');
          } else if (trimmed) {
            outputBlocks.push(`<p${alignAttr(align)}>${trimmed}</p>`);
          }
        }
        return;
      }

      // Inline element at root level
      inlineAccumulator += sanitizeInline(el);
    };

    Array.from(doc.body.childNodes).forEach(walkBlock);

    if (!sawBlock && outputBlocks.length === 0) {
      const inlineOnly = inlineAccumulator.replace(/^ +| +$/g, '');
      const hasContent = Boolean(inlineOnly.replace(/<[^>]+>/g, '').trim() || /<img\b/i.test(inlineOnly));
      return { html: inlineOnly, isBlock: false, hasContent };
    }

    flushInlineAccumulator();

    // Trim leading/trailing accidental empty <p><br></p> blocks created by clipboard wrappers
    while (outputBlocks.length > 1 && outputBlocks[0] === '<p><br></p>') {
      outputBlocks.shift();
    }
    while (outputBlocks.length > 1 && outputBlocks[outputBlocks.length - 1] === '<p><br></p>') {
      outputBlocks.pop();
    }

    const joined = outputBlocks.join('');
    const plainCheck = joined.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
    const hasMedia = /<img\b/i.test(joined);
    return { html: joined, isBlock: true, hasContent: Boolean(plainCheck || hasMedia) };
  } catch (err) {
    console.warn('sanitizePastedHtmlForEditor fallback:', err);
    return { html: '', isBlock: false, hasContent: false };
  }
};

/**
 * Legacy helper preserved for backwards compatibility.
 * Formats pasted content faithfully without destroying line breaks or indentation.
 */
export const formatPastedContent = (html?: string, plain?: string): string => {
  if (typeof plain === 'string' && plain.length > 0) {
    return plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }
  if (html && html.trim()) {
    return convertHtmlToEditorMarkdown(html);
  }
  return '';
};

/**
 * Safely converts rich HTML into editorial markdown/content while strictly preserving
 * line breaks, spaces/indentation, alignment, underline/strikethrough, ordered & bullet lists,
 * tables, headings, quotes, and images without mangling characters.
 */
export const convertHtmlToEditorMarkdown = (html: string): string => {
  if (!html || !html.trim()) return '';

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    doc.querySelectorAll(
      'script, style, noscript, iframe, object, embed, svg, button, form, meta, link, title'
    ).forEach(el => el.remove());

    const isBlockTag = (tag: string): boolean => {
      return [
        'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote',
        'ul', 'ol', 'table', 'article', 'section', 'header', 'footer', 'aside', 'main', 'hr', 'pre'
      ].includes(tag);
    };

    const serializeInline = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent || '';
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
      }

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'br') return '\n';

      if (tag === 'img') {
        const src = (el.getAttribute('src') || '').trim();
        const alt = el.getAttribute('alt') || 'Photo';
        if (isSafeUrl(src, true)) {
          return `\n\n![${alt}](${src})\n\n`;
        }
        return '';
      }

      const rawFontWeight = (el.style?.fontWeight || '').toLowerCase().trim();
      const hasBoldClass = el.classList?.contains('font-bold') || el.classList?.contains('font-semibold');
      const isBoldTag = tag === 'b' || tag === 'strong';
      const isExplicitNormal = rawFontWeight === 'normal' || rawFontWeight === '400' || rawFontWeight === 'lighter';
      const isExplicitBold =
        rawFontWeight === 'bold' ||
        rawFontWeight === 'bolder' ||
        rawFontWeight === '700' ||
        rawFontWeight === '800' ||
        rawFontWeight === '900' ||
        parseInt(rawFontWeight, 10) >= 600 ||
        hasBoldClass;

      if ((isBoldTag || isExplicitBold) && !isExplicitNormal) {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        const trimmed = trimEdgeNewlines(text).trim();
        if (!trimmed) return text;
        let cleanText = trimmed;
        while (cleanText.startsWith('**') && cleanText.endsWith('**') && cleanText.length >= 4) {
          cleanText = cleanText.slice(2, -2).trim();
        }
        const leading = text.match(/^\s*/)?.[0] || '';
        const trailing = text.match(/\s*$/)?.[0] || '';
        return `${leading}**${cleanText}**${trailing}`;
      }

      const fontStyle = (el.style?.fontStyle || '').toLowerCase().trim();
      const isItalicSpan = fontStyle === 'italic' || fontStyle === 'oblique';
      if ((tag === 'em' || tag === 'i' || isItalicSpan) && fontStyle !== 'normal') {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        const trimmed = trimEdgeNewlines(text).trim();
        if (!trimmed) return text;
        const leading = text.match(/^\s*/)?.[0] || '';
        const trailing = text.match(/\s*$/)?.[0] || '';
        return `${leading}*${trimmed}*${trailing}`;
      }

      const td = (el.style?.textDecoration || el.style?.textDecorationLine || '').toLowerCase();
      if (tag === 'u' || (td.includes('underline') && tag !== 'a')) {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        if (!text.trim()) return text;
        return `<u>${text}</u>`;
      }

      if (tag === 's' || tag === 'del' || tag === 'strike' || td.includes('line-through')) {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        if (!text.trim()) return text;
        return `<s>${text}</s>`;
      }

      if (tag === 'a') {
        const text = Array.from(el.childNodes).map(serializeInline).join('').trim();
        const href = (el.getAttribute('href') || '').trim();
        if (text && isSafeUrl(href, false)) {
          return `[${text}](${href})`;
        }
        return text;
      }

      if (tag === 'p' || tag === 'div') {
        const inner = Array.from(el.childNodes).map(serializeInline).join('');
        return inner ? `${inner}\n` : '';
      }

      return Array.from(el.childNodes).map(serializeInline).join('');
    };

    const blocks: string[] = [];
    let inlineBuffer = '';

    const flushInlineBuffer = () => {
      const cleaned = trimRightOnly(trimEdgeNewlines(inlineBuffer));
      if (cleaned.replace(/\u00A0/g, '').trim() || cleaned.includes('\u00A0')) {
        blocks.push(cleaned);
      }
      inlineBuffer = '';
    };

    const processNode = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        inlineBuffer += node.textContent || '';
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'h1' || tag === 'h2') {
        flushInlineBuffer();
        const align = getElementAlignment(el);
        const text = trimRightOnly(trimEdgeNewlines(Array.from(el.childNodes).map(serializeInline).join('')));
        if (text.trim()) {
          blocks.push(align ? `<h2 class="text-${align}">${text}</h2>` : `## ${text}`);
        }
        return;
      }

      if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
        flushInlineBuffer();
        const align = getElementAlignment(el);
        const text = trimRightOnly(trimEdgeNewlines(Array.from(el.childNodes).map(serializeInline).join('')));
        if (text.trim()) {
          blocks.push(align ? `<h3 class="text-${align}">${text}</h3>` : `### ${text}`);
        }
        return;
      }

      if (tag === 'blockquote') {
        flushInlineBuffer();
        const align = getElementAlignment(el);
        const text = trimRightOnly(trimEdgeNewlines(Array.from(el.childNodes).map(serializeInline).join('')));
        if (text.trim()) {
          blocks.push(align ? `<blockquote class="text-${align}">${text}</blockquote>` : `> "${text.replace(/^["']|["']$/g, '')}"`);
        }
        return;
      }

      if (tag === 'ul' || tag === 'ol') {
        flushInlineBuffer();
        const items: string[] = [];
        const liList = Array.from(el.children).filter(c => c.tagName.toLowerCase() === 'li');
        liList.forEach((li, idx) => {
          const itemText = trimRightOnly(trimEdgeNewlines(Array.from(li.childNodes).map(serializeInline).join(''))).trim();
          if (itemText) {
            items.push(tag === 'ol' ? `${idx + 1}. ${itemText}` : `- ${itemText}`);
          }
        });
        if (items.length > 0) {
          blocks.push(items.join('\n'));
        }
        return;
      }

      if (tag === 'table') {
        flushInlineBuffer();
        const rows = Array.from(el.querySelectorAll('tr'));
        if (rows.length > 0) {
          const rowHtmls: string[] = [];
          rows.forEach((tr, rIdx) => {
            const cells = Array.from(tr.querySelectorAll('th, td'));
            if (cells.length === 0) return;
            const cTag = rIdx === 0 && tr.querySelector('th') ? 'th' : 'td';
            const cellsStr = cells.map(c => `<${cTag}>${escapeHtmlText(c.textContent?.trim() || '')}</${cTag}>`).join('');
            rowHtmls.push(`<tr>${cellsStr}</tr>`);
          });
          if (rowHtmls.length > 0) {
            blocks.push(`<table><tbody>${rowHtmls.join('')}</tbody></table>`);
          }
        }
        return;
      }

      if (tag === 'p') {
        flushInlineBuffer();
        const align = getElementAlignment(el);
        const rawText = Array.from(el.childNodes).map(serializeInline).join('');
        const text = trimRightOnly(trimEdgeNewlines(rawText));
        if (!text.replace(/\u00A0/g, '').trim() && !text.includes('\u00A0')) {
          // Empty <p><br></p> spacer between blocks
          if (blocks.length > 0) {
            blocks.push('&nbsp;');
          }
          return;
        }
        blocks.push(align ? `<p class="text-${align}">${text}</p>` : text);
        return;
      }

      if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'header' || tag === 'footer' || tag === 'aside' || tag === 'main') {
        const hasBlockChildren = Array.from(el.childNodes).some(
          child => child.nodeType === Node.ELEMENT_NODE && isBlockTag((child as HTMLElement).tagName.toLowerCase())
        );

        if (hasBlockChildren) {
          flushInlineBuffer();
          Array.from(el.childNodes).forEach(processNode);
          flushInlineBuffer();
        } else {
          flushInlineBuffer();
          const align = getElementAlignment(el);
          const rawText = Array.from(el.childNodes).map(serializeInline).join('');
          const text = trimRightOnly(trimEdgeNewlines(rawText));
          if (!text.replace(/\u00A0/g, '').trim() && !text.includes('\u00A0')) {
            if (blocks.length > 0) {
              blocks.push('&nbsp;');
            }
            return;
          }
          blocks.push(align ? `<p class="text-${align}">${text}</p>` : text);
        }
        return;
      }

      inlineBuffer += serializeInline(el);
    };

    Array.from(doc.body.childNodes).forEach(processNode);
    flushInlineBuffer();

    // Strip trailing spacer blocks at the very end of the editor (e.g. from default trailing <p><br></p>)
    while (blocks.length > 0 && (blocks[blocks.length - 1] === '&nbsp;' || !blocks[blocks.length - 1].trim())) {
      blocks.pop();
    }
    while (blocks.length > 0 && (blocks[0] === '&nbsp;' || !blocks[0].trim())) {
      blocks.shift();
    }

    if (blocks.length > 0) {
      return blocks.join('\n\n');
    }
  } catch (err) {
    console.warn('HTML conversion fallback:', err);
  }
  return '';
};

/**
 * Converts contentEditable HTML directly into structured GutenbergBlocks
 * WITHOUT losing alignment, line breaks, lists, tables, underline, or literal characters.
 */
export const editorHtmlToBlocks = (html: string, defaultImageCredit: string = 'NP News Metro Photo Desk'): GutenbergBlock[] => {
  if (!html || !html.trim()) return [];

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    doc.querySelectorAll(
      'script, style, noscript, iframe, object, embed, svg, button, form, meta, link, title'
    ).forEach(el => el.remove());

    const isBlockTag = (tag: string): boolean =>
      ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'table', 'section', 'article', 'hr', 'pre'].includes(tag);

    const serializeInline = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent || '';
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'br') return '\n';

      if (tag === 'img') {
        const src = (el.getAttribute('src') || '').trim();
        const alt = el.getAttribute('alt') || 'Photo';
        if (isSafeUrl(src, true)) {
          return `\n\n![${alt}](${src})\n\n`;
        }
        return '';
      }

      const rawFontWeight = (el.style?.fontWeight || '').toLowerCase().trim();
      const hasBoldClass = el.classList?.contains('font-bold') || el.classList?.contains('font-semibold');
      const isBoldTag = tag === 'b' || tag === 'strong';
      const isExplicitNormal = rawFontWeight === 'normal' || rawFontWeight === '400' || rawFontWeight === 'lighter';
      const isExplicitBold =
        rawFontWeight === 'bold' ||
        rawFontWeight === 'bolder' ||
        rawFontWeight === '700' ||
        rawFontWeight === '800' ||
        rawFontWeight === '900' ||
        parseInt(rawFontWeight, 10) >= 600 ||
        hasBoldClass;

      if ((isBoldTag || isExplicitBold) && !isExplicitNormal) {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        const trimmed = trimEdgeNewlines(text).trim();
        if (!trimmed) return text;
        let cleanText = trimmed;
        while (cleanText.startsWith('**') && cleanText.endsWith('**') && cleanText.length >= 4) {
          cleanText = cleanText.slice(2, -2).trim();
        }
        const leading = text.match(/^\s*/)?.[0] || '';
        const trailing = text.match(/\s*$/)?.[0] || '';
        return `${leading}**${cleanText}**${trailing}`;
      }

      const fontStyle = (el.style?.fontStyle || '').toLowerCase().trim();
      const isItalicSpan = fontStyle === 'italic' || fontStyle === 'oblique';
      if ((tag === 'em' || tag === 'i' || isItalicSpan) && fontStyle !== 'normal') {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        const trimmed = trimEdgeNewlines(text).trim();
        if (!trimmed) return text;
        const leading = text.match(/^\s*/)?.[0] || '';
        const trailing = text.match(/\s*$/)?.[0] || '';
        return `${leading}*${trimmed}*${trailing}`;
      }

      const td = (el.style?.textDecoration || el.style?.textDecorationLine || '').toLowerCase();
      if (tag === 'u' || (td.includes('underline') && tag !== 'a')) {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        if (!text.trim()) return text;
        return `<u>${text}</u>`;
      }

      if (tag === 's' || tag === 'del' || tag === 'strike' || td.includes('line-through')) {
        const text = Array.from(el.childNodes).map(serializeInline).join('');
        if (!text.trim()) return text;
        return `<s>${text}</s>`;
      }

      if (tag === 'a') {
        const text = Array.from(el.childNodes).map(serializeInline).join('').trim();
        const href = (el.getAttribute('href') || '').trim();
        if (text && isSafeUrl(href, false)) {
          return `[${text}](${href})`;
        }
        return text;
      }

      if (tag === 'p' || tag === 'div') {
        const inner = Array.from(el.childNodes).map(serializeInline).join('');
        return inner ? `${inner}\n` : '';
      }

      return Array.from(el.childNodes).map(serializeInline).join('');
    };

    const blocks: GutenbergBlock[] = [];
    let inlineBuf = '';

    const pushParagraphText = (rawText: string, align: string = '') => {
      const text = trimRightOnly(trimEdgeNewlines(rawText));
      if (!text.replace(/\u00A0/g, '').trim() && !text.includes('\u00A0')) {
        // Intentional blank spacer line between content blocks
        if (blocks.length > 0) {
          blocks.push({
            id: `p-${blocks.length}`,
            type: 'paragraph',
            content: '\u00A0',
          });
        }
        return;
      }

      // Split out any embedded inline markdown images inside a paragraph
      const imgSplitRegex = /(!\[[^\]]*\]\([^)]+\))/g;
      const segments = text.split(imgSplitRegex).filter(Boolean);
      for (const seg of segments) {
        const imgMatch = seg.match(/^!\[([\s\S]*?)\]\(([\s\S]*?)\)$/);
        if (imgMatch) {
          blocks.push({
            id: `img-${blocks.length}-${Date.now()}`,
            type: 'image',
            imageUrl: imgMatch[2].trim(),
            imageCaption: imgMatch[1].trim(),
            imageCredit: defaultImageCredit,
            content: '',
          });
        } else {
          const cleanSeg = trimRightOnly(trimEdgeNewlines(seg));
          if (cleanSeg.replace(/\u00A0/g, '').trim() || cleanSeg.includes('\u00A0')) {
            blocks.push({
              id: `p-${blocks.length}`,
              type: 'paragraph',
              content: align ? `<p class="text-${align}">${cleanSeg}</p>` : cleanSeg,
            });
          }
        }
      }
    };

    const flushInline = () => {
      if (inlineBuf.trim() || inlineBuf.includes('\u00A0')) {
        pushParagraphText(inlineBuf);
      }
      inlineBuf = '';
    };

    const processNode = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        inlineBuf += node.textContent || '';
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'img') {
        flushInline();
        const src = (el.getAttribute('src') || '').trim();
        const alt = el.getAttribute('alt') || 'Photo';
        if (isSafeUrl(src, true)) {
          blocks.push({
            id: `img-${blocks.length}-${Date.now()}`,
            type: 'image',
            imageUrl: src,
            imageCaption: alt.trim(),
            imageCredit: defaultImageCredit,
            content: '',
          });
        }
        return;
      }

      if (tag === 'h1' || tag === 'h2') {
        flushInline();
        const align = getElementAlignment(el);
        const text = trimRightOnly(trimEdgeNewlines(Array.from(el.childNodes).map(serializeInline).join('')));
        if (text.trim()) {
          blocks.push({
            id: `h2-${blocks.length}`,
            type: 'heading',
            level: 2,
            content: align ? `<h2 class="text-${align}">${text}</h2>` : text,
          });
        }
        return;
      }

      if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
        flushInline();
        const align = getElementAlignment(el);
        const text = trimRightOnly(trimEdgeNewlines(Array.from(el.childNodes).map(serializeInline).join('')));
        if (text.trim()) {
          blocks.push({
            id: `h3-${blocks.length}`,
            type: 'heading',
            level: 3,
            content: align ? `<h3 class="text-${align}">${text}</h3>` : text,
          });
        }
        return;
      }

      if (tag === 'blockquote') {
        flushInline();
        const align = getElementAlignment(el);
        const text = trimRightOnly(trimEdgeNewlines(Array.from(el.childNodes).map(serializeInline).join('')));
        if (text.trim()) {
          const cleanQuote = text.replace(/^["']|["']$/g, '');
          blocks.push({
            id: `quote-${blocks.length}`,
            type: 'pullquote',
            content: align ? `<blockquote class="text-${align}">${cleanQuote}</blockquote>` : cleanQuote,
          });
        }
        return;
      }

      if (tag === 'ul' || tag === 'ol') {
        flushInline();
        const isOrdered = tag === 'ol';
        const items = Array.from(el.children)
          .filter(c => c.tagName.toLowerCase() === 'li')
          .map(li => trimRightOnly(trimEdgeNewlines(Array.from(li.childNodes).map(serializeInline).join(''))).trim())
          .filter(Boolean);
        if (items.length > 0) {
          blocks.push({
            id: `list-${blocks.length}`,
            type: 'list',
            ordered: isOrdered,
            items,
            content: items.map((it, idx) => (isOrdered ? `${idx + 1}. ${it}` : `- ${it}`)).join('\n'),
          });
        }
        return;
      }

      if (tag === 'table') {
        flushInline();
        const rows = Array.from(el.querySelectorAll('tr'));
        if (rows.length > 0) {
          let headers: string[] = [];
          const bodyRows: string[][] = [];
          rows.forEach((tr, rIdx) => {
            const cells = Array.from(tr.querySelectorAll('th, td')).map(c => (c.textContent || '').trim());
            if (cells.length === 0) return;
            if (rIdx === 0 && (tr.querySelector('th') || rows.length > 1)) {
              headers = cells;
            } else {
              bodyRows.push(cells);
            }
          });
          if (headers.length > 0 || bodyRows.length > 0) {
            if (headers.length === 0 && bodyRows.length > 0) {
              headers = bodyRows.shift() || [];
            }
            blocks.push({
              id: `table-${blocks.length}`,
              type: 'table',
              tableData: { headers, rows: bodyRows },
              content: [headers.join(' | '), ...bodyRows.map(r => r.join(' | '))].filter(Boolean).join('\n'),
            });
          }
        }
        return;
      }

      if (tag === 'p' || tag === 'div' || tag === 'section' || tag === 'article' || tag === 'pre') {
        const hasBlocks = Array.from(el.childNodes).some(
          c => c.nodeType === Node.ELEMENT_NODE && isBlockTag((c as HTMLElement).tagName.toLowerCase())
        );
        if (hasBlocks) {
          flushInline();
          Array.from(el.childNodes).forEach(processNode);
          flushInline();
        } else {
          flushInline();
          const align = getElementAlignment(el);
          const text = Array.from(el.childNodes).map(serializeInline).join('');
          pushParagraphText(text, align);
        }
        return;
      }

      inlineBuf += serializeInline(el);
    };

    Array.from(doc.body.childNodes).forEach(processNode);
    flushInline();

    // Trim trailing empty/spacer paragraphs at the very end of the document
    while (
      blocks.length > 0 &&
      blocks[blocks.length - 1].type === 'paragraph' &&
      !(blocks[blocks.length - 1].content || '').replace(/\u00A0/g, '').trim()
    ) {
      blocks.pop();
    }

    return blocks;
  } catch (err) {
    console.warn('editorHtmlToBlocks error:', err);
    return [];
  }
};

/**
 * Converts inline markdown syntax (bold, italic, underline, strike, links) into clean HTML tags
 * for presentation inside the rich editor.
 */
export const formatInlineToEditorHtml = (text: string): string => {
  if (!text) return '';
  let res = escapeUnsafeInlineTags(text);

  // Normalize existing <strong> tags to standard <b> for seamless contentEditable toggle
  res = res.replace(/<strong(?:\s+[^>]*)?>([\s\S]*?)<\/strong>/gi, '<b>$1</b>');
  res = res.replace(/<b(?:\s+class=["'][^"']*["'])?>([\s\S]*?)<\/b>/gi, '<b>$1</b>');

  // Convert markdown bold **text** (including multiline and adjacent bold tags) to <b>text</b>
  res = res.replace(/\*\*((?:[^*]|\*(?!\*))+?)\*\*/g, '<b>$1</b>');

  // Convert markdown italic *text* to <em>text</em>
  res = res.replace(/(^|[^*])\*((?:[^*]|\*(?!\*))+?)\*([^*]|$)/g, '$1<em>$2</em>$3');

  // Convert markdown links [text](url) to safe escaped <a href="url">text</a>
  res = res.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
    const cleanedUrl = String(url || '').trim();
    if (!isSafeUrl(cleanedUrl, false)) return label;
    return `<a href="${escapeHtmlText(cleanedUrl)}" class="text-primary underline font-medium">${label}</a>`;
  });

  // Preserve leading and repeated spaces in editor HTML
  res = res.replace(/\u00A0/g, '&nbsp;');
  res = res.replace(/^ +/gm, (spaces) => '&nbsp;'.repeat(spaces.length));
  res = res.replace(/ {2,}/g, (spaces) => ' ' + '&nbsp;'.repeat(spaces.length - 1));

  return res;
};

/**
 * Converts editor markdown into rich HTML suitable for the contentEditable editor.
 * Preserves exact single line breaks (<br>), intentional blank lines, indentation,
 * ordered & unordered lists, tables, headings, quotes, and alignments.
 */
export const markdownToEditorHtml = (markdown: string): string => {
  if (!markdown || !markdown.trim()) return '<p><br></p>';

  const normalized = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n\n+/);

  const htmlBlocks = blocks.map(block => {
    const trimmed = trimEdgeNewlines(block);
    if (!trimmed) return '<p><br></p>';

    // Intentional blank spacer
    if (trimmed === '&nbsp;' || trimmed === '\u00A0') {
      return '<p><br></p>';
    }

    // If block is already HTML block tag (like <p class="text-center">, <h2 ...>, <blockquote ...>, <table>)
    if (/^<(p|div|h[1-6]|ul|ol|blockquote|table)[\s>]/i.test(trimmed)) {
      if (/^<table[\s>]/i.test(trimmed) && typeof DOMParser !== 'undefined') {
        return sanitizePastedHtmlForEditor(trimmed).html || '';
      }
      const matchOuter = trimmed.match(/^<(p|div|h[1-6]|ul|ol|blockquote)([^>]*)>([\s\S]*)<\/\1>$/i);
      if (matchOuter) {
        const tag = matchOuter[1].toLowerCase();
        const rawAttrs = matchOuter[2] || '';
        const alignMatch = rawAttrs.match(/text-(center|right|justify|left)/i) || rawAttrs.match(/text-align\s*:\s*(center|right|justify|left)/i);
        const align = alignMatch ? alignMatch[1].toLowerCase() : '';
        const safeAttrs = align ? ` class="text-${align}" style="text-align: ${align};"` : '';
        const inner = matchOuter[3].split('\n').map(line => formatInlineToEditorHtml(line)).join('<br>');
        return `<${tag}${safeAttrs}>${inner}</${tag}>`;
      }
      return `<p>${formatInlineToEditorHtml(trimmed)}</p>`;
    }

    // Check heading 2: ## ...
    const h2Match = trimmed.match(/^##\s+([\s\S]*)$/);
    if (h2Match) {
      const inner = h2Match[1].split('\n').map(l => formatInlineToEditorHtml(l)).join('<br>');
      return `<h2>${inner}</h2>`;
    }

    // Check heading 3: ### ...
    const h3Match = trimmed.match(/^###\s+([\s\S]*)$/);
    if (h3Match) {
      const inner = h3Match[1].split('\n').map(l => formatInlineToEditorHtml(l)).join('<br>');
      return `<h3>${inner}</h3>`;
    }

    // Check pullquote: > "..."
    const quoteMatch = trimmed.match(/^>\s+"?([\s\S]*?)"?$/);
    if (quoteMatch) {
      const inner = quoteMatch[1].split('\n').map(l => formatInlineToEditorHtml(l)).join('<br>');
      return `<blockquote>"${inner}"</blockquote>`;
    }

    // Check image: ![caption](url)
    const imgMatch = trimmed.match(/^!\[([\s\S]*?)\]\(([\s\S]*?)\)$/);
    if (imgMatch) {
      return `<p><img src="${escapeHtmlText(imgMatch[2].trim())}" alt="${escapeHtmlText(imgMatch[1].trim())}" class="my-3 rounded-xl max-w-full" /></p>`;
    }

    const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    // Check ordered list: lines starting with 1. 2. etc.
    if (lines.length > 0 && lines.every(l => /^\d+\.\s+/.test(l))) {
      const lis = lines.map(l => `<li>${formatInlineToEditorHtml(l.replace(/^\d+\.\s+/, '').trim())}</li>`).join('');
      return `<ol>${lis}</ol>`;
    }

    // Check bullet list: lines starting with - or *
    if (lines.length > 0 && lines.every(l => /^[-*]\s+/.test(l))) {
      const lis = lines.map(l => `<li>${formatInlineToEditorHtml(l.replace(/^[-*]\s+/, '').trim())}</li>`).join('');
      return `<ul>${lis}</ul>`;
    }

    // Regular paragraph: preserve single newlines with <br> and exact spaces
    const pLines = trimmed.split('\n');
    const innerHtml = pLines.map(line => formatInlineToEditorHtml(line)).join('<br>');
    return `<p>${innerHtml}</p>`;
  });

  return htmlBlocks.filter(Boolean).join('') || '<p><br></p>';
};

/**
 * Converts contentEditable HTML back into clean editorial markdown for storage.
 */
export const htmlToEditorMarkdown = (html: string): string => {
  if (!html || !html.trim()) return '';
  return convertHtmlToEditorMarkdown(html);
};

/**
 * Reconstructs clean editor HTML directly from GutenbergBlocks (or fallback content string)
 * so reopening any saved/published article in Admin loads the exact visual representation.
 */
export const blocksToEditorHtml = (
  blocks?: GutenbergBlock[],
  fallbackContent?: string
): string => {
  if (blocks && blocks.length > 0) {
    const isPlaceholderOnly = blocks.length === 1 && blocks[0].id === 'b-default-1';
    if (!isPlaceholderOnly || !fallbackContent?.trim()) {
      const htmlParts = blocks.map(b => {
        if (b.type === 'image') {
          return `<p><img src="${escapeHtmlText(b.imageUrl || '')}" alt="${escapeHtmlText(b.imageCaption || 'Image')}" class="my-3 rounded-xl max-w-full" /></p>`;
        }
        if (b.type === 'heading') {
          const raw = b.content || '';
          if (/^<h[1-6][\s>]/i.test(raw.trim())) {
            return markdownToEditorHtml(raw);
          }
          const tag = b.level === 3 ? 'h3' : 'h2';
          const inner = raw.split('\n').map(formatInlineToEditorHtml).join('<br>');
          return `<${tag}>${inner}</${tag}>`;
        }
        if (b.type === 'pullquote') {
          const raw = b.content || '';
          if (/^<blockquote[\s>]/i.test(raw.trim())) {
            return markdownToEditorHtml(raw);
          }
          const inner = raw.split('\n').map(formatInlineToEditorHtml).join('<br>');
          return `<blockquote>${inner}</blockquote>`;
        }
        if (b.type === 'list') {
          const items = b.items && b.items.length > 0
            ? b.items
            : (b.content ? b.content.split('\n').map(l => l.replace(/^([-*]|\d+\.)\s+/, '').trim()).filter(Boolean) : []);
          if (items.length === 0) return '';
          const tag = b.ordered ? 'ol' : 'ul';
          return `<${tag}>${items.map(it => `<li>${formatInlineToEditorHtml(it)}</li>`).join('')}</${tag}>`;
        }
        if (b.type === 'table' && b.tableData) {
          const ths = b.tableData.headers.map(h => `<th>${escapeHtmlText(h)}</th>`).join('');
          const trs = b.tableData.rows.map(r => `<tr>${r.map(c => `<td>${escapeHtmlText(c)}</td>`).join('')}</tr>`).join('');
          return `<table><tbody>${ths ? `<tr>${ths}</tr>` : ''}${trs}</tbody></table>`;
        }
        // Paragraph block
        const raw = b.content || '';
        if (!raw.replace(/\u00A0/g, '').trim() && raw.includes('\u00A0')) {
          return '<p><br></p>';
        }
        if (/^<(p|div)[\s>]/i.test(raw.trim())) {
          return markdownToEditorHtml(raw);
        }
        const inner = raw.split('\n').map(formatInlineToEditorHtml).join('<br>');
        return `<p>${inner || '<br>'}</p>`;
      }).filter(Boolean);

      if (htmlParts.length > 0) {
        return htmlParts.join('');
      }
    }
  }
  return markdownToEditorHtml(fallbackContent || '');
};

/**
 * Reconstructs clean markdown from structured Gutenberg blocks or fallback content string.
 * Prevents double-wrapping HTML headings/blockquotes and preserves lists & tables.
 */
export const reconstructMarkdownFromBlocks = (
  blocks?: Array<{
    type?: string;
    content?: string;
    level?: number;
    items?: string[];
    ordered?: boolean;
    imageCaption?: string;
    imageUrl?: string;
    tableData?: { headers: string[]; rows: string[][] };
  }>,
  fallbackContent?: string
): string => {
  if (blocks && blocks.length > 0) {
    const isPlaceholderOnly = blocks.length === 1 && (blocks[0] as any).id === 'b-default-1';
    if (!isPlaceholderOnly || !fallbackContent?.trim()) {
      const pieces = blocks.map(b => {
        if (b.type === 'image') return `![${b.imageCaption || 'Image'}](${b.imageUrl || ''})`;
        if (b.type === 'heading') {
          const c = (b.content || '').trim();
          if (/^<h[1-6][\s>]/i.test(c)) return c;
          return b.level === 3 ? `### ${c}` : `## ${c}`;
        }
        if (b.type === 'pullquote') {
          const c = (b.content || '').trim();
          if (/^<blockquote[\s>]/i.test(c)) return c;
          return `> "${c.replace(/^["']|["']$/g, '')}"`;
        }
        if (b.type === 'list') {
          if (b.items && b.items.length > 0) {
            return b.items.map((it, idx) => (b.ordered ? `${idx + 1}. ${it}` : `- ${it}`)).join('\n');
          }
          return b.content || '';
        }
        if (b.type === 'table' && b.tableData) {
          const ths = b.tableData.headers.map(h => `<th>${escapeHtmlText(h)}</th>`).join('');
          const trs = b.tableData.rows.map(r => `<tr>${r.map(c => `<td>${escapeHtmlText(c)}</td>`).join('')}</tr>`).join('');
          return `<table><tbody>${ths ? `<tr>${ths}</tr>` : ''}${trs}</tbody></table>`;
        }
        return b.content || '';
      }).filter(p => typeof p === 'string' && (p.trim().length > 0 || p.includes('\u00A0')));

      if (pieces.length > 0) {
        return pieces.join('\n\n');
      }
    }
  }
  return fallbackContent || '';
};

/**
 * Converts a plain/markdown article content fallback string into structured GutenbergBlocks
 * while preserving single newlines, leading indentation, blank spacer lines, headings, quotes, and lists.
 */
export const markdownContentToBlocks = (
  rawContent?: string,
  idPrefix: string = 'content',
  transformText?: (text: string) => string
): GutenbergBlock[] => {
  if (!rawContent) return [];
  const normalizeChunk = (val: string) => (transformText ? transformText(val) : val);
  const chunks = rawContent
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n\s*\n/)
    .map(p => p.replace(/^\n+|\n+$/g, ''))
    .filter(p => p.trim() || p.includes('\u00A0'));

  return chunks.map((chunk, idx) => {
    const trimmed = chunk.trim();
    if (trimmed === '&nbsp;' || (!chunk.replace(/\u00A0/g, '').trim() && chunk.includes('\u00A0'))) {
      return { id: `${idPrefix}-sp-${idx}`, type: 'paragraph', content: '\u00A0' };
    }
    const imgMatch = trimmed.match(/^!\[([\s\S]*?)\]\(([\s\S]*?)\)$/);
    if (imgMatch) {
      return {
        id: `${idPrefix}-img-${idx}`,
        type: 'image',
        imageUrl: imgMatch[2].trim(),
        imageCaption: normalizeChunk(imgMatch[1].trim()),
        content: '',
      };
    }
    if (/^###\s+/.test(trimmed)) {
      return {
        id: `${idPrefix}-h3-${idx}`,
        type: 'heading',
        level: 3,
        content: normalizeChunk(trimmed.replace(/^###\s+/, '')),
      };
    }
    if (/^##\s+/.test(trimmed)) {
      return {
        id: `${idPrefix}-h2-${idx}`,
        type: 'heading',
        level: 2,
        content: normalizeChunk(trimmed.replace(/^##\s+/, '')),
      };
    }
    if (/^>\s+/.test(trimmed)) {
      return {
        id: `${idPrefix}-q-${idx}`,
        type: 'pullquote',
        content: normalizeChunk(trimmed.replace(/^>\s+/, '').replace(/^["']|["']$/g, '')),
      };
    }
    const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every(l => /^\d+\.\s+/.test(l))) {
      const items = lines.map(l => normalizeChunk(l.replace(/^\d+\.\s+/, '').trim()));
      return {
        id: `${idPrefix}-ol-${idx}`,
        type: 'list',
        ordered: true,
        items,
        content: items.map((it, i) => `${i + 1}. ${it}`).join('\n'),
      };
    }
    if (lines.length > 0 && lines.every(l => /^[-*]\s+/.test(l))) {
      const items = lines.map(l => normalizeChunk(l.replace(/^[-*]\s+/, '').trim()));
      return {
        id: `${idPrefix}-ul-${idx}`,
        type: 'list',
        ordered: false,
        items,
        content: items.map(it => `- ${it}`).join('\n'),
      };
    }
    return {
      id: `${idPrefix}-p-${idx}`,
      type: 'paragraph',
      content: normalizeChunk(chunk),
    };
  });
};
