import type {
  Book,
  Chapter,
  ContentBlock,
  PaginatedSlice,
  ReaderPage,
  TextRun,
} from '../types/books';

export interface PaginationMetrics {
  width: number;
  height: number;
  fontSize: number;
  lineHeight: number;
  horizontalPadding: number;
  verticalPadding: number;
  fontFamily: string;
}

/**
 * Slices a list of styled TextRuns by character range [start, end)
 * relative to the start of the block's plain text.
 */
export function sliceRunsByChars(runs: TextRun[], start: number, end: number): TextRun[] {
  const result: TextRun[] = [];
  let cursor = 0;
  for (const run of runs) {
    const runStart = cursor;
    const runEnd = cursor + run.text.length;
    if (runEnd > start && runStart < end) {
      const s = Math.max(0, start - runStart);
      const e = Math.min(run.text.length, end - runStart);
      const text = run.text.slice(s, e);
      if (text.length > 0) {
        result.push({ text, style: run.style });
      }
    }
    cursor = runEnd;
  }
  return result;
}

/** Returns plain text string for a block. */
export function blockPlainText(block: ContentBlock): string {
  return block.runs.map((r) => r.text).join('');
}

/**
 * Estimates character width factor based on font family so pagination remains
 * crisp and well-balanced across serif and sans-serif faces even in pure Node tests.
 */
function charWidthFactor(fontFamily: string): number {
  const f = fontFamily.toLowerCase();
  if (f.includes('jakarta') || f.includes('sans')) return 0.51;
  if (f.includes('fraunces')) return 0.5;
  return 0.485;
}

/**
 * Wraps plain text into approximate visual lines and returns line count
 * plus a safe word-boundary split offset that fits within maxLines.
 */
function wrapAndMeasure(
  text: string,
  charsPerLine: number,
  maxLines: number,
): { fits: boolean; lineCount: number; breakChar: number } {
  const safeCPL = Math.max(18, Math.floor(charsPerLine));
  if (!text.length) return { fits: true, lineCount: 1, breakChar: 0 };

  let lineCount = 1;
  let col = 0;
  let lastSpaceIdx = -1;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (ch === '\n') {
      lineCount += 1;
      col = 0;
      lastSpaceIdx = -1;
      if (lineCount > maxLines) {
        return { fits: false, lineCount: maxLines, breakChar: i };
      }
      i += 1;
      continue;
    }

    if (ch === ' ' || ch === '\t') {
      lastSpaceIdx = i;
    }

    col += 1;
    if (col > safeCPL) {
      if (lastSpaceIdx >= 0) {
        // Wrap at last word boundary on this line
        if (lineCount >= maxLines) {
          return { fits: false, lineCount: maxLines, breakChar: lastSpaceIdx };
        }
        lineCount += 1;
        col = i - lastSpaceIdx;
        lastSpaceIdx = -1;
      } else {
        if (lineCount >= maxLines) {
          return { fits: false, lineCount: maxLines, breakChar: i };
        }
        lineCount += 1;
        col = 1;
      }
    }
    i += 1;
  }

  return { fits: true, lineCount, breakChar: text.length };
}

/**
 * Builds structured ContentBlock[] with accurate cumulative character offsets
 * from raw chapter block specs.
 */
export function buildIndexedBlocks(
  raw: Array<{ type: ContentBlock['type']; runs: TextRun[] }>,
): { blocks: ContentBlock[]; totalChars: number } {
  let offset = 0;
  const blocks: ContentBlock[] = raw.map((item) => {
    const charLength = item.runs.reduce((acc, r) => acc + r.text.length, 0);
    const block: ContentBlock = {
      type: item.type,
      runs: item.runs,
      startOffset: offset,
      charLength,
    };
    offset += charLength;
    return block;
  });
  return { blocks, totalChars: Math.max(1, offset) };
}

/**
 * Paginates a single chapter into visual ReaderPage slices tailored to exact
 * viewport dimensions, font metrics, and margins.
 */
export function paginateChapter(
  chapter: Chapter,
  chapterIndex: number,
  metrics: PaginationMetrics,
): ReaderPage[] {
  const innerWidth = Math.max(200, metrics.width - metrics.horizontalPadding * 2);
  const innerHeight = Math.max(200, metrics.height - metrics.verticalPadding * 2);
  const linePx = metrics.fontSize * metrics.lineHeight;
  const totalLines = Math.max(6, Math.floor(innerHeight / linePx));
  const avgCharPx = metrics.fontSize * charWidthFactor(metrics.fontFamily);
  // Reserve slight optical breathing room so text never overflows vertically
  const charsPerLine = Math.max(22, Math.floor((innerWidth / avgCharPx) * 0.94));

  const pages: ReaderPage[] = [];
  let currentSlices: PaginatedSlice[] = [];
  let linesUsed = 0;
  let pageStartOffset = 0;

  const flushPage = (endOffset: number) => {
    if (currentSlices.length === 0) return;
    pages.push({
      chapterIndex,
      chapterTitle: chapter.title,
      pageInChapter: pages.length,
      totalPagesInChapter: 0, // backfilled below
      globalPageIndex: 0,
      startOffset: pageStartOffset,
      endOffset: Math.max(pageStartOffset + 1, endOffset),
      slices: currentSlices,
    });
    currentSlices = [];
    linesUsed = 0;
  };

  for (const block of chapter.blocks) {
    if (block.type === 'scene-break') {
      const needed = 2;
      if (currentSlices.length > 0 && linesUsed + needed > totalLines) {
        flushPage(block.startOffset);
        pageStartOffset = block.startOffset;
      }
      if (currentSlices.length === 0) pageStartOffset = block.startOffset;
      currentSlices.push({
        block,
        runs: block.runs,
        isContinuation: false,
        startOffset: block.startOffset,
        endOffset: block.startOffset + block.charLength,
      });
      linesUsed += needed;
      continue;
    }

    const fullText = blockPlainText(block);
    const isHeading = block.type === 'heading' || block.type === 'subheading';
    const isQuote = block.type === 'blockquote';
    const scaleCPL =
      block.type === 'heading'
        ? Math.max(16, Math.floor(charsPerLine * 0.62))
        : block.type === 'subheading'
          ? Math.max(18, Math.floor(charsPerLine * 0.78))
          : isQuote
            ? Math.max(18, Math.floor(charsPerLine * 0.88))
            : charsPerLine;
    const lineWeight = block.type === 'heading' ? 1.55 : block.type === 'subheading' ? 1.25 : 1;
    const spacingAfter = block.type === 'heading' ? 1.25 : block.type === 'subheading' ? 0.8 : 0.62;

    let cursor = 0;
    let firstFragment = true;

    // Avoid orphaned heading at bottom of page
    if (isHeading && currentSlices.length > 0 && totalLines - linesUsed < 4.5) {
      flushPage(block.startOffset);
      pageStartOffset = block.startOffset;
    }

    while (cursor < fullText.length || (fullText.length === 0 && firstFragment)) {
      const remainingLines = totalLines - linesUsed;
      const effectiveMaxLines = Math.floor(remainingLines / lineWeight);

      if (effectiveMaxLines < 2 && currentSlices.length > 0) {
        flushPage(block.startOffset + cursor);
        pageStartOffset = block.startOffset + cursor;
        continue;
      }

      const sliceText = fullText.slice(cursor);
      const safeMax = Math.max(2, effectiveMaxLines);
      const measured = wrapAndMeasure(sliceText, scaleCPL, safeMax);

      let endLocal = measured.fits ? fullText.length : cursor + measured.breakChar;
      if (endLocal <= cursor) {
        endLocal = Math.min(fullText.length, cursor + Math.max(1, scaleCPL));
      }

      const runs = sliceRunsByChars(block.runs, cursor, endLocal);
      // Trim leading whitespace on continuation slices
      if (!firstFragment && runs.length > 0) {
        runs[0] = { ...runs[0], text: runs[0].text.replace(/^\s+/, '') };
      }

      if (currentSlices.length === 0) {
        pageStartOffset = block.startOffset + cursor;
      }

      const sliceStart = block.startOffset + cursor;
      const sliceEnd = block.startOffset + endLocal;

      currentSlices.push({
        block,
        runs,
        isContinuation: !firstFragment,
        startOffset: sliceStart,
        endOffset: sliceEnd,
      });

      const consumed = measured.lineCount * lineWeight;
      linesUsed += consumed + (measured.fits ? spacingAfter : 0);

      cursor = endLocal;
      while (cursor < fullText.length && fullText[cursor] === ' ') {
        cursor += 1;
      }
      firstFragment = false;

      if (cursor < fullText.length) {
        flushPage(sliceEnd);
        pageStartOffset = block.startOffset + cursor;
      }
    }
  }

  flushPage(chapter.totalChars);

  if (pages.length === 0) {
    pages.push({
      chapterIndex,
      chapterTitle: chapter.title,
      pageInChapter: 0,
      totalPagesInChapter: 1,
      globalPageIndex: 0,
      startOffset: 0,
      endOffset: 1,
      slices: [],
    });
  }

  const total = pages.length;
  for (let i = 0; i < total; i += 1) {
    pages[i].totalPagesInChapter = total;
  }
  return pages;
}

/** Paginates an entire Book and assigns continuous globalPageIndex numbers. */
export function paginateBook(book: Book, metrics: PaginationMetrics): ReaderPage[] {
  const all: ReaderPage[] = [];
  for (let c = 0; c < book.chapters.length; c += 1) {
    const chPages = paginateChapter(book.chapters[c], c, metrics);
    for (const p of chPages) {
      p.globalPageIndex = all.length;
      all.push(p);
    }
  }
  return all;
}

/**
 * Finds the exact global page index containing `(chapterIndex, characterOffset)`.
 * Keeps the reader anchored to the same sentence when font size, margins, or line height change.
 */
export function findPageForPosition(
  pages: ReaderPage[],
  chapterIndex: number,
  characterOffset: number,
): number {
  if (pages.length === 0) return 0;
  const clampedChapter = Math.max(
    0,
    Math.min(chapterIndex, pages[pages.length - 1].chapterIndex),
  );
  let lastInChapter = 0;
  for (let i = 0; i < pages.length; i += 1) {
    const p = pages[i];
    if (p.chapterIndex === clampedChapter) {
      lastInChapter = i;
      if (characterOffset >= p.startOffset && characterOffset < p.endOffset) {
        return i;
      }
    }
  }
  return lastInChapter;
}

/** Computes overall book completion percentage [0..100] from `(chapterIndex, characterOffset)`. */
export function calculateBookProgress(
  book: Book,
  chapterIndex: number,
  characterOffset: number,
): number {
  const totalBookChars = book.chapters.reduce((sum, ch) => sum + Math.max(1, ch.totalChars), 0);
  if (totalBookChars <= 0) return 0;

  let readChars = 0;
  for (let i = 0; i < book.chapters.length; i += 1) {
    if (i < chapterIndex) {
      readChars += Math.max(1, book.chapters[i].totalChars);
    } else if (i === chapterIndex) {
      readChars += Math.max(0, Math.min(characterOffset, book.chapters[i].totalChars));
      break;
    }
  }
  return Math.max(0, Math.min(100, Math.round((readChars / totalBookChars) * 100)));
}

/** Extracts a short readable snippet from a chapter starting near `characterOffset`. */
export function extractSnippet(chapter: Chapter | undefined, characterOffset: number, maxLen = 88): string {
  if (!chapter) return '';
  const all = chapter.blocks.map(blockPlainText).join(' ').replace(/\s+/g, ' ').trim();
  if (!all) return chapter.title;
  const start = Math.max(0, Math.min(characterOffset, Math.max(0, all.length - 1)));
  const slice = all.slice(start, start + maxLen).trim();
  return slice.length < all.slice(start).trim().length ? `${slice}…` : slice;
}
