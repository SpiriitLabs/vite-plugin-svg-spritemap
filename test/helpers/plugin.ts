import type { Plugin } from 'vite'

type PluginKind = 'common' | 'build' | 'dev' | 'vue' | 'devtools'

/** Every instance of one of the plugins the factory returns, in config order */
export function pluginsOf(plugins: readonly Plugin[], kind: PluginKind): Plugin[] {
  return plugins.filter(plugin => plugin.name === `vite-plugin-svg-spritemap:${kind}`)
}

export function pluginOf(plugins: readonly Plugin[], kind: PluginKind): Plugin {
  return pluginsOf(plugins, kind)[0]
}

// Hooks are declared as plain methods, but the type allows the object form
export function handlerOf(hook: unknown): (...args: unknown[]) => unknown {
  return (typeof hook === 'function'
    ? hook
    : (hook as { handler: never }).handler) as never
}
