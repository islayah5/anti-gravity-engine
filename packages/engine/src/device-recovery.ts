// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Device Recovery
//
// Self-healing module that listens for GPU device loss and automatically
// attempts re-initialisation with exponential back-off.  After exhausting
// retries it falls back to WebGL 2.
// ─────────────────────────────────────────────────────────────────────────────

import { type RecoveryResult, type RendererType } from './types.js'

/** Default maximum number of recovery attempts before falling back. */
const DEFAULT_MAX_RETRIES = 3

/** Base delay between retries (ms).  Doubles each attempt. */
const BASE_RETRY_DELAY_MS = 500

/** Callback invoked on recovery events. */
export type RecoveryListener = (result: RecoveryResult) => void

/** Callback invoked to report errors to an external service (e.g. Sentry). */
export type ErrorReporter = (error: Error, context?: Record<string, unknown>) => void

/**
 * Configuration for the device recovery manager.
 */
export interface DeviceRecoveryOptions {
  /** Maximum retries before falling back. @default 3 */
  maxRetries?: number

  /** Called on every recovery attempt result. */
  onRecovery?: RecoveryListener

  /** Called when the device is lost (before recovery starts). */
  onDeviceLost?: (reason: string) => void

  /** Error reporter (e.g. Sentry.captureException). */
  reportError?: ErrorReporter
}

/**
 * Manages automatic GPU device recovery after device-lost events.
 *
 * The typical lifecycle is:
 *
 * 1. Consumer calls {@link DeviceRecoveryManager.watch} with the current
 *    `GPUDevice` and a factory that can re-create the device.
 * 2. When the device is lost, the manager waits, then calls the factory.
 * 3. If the factory succeeds, the manager calls {@link onRecovery} with
 *    `{ success: true }` and resumes watching the new device.
 * 4. After `maxRetries` failures the manager signals a fallback to WebGL 2.
 *
 * @example
 * ```ts
 * const recovery = new DeviceRecoveryManager({
 *   maxRetries: 3,
 *   onRecovery(result) {
 *     if (result.success) console.log('Device recovered!')
 *     else console.log('Fell back to', result.fallbackType)
 *   },
 *   reportError: Sentry.captureException,
 * })
 *
 * recovery.watch(device, async () => {
 *   const adapter = await navigator.gpu.requestAdapter()
 *   return adapter!.requestDevice()
 * })
 * ```
 */
export class DeviceRecoveryManager {
  private readonly maxRetries: number
  private readonly onRecovery?: RecoveryListener
  private readonly onDeviceLost?: (reason: string) => void
  private readonly reportError?: ErrorReporter

  private attempts = 0
  private disposed = false

  constructor(options: DeviceRecoveryOptions = {}) {
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES
    this.onRecovery = options.onRecovery
    this.onDeviceLost = options.onDeviceLost
    this.reportError = options.reportError
  }

  /**
   * Start watching a GPUDevice for loss.
   *
   * @param device - The current GPU device.
   * @param recreate - An async factory that attempts to create a new device.
   */
  watch(device: GPUDevice, recreate: () => Promise<GPUDevice>): void {
    this.attempts = 0
    this.disposed = false
    this.listenForLoss(device, recreate)
  }

  /**
   * Stop watching and prevent any further recovery attempts.
   */
  dispose(): void {
    this.disposed = true
  }

  /**
   * Reset the attempt counter (e.g. after a long period of stability).
   */
  resetAttempts(): void {
    this.attempts = 0
  }

  // ── Internals ────────────────────────────────────────────────────────────

  private listenForLoss(
    device: GPUDevice,
    recreate: () => Promise<GPUDevice>,
  ): void {
    device.lost
      .then(async (info) => {
        if (this.disposed) return

        const reason =
          info.reason === 'destroyed'
            ? 'destroyed'
            : info.message || 'unknown'

        // Don't attempt recovery if the device was intentionally destroyed
        if (info.reason === 'destroyed') return

        this.onDeviceLost?.(reason)

        this.reportError?.(
          new Error(`[DeviceRecovery] GPU device lost: ${reason}`),
          { reason, attempt: this.attempts },
        )

        await this.attemptRecovery(recreate)
      })
      .catch((err) => {
        this.reportError?.(
          new Error(
            `[DeviceRecovery] Unexpected error in device.lost handler: ${String(err)}`,
          ),
        )
      })
  }

  private async attemptRecovery(
    recreate: () => Promise<GPUDevice>,
  ): Promise<void> {
    while (this.attempts < this.maxRetries && !this.disposed) {
      this.attempts++
      const delay = BASE_RETRY_DELAY_MS * Math.pow(2, this.attempts - 1)

      await this.sleep(delay)

      if (this.disposed) return

      try {
        const newDevice = await recreate()

        const result: RecoveryResult = {
          success: true,
          attempt: this.attempts,
        }
        this.onRecovery?.(result)

        // Watch the new device for future losses
        this.listenForLoss(newDevice, recreate)
        return
      } catch (err) {
        this.reportError?.(
          new Error(
            `[DeviceRecovery] Recovery attempt ${this.attempts} failed: ${String(err)}`,
          ),
          { attempt: this.attempts },
        )
      }
    }

    // All retries exhausted — signal fallback
    if (!this.disposed) {
      const fallbackResult: RecoveryResult = {
        success: false,
        attempt: this.attempts,
        fallbackType: 'webgl2' as RendererType,
      }
      this.onRecovery?.(fallbackResult)
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}
