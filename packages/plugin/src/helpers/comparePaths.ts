/**
 * Sort comparator for file paths, in English collation so the order is the same on every machine
 * @param a - The first path
 * @param b - The second path
 * @returns A negative number if `a` sorts first, positive if `b` does, 0 if they are equal
 */
export function comparePaths(a: string, b: string): number {
  return a.localeCompare(b, 'en')
}
