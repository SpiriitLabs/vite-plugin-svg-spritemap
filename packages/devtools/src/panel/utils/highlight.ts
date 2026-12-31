export type TokenType = 'string' | 'tag' | 'attr' | 'keyword' | 'fn'

export interface Token {
  type?: TokenType
  text: string
}

// The snippets come from formatValue(), so a few token shapes cover them all
const TOKENS = /(?<string>'[^']*'|"[^"]*")|(?<tag><\/?[\w-]+|\/?>)|(?<attr>[\w-]+(?==))|(?<keyword>[@$][\w-]+|^import(?= )|(?<= )from(?= '))|(?<fn>\.?[\w-]+(?:\.[\w-]+)*(?=\())/g

export function highlight(code: string): Token[] {
  const tokens: Token[] = []
  let last = 0
  for (const match of code.matchAll(TOKENS)) {
    const [type] = Object.entries(match.groups ?? {}).find(([, value]) => value != null) ?? []
    if (match.index > last) {
      tokens.push({
        text: code.slice(last, match.index),
      })
    }
    tokens.push({ type: type as TokenType, text: match[0] })
    last = match.index + match[0].length
  }
  if (last < code.length) {
    tokens.push({
      text: code.slice(last),
    })
  }
  return tokens
}
