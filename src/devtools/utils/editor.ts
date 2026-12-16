/**
 * Vite's own endpoint, which sits next to the panel behind `base`. It resolves a
 * relative path from the directory the server was started in, hence the absolute one.
 * It answers 200 whether an editor starts or not: `true` only means the server got the request
 */
export async function openInEditor(file: string): Promise<boolean> {
  const url = new URL('../__open-in-editor', location.href)
  url.searchParams.set('file', file)
  try {
    return (await fetch(url)).ok
  }
  catch {
    return false
  }
}
