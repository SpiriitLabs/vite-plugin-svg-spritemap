import type { Shared } from '@/types'

/** The client module a page loads, a single one whatever the number of instances */
export const CLIENT_MODULE_ID = '/@vite-plugin-svg-spritemap/client'

const WRAPPER_ID = 'vite-plugin-svg-spritemap'

/** Id of the element each instance injects its spritemap in, the ones that don't inject left out */
export function createWrapperIds(instances: Shared[]): Map<Shared, string> {
  const ids = new Map<Shared, string>()
  const taken = new Set<string>()

  for (const instance of instances) {
    const { injectSvgOnDev, route } = instance.options
    if (!injectSvgOnDev)
      continue

    // The first one keeps the id a single instance has
    const base = taken.size === 0
      ? WRAPPER_ID
      : `${WRAPPER_ID}-${route.name}`
    // Instances can share a route name, and even a route
    let id = base
    for (let suffix = 2; taken.has(id); suffix++)
      id = `${base}-${suffix}`

    taken.add(id)
    ids.set(instance, id)
  }

  return ids
}

/** Source of `CLIENT_MODULE_ID`, which serves every instance in the config */
export function generateHMR(event: string, instances: Shared[]): string {
  const injected = Array.from(createWrapperIds(instances), ([{ svgManager }, wrapperId]) => ({
    wrapperId,
    spritemap: svgManager!.spritemap,
  }))

  const injectSvg = `
  const injectSvg = ({ wrapperId, spritemap }) => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = spritemap
    wrapper.id = wrapperId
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
          ? `// none from an instance that does not inject, or from an older copy of the plugin
        if (data.wrapperId)
          injectSvg(data)`
          : ''}
      })
    }`
}
