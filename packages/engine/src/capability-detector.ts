// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Capability Detector
//
// Probes the current device for GPU, network, battery, accessibility, and
// display capabilities.  The result is an immutable DeviceCapabilities
// snapshot consumed by the plugin registry and quality governor.
// ─────────────────────────────────────────────────────────────────────────────

import { getGPUTier } from '@pmndrs/detect-gpu'

import {
  type DeviceCapabilities,
  type EffectiveType,
  type GPUTier,
} from './types.js'

// ── Battery API (not in lib.dom.d.ts) ────────────────────────────────────────

interface BatteryManager {
  readonly level: number
  readonly charging: boolean
  addEventListener(type: string, listener: EventListener): void
  removeEventListener(type: string, listener: EventListener): void
}

interface NavigatorBattery {
  getBattery?(): Promise<BatteryManager>
}

// ── Network Information API ──────────────────────────────────────────────────

interface NetworkInformation {
  readonly effectiveType?: string
  readonly saveData?: boolean
  readonly downlink?: number
  addEventListener(type: string, listener: EventListener): void
  removeEventListener(type: string, listener: EventListener): void
}

interface NavigatorNetworkInformation {
  readonly connection?: NetworkInformation
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Probe WebGL 2 availability using an off-screen canvas.
 * We immediately lose the context to avoid holding GPU resources.
 */
function probeWebGL2(): boolean {
  try {
    const canvas = new OffscreenCanvas(1, 1)
    const gl = canvas.getContext('webgl2')
    if (gl) {
      const ext = gl.getExtension('WEBGL_lose_context')
      ext?.loseContext()
      return true
    }
    return false
  } catch {
    return false
  }
}

/**
 * Determine the widest supported color gamut.
 */
function detectColorGamut(): 'srgb' | 'p3' | 'rec2020' {
  if (
    typeof matchMedia !== 'undefined' &&
    matchMedia('(color-gamut: rec2020)').matches
  ) {
    return 'rec2020'
  }
  if (
    typeof matchMedia !== 'undefined' &&
    matchMedia('(color-gamut: p3)').matches
  ) {
    return 'p3'
  }
  return 'srgb'
}

/**
 * Detect whether the user prefers reduced motion.
 */
function detectReducedMotion(): boolean {
  if (typeof matchMedia === 'undefined') return false
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

// ── Main Detection Routine ───────────────────────────────────────────────────

/**
 * Asynchronously detects all device capabilities.
 *
 * This is intentionally a standalone function — not tied to a class — so it
 * can be called from the engine constructor *or* as a standalone utility.
 *
 * @returns A fully-populated {@link DeviceCapabilities} snapshot.
 *
 * @example
 * ```ts
 * const caps = await detectCapabilities()
 * if (caps.gpuTier >= 2 && caps.hasWebGPU) {
 *   // safe to initialise WebGPU renderer
 * }
 * ```
 */
export async function detectCapabilities(): Promise<DeviceCapabilities> {
  // ── GPU tier via detect-gpu ──────────────────────────────────────────────
  let gpuTier: GPUTier = 0
  try {
    const result = await getGPUTier()
    gpuTier = (Math.min(Math.max(result.tier, 0), 3) as GPUTier)
  } catch {
    gpuTier = 0
  }

  // ── WebGPU ───────────────────────────────────────────────────────────────
  let hasWebGPU = false
  let isFallbackAdapter = false
  let adapterFeatures: ReadonlySet<string> = new Set<string>()

  if (typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      const adapter = await navigator.gpu.requestAdapter()
      if (adapter) {
        hasWebGPU = true
        isFallbackAdapter = adapter.isFallbackAdapter
        adapterFeatures = new Set(adapter.features)
      }
    } catch {
      hasWebGPU = false
    }
  }

  // ── WebGL 2 ──────────────────────────────────────────────────────────────
  const hasWebGL2 = probeWebGL2()

  // ── Battery ──────────────────────────────────────────────────────────────
  let batteryLevel: number | null = null
  try {
    const nav = navigator as unknown as NavigatorBattery
    if (nav.getBattery) {
      const battery = await nav.getBattery()
      batteryLevel = battery.level
    }
  } catch {
    batteryLevel = null
  }

  // ── Network ──────────────────────────────────────────────────────────────
  let effectiveType: EffectiveType | null = null
  let saveData = false

  const nav = (
    typeof navigator !== 'undefined' ? navigator : undefined
  ) as unknown as NavigatorNetworkInformation | undefined

  if (nav?.connection) {
    effectiveType = (nav.connection.effectiveType as EffectiveType) ?? null
    saveData = nav.connection.saveData ?? false
  }

  // ── Accessibility & Display ──────────────────────────────────────────────
  const prefersReducedMotion = detectReducedMotion()
  const colorGamut = detectColorGamut()
  const isOffline =
    typeof navigator !== 'undefined' ? !navigator.onLine : false

  return Object.freeze<DeviceCapabilities>({
    gpuTier,
    isFallbackAdapter,
    hasWebGPU,
    hasWebGL2,
    batteryLevel,
    effectiveType,
    saveData,
    prefersReducedMotion,
    colorGamut,
    isOffline,
    adapterFeatures,
  })
}
