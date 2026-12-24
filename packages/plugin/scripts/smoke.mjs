// Builds a fixture through the published entry point with plain `node`, for the
// Node versions `engines` accepts but the test toolchain refuses to run on
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'
import { build, version } from 'vite'

const root = fileURLToPath(new URL('../test/fixtures/basic', import.meta.url))
const tmp = await mkdtemp(join(tmpdir(), 'spritemap-smoke-'))
const styles = join(tmp, 'spritemap.scss')

try {
  const result = await build({
    root,
    logLevel: 'error',
    plugins: [
      VitePluginSvgSpritemap('./svg/*.svg', { styles }),
    ],
    build: {
      write: false,
      rollupOptions: {
        input: join(root, 'import-spritemap.js'),
        preserveEntrySignatures: 'strict',
      },
    },
  })

  const output = (Array.isArray(result)
    ? result[0]
    : result).output
  const sprite = output.find(file => file.type === 'asset' && /spritemap\.[\w-]+\.svg$/.test(file.fileName))
  assert.ok(sprite, 'no spritemap asset was emitted')
  assert.match(String(sprite.source), /<symbol[^>]* id="sprite-vite"/)

  const chunk = output.find(file => file.type === 'chunk')
  assert.ok(chunk.code.includes(sprite.fileName), 'the route reference was not rewritten')

  assert.match(await readFile(styles, 'utf8'), /\$sprites:/)

  // Nothing but Vite DevTools loads it: a syntax this Node lacks would go unseen
  const { createPanel } = await import(new URL('../../devtools/dist/index.mjs', import.meta.url))
  assert.equal(typeof createPanel, 'function')

  console.log(`smoke ok: node ${process.version}, vite ${version}`)
}
finally {
  await rm(tmp, { recursive: true, force: true })
}
