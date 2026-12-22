import type { Glob } from 'picomatch'
import { createFilter } from 'vite'

const NEGATED = /^!(?!\()/

/**
 * Test absolute file paths against globs, where a leading `!` excludes.
 * @param glob - The pattern(s), as given to the plugin
 * @param root - The Vite root the relative patterns start from
 */
export function createGlobFilter(glob: Glob, root: string): (file: string) => boolean {
  // createFilter does not resolve a leading `**`, which would then match the folders above the root
  const patterns = [glob].flat().map(pattern => pattern.replace(/^(!?)\*\*/, '$1./**'))
  const include = patterns.filter(pattern => !NEGATED.test(pattern))
  const exclude = patterns.filter(pattern => NEGATED.test(pattern)).map(pattern => pattern.slice(1))

  // createFilter reads an empty include as "everything"
  if (include.length === 0)
    return () => false

  return createFilter(include, exclude, { resolve: root })
}
