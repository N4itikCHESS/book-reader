export interface CurlMetrics {
  /** Normalized fold line X in [0..1] across page width (0 = fully turned left, 1 = flat right). */
  foldX: number;
  /** Cylinder radius normalized to page width. */
  radius: number;
  /** Vertical curl height intensity [0..1] for shadow spread and specular highlight. */
  liftIntensity: number;
  /** Soft drop shadow width in pixels cast onto the underlying next page. */
  shadowSpreadPx: number;
  /** Shadow opacity [0..0.42]. */
  shadowOpacity: number;
  /** Specular fold highlight peak opacity [0..0.55]. */
  specularOpacity: number;
  /** Effective curl flap width as percentage of page width [0..100]. */
  flapWidthPct: number;
  /** Subtle diagonal tilt in degrees driven by vertical drag offset. */
  tiltDeg: number;
}

/**
 * Computes optical and geometric parameters for the cylindrical 3D page-curl engine
 * given normalized turn progress `progress` in [0..1] (0 = flat current page, 1 = fully flipped).
 */
export function computeCurlMetrics(
  progress: number,
  pageWidthPx: number,
  dragOffsetYNorm = 0,
): CurlMetrics {
  const p = Math.max(0, Math.min(1, progress));
  // Smooth arch peaking at midpoint (p = 0.5) where page curl stands highest
  const arch = Math.sin(p * Math.PI);
  const foldX = 1 - p;
  const radius = 0.055 + 0.085 * arch;
  const flapWidthPct = Math.min(54, Math.max(0, Math.sin(p * Math.PI * 0.92) * 52 + (1 - foldX) * 8));
  const shadowSpreadPx = Math.round(14 + arch * Math.min(68, pageWidthPx * 0.14));
  const shadowOpacity = Number((0.06 + arch * 0.34).toFixed(3));
  const specularOpacity = Number((arch * 0.52).toFixed(3));
  const clampedY = Math.max(-1, Math.min(1, dragOffsetYNorm));
  const tiltDeg = Number((clampedY * arch * 5.2).toFixed(2));

  return {
    foldX,
    radius,
    liftIntensity: Number(arch.toFixed(3)),
    shadowSpreadPx,
    shadowOpacity,
    specularOpacity,
    flapWidthPct: Number(flapWidthPct.toFixed(2)),
    tiltDeg,
  };
}

/**
 * Determines whether a released drag gesture should commit the page turn or spring back,
 * combining position threshold and horizontal flick velocity (px/ms).
 */
export function shouldCommitTurn(
  progress: number,
  velocityX: number,
  direction: 'next' | 'prev',
): boolean {
  const p = Math.max(0, Math.min(1, progress));
  // Negative velocity moves left (next page); positive moves right (previous page)
  const directionalVel = direction === 'next' ? -velocityX : velocityX;
  if (directionalVel > 0.32) return true;
  if (directionalVel < -0.32) return false;
  return p > 0.36;
}
