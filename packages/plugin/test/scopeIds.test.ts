import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { scopeIds } from '../src/helpers/scopeIds'

function scoped(source: string, scope = 'sprite-red'): string {
  const document = new DOMParser().parseFromString(source, 'image/svg+xml')
  scopeIds(document.documentElement!, scope)
  // the parser gives the root its default namespace, not what is tested here
  return new XMLSerializer().serializeToString(document).replace(' xmlns="http://www.w3.org/2000/svg"', '')
}

describe('scopeIds (#142)', () => {
  it('scopes an inner id and its url() references, the root id excepted', () => {
    expect(scoped(`<svg id="root"><defs><linearGradient id="g"/></defs><rect fill="url(#g)" style="stroke: url('#g')" stroke="var(--c, url(#g))"/></svg>`))
      .toBe(`<svg id="root"><defs><linearGradient id="sprite-red__g"/></defs><rect fill="url(#sprite-red__g)" style="stroke: url('#sprite-red__g')" stroke="var(--c, url(#sprite-red__g))"/></svg>`)
  })

  it('scopes href, xlink:href, SMIL timing and aria id lists', () => {
    expect(scoped(`<svg xmlns:xlink="http://www.w3.org/1999/xlink"><title id="t">T</title><path id="p"/><use href="#p"/><use xlink:href="#p"/><animate id="a" begin="p.click; 1.5s" end="a.end+1s"/><g aria-labelledby="t  missing"/></svg>`))
      .toBe(`<svg xmlns:xlink="http://www.w3.org/1999/xlink"><title id="sprite-red__t">T</title><path id="sprite-red__p"/><use href="#sprite-red__p"/><use xlink:href="#sprite-red__p"/><animate id="sprite-red__a" begin="sprite-red__p.click; 1.5s" end="sprite-red__a.end+1s"/><g aria-labelledby="sprite-red__t  missing"/></svg>`)
  })

  it('leaves alone a reference to an id the icon does not define, and an empty id', () => {
    const source = `<svg><style>#elsewhere{}</style><path id="p" fill="url(#elsewhere)"/><use href="#sprite-blue"/><use href="/other.svg#p"/><rect fill="red" id=""/></svg>`
    expect(scoped(source)).toBe(source.replace('id="p"', 'id="sprite-red__p"'))
  })

  it('returns an icon without inner ids untouched', () => {
    const source = `<svg id="root"><path fill="url(#p)" id=""/></svg>`
    expect(scoped(source)).toBe(source)
  })

  // a comment is kept whole but scoped like the rest of its segment, which is harmless
  it('scopes an id selector, never a color, in a style element', () => {
    const css = `/* {#g} */ #g:hover, .a > #add { fill: #add; stroke: url(#g) } @media (min-width: 1px) { #g { fill: url("#add") } } [href="#g"] { content: "a;b}" }`
    expect(scoped(`<svg><style>${css}</style><path id="g"/><path id="add"/></svg>`))
      .toBe(`<svg><style>/* {#sprite-red__g} */ #sprite-red__g:hover, .a &gt; #sprite-red__add { fill: #add; stroke: url(#sprite-red__g) } @media (min-width: 1px) { #sprite-red__g { fill: url("#sprite-red__add") } } [href="#sprite-red__g"] { content: "a;b}" }</style><path id="sprite-red__g"/><path id="sprite-red__add"/></svg>`)
  })

  it('rewrites a CDATA section of a namespaced style element, and survives an unclosed comment or string', () => {
    expect(scoped(`<svg><svg:style xmlns:svg="http://www.w3.org/2000/svg"><!-- #g --><![CDATA[#g { fill: red } /* open]]></svg:style><style>.a::after { content: "\\"#g }</style><path id="g"/></svg>`))
      .toBe(`<svg><svg:style xmlns:svg="http://www.w3.org/2000/svg"><!-- #g --><![CDATA[#sprite-red__g { fill: red } /* open]]></svg:style><style>.a::after { content: "\\"#g }</style><path id="sprite-red__g"/></svg>`)
  })

  it('scopes an id attribute selector whose match a prefix would change', () => {
    const css = `[id="g"], [id='g' i], [id=g], [id^="g"], [id$="g"], [id*=g], [id="missing"] {}`
    expect(scoped(`<svg><style>${css}</style><path id="g"/></svg>`))
      .toBe(`<svg><style>[id="sprite-red__g"], [id="sprite-red__g" i], [id="sprite-red__g"], [id^="sprite-red__g"], [id$="g"], [id*=g], [id="missing"] {}</style><path id="sprite-red__g"/></svg>`)
  })

  it('escapes a quote or a backslash of the scope inside a url()', () => {
    expect(scoped(`<svg><path id="g" fill="url('#g')" stroke="url(#g)"/></svg>`, `it's\\a`))
      .toBe(`<svg><path id="it's\\a__g" fill="url('#it\\'s\\\\a__g')" stroke="url(&quot;#it's\\\\a__g&quot;)"/></svg>`)
  })

  it('reads an href fragment past surrounding whitespace', () => {
    expect(scoped(`<svg><path id="g"/><use href=" #g "/></svg>`))
      .toBe(`<svg><path id="sprite-red__g"/><use href="#sprite-red__g"/></svg>`)
  })

  it('escapes a scope that is not a plain identifier', () => {
    expect(scoped(`<svg><style>#g{} [id="g"]{}</style><path id="g" fill="url(#g)"/></svg>`, 'icon."v2 b'))
      .toBe(`<svg><style>#icon\\.\\"v2\\ b__g{} [id="icon.\\"v2 b__g"]{}</style><path id="icon.&quot;v2 b__g" fill="url(&quot;#icon.\\&quot;v2 b__g&quot;)"/></svg>`)
    expect(scoped(`<svg><style>#g{}</style><path id="g"/></svg>`, '1icon'))
      .toBe(`<svg><style>#\\31 icon__g{}</style><path id="1icon__g"/></svg>`)
  })
})
