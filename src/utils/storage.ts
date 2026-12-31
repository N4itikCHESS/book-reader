import type { Book, BookUserState, ReaderSettings } from '../types/books';

const STORAGE_KEY_SETTINGS = 'books_reader_settings_v1';
const STORAGE_KEY_STATES = 'books_user_states_v1';
const STORAGE_KEY_ACTIVE = 'books_active_book_id_v1';
const STORAGE_KEY_IMPORTED = 'books_imported_library_v1';

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'original',
  font: 'source-serif',
  fontSize: 19,
  lineHeight: 1.68,
  pageMode: 'curl',
};

export function loadSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<ReaderSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadBookStates(): Record<string, BookUserState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATES);
    if (!raw) {
      return {
        'pride-and-prejudice': {
          position: { chapterIndex: 0, characterOffset: 0, updatedAt: Date.now() - 3600_000 },
          bookmarks: [],
        },
      };
    }
    return JSON.parse(raw) as Record<string, BookUserState>;
  } catch {
    return {};
  }
}

export function saveBookStates(states: Record<string, BookUserState>): void {
  try {
    localStorage.setItem(STORAGE_KEY_STATES, JSON.stringify(states));
  } catch {
    // Ignore quota errors
  }
}

export function loadActiveBookId(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_ACTIVE) || 'pride-and-prejudice';
  } catch {
    return 'pride-and-prejudice';
  }
}

export function saveActiveBookId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE, id);
  } catch {
    // Ignore quota errors
  }
}

export function loadImportedBooks(): Book[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_IMPORTED);
    if (!raw) return [];
    return JSON.parse(raw) as Book[];
  } catch {
    return [];
  }
}

export function saveImportedBooks(books: Book[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_IMPORTED, JSON.stringify(books));
  } catch {
    // Large embedded cover images may exceed localStorage quota; omit gracefully
  }
}
