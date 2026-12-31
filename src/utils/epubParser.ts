import JSZip from 'jszip';
import type { Book, Chapter, ContentBlock, TextRun, TextRunStyle, TocItem } from '../types/books';
import { buildIndexedBlocks } from './paginator';

function resolvePath(basePath: string, relativePath: string): string {
  const clean = relativePath.split('#')[0];
  if (!basePath) return clean.replace(/^\/+/, '');
  const parts = basePath.split('/');
  parts.pop();
  for (const segment of clean.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return parts.join('/');
}

function combineStyle(parent: TextRunStyle, tag: string): TextRunStyle {
  const isBold = parent === 'bold' || parent === 'bold-italic' || tag === 'b' || tag === 'strong';
  const isItalic =
    parent === 'italic' || parent === 'bold-italic' || tag === 'i' || tag === 'em' || tag === 'cite';
  if (isBold && isItalic) return 'bold-italic';
  if (isBold) return 'bold';
  if (isItalic) return 'italic';
  return 'normal';
}

function collectInlineRuns(node: Node, style: TextRunStyle, out: TextRun[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const normalized = (node.textContent ?? '').replace(/\s+/g, ' ');
    if (normalized) {
      out.push({ text: normalized, style });
    }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') {
    out.push({ text: '\n', style });
    return;
  }
  if (tag === 'script' || tag === 'style' || tag === 'nav') return;
  const nextStyle = combineStyle(style, tag);
  for (const child of Array.from(el.childNodes)) {
    collectInlineRuns(child, nextStyle, out);
  }
}

function trimRuns(runs: TextRun[]): TextRun[] {
  const copy = runs.map((r) => ({ ...r }));
  while (copy.length > 0 && !copy[0].text.trim()) copy.shift();
  while (copy.length > 0 && !copy[copy.length - 1].text.trim()) copy.pop();
  if (copy.length > 0) {
    copy[0].text = copy[0].text.replace(/^\s+/, '');
    copy[copy.length - 1].text = copy[copy.length - 1].text.replace(/\s+$/, '');
  }
  return copy.filter((r) => r.text.length > 0);
}

function parseChapterHtml(
  xhtml: string,
  fallbackTitle: string,
  id: string,
  href: string,
): Chapter {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xhtml, 'application/xhtml+xml');
  const parseError = doc.querySelector('parsererror');
  const safeDoc = parseError ? parser.parseFromString(xhtml, 'text/html') : doc;

  const body = safeDoc.body ?? safeDoc.documentElement;
  const rawBlocks: Array<{ type: ContentBlock['type']; runs: TextRun[] }> = [];
  let detectedTitle = fallbackTitle;

  const visit = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'head') return;

    if (tag === 'hr') {
      rawBlocks.push({ type: 'scene-break', runs: [{ text: '•  •  •' }] });
      return;
    }

    if (tag === 'h1' || tag === 'h2') {
      const runs: TextRun[] = [];
      collectInlineRuns(el, 'normal', runs);
      const trimmed = trimRuns(runs);
      if (trimmed.length > 0) {
        const text = trimmed.map((r) => r.text).join('').trim();
        if (text === '* * *' || text === '***') {
          rawBlocks.push({ type: 'scene-break', runs: [{ text: '•  •  •' }] });
        } else {
          if (!detectedTitle || detectedTitle === fallbackTitle) detectedTitle = text;
          rawBlocks.push({ type: 'heading', runs: trimmed });
        }
      }
      return;
    }

    if (tag === 'h3' || tag === 'h4') {
      const runs: TextRun[] = [];
      collectInlineRuns(el, 'normal', runs);
      const trimmed = trimRuns(runs);
      if (trimmed.length > 0) rawBlocks.push({ type: 'subheading', runs: trimmed });
      return;
    }

    if (tag === 'blockquote') {
      const runs: TextRun[] = [];
      collectInlineRuns(el, 'italic', runs);
      const trimmed = trimRuns(runs);
      if (trimmed.length > 0) rawBlocks.push({ type: 'blockquote', runs: trimmed });
      return;
    }

    if (tag === 'p' || tag === 'li') {
      const runs: TextRun[] = [];
      collectInlineRuns(el, 'normal', runs);
      const trimmed = trimRuns(runs);
      if (trimmed.length > 0) {
        const plain = trimmed.map((r) => r.text).join('').trim();
        if (/^(\*\s*){3,}$|^([-—–]\s*){3,}$/.test(plain)) {
          rawBlocks.push({ type: 'scene-break', runs: [{ text: '•  •  •' }] });
        } else {
          rawBlocks.push({ type: 'paragraph', runs: trimmed });
        }
      }
      return;
    }

    for (const child of Array.from(el.children)) {
      visit(child);
    }
  };

  if (body) visit(body);

  if (rawBlocks.length === 0) {
    const plain = (body?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (plain) {
      rawBlocks.push({ type: 'paragraph', runs: [{ text: plain }] });
    }
  }

  const { blocks, totalChars } = buildIndexedBlocks(rawBlocks);
  return {
    id,
    title: detectedTitle || fallbackTitle,
    blocks,
    totalChars,
    href,
  };
}

/**
 * Parses a local `.epub` file (EPUB 2 & EPUB 3) entirely in the browser.
 * Extracts metadata, cover image data URL, spine reading order, and TOC.
 */
export async function parseEpubFile(file: File): Promise<Book> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();

  const containerEntry = zip.file('META-INF/container.xml');
  if (!containerEntry) {
    throw new Error('Invalid EPUB: missing META-INF/container.xml');
  }
  const containerXml = await containerEntry.async('text');
  const containerDoc = parser.parseFromString(containerXml, 'application/xml');
  const rootfile = containerDoc.querySelector('rootfile');
  const opfPath = rootfile?.getAttribute('full-path');
  if (!opfPath) {
    throw new Error('Invalid EPUB: could not locate package (.opf) file');
  }

  const opfFile = zip.file(opfPath);
  if (!opfFile) {
    throw new Error(`Invalid EPUB: missing ${opfPath}`);
  }
  const opfText = await opfFile.async('text');
  const opfDoc = parser.parseFromString(opfText, 'application/xml');

  const getMeta = (localName: string): string => {
    const el =
      opfDoc.getElementsByTagName(`dc:${localName}`)[0] ??
      opfDoc.getElementsByTagName(localName)[0];
    return el?.textContent?.trim() ?? '';
  };

  const title = getMeta('title') || file.name.replace(/\.epub$/i, '');
  const author = getMeta('creator') || 'Unknown Author';
  const description = getMeta('description') || 'Imported EPUB edition.';
  const publisher = getMeta('publisher') || undefined;
  const language = getMeta('language') || 'en';
  const dateRaw = getMeta('date');
  const year = dateRaw ? dateRaw.slice(0, 4) : undefined;

  // Manifest lookup
  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
  let coverId: string | null = null;
  let navHref: string | null = null;
  let ncxHref: string | null = null;

  for (const meta of Array.from(opfDoc.getElementsByTagName('meta'))) {
    if (meta.getAttribute('name') === 'cover') {
      coverId = meta.getAttribute('content');
    }
  }

  for (const item of Array.from(opfDoc.getElementsByTagName('item'))) {
    const id = item.getAttribute('id') ?? '';
    const href = item.getAttribute('href') ?? '';
    const mediaType = item.getAttribute('media-type') ?? '';
    const properties = item.getAttribute('properties') ?? '';
    if (!id || !href) continue;
    manifest.set(id, { href, mediaType, properties });
    if (properties.split(/\s+/).includes('cover-image')) coverId = id;
    if (properties.split(/\s+/).includes('nav')) navHref = resolvePath(opfPath, href);
    if (mediaType === 'application/x-dtbncx+xml') ncxHref = resolvePath(opfPath, href);
  }

  // Extract cover image as Data URL
  let coverUrl = '';
  if (coverId && manifest.has(coverId)) {
    const coverItem = manifest.get(coverId)!;
    const coverPath = resolvePath(opfPath, coverItem.href);
    const entry = zip.file(coverPath);
    if (entry) {
      const base64 = await entry.async('base64');
      coverUrl = `data:${coverItem.mediaType || 'image/jpeg'};base64,${base64}`;
    }
  }

  // Spine order
  const spineEl = opfDoc.getElementsByTagName('spine')[0];
  const itemRefs = spineEl ? Array.from(spineEl.getElementsByTagName('itemref')) : [];
  const chapters: Chapter[] = [];
  const hrefToChapterIndex = new Map<string, number>();

  for (let i = 0; i < itemRefs.length; i += 1) {
    const idref = itemRefs[i].getAttribute('idref') ?? '';
    const item = manifest.get(idref);
    if (!item) continue;
    const resolved = resolvePath(opfPath, item.href);
    const entry = zip.file(resolved);
    if (!entry) continue;
    const html = await entry.async('text');
    const chapter = parseChapterHtml(html, `Chapter ${chapters.length + 1}`, idref, resolved);
    if (chapter.blocks.length > 0) {
      hrefToChapterIndex.set(resolved, chapters.length);
      chapters.push(chapter);
    }
  }

  if (chapters.length === 0) {
    throw new Error('This EPUB did not contain readable chapter text.');
  }

  // TOC (EPUB 3 nav.xhtml first, fallback to EPUB 2 toc.ncx, then spine titles)
  const toc: TocItem[] = [];
  if (navHref && zip.file(navHref)) {
    const navXml = await zip.file(navHref)!.async('text');
    const navDoc = parser.parseFromString(navXml, 'application/xhtml+xml');
    const links = Array.from(navDoc.querySelectorAll('nav a[href]'));
    for (const a of links) {
      const label = a.textContent?.replace(/\s+/g, ' ').trim();
      const target = resolvePath(navHref, a.getAttribute('href') ?? '');
      const idx = hrefToChapterIndex.get(target);
      if (label && idx !== undefined) {
        toc.push({ title: label, chapterIndex: idx, href: target });
      }
    }
  } else if (ncxHref && zip.file(ncxHref)) {
    const ncxXml = await zip.file(ncxHref)!.async('text');
    const ncxDoc = parser.parseFromString(ncxXml, 'application/xml');
    const navPoints = Array.from(ncxDoc.getElementsByTagName('navPoint'));
    for (const np of navPoints) {
      const label = np.getElementsByTagName('text')[0]?.textContent?.trim();
      const src = np.getElementsByTagName('content')[0]?.getAttribute('src') ?? '';
      const target = resolvePath(ncxHref, src);
      const idx = hrefToChapterIndex.get(target);
      if (label && idx !== undefined) {
        toc.push({ title: label, chapterIndex: idx, href: target });
      }
    }
  }

  if (toc.length === 0) {
    chapters.forEach((ch, idx) => {
      toc.push({ title: ch.title, chapterIndex: idx, href: ch.href });
    });
  }

  return {
    id: `epub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    author,
    description,
    year,
    language,
    publisher,
    coverUrl,
    ambientColor: '112, 128, 144',
    chapters,
    toc,
    isImported: true,
    addedAt: Date.now(),
  };
}
