import type { Rollup } from 'vite'
import { glob } from 'tinyglobby'
import { createBuilder } from 'vite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SVGManager } from '../src/core/svgManager'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'

vi.mock('tinyglobby', async importOriginal => ({
  ...await importOriginal<typeof import('tinyglobby')>(),
  glob: vi.fn((await importOriginal<typeof import('tinyglobby')>()).glob),
}))

// Nuxt hands its plugins over in the inline config, so every environment runs the
// same instances, and it builds client and ssr concurrently (#144)
async function buildConcurrently(name: string, assetsDir: Record<string, string> = {}) {
  const entry = getPath('./fixtures/basic/import-spritemap.js')
  const outputs: Record<string, Rollup.RollupOutput> = {}

  const builder = await createBuilder({
    root: getPath('./fixtures/basic'),
    logLevel: 'silent',
    plugins: [
      VitePluginSvgSpritemap(getPath('./fixtures/basic/svg/*.svg')),
    ],
    environments: {
      client: {
        build: {
          outDir: getPath(`./fixtures/basic/dist/${name}/client`),
          assetsDir: assetsDir.client,
          // the fixture only exports, which an app build would otherwise drop
          rollupOptions: { input: entry, preserveEntrySignatures: 'strict' },
        },
      },
      ssr: {
        build: {
          outDir: getPath(`./fixtures/basic/dist/${name}/ssr`),
          assetsDir: assetsDir.ssr,
          ssr: entry,
        },
      },
    },
    builder: {
      async buildApp(builder) {
        await Promise.all(Object.values(builder.environments).map(async (environment) => {
          outputs[environment.name] = await builder.build(environment) as Rollup.RollupOutput
        }))
      },
    },
  })

  await builder.buildApp()
  return outputs
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('concurrent environment builds', () => {
  it('points every environment at the spritemap its own build emitted', async () => {
    const outputs = await buildConcurrently('concurrent_environments')

    for (const name of ['client', 'ssr']) {
      const chunk = outputs[name].output.find(file => file.type === 'chunk')
      const code = chunk && 'code' in chunk
        ? chunk.code
        : ''
      // Vite 7's minifier keeps the template literal, Vite 8's folds it into one string
      expect(code).toMatch(/\/assets\/spritemap\.[\w-]+\.svg/)
      expect(code).toContain('#sprite-vite')
    }
  })

  it('reads each environment its own assetsDir', async () => {
    const outputs = await buildConcurrently('concurrent_environments_assets', {
      client: 'client-assets',
      ssr: 'server-assets',
    })

    for (const [name, assetsDir] of [
      ['client', 'client-assets'],
      ['ssr', 'server-assets'],
    ]) {
      const chunk = outputs[name].output.find(file => file.type === 'chunk')
      expect(chunk && 'code' in chunk && chunk.code).toContain(`/${assetsDir}/spritemap.`)
    }
  })

  // A slow runner can start the second build's scan while the first one is still
  // writing its style file, after loading its icons but before reading the sprite.
  // Forced here: the second scan waits for that write, which waits for the second
  // scan to reset the set and start reloading it, or gives up when no scan comes
  it('emits the same full spritemap when a second scan lands before the first reads it', async () => {
    let releaseScan!: () => void
    const firstScanWriting = new Promise<void>((resolve) => {
      releaseScan = resolve
    })
    let secondScanLoading!: () => void
    const secondScanStarted = new Promise<void>((resolve) => {
      secondScanLoading = resolve
    })

    const realGlob = vi.mocked(glob).getMockImplementation()!
    let scans = 0
    vi.mocked(glob).mockImplementation(async (...args) => {
      const scan = ++scans
      if (scan === 2)
        await firstScanWriting
      return realGlob(...args).finally(() => {
        if (scan === 2)
          setTimeout(secondScanLoading)
      })
    })

    const prototype = SVGManager.prototype as unknown as { createFileStyle: () => Promise<void> }
    const createFileStyle = prototype.createFileStyle
    vi.spyOn(prototype, 'createFileStyle').mockImplementation(async function (this: SVGManager) {
      releaseScan()
      await Promise.race([
        secondScanStarted,
        new Promise(resolve => setTimeout(resolve, 200)),
      ])
      return createFileStyle.apply(this)
    })

    const outputs = await buildConcurrently('concurrent_environments_scan')
    // an ssr build emits no asset, so its chunk is compared on the url it points at
    const urls = Object.values(outputs).map((output) => {
      const chunk = output.output.find(file => file.type === 'chunk')
      return chunk && 'code' in chunk && chunk.code.match(/\/assets\/spritemap\.[\w-]+\.svg/)?.[0]
    })
    const sprite = outputs.client.output.find(file => file.fileName.endsWith('.svg'))

    expect(urls[0]).toBe(urls[1])
    expect(`/${sprite?.fileName}`).toBe(urls[0])
    expect(sprite && 'source' in sprite && String(sprite.source).match(/<symbol /g)).toHaveLength(4)
  })
})
