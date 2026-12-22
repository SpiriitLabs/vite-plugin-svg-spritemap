import type { Plugin } from 'vite'
import type { Shared } from '@/types'

export const COMMON_PLUGIN_NAME = 'vite-plugin-svg-spritemap:common'

/**
 * Every instance of the plugin in a config, in plugin order. Read from the
 * resolved plugins rather than a module-level registry, which would accumulate
 * across runs the way `updateAll()` used to (#124)
 */
export function collectInstances(plugins: readonly Plugin[] = []): Shared[] {
  return plugins
    .filter(plugin => plugin.name === COMMON_PLUGIN_NAME)
    .map(plugin => (plugin.api as { instance?: Shared }).instance)
    // An older copy of the plugin, brought in by a dependency, publishes none
    .filter(instance => typeof instance !== 'undefined')
}

export function instanceNames(instances: readonly Shared[]): string[] {
  return instances.map(instance => instance.options.route.name)
}
