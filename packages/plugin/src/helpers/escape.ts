import type { StylesLang } from '@/types'

/**
 * A quoted string literal for Sass, Less, CSS and TypeScript, all of which read a
 * backslash before the quote or before another backslash as that character.
 */
export function quote(value: string, quoteMark: '\'' | '"' = '\''): string {
  return `${quoteMark}${value.replace(/\\/g, '\\\\').split(quoteMark).join(`\\${quoteMark}`)}${quoteMark}`
}

/**
 * A quoted Stylus key: Stylus reads no escape inside a hash key, so the quote has to be
 * the one the value does not hold. `undefined` when it holds both.
 */
export function quoteStylus(value: string): string | undefined {
  if (!value.includes('\''))
    return `'${value}'`
  if (!value.includes('"'))
    return `"${value}"`
  return undefined
}

/** `CSS.escape()` from the CSSOM spec, which Node does not provide. */
export function escapeCssIdentifier(value: string): string {
  let result = ''
  for (let index = 0; index < value.length; index++) {
    const char = value.charAt(index)
    const code = value.charCodeAt(index)
    const isDigit = code >= 0x30 && code <= 0x39

    if (code === 0x00) {
      result += '�'
    }
    else if ((code >= 0x01 && code <= 0x1F) || code === 0x7F
      || (index === 0 && isDigit)
      || (index === 1 && isDigit && value.charCodeAt(0) === 0x2D)) {
      result += `\\${code.toString(16)} `
    }
    else if (index === 0 && char === '-' && value.length === 1) {
      result += `\\${char}`
    }
    else if (code >= 0x80 || /[\w-]/.test(char)) {
      result += char
    }
    else {
      result += `\\${char}`
    }
  }
  return result
}

/** Whether Less can hold `value` as a map key and reach it through `@@name`. */
export function isLessKey(value: string): boolean {
  return /^[\w-]+$/.test(value)
}

/** Whether a stylesheet in `lang` can hold `id` as a map key: an icon it cannot is left out of it. */
export function isStylesKey(lang: StylesLang, id: string): boolean {
  if (lang === 'less')
    return isLessKey(id)
  if (lang === 'styl')
    return typeof quoteStylus(id) !== 'undefined'
  return true
}

/** The value of a double-quoted HTML attribute. */
export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

/** Whether an icon id is written escaped into the generated files. */
export function needsEscaping(id: string): boolean {
  return /[^\p{L}\p{N}_-]/u.test(id)
}
