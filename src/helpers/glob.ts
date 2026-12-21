import type { Glob, PicomatchOptions } from 'picomatch'
import { isAbsolute, posix } from 'node:path'
import picomatch from 'picomatch'
import { escapePath } from 'tinyglobby'
import { normalizePath } from 'vite'

/**
 * Match a file the way tinyglobby scans for it: a leading `!` (not `!(`, an
 * extglob) moves the pattern to `ignore`, a pattern naming a directory takes
 * in its files, and every pattern, an absolute one included, is read relative
 * to the root.
 * @param glob - The pattern(s), as given to the plugin
 * @param root - The Vite root
 * @param options - Extra picomatch options
 * @returns A test taking an absolute file path
 */
export function createGlobMatcher(glob: Glob, root: string, options: PicomatchOptions = {}): (file: string) => boolean {
  const posixRoot = normalizePath(root)
  const escapedRoot = escapePath(posixRoot)
  const toRelative = (pattern: string): string => {
    const trimmed = pattern.replace(/\/$/, '')
    const expanded = trimmed.endsWith('*')
      ? trimmed
      : `${trimmed}/**`
    return isAbsolute(expanded)
      ? posix.relative(escapedRoot, expanded)
      : posix.normalize(expanded)
  }

  const match: string[] = []
  const ignore: string[] = []
  const patterns = Array.isArray(glob)
    ? glob
    : [glob]
  for (const pattern of patterns) {
    if (pattern[0] !== '!' || pattern[1] === '(')
      match.push(toRelative(pattern))
    else if (pattern[1] !== '!' || pattern[2] === '(')
      ignore.push(toRelative(pattern.slice(1)))
  }

  const isMatch = picomatch(match, { ...options, ignore })
  return file => isMatch(posix.relative(posixRoot, normalizePath(file)))
}
