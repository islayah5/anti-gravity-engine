/**
 * @module cinematic-camera
 *
 * Keyframe-able camera rig designed for Theatre.js integration.
 * Exposes `position`, `rotation`, and `fov` as Theatre.js sequence tracks
 * so the camera can be driven by timeline playback **or** scroll progress.
 *
 * When Theatre.js is not installed the component falls back to a static
 * camera at the initial position — no runtime crash.
 *
 * @example
 * ```tsx
 * import { CinematicCamera } from '@ag/scene';
 *
 * <CinematicCamera
 *   sheetId="hero-sequence"
 *   objectKey="MainCamera"
 *   initialPosition={[0, 5, 10]}
 *   initialFov={50}
 * />
 * ```
 */

import { useRef, useEffect, useMemo, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import { Vector3, Euler, MathUtils, type PerspectiveCamera as PerspectiveCameraType } from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single camera keyframe snapshot. */
export interface CameraKeyframe {
  /** Time on the sequence (seconds). */
  time: number;
  position: [x: number, y: number, z: number];
  rotation: [x: number, y: number, z: number];
  fov: number;
}

export interface CinematicCameraProps {
  /**
   * Theatre.js sheet identifier. If Theatre.js is installed and a project is
   * loaded the component will bind to `sheet(sheetId).object(objectKey)`.
   */
  sheetId?: string;
  /** Theatre.js object key within the sheet. Default `'Camera'`. */
  objectKey?: string;
  /** Starting position if Theatre.js is unavailable. Default `[0,5,10]`. */
  initialPosition?: [number, number, number];
  /** Starting rotation (Euler degrees). Default `[0,0,0]`. */
  initialRotation?: [number, number, number];
  /** Starting FOV. Default `50`. */
  initialFov?: number;
  /** Static keyframes (used when Theatre.js is absent). */
  keyframes?: CameraKeyframe[];
  /** Normalised progress (0→1) when driven by scroll instead of timeline. */
  progress?: number;
  /** LERP smoothing factor per frame. Default `0.1`. */
  lerpFactor?: number;
  /** Whether this camera is the active (default) camera. Default `true`. */
  makeDefault?: boolean;
  /** Near clipping plane. Default `0.1`. */
  near?: number;
  /** Far clipping plane. Default `1000`. */
  far?: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Linearly interpolate between keyframes given a normalised `t`.
 * Returns position, rotation (Euler), and fov.
 */
function sampleKeyframes(
  keyframes: CameraKeyframe[],
  t: number,
): { position: Vector3; rotation: Euler; fov: number } {
  if (keyframes.length === 0) {
    return {
      position: new Vector3(0, 5, 10),
      rotation: new Euler(0, 0, 0),
      fov: 50,
    };
  }

  if (keyframes.length === 1) {
    const k = keyframes[0]!;
    return {
      position: new Vector3(...k.position),
      rotation: new Euler(...k.rotation),
      fov: k.fov,
    };
  }

  const totalDuration = keyframes[keyframes.length - 1]!.time - keyframes[0]!.time;
  const time = keyframes[0]!.time + t * totalDuration;

  // Find the surrounding keyframes.
  let a = keyframes[0]!;
  let b = keyframes[1]!;
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (keyframes[i]!.time <= time && keyframes[i + 1]!.time >= time) {
      a = keyframes[i]!;
      b = keyframes[i + 1]!;
      break;
    }
  }

  const segT =
    b.time === a.time ? 0 : (time - a.time) / (b.time - a.time);

  const position = new Vector3().lerpVectors(
    new Vector3(...a.position),
    new Vector3(...b.position),
    segT,
  );

  const rotation = new Euler(
    MathUtils.lerp(a.rotation[0], b.rotation[0], segT),
    MathUtils.lerp(a.rotation[1], b.rotation[1], segT),
    MathUtils.lerp(a.rotation[2], b.rotation[2], segT),
  );

  const fov = MathUtils.lerp(a.fov, b.fov, segT);

  return { position, rotation, fov };
}

// ---------------------------------------------------------------------------
// Theatre.js integration (lazy / optional)
// ---------------------------------------------------------------------------

/**
 * Attempt to import Theatre.js at runtime. Returns `null` if unavailable.
 */
async function loadTheatre(): Promise<{
  getProject: (id: string) => { sheet: (id: string) => unknown };
} | null> {
  try {
    // Dynamic import — tree-shaken away if the dep isn't installed.
    const mod = await import('@theatre/core');
    return mod as unknown as {
      getProject: (id: string) => { sheet: (id: string) => unknown };
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Cinematic camera rig with Theatre.js keyframe tracks.
 *
 * Falls back to static-keyframe interpolation driven by the `progress` prop
 * if Theatre.js is not present.
 */
export function CinematicCamera({
  sheetId = 'default',
  objectKey = 'Camera',
  initialPosition = [0, 5, 10],
  initialRotation = [0, 0, 0],
  initialFov = 50,
  keyframes = [],
  progress,
  lerpFactor = 0.1,
  makeDefault = true,
  near = 0.1,
  far = 1000,
}: CinematicCameraProps) {
  const camRef = useRef<PerspectiveCameraType>(null);
  const { set } = useThree();

  // Current interpolated values (avoid alloc per frame).
  const currentPos = useRef(new Vector3(...initialPosition));
  const currentRot = useRef(new Euler(...initialRotation));
  const currentFov = useRef(initialFov);

  // Theatre.js binding (best-effort).
  const theatreValues = useRef<{
    px: number; py: number; pz: number;
    rx: number; ry: number; rz: number;
    fov: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadTheatre().then((theatre) => {
      if (cancelled || !theatre) return;
      try {
        const project = theatre.getProject(`ag-scene`);
        const sheet = project.sheet(sheetId) as {
          object: (
            key: string,
            defaults: Record<string, unknown>,
          ) => { onValuesChange: (cb: (values: Record<string, number>) => void) => () => void };
        };

        const obj = sheet.object(objectKey, {
          px: initialPosition[0],
          py: initialPosition[1],
          pz: initialPosition[2],
          rx: initialRotation[0],
          ry: initialRotation[1],
          rz: initialRotation[2],
          fov: initialFov,
        });

        const unsub = obj.onValuesChange((values) => {
          theatreValues.current = values as typeof theatreValues.current;
        });

        return () => {
          unsub();
        };
      } catch {
        // Theatre.js not configured — fall back silently.
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sheetId, objectKey, initialPosition, initialRotation, initialFov]);

  // Register as default camera.
  useEffect(() => {
    if (makeDefault && camRef.current) {
      set({ camera: camRef.current });
    }
  }, [makeDefault, set]);

  // Per-frame interpolation.
  useFrame((_state, delta) => {
    const cam = camRef.current;
    if (!cam) return;

    const alpha = 1 - Math.pow(1 - lerpFactor, delta * 60);

    // Resolve target values — Theatre.js wins if available.
    let targetPos: Vector3;
    let targetRot: Euler;
    let targetFov: number;

    if (theatreValues.current) {
      const v = theatreValues.current;
      targetPos = new Vector3(v.px, v.py, v.pz);
      targetRot = new Euler(v.rx, v.ry, v.rz);
      targetFov = v.fov;
    } else if (keyframes.length > 0 && progress !== undefined) {
      const sample = sampleKeyframes(keyframes, MathUtils.clamp(progress, 0, 1));
      targetPos = sample.position;
      targetRot = sample.rotation;
      targetFov = sample.fov;
    } else {
      // Static defaults.
      targetPos = new Vector3(...initialPosition);
      targetRot = new Euler(...initialRotation);
      targetFov = initialFov;
    }

    // Smooth interpolation.
    currentPos.current.lerp(targetPos, alpha);
    currentRot.current.set(
      MathUtils.lerp(currentRot.current.x, targetRot.x, alpha),
      MathUtils.lerp(currentRot.current.y, targetRot.y, alpha),
      MathUtils.lerp(currentRot.current.z, targetRot.z, alpha),
    );
    currentFov.current = MathUtils.lerp(currentFov.current, targetFov, alpha);

    cam.position.copy(currentPos.current);
    cam.rotation.copy(currentRot.current);
    cam.fov = currentFov.current;
    cam.updateProjectionMatrix();
  });

  const computedMakeDefault = makeDefault;

  return (
    <PerspectiveCamera
      ref={camRef}
      makeDefault={computedMakeDefault}
      position={initialPosition}
      rotation={initialRotation}
      fov={initialFov}
      near={near}
      far={far}
    />
  );
}

export default CinematicCamera;
