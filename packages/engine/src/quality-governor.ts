// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Quality Governor
//
// Dynamically adjusts the QualityProfile based on real-time frame timings,
// battery state, network conditions, and accessibility preferences.
// ─────────────────────────────────────────────────────────────────────────────

import {
  type DeviceCapabilities,
  type QualityLevel,
  type QualityProfile,
} from './types.js'

/** Ordered quality ladder used for stepping up / down. */
const QUALITY_LADDER: QualityLevel[] = ['off', 'low', 'medium', 'high', 'ultra']

/** Number of frames in the rolling average window. */
const WINDOW_SIZE = 60

/** Frame time threshold (ms) — below 55 fps triggers downgrade. */
const DOWNGRADE_THRESHOLD_MS = 18

/** Frame time threshold (ms) — above 83 fps triggers upgrade. */
const UPGRADE_THRESHOLD_MS = 12

/** Minimum frames between quality changes to avoid oscillation. */
const COOLDOWN_FRAMES = 120

// ── Presets ──────────────────────────────────────────────────────────────────

const QUALITY_PRESETS: Record<'ultra' | 'high' | 'medium' | 'low', QualityProfile> = {
  ultra: {
    resolution: 1.0,
    shadows: 'ultra',
    particles: 'ultra',
    postProcessing: 'ultra',
    textureQuality: 'ultra',
    targetFPS: 60,
    lodBias: 0,
  },
  high: {
    resolution: 1.0,
    shadows: 'high',
    particles: 'high',
    postProcessing: 'high',
    textureQuality: 'high',
    targetFPS: 60,
    lodBias: 0,
  },
  medium: {
    resolution: 0.75,
    shadows: 'medium',
    particles: 'medium',
    postProcessing: 'medium',
    textureQuality: 'medium',
    targetFPS: 60,
    lodBias: 1,
  },
  low: {
    resolution: 0.5,
    shadows: 'low',
    particles: 'low',
    postProcessing: 'off',
    textureQuality: 'low',
    targetFPS: 30,
    lodBias: 2,
  },
}

/** Ordered preset keys from highest to lowest. */
const PRESET_LADDER: (keyof typeof QUALITY_PRESETS)[] = [
  'ultra',
  'high',
  'medium',
  'low',
]

/**
 * Choose an initial preset based on device capabilities.
 */
function selectInitialPreset(
  caps: DeviceCapabilities,
  overrides?: Partial<QualityProfile>,
): QualityProfile {
  let base: QualityProfile

  if (caps.prefersReducedMotion) {
    base = { ...QUALITY_PRESETS.low, particles: 'off', postProcessing: 'off' }
  } else if (caps.gpuTier >= 3) {
    base = { ...QUALITY_PRESETS.ultra }
  } else if (caps.gpuTier >= 2) {
    base = { ...QUALITY_PRESETS.high }
  } else if (caps.gpuTier >= 1) {
    base = { ...QUALITY_PRESETS.medium }
  } else {
    base = { ...QUALITY_PRESETS.low }
  }

  // Constrain for battery
  if (caps.batteryLevel !== null && caps.batteryLevel < 0.2) {
    base = constrainForLowBattery(base)
  }

  // Constrain for slow network (lower texture quality)
  if (caps.effectiveType === 'slow-2g' || caps.effectiveType === '2g') {
    base.textureQuality = stepDown(base.textureQuality)
  }

  // Constrain for data saver
  if (caps.saveData) {
    base.textureQuality = stepDown(base.textureQuality)
    base.particles = stepDown(base.particles)
  }

  // Apply user overrides
  if (overrides) {
    return { ...base, ...overrides }
  }

  return base
}

function constrainForLowBattery(profile: QualityProfile): QualityProfile {
  return {
    ...profile,
    resolution: Math.min(profile.resolution, 0.75),
    shadows: stepDown(profile.shadows),
    particles: stepDown(profile.particles),
    postProcessing: 'off',
    targetFPS: Math.min(profile.targetFPS, 30),
  }
}

function stepDown(level: QualityLevel): QualityLevel {
  const idx = QUALITY_LADDER.indexOf(level)
  return idx > 0 ? QUALITY_LADDER[idx - 1]! : 'off'
}

function stepUp(level: QualityLevel): QualityLevel {
  const idx = QUALITY_LADDER.indexOf(level)
  return idx < QUALITY_LADDER.length - 1 ? QUALITY_LADDER[idx + 1]! : level
}

// ── Governor ─────────────────────────────────────────────────────────────────

/** Callback for quality change events. */
export type QualityChangeListener = (
  profile: Readonly<QualityProfile>,
) => void

/**
 * Runtime adaptive quality controller.
 *
 * Feed it per-frame timings via {@link QualityGovernor.recordFrameTime} and it
 * will automatically step the quality profile up or down to maintain the
 * target frame rate, respecting battery / network / a11y constraints.
 *
 * @example
 * ```ts
 * const gov = new QualityGovernor()
 * gov.start(capabilities)
 *
 * // in your render loop
 * gov.recordFrameTime(deltaMs)
 * const quality = gov.currentProfile
 * ```
 */
export class QualityGovernor {
  private profile!: QualityProfile
  private capabilities!: DeviceCapabilities

  /** Circular buffer of frame times. */
  private frameTimes: Float64Array = new Float64Array(WINDOW_SIZE)
  private frameIndex = 0
  private frameCount = 0
  private framesSinceChange = 0

  /** Current position on the preset ladder. */
  private presetIndex = 0

  /** Listeners notified on every quality change. */
  private listeners = new Set<QualityChangeListener>()

  private started = false

  /**
   * Initialise the governor with detected capabilities and optional overrides.
   *
   * @param capabilities - Device capabilities snapshot.
   * @param overrides - Partial quality profile overrides.
   */
  start(
    capabilities: DeviceCapabilities,
    overrides?: Partial<QualityProfile>,
  ): void {
    this.capabilities = capabilities
    this.profile = selectInitialPreset(capabilities, overrides)
    this.presetIndex = this.findClosestPresetIndex(this.profile)
    this.frameTimes.fill(0)
    this.frameIndex = 0
    this.frameCount = 0
    this.framesSinceChange = COOLDOWN_FRAMES // allow immediate first change
    this.started = true
  }

  /**
   * Record a single frame's duration in milliseconds.
   *
   * Call this once per frame (typically from `requestAnimationFrame`).
   * The governor evaluates whether to adjust quality after every frame.
   *
   * @param deltaMs - Frame time in milliseconds.
   */
  recordFrameTime(deltaMs: number): void {
    if (!this.started) return

    this.frameTimes[this.frameIndex % WINDOW_SIZE] = deltaMs
    this.frameIndex++
    this.frameCount = Math.min(this.frameCount + 1, WINDOW_SIZE)
    this.framesSinceChange++

    if (this.frameCount >= WINDOW_SIZE) {
      this.evaluate()
    }
  }

  /**
   * The current quality profile.
   * Read this each frame to drive renderer settings.
   */
  get currentProfile(): Readonly<QualityProfile> {
    return this.profile
  }

  /**
   * Subscribe to quality profile changes.
   *
   * @param listener - Called whenever the profile changes.
   * @returns An unsubscribe function.
   */
  onChange(listener: QualityChangeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Force a specific quality profile, bypassing the governor logic.
   * The governor will still adapt from this new baseline.
   *
   * @param profile - The profile to force.
   */
  forceProfile(profile: QualityProfile): void {
    this.profile = { ...profile }
    this.presetIndex = this.findClosestPresetIndex(this.profile)
    this.framesSinceChange = 0
    this.notify()
  }

  /**
   * Stop the governor and reset internal state.
   */
  stop(): void {
    this.started = false
    this.listeners.clear()
    this.frameTimes.fill(0)
    this.frameIndex = 0
    this.frameCount = 0
  }

  // ── Internals ────────────────────────────────────────────────────────────

  private evaluate(): void {
    if (this.framesSinceChange < COOLDOWN_FRAMES) return

    const avg = this.getAverageFrameTime()

    if (avg > DOWNGRADE_THRESHOLD_MS && this.presetIndex < PRESET_LADDER.length - 1) {
      this.presetIndex++
      this.applyPreset()
    } else if (avg < UPGRADE_THRESHOLD_MS && this.presetIndex > 0) {
      // Don't upgrade if battery is low
      if (
        this.capabilities.batteryLevel !== null &&
        this.capabilities.batteryLevel < 0.2
      ) {
        return
      }
      this.presetIndex--
      this.applyPreset()
    }
  }

  private applyPreset(): void {
    const key = PRESET_LADDER[this.presetIndex]
    if (key === undefined) return
    this.profile = { ...QUALITY_PRESETS[key] }

    // Re-apply constraints
    if (this.capabilities.prefersReducedMotion) {
      this.profile.particles = 'off'
      this.profile.postProcessing = 'off'
    }
    if (
      this.capabilities.batteryLevel !== null &&
      this.capabilities.batteryLevel < 0.2
    ) {
      this.profile = constrainForLowBattery(this.profile)
    }

    this.framesSinceChange = 0
    this.notify()
  }

  private notify(): void {
    const frozen = Object.freeze({ ...this.profile })
    for (const listener of this.listeners) {
      try {
        listener(frozen)
      } catch (err) {
        console.warn('[QualityGovernor] Listener threw:', err)
      }
    }
  }

  /** Average frame time over the rolling window. */
  getAverageFrameTime(): number {
    if (this.frameCount === 0) return 0
    let sum = 0
    for (let i = 0; i < this.frameCount; i++) {
      sum += this.frameTimes[i]!
    }
    return sum / this.frameCount
  }

  private findClosestPresetIndex(profile: QualityProfile): number {
    // Simple heuristic: match by resolution
    for (let i = 0; i < PRESET_LADDER.length; i++) {
      const preset = QUALITY_PRESETS[PRESET_LADDER[i]!]!
      if (profile.resolution >= preset.resolution) {
        return i
      }
    }
    return PRESET_LADDER.length - 1
  }
}
