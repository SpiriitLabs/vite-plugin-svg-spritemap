import type { CopyFormat, QuickFormat, VariableEntry } from '../types'
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtools'

export const FORMATS: Record<CopyFormat, string> = {
  name: 'Name',
  symbol: 'Symbol id',
  use: '<use>',
  img: '<img>',
  css: 'CSS',
  mixin: 'Mixin',
}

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

function quote(value: string): string {
  return `'${value.replace(/'/g, '\\\'')}'`
}

/** The call of the generated mixin, with the values typed for the variables */
function mixinCall(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon, values: VariableEntry[]): string {
  if (!spritemap.mixin)
    return ''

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

export function formatValue(format: CopyFormat, spritemap: DevtoolsSpritemap, icon: DevtoolsIcon, values: VariableEntry[] = []): string {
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

export function needsView(format: CopyFormat): boolean {
  return format === 'img' || format === 'css'
}

/** A fragment format falls back to `<use>` on a spritemap without views */
export function quickFormat(format: QuickFormat, spritemap: DevtoolsSpritemap): QuickFormat {
  return needsView(format) && !spritemap.view
    ? 'use'
    : format
}

/** Every format the details of an icon offer */
export function detailFormats(spritemap: DevtoolsSpritemap): CopyFormat[] {
  const formats: CopyFormat[] = ['name', 'symbol', 'use']
  if (spritemap.view)
    formats.push('img', 'css')
  if (spritemap.mixin)
    formats.push('mixin')
  return formats
}
