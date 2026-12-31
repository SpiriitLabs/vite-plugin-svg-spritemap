/** The path of an icon from `base`. On Windows, one on another drive than the Vite root is absolute already */
export function resolveFile(base: string, file: string): string {
  return /^(?:[a-z]:)?\//i.test(file)
    ? file
    : `${base}/${file}`
}
