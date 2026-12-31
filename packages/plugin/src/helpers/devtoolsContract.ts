import type { IncomingMessage, ServerResponse } from 'node:http'

// What the plugin and `@spiriit/vite-devtools-svg-spritemap` know of each other. A project can
// update one without the other: from 7.4.0, these types can only gain optional fields.
// Types of the plugin or of Vite stay out: the published types of the panel would bundle them

export interface DevtoolsIcon {
  id: string
  symbolId: string
  /** From the Vite root, or absolute when it is on another Windows drive */
  file: string
  width: number
  height: number
  viewBox: number[]
  variables?: Record<string, string>
  /** Set when the icon paints with `currentColor`, so the panel offers a color to try */
  currentColor?: true
  /** Set when the stylesheet leaves the icon out, its language being unable to hold the id: the mixin has nothing to look up */
  noMixin?: true
}

export interface DevtoolsSpritemap {
  /** Tells it apart from the others: two instances can share a name, and even a route */
  id: string
  name: string
  /** The Vite root, which the `file` of an icon starts from */
  root: string
  /** The route as written in the user's code */
  route: string
  /** Where the dev server serves the current spritemap */
  href: string
  prefix: string
  /** Whether the served spritemap keeps each `var()`, so a `<use>` can be themed live */
  themable: boolean
  /** Whether an icon can be shown through its `-view` fragment */
  view: boolean
  /** The mixin of the generated stylesheet, when there is one to call */
  mixin?: { lang: 'scss' | 'less' | 'styl', name: string }
  /** Set when `@vitejs/plugin-vue` is in the config, so an icon loads as a component (`*.svg?use`) */
  vue?: true
  /** Set when the build emits no spritemap (`output: false`): a `<use>` of its route would only work in dev */
  noOutput?: true
  icons: DevtoolsIcon[]
}

/** The part of a Vite DevTools context the panel uses */
export interface DevtoolsContext {
  docks: {
    register: (entry: {
      id: string
      title: string
      description: string
      icon: string
      category: 'ui'
      type: 'iframe'
      url: string
      badge: string
    }) => { update: (patch: { badge: string }) => void }
  }
  scope: (id: string) => { settings: { global: DevtoolsStore, project: DevtoolsStore } }
}

/** Settings saved on disk */
export interface DevtoolsStore {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void>
}

/** What the plugin hands to the panel */
export interface PanelHost {
  /** The Vite root, which tells the projects apart */
  root: string
  /** Where the panel is served, base included, with its trailing slash */
  url: string
  icon: string
  /** The current state of every spritemap the panel lists */
  spritemaps: () => DevtoolsSpritemap[]
}

export interface DevtoolsPanel {
  /** Answers a request below the url of the panel */
  handle: (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => void
  /** To call once the icons have changed */
  notify: () => void
}

/** What the DevTools package exports */
export type CreatePanel = (ctx: DevtoolsContext, host: PanelHost) => DevtoolsPanel
