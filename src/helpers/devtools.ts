import type { Shared } from '@/types'
import { relative } from 'node:path'
import { normalizePath } from 'vite'

export interface DevtoolsIcon {
  id: string
  symbolId: string
  file: string
  width: number
  height: number
  viewBox: number[]
  variables?: Record<string, string>
}

export interface DevtoolsSpritemap {
  name: string
  /** The route as written in the user's code */
  route: string
  /** Where the dev server serves the current spritemap */
  href: string
  prefix: string
  icons: DevtoolsIcon[]
}

/** What the DevTools panel shows for one instance */
export function createDevtoolsSnapshot(shared: Shared, root: string): DevtoolsSpritemap {
  const svgManager = shared.svgManager
  const icons = svgManager
    ? Array.from(svgManager.svgs.values(), svg => ({
        id: svg.id,
        symbolId: shared.options.prefix + svg.id,
        file: normalizePath(relative(root, svg.filePath)),
        width: svg.width,
        height: svg.height,
        viewBox: svg.viewBox,
        ...(svg.variables && { variables: svg.variables.defaults }),
      }))
    : []

  return {
    name: shared.options.route.name,
    route: shared.routeUrl,
    href: svgManager
      ? `${shared.routeUrlBase}__${svgManager.hash}`
      : shared.routeUrlBase,
    prefix: shared.options.prefix,
    icons,
  }
}
