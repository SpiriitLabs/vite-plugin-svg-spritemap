import type {} from '@vitejs/devtools-kit'
import type { ServerResponse } from 'node:http'
import type { Logger, Plugin } from 'vite'
import type { DevtoolsSpritemap } from '@/helpers/devtools'
import type { Shared } from '@/types'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { hasVuePlugin } from '@plugins/vue'
import { createDevtoolsSnapshot } from '@/helpers/devtools'
import { log } from '@/helpers/log'

export const DEVTOOLS_DOCK_ID = 'vite-plugin-svg-spritemap'
export const DEVTOOLS_ROUTE = '__vite-plugin-svg-spritemap'
const PLUGIN_NAME = 'vite-plugin-svg-spritemap:devtools'

/** The logo as a mask: the dock paints it in the button colour, which turns to the primary colour while the panel is open */
function dockIcon(): string {
  const tiles = [
    [0, 0, 1],
    [116, 0, 0.35],
    [232, 0, 1],
    [0, 116, 0.35],
    [232, 116, 0.35],
    [0, 232, 1],
    [116, 232, 0.35],
    [232, 232, 1],
  ]
    .map(([x, y, opacity]) => `<rect x="${x}" y="${y}" width="88" height="88" rx="4" opacity="${opacity}"/>`)
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-36 -36 392 392"><g transform="translate(160 160) skewX(-10) translate(-160 -160)">${tiles}</g><path d="M143 112H162L145 208H126Z M176 112H195L178 208H159Z M118 133H214L210 153H114Z M110 168H206L202 188H106Z" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg>`
  return `mask:data:image/svg+xml,${encodeURIComponent(svg)}`
}

const DOCK_ICON = dockIcon()

const filterSVG = /\.svg$/
const filterQuery = /[?#].*$/
// Vite calls `hotUpdate` once per environment and once per instance for a
// single change: the panel is told once they have all settled
const NOTIFY_DELAY = 50

const assets: Record<string, { file: string, type: string }> = {
  '/': { file: 'index.html', type: 'text/html' },
  '/panel.js': { file: 'panel.js', type: 'text/javascript' },
  '/panel.css': { file: 'panel.css', type: 'text/css' },
}

export interface DevtoolsApi {
  snapshot: () => DevtoolsSpritemap
  notify: () => void
}

function collectDevtoolsApis(plugins: readonly { name: string, api?: unknown }[]): DevtoolsApi[] {
  // Matched by name: other plugins may expose an `api.devtools` too
  return plugins
    .filter(plugin => plugin.name === PLUGIN_NAME)
    .map(plugin => (plugin.api as { devtools: DevtoolsApi }).devtools)
}

export default function DevtoolsPlugin(shared: Shared): Plugin {
  let root = ''
  let base = '/'
  let vue = false
  let instances: DevtoolsApi[] = []
  let logger: Logger
  let enabled = false
  let dock: { update: (patch: { badge: string }) => void } | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const clients = new Set<ServerResponse>()

  const api: DevtoolsApi = {
    snapshot: () => createDevtoolsSnapshot(shared, root, vue),
    notify() {
      clearTimeout(timer)
      timer = setTimeout(() => {
        clients.forEach(res => res.write('data: update\n\n'))
        dock?.update({
          badge: badge(),
        })
      }, NOTIFY_DELAY)
    },
  }

  /** The first instance in plugin order serves the panel for all of them */
  function isLeader(): boolean {
    return instances[0] === api
  }

  function badge(): string {
    return String(instances.reduce((count, instance) => count + instance.snapshot().icons.length, 0))
  }

  return {
    name: PLUGIN_NAME,
    apply: 'serve',
    api: {
      devtools: api,
    },
    configResolved(config) {
      root = config.root
      base = config.base
      vue = hasVuePlugin(config.plugins)
      logger = config.logger
      // A config built by hand exposes no plugins: this instance is then alone
      const found = collectDevtoolsApis(config.plugins)
      instances = found.length > 0
        ? found
        : [api]
    },
    devtools: {
      setup(ctx) {
        if (!isLeader())
          return

        // Vite DevTools fails its own start on a setup that throws, and its kit is still 0.x
        try {
          dock = ctx.docks.register({
            id: DEVTOOLS_DOCK_ID,
            title: 'SVG Spritemap',
            description: 'Browse, copy and theme the icons of every spritemap',
            icon: DOCK_ICON,
            category: 'ui',
            type: 'iframe',
            url: `${base}${DEVTOOLS_ROUTE}/`,
            badge: badge(),
          })
          enabled = true
        }
        catch (error) {
          log({ level: 'warn', message: `The Vite DevTools panel could not be registered and stays off: ${error}`, logger })
        }
      },
    },
    configureServer(server) {
      if (!isLeader())
        return

      server.middlewares.use(`${base}${DEVTOOLS_ROUTE}`, async (req, res, next) => {
        if (!enabled || (req.method !== 'GET' && req.method !== 'HEAD'))
          return next()

        // req.url is always set on server requests
        /* v8 ignore next -- @preserve */
        const path = (req.url || '/').replace(filterQuery, '')

        if (path === '/api') {
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(JSON.stringify(instances.map(instance => instance.snapshot())))
          return
        }

        if (path === '/events') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          })
          res.write(': connected\n\n')
          clients.add(res)
          req.on('close', () => clients.delete(res))
          return
        }

        const asset = assets[path]
        if (!asset)
          return next()

        const dir = join(import.meta.dirname, import.meta.env.DEVTOOLS_DIR || '../../dist/devtools')
        // A rejection would go unhandled and stop the dev server
        await fs.readFile(join(dir, asset.file)).then((content) => {
          res.setHeader('Content-Type', `${asset.type}; charset=utf-8`)
          res.setHeader('Cache-Control', 'no-cache')
          res.end(content)
        }, next)
      })
    },
    async buildStart() {
      // DevTools may register the dock before the first scan ends: its badge would read 0.
      // Joins the scan the dev plugin starts in the same hook rather than running another
      await shared.svgManager?.updateAll()
      instances[0].notify()
    },
    hotUpdate({ file }) {
      // Runs after this instance's dev plugin has applied the change
      if (filterSVG.test(file))
        instances[0].notify()
    },
  }
}
