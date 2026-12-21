import type { Plugin } from 'vite'
import type { HMRUpdate } from '@/events'
import type { Options, Shared } from '@/types'
import { relative } from 'node:path'
import picomatch from 'picomatch'
import { isCSSRequest } from 'vite'
import { CLIENT_MODULE_ID, createClientModuleId, generateClientEntry, generateHMR } from '@/core/hmr'
import { iconIds } from '@/helpers/icons'
import { collectRouteNames, collectRouteUrls, createSpritemapModuleData, createSpritemapModuleIds, createSpritemapModuleSource, parseVirtualSpritemapId, spritemapModuleKind, unknownVirtualSpritemapError, virtualSpritemapFilter, virtualSpritemapIds } from '@/helpers/routeModule'
import { createIdFilterRegExp, createRouteFilterRegExp, createRouteModuleRegExp, createRouteRegExp } from '@/helpers/routeRegExp'
import { parseSvgQuery } from '@/helpers/svgQuery'

const filterSVG = /\.svg$/
// `?import`, `?t=…`, `#sprite-x`: never part of the route
const filterQuery = /[?#].*$/
// The cache-busting suffix appended to the route in dev
const filterRouteHash = /^__[\w-]+$/
const filterBodyClose = /<\/body\s*>/i

export default function DevPlugin(shared: Shared): Plugin {
  let routeNames: string[] = []
  let routeUrls: string[] = []
  // `server.origin`, which Vite strips of a trailing slash, is put on an asset
  // url the way Vite puts it on its own: in a stylesheet and on a url handed to
  // a script as a value, never on a string written in one (#140)
  let origin = ''
  const clientModuleId = createClientModuleId(shared.options.route.url)
  const event = 'vite-plugin-svg-spritemap:update'
  // Vue's `transformAssetUrls` turns a route reference into an import (#54)
  const routeModuleFilter = createRouteModuleRegExp(shared.options.route.url)
  // One module per shape a user can ask for; a raw route reference resolves to
  // `moduleIds.url`, the one `?url` asks for, so that spelling still collapses
  // onto a single id (#135)
  const moduleIds = createSpritemapModuleIds(shared.options.route.url)
  // Match any module (CSS, JS, compiled Vue/JSX templates, …) that references
  // the raw route so user-authored `/__spritemap#…` usages are rewritten to
  // the base-aware url in dev, not just stylesheet `url()` declarations.
  const routeFilter = createRouteFilterRegExp(shared.options.route.url)

  /**
   * Whether a request url targets the route or its `__<hash>` variant
   */
  function isSpritemapRequest(url: string): boolean {
    const pathname = url.replace(filterQuery, '')
    if (!pathname.startsWith(shared.routeUrlBase))
      return false

    const suffix = pathname.slice(shared.routeUrlBase.length)
    return suffix === '' || filterRouteHash.test(suffix)
  }

  /**
   * Whether an `If-None-Match` header names `etag`, weak or strong, or is `*`
   */
  function matchesEtag(header: string | undefined, etag: string): boolean {
    return typeof header === 'string'
      && header.split(',').some(tag => ['*', etag, `W/${etag}`].includes(tag.trim()))
  }

  /**
   * Vite strips `config.base` before resolving an import, but a consumer that
   * resolves ids itself (vite-node, which Nuxt renders through) does not (#138)
   */
  function withoutBase(id: string): string {
    const { routeUrl, routeUrlBase } = shared
    return routeUrlBase !== routeUrl && id.startsWith(routeUrlBase)
      ? routeUrl + id.slice(routeUrlBase.length)
      : id
  }

  // Vite calls `hotUpdate` once per environment for one change, and the manager
  // is shared: the first call applies it, the others reuse its outcome
  const iconUpdates = new Map<string, { timestamp: number, outcome: Promise<{ iconsChanged: boolean } | null> }>()

  /**
   * Apply a file change to the manager
   * @returns Whether the icon set changed, or null when the change was not ours
   */
  async function applyIconUpdate(file: string, type: 'create' | 'update' | 'delete'): Promise<{ iconsChanged: boolean } | null> {
    const svgManager = shared.svgManager!
    // `idify` reads the icon's content, so even a content edit can rename an
    // id: the set has to be compared, not inferred from the event type
    const iconsBefore = iconIds(svgManager.svgs)

    if (type === 'delete' && svgManager.has(file))
      await svgManager.delete(file)
    else if ((type === 'create' && !svgManager.has(file)) || (type === 'update' && svgManager.has(file)))
      await svgManager.update(file, type)
    else
      return null

    const iconsAfter = iconIds(svgManager.svgs)
    return {
      iconsChanged: iconsBefore.length !== iconsAfter.length
        || iconsBefore.some((id, index) => id !== iconsAfter[index]),
    }
  }

  return <Plugin>{
    name: 'vite-plugin-svg-spritemap:dev',
    apply: 'serve',
    config() {
      // The dep scanner resolves a dependency's imports through esbuild rather
      // than the plugin container, so a package importing the id would be
      // reported missing. `exclude` is read before that resolver runs (#135)
      return {
        optimizeDeps: {
          // Only the ids this instance answers, and only the query-less
          // spellings: `?url` / `?raw` are in Vite's own SPECIAL_QUERY_RE
          exclude: virtualSpritemapIds(shared.options.route.name),
        },
      }
    },
    configResolved(config) {
      routeNames = collectRouteNames(config.plugins, shared.options.route.name)
      routeUrls = collectRouteUrls(config.plugins, shared.options.route.url)
      origin = config.server.origin ?? ''
    },
    resolveId: {
      // `routeUrlBase` is only known at `configResolved`, after this filter is
      // built: gate loosely here, match exactly in the handler
      filter: {
        id: [
          createIdFilterRegExp(CLIENT_MODULE_ID),
          createIdFilterRegExp(clientModuleId),
          virtualSpritemapFilter,
          routeFilter,
        ],
      },
      handler(id) {
        if (id === CLIENT_MODULE_ID || id === clientModuleId)
          return id

        const virtual = parseVirtualSpritemapId(id)
        if (virtual) {
          if (virtual.name === shared.options.route.name)
            return moduleIds[virtual.kind]

          // Another instance owns it; every instance reaches the same verdict,
          // so whichever is asked first reports it once
          if (!routeNames.includes(virtual.name))
            this.error(unknownVirtualSpritemapError(id, routeNames))

          return
        }

        if (routeModuleFilter.test(withoutBase(id)))
          return moduleIds.url
      },
    },
    load: {
      filter: {
        id: [
          CLIENT_MODULE_ID,
          clientModuleId,
          moduleIds.object,
          moduleIds.url,
          moduleIds.raw,
        ].map(createIdFilterRegExp),
      },
      handler(id) {
        /* v8 ignore if -- @preserve */
        if (!shared.svgManager)
          return

        const svgManager = shared.svgManager
        const kind = spritemapModuleKind(moduleIds, id)
        if (kind) {
          return createSpritemapModuleSource(kind, createSpritemapModuleData(
            svgManager,
            shared.options,
            // Recomputed per load, so a stale importer still gets a served url
            () => `${origin}${shared.routeUrlBase}__${svgManager.hash}`,
          ))
        }

        // Every instance answers it alike, so whichever is asked first does
        if (id === CLIENT_MODULE_ID)
          return generateClientEntry(routeUrls)

        /* v8 ignore else -- @preserve */
        if (id === clientModuleId) {
          const optionsWithBase = {
            ...shared.options,
            route: { ...shared.options.route, url: shared.routeUrlBase },
          } satisfies Options
          return generateHMR(event, svgManager.spritemap, optionsWithBase, routeNames)
        }
      },
    },
    async buildStart() {
      await shared.svgManager?.updateAll()
      shared.svgManager?.directories.forEach(directory => this.addWatchFile(directory))
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // req.url is always set on server requests
        /* v8 ignore next -- @preserve */
        const isRoute = isSpritemapRequest(req.url || '')
        if ((req.method !== 'GET' && req.method !== 'HEAD') || !isRoute)
          return next()

        /* v8 ignore if -- @preserve */
        if (!shared.svgManager)
          return next()

        // Every hash answers with the current spritemap, so a response is only
        // ever reused after asking. The browser paints its copy meanwhile, and an
        // unchanged sprite costs an empty 304 instead of the whole file (#141)
        const etag = `"${shared.svgManager.hash}"`
        res.setHeader('ETag', etag)
        res.setHeader('Cache-Control', 'no-cache')
        res.setHeader('Access-Control-Allow-Origin', '*')

        if (matchesEtag(req.headers['if-none-match'], etag)) {
          res.statusCode = 304
          res.end()
          return
        }

        res.statusCode = 200
        res.setHeader('Content-Type', 'image/svg+xml')
        if (req.method === 'GET')
          res.write(shared.svgManager.spritemap, 'utf-8')
        res.end()
      })
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        /* v8 ignore if -- @preserve */
        if (!shared.svgManager)
          return html

        // Keep the raw, root-relative route here: Vite's own HTML processing
        // injects `config.base` into root-relative URLs, so prefixing it
        // ourselves would double the base. A leading `./` is swallowed so a
        // relative reference becomes root-relative and still gets the base.
        html = html.replace(
          createRouteRegExp(shared.routeUrl),
          `${shared.routeUrl}__${shared.svgManager.hash}`,
        )

        if (!html.includes(`src="${CLIENT_MODULE_ID}"`)) {
          const script = `<script type="module" src="${CLIENT_MODULE_ID}"></script>`
          // End tags are case-insensitive and may hold whitespace before `>`.
          // An entry that is a fragment has no body tag to sit in front of.
          html = filterBodyClose.test(html)
            ? html.replace(filterBodyClose, match => script + match)
            : html + script
        }

        return html
      },
    },
    async hotUpdate({ file, type, timestamp }) {
      /* v8 ignore if -- @preserve */
      if (!shared.svgManager)
        return

      if (!filterSVG.test(file))
        return
      const relativePath = relative(this.environment.config.root, file)
      const absolutePath = file

      const matchOptions = { windows: true }
      if (!picomatch.isMatch(relativePath, shared.svgManager.iconsPattern, matchOptions) && !picomatch.isMatch(absolutePath, shared.svgManager.iconsPattern, matchOptions))
        return

      let update = iconUpdates.get(file)
      if (!update || update.timestamp !== timestamp) {
        update = {
          timestamp,
          outcome: applyIconUpdate(file, type),
        }
        iconUpdates.set(file, update)
      }

      const outcome = await update.outcome
      if (!outcome)
        return

      this.environment.hot.send({
        type: 'custom',
        event,
        data: {
          route: { ...shared.options.route, url: shared.routeUrlBase },
          id: shared.svgManager.hash,
          spritemap: shared.options?.injectSvgOnDev ? shared.svgManager.spritemap : '',
        } satisfies HMRUpdate,
      })

      // Invalidated but not returned, the event above patches the page: a
      // reload still has to get the spritemap `injectSvgOnDev` bakes into it
      const client = shared.options.injectSvgOnDev && this.environment.moduleGraph.getModuleById(clientModuleId)
      if (client)
        this.environment.moduleGraph.invalidateModule(client)

      // The client above only rewrites urls already in the DOM, so it cannot fix
      // stale markup: the raw module always goes. The object module only goes
      // when the icon set changed, since its other field, the url, is answered
      // by the middleware whatever the hash it carries — the same reason the url
      // module is never invalidated. Neither module is accepted by an importer,
      // so returning one full-reloads the page, and an icon edit is meant to
      // patch in place (#135)
      const stale = [
        ...(outcome.iconsChanged
          ? [moduleIds.object]
          : []),
        moduleIds.raw,
      ]
        .map(id => this.environment.moduleGraph.getModuleById(id))
        .filter(module => typeof module !== 'undefined')

      stale.forEach(module => this.environment.moduleGraph.invalidateModule(module))

      return stale
    },
    transform: {
      filter: {
        code: routeFilter,
      },
      handler(code, id) {
        /* v8 ignore if -- @preserve */
        if (!shared.svgManager)
          return

        // The Vue plugin already bakes `config.base` and the cache-busting hash
        // into `?use` / `?view` output, so rewriting it here would double them.
        if (parseSvgQuery(id))
          return

        // in a script the reference may be an import specifier, which an
        // origin would turn into a url the browser fetches as a module
        const url = `${shared.routeUrlBase}__${shared.svgManager.hash}`
        return {
          code: code.replace(
            createRouteRegExp(shared.routeUrl),
            isCSSRequest(id)
              ? origin + url
              : url,
          ),
          map: null,
        }
      },
    },
  }
}
