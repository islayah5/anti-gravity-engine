/**
 * @module canvas-provider
 *
 * Persistent React Three Fiber Canvas that survives route transitions.
 * Place in your root layout — the underlying `<Canvas>` is NEVER unmounted
 * during navigation, preserving GPU context, compiled shaders, and textures.
 *
 * @example
 * ```tsx
 * // app/layout.tsx
 * import { SceneProvider, useScene } from '@ag/scene';
 *
 * export default function RootLayout({ children }) {
 *   return (
 *     <SceneProvider quality="high" fallback={<LoadingSpinner />}>
 *       {children}
 *     </SceneProvider>
 *   );
 * }
 * ```
 */

import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { Canvas, useThree, type CanvasProps } from '@react-three/fiber';
import type { WebGLRenderer, Scene, Camera } from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Quality tier that governs GPU budget across the scene graph. */
export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

/** Frame-loop mode matching R3F's `frameloop` prop. */
export type FrameLoopMode = 'always' | 'demand' | 'never';

/** Values exposed by `useScene()`. */
export interface SceneContextValue {
  /** The current quality tier — drives particle counts, shadow maps, etc. */
  quality: QualityTier;
  /** Imperatively update the quality tier at runtime. */
  setQuality: (tier: QualityTier) => void;
  /** The underlying WebGL renderer (available after first frame). */
  gl: WebGLRenderer | null;
  /** The R3F default scene. */
  scene: Scene | null;
  /** The current active camera. */
  camera: Camera | null;
  /** Whether the canvas has finished initialisation. */
  ready: boolean;
}

export interface SceneProviderProps {
  /** Initial quality tier. Defaults to `'high'`. */
  quality?: QualityTier;
  /** React element shown while the canvas initialises. */
  fallback?: ReactNode;
  /** Frame-loop mode forwarded to R3F. Defaults to `'always'`. */
  frameLoop?: FrameLoopMode;
  /** Additional props spread onto the inner `<Canvas>`. */
  canvasProps?: Omit<CanvasProps, 'children' | 'gl' | 'frameloop'>;
  children: ReactNode;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const SceneContext = createContext<SceneContextValue | null>(null);

/**
 * Access renderer, scene, camera, and quality tier from any component
 * inside the `<SceneProvider>` tree.
 *
 * @throws If called outside `<SceneProvider>`.
 */
export function useScene(): SceneContextValue {
  const ctx = useContext(SceneContext);
  if (!ctx) {
    throw new Error(
      '[ag/scene] useScene() must be used within a <SceneProvider>.',
    );
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Quality → frame-loop heuristic
// ---------------------------------------------------------------------------

function frameLoopForQuality(
  quality: QualityTier,
  explicit?: FrameLoopMode,
): FrameLoopMode {
  if (explicit) return explicit;
  // Low-tier devices only render on demand to conserve battery.
  return quality === 'low' ? 'demand' : 'always';
}

// ---------------------------------------------------------------------------
// Internal bridge: forwards R3F internals into React context
// ---------------------------------------------------------------------------

interface BridgeProps {
  onReady: (gl: WebGLRenderer, scene: Scene, camera: Camera) => void;
}

function SceneBridge({ onReady }: BridgeProps) {
  const { gl, scene, camera } = useThree();
  const reported = useRef(false);

  if (!reported.current) {
    reported.current = true;
    onReady(gl, scene, camera);
  }

  return null;
}

// ---------------------------------------------------------------------------
// Error boundary — catches WebGPU device-loss or context-lost events
// ---------------------------------------------------------------------------

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class SceneErrorBoundary extends React.Component<
  { children: ReactNode; fallback?: ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ag/scene] Canvas error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div
            role="alert"
            style={{
              padding: 24,
              color: '#f44',
              fontFamily: 'monospace',
              background: '#111',
            }}
          >
            <h2>Scene Error</h2>
            <pre>{this.state.error?.message}</pre>
          </div>
        )
      );
    }
    return this.props.children;
  }
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

/**
 * Root scene provider — wrap your app in this once.
 *
 * - Persists the R3F `<Canvas>` across route changes.
 * - Provides `useScene()` to descendants for quality, renderer access, etc.
 * - Error-boundary wrapped for WebGPU / WebGL context loss.
 */
export function SceneProvider({
  quality: initialQuality = 'high',
  fallback,
  frameLoop: explicitFrameLoop,
  canvasProps,
  children,
}: SceneProviderProps) {
  const [quality, setQuality] = useState<QualityTier>(initialQuality);
  const [ready, setReady] = useState(false);

  const glRef = useRef<WebGLRenderer | null>(null);
  const sceneRef = useRef<Scene | null>(null);
  const cameraRef = useRef<Camera | null>(null);

  const handleReady = useCallback(
    (gl: WebGLRenderer, scene: Scene, camera: Camera) => {
      glRef.current = gl;
      sceneRef.current = scene;
      cameraRef.current = camera;
      setReady(true);
    },
    [],
  );

  const ctx = useMemo<SceneContextValue>(
    () => ({
      quality,
      setQuality,
      gl: glRef.current,
      scene: sceneRef.current,
      camera: cameraRef.current,
      ready,
    }),
    [quality, ready],
  );

  const resolvedFrameLoop = frameLoopForQuality(quality, explicitFrameLoop);

  return (
    <SceneContext.Provider value={ctx}>
      <SceneErrorBoundary fallback={fallback}>
        {!ready && fallback}
        <Canvas
          gl={{
            antialias: quality !== 'low',
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false,
            failIfMajorPerformanceCaveat: false,
          }}
          frameloop={resolvedFrameLoop}
          dpr={quality === 'ultra' ? [1, 2] : quality === 'low' ? [1, 1] : [1, 1.5]}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 0,
          }}
          {...canvasProps}
        >
          <SceneBridge onReady={handleReady} />
          {children}
        </Canvas>
      </SceneErrorBoundary>
    </SceneContext.Provider>
  );
}

export default SceneProvider;
