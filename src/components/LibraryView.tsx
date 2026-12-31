import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Library as LibraryIcon,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  Info,
  X,
  ArrowRight,
  Bookmark,
} from 'lucide-react';
import type { Book, BookUserState, NavTab } from '../types/books';
import { calculateBookProgress } from '../utils/paginator';
import { BookCover } from './BookCover';

interface LibraryViewProps {
  books: Book[];
  activeBook: Book;
  bookStates: Record<string, BookUserState>;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenBook: (book: Book) => void;
  onImportEpub: (file: File) => Promise<void>;
  onDeleteBook: (bookId: string) => void;
  onOpenAndroidSource: () => void;
  importError: string | null;
  onClearImportError: () => void;
}

export function LibraryView({
  books,
  activeBook,
  bookStates,
  activeTab,
  onTabChange,
  onOpenBook,
  onImportEpub,
  onDeleteBook,
  onOpenAndroidSource,
  importError,
  onClearImportError,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [menuBookId, setMenuBookId] = useState<string | null>(null);
  const [infoBook, setInfoBook] = useState<Book | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuBookId) return;
    const close = () => setMenuBookId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuBookId]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsImporting(true);
    try {
      await onImportEpub(file);
    } finally {
      setIsImporting(false);
    }
  };

  const getProgress = (book: Book) => {
    const state = bookStates[book.id];
    if (!state) return 0;
    return calculateBookProgress(book, state.position.chapterIndex, state.position.characterOffset);
  };

  const getBookmarkCount = (book: Book) => bookStates[book.id]?.bookmarks.length ?? 0;

  const activeProgress = getProgress(activeBook);
  const activeState = bookStates[activeBook.id];
  const activeChapterTitle =
    activeBook.chapters[activeState?.position.chapterIndex ?? 0]?.title ??
    activeBook.chapters[0]?.title ??
    'Chapter 1';

  const shelfBooks = books.filter((b) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q);
  });

  const recentOthers = books.filter((b) => b.id !== activeBook.id);

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#F6F5F2] text-[#18181B]">
      {/* Dynamic subtle ambient background glow sampled from active book cover art */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[560px] transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(ellipse 72% 62% at 22% 8%, rgba(${activeBook.ambientColor}, 0.24) 0%, rgba(${activeBook.ambientColor}, 0.08) 42%, transparent 74%), radial-gradient(ellipse 56% 48% at 88% 12%, rgba(${activeBook.ambientColor}, 0.14) 0%, transparent 66%)`,
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".epub,application/epub+zip"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Import EPUB file"
      />

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 pt-5 pb-4 sm:px-10">
        <h1 className="font-display text-[32px] leading-none font-semibold tracking-[-0.03em] text-[#161618] whitespace-nowrap shrink-0">
          Books
        </h1>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAndroidSource}
            aria-label="View Android Kotlin source code"
            className="liquid-glass liquid-rim flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-medium text-[#27272A] transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] active:scale-[0.97] whitespace-nowrap shrink-0"
          >
            <Code2 className="h-4 w-4 text-[#52525B]" strokeWidth={1.8} />
            <span className="hidden sm:inline">Android Code</span>
            <span className="sm:hidden">Code</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            aria-label="Import EPUB"
            className="liquid-glass liquid-rim flex h-11 w-11 items-center justify-center rounded-full text-[#18181B] transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.05] active:scale-[0.94] disabled:opacity-50 shrink-0"
          >
            <Plus className={`h-5 w-5 ${isImporting ? 'animate-spin' : ''}`} strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-3 pb-32 sm:px-10">
        {importError && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-900"
          >
            <span>{importError}</span>
            <button
              type="button"
              onClick={onClearImportError}
              aria-label="Dismiss error"
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === 'reading-now' ? (
          <>
            {/* Continue Reading Hero Section */}
            <section aria-labelledby="continue-heading" className="mb-10">
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <h2
                  id="continue-heading"
                  className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]"
                >
                  Continue Reading
                </h2>
                <span className="text-[13px] text-[#68686E]">
                  {books.length} {books.length === 1 ? 'volume' : 'volumes'} in collection
                </span>
              </div>

              <div
                className="relative overflow-hidden rounded-[28px] p-6 sm:p-7 lg:p-8"
                style={{
                  background: `linear-gradient(135deg, rgba(255,255,255,0.82) 0%, rgba(252,251,248,0.68) 100%)`,
                  backdropFilter: 'blur(26px)',
                  WebkitBackdropFilter: 'blur(26px)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.94), 0 28px 60px -28px rgba(24,24,27,0.22), 0 2px 10px -2px rgba(24,24,27,0.06)',
                }}
              >
                {/* Soft inner ambient tint behind cover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -left-16 h-80 w-80 rounded-full opacity-30 blur-3xl"
                  style={{ backgroundColor: `rgb(${activeBook.ambientColor})` }}
                />

                <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8 lg:gap-11">
                  {/* Cover art trigger */}
                  <button
                    type="button"
                    onClick={() => onOpenBook(activeBook)}
                    aria-label={`Continue reading ${activeBook.title}`}
                    className="group w-[164px] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.98] sm:w-[192px]"
                  >
                    <BookCover book={activeBook} priority />
                  </button>

                  {/* Book Editorial Details & Progress */}
                  <div className="flex flex-1 flex-col items-start">
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#64646B]">
                      <span>{activeBook.author}</span>
                      {activeBook.year && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{activeBook.year}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{activeBook.chapters.length} chapters</span>
                    </div>

                    <h3 className="mt-2 font-display text-[32px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#141416] text-balance sm:text-[40px]">
                      {activeBook.title}
                    </h3>

                    <p className="mt-3.5 max-w-xl text-[15px] leading-[1.62] text-[#4B4B52]">
                      {activeBook.description}
                    </p>

                    {/* Reading progress line */}
                    <div className="mt-6 w-full max-w-md">
                      <div className="mb-2 flex items-center justify-between gap-4 text-[13px]">
                        <span className="truncate font-medium text-[#27272A]">
                          {activeChapterTitle}
                        </span>
                        <span className="font-medium text-[#52525B] tabular-nums shrink-0">
                          {activeProgress}% read
                        </span>
                      </div>
                      <div className="h-[5px] w-full overflow-hidden rounded-full bg-black/[0.08]">
                        <div
                          className="h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                          style={{
                            width: `${Math.max(4, activeProgress)}%`,
                            backgroundColor: '#18181B',
                          }}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenBook(activeBook)}
                        className="flex h-12 items-center gap-2.5 rounded-full bg-[#18181B] px-7 text-[14px] font-medium text-white shadow-[0_10px_24px_-8px_rgba(24,24,27,0.45)] transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] hover:bg-[#27272A] active:scale-[0.97] whitespace-nowrap"
                      >
                        <span>{activeProgress > 0 ? 'Continue Reading' : 'Start Reading'}</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={2} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setInfoBook(activeBook)}
                        className="liquid-glass flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-medium text-[#27272A] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97] whitespace-nowrap"
                      >
                        <span>Book Info</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* On Your Shelf Row */}
            <section aria-labelledby="shelf-heading">
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <h2
                  id="shelf-heading"
                  className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]"
                >
                  On Your Shelf
                </h2>
                <button
                  type="button"
                  onClick={() => onTabChange('library')}
                  className="text-[13px] font-medium text-[#52525B] transition-colors hover:text-[#18181B]"
                >
                  View All
                </button>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
                {recentOthers.map((book) => {
                  const progress = getProgress(book);
                  const bookmarks = getBookmarkCount(book);
                  return (
                    <article key={book.id} className="group flex flex-col">
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        aria-label={`Open ${book.title} by ${book.author}`}
                        className="w-full text-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 active:scale-[0.98]"
                      >
                        <BookCover book={book} />
                      </button>

                      <div className="mt-3.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-[16px] leading-snug font-medium text-[#18181B]">
                            <button
                              type="button"
                              onClick={() => onOpenBook(book)}
                              className="text-left hover:underline"
                            >
                              {book.title}
                            </button>
                          </h3>
                          <p className="mt-0.5 truncate text-[13px] text-[#68686E]">
                            {book.author}
                          </p>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#7A7A82] tabular-nums">
                            <span>{progress > 0 ? `${progress}% read` : 'New'}</span>
                            {bookmarks > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Bookmark className="h-3 w-3" />
                                  {bookmarks}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            aria-label={`More options for ${book.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuBookId(menuBookId === book.id ? null : book.id);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-black/[0.06] hover:text-[#18181B]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {menuBookId === book.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="liquid-glass absolute right-0 bottom-9 z-40 w-40 overflow-hidden rounded-2xl p-1.5"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setInfoBook(book);
                                  setMenuBookId(null);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#18181B] hover:bg-black/[0.06]"
                              >
                                <Info className="h-3.5 w-3.5 text-[#52525B]" />
                                <span>Book Info</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteTarget(book);
                                  setMenuBookId(null);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* Library Grid View */
          <section aria-labelledby="library-heading">
            <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2
                  id="library-heading"
                  className="font-display text-[26px] font-semibold tracking-[-0.025em] text-[#18181B]"
                >
                  All Books
                </h2>
                <p className="mt-0.5 text-[13px] text-[#68686E]">
                  {shelfBooks.length} {shelfBooks.length === 1 ? 'book' : 'books'}
                  <span aria-hidden="true"> · </span>
                  Import any local .epub file
                </p>
              </div>

              <div className="flex items-center gap-3">
                <label className="relative flex w-full items-center sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#71717A]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter title or author"
                    aria-label="Filter library"
                    className="h-11 w-full rounded-full border border-black/[0.08] bg-white/75 pr-4 pl-10 text-[14px] text-[#18181B] placeholder:text-[#8E8E95] focus:border-black/25 focus:bg-white focus:outline-none backdrop-blur-md"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-11 items-center gap-2 rounded-full bg-[#18181B] px-5 text-[13px] font-medium text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.97] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                  <span>Import EPUB</span>
                </button>
              </div>
            </div>

            {shelfBooks.length === 0 ? (
              <div className="rounded-[24px] border border-black/[0.06] bg-white/60 px-6 py-16 text-center backdrop-blur-md">
                <p className="font-display text-lg font-medium text-[#18181B]">No matching books</p>
                <p className="mt-1.5 text-sm text-[#68686E]">
                  Try clearing your filter or import a new .epub file from your device.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
                {shelfBooks.map((book) => {
                  const progress = getProgress(book);
                  return (
                    <article key={book.id} className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        aria-label={`Open ${book.title}`}
                        className="w-full text-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 active:scale-[0.98]"
                      >
                        <BookCover book={book} />
                      </button>

                      <div className="mt-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-[15px] font-medium text-[#18181B]">
                            <button
                              type="button"
                              onClick={() => onOpenBook(book)}
                              className="text-left hover:underline"
                            >
                              {book.title}
                            </button>
                          </h3>
                          <p className="truncate text-[12.5px] text-[#68686E]">{book.author}</p>
                        </div>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            aria-label={`Options for ${book.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuBookId(menuBookId === book.id ? null : book.id);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] hover:bg-black/[0.06] hover:text-[#18181B]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                          {menuBookId === book.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="liquid-glass absolute right-0 bottom-9 z-40 w-38 overflow-hidden rounded-2xl p-1.5"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setInfoBook(book);
                                  setMenuBookId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#18181B] hover:bg-black/[0.06]"
                              >
                                <Info className="h-3.5 w-3.5 text-[#52525B]" />
                                <span>Book Info</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteTarget(book);
                                  setMenuBookId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-black/[0.08]">
                          <div
                            className="h-full rounded-full bg-[#18181B]"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#71717A] tabular-nums">{progress}%</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Floating Bottom Liquid Glass Capsule Navigation Bar (shrinks subtly while scrolling) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2"
      >
        <div
          className={`liquid-glass liquid-rim flex items-center gap-1 rounded-full p-1.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            scrolled ? 'scale-[0.92] opacity-92' : 'scale-100 opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => onTabChange('reading-now')}
            aria-current={activeTab === 'reading-now' ? 'page' : undefined}
            className={`flex h-11 items-center gap-2 rounded-full px-5 text-[13px] font-medium transition-all duration-200 whitespace-nowrap ${
              activeTab === 'reading-now'
                ? 'bg-[#18181B] text-white shadow-[0_6px_16px_-4px_rgba(24,24,27,0.4)]'
                : 'text-[#3F3F46] hover:bg-black/[0.05] hover:text-[#18181B]'
            }`}
          >
            <BookOpen className="h-4 w-4" strokeWidth={activeTab === 'reading-now' ? 2.1 : 1.75} />
            <span>Reading Now</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('library')}
            aria-current={activeTab === 'library' ? 'page' : undefined}
            className={`flex h-11 items-center gap-2 rounded-full px-5 text-[13px] font-medium transition-all duration-200 whitespace-nowrap ${
              activeTab === 'library'
                ? 'bg-[#18181B] text-white shadow-[0_6px_16px_-4px_rgba(24,24,27,0.4)]'
                : 'text-[#3F3F46] hover:bg-black/[0.05] hover:text-[#18181B]'
            }`}
          >
            <LibraryIcon className="h-4 w-4" strokeWidth={activeTab === 'library' ? 2.1 : 1.75} />
            <span>Library</span>
          </button>
        </div>
      </nav>

      {/* Book Info Modal */}
      {infoBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          onClick={() => setInfoBook(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="info-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass w-full max-w-lg rounded-[28px] p-6 sm:p-8"
          >
            <div className="flex items-start gap-5">
              <div className="w-24 shrink-0 sm:w-28">
                <BookCover book={infoBook} />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="info-dialog-title"
                  className="font-display text-2xl leading-tight font-semibold text-[#141416]"
                >
                  {infoBook.title}
                </h3>
                <p className="mt-1 text-sm text-[#52525B]">{infoBook.author}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]">
                  {infoBook.year && <span>{infoBook.year}</span>}
                  {infoBook.year && <span aria-hidden="true">·</span>}
                  <span>{infoBook.chapters.length} chapters</span>
                  {infoBook.language && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{infoBook.language}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close book info"
                onClick={() => setInfoBook(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#52525B] hover:bg-black/[0.06]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-5 text-[14.5px] leading-[1.65] text-[#3F3F46]">
              {infoBook.description}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setInfoBook(null)}
                className="h-10 rounded-full px-5 text-sm font-medium text-[#3F3F46] hover:bg-black/[0.06]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const b = infoBook;
                  setInfoBook(null);
                  onOpenBook(b);
                }}
                className="h-10 rounded-full bg-[#18181B] px-6 text-sm font-medium text-white hover:bg-[#27272A]"
              >
                Read Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass w-full max-w-sm rounded-[26px] p-6"
          >
            <h3 id="delete-dialog-title" className="font-display text-xl font-semibold text-[#18181B]">
              Remove “{deleteTarget.title}”?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
              This removes the book and its saved bookmarks from your shelf.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-10 rounded-full px-5 text-sm font-medium text-[#3F3F46] hover:bg-black/[0.06]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteBook(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="h-10 rounded-full bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
