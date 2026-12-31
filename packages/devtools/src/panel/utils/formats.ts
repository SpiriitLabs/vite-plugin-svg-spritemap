import type { CopyFormat, VariableEntry } from '../types'
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import { escapeHtmlAttribute, quote, quoteStylus } from '@/helpers/escape'
import { resolveFile } from './files'

/** In their default order */
export const FORMATS: Record<CopyFormat, string> = {
  name: 'Name',
  symbol: 'Symbol id',
  use: '<use>',
  img: '<img>',
  css: 'CSS',
  mixin: 'Mixin',
  component: 'Component',
  import: '?use',
  importView: '?view',
}

export const DEFAULT_ORDER = Object.keys(FORMATS) as CopyFormat[]

/** Left out of Copy as until asked for, so it starts with the formats every project has */
export const HIDDEN_FROM_COPY_AS: CopyFormat[] = [
  'mixin',
  'component',
  'import',
  'importView',
]

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1
    ? ''
    : 's'}`
}

/**
 * The `<use>` draws the symbol from 0,0 and the symbol applies its own viewBox, origin
 * included: repeating the origin here would shift an icon whose viewBox doesn't start at 0
 */
export function previewViewBox(icon: DevtoolsIcon): string {
  const [, , width = icon.width, height = icon.height] = icon.viewBox
  return `0 0 ${width} ${height}`
}

/** By name, rather than the longest-first order the plugin substitutes them in */
export function sortedVariables(icon: DevtoolsIcon): VariableEntry[] {
  return Object.entries(icon.variables ?? {}).sort(([a], [b]) => a.localeCompare(b))
}

/** Stylus reads no escape in a string: one that holds both quote marks is joined from several */
function quoteStylusValue(value: string): string {
  return quoteStylus(value) ?? value.split(/('+)/).filter(Boolean).map(quoteStylus).join(' + ')
}

/** The call of the generated mixin, with the values typed for the variables */
function mixinCall(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon, values: VariableEntry[]): string {
  if (!spritemap.mixin)
    return ''

  const { lang, name } = spritemap.mixin
  const quoted = lang === 'styl'
    ? quoteStylusValue
    : quote
  // Less reads a bare comma as the next pair, so its values are always quoted
  const pairs = values.map(([key, value]) => [
    quoted(key),
    lang !== 'less' && /^[#\w.%-]+$/.test(value)
      ? value
      : quoted(value),
  ])

  if (lang === 'less') {
    return `.${name}(${quote(icon.id)}${pairs.length > 0
      ? `; @variables: ${pairs.map(pair => pair.join(' ')).join(', ')}`
      : ''});`
  }

  const map = pairs.map(pair => pair.join(': ')).join(', ')
  if (lang === 'styl') {
    return `${name}(${quoted(icon.id)}${pairs.length > 0
      ? `, $variables: { ${map} }`
      : ''})`
  }
  return `@include ${name}(${quote(icon.id)}${pairs.length > 0
    ? `, $variables: (${map})`
    : ''});`
}

/** `Icon` and the icon id in PascalCase, whatever the prefix of the spritemap */
function componentName(icon: DevtoolsIcon, view = false): string {
  const words = icon.id.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  return `Icon${words.map(word => word[0].toUpperCase() + word.slice(1)).join('')}${view
    ? 'View'
    : ''}`
}

/** From the Vite root, which Vite resolves wherever the file that imports it is, even outside the root */
function vueImport(icon: DevtoolsIcon, view: boolean): string {
  return `import ${componentName(icon, view)} from ${quote(`${resolveFile('', icon.file)}?${view
    ? 'view'
    : 'use'}`)}`
}

/** The component renders a single `<svg>`, so its `style` lands where the `<use>` inherits it */
function vueComponent(icon: DevtoolsIcon, values: VariableEntry[], color: string): string {
  const declarations = [
    ...(color
      ? [`color: ${quote(color)}`]
      : []),
    ...values.map(([key, value]) => `${quote(`--${key}`)}: ${quote(value)}`),
  ]
  const style = declarations.length > 0
    ? ` :style="{ ${declarations.join(', ').replace(/"/g, '&quot;')} }"`
    : ''
  return `<${componentName(icon)}${style} />`
}

export function formatValue(format: CopyFormat, spritemap: DevtoolsSpritemap, icon: DevtoolsIcon, values: VariableEntry[] = [], color = ''): string {
  const fragment = `${spritemap.route}#${icon.symbolId}`
  switch (format) {
    case 'symbol':
      return icon.symbolId
    case 'use':
      return `<svg><use href="${escapeHtmlAttribute(fragment)}"/></svg>`
    case 'img':
      return `<img src="${escapeHtmlAttribute(fragment)}-view" width="${icon.width}" height="${icon.height}" alt="">`
    case 'css':
      return `url(${quote(`${fragment}-view`)})`
    case 'mixin':
      return mixinCall(spritemap, icon, values)
    case 'import':
      return vueImport(icon, false)
    case 'importView':
      return vueImport(icon, true)
    case 'component':
      return vueComponent(icon, values, color)
    default:
      return icon.id
  }
}

export function needsView(format: CopyFormat): boolean {
  return format === 'img' || format === 'css'
}

/** Every format the details of an icon offer, or the ones its spritemap can when no icon is given */
export function detailFormats(spritemap: DevtoolsSpritemap, icon?: DevtoolsIcon): CopyFormat[] {
  const formats: CopyFormat[] = ['name', 'symbol']
  if (!spritemap.noOutput)
    formats.push('use')
  if (spritemap.view)
    formats.push('img', 'css')
  if (spritemap.mixin && !icon?.noMixin)
    formats.push('mixin')
  if (spritemap.vue)
    formats.push('component', 'import')
  if (spritemap.vue && spritemap.view)
    formats.push('importView')
  return formats
}

/** The format a card copies in: one its icon lacks falls back to `?use`, to `<use>`, or to the name */
export function cardFormat(format: CopyFormat, spritemap: DevtoolsSpritemap, icon: DevtoolsIcon): CopyFormat {
  const offered = detailFormats(spritemap, icon)
  if (offered.includes(format))
    return format
  if (format === 'importView' && offered.includes('import'))
    return 'import'
  return offered.includes('use')
    ? 'use'
    : 'name'
}
