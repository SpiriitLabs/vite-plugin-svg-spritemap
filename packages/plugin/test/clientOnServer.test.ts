import type { HMRUpdate } from '../src/events'
import { setTimeout as wait } from 'node:timers/promises'
import { isRunnableDevEnvironment } from 'vite'
import { expect, it } from 'vitest'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'
import { startDevServer } from './helpers/server'

const CLIENT = '/@vite-plugin-svg-spritemap/client'

// SvelteKit has no html entry to inject the script in: a component imports it, on the server too
it.each([
  true,
  false,
])('does nothing on the server, with injectSvgOnDev set to %s', async (injectSvgOnDev) => {
  const { server } = await startDevServer({
    root: getPath('./fixtures/basic'),
    logLevel: 'silent',
    server: { port: 5320 },
    plugins: [
      VitePluginSvgSpritemap(getPath('./fixtures/basic/svg/*.svg'), {
        styles: false,
        injectSvgOnDev,
      }),
    ],
  })
  const rejections: unknown[] = []
  const onRejection = (reason: unknown) => rejections.push(reason)
  process.on('unhandledRejection', onRejection)

  try {
    const { ssr, client } = server.environments
    if (!isRunnableDevEnvironment(ssr))
      throw new Error('the default ssr environment runs its modules')

    await expect(ssr.runner.import(CLIENT)).resolves.toBeDefined()

    ssr.hot.send({
      type: 'custom',
      event: 'vite-plugin-svg-spritemap:update',
      data: {
        id: 'hash',
        route: { name: 'spritemap', url: '/__spritemap' },
        spritemap: '<svg></svg>',
      } satisfies HMRUpdate,
    })
    await wait(100)
    expect(rejections).toEqual([])

    expect((await client.transformRequest(CLIENT))?.code).toContain('document.querySelectorAll')
  }
  finally {
    process.off('unhandledRejection', onRejection)
    await server.close()
  }
})
