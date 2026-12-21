import type { Options } from '@/types'
import { DEFAULT_ROUTE_NAME } from '@helpers/routeModule'

/** The client module a page loads, the same for every instance */
export const CLIENT_MODULE_ID = '/@vite-plugin-svg-spritemap/client'

/**
 * The client module of one instance, which `CLIENT_MODULE_ID` imports. The `.js`
 * keeps a route such as `/sprite.svg` from being served as an asset
 */
export function createClientModuleId(routeUrl: string): string {
  return `${CLIENT_MODULE_ID}${routeUrl}.js`
}

/**
 * Id of the element `injectSvgOnDev` puts an instance's spritemap in. A single
 * instance, or the one named `spritemap` among several, keeps the id it always had
 */
export function injectedWrapperId(routeName: string, routeNames: string[]): string {
  return routeNames.length === 1 || routeName === DEFAULT_ROUTE_NAME
    ? 'vite-plugin-svg-spritemap'
    : `vite-plugin-svg-spritemap-${routeName}`
}

/** Source of `CLIENT_MODULE_ID`: the client module of every instance in the config */
export function generateClientEntry(routeUrls: string[]): string {
  return [
    ...routeUrls.map(url => `import ${JSON.stringify(createClientModuleId(url))}`),
    `console.debug('[vite-plugin-svg-spritemap]', 'connected.')`,
  ].join('\n')
}

/** Source of one instance's client module, which only handles the updates of its own route */
export function generateHMR(event: string, spritemap: string | undefined, options: Options, routeNames: string[]) {
  const wrapperId = JSON.stringify(injectedWrapperId(options.route.name, routeNames))
  const injectSvg = `
  const injectSvg = (data) => {
    const oldWrapper = document.getElementById(${wrapperId})
    if (oldWrapper)
      oldWrapper.remove()

    const wrapper = document.createElement('div')
    wrapper.innerHTML = data.spritemap
    wrapper.id = ${wrapperId}
    wrapper.style.display = 'none'
    document.body.append(wrapper)
  }`

  const updateElements = `
  const elements = document.querySelectorAll(
    '[src*="' + data.route.url + '"], [href*="' + data.route.url + '"], [*|href*="' + data.route.url + '"]'
  )

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]
    const attributes = ['href', 'src', 'xlink:href']
    for (const attr of attributes) {
      if (!el.hasAttribute(attr)) continue
      const value = el.getAttribute(attr)
      if (!value) continue
      const routeIdx = value.indexOf(data.route.url)
      if (routeIdx === -1) continue
      const prefix = value.substring(0, routeIdx)
      const hashIdx = value.indexOf('#', routeIdx)
      if (hashIdx === -1) continue
      // only the route and its hash: a longer route that merely starts like
      // this one, '/__spritemap' for '/__sprite', belongs to another instance
      const suffix = value.substring(routeIdx + data.route.url.length, hashIdx)
      if (suffix && !/^__[\\w-]+$/.test(suffix)) continue
      const hash = value.substring(hashIdx + 1)
      el.setAttribute(attr, prefix + data.route.url + '__' + data.id + '#' + hash)
    }
  }`

  return `${options.injectSvgOnDev ? injectSvg : ''}
    ${options.injectSvgOnDev
      ? `injectSvg(${JSON.stringify({ spritemap })})`
      : ''}
    if (import.meta.hot) {
      import.meta.hot.on('${event}', data => {
        // the name, not the url: the dev transform would rewrite a route in this source
        if (data.route.name !== ${JSON.stringify(options.route.name)})
          return
        console.debug('[vite-plugin-svg-spritemap]', 'update for route ' + data.route.name)
        ${updateElements}
        ${options.injectSvgOnDev ? 'injectSvg(data)' : ''}
      })
    }`
}
