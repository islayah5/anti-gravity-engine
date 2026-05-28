/**
 * @module scroll-camera
 *
 * Scroll-driven camera rig that follows a CatmullRomCurve3 path.
 * Position is interpolated by normalised scroll progress (0 → 1) with LERP
 * smoothing so the camera never snaps discontinuously.
 *
 * @example
 * ```tsx
 * import { ScrollCamera } from '@ag/scene';
 * import { Vector3 } from 'three';
 *
 * const path = [
 *   new Vector3(0, 2, 10),
 *   new Vector3(5, 3, 5),
 *   new Vector3(0, 4, 0),
 *   new Vector3(-5, 3, -5),
 * ];
 *
 * <ScrollCamera path={path} lookAt="forward" scrollLength={300} />
 * ```
 */

import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CatmullRomCurve3, Vector3, MathUtils } from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScrollCameraProps {
  /** Ordered control points defining the spline path. */
  path: Vector3[];
  /**
   * Where the camera looks.
   * - `'forward'` — look at the next point along the curve
   * - A `Vector3` — always look at a fixed world-space target
   */
  lookAt?: Vector3 | 'forward';
  /** Total scroll distance (in `vh` units) that maps to full 0→1 traversal. Default `300`. */
  scrollLength?: number;
  /** LERP factor applied each frame for smooth interpolation. Default `0.08`. */
  lerpFactor?: number;
  /** Whether the camera rig is currently active. Default `true`. */
  enabled?: boolean;
  /** Curve tension (0 = Catmull-Rom default, 0.5 = centripetal). Default `0.5`. */
  tension?: number;
  /** Look-ahead offset on the curve (0-1) used when `lookAt='forward'`. Default `0.01`. */
  lookAheadOffset?: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Reads normalised scroll progress (0→1) from the window, clamped.
 * The `scrollLength` is expressed in `vh` so we convert to pixels.
 */
function getScrollProgress(scrollLengthVh: number): number {
  if (typeof window === 'undefined') return 0;

  const scrollLengthPx = (scrollLengthVh / 100) * window.innerHeight;
  const maxScroll = Math.max(1, scrollLengthPx - window.innerHeight);
  return MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Scroll-driven camera that smoothly follows a Catmull-Rom spline.
 *
 * Attach to the R3F tree inside `<SceneProvider>`.
 * The component sets `camera.position` and `camera.lookAt` each frame via
 * LERP — never a hard set — to keep motion buttery even at low frame rates.
 */
export function ScrollCamera({
  path,
  lookAt = 'forward',
  scrollLength = 300,
  lerpFactor = 0.08,
  enabled = true,
  tension = 0.5,
  lookAheadOffset = 0.01,
}: ScrollCameraProps) {
  const { camera } = useThree();

  // Build curve from control points (memoised to avoid re-alloc).
  const curve = useMemo(() => {
    const c = new CatmullRomCurve3(path, false, 'catmullrom', tension);
    return c;
  }, [path, tension]);

  // Persistent mutable refs so we avoid GC pressure every frame.
  const currentPos = useRef(new Vector3());
  const currentLookAt = useRef(new Vector3());
  const targetPos = useRef(new Vector3());
  const targetLookAt = useRef(new Vector3());
  const initialised = useRef(false);

  // Seed the camera at the start of the curve on mount.
  useEffect(() => {
    if (!enabled) return;
    const start = curve.getPointAt(0);
    currentPos.current.copy(start);
    camera.position.copy(start);
    initialised.current = true;
  }, [curve, camera, enabled]);

  // Per-frame update.
  useFrame((_state, delta) => {
    if (!enabled || !initialised.current) return;

    const t = getScrollProgress(scrollLength);

    // Target position on the curve.
    curve.getPointAt(t, targetPos.current);

    // LERP position — framerate-independent via `delta`.
    const alpha = 1 - Math.pow(1 - lerpFactor, delta * 60);
    currentPos.current.lerp(targetPos.current, alpha);
    camera.position.copy(currentPos.current);

    // Determine look-at target.
    if (lookAt === 'forward') {
      const lookT = Math.min(t + lookAheadOffset, 1);
      curve.getPointAt(lookT, targetLookAt.current);
    } else {
      targetLookAt.current.copy(lookAt);
    }

    currentLookAt.current.lerp(targetLookAt.current, alpha);
    camera.lookAt(currentLookAt.current);
  });

  return null;
}

export default ScrollCamera;
