import type { IncomingMessage, ServerResponse } from 'node:http'
import type { DevtoolsContext, DevtoolsPanel, PanelHost } from '@/helpers/devtoolsContract'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { createSettings } from './settings'

const DOCK_ID = 'vite-plugin-svg-spritemap'

const filterQuery = /[?#].*$/
// Vite calls `hotUpdate` once per environment for a single change: the panel is
// told once they have all settled
const NOTIFY_DELAY = 50
// The most a browser sends in a request it keeps alive, as the panel does
const MAX_BODY = 64 * 1024

// Reached from `src/` as well as from `dist/`
const PANEL_DIR = join(import.meta.dirname, '../dist/panel')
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

/** Registers the dock of the panel, and gives back what serves it. `@spiriit/vite-plugin-svg-spritemap` calls it */
export function createPanel(ctx: DevtoolsContext, host: PanelHost): DevtoolsPanel {
  const clients = new Set<ServerResponse>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function badge(): string {
    return String(host.spritemaps().reduce((count, { icons }) => count + icons.length, 0))
  }

  function send(event: string, data: string): void {
    clients.forEach(res => res.write(`event: ${event}\ndata: ${data}\n\n`))
  }

  const settings = createSettings(ctx, DOCK_ID, host.root)
  const dock = ctx.docks.register({
    id: DOCK_ID,
    title: 'SVG Spritemap',
    description: 'Browse, copy and theme the icons of every spritemap',
    icon: host.icon,
    category: 'ui',
    type: 'iframe',
    url: host.url,
    badge: badge(),
  })

  return {
    async handle(req, res, next) {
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
        res.end(JSON.stringify(host.spritemaps()))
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

      // A rejection would go unhandled and stop the dev server
      await fs.readFile(join(PANEL_DIR, asset.file)).then((content) => {
        res.setHeader('Content-Type', `${asset.type}; charset=utf-8`)
        res.setHeader('Cache-Control', 'no-cache')
        res.end(content)
      }, next)
    },
    notify() {
      clearTimeout(timer)
      timer = setTimeout(() => {
        clients.forEach(res => res.write('data: update\n\n'))
        dock.update({
          badge: badge(),
        })
      }, NOTIFY_DELAY)
    },
  }
}

/**
 * Does nothing. Vite DevTools asks to add any package it installs to the Vite config: this one
 * doesn't need it, and a config that follows the advice still has to load
 */
export default function SvgSpritemapDevtools(): { name: string } {
  return { name: 'vite-devtools-svg-spritemap' }
}
