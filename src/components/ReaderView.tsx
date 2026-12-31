import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  List,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Book,
  Bookmark as BookmarkItem,
  ReaderFontId,
  ReaderSettings,
  ReaderThemeId,
} from '../types/books';
import { READER_FONTS, READER_THEMES } from '../types/books';
import {
  calculateBookProgress,
  extractSnippet,
  findPageForPosition,
  paginateBook,
} from '../utils/paginator';
import { PageCurlViewport } from './PageCurlViewport';

interface ReaderViewProps {
  book: Book;
  initialChapterIndex: number;
  initialCharOffset: number;
  bookmarks: BookmarkItem[];
  settings: ReaderSettings;
  onUpdateSettings: (next: ReaderSettings) => void;
  onUpdatePosition: (chapterIndex: number, characterOffset: number) => void;
  onToggleBookmark: (bookmark: Omit<BookmarkItem, 'id' | 'createdAt'>) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onClose: () => void;
}

export function ReaderView({
  book,
  initialChapterIndex,
  initialCharOffset,
  bookmarks,
  settings,
  onUpdateSettings,
  onUpdatePosition,
  onToggleBookmark,
  onDeleteBookmark,
  onClose,
}: ReaderViewProps) {
  const [viewportSize, setViewportSize] = useState({ width: 720, height: 640 });
  const [showHud, setShowHud] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [tocTab, setTocTab] = useState<'chapters' | 'bookmarks'>('chapters');

  // Anchor reading position by (chapterIndex, characterOffset) across font/size/resize changes
  const anchorRef = useRef({
    chapterIndex: initialChapterIndex,
    characterOffset: initialCharOffset,
  });

  const theme = READER_THEMES[settings.theme];
  const fontSpec = READER_FONTS[settings.font];

  const horizontalPadding = useMemo(() => {
    if (viewportSize.width >= 900) return 86;
    if (viewportSize.width >= 600) return 56;
    return 26;
  }, [viewportSize.width]);

  const verticalPadding = 28;

  const pages = useMemo(
    () =>
      paginateBook(book, {
        width: viewportSize.width,
        height: viewportSize.height,
        fontSize: settings.fontSize,
        lineHeight: settings.lineHeight,
        horizontalPadding,
        verticalPadding,
        fontFamily: fontSpec.cssFamily,
      }),
    [book, viewportSize.width, viewportSize.height, settings.fontSize, settings.lineHeight, horizontalPadding, fontSpec.cssFamily],
  );

  const [pageIndex, setPageIndex] = useState(() =>
    findPageForPosition(pages, initialChapterIndex, initialCharOffset),
  );

  // Re-anchor smoothly whenever pagination changes (font size, line height, resize)
  useEffect(() => {
    const anchored = findPageForPosition(
      pages,
      anchorRef.current.chapterIndex,
      anchorRef.current.characterOffset,
    );
    setPageIndex(anchored);
  }, [pages]);

  const currentPage = pages[Math.max(0, Math.min(pageIndex, pages.length - 1))];

  const commitPageIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(nextIdx, pages.length - 1));
      setPageIndex(clamped);
      const p = pages[clamped];
      if (p) {
        anchorRef.current = { chapterIndex: p.chapterIndex, characterOffset: p.startOffset };
        onUpdatePosition(p.chapterIndex, p.startOffset);
      }
    },
    [onUpdatePosition, pages],
  );

  const handleViewportMeasure = useCallback((width: number, height: number) => {
    setViewportSize((prev) =>
      Math.abs(prev.width - width) > 4 || Math.abs(prev.height - height) > 4
        ? { width, height }
        : prev,
    );
  }, []);

  const overallProgress = currentPage
    ? calculateBookProgress(book, currentPage.chapterIndex, currentPage.startOffset)
    : 0;

  // Check if current page range has a saved bookmark
  const currentBookmark = useMemo(() => {
    if (!currentPage) return undefined;
    return bookmarks.find(
      (b) =>
        b.chapterIndex === currentPage.chapterIndex &&
        b.characterOffset >= currentPage.startOffset &&
        b.characterOffset < currentPage.endOffset,
    );
  }, [bookmarks, currentPage]);

  // Escape closes overlays or exits reader
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showAppearance) setShowAppearance(false);
      else if (showToc) setShowToc(false);
      else if (showHud) setShowHud(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, showAppearance, showHud, showToc]);

  const jumpToChapter = (chapterIndex: number) => {
    const idx = findPageForPosition(pages, chapterIndex, 0);
    commitPageIndex(idx);
    setShowToc(false);
  };

  const jumpToBookmark = (b: BookmarkItem) => {
    const idx = findPageForPosition(pages, b.chapterIndex, b.characterOffset);
    commitPageIndex(idx);
    setShowToc(false);
  };

  const handleToggleCurrentBookmark = () => {
    if (!currentPage) return;
    if (currentBookmark) {
      onDeleteBookmark(currentBookmark.id);
    } else {
      const ch = book.chapters[currentPage.chapterIndex];
      onToggleBookmark({
        chapterIndex: currentPage.chapterIndex,
        characterOffset: currentPage.startOffset,
        chapterTitle: currentPage.chapterTitle,
        snippet: extractSnippet(ch, currentPage.startOffset),
      });
    }
  };

  const subtleBtnClass = theme.isDark
    ? 'hover:bg-white/10 text-[#E6E4DF]'
    : 'hover:bg-black/[0.06] text-[#18181B]';

  const sheetClass =
    settings.theme === 'midnight'
      ? 'liquid-sheet-dark'
      : settings.theme === 'quiet'
        ? 'liquid-sheet-warm'
        : settings.theme === 'calm'
          ? 'liquid-sheet-calm'
          : 'liquid-sheet-light';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden transition-colors duration-300"
      style={{ backgroundColor: theme.bg, color: theme.text }}
      data-testid="reader-screen"
    >
      {/* Subtle Paper Margin Center Column (gives books authentic printed measure on wide desktop) */}
      <div className="relative flex h-full w-full flex-col items-center">
        {/* Subtle Distraction-Free Top Chapter Header */}
        <div
          className="flex h-12 w-full max-w-[780px] shrink-0 items-center justify-between px-7 pt-2 text-[12px] transition-opacity duration-200 sm:px-14"
          style={{
            color: theme.muted,
            opacity: showHud ? 0 : 0.85,
          }}
        >
          <span className="truncate font-medium">{book.title}</span>
          <span className="ml-4 truncate">{currentPage?.chapterTitle}</span>
        </div>

        {/* Main Interactive 3D Page-Curl / Slide Canvas */}
        <div className="relative flex-1 w-full max-w-[780px] overflow-hidden">
          <PageCurlViewport
            pages={pages}
            pageIndex={pageIndex}
            theme={theme}
            fontFamily={fontSpec.cssFamily}
            fontSize={settings.fontSize}
            lineHeight={settings.lineHeight}
            horizontalPadding={horizontalPadding}
            verticalPadding={verticalPadding}
            pageMode={settings.pageMode}
            onChangePage={commitPageIndex}
            onToggleHud={() => {
              setShowHud((prev) => !prev);
              setShowAppearance(false);
            }}
            onSizeMeasured={handleViewportMeasure}
          />

          {/* Subtle Desktop Side Page Turn Affordances */}
          <button
            type="button"
            aria-label="Turn to previous page"
            disabled={pageIndex <= 0}
            onClick={() => commitPageIndex(pageIndex - 1)}
            className="absolute top-1/2 left-2 hidden -translate-y-1/2 items-center justify-center rounded-full p-2.5 opacity-0 transition-opacity duration-200 hover:opacity-100 disabled:pointer-events-none md:flex"
            style={{ color: theme.muted }}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Turn to next page"
            disabled={pageIndex >= pages.length - 1}
            onClick={() => commitPageIndex(pageIndex + 1)}
            className="absolute top-1/2 right-2 hidden -translate-y-1/2 items-center justify-center rounded-full p-2.5 opacity-0 transition-opacity duration-200 hover:opacity-100 disabled:pointer-events-none md:flex"
            style={{ color: theme.muted }}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Subtle Bottom Progress Footer */}
        <div
          className="flex h-12 w-full max-w-[780px] shrink-0 items-center justify-between px-7 pb-2 text-[12px] tabular-nums transition-opacity duration-200 sm:px-14"
          style={{
            color: theme.muted,
            opacity: showHud ? 0 : 0.85,
          }}
          data-testid="reader-progress-footer"
        >
          <span>
            Page {pageIndex + 1} of {pages.length}
          </span>
          <span>{overallProgress}%</span>
        </div>
      </div>

      {/* Floating Liquid Glass Top HUD Pill */}
      <div
        className={`fixed top-5 left-1/2 z-50 -translate-x-1/2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          showHud
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-4 opacity-0 pointer-events-none'
        }`}
      >
        <div className={`${theme.glassClass} liquid-rim flex items-center gap-1.5 rounded-full p-1.5`}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to Library"
            className={`flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap ${subtleBtnClass}`}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            <span>Library</span>
          </button>

          <div
            className="h-5 w-px"
            style={{ backgroundColor: theme.divider }}
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => {
              setShowToc(true);
              setShowAppearance(false);
            }}
            aria-label="Table of contents"
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${subtleBtnClass}`}
          >
            <List className="h-4 w-4" strokeWidth={1.9} />
          </button>

          <button
            type="button"
            onClick={handleToggleCurrentBookmark}
            aria-label={currentBookmark ? 'Remove bookmark' : 'Add bookmark'}
            aria-pressed={Boolean(currentBookmark)}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${subtleBtnClass}`}
          >
            <Bookmark
              className="h-4 w-4"
              strokeWidth={1.9}
              fill={currentBookmark ? '#E11D48' : 'none'}
              color={currentBookmark ? '#E11D48' : 'currentColor'}
            />
          </button>
        </div>
      </div>

      {/* Floating Liquid Glass Bottom HUD Pill (Scrubber + Aa) */}
      <div
        className={`fixed bottom-6 left-1/2 z-50 w-[min(92vw,520px)] -translate-x-1/2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          showHud
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-5 opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`${theme.glassClass} liquid-rim flex items-center gap-3 rounded-full px-5 py-2.5`}
        >
          <div className="flex flex-1 flex-col gap-0.5">
            <div
              className="flex items-center justify-between text-[11.5px] font-medium tabular-nums"
              style={{ color: theme.muted }}
            >
              <span className="max-w-[200px] truncate sm:max-w-[260px]">
                {currentPage?.chapterTitle}
              </span>
              <span>
                {pageIndex + 1} / {pages.length} · {overallProgress}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, pages.length - 1)}
              value={pageIndex}
              aria-label="Page scrubber"
              onChange={(e) => commitPageIndex(Number(e.target.value))}
              className="reader-slider w-full"
              style={{
                background: `linear-gradient(to right, ${theme.accent} ${pages.length > 1 ? (pageIndex / (pages.length - 1)) * 100 : 100}%, ${theme.divider} ${pages.length > 1 ? (pageIndex / (pages.length - 1)) * 100 : 100}%)`,
                height: '4px',
                borderRadius: '9999px',
                marginTop: '8px',
                marginBottom: '6px',
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAppearance((prev) => !prev)}
            aria-label="Appearance settings"
            aria-expanded={showAppearance}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-[17px] font-semibold transition-all ${
              showAppearance
                ? theme.isDark
                  ? 'bg-white text-[#18181B]'
                  : 'bg-[#18181B] text-white'
                : subtleBtnClass
            }`}
          >
            Aa
          </button>
        </div>
      </div>

      {/* Aa Liquid Glass Appearance Sheet */}
      {showAppearance && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/18 p-4 backdrop-blur-[2px] sm:items-center"
          onClick={() => setShowAppearance(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reading appearance settings"
            onClick={(e) => e.stopPropagation()}
            className={`${sheetClass} liquid-rim w-full max-w-[388px] rounded-[28px] p-6`}
            style={{ color: theme.text }}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Themes &amp; Settings</h3>
              <button
                type="button"
                aria-label="Close appearance settings"
                onClick={() => setShowAppearance(false)}
                className={`flex h-8 w-8 items-center justify-center rounded-full ${subtleBtnClass}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 4 Apple Books Themes */}
            <div className="grid grid-cols-4 gap-2.5">
              {(Object.keys(READER_THEMES) as ReaderThemeId[]).map((id) => {
                const t = READER_THEMES[id];
                const selected = settings.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, theme: id })}
                    aria-pressed={selected}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl p-2.5 transition-all ${
                      selected
                        ? 'ring-2 ring-offset-1'
                        : 'hover:opacity-90'
                    }`}
                    style={{
                      backgroundColor: t.bg,
                      color: t.text,
                      border: `1px solid ${t.divider}`,
                      ['--tw-ring-color' as string]: theme.accent,
                    }}
                  >
                    <span className="font-display text-base font-semibold">Aa</span>
                    <span className="text-[11px] font-medium">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Font Family Selector */}
            <div className="mt-5">
              <span className="mb-2 block text-xs font-medium" style={{ color: theme.muted }}>
                Typeface
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(READER_FONTS) as ReaderFontId[]).map((id) => {
                  const f = READER_FONTS[id];
                  const active = settings.font === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ ...settings, font: id })}
                      className="flex h-11 items-center justify-center rounded-xl text-[13.5px] font-medium transition-colors"
                      style={{
                        fontFamily: f.cssFamily,
                        backgroundColor: active
                          ? theme.isDark
                            ? 'rgba(255,255,255,0.16)'
                            : 'rgba(24,24,27,0.1)'
                          : theme.isDark
                            ? 'rgba(255,255,255,0.05)'
                            : 'rgba(24,24,27,0.04)',
                        border: active ? `1.5px solid ${theme.accent}` : `1px solid ${theme.divider}`,
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Size Control */}
            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: theme.muted }}>
                Text Size
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease font size"
                  disabled={settings.fontSize <= 15}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      fontSize: Math.max(15, settings.fontSize - 1),
                    })
                  }
                  className={`flex h-9 w-11 items-center justify-center rounded-full border disabled:opacity-40 ${subtleBtnClass}`}
                  style={{ borderColor: theme.divider }}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-11 text-center text-[13px] font-medium tabular-nums">
                  {settings.fontSize}px
                </span>
                <button
                  type="button"
                  aria-label="Increase font size"
                  disabled={settings.fontSize >= 28}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      fontSize: Math.min(28, settings.fontSize + 1),
                    })
                  }
                  className={`flex h-9 w-11 items-center justify-center rounded-full border disabled:opacity-40 ${subtleBtnClass}`}
                  style={{ borderColor: theme.divider }}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Line Spacing */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: theme.muted }}>
                Line Spacing
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Compact', value: 1.48 },
                  { label: 'Balanced', value: 1.68 },
                  { label: 'Airy', value: 1.9 },
                ].map((opt) => {
                  const active = Math.abs(settings.lineHeight - opt.value) < 0.06;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ ...settings, lineHeight: opt.value })}
                      className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors"
                      style={{
                        backgroundColor: active
                          ? theme.isDark
                            ? 'rgba(255,255,255,0.18)'
                            : 'rgba(24,24,27,0.11)'
                          : 'transparent',
                        border: `1px solid ${active ? theme.accent : theme.divider}`,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Page Turn Animation Mode (Curl vs Slide) */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: theme.muted }}>
                Page Turn
              </span>
              <div
                className="grid grid-cols-2 rounded-full p-1"
                style={{
                  backgroundColor: theme.isDark
                    ? 'rgba(255,255,255,0.08)'
                    : 'rgba(24,24,27,0.07)',
                }}
              >
                {([
                  { id: 'curl', label: 'Curl' },
                  { id: 'slide', label: 'Slide' },
                ] as const).map((mode) => {
                  const active = settings.pageMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ ...settings, pageMode: mode.id })}
                      className="rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors"
                      style={{
                        backgroundColor: active
                          ? theme.isDark
                            ? '#FFFFFF'
                            : '#18181B'
                          : 'transparent',
                        color: active
                          ? theme.isDark
                            ? '#18181B'
                            : '#FFFFFF'
                          : theme.text,
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table of Contents & Bookmarks Slide-Over Sheet */}
      {showToc && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-black/28 backdrop-blur-xs"
          onClick={() => setShowToc(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Contents and bookmarks"
            onClick={(e) => e.stopPropagation()}
            className={`${theme.glassClass} flex h-full w-full max-w-sm flex-col p-6`}
            style={{ color: theme.text }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-display text-xl font-semibold">{book.title}</h3>
                <p className="text-xs" style={{ color: theme.muted }}>
                  {book.author}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close contents"
                onClick={() => setShowToc(false)}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${subtleBtnClass}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className="mt-5 grid grid-cols-2 rounded-full p-1"
              style={{
                backgroundColor: theme.isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(24,24,27,0.06)',
              }}
            >
              <button
                type="button"
                onClick={() => setTocTab('chapters')}
                className="rounded-full py-1.5 text-[13px] font-medium transition-colors"
                style={{
                  backgroundColor:
                    tocTab === 'chapters'
                      ? theme.isDark
                        ? '#FFFFFF'
                        : '#18181B'
                      : 'transparent',
                  color:
                    tocTab === 'chapters'
                      ? theme.isDark
                        ? '#18181B'
                        : '#FFFFFF'
                      : theme.text,
                }}
              >
                Chapters ({book.toc.length})
              </button>
              <button
                type="button"
                onClick={() => setTocTab('bookmarks')}
                className="rounded-full py-1.5 text-[13px] font-medium transition-colors"
                style={{
                  backgroundColor:
                    tocTab === 'bookmarks'
                      ? theme.isDark
                        ? '#FFFFFF'
                        : '#18181B'
                      : 'transparent',
                  color:
                    tocTab === 'bookmarks'
                      ? theme.isDark
                        ? '#18181B'
                        : '#FFFFFF'
                      : theme.text,
                }}
              >
                Bookmarks ({bookmarks.length})
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto no-scrollbar">
              {tocTab === 'chapters' ? (
                <ul className="divide-y" style={{ borderColor: theme.divider }}>
                  {book.toc.map((item, idx) => {
                    const active = currentPage?.chapterIndex === item.chapterIndex;
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => jumpToChapter(item.chapterIndex)}
                          className={`flex w-full items-center justify-between gap-3 py-3.5 text-left text-[14.5px] transition-opacity hover:opacity-75 ${
                            active ? 'font-semibold' : 'font-normal'
                          }`}
                        >
                          <span className="truncate">{item.title}</span>
                          {active && (
                            <span className="text-[11px] font-medium" style={{ color: theme.muted }}>
                              Current
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : bookmarks.length === 0 ? (
                <p className="mt-10 text-center text-sm" style={{ color: theme.muted }}>
                  Tap the bookmark icon in the top bar while reading to save a passage.
                </p>
              ) : (
                <ul className="divide-y" style={{ borderColor: theme.divider }}>
                  {bookmarks.map((bm) => (
                    <li key={bm.id} className="flex items-start justify-between gap-2 py-3.5">
                      <button
                        type="button"
                        onClick={() => jumpToBookmark(bm)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-[13px] font-semibold">{bm.chapterTitle}</p>
                        <p className="mt-1 line-clamp-2 text-[12.5px]" style={{ color: theme.muted }}>
                          {bm.snippet}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label="Delete bookmark"
                        onClick={() => onDeleteBookmark(bm.id)}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${subtleBtnClass}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
