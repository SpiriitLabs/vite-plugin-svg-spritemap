import type { DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import type { Shared } from '@/types'
import { relative } from 'node:path'
import { normalizePath } from 'vite'
import { isStylesKey } from '@/helpers/escape'
import { resolvesSpritemap, usesCurrentColor } from '@/helpers/variables'

/** What the DevTools panel shows for one instance */
export function createDevtoolsSnapshot(shared: Shared, root: string, vue: boolean): DevtoolsSpritemap {
  const svgManager = shared.svgManager
  const { output, styles } = shared.options
  const mixin = styles
    && styles.lang !== 'css'
    && (styles.include === true || (styles.include !== false && styles.include.includes('mixin')))
    ? { lang: styles.lang, name: styles.names.mixin }
    : undefined

  const icons = svgManager
    ? Array.from(svgManager.svgs.values(), svg => ({
        id: svg.id,
        symbolId: shared.options.prefix + svg.id,
        file: normalizePath(relative(root, svg.filePath)),
        width: svg.width,
        height: svg.height,
        viewBox: svg.viewBox,
        ...(svg.variables && { variables: svg.variables.defaults }),
        ...(usesCurrentColor(svg.source) && { currentColor: true as const }),
        ...(mixin && !isStylesKey(mixin.lang, svg.id) && { noMixin: true as const }),
      }))
    : []

  return {
    id: `${shared.instances.indexOf(shared)}:${shared.routeUrl}`,
    name: shared.options.route.name,
    root: normalizePath(root),
    route: shared.routeUrl,
    href: svgManager
      ? `${shared.routeUrlBase}__${svgManager.hash}`
      : shared.routeUrlBase,
    prefix: shared.options.prefix,
    themable: !resolvesSpritemap(shared.options.variables),
    // A fragment needs the `<use>` that draws the icon as much as its `<view>`
    view: output !== false && output.view && output.use,
    ...(mixin && { mixin }),
    ...(vue && output !== false && { vue: true as const }),
    ...(output === false && { noOutput: true as const }),
    icons,
  }
}
