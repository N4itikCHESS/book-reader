import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { Book } from '../types/books';

interface BookCoverProps {
  book: Book;
  className?: string;
  showTitleOverlay?: boolean;
  priority?: boolean;
}

/**
 * Squircle book cover with realistic spine crease, subtle rim highlight,
 * soft contact shadow, and resilient typographic fallback if image fails.
 */
export function BookCover({
  book,
  className = '',
  showTitleOverlay = false,
  priority = false,
}: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showFallback = !book.coverUrl || imgFailed;
  const scale = book.coverScale ?? 1;

  return (
    <div
      className={`relative aspect-[3/4] overflow-hidden rounded-[12px] book-cover-frame select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, rgba(${book.ambientColor}, 0.92) 0%, rgba(28, 30, 34, 0.96) 100%)`,
      }}
    >
      {!showFallback ? (
        <img
          src={book.coverUrl}
          alt={`Cover of ${book.title} by ${book.author}`}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={scale !== 1 ? { transform: `scale(${scale})` } : undefined}
        />
      ) : (
        <div className="flex h-full w-full flex-col justify-between p-4 text-white/95">
          <div className="flex items-center justify-between">
            <BookOpen className="h-4 w-4 opacity-60" strokeWidth={1.5} />
            {book.year && <span className="text-[11px] opacity-65 tabular-nums">{book.year}</span>}
          </div>
          <div>
            <p className="font-display text-base leading-tight font-semibold tracking-tight">
              {book.title}
            </p>
            <p className="mt-1.5 text-[11px] text-white/75">{book.author}</p>
          </div>
        </div>
      )}

      {/* Subtle optional editorial title scrim for covers with pure fine-art imagery */}
      {showTitleOverlay && !showFallback && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/32 to-transparent px-3.5 pt-10 pb-3 text-white">
          <p className="font-display text-[13px] leading-snug font-medium tracking-tight text-balance">
            {book.title}
          </p>
          <p className="mt-0.5 text-[10.5px] text-white/78 truncate">{book.author}</p>
        </div>
      )}

      {/* Subtle physical bookbinding spine crease & gloss sheen */}
      <div className="pointer-events-none absolute inset-0 book-spine-crease" />
      <div className="pointer-events-none absolute inset-0 rounded-[12px] ring-1 ring-inset ring-white/25" />
    </div>
  );
}
