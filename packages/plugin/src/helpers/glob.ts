import type { Glob } from '@/types'
import { isAbsolute, posix } from 'node:path'
import process from 'node:process'
import picomatch from 'picomatch'
import { escapePath } from 'tinyglobby'
import { normalizePath } from 'vite'

const NEGATED = /^!(?!\()/
/** The backslashes that separate the folders of a Windows path, rather than escape a character of the glob: elsewhere, each one escapes */
const SEPARATORS = /\\(?![()[\]{}!+@])/g
const ESCAPES = /\\/g
const TRAILING_SLASH = /\/$/

/**
 * Test absolute file paths against globs, where a leading `!` excludes. The matcher is the
 * one tinyglobby scans the icons with: Vite's `createFilter` drops the escapes of a glob.
 * @param glob - The pattern(s), as given to the plugin
 * @param root - The Vite root the relative patterns start from
 * @param options - The options of the filter
 * @param options.dot - Whether a `*` also matches a hidden file or folder, which the scan leaves out
 */
export function createGlobFilter(glob: Glob, root: string, { dot = false }: { dot?: boolean } = {}): (file: string) => boolean {
  const base = escapePath(normalizePath(root))
  const resolve = (pattern: string): string => {
    const slashed = process.platform === 'win32'
      ? pattern.replace(SEPARATORS, '/')
      : pattern
    const given = slashed.replace(TRAILING_SLASH, '')
    // tinyglobby reads a folder as everything it holds
    const path = given.endsWith('*')
      ? given
      : `${given}/**`
    return isAbsolute(path.replace(ESCAPES, ''))
      ? posix.normalize(path)
      : posix.join(base, path)
  }

  // tinyglobby skips an empty pattern, which would match everything here
  const patterns = [glob].flat().filter(pattern => pattern && pattern !== '!')
  return picomatch(patterns.filter(pattern => !NEGATED.test(pattern)).map(resolve), {
    dot,
    ignore: patterns.filter(pattern => NEGATED.test(pattern)).map(pattern => resolve(pattern.slice(1))),
  })
}
