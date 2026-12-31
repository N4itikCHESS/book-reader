import type { ReaderPage, ReaderThemeSpec, TextRun } from '../types/books';

interface PageContentProps {
  page: ReaderPage;
  theme: ReaderThemeSpec;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  /** Subtle low-contrast bleed-through rendering for backside of curling sheet. */
  isBackside?: boolean;
}

function renderRuns(runs: TextRun[]) {
  return runs.map((run, idx) => {
    const className =
      run.style === 'bold-italic'
        ? 'font-semibold italic'
        : run.style === 'bold'
          ? 'font-semibold'
          : run.style === 'italic'
            ? 'italic'
            : '';
    return (
      <span key={idx} className={className}>
        {run.text}
      </span>
    );
  });
}

export function PageContent({
  page,
  theme,
  fontFamily,
  fontSize,
  lineHeight,
  isBackside = false,
}: PageContentProps) {
  return (
    <div
      className="h-full w-full overflow-hidden select-none"
      style={{
        fontFamily,
        fontSize: `${fontSize}px`,
        lineHeight,
        color: theme.text,
        opacity: isBackside ? 0.14 : 1,
        filter: isBackside ? 'blur(0.4px)' : undefined,
      }}
    >
      <div className="flex flex-col">
        {page.slices.map((slice, idx) => {
          const { block, runs, isContinuation } = slice;

          if (block.type === 'scene-break') {
            return (
              <div
                key={idx}
                className="my-5 text-center text-sm tracking-[0.45em]"
                style={{ color: theme.muted }}
                aria-hidden="true"
              >
                {runs.map((r) => r.text).join('')}
              </div>
            );
          }

          if (block.type === 'heading') {
            return (
              <h2
                key={idx}
                className="mb-5 font-display font-semibold tracking-[-0.02em] text-balance"
                style={{
                  fontSize: `${Math.round(fontSize * 1.48)}px`,
                  lineHeight: 1.18,
                  color: theme.text,
                }}
              >
                {renderRuns(runs)}
              </h2>
            );
          }

          if (block.type === 'subheading') {
            return (
              <h3
                key={idx}
                className="mt-2 mb-3 font-semibold tracking-[-0.01em]"
                style={{
                  fontSize: `${Math.round(fontSize * 1.14)}px`,
                  lineHeight: 1.3,
                  color: theme.text,
                }}
              >
                {renderRuns(runs)}
              </h3>
            );
          }

          if (block.type === 'blockquote') {
            return (
              <blockquote
                key={idx}
                className="my-3 px-5 py-2 italic"
                style={{
                  color: theme.isDark ? 'rgba(230,228,223,0.88)' : 'rgba(27,27,30,0.82)',
                }}
              >
                {renderRuns(runs)}
              </blockquote>
            );
          }

          const prevSlice = idx > 0 ? page.slices[idx - 1] : null;
          const isFirstAfterHeading =
            !isContinuation && (!prevSlice || prevSlice.block.type === 'heading' || prevSlice.block.type === 'scene-break');

          return (
            <p
              key={idx}
              className="mb-3.5 whitespace-pre-line"
              style={{
                textAlign: 'left',
                textIndent: isFirstAfterHeading || isContinuation ? '0em' : '1.15em',
                hyphens: 'auto',
              }}
            >
              {renderRuns(runs)}
            </p>
          );
        })}
      </div>
    </div>
  );
}
