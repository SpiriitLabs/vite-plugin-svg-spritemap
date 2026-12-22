import type { Shared } from '@/types'
import { DEFAULT_ROUTE_NAME } from '@helpers/routeModule'

/** The client module a page loads, a single one whatever the number of instances */
export const CLIENT_MODULE_ID = '/@vite-plugin-svg-spritemap/client'

/**
 * Id of the element `injectSvgOnDev` puts an instance's spritemap in. A single
 * instance, or the one named `spritemap` among several, keeps the id it always had
 */
export function injectedWrapperId(routeName: string, routeNames: string[]): string {
  return routeNames.length === 1 || routeName === DEFAULT_ROUTE_NAME
    ? 'vite-plugin-svg-spritemap'
    : `vite-plugin-svg-spritemap-${routeName}`
}

/** Source of `CLIENT_MODULE_ID`, which serves every instance in the config */
export function generateHMR(event: string, instances: Shared[]): string {
  const routeNames = instances.map(({ options }) => options.route.name)
  const injected = instances.flatMap(({ options, svgManager }) => options.injectSvgOnDev && svgManager
    ? [
        { name: options.route.name, spritemap: svgManager.spritemap },
      ]
    : [])
  const wrapperIds = Object.fromEntries(injected.map(({ name }) => [
    name,
    injectedWrapperId(name, routeNames),
  ]))

  const injectSvg = `
  const wrapperIds = ${JSON.stringify(wrapperIds)}
  const injectSvg = ({ name, spritemap }) => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = spritemap
    wrapper.id = wrapperIds[name]
    wrapper.style.display = 'none'

    // in place: with an icon id in two spritemaps, the first in the page is shown
    const oldWrapper = document.getElementById(wrapper.id)
    if (oldWrapper)
      oldWrapper.replaceWith(wrapper)
    else
      document.body.append(wrapper)
  }
  for (const sprite of ${JSON.stringify(injected)})
    injectSvg(sprite)`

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

  return `console.debug('[vite-plugin-svg-spritemap]', 'connected.')
    ${injected.length > 0
      ? injectSvg
      : ''}
    if (import.meta.hot) {
      import.meta.hot.on('${event}', data => {
        console.debug('[vite-plugin-svg-spritemap]', 'update for route ' + data.route.name)
        ${updateElements}
        ${injected.length > 0
          ? `// none for an instance that does not inject, nor for an older copy of the plugin
        if (wrapperIds[data.route.name])
          injectSvg({ name: data.route.name, spritemap: data.spritemap })`
          : ''}
      })
    }`
}
