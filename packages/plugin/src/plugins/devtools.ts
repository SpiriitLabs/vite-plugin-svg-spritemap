import type {} from '@vitejs/devtools-kit'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Logger, Plugin } from 'vite'
import type { DevtoolsSpritemap } from '@/helpers/devtools'
import type { Shared } from '@/types'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { hasVuePlugin } from '@plugins/vue'
import { createDevtoolsSnapshot } from '@/helpers/devtools'
import { createSettings } from '@/helpers/devtoolsSettings'
import { log } from '@/helpers/log'

export const DEVTOOLS_DOCK_ID = 'vite-plugin-svg-spritemap'
export const DEVTOOLS_ROUTE = '__vite-plugin-svg-spritemap'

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
// Vite calls `hotUpdate` once per environment for a single change: the panel is
// told once they have all settled
const NOTIFY_DELAY = 50
// The most a browser sends in a request it keeps alive, as the panel does
const MAX_BODY = 64 * 1024

const assets: Record<string, { file: string, type: string }> = {
  '/': { file: 'index.html', type: 'text/html' },
  '/panel.js': { file: 'panel.js', type: 'text/javascript' },
  '/panel.css': { file: 'panel.css', type: 'text/css' },
}

/** Rejects when the body is not JSON, which one cut at the limit no longer is */
async function readBody(req: IncomingMessage): Promise<unknown> {
  let body = ''
  for await (const chunk of req.setEncoding('utf8'))
    body = (body + chunk).slice(0, MAX_BODY)
  return JSON.parse(body)
}

export default function DevtoolsPlugin(shared: Shared): Plugin {
  let root = ''
  let base = '/'
  let vue = false
  let logger: Logger
  /** Set once the dock is registered */
  let settings: ReturnType<typeof createSettings> | undefined
  let dock: { update: (patch: { badge: string }) => void } | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const clients = new Set<ServerResponse>()

  /** The first instance in plugin order serves the panel for all of them */
  function isLeader(): boolean {
    return shared.instances[0] === shared
  }

  function snapshots(): DevtoolsSpritemap[] {
    return shared.instances.map(instance => createDevtoolsSnapshot(instance, root, vue))
  }

  function badge(): string {
    return String(snapshots().reduce((count, { icons }) => count + icons.length, 0))
  }

  function send(event: string, data: string): void {
    clients.forEach(res => res.write(`event: ${event}\ndata: ${data}\n\n`))
  }

  function notify(): void {
    clearTimeout(timer)
    timer = setTimeout(() => {
      clients.forEach(res => res.write('data: update\n\n'))
      dock?.update({
        badge: badge(),
      })
    }, NOTIFY_DELAY)
  }

  return {
    name: 'vite-plugin-svg-spritemap:devtools',
    apply: 'serve',
    configResolved(config) {
      root = config.root
      base = config.base
      vue = hasVuePlugin(config.plugins)
      logger = config.logger
    },
    devtools: {
      setup(ctx) {
        if (!isLeader())
          return

        // Vite DevTools fails its own start on a setup that throws, and its kit is still 0.x
        try {
          const saved = createSettings(ctx, DEVTOOLS_DOCK_ID, root)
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
          settings = saved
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
        if (!settings)
          return next()

        // req.url is always set on server requests
        /* v8 ignore next -- @preserve */
        const path = (req.url || '/').replace(filterQuery, '')

        // Not a POST, which another site could send without the CORS check of Vite
        if (path === '/settings' && req.method === 'PATCH') {
          try {
            const changes = await readBody(req)
            await settings.save(changes)
            send('settings', JSON.stringify(changes))
            res.statusCode = 204
          }
          catch {
            res.statusCode = 400
          }
          res.end()
          return
        }

        if (req.method !== 'GET' && req.method !== 'HEAD')
          return next()

        if (path === '/api') {
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(JSON.stringify(snapshots()))
          return
        }

        if (path === '/settings') {
          await settings.read().then((saved) => {
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Cache-Control', 'no-cache')
            res.end(JSON.stringify(saved))
          }, next)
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
      if (!isLeader())
        return

      // DevTools may register the dock before the first scan ends: its badge would read 0.
      // Joins the scan each dev plugin starts in the same hook rather than running another
      await Promise.all(shared.instances.map(instance => instance.svgManager?.updateAll()))
      notify()
    },
    hotUpdate: {
      // After the dev plugin of every instance has applied the change
      order: 'post',
      handler({ file }) {
        if (isLeader() && filterSVG.test(file))
          notify()
      },
    },
  }
}
