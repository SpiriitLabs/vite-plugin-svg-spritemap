const SVG_NS = 'http://www.w3.org/2000/svg'
const STORAGE_KEY = 'vite-plugin-svg-spritemap:devtools'

const list = document.querySelector('[data-list]')
const empty = document.querySelector('[data-empty]')
const summary = document.querySelector('[data-summary]')
const search = document.querySelector('[data-search]')
const toast = document.querySelector('[data-toast]')

const settings = {
  copy: 'name',
  bg: 'theme',
  ...readSettings(),
}
const collapsed = new Set(settings.collapsed)
let spritemaps = []

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
  }
  catch {
    return {}
  }
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      copy: settings.copy,
      bg: settings.bg,
      collapsed: [...collapsed],
    }))
  }
  catch {}
}

function h(tag, attributes = {}, children = []) {
  const svg = ['svg', 'use', 'path'].includes(tag)
  const element = svg
    ? document.createElementNS(SVG_NS, tag)
    : document.createElement(tag)
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== false && value != null) {
      element.setAttribute(key, value === true
        ? ''
        : String(value))
    }
  }
  element.append(...children)
  return element
}

function plural(count, word) {
  return `${count} ${word}${count === 1
    ? ''
    : 's'}`
}

function copyText(spritemap, icon) {
  if (settings.copy === 'symbol')
    return icon.symbolId
  if (settings.copy === 'use')
    return `<svg><use href="${spritemap.route}#${icon.symbolId}"/></svg>`
  return icon.id
}

function renderIcon(spritemap, icon) {
  const [x = 0, y = 0, width = icon.width, height = icon.height] = icon.viewBox
  const variables = Object.entries(icon.variables ?? {})

  const preview = h('span', { 'class': 'preview', 'aria-hidden': 'true' }, [
    h('svg', { viewBox: `${x} ${y} ${width} ${height}` }, [
      h('use', { href: `${spritemap.href}#${icon.symbolId}` }),
    ]),
  ])

  const meta = h('span', { class: 'meta' }, [
    h('span', {}, [`${icon.width}×${icon.height}`]),
  ])
  if (variables.length > 0) {
    meta.append(h('span', {
      class: 'badge',
      title: variables.map(([name, value]) => `--${name}: ${value}`).join('\n'),
    }, [`var ${variables.length}`]))
  }

  const button = h('button', {
    'type': 'button',
    'class': 'icon',
    'title': icon.file,
    'data-name': icon.id.toLowerCase(),
  }, [
    preview,
    h('span', { class: 'label' }, [
      h('span', { class: 'name' }, [icon.id]),
      meta,
    ]),
  ])
  button.addEventListener('click', () => copy(button, copyText(spritemap, icon)))

  return h('li', {}, [button])
}

function renderSpritemap(spritemap) {
  const details = h('details', {
    'class': 'sprite',
    'open': !collapsed.has(spritemap.name),
    'data-sprite': spritemap.name,
  }, [
    h('summary', {}, [
      h('svg', { 'class': 'chevron', 'viewBox': '0 0 24 24', 'aria-hidden': 'true' }, [
        h('path', { d: 'm9 6 6 6-6 6' }),
      ]),
      h('span', { class: 'sprite-name' }, [spritemap.name]),
      h('span', { class: 'sprite-route' }, [spritemap.route]),
      h('span', { 'class': 'count', 'data-count': '' }, [
        String(spritemap.icons.length),
      ]),
    ]),
    h('ul', { class: 'grid' }, spritemap.icons.map(icon => renderIcon(spritemap, icon))),
  ])

  details.addEventListener('toggle', () => {
    if (details.open)
      collapsed.delete(spritemap.name)
    else
      collapsed.add(spritemap.name)
    saveSettings()
  })

  return details
}

function render() {
  list.replaceChildren(...spritemaps.map(renderSpritemap))
  list.removeAttribute('aria-busy')
  filter()
}

function filter() {
  const query = search.value.trim().toLowerCase()
  let total = 0
  let visible = 0

  for (const section of list.querySelectorAll('[data-sprite]')) {
    let matches = 0
    const items = section.querySelectorAll('li')
    for (const item of items) {
      const match = item.firstElementChild.dataset.name.includes(query)
      item.hidden = !match
      matches += Number(match)
    }
    total += items.length
    visible += matches
    section.hidden = query !== '' && matches === 0
    section.querySelector('[data-count]').textContent = query
      ? `${matches}/${items.length}`
      : String(items.length)
  }

  summary.textContent = `${plural(total, 'icon')} · ${plural(spritemaps.length, 'spritemap')}`
  empty.hidden = visible > 0
  empty.textContent = total === 0
    ? 'No icon yet: the spritemap pattern matches no svg file.'
    : `No icon matches “${search.value.trim()}”.`
}

let lastMessage = ''
let toastTimer

function report(button, ok, text) {
  clearTimeout(toastTimer)
  list.querySelectorAll('[data-copied]').forEach(element => element.removeAttribute('data-copied'))
  if (ok)
    button.setAttribute('data-copied', '')
  toast.toggleAttribute('data-failed', !ok)

  let message = ok
    ? `Copied ${text}`
    : 'Copy failed'
  // VoiceOver skips a message identical to the previous one
  if (message === lastMessage)
    message += '\u00A0'
  lastMessage = message
  toast.textContent = ''
  requestAnimationFrame(() => (toast.textContent = message))

  toastTimer = setTimeout(() => {
    button.removeAttribute('data-copied')
    toast.textContent = ''
  }, 1600)
}

function legacyCopy(text) {
  const previousFocus = document.activeElement
  const field = Object.assign(document.createElement('textarea'), { value: text })
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0'
  document.body.append(field)
  field.select()
  try {
    return document.execCommand('copy')
  }
  finally {
    field.remove()
    previousFocus?.focus({ preventScroll: true })
  }
}

async function copy(button, text) {
  // The DevTools iframe may not be granted `clipboard-write`
  let ok = false
  try {
    await navigator.clipboard.writeText(text)
    ok = true
  }
  catch {
    ok = legacyCopy(text)
  }
  report(button, ok, text)
}

async function load() {
  try {
    const response = await fetch('api', { cache: 'no-store' })
    spritemaps = await response.json()
    render()
  }
  catch {
    list.removeAttribute('aria-busy')
    empty.hidden = false
    empty.textContent = 'Could not reach the dev server.'
  }
}

for (const fieldset of document.querySelectorAll('[data-setting]')) {
  const key = fieldset.dataset.setting
  const input = fieldset.querySelector(`input[value="${settings[key]}"]`)
  if (input)
    input.checked = true
  fieldset.addEventListener('change', (event) => {
    settings[key] = event.target.value
    document.body.dataset[key] = settings[key]
    saveSettings()
  })
  document.body.dataset[key] = settings[key]
}

search.addEventListener('input', filter)
document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !event.target.closest('input, textarea')) {
    event.preventDefault()
    search.focus()
  }
  if (event.key === 'Escape' && event.target === search && search.value) {
    search.value = ''
    filter()
  }
})

new EventSource('events').addEventListener('message', load)
load()
