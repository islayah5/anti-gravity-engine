// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Core Type Definitions
// ─────────────────────────────────────────────────────────────────────────────

// ── Plugin System ────────────────────────────────────────────────────────────

/** Well-known plugin slot identifiers. Consumers may extend with custom types. */
export type PluginType =
  | 'renderer'
  | 'physics'
  | 'audio'
  | 'input'
  | 'network'
  | 'ui'
  | (string & {})

/**
 * A self-describing, lifecycle-managed plugin.
 *
 * Plugins declare their type (slot), version, and priority, and optionally
 * gate activation on the current device capabilities so the engine can
 * choose the best candidate at runtime.
 */
export interface AGPlugin {
  /** Unique human-readable name, e.g. `"webgpu-renderer"`. */
  readonly name: string

  /** SemVer string, e.g. `"1.2.0"`. */
  readonly version: string

  /** The slot this plugin fills (one active plugin per slot). */
  readonly type: PluginType

  /**
   * Initialise the plugin.
   * Called once after the engine has detected device capabilities.
   *
   * @param capabilities - The detected device capabilities.
   */
  init(capabilities: DeviceCapabilities): Promise<void> | void

  /**
   * Tear down the plugin and release any GPU / DOM resources.
   */
  destroy(): Promise<void> | void

  /**
   * Return `true` if this plugin can run on the current device.
   * The engine calls this *before* `init` — a plugin that returns `false`
   * is skipped in favour of the next-priority candidate.
   *
   * @param capabilities - The detected device capabilities.
   */
  canActivate(capabilities: DeviceCapabilities): boolean

  /**
   * Higher priority wins when multiple plugins target the same slot.
   * Default recommendation: 0–100.
   */
  getPriority(): number
}

// ── Device Capabilities ──────────────────────────────────────────────────────

/** GPU performance tier as determined by `@pmndrs/detect-gpu`. */
export type GPUTier = 0 | 1 | 2 | 3

/** Network effective connection type from the Network Information API. */
export type EffectiveType = 'slow-2g' | '2g' | '3g' | '4g' | (string & {})

/**
 * A snapshot of the current device's hardware and environment capabilities.
 *
 * Populated once at engine init; specific fields (battery, network, online)
 * may update at runtime via event listeners.
 */
export interface DeviceCapabilities {
  /** GPU performance tier (0 = unknown/fallback, 3 = high-end discrete). */
  gpuTier: GPUTier

  /** `true` when the WebGPU adapter is a software / fallback implementation. */
  isFallbackAdapter: boolean

  /** `true` if `navigator.gpu` exists and an adapter was obtained. */
  hasWebGPU: boolean

  /** `true` if a WebGL 2 context can be created. */
  hasWebGL2: boolean

  /** Battery level 0–1, or `null` when the Battery API is unsupported. */
  batteryLevel: number | null

  /** Network effective type (`'4g'`, `'3g'`, etc.) or `null`. */
  effectiveType: EffectiveType | null

  /** `true` when the user has enabled data-saver mode. */
  saveData: boolean

  /** `true` when `prefers-reduced-motion: reduce` matches. */
  prefersReducedMotion: boolean

  /** Widest color gamut supported (`'srgb'`, `'p3'`, `'rec2020'`). */
  colorGamut: 'srgb' | 'p3' | 'rec2020'

  /** `false` when the browser is offline (`navigator.onLine`). */
  isOffline: boolean

  /** WebGPU adapter feature set, empty when WebGPU is unavailable. */
  adapterFeatures: ReadonlySet<string>
}

// ── Quality Profiles ─────────────────────────────────────────────────────────

/** Resolution scale relative to device pixel ratio (0.25–1.0). */
export type ResolutionScale = number

/** Discrete quality levels shared across multiple subsystems. */
export type QualityLevel = 'off' | 'low' | 'medium' | 'high' | 'ultra'

/**
 * A complete quality configuration used by the renderer and subsystems.
 *
 * The {@link QualityGovernor} produces these dynamically based on frame-time
 * telemetry and device constraints.
 */
export interface QualityProfile {
  /** Render resolution multiplier (1.0 = native). */
  resolution: ResolutionScale

  /** Shadow map quality. */
  shadows: QualityLevel

  /** Particle system budget. */
  particles: QualityLevel

  /** Post-processing (bloom, SSAO, motion blur …). */
  postProcessing: QualityLevel

  /** Texture filtering / mip quality. */
  textureQuality: QualityLevel

  /** Target frames per second the governor aims for. */
  targetFPS: number

  /** Level-of-detail bias (0 = default, positive = more aggressive culling). */
  lodBias: number
}

// ── Renderer Backend ─────────────────────────────────────────────────────────

/** The rendering backend selected by the fallback chain. */
export type RendererType = 'webgpu' | 'webgl2' | 'canvas2d' | 'static'

// ── Engine Configuration ─────────────────────────────────────────────────────

/**
 * Top-level configuration object passed to the {@link Engine} constructor.
 */
export interface EngineConfig {
  /** Plugins to register at init time. */
  plugins?: AGPlugin[]

  /** Starting quality profile (overridden by the governor at runtime). */
  defaultQuality?: Partial<QualityProfile>

  /**
   * Global error handler.
   * Called for unrecoverable errors after all retry / fallback paths.
   */
  onError?: (error: Error) => void

  /**
   * Called when the GPU device is lost.
   * Fires *before* the engine attempts automatic recovery.
   */
  onDeviceLost?: (reason: string) => void
}

// ── Performance Metrics ──────────────────────────────────────────────────────

/** A snapshot of real-time performance counters. */
export interface PerformanceMetrics {
  /** Instantaneous frames per second. */
  fps: number

  /** Last frame time in milliseconds. */
  frameTimeMs: number

  /** Average frame time over the rolling window, in ms. */
  avgFrameTimeMs: number

  /** JS heap size in bytes (Chrome-only, `null` elsewhere). */
  jsHeapSizeBytes: number | null

  /** Estimated GPU memory usage in bytes (`null` when unavailable). */
  gpuMemoryBytes: number | null
}

/** Callback signature for performance metric subscribers. */
export type MetricsListener = (metrics: PerformanceMetrics) => void

// ── Fallback Chain Result ────────────────────────────────────────────────────

/**
 * Result returned by the fallback chain after probing available contexts.
 */
export interface FallbackResult {
  /** The rendering context that was successfully created. */
  context:
    | GPUCanvasContext
    | WebGL2RenderingContext
    | CanvasRenderingContext2D
    | null

  /** Which backend was selected. */
  type: RendererType

  /** The GPU device, only present for `'webgpu'` type. */
  device?: GPUDevice
}

// ── Device Recovery ──────────────────────────────────────────────────────────

/** Outcome of a single device recovery attempt. */
export interface RecoveryResult {
  /** Whether the device was successfully restored. */
  success: boolean

  /** How many attempts were made so far (cumulative). */
  attempt: number

  /** If recovery fell back to a different backend. */
  fallbackType?: RendererType
}
