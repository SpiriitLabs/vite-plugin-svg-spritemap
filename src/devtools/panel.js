const SVG_NS = 'http://www.w3.org/2000/svg'
const STORAGE_KEY = 'vite-plugin-svg-spritemap:devtools'

const list = document.querySelector('[data-list]')
const empty = document.querySelector('[data-empty]')
const summary = document.querySelector('[data-summary]')
const search = document.querySelector('[data-search]')
const toast = document.querySelector('[data-toast]')
const details = document.querySelector('[data-details-panel]')
const detailsEmpty = document.querySelector('[data-details-empty]')
const detailsBody = document.querySelector('[data-details-body]')
const detailsTitle = document.querySelector('[data-details-title]')
const detailsFile = document.querySelector('[data-details-file]')
const detailsMeta = document.querySelector('[data-details-meta]')
const detailsPreview = document.querySelector('[data-details-preview]')
const detailsFormats = document.querySelector('[data-details-formats]')
const detailsVariables = document.querySelector('[data-details-variables]')
const detailsNote = document.querySelector('[data-details-note]')
const detailsVars = document.querySelector('[data-details-vars]')
const detailsCopy = document.querySelector('[data-details-copy]')
const detailsReset = document.querySelector('[data-details-reset]')
const resizer = document.querySelector('[data-resizer]')

const FORMATS = {
  name: 'Name',
  symbol: 'Symbol id',
  use: '<use>',
  img: '<img>',
  css: 'CSS',
  mixin: 'Mixin',
}

const GLYPHS = {
  copy: 'M9 9h10v10H9zM5 15V5h10',
}

const settings = {
  copy: 'name',
  bg: 'theme',
  size: 'm',
  ...readSettings(),
}
const collapsed = new Set(settings.collapsed)
let spritemaps = []
/** The icon whose details are shown, and the values typed for its variables */
let selected = null
let overrides = new Map()
/** The button that opened the details, focused again once they close */
let opener = null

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
      size: settings.size,
      detailsWidth: settings.detailsWidth,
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

function glyph(name) {
  return h('svg', { 'class': 'glyph', 'viewBox': '0 0 24 24', 'aria-hidden': 'true' }, [
    h('path', { d: GLYPHS[name] }),
  ])
}

/**
 * The `<use>` draws the symbol from 0,0 and the symbol applies its own viewBox, origin
 * included: repeating the origin here would shift an icon whose viewBox doesn't start at 0
 */
function previewViewBox(icon) {
  const [, , width = icon.width, height = icon.height] = icon.viewBox
  return `0 0 ${width} ${height}`
}

function plural(count, word) {
  return `${count} ${word}${count === 1
    ? ''
    : 's'}`
}

function quote(value) {
  return `'${value.replace(/'/g, '\\\'')}'`
}

/** The call of the generated mixin, with the values typed for the variables */
function mixinCall(spritemap, icon, values) {
  const { lang, name } = spritemap.mixin
  // Less reads a bare comma as the next pair, so its values are always quoted
  const pairs = values.map(([key, value]) => [
    quote(key),
    lang !== 'less' && /^[#\w.%-]+$/.test(value)
      ? value
      : quote(value),
  ])

  if (lang === 'less') {
    return `.${name}(${quote(icon.id)}${pairs.length > 0
      ? `; @variables: ${pairs.map(pair => pair.join(' ')).join(', ')}`
      : ''});`
  }

  const map = pairs.map(pair => pair.join(': ')).join(', ')
  if (lang === 'styl') {
    return `${name}(${quote(icon.id)}${pairs.length > 0
      ? `, $variables: { ${map} }`
      : ''})`
  }
  return `@include ${name}(${quote(icon.id)}${pairs.length > 0
    ? `, $variables: (${map})`
    : ''});`
}

function formatValue(format, spritemap, icon, values = []) {
  const fragment = `${spritemap.route}#${icon.symbolId}`
  switch (format) {
    case 'symbol':
      return icon.symbolId
    case 'use':
      return `<svg><use href="${fragment}"/></svg>`
    case 'img':
      return `<img src="${fragment}-view" width="${icon.width}" height="${icon.height}" alt="">`
    case 'css':
      return `url('${fragment}-view')`
    case 'mixin':
      return mixinCall(spritemap, icon, values)
    default:
      return icon.id
  }
}

/** A fragment format falls back to `<use>` on a spritemap without views */
function quickFormat(spritemap) {
  return ['img', 'css'].includes(settings.copy) && !spritemap.view
    ? 'use'
    : settings.copy
}

function renderIcon(spritemap, icon) {
  const viewBox = previewViewBox(icon)
  const variables = sortedVariables(icon)
  const open = isSelected(spritemap, icon)

  const meta = h('span', { class: 'meta' }, [
    h('span', { class: 'size' }, [`${icon.width}×${icon.height}`]),
  ])
  if (variables.length > 0) {
    meta.append(h('span', {
      class: 'vars-badge',
      title: variables.map(([name, value]) => `--${name}: ${value}`).join('\n'),
    }, [
      String(variables.length),
      h('span', { class: 'vars-word' }, [
        variables.length === 1
          ? ' var'
          : ' vars',
      ]),
    ]))
  }

  const card = h('button', {
    'type': 'button',
    'class': 'icon',
    'title': icon.file,
    'aria-controls': 'details',
    'aria-expanded': String(open),
    'data-name': icon.id.toLowerCase(),
    'data-vars': variables.length > 0,
  }, [
    h('span', { 'class': 'preview', 'aria-hidden': 'true' }, [
      h('svg', { viewBox }, [
        h('use', { href: `${spritemap.href}#${icon.symbolId}` }),
      ]),
    ]),
    h('span', { class: 'label' }, [
      h('span', { class: 'name' }, [icon.id]),
      meta,
    ]),
  ])
  card.addEventListener('click', () => {
    if (isSelected(spritemap, icon))
      closeDetails()
    else
      openDetails(spritemap, icon, card)
  })

  const format = FORMATS[quickFormat(spritemap)]
  const copyButton = h('button', {
    'type': 'button',
    'class': 'copy-button',
    'title': `Copy ${format.toLowerCase()} (C)`,
    'aria-label': `Copy ${format.toLowerCase()} of ${icon.id}`,
    'data-copy': '',
  }, [
    glyph('copy'),
  ])
  copyButton.addEventListener('click', () => {
    copy(copyButton, formatValue(quickFormat(spritemap), spritemap, icon))
  })

  return h('li', { 'data-selected': open }, [card, copyButton])
}

function renderSpritemap(spritemap) {
  const section = h('details', {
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

  // Not `toggle`: it fires late and merges with the one a search causes, which would drop the choice
  section.querySelector('summary').addEventListener('click', () => {
    // A search opens every section with a match, which is not the user's choice
    if (search.value.trim())
      return
    if (section.open)
      collapsed.add(spritemap.name)
    else
      collapsed.delete(spritemap.name)
    saveSettings()
  })

  return section
}

/** The fragment formats only exist when some spritemap has views */
function syncCopyOptions() {
  const view = spritemaps.some(spritemap => spritemap.view)
  for (const option of document.querySelectorAll('[data-view]'))
    option.hidden = !view
  if (!view && ['img', 'css'].includes(settings.copy)) {
    settings.copy = 'name'
    document.querySelector('input[name="copy"][value="name"]').checked = true
    document.body.dataset.copy = 'name'
  }
}

function render() {
  syncCopyOptions()
  list.replaceChildren(...spritemaps.map(renderSpritemap))
  list.removeAttribute('aria-busy')
  filter()
  if (selected) {
    // Keep the typed values across a reload: the opener was rebuilt with the list
    renderDetails()
    if (selected)
      opener = list.querySelector('.icon[aria-expanded="true"]')
  }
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
    // A collapsed section would hide its matches
    section.open = query
      ? true
      : !collapsed.has(section.dataset.sprite)
    section.querySelector('[data-count]').textContent = query
      ? `${matches}/${items.length}`
      : String(items.length)
  }

  summary.textContent = `${query
    ? `${visible} of ${plural(total, 'icon')}`
    : plural(total, 'icon')} · ${plural(spritemaps.length, 'spritemap')}`
  empty.hidden = visible > 0
  empty.textContent = total === 0
    ? 'No icon yet: the spritemap pattern matches no svg file.'
    : `No icon matches “${search.value.trim()}”.`
}

// Details of an icon

const colorProbe = document.createElement('canvas').getContext('2d')

/** By name, rather than the longest-first order the plugin substitutes them in */
function sortedVariables(icon) {
  return Object.entries(icon.variables ?? {}).sort(([a], [b]) => a.localeCompare(b))
}

function isSelected(spritemap, icon) {
  return selected?.sprite === spritemap.name && selected.id === icon.id
}

function isColor(value) {
  return value !== '' && !/currentcolor/i.test(value) && CSS.supports('color', value)
}

/** The #rrggbb a color input needs, or null for a color it can't hold (alpha, keywords like transparent) */
function toHex(value) {
  colorProbe.fillStyle = '#000'
  colorProbe.fillStyle = value
  return /^#[\da-f]{6}$/i.test(colorProbe.fillStyle)
    ? colorProbe.fillStyle
    : null
}

function findSelected() {
  const spritemap = spritemaps.find(({ name }) => name === selected?.sprite)
  const icon = spritemap?.icons.find(({ id }) => id === selected.id)
  return icon
    ? { spritemap, icon }
    : null
}

function applyOverrides(svg, variables) {
  for (const name of Object.keys(variables)) {
    const value = overrides.get(name)
    if (value)
      svg.style.setProperty(`--${name}`, value)
    else
      svg.style.removeProperty(`--${name}`)
  }
}

/** The values typed, in the order the variables are listed */
function typedValues(icon) {
  return sortedVariables(icon)
    .filter(([name]) => overrides.has(name))
    .map(([name]) => [
      name,
      overrides.get(name),
    ])
}

// The snippets come from formatValue(), so a few token shapes cover them all
const TOKENS = /(?<string>'[^']*'|"[^"]*")|(?<tag><\/?[\w-]+|\/?>)|(?<attr>[\w-]+(?==))|(?<keyword>[@$][\w-]+)|(?<fn>\.?[\w-]+(?:\.[\w-]+)*(?=\())/g

function highlight(code) {
  const nodes = []
  let last = 0
  for (const match of code.matchAll(TOKENS)) {
    const [type] = Object.entries(match.groups).find(([, value]) => value != null)
    nodes.push(code.slice(last, match.index), h('span', { class: `token-${type}` }, [match[0]]))
    last = match.index + match[0].length
  }
  nodes.push(code.slice(last))
  return nodes
}

function renderFormat(format, spritemap, icon) {
  const value = h('code', { class: 'format-value' })
  const button = h('button', { 'type': 'button', 'class': 'format', 'data-format': format }, [
    h('span', { class: 'format-label' }, [FORMATS[format]]),
    value,
  ])
  const read = () => formatValue(format, spritemap, icon, typedValues(icon))
  button.addEventListener('click', () => copy(button, read()))

  return {
    item: h('li', {}, [button]),
    sync() {
      value.replaceChildren(...highlight(read()))
      button.title = `Copy ${read()}`
    },
  }
}

function renderVariable(name, fallback, onInput) {
  const id = `var-${name}`
  const input = h('input', {
    id,
    type: 'text',
    value: overrides.get(name) ?? '',
    placeholder: fallback || 'no default',
    autocomplete: 'off',
    spellcheck: 'false',
  })
  const swatch = h('span', { 'class': 'swatch-color', 'aria-hidden': 'true' })
  const field = h('span', { class: 'field' }, [swatch, input])
  const restore = h('button', {
    type: 'button',
    class: 'var-default',
    title: 'Back to the default',
  }, [
    fallback
      ? `default ${fallback}`
      : 'no default',
  ])

  let picker
  if (isColor(fallback)) {
    picker = h('input', {
      'type': 'color',
      'class': 'picker',
      'aria-label': `Pick --${name}`,
      'tabindex': '-1',
    })
    swatch.replaceWith(picker)
  }

  function sync() {
    const value = input.value.trim() || fallback
    const color = isColor(value)
    swatch.style.background = color
      ? value
      : ''
    swatch.hidden = !color
    restore.hidden = !overrides.has(name)
    if (picker) {
      const hex = toHex(value)
      picker.value = hex ?? '#000000'
      picker.toggleAttribute('data-unknown', !hex)
    }
  }

  input.addEventListener('input', () => {
    if (input.value.trim())
      overrides.set(name, input.value.trim())
    else
      overrides.delete(name)
    sync()
    onInput()
  })
  picker?.addEventListener('input', () => {
    input.value = picker.value
    input.dispatchEvent(new Event('input'))
  })
  restore.addEventListener('click', () => {
    input.value = ''
    input.dispatchEvent(new Event('input'))
    input.focus()
  })
  sync()

  return h('li', { class: 'var' }, [
    h('span', { class: 'var-head' }, [
      h('label', { for: id }, [
        h('code', { class: 'var-name' }, [`--${name}`]),
      ]),
      restore,
    ]),
    field,
  ])
}

function renderDetails() {
  const found = findSelected()
  if (!found) {
    closeDetails()
    return
  }

  const { spritemap, icon } = found
  const viewBox = previewViewBox(icon)
  const variables = sortedVariables(icon)
  // A variable gone from the icon drops its override
  overrides = new Map([...overrides].filter(([name]) => name in (icon.variables ?? {})))

  const svg = h('svg', { viewBox, 'aria-hidden': 'true' }, [
    h('use', { href: `${spritemap.href}#${icon.symbolId}` }),
  ])

  detailsTitle.textContent = icon.id
  detailsFile.textContent = icon.file
  detailsMeta.textContent = `${icon.width}×${icon.height} · viewBox ${icon.viewBox.join(' ')}`
  detailsPreview.replaceChildren(svg)

  const formats = ['name', 'symbol', 'use']
  if (spritemap.view)
    formats.push('img', 'css')
  if (spritemap.mixin)
    formats.push('mixin')
  const rows = formats.map(format => renderFormat(format, spritemap, icon))
  detailsFormats.replaceChildren(...rows.map(row => row.item))

  function sync() {
    applyOverrides(svg, icon.variables ?? {})
    rows.forEach(row => row.sync())
    detailsCopy.textContent = overrides.size > 0
      ? 'Copy CSS'
      : 'Copy defaults as CSS'
    detailsReset.disabled = overrides.size === 0
  }

  detailsVariables.hidden = variables.length === 0
  // An older dev server sends no `themable`: the spritemap keeps its `var()` by default
  detailsNote.hidden = spritemap.themable !== false
  detailsVars.replaceChildren(...variables.map(([name, fallback]) => renderVariable(name, fallback, sync)))
  sync()
  markSelected()
}

function markSelected() {
  for (const card of list.querySelectorAll('.icon')) {
    const open = selected !== null
      && card.closest('[data-sprite]').dataset.sprite === selected.sprite
      && card.dataset.name === selected.id.toLowerCase()
    card.setAttribute('aria-expanded', String(open))
    card.parentElement.toggleAttribute('data-selected', open)
  }
}

function openDetails(spritemap, icon, button) {
  selected = { sprite: spritemap.name, id: icon.id }
  overrides = new Map()
  opener = button
  detailsEmpty.hidden = true
  detailsBody.hidden = false
  document.body.toggleAttribute('data-details-open', true)
  renderDetails()
  details.scrollTop = 0
  details.focus()
}

function closeDetails() {
  const hadFocus = details.contains(document.activeElement)
  selected = null
  overrides = new Map()
  detailsEmpty.hidden = false
  detailsBody.hidden = true
  document.body.toggleAttribute('data-details-open', false)
  markSelected()
  if (hadFocus && opener?.isConnected)
    opener.focus()
  opener = null
}

function cssDeclarations() {
  const found = findSelected()
  if (!found)
    return ''
  const typed = typedValues(found.icon)
  const entries = typed.length > 0
    ? typed
    : sortedVariables(found.icon)
  return entries.map(([name, value]) => `--${name}: ${value};`).join('\n')
}

document.querySelector('[data-details-close]').addEventListener('click', closeDetails)
detailsFile.addEventListener('click', () => copy(detailsFile, detailsFile.textContent))
detailsReset.addEventListener('click', () => {
  overrides = new Map()
  renderDetails()
})
detailsCopy.addEventListener('click', () => copy(detailsCopy, cssDeclarations()))

// Copy

let lastMessage = ''
let toastTimer

function report(button, ok, text) {
  clearTimeout(toastTimer)
  document.querySelectorAll('[data-copied]').forEach(element => element.removeAttribute('data-copied'))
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

let latestLoad = 0

async function load() {
  // Every update starts a load: one that resolves late must not roll the list back
  const id = ++latestLoad
  try {
    const response = await fetch('api', { cache: 'no-store' })
    const data = await response.json()
    if (id !== latestLoad)
      return
    spritemaps = data
    render()
  }
  catch {
    if (id !== latestLoad)
      return
    list.removeAttribute('aria-busy')
    empty.hidden = false
    empty.textContent = 'Could not reach the dev server.'
  }
}

// Settings

for (const fieldset of document.querySelectorAll('[data-setting]')) {
  const key = fieldset.dataset.setting
  const input = fieldset.querySelector(`input[value="${settings[key]}"]`)
  if (input)
    input.checked = true
  fieldset.addEventListener('change', (event) => {
    settings[key] = event.target.value
    document.body.dataset[key] = settings[key]
    saveSettings()
    // The hint of each card names the format a click copies
    if (key === 'copy')
      render()
  })
  document.body.dataset[key] = settings[key]
}

new ResizeObserver(([entry]) => {
  document.body.style.setProperty('--toolbar-height', `${entry.borderBoxSize[0].blockSize}px`)
}).observe(document.querySelector('.toolbar'))

// Details width

const DETAILS_MIN_WIDTH = 240

/** Leaves the grid at least 40% of the frame */
function detailsMaxWidth() {
  return Math.max(DETAILS_MIN_WIDTH, Math.round(window.innerWidth * 0.6))
}

/** No width brings back the default one, which follows the frame */
function setDetailsWidth(width) {
  if (width == null) {
    settings.detailsWidth = undefined
    document.body.style.removeProperty('--details-width')
  }
  else {
    settings.detailsWidth = Math.round(Math.min(Math.max(width, DETAILS_MIN_WIDTH), detailsMaxWidth()))
    document.body.style.setProperty('--details-width', `${settings.detailsWidth}px`)
  }
  syncResizer()
}

function syncResizer() {
  resizer.setAttribute('aria-valuemin', DETAILS_MIN_WIDTH)
  resizer.setAttribute('aria-valuemax', detailsMaxWidth())
  resizer.setAttribute('aria-valuenow', Math.round(details.getBoundingClientRect().width))
}

resizer.addEventListener('pointerdown', (event) => {
  if (event.button !== 0)
    return
  event.preventDefault()
  const startX = event.clientX
  const startWidth = details.getBoundingClientRect().width
  resizer.setPointerCapture(event.pointerId)
  document.body.dataset.resizing = ''

  const move = (moveEvent) => {
    // The panel sits on the right: dragging left widens it
    setDetailsWidth(startWidth + startX - moveEvent.clientX)
  }
  const end = () => {
    resizer.removeEventListener('pointermove', move)
    delete document.body.dataset.resizing
    saveSettings()
  }
  resizer.addEventListener('pointermove', move)
  resizer.addEventListener('lostpointercapture', end, { once: true })
})

resizer.addEventListener('dblclick', () => {
  setDetailsWidth(null)
  saveSettings()
})

resizer.addEventListener('keydown', (event) => {
  const width = details.getBoundingClientRect().width
  const step = event.shiftKey
    ? 64
    : 16
  const next = {
    ArrowLeft: width + step,
    ArrowRight: width - step,
    Home: DETAILS_MIN_WIDTH,
    End: detailsMaxWidth(),
  }[event.key]
  if (next == null)
    return
  event.preventDefault()
  setDetailsWidth(next)
  saveSettings()
})

window.addEventListener('resize', () => {
  if (settings.detailsWidth == null)
    syncResizer()
  else
    setDetailsWidth(settings.detailsWidth)
})

setDetailsWidth(settings.detailsWidth)

// Keyboard

function visibleCards() {
  return [
    ...list.querySelectorAll('[data-sprite]:not([hidden])[open] li:not([hidden]) > .icon'),
  ]
}

/** The card of the nearest row above or below, the closest one sideways */
function verticalNeighbor(cards, current, direction) {
  const from = current.getBoundingClientRect()
  let best = null
  let bestRow = Infinity
  let bestColumn = Infinity

  for (const card of cards) {
    const rect = card.getBoundingClientRect()
    const row = (rect.top - from.top) * direction
    if (row < 1)
      continue
    const column = Math.abs(rect.left - from.left)
    if (row < bestRow - 1 || (Math.abs(row - bestRow) <= 1 && column < bestColumn)) {
      best = card
      bestRow = row
      bestColumn = column
    }
  }

  return best
}

function moveFocus(event, card) {
  const cards = visibleCards()
  const index = cards.indexOf(card)
  const target = {
    ArrowLeft: cards[index - 1],
    ArrowRight: cards[index + 1],
    ArrowUp: verticalNeighbor(cards, card, -1),
    ArrowDown: verticalNeighbor(cards, card, 1),
    Home: cards[0],
    End: cards.at(-1),
  }[event.key]

  if (target) {
    event.preventDefault()
    target.focus()
  }
}

search.addEventListener('input', filter)
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey)
    return

  const card = event.target.closest('.icon')
  if (card && event.key.toLowerCase() === 'c') {
    event.preventDefault()
    card.parentElement.querySelector('[data-copy]').click()
  }
  else if (card) {
    moveFocus(event, card)
  }
  else if (event.target === search && event.key === 'ArrowDown') {
    event.preventDefault()
    visibleCards()[0]?.focus()
  }

  if (event.key === '/' && !event.target.closest('input, textarea')) {
    event.preventDefault()
    search.focus()
  }
  if (event.key === 'Escape' && event.target === search && search.value) {
    search.value = ''
    filter()
  }
  else if (event.key === 'Escape' && selected) {
    closeDetails()
  }
})

new EventSource('events').addEventListener('message', load)
load()
