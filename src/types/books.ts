export type TextRunStyle = 'normal' | 'bold' | 'italic' | 'bold-italic';

export interface TextRun {
  text: string;
  style?: TextRunStyle;
}

export type BlockType = 'heading' | 'subheading' | 'paragraph' | 'blockquote' | 'scene-break';

export interface ContentBlock {
  type: BlockType;
  runs: TextRun[];
  /** Starting character offset of this block within the chapter plain text. */
  startOffset: number;
  /** Length of plain text in this block. */
  charLength: number;
}

export interface Chapter {
  id: string;
  title: string;
  blocks: ContentBlock[];
  totalChars: number;
  href?: string;
}

export interface TocItem {
  title: string;
  chapterIndex: number;
  href?: string;
}

export interface Bookmark {
  id: string;
  chapterIndex: number;
  characterOffset: number;
  chapterTitle: string;
  snippet: string;
  createdAt: number;
}

export interface ReadingPosition {
  chapterIndex: number;
  characterOffset: number;
  updatedAt: number;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  subtitle?: string;
  description: string;
  year?: string;
  language?: string;
  publisher?: string;
  coverUrl: string;
  /** Subtle scale tweak for photography covers with a paper border margin. */
  coverScale?: number;
  /** Dominant warm/cool ambient RGB tint sampled from the cover art. */
  ambientColor: string;
  chapters: Chapter[];
  toc: TocItem[];
  isImported?: boolean;
  addedAt: number;
}

export type ReaderThemeId = 'original' | 'quiet' | 'calm' | 'midnight';
export type ReaderFontId = 'fraunces' | 'source-serif' | 'jakarta';
export type PageMode = 'curl' | 'slide';

export interface ReaderSettings {
  theme: ReaderThemeId;
  font: ReaderFontId;
  fontSize: number; // 15..28 px
  lineHeight: number; // 1.4..2.0
  pageMode: PageMode;
}

export interface ReaderThemeSpec {
  id: ReaderThemeId;
  label: string;
  bg: string;
  pageEdge: string;
  backsideBg: string;
  text: string;
  muted: string;
  divider: string;
  accent: string;
  glassClass: string;
  isDark: boolean;
}

export const READER_THEMES: Record<ReaderThemeId, ReaderThemeSpec> = {
  original: {
    id: 'original',
    label: 'Original',
    bg: '#FCFCFA',
    pageEdge: '#EFEDE8',
    backsideBg: '#F4F1EA',
    text: '#1B1B1E',
    muted: '#6D6D73',
    divider: 'rgba(24, 24, 27, 0.08)',
    accent: '#18181B',
    glassClass: 'liquid-glass',
    isDark: false,
  },
  quiet: {
    id: 'quiet',
    label: 'Quiet',
    bg: '#F4ECDC',
    pageEdge: '#E6DBC5',
    backsideBg: '#EBE1CE',
    text: '#382B1D',
    muted: '#7B6750',
    divider: 'rgba(56, 43, 29, 0.12)',
    accent: '#6B4C2A',
    glassClass: 'liquid-glass-warm',
    isDark: false,
  },
  calm: {
    id: 'calm',
    label: 'Calm',
    bg: '#DFE3E8',
    pageEdge: '#CFD5DC',
    backsideBg: '#D4D9E0',
    text: '#222831',
    muted: '#596370',
    divider: 'rgba(34, 40, 49, 0.12)',
    accent: '#2D4159',
    glassClass: 'liquid-glass-calm',
    isDark: false,
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    bg: '#0E0E10',
    pageEdge: '#1C1C20',
    backsideBg: '#17171A',
    text: '#E6E4DF',
    muted: '#8E8E96',
    divider: 'rgba(255, 255, 255, 0.1)',
    accent: '#E6E4DF',
    glassClass: 'liquid-glass-dark',
    isDark: true,
  },
};

export interface ReaderFontSpec {
  id: ReaderFontId;
  label: string;
  sample: string;
  cssFamily: string;
}

export const READER_FONTS: Record<ReaderFontId, ReaderFontSpec> = {
  fraunces: {
    id: 'fraunces',
    label: 'Classic',
    sample: 'Aa',
    cssFamily: '"Fraunces", Georgia, serif',
  },
  'source-serif': {
    id: 'source-serif',
    label: 'Book',
    sample: 'Aa',
    cssFamily: '"Source Serif 4", Georgia, serif',
  },
  jakarta: {
    id: 'jakarta',
    label: 'Sans',
    sample: 'Aa',
    cssFamily: '"Plus Jakarta Sans", -apple-system, sans-serif',
  },
};

export interface BookUserState {
  position: ReadingPosition;
  bookmarks: Bookmark[];
}

export interface PaginatedSlice {
  block: ContentBlock;
  /** Sliced plain text runs for this page fragment. */
  runs: TextRun[];
  /** True if this fragment continues a paragraph started on the previous page. */
  isContinuation: boolean;
  startOffset: number;
  endOffset: number;
}

export interface ReaderPage {
  chapterIndex: number;
  chapterTitle: string;
  pageInChapter: number;
  totalPagesInChapter: number;
  globalPageIndex: number;
  startOffset: number;
  endOffset: number;
  slices: PaginatedSlice[];
}

export type NavTab = 'reading-now' | 'library';
