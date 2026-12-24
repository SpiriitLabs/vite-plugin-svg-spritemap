import type { CreatePanel } from '@/helpers/devtoolsContract'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

export const DEVTOOLS_PACKAGE = '@spiriit/vite-devtools-svg-spritemap'

/** The closest folder, from this one up, whose `node_modules` holds the package */
function findOwner(folder: string): string | undefined {
  if (existsSync(join(folder, 'node_modules', DEVTOOLS_PACKAGE)))
    return folder
  const parent = dirname(folder)
  return parent === folder
    ? undefined
    : findOwner(parent)
}

/**
 * Where the package is, if the project has it. `createRequire()` alone would also look in NODE_PATH, where
 * the scripts of pnpm put the packages of the whole workspace: Vite DevTools doesn't, and would offer to
 * install a panel already there
 */
function findEntry(root: string): string | undefined {
  // Yarn Plug'n'Play has no `node_modules` to look in, and throws for a package it doesn't know
  /* v8 ignore next -- @preserve */
  const owner = process.versions.pnp
    ? root
    : findOwner(root)
  try {
    return owner && createRequire(join(owner, 'package.json')).resolve(DEVTOOLS_PACKAGE)
  }
  /* v8 ignore next 3 -- @preserve */
  catch {
    return undefined
  }
}

/**
 * Loads the DevTools panel, when the project has its package
 * @param root - The Vite root: Vite DevTools looks for the package from there before it offers to install it
 */
export async function loadPanel(root: string): Promise<CreatePanel | undefined> {
  const entry = findEntry(root)
  if (!entry)
    return undefined

  const { createPanel } = await import(pathToFileURL(entry).href)
  return createPanel
}
