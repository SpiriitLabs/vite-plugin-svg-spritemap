import type { Element, Node } from '@xmldom/xmldom'

const ELEMENT_NODE = 1
const TEXT_NODE = 3
const CDATA_SECTION_NODE = 4

// `url(#id)`, quoted or not
const URL_REFERENCE_RE = /url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/g
// SMIL timing: `g.end`, `g.begin+1s; h.click`
const TIMING_REFERENCE_RE = /(^|[;\s])([^\s;.+-][^\s;.]*)(?=\.)/g
// an id selector, never a hex color, which only follows `:` in a declaration
const ID_SELECTOR_RE = /#(-?[_a-z][\w-]*)/gi
// `[id="g"]` and `[id^="g"]`: what `$=` and `*=` match is unchanged by a prefix
const ID_ATTRIBUTE_SELECTOR_RE = /\[\s*id\s*(\^?=)\s*("[^"]*"|'[^']*'|[^\]\s'"]+)\s*(?:([is])\s*)?\]/gi
const QUOTED_RE = /^(["'])(.*)\1$/
const ID_LISTS = new Set([
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-owns',
])
// `xlink:href` is an `href`, `<svg:style>` a `style`
const NAMESPACE_PREFIX_RE = /^[^:]*:/

/**
 * Escape an id for a CSS selector: a file name can carry a dot or a space, which
 * would otherwise read as a class or a combinator
 */
function escapeSelector(id: string): string {
  return id
    .replace(/[^\w-]/g, '\\$&')
    .replace(/^\d/, digit => `\\3${digit} `)
}

function scopeUrls(value: string, ids: Map<string, string>): string {
  return value.replace(URL_REFERENCE_RE, (match, quote: string, id: string) => {
    const scoped = ids.get(id)
    if (typeof scoped === 'undefined')
      return match

    const delimiter = quote || (/[\s'"()\\]/.test(scoped)
      ? '"'
      : '')
    // a quote or a backslash from a file name would end or break the string
    const body = scoped.replace(/["'\\]/g, char => char === delimiter || char === '\\'
      ? `\\${char}`
      : char)
    return `url(${delimiter}#${body}${delimiter})`
  })
}

/**
 * Rewrite the references of a `<style>` element. `url(#id)` is rewritten
 * anywhere, `#id` only in a prelude (what comes before a `{`), so that a
 * declaration value such as `fill: #add` is never read as a selector. A comment
 * or a string is kept whole, so a brace or a semicolon inside it never ends a
 * segment, and `[href="#g"]` is rewritten like the attribute it matches.
 */
function scopeStyle(css: string, ids: Map<string, string>, scope: string): string {
  let output = ''
  let segment = ''

  const flush = (prelude: boolean) => {
    const scoped = scopeUrls(segment, ids)
    output += prelude
      ? scoped
          .replace(ID_SELECTOR_RE, (match, id: string) => {
            const replacement = ids.get(id)
            return typeof replacement === 'undefined'
              ? match
              : `#${escapeSelector(replacement)}`
          })
          .replace(ID_ATTRIBUTE_SELECTOR_RE, (match, operator: string, value: string, flag: string | undefined) => {
            const id = value.replace(QUOTED_RE, '$2')
            const replacement = operator === '='
              ? ids.get(id)
              : `${scope}__${id}`
            return typeof replacement === 'undefined'
              ? match
              : `[id${operator}"${replacement.replace(/["\\]/g, '\\$&')}"${flag
                ? ` ${flag}`
                : ''}]`
          })
      : scoped
    segment = ''
  }

  for (let index = 0; index < css.length; index++) {
    const char = css[index]

    if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2)
      const close = end === -1
        ? css.length
        : end + 2
      segment += css.slice(index, close)
      index = close - 1
    }
    else if (char === '"' || char === '\'') {
      let close = index + 1
      while (close < css.length && css[close] !== char) {
        close += css[close] === '\\'
          ? 2
          : 1
      }
      segment += css.slice(index, close + 1)
      index = close
    }
    else if (char === '{' || char === '}' || char === ';') {
      flush(char === '{')
      output += char
    }
    else {
      segment += char
    }
  }
  flush(false)

  return output
}

function scopeAttributeValue(name: string, value: string, ids: Map<string, string>): string {
  if (name === 'href' && value.trim().startsWith('#')) {
    const scoped = ids.get(value.trim().slice(1))
    return typeof scoped === 'undefined'
      ? value
      : `#${scoped}`
  }

  if (name === 'begin' || name === 'end') {
    return value.replace(TIMING_REFERENCE_RE, (match, separator: string, id: string) =>
      separator + (ids.get(id) ?? id))
  }

  if (ID_LISTS.has(name))
    return value.split(/(\s+)/).map(part => ids.get(part) ?? part).join('')

  return value.includes('url(')
    ? scopeUrls(value, ids)
    : value
}

function elementsOf(root: Element): Element[] {
  const elements: Element[] = []
  const visit = (node: Node) => {
    if (node.nodeType !== ELEMENT_NODE)
      return
    elements.push(node as Element)
    Array.from(node.childNodes).forEach(visit)
  }
  visit(root)
  return elements
}

/**
 * Give every id inside an icon the icon's own scope, `<scope>__<id>` as SVGO's
 * `prefixIds` writes it, along with every reference to it. The spritemap is one
 * document, so two icons sharing an inner id (an optimizer shortens them all to
 * `a`) would otherwise resolve to whichever comes first (#142).
 *
 * The root element keeps its id, it is replaced by the symbol's. A reference to
 * an id the icon does not define, another sprite for instance, is left alone.
 */
export function scopeIds(root: Element, scope: string): void {
  const elements = elementsOf(root)
  const ids = new Map<string, string>()
  for (const element of elements.slice(1)) {
    const id = element.getAttribute('id')
    if (id)
      ids.set(id, `${scope}__${id}`)
  }

  if (!ids.size)
    return

  for (const element of elements) {
    for (const attribute of Array.from(element.attributes)) {
      const value = element === root || attribute.name !== 'id'
        ? scopeAttributeValue(attribute.name.replace(NAMESPACE_PREFIX_RE, ''), attribute.value, ids)
        : ids.get(attribute.value) ?? attribute.value
      if (value !== attribute.value)
        element.setAttributeNS(attribute.namespaceURI, attribute.name, value)
    }

    if (element.nodeName.replace(NAMESPACE_PREFIX_RE, '') === 'style') {
      for (const child of Array.from(element.childNodes)) {
        if (child.nodeType === TEXT_NODE || child.nodeType === CDATA_SECTION_NODE) {
          const text = child as unknown as { data: string }
          text.data = scopeStyle(text.data, ids, scope)
        }
      }
    }
  }
}
