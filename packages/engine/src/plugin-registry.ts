// ─────────────────────────────────────────────────────────────────────────────
// @ag/engine — Plugin Registry
//
// Manages the full lifecycle of AGPlugins: registration, activation gating,
// priority-based selection, init, and teardown.
// ─────────────────────────────────────────────────────────────────────────────

import {
  type AGPlugin,
  type DeviceCapabilities,
  type PluginType,
} from './types.js'

/**
 * A registry that holds all known plugins and resolves the best candidate
 * for each plugin slot based on priority and capability gating.
 *
 * @example
 * ```ts
 * const registry = new PluginRegistry()
 * registry.register(myWebGPURenderer)
 * registry.register(myWebGLFallback)
 *
 * await registry.initAll(capabilities)
 * const renderer = registry.getActive('renderer')
 * ```
 */
export class PluginRegistry {
  /** All registered plugins, keyed by name for O(1) lookup. */
  private readonly plugins = new Map<string, AGPlugin>()

  /** Plugins that successfully initialised, grouped by type. */
  private readonly activeByType = new Map<string, AGPlugin>()

  /** Whether `initAll` has been called. */
  private initialised = false

  // ── Registration ─────────────────────────────────────────────────────────

  /**
   * Register a plugin.
   *
   * Throws if a plugin with the same name is already registered.
   *
   * @param plugin - The plugin to register.
   */
  register(plugin: AGPlugin): void {
    if (this.plugins.has(plugin.name)) {
      throw new Error(
        `[PluginRegistry] Plugin "${plugin.name}" is already registered.`,
      )
    }
    this.plugins.set(plugin.name, plugin)
  }

  /**
   * Unregister (and destroy, if active) a plugin by name.
   *
   * @param name - The unique plugin name.
   * @returns `true` if the plugin was found and removed.
   */
  async unregister(name: string): Promise<boolean> {
    const plugin = this.plugins.get(name)
    if (!plugin) return false

    // If it was the active plugin for its slot, clean up
    if (this.activeByType.get(plugin.type) === plugin) {
      await plugin.destroy()
      this.activeByType.delete(plugin.type)
    }

    this.plugins.delete(name)
    return true
  }

  // ── Query ────────────────────────────────────────────────────────────────

  /**
   * Get the currently active (highest-priority, capability-gated) plugin
   * for a given slot type.
   *
   * @param type - The plugin slot type (e.g. `'renderer'`).
   * @returns The active plugin or `undefined` if none qualified.
   */
  getActive(type: PluginType): AGPlugin | undefined {
    return this.activeByType.get(type)
  }

  /**
   * Get a registered plugin by exact name (active or not).
   *
   * @param name - The unique plugin name.
   */
  getByName(name: string): AGPlugin | undefined {
    return this.plugins.get(name)
  }

  /**
   * Return all registered plugins (active + inactive).
   */
  getAll(): ReadonlyMap<string, AGPlugin> {
    return this.plugins
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  /**
   * Initialise all registered plugins.
   *
   * For each plugin slot (type), the registry picks the highest-priority
   * plugin whose {@link AGPlugin.canActivate} returns `true`, calls `init`,
   * and records it as the active plugin for that slot.
   *
   * @param capabilities - Device capabilities from the capability detector.
   */
  async initAll(capabilities: DeviceCapabilities): Promise<void> {
    if (this.initialised) {
      throw new Error(
        '[PluginRegistry] initAll has already been called. Destroy first.',
      )
    }

    // Group by type, sort by priority desc
    const byType = new Map<string, AGPlugin[]>()
    for (const plugin of this.plugins.values()) {
      const list = byType.get(plugin.type) ?? []
      list.push(plugin)
      byType.set(plugin.type, list)
    }

    for (const [type, candidates] of byType) {
      // Sort descending by priority
      candidates.sort((a, b) => b.getPriority() - a.getPriority())

      for (const plugin of candidates) {
        if (!plugin.canActivate(capabilities)) continue

        try {
          await plugin.init(capabilities)
          this.activeByType.set(type, plugin)
          break // first successful init wins
        } catch (err) {
          console.warn(
            `[PluginRegistry] Plugin "${plugin.name}" failed to init:`,
            err,
          )
          // try next candidate
        }
      }
    }

    this.initialised = true
  }

  /**
   * Destroy all active plugins and reset the registry to an uninitialised state.
   *
   * Registered (but inactive) plugins remain in the registry so
   * `initAll` can be called again after a device recovery.
   */
  async destroyAll(): Promise<void> {
    const destroyPromises: Promise<void>[] = []

    for (const plugin of this.activeByType.values()) {
      try {
        const result = plugin.destroy()
        if (result instanceof Promise) {
          destroyPromises.push(result)
        }
      } catch (err) {
        console.warn(
          `[PluginRegistry] Plugin "${plugin.name}" failed to destroy:`,
          err,
        )
      }
    }

    await Promise.allSettled(destroyPromises)
    this.activeByType.clear()
    this.initialised = false
  }
}
