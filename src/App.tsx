import { useCallback, useEffect, useMemo, useState } from 'react';
import { SAMPLE_BOOKS } from './data/sampleBooks';
import type { Book, Bookmark, BookUserState, NavTab, ReaderSettings } from './types/books';
import { parseEpubFile } from './utils/epubParser';
import {
  loadActiveBookId,
  loadBookStates,
  loadImportedBooks,
  loadSettings,
  saveActiveBookId,
  saveBookStates,
  saveImportedBooks,
  saveSettings,
} from './utils/storage';
import { LibraryView } from './components/LibraryView';
import { ReaderView } from './components/ReaderView';
import { AndroidSourceSheet } from './components/AndroidSourceSheet';

export default function App() {
  const [importedBooks, setImportedBooks] = useState<Book[]>(() => loadImportedBooks());
  const [bookStates, setBookStates] = useState<Record<string, BookUserState>>(() =>
    loadBookStates(),
  );
  const [settings, setSettings] = useState<ReaderSettings>(() => loadSettings());
  const [activeBookId, setActiveBookId] = useState<string>(() => loadActiveBookId());
  const [readingBookId, setReadingBookId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('reading-now');
  const [deletedSampleIds, setDeletedSampleIds] = useState<string[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [showAndroidSource, setShowAndroidSource] = useState(false);

  const books = useMemo(() => {
    const samples = SAMPLE_BOOKS.filter((b) => !deletedSampleIds.includes(b.id));
    return [...importedBooks, ...samples];
  }, [deletedSampleIds, importedBooks]);

  const activeBook = useMemo(
    () => books.find((b) => b.id === activeBookId) ?? books[0] ?? SAMPLE_BOOKS[0],
    [activeBookId, books],
  );

  const readingBook = useMemo(
    () => (readingBookId ? books.find((b) => b.id === readingBookId) ?? null : null),
    [books, readingBookId],
  );

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveBookStates(bookStates);
  }, [bookStates]);

  useEffect(() => {
    saveActiveBookId(activeBook.id);
  }, [activeBook.id]);

  useEffect(() => {
    saveImportedBooks(importedBooks);
  }, [importedBooks]);

  const handleOpenBook = useCallback((book: Book) => {
    setActiveBookId(book.id);
    setReadingBookId(book.id);
    setImportError(null);
  }, []);

  const handleImportEpub = useCallback(async (file: File) => {
    setImportError(null);
    try {
      const parsed = await parseEpubFile(file);
      setImportedBooks((prev) => [parsed, ...prev]);
      setActiveBookId(parsed.id);
      setReadingBookId(parsed.id);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Unable to parse that EPUB file. Please check the file format.',
      );
    }
  }, []);

  const handleDeleteBook = useCallback(
    (bookId: string) => {
      if (bookId.startsWith('epub-')) {
        setImportedBooks((prev) => prev.filter((b) => b.id !== bookId));
      } else {
        setDeletedSampleIds((prev) => [...prev, bookId]);
      }
      setBookStates((prev) => {
        const copy = { ...prev };
        delete copy[bookId];
        return copy;
      });
      if (readingBookId === bookId) setReadingBookId(null);
    },
    [readingBookId],
  );

  const handleUpdatePosition = useCallback((chapterIndex: number, characterOffset: number) => {
    if (!readingBookId) return;
    setBookStates((prev) => {
      const existing = prev[readingBookId] ?? {
        position: { chapterIndex: 0, characterOffset: 0, updatedAt: Date.now() },
        bookmarks: [],
      };
      return {
        ...prev,
        [readingBookId]: {
          ...existing,
          position: { chapterIndex, characterOffset, updatedAt: Date.now() },
        },
      };
    });
  }, [readingBookId]);

  const handleToggleBookmark = useCallback(
    (payload: Omit<Bookmark, 'id' | 'createdAt'>) => {
      if (!readingBookId) return;
      const newBookmark: Bookmark = {
        ...payload,
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setBookStates((prev) => {
        const existing = prev[readingBookId] ?? {
          position: { chapterIndex: 0, characterOffset: 0, updatedAt: Date.now() },
          bookmarks: [],
        };
        return {
          ...prev,
          [readingBookId]: {
            ...existing,
            bookmarks: [newBookmark, ...existing.bookmarks],
          },
        };
      });
    },
    [readingBookId],
  );

  const handleDeleteBookmark = useCallback(
    (bookmarkId: string) => {
      if (!readingBookId) return;
      setBookStates((prev) => {
        const existing = prev[readingBookId];
        if (!existing) return prev;
        return {
          ...prev,
          [readingBookId]: {
            ...existing,
            bookmarks: existing.bookmarks.filter((b) => b.id !== bookmarkId),
          },
        };
      });
    },
    [readingBookId],
  );

  const readingState = readingBook ? bookStates[readingBook.id] : undefined;

  return (
    <>
      <LibraryView
        books={books}
        activeBook={activeBook}
        bookStates={bookStates}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenBook={handleOpenBook}
        onImportEpub={handleImportEpub}
        onDeleteBook={handleDeleteBook}
        onOpenAndroidSource={() => setShowAndroidSource(true)}
        importError={importError}
        onClearImportError={() => setImportError(null)}
      />

      {readingBook && (
        <ReaderView
          book={readingBook}
          initialChapterIndex={readingState?.position.chapterIndex ?? 0}
          initialCharOffset={readingState?.position.characterOffset ?? 0}
          bookmarks={readingState?.bookmarks ?? []}
          settings={settings}
          onUpdateSettings={setSettings}
          onUpdatePosition={handleUpdatePosition}
          onToggleBookmark={handleToggleBookmark}
          onDeleteBookmark={handleDeleteBookmark}
          onClose={() => setReadingBookId(null)}
        />
      )}

      {showAndroidSource && <AndroidSourceSheet onClose={() => setShowAndroidSource(false)} />}
    </>
  );
}
