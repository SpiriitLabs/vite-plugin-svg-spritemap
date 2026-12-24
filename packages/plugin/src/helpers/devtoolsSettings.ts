import { hashContent } from '@/helpers/hash'

export type CopyFormat = 'name' | 'symbol' | 'use' | 'img' | 'css' | 'mixin' | 'import' | 'component' | 'importView'
export type PreviewBackground = 'theme' | 'light' | 'dark' | 'checker'
export type CardSize = 's' | 'm' | 'l'

/** How the panel looks, in every project */
export interface GlobalSettings {
  bg: PreviewBackground
  size: CardSize
  /** Null for the default width: JSON would drop an undefined one, and never save a reset */
  detailsWidth: number | null
}

/** What depends on the project: its spritemaps, and the formats it can copy */
export interface ProjectSettings {
  copy: CopyFormat
  /** The formats moved by hand, in their new order: the others follow in the default one */
  formatOrder: CopyFormat[]
  hiddenCopyAs: CopyFormat[]
  hiddenDetails: CopyFormat[]
  /** The ids of the spritemaps whose section is closed */
  collapsed: string[]
}

export type DevtoolsSettings = GlobalSettings & ProjectSettings

interface Store {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void>
}

/** The part of a Vite DevTools context that saves settings on disk */
export interface SettingsContext {
  scope: (id: string) => { settings: { global: Store, project: Store } }
}

type Check = (value: unknown) => boolean

const isText: Check = value => typeof value === 'string'
const isTextList: Check = value => Array.isArray(value) && value.every(isText)

const globalChecks: Record<keyof GlobalSettings, Check> = {
  bg: value => ['theme', 'light', 'dark', 'checker'].includes(value as string),
  size: value => ['s', 'm', 'l'].includes(value as string),
  detailsWidth: value => value === null || Number.isFinite(value),
}
const projectChecks: Record<keyof ProjectSettings, Check> = {
  copy: isText,
  formatOrder: isTextList,
  hiddenCopyAs: isTextList,
  hiddenDetails: isTextList,
  collapsed: isTextList,
}
const checks = new Map<string, Check>(Object.entries({
  ...globalChecks,
  ...projectChecks,
}))

/**
 * The settings of the DevTools panel, saved by Vite DevTools
 * @param context - The context Vite DevTools sets the plugin up with
 * @param id - The folder that holds them
 * @param root - The Vite root, which tells the projects apart
 */
export function createSettings(context: SettingsContext, id: string, root: string) {
  const project = `${id}/${hashContent(root)}`

  // One file for each: a store is read once and written whole, over what another dev server saved since.
  // The project is in the path as well: the kit keeps its `project` scope in the same folder as `global`
  function storeOf(key: string): Store {
    return key in projectChecks
      ? context.scope(`${project}/${key}`).settings.project
      : context.scope(`${id}/${key}`).settings.global
  }

  return {
    /** The saved settings, one the panel could not read left out */
    async read(): Promise<Partial<DevtoolsSettings>> {
      const entries = await Promise.all(Array.from(checks, async ([key, isValid]) => {
        const value = await storeOf(key).get(key)
        return isValid(value)
          ? [
              [key, value],
            ]
          : []
      }))
      return Object.fromEntries(entries.flat())
    },
    /** Saves every change, or none: rejects when one is not a setting or holds another type of value */
    async save(changes: unknown): Promise<void> {
      const entries = Object.entries(changes as object)
      if (!entries.every(([key, value]) => checks.get(key)?.(value)))
        throw new TypeError('Not the settings of the panel')
      await Promise.all(entries.map(async ([key, value]) => {
        const store = storeOf(key)
        // For whoever opens the file: the hash in its path doesn't say which project it is
        if (key in projectChecks)
          await store.set('root', root)
        await store.set(key, value)
      }))
    },
  }
}
