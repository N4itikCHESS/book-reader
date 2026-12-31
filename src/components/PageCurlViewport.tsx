import { useCallback, useEffect, useRef, useState } from 'react';
import type { PageMode, ReaderPage, ReaderThemeSpec } from '../types/books';
import { computeCurlMetrics, shouldCommitTurn } from '../utils/pageCurlMath';
import { PageContent } from './PageContent';

interface PageCurlViewportProps {
  pages: ReaderPage[];
  pageIndex: number;
  theme: ReaderThemeSpec;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  horizontalPadding: number;
  verticalPadding: number;
  pageMode: PageMode;
  onChangePage: (nextIndex: number) => void;
  onToggleHud: () => void;
  onSizeMeasured: (width: number, height: number) => void;
}

interface ActiveTurn {
  direction: 'next' | 'prev';
  targetIndex: number;
  progress: number; // 0 = flat, 1 = fully flipped
  dragYNorm: number; // -1..1 subtle conical tilt from vertical drag offset
}

/**
 * Interactive 3D cylindrical page-curl & slide engine.
 * - True 1:1 pointer drag tracking horizontally/diagonally from edges.
 * - Backside of curling sheet displays softly mirrored low-contrast ink bleed-through.
 * - Cast shadow onto underlying page responds smoothly to curl height.
 * - Specular highlight ridge tracks the curved paper fold.
 * - Velocity-aware spring release physics with zero snapping or jitter.
 * - Tap left/right 25% triggers curved arc flip; center 50% toggles reader HUD.
 */
export function PageCurlViewport({
  pages,
  pageIndex,
  theme,
  fontFamily,
  fontSize,
  lineHeight,
  horizontalPadding,
  verticalPadding,
  pageMode,
  onChangePage,
  onToggleHud,
  onSizeMeasured,
}: PageCurlViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 720, height: 640 });
  const [activeTurn, setActiveTurn] = useState<ActiveTurn | null>(null);

  const animRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    direction: 'next' | 'prev' | null;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    direction: null,
    moved: false,
  });

  // Measure reading viewport reliably
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const report = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 120 && rect.height > 120) {
        setSize({ width: rect.width, height: rect.height });
        onSizeMeasured(rect.width, rect.height);
      }
    };
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onSizeMeasured]);

  const stopAnim = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  useEffect(() => () => stopAnim(), [stopAnim]);

  const animateTurn = useCallback(
    (
      direction: 'next' | 'prev',
      targetIndex: number,
      fromProgress: number,
      toProgress: number,
      dragYNorm: number,
      durationMs: number,
      commit: boolean,
    ) => {
      stopAnim();
      const startTime = performance.now();
      const step = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        // Smooth critically damped ease-out cubic spring curve
        const eased = 1 - Math.pow(1 - rawT, 3.2);
        const progress = fromProgress + (toProgress - fromProgress) * eased;
        setActiveTurn({ direction, targetIndex, progress, dragYNorm: dragYNorm * (1 - rawT * 0.65) });
        if (rawT < 1) {
          animRef.current = requestAnimationFrame(step);
        } else {
          animRef.current = null;
          setActiveTurn(null);
          if (commit) {
            onChangePage(targetIndex);
          }
        }
      };
      animRef.current = requestAnimationFrame(step);
    },
    [onChangePage, stopAnim],
  );

  const triggerFlip = useCallback(
    (direction: 'next' | 'prev') => {
      if (activeTurn) return;
      const targetIndex = direction === 'next' ? pageIndex + 1 : pageIndex - 1;
      if (targetIndex < 0 || targetIndex >= pages.length) return;
      // Gentle subtle haptic on supported mobile hardware
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(6);
        } catch {
          // ignore
        }
      }
      animateTurn(direction, targetIndex, 0, 1, direction === 'next' ? 0.25 : -0.18, 460, true);
    },
    [activeTurn, animateTurn, pageIndex, pages.length],
  );

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        triggerFlip('next');
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        triggerFlip('prev');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerFlip]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || animRef.current !== null) return;
    stopAnim();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      direction: null,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    d.velocityX = (e.clientX - d.lastX) / dt;
    d.lastX = e.clientX;
    d.lastTime = now;

    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    d.moved = true;

    const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev';
    const targetIndex = dir === 'next' ? pageIndex + 1 : pageIndex - 1;
    if (targetIndex < 0 || targetIndex >= pages.length) {
      setActiveTurn(null);
      return;
    }

    d.direction = dir;
    const rawProgress = Math.abs(dx) / Math.max(240, size.width * 0.82);
    const clampedProgress = Math.max(0, Math.min(0.995, rawProgress));
    const dragYNorm = Math.max(-1, Math.min(1, dy / Math.max(180, size.height * 0.45)));

    setActiveTurn({
      direction: dir,
      targetIndex,
      progress: clampedProgress,
      dragYNorm,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;

    if (!d.moved) {
      // Tap zone logic: left 25% = prev, right 25% = next, center 50% = toggle HUD
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (relX < 0.25) {
        triggerFlip('prev');
      } else if (relX > 0.75) {
        triggerFlip('next');
      } else {
        onToggleHud();
      }
      return;
    }

    if (activeTurn && d.direction) {
      const commit = shouldCommitTurn(activeTurn.progress, d.velocityX, d.direction);
      const target = commit ? 1 : 0;
      const dist = Math.abs(target - activeTurn.progress);
      const duration = Math.max(190, Math.min(440, Math.round(dist * 420)));
      animateTurn(
        activeTurn.direction,
        activeTurn.targetIndex,
        activeTurn.progress,
        target,
        activeTurn.dragYNorm,
        duration,
        commit,
      );
    } else {
      setActiveTurn(null);
    }
  };

  const currentPage = pages[Math.max(0, Math.min(pageIndex, pages.length - 1))];
  const turnPage = activeTurn ? pages[activeTurn.targetIndex] : null;
  const pagePaddingStyle = {
    paddingLeft: `${horizontalPadding}px`,
    paddingRight: `${horizontalPadding}px`,
    paddingTop: `${verticalPadding}px`,
    paddingBottom: `${verticalPadding}px`,
  };

  if (!currentPage) return null;

  // Determine foreground & background layers during active page turn
  const isNextTurn = activeTurn?.direction === 'next';
  const curlProgress = activeTurn ? activeTurn.progress : 0;
  const curlMetrics = activeTurn
    ? computeCurlMetrics(
        isNextTurn ? curlProgress : 1 - curlProgress,
        size.width,
        activeTurn.dragYNorm,
      )
    : null;

  // In 'next' turn: current page peels left revealing next page underneath.
  // In 'prev' turn: previous page curls back in from left over current page.
  const basePage = activeTurn ? (isNextTurn ? turnPage! : currentPage) : currentPage;
  const peelingPage = activeTurn ? (isNextTurn ? currentPage : turnPage!) : currentPage;

  const foldPct = curlMetrics ? curlMetrics.foldX * 100 : 100;

  return (
    <div
      ref={containerRef}
      data-testid="reader-page-viewport"
      data-page-index={pageIndex}
      className="relative h-full w-full touch-none overflow-hidden select-none"
      style={{ backgroundColor: theme.bg }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Underlying stationary page */}
      <div
        className="absolute inset-0"
        style={{ backgroundColor: theme.bg, ...pagePaddingStyle }}
      >
        <PageContent
          page={basePage}
          theme={theme}
          fontFamily={fontFamily}
          fontSize={fontSize}
          lineHeight={lineHeight}
        />
      </div>

      {/* Mode: Slide */}
      {activeTurn && pageMode === 'slide' && (
        <>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: theme.bg,
              transform: isNextTurn
                ? `translate3d(${-activeTurn.progress * 100}%, 0, 0)`
                : `translate3d(${-(1 - activeTurn.progress) * 100}%, 0, 0)`,
              boxShadow: theme.isDark
                ? '16px 0 40px rgba(0, 0, 0, 0.72)'
                : '16px 0 38px rgba(0, 0, 0, 0.16)',
              ...pagePaddingStyle,
            }}
          >
            <PageContent
              page={peelingPage}
              theme={theme}
              fontFamily={fontFamily}
              fontSize={fontSize}
              lineHeight={lineHeight}
            />
          </div>
        </>
      )}

      {/* Mode: 3D Conical/Cylindrical Page Curl */}
      {activeTurn && pageMode === 'curl' && curlMetrics && (
        <>
          {/* Dynamic cast shadow projected onto the underlying next page */}
          <div
            className="pointer-events-none absolute inset-y-0"
            style={{
              left: `${foldPct}%`,
              width: `${curlMetrics.shadowSpreadPx}px`,
              background: theme.isDark
                ? `linear-gradient(90deg, rgba(0,0,0,${Math.min(0.75, curlMetrics.shadowOpacity * 1.8)}) 0%, rgba(0,0,0,${curlMetrics.shadowOpacity * 0.45}) 45%, transparent 100%)`
                : `linear-gradient(90deg, rgba(20,16,12,${curlMetrics.shadowOpacity}) 0%, rgba(20,16,12,${curlMetrics.shadowOpacity * 0.34}) 42%, transparent 100%)`,
              opacity: curlMetrics.liftIntensity > 0.01 ? 1 : 0,
            }}
          />

          {/* Front side of the curling page clipped smoothly along fold line */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: theme.bg,
              clipPath: `inset(0 ${Math.max(0, 100 - foldPct)}% 0 0)`,
              ...pagePaddingStyle,
            }}
          >
            <PageContent
              page={peelingPage}
              theme={theme}
              fontFamily={fontFamily}
              fontSize={fontSize}
              lineHeight={lineHeight}
            />
            {/* Ambient subtle crease darkening approaching the fold line */}
            <div
              className="pointer-events-none absolute inset-y-0"
              style={{
                left: `${Math.max(0, foldPct - 9)}%`,
                width: '9%',
                background: theme.isDark
                  ? `linear-gradient(90deg, transparent 0%, rgba(0,0,0,${curlMetrics.liftIntensity * 0.38}) 100%)`
                  : `linear-gradient(90deg, transparent 0%, rgba(30,24,18,${curlMetrics.liftIntensity * 0.14}) 100%)`,
              }}
            />
          </div>

          {/* Curled paper backside flap: softly mirrored bleed-through, warm paper shading & specular fold ridge */}
          {curlMetrics.flapWidthPct > 0.6 && (
            <div
              className="pointer-events-none absolute inset-y-0 overflow-hidden"
              style={{
                left: `${Math.max(0, foldPct - curlMetrics.flapWidthPct)}%`,
                width: `${curlMetrics.flapWidthPct}%`,
                transformOrigin: 'right center',
                transform: `perspective(1200px) rotateY(${(curlMetrics.liftIntensity * 7).toFixed(2)}deg) rotateZ(${curlMetrics.tiltDeg}deg)`,
                background: theme.isDark
                  ? `linear-gradient(90deg, #101012 0%, ${theme.backsideBg} 28%, #26262c 66%, #141418 100%)`
                  : `linear-gradient(90deg, ${theme.pageEdge} 0%, ${theme.backsideBg} 30%, #ffffff 68%, ${theme.pageEdge} 100%)`,
                boxShadow: theme.isDark
                  ? `-12px 0 36px rgba(0,0,0,0.75), 4px 0 14px rgba(0,0,0,0.5)`
                  : `-14px 0 34px -4px rgba(20,16,12,${0.12 + curlMetrics.liftIntensity * 0.18}), 2px 0 10px rgba(20,16,12,0.08)`,
                borderLeft: theme.isDark
                  ? '1px solid rgba(255,255,255,0.08)'
                  : '1px solid rgba(24,20,14,0.08)',
              }}
            >
              {/* Mirrored low-contrast ink bleed-through from the curled page */}
              <div
                className="absolute inset-y-0 right-0"
                style={{
                  width: `${size.width}px`,
                  transform: 'scaleX(-1)',
                  ...pagePaddingStyle,
                }}
              >
                <PageContent
                  page={peelingPage}
                  theme={theme}
                  fontFamily={fontFamily}
                  fontSize={fontSize}
                  lineHeight={lineHeight}
                  isBackside
                />
              </div>

              {/* Specular cylindrical ridge highlight along the curved paper fold */}
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-[38%]"
                style={{
                  background: theme.isDark
                    ? `linear-gradient(90deg, transparent 0%, rgba(255,255,255,${curlMetrics.specularOpacity * 0.24}) 58%, rgba(0,0,0,0.32) 100%)`
                    : `linear-gradient(90deg, transparent 0%, rgba(255,255,255,${curlMetrics.specularOpacity}) 56%, rgba(45,35,24,0.09) 100%)`,
                }}
              />
            </div>
          )}
        </>
      )}

      {/* Subtle accessible corner flip buttons for screen readers & pointer hover affordance */}
      <button
        type="button"
        aria-label="Previous page"
        disabled={pageIndex <= 0}
        onClick={(e) => {
          e.stopPropagation();
          triggerFlip('prev');
        }}
        className="sr-only"
      >
        Previous page
      </button>
      <button
        type="button"
        aria-label="Next page"
        disabled={pageIndex >= pages.length - 1}
        onClick={(e) => {
          e.stopPropagation();
          triggerFlip('next');
        }}
        className="sr-only"
      >
        Next page
      </button>
    </div>
  );
}
