import type { InlineConfig, ViteDevServer } from 'vite'
import { createServer } from 'vite'

/**
 * Start a dev server on an inline config, and give back the url it listens on,
 * without its trailing slash. The requested port may be taken, in which case Vite
 * falls back to a free one: always reach the server through that url.
 */
export async function startDevServer(config: InlineConfig): Promise<{
  server: ViteDevServer
  url: string
}> {
  const server = await createServer({
    configFile: false,
    ...config,
    // No test imports a dependency that needs pre-bundling, and the async dep-scan
    // races `server.close()` ("server is being restarted or closed")
    optimizeDeps: { noDiscovery: true },
  })
  await server.listen()

  return {
    server,
    url: server.resolvedUrls!.local[0].replace(/\/$/, ''),
  }
}
