import type { Shared, StylesLang } from '@/types'
import { relative } from 'node:path'
import { normalizePath } from 'vite'
import { isStylesKey } from '@/helpers/escape'
import { resolvesSpritemap, usesCurrentColor } from '@/helpers/variables'

export interface DevtoolsIcon {
  id: string
  symbolId: string
  /** From the Vite root, or absolute when it is on another Windows drive */
  file: string
  width: number
  height: number
  viewBox: number[]
  variables?: Record<string, string>
  /** Set when the icon paints with `currentColor`, so the panel offers a color to try */
  currentColor?: true
  /** Set when the stylesheet leaves the icon out, its language being unable to hold the id: the mixin has nothing to look up */
  noMixin?: true
}

export interface DevtoolsSpritemap {
  /** Tells it apart from the others: two instances can share a name, and even a route */
  id: string
  name: string
  /** The Vite root, which the `file` of an icon starts from */
  root: string
  /** The route as written in the user's code */
  route: string
  /** Where the dev server serves the current spritemap */
  href: string
  prefix: string
  /** Whether the served spritemap keeps each `var()`, so a `<use>` can be themed live */
  themable: boolean
  /** Whether an icon can be shown through its `-view` fragment */
  view: boolean
  /** The mixin of the generated stylesheet, when there is one to call */
  mixin?: { lang: Exclude<StylesLang, 'css'>, name: string }
  /** Set when `@vitejs/plugin-vue` is in the config, so an icon loads as a component (`*.svg?use`) */
  vue?: true
  icons: DevtoolsIcon[]
}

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
    icons,
  }
}
