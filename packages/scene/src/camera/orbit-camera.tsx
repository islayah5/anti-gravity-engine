/**
 * @module orbit-camera
 *
 * Thin ergonomic wrapper around `@react-three/drei` OrbitControls with
 * sensible cinematic defaults, touch-friendly gestures, and automatic
 * deactivation when a scroll camera is in use.
 *
 * @example
 * ```tsx
 * import { OrbitCamera } from '@ag/scene';
 *
 * <OrbitCamera
 *   enableDamping
 *   dampingFactor={0.05}
 *   minDistance={2}
 *   maxDistance={50}
 * />
 * ```
 */

import { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Vector3 } from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OrbitCameraProps {
  /** Enable inertia damping. Default `true`. */
  enableDamping?: boolean;
  /** Damping decay factor (0 = no damping, 1 = instant stop). Default `0.05`. */
  dampingFactor?: number;
  /** Minimum zoom/dolly distance from target. Default `1`. */
  minDistance?: number;
  /** Maximum zoom/dolly distance from target. Default `100`. */
  maxDistance?: number;
  /** Minimum polar angle (radians). Default `0`. */
  minPolarAngle?: number;
  /** Maximum polar angle (radians). Default `Math.PI`. */
  maxPolarAngle?: number;
  /** Enable rotation. Default `true`. */
  enableRotate?: boolean;
  /** Enable zooming / dolly. Default `true`. */
  enableZoom?: boolean;
  /** Enable panning. Default `true`. */
  enablePan?: boolean;
  /** Auto-rotate when idle. Default `false`. */
  autoRotate?: boolean;
  /** Auto-rotation speed (degrees / sec). Default `2`. */
  autoRotateSpeed?: number;
  /** Fixed target point. Default `(0,0,0)`. */
  target?: Vector3;
  /** Completely disable the controls. Default `false`. */
  disabled?: boolean;
  /** Enable touch gestures (pinch-zoom, two-finger rotate). Default `true`. */
  enableTouchGestures?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Interactive orbit camera rig.
 *
 * - Touch-friendly: pinch to zoom, two-finger drag to rotate.
 * - Auto-disables itself when a parent sets `disabled={true}` (e.g. when
 *   `ScrollCamera` takes over).
 * - Updates each frame via `useFrame` so damping keeps working even when
 *   React doesn't re-render.
 */
export function OrbitCamera({
  enableDamping = true,
  dampingFactor = 0.05,
  minDistance = 1,
  maxDistance = 100,
  minPolarAngle = 0,
  maxPolarAngle = Math.PI,
  enableRotate = true,
  enableZoom = true,
  enablePan = true,
  autoRotate = false,
  autoRotateSpeed = 2,
  target,
  disabled = false,
  enableTouchGestures = true,
}: OrbitCameraProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { gl } = useThree();

  // Propagate disabled flag.
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = !disabled;
    }
  }, [disabled]);

  // Touch configuration.
  useEffect(() => {
    if (!controlsRef.current) return;
    const c = controlsRef.current;

    if (enableTouchGestures) {
      // Default drei mappings already handle pinch + two-finger rotate.
      c.touches = {
        ONE: 0, // ROTATE
        TWO: 2, // DOLLY_PAN
      } as unknown as typeof c.touches;
    }
  }, [enableTouchGestures]);

  // Damping requires manual update each frame.
  useFrame(() => {
    if (controlsRef.current?.enabled && enableDamping) {
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      args={[undefined, gl.domElement]}
      enableDamping={enableDamping}
      dampingFactor={dampingFactor}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={minPolarAngle}
      maxPolarAngle={maxPolarAngle}
      enableRotate={enableRotate}
      enableZoom={enableZoom}
      enablePan={enablePan}
      autoRotate={autoRotate}
      autoRotateSpeed={autoRotateSpeed}
      target={target}
      makeDefault
    />
  );
}

export default OrbitCamera;
