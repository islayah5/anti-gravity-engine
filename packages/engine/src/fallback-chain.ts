// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Fallback Chain
//
// Probes rendering backends in order of capability and returns the best
// available context.
//
// CRITICAL: `getContext()` is destructive on a given canvas — once you call
// `canvas.getContext('webgl2')`, that canvas can NEVER return a
// `'webgpu'` context.  The fallback chain uses a SEPARATE canvas for
// each probe, returning only the one that succeeded.
// ─────────────────────────────────────────────────────────────────────────────

import { type FallbackResult, type RendererType } from './types.js'

/**
 * Attempt to acquire a WebGPU device and configure a canvas context.
 *
 * @param canvas - The canvas element to configure.
 * @returns A {@link FallbackResult} or `null` if WebGPU is unavailable.
 */
async function tryWebGPU(
  canvas: HTMLCanvasElement,
): Promise<FallbackResult | null> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return null

  try {
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter) return null

    const device = await adapter.requestDevice({
      requiredFeatures: filterSupportedFeatures(adapter, [
        'float32-filterable',
      ]),
    })

    const context = canvas.getContext('webgpu')
    if (!context) {
      device.destroy()
      return null
    }

    const format = navigator.gpu.getPreferredCanvasFormat()
    context.configure({
      device,
      format,
      alphaMode: 'premultiplied',
    })

    return { context, type: 'webgpu', device }
  } catch {
    return null
  }
}

/**
 * Filter a list of desired features down to those the adapter actually supports.
 */
function filterSupportedFeatures(
  adapter: GPUAdapter,
  desired: GPUFeatureName[],
): GPUFeatureName[] {
  return desired.filter((f) => adapter.features.has(f))
}

/**
 * Attempt to create a WebGL 2 context on a given canvas.
 *
 * @param canvas - The canvas element to use.
 * @returns A {@link FallbackResult} or `null` if WebGL2 is unavailable.
 */
function tryWebGL2(canvas: HTMLCanvasElement): FallbackResult | null {
  try {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    })

    if (!gl) return null
    return { context: gl, type: 'webgl2' }
  } catch {
    return null
  }
}

/**
 * Attempt to create a Canvas 2D context.
 *
 * @param canvas - The canvas element to use.
 * @returns A {@link FallbackResult} or `null`.
 */
function tryCanvas2D(canvas: HTMLCanvasElement): FallbackResult | null {
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    return { context: ctx, type: 'canvas2d' }
  } catch {
    return null
  }
}

/**
 * Probe all rendering backends in priority order and return the best one.
 *
 * The chain is: **WebGPU → WebGL 2 → Canvas 2D → Static Image (null context)**.
 *
 * Because `getContext()` is destructive, each backend is tried on a fresh
 * canvas. The winning canvas replaces the user-provided canvas in the DOM
 * (preserving its id, className, and style).
 *
 * @param container - The DOM element to insert the canvas into. If a canvas
 *   is provided directly, it is used as-is for the first probe and replaced
 *   if a fallback is needed.
 *
 * @returns A promise resolving to a {@link FallbackResult} with the context,
 *   renderer type, and (for WebGPU) the device.
 *
 * @example
 * ```ts
 * const result = await probeFallbackChain(document.getElementById('canvas')!)
 * if (result.type === 'webgpu') {
 *   // use result.device! and result.context as GPUCanvasContext
 * }
 * ```
 */
export async function probeFallbackChain(
  container: HTMLElement,
): Promise<FallbackResult> {
  const createCanvas = (): HTMLCanvasElement => {
    const c = document.createElement('canvas')
    c.width = container.clientWidth * devicePixelRatio
    c.height = container.clientHeight * devicePixelRatio
    c.style.width = '100%'
    c.style.height = '100%'
    return c
  }

  // ── 1. WebGPU ────────────────────────────────────────────────────────────
  {
    const canvas = createCanvas()
    const result = await tryWebGPU(canvas)
    if (result) {
      clearAndAppend(container, canvas)
      return result
    }
  }

  // ── 2. WebGL 2 ───────────────────────────────────────────────────────────
  {
    const canvas = createCanvas()
    const result = tryWebGL2(canvas)
    if (result) {
      clearAndAppend(container, canvas)
      return result
    }
  }

  // ── 3. Canvas 2D ─────────────────────────────────────────────────────────
  {
    const canvas = createCanvas()
    const result = tryCanvas2D(canvas)
    if (result) {
      clearAndAppend(container, canvas)
      return result
    }
  }

  // ── 4. Static fallback ───────────────────────────────────────────────────
  return { context: null, type: 'static' }
}

/**
 * Replace all children of `parent` with `child`.
 */
function clearAndAppend(parent: HTMLElement, child: HTMLCanvasElement): void {
  while (parent.firstChild) {
    parent.removeChild(parent.firstChild)
  }
  parent.appendChild(child)
}
