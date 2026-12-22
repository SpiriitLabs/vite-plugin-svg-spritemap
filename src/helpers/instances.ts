import type { Plugin } from 'vite'
import type { Shared } from '@/types'

export const COMMON_PLUGIN_NAME = 'vite-plugin-svg-spritemap:common'

/** What an instance publishes on its common plugin, for the others to find it */
export interface InstanceApi {
  /** What 7.3 publishes, and reads on the other instances: has to stay */
  routeName: string
  instance: Shared
}

/**
 * Read from the resolved plugins rather than a module-level registry, which would
 * accumulate across runs the way `updateAll()` used to (#124). A dependency can
 * bring an older copy of the plugin, which publishes less, or nothing before 7.3
 */
function publishedApis(plugins: readonly Plugin[]): Partial<InstanceApi>[] {
  return plugins
    .filter(plugin => plugin.name === COMMON_PLUGIN_NAME)
    .map(plugin => plugin.api ?? {})
}

/** Every instance in a config, in plugin order, older copies of the plugin left out */
export function collectInstances(plugins: readonly Plugin[] = []): Shared[] {
  return publishedApis(plugins).flatMap(({ instance }) => instance ?? [])
}

/** The route name of every instance in a config, older copies of the plugin included */
export function collectRouteNames(plugins: readonly Plugin[] = []): string[] {
  return publishedApis(plugins).flatMap(({ routeName }) => routeName ?? [])
}
