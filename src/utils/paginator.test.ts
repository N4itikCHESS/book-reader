import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndexedBlocks,
  calculateBookProgress,
  findPageForPosition,
  paginateBook,
  paginateChapter,
  sliceRunsByChars,
} from './paginator';
import { computeCurlMetrics, shouldCommitTurn } from './pageCurlMath';
import type { Book, Chapter } from '../types/books';

function makeSampleBook(): Book {
  const para =
    'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters. ';
  const ch1Built = buildIndexedBlocks([
    { type: 'heading', runs: [{ text: 'Chapter 1' }] },
    { type: 'paragraph', runs: [{ text: para.repeat(6) }] },
    { type: 'paragraph', runs: [{ text: para.repeat(6) }] },
  ]);
  const ch2Built = buildIndexedBlocks([
    { type: 'heading', runs: [{ text: 'Chapter 2' }] },
    { type: 'paragraph', runs: [{ text: para.repeat(5) }] },
  ]);
  const chapters: Chapter[] = [
    { id: 'c1', title: 'Chapter 1', ...ch1Built },
    { id: 'c2', title: 'Chapter 2', ...ch2Built },
  ];
  return {
    id: 'test-book',
    title: 'Test Novel',
    author: 'Author',
    description: 'Desc',
    coverUrl: '',
    ambientColor: '120,120,120',
    chapters,
    toc: chapters.map((c, i) => ({ title: c.title, chapterIndex: i })),
    addedAt: 0,
  };
}

test('sliceRunsByChars preserves bold/italic styling across split boundaries', () => {
  const runs = [
    { text: 'Hello ', style: 'normal' as const },
    { text: 'brave new', style: 'italic' as const },
    { text: ' world', style: 'bold' as const },
  ];
  const sliced = sliceRunsByChars(runs, 6, 17);
  assert.deepEqual(sliced, [
    { text: 'brave new', style: 'italic' },
    { text: ' w', style: 'bold' },
  ]);
});

test('paginateChapter produces multiple pages and monotonic character offsets', () => {
  const book = makeSampleBook();
  const pages = paginateChapter(book.chapters[0], 0, {
    width: 480,
    height: 520,
    fontSize: 19,
    lineHeight: 1.65,
    horizontalPadding: 32,
    verticalPadding: 28,
    fontFamily: 'Source Serif 4',
  });
  assert.ok(pages.length >= 3, `Expected >=3 pages, got ${pages.length}`);
  assert.equal(pages[0].startOffset, 0);
  for (let i = 1; i < pages.length; i += 1) {
    assert.ok(
      pages[i].startOffset >= pages[i - 1].startOffset,
      'Page start offsets must be monotonic',
    );
  }
});

test('changing font size keeps reader anchored to the same characterOffset sentence', () => {
  const book = makeSampleBook();
  const targetOffset = 1400;
  const smallPages = paginateBook(book, {
    width: 600,
    height: 640,
    fontSize: 16,
    lineHeight: 1.5,
    horizontalPadding: 40,
    verticalPadding: 32,
    fontFamily: 'Source Serif 4',
  });
  const largePages = paginateBook(book, {
    width: 600,
    height: 640,
    fontSize: 24,
    lineHeight: 1.8,
    horizontalPadding: 40,
    verticalPadding: 32,
    fontFamily: 'Source Serif 4',
  });

  assert.ok(largePages.length > smallPages.length);
  const idxSmall = findPageForPosition(smallPages, 0, targetOffset);
  const idxLarge = findPageForPosition(largePages, 0, targetOffset);
  assert.ok(
    smallPages[idxSmall].startOffset <= targetOffset &&
      targetOffset < smallPages[idxSmall].endOffset,
  );
  assert.ok(
    largePages[idxLarge].startOffset <= targetOffset &&
      targetOffset < largePages[idxLarge].endOffset,
  );
});

test('calculateBookProgress stays within 0..100 and increases monotonically', () => {
  const book = makeSampleBook();
  const p0 = calculateBookProgress(book, 0, 0);
  const pMid = calculateBookProgress(book, 0, Math.floor(book.chapters[0].totalChars / 2));
  const pCh2 = calculateBookProgress(book, 1, 0);
  const pEnd = calculateBookProgress(book, 1, book.chapters[1].totalChars);
  assert.equal(p0, 0);
  assert.ok(pMid > p0 && pMid < pCh2);
  assert.equal(pEnd, 100);
});

test('computeCurlMetrics peaks lift, shadow, and specular highlight near midpoint', () => {
  const flat = computeCurlMetrics(0, 600);
  const mid = computeCurlMetrics(0.5, 600, 0.4);
  const done = computeCurlMetrics(1, 600);
  assert.equal(flat.liftIntensity, 0);
  assert.ok(mid.liftIntensity > 0.99);
  assert.ok(mid.shadowSpreadPx > flat.shadowSpreadPx);
  assert.ok(mid.specularOpacity > 0.4);
  assert.ok(mid.tiltDeg > 0);
  assert.equal(done.foldX, 0);
});

test('shouldCommitTurn honors flick velocity and halfway threshold', () => {
  assert.equal(shouldCommitTurn(0.15, -0.6, 'next'), true);
  assert.equal(shouldCommitTurn(0.7, 0.55, 'next'), false);
  assert.equal(shouldCommitTurn(0.42, 0, 'next'), true);
  assert.equal(shouldCommitTurn(0.22, 0, 'next'), false);
  assert.equal(shouldCommitTurn(0.15, 0.65, 'prev'), true);
});
