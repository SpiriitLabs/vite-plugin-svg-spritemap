import type {} from '@vitejs/devtools-kit'
import type { Plugin, ResolvedConfig } from 'vite'
import type { DevtoolsPanel, DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import type { Shared } from '@/types'
import { hasVuePlugin } from '@plugins/vue'
import { createDevtoolsSnapshot } from '@/helpers/devtools'
import { DEVTOOLS_PACKAGE, loadPanel } from '@/helpers/devtoolsPackage'
import { DOCK_ICON } from '@/helpers/dockIcon'
import { log } from '@/helpers/log'

export const DEVTOOLS_ROUTE = '__vite-plugin-svg-spritemap'

const filterSVG = /\.svg$/

export default function DevtoolsPlugin(shared: Shared): Plugin {
  let config: ResolvedConfig
  /** Set once Vite DevTools has set the plugin up, in a project that has the package of the panel */
  let panel: DevtoolsPanel | undefined

  /** The instances the panel lists: the first one, in plugin order, serves it for all of them */
  function listed(): Shared[] {
    return shared.instances.filter(({ options }) => options.devtools)
  }

  function isLeader(): boolean {
    return listed()[0] === shared
  }

  function spritemaps(): DevtoolsSpritemap[] {
    const vue = hasVuePlugin(config.plugins)
    return listed().map(instance => createDevtoolsSnapshot(instance, config.root, vue))
  }

  return {
    name: 'vite-plugin-svg-spritemap:devtools',
    apply: 'serve',
    configResolved(_config) {
      config = _config
    },
    devtools: {
      // Shown while the package is missing. Vite DevTools merges the ones of several instances
      suggestions: [
        { package: DEVTOOLS_PACKAGE, title: 'SVG Spritemap', icon: DOCK_ICON },
      ],
      async setup(ctx) {
        if (!isLeader())
          return

        // Vite DevTools fails its own start on a setup that throws, and its kit is still 0.x
        try {
          const createPanel = await loadPanel(config.root)
          panel = createPanel?.(ctx, {
            root: config.root,
            url: `${config.base}${DEVTOOLS_ROUTE}/`,
            icon: DOCK_ICON,
            spritemaps,
          })
        }
        catch (error) {
          log({ level: 'warn', message: `The Vite DevTools panel could not be registered and stays off: ${error}`, logger: config.logger })
        }
      },
    },
    configureServer(server) {
      if (!isLeader())
        return

      server.middlewares.use(`${config.base}${DEVTOOLS_ROUTE}`, (req, res, next) => {
        if (panel)
          panel.handle(req, res, next)
        else
          next()
      })
    },
    async buildStart() {
      if (!isLeader())
        return

      // DevTools may register the dock before the first scan ends: its badge would read 0.
      // Joins the scan each dev plugin starts in the same hook rather than running another
      await Promise.all(listed().map(instance => instance.svgManager?.updateAll()))
      panel?.notify()
    },
    hotUpdate: {
      // After the dev plugin of every instance has applied the change
      order: 'post',
      handler({ file }) {
        if (filterSVG.test(file))
          panel?.notify()
      },
    },
  }
}
