// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Performance Monitor
//
// Real-time frame-level metrics collection with a pub/sub model for UI
// overlays and telemetry consumers.
// ─────────────────────────────────────────────────────────────────────────────

import { type MetricsListener, type PerformanceMetrics } from './types.js'

/** Rolling window size for FPS / frame-time averaging. */
const WINDOW_SIZE = 60

/**
 * Extended `Performance` interface for Chrome's non-standard `memory` property.
 */
interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number
    totalJSHeapSize: number
    jsHeapSizeLimit: number
  }
}

/**
 * High-resolution performance monitor.
 *
 * Tracks frame time, FPS, JS heap size (Chrome), and provides an
 * integration point for GPU memory estimation.
 *
 * Subscribers receive a {@link PerformanceMetrics} snapshot every frame
 * (or at a caller-defined cadence via {@link PerformanceMonitor.sample}).
 *
 * @example
 * ```ts
 * const monitor = new PerformanceMonitor()
 * const unsub = monitor.subscribe((metrics) => {
 *   overlay.textContent = `FPS: ${metrics.fps.toFixed(0)}`
 * })
 *
 * // in your render loop
 * monitor.beginFrame()
 * // … render …
 * monitor.endFrame()
 * ```
 */
export class PerformanceMonitor {
  /** Circular buffer of frame durations (ms). */
  private frameTimes = new Float64Array(WINDOW_SIZE)
  private frameIndex = 0
  private frameCount = 0

  /** Timestamp at frame start. */
  private frameStart = 0

  /** Subscribers. */
  private listeners = new Set<MetricsListener>()

  /** External GPU memory reporter hook. */
  private gpuMemoryProvider: (() => number | null) | null = null

  /** Latest computed metrics (cached for synchronous reads). */
  private latest: PerformanceMetrics = {
    fps: 0,
    frameTimeMs: 0,
    avgFrameTimeMs: 0,
    jsHeapSizeBytes: null,
    gpuMemoryBytes: null,
  }

  // ── Frame Markers ────────────────────────────────────────────────────────

  /**
   * Mark the beginning of a frame.
   * Call this at the top of your `requestAnimationFrame` callback.
   */
  beginFrame(): void {
    this.frameStart = performance.now()
  }

  /**
   * Mark the end of a frame, compute metrics, and notify subscribers.
   * Call this at the end of your `requestAnimationFrame` callback.
   */
  endFrame(): void {
    const deltaMs = performance.now() - this.frameStart
    this.record(deltaMs)
  }

  /**
   * Record a frame time directly (alternative to begin/endFrame).
   *
   * @param deltaMs - Frame duration in milliseconds.
   */
  record(deltaMs: number): void {
    this.frameTimes[this.frameIndex % WINDOW_SIZE] = deltaMs
    this.frameIndex++
    this.frameCount = Math.min(this.frameCount + 1, WINDOW_SIZE)

    this.computeMetrics(deltaMs)
    this.notifyListeners()
  }

  // ── Metrics ──────────────────────────────────────────────────────────────

  /**
   * Get the latest performance metrics snapshot.
   * This is updated every frame after {@link endFrame} or {@link record}.
   */
  sample(): Readonly<PerformanceMetrics> {
    return this.latest
  }

  /**
   * The average frame time over the rolling window, in ms.
   */
  getAverageFrameTime(): number {
    if (this.frameCount === 0) return 0
    let sum = 0
    for (let i = 0; i < this.frameCount; i++) {
      sum += this.frameTimes[i]!
    }
    return sum / this.frameCount
  }

  // ── GPU Memory Hook ──────────────────────────────────────────────────────

  /**
   * Register an external GPU memory reporter.
   *
   * This is an integration point for WebGPU memory tracking extensions.
   * The provider function is called every frame.
   *
   * @param provider - A function returning GPU memory in bytes, or `null`.
   */
  setGPUMemoryProvider(provider: (() => number | null) | null): void {
    this.gpuMemoryProvider = provider
  }

  // ── Subscriptions ────────────────────────────────────────────────────────

  /**
   * Subscribe to per-frame metric updates.
   *
   * @param listener - Callback receiving a {@link PerformanceMetrics} snapshot.
   * @returns An unsubscribe function.
   */
  subscribe(listener: MetricsListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Remove all subscribers and reset internal state.
   */
  dispose(): void {
    this.listeners.clear()
    this.frameTimes.fill(0)
    this.frameIndex = 0
    this.frameCount = 0
    this.gpuMemoryProvider = null
  }

  // ── Internals ────────────────────────────────────────────────────────────

  private computeMetrics(lastFrameMs: number): void {
    const avgFrameTimeMs = this.getAverageFrameTime()
    const fps = avgFrameTimeMs > 0 ? 1000 / avgFrameTimeMs : 0

    // JS heap (Chrome only)
    let jsHeapSizeBytes: number | null = null
    const perf = performance as PerformanceWithMemory
    if (perf.memory) {
      jsHeapSizeBytes = perf.memory.usedJSHeapSize
    }

    // GPU memory (external hook)
    const gpuMemoryBytes = this.gpuMemoryProvider?.() ?? null

    this.latest = {
      fps,
      frameTimeMs: lastFrameMs,
      avgFrameTimeMs,
      jsHeapSizeBytes,
      gpuMemoryBytes,
    }
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.latest)
      } catch (err) {
        console.warn('[PerformanceMonitor] Listener threw:', err)
      }
    }
  }
}
