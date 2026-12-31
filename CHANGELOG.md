# Changelog

All notable changes to `@spiriit/vite-plugin-svg-spritemap` are documented here,
along with those of its DevTools panel, `@spiriit/vite-devtools-svg-spritemap`,
which shares its versions from 7.4.0.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries prior to this file were reconstructed from git tags and commit history,
so early releases summarise the most user-facing changes rather than every commit.

## [7.4.0] - Unreleased

### Added

- A panel in [Vite DevTools](https://devtools.vite.dev/guide/). With DevTools
  enabled (Vite 8.3 or later), the dock gets an **SVG Spritemap** entry that
  lists every icon of every spritemap, updated live as svg files change. You
  can search the icons, preview them on a light, dark or checkerboard
  background, open the source file in your editor, and copy an icon as its
  name, its symbol id, a `<use>`, an `<img>`, a CSS `url()`, the call of the
  generated mixin, or its Vue component and `?use` / `?view` imports. The
  details of an icon list its [variables](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/variables)
  with their defaults: type a value to try it in the preview, and a color for
  an icon that paints with `currentColor`. The panel is a package of its own,
  `@spiriit/vite-devtools-svg-spritemap`, so only the projects that use it
  download it. The plugin loads it when it is installed, with nothing to add to
  the Vite config. When it is missing, the dock offers to install it
  (`@vitejs/devtools` 0.9.2 or later). Nothing changes without DevTools or with
  Vite 7. See the
  [Vite DevTools guide](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/devtools)
  ([#151]).
- The `devtools` option: set it to `false` to leave a spritemap out of the
  DevTools panel. With every instance out, there is no panel and no offer to
  install it.

### Fixed

- `styles.lang` was documented but ignored: the language always came from the
  extension of `styles.filename`, so `{ filename: 'sprites.txt', lang: 'scss' }`
  wrote CSS. An explicit `lang` now wins, and the extension is only the default.
  A `styles` object without a `filename`, which turned styles off silently, now
  warns ([#157]).
- With several instances using `injectSvgOnDev`, the page held one injected
  spritemap, and an icon change in one instance replaced the spritemap another
  one injected, or emptied it when that instance didn't inject. Each instance
  now injects its own, in a `<div>` of its own, and only its own icon changes
  update it. The first one keeps the `vite-plugin-svg-spritemap` id, and the
  others add their `route.name`: `vite-plugin-svg-spritemap-flags`. Reloading
  the page after an icon change also injects the current spritemap, not the one
  from the first load ([#155]).
- The order of the icons in the spritemap and the generated stylesheet followed
  the locale Node ran with: with a Czech locale, `chevron.svg` came after
  `home.svg`, so the same icons gave a different file and hash on another
  machine. Icons are now always sorted with the English collation, the order
  most projects already had ([#156]).
- Two icons with the same id, such as `icons/a/arrow.svg` and
  `icons/b/arrow.svg`, both went into the spritemap, and the generated SCSS no
  longer compiled (`Duplicate key.`). Only the first by path is now kept in the
  spritemap, the stylesheet and the types, on every run, and the warning names
  every file that claims the id. In dev, when that file is deleted, the next one
  by path takes its place ([#159]).
- `?use` and `?view` imports were left to Vite, which returned the svg as a
  plain asset, when `@vitejs/plugin-vue` sat three arrays deep inside
  `plugins` or behind a promise. Both shapes are valid Vite config, and the
  plugin now finds `vite:vue` in the resolved config, as Vite does ([#161]).
- Editing an icon stopped the dev server with `document is not defined` when a
  component rendered on the server imported the HMR client, as a SvelteKit app
  has to. With `injectSvgOnDev`, the import itself failed. The server now gets an
  empty module ([#172]).
- In dev, an icon added to the project could stay out of the spritemap until the
  next restart: the plugin sometimes read the file just after it was created,
  still empty, and skipped it. It now waits for the content.

## [7.3.1] - 2026-12-15

### Changed

- `engines.node` is now `^20.19.0 || >=22.12.0`, the range Vite 7 and 8 both
  require. The old range also accepted Node versions no supported Vite runs on,
  so no working setup is affected ([#148]).
- Releases are built in CI when a GitHub release is published and staged on
  npm, where a maintainer approves them with 2FA before they go live. Each one
  carries an npm provenance attestation tying the tarball to the commit and the
  workflow run it was built from ([#149]).

### Fixed

- An icon file name with a quote, a space or a dot, such as `it's.svg`, broke
  the generated SCSS and types, which no longer compiled, and gave wrong CSS
  selectors (`.sprite-a.b`). Ids are now escaped wherever they are written: the
  stylesheet, the types and the Vue components. A Less stylesheet leaves out the
  ids Less cannot look up, anything outside ASCII letters, digits, `-` and `_`,
  instead of failing to compile. Each such icon is reported with a warning
  pointing at `idify` ([#146]).
- When several icons changed at once in dev (a branch switch, a folder
  re-export), the generated stylesheet and types could be left describing an
  intermediate state. They are now written one at a time from the latest icon
  set, and a burst of changes writes them a few times instead of once per icon
  ([#145]).

## [7.3.0] - 2026-11-30

### Added

- `virtual:spritemap` gives you the spritemap from any module, including one in a
  dependency or a monorepo sibling, without hardcoding the route:

  ```js
  import spritemap from 'virtual:spritemap'

  el.setAttribute('xlink:href', spritemap.href('home'))
  ```

  It exports `{ url, name, prefix, icons, href }`. `url` is the URL the plugin
  actually serves: with `config.base` and the `__<hash>` cache-busting suffix in
  dev, the emitted file in build. `icons` lists the icon ids, sorted and without
  the prefix, like the generated `Icons` type. `href(icon)` adds the `prefix` for
  you.

  Two queries return a string instead, with Vite's usual meanings:
  `virtual:spritemap?url` for the URL alone, and `virtual:spritemap?raw` for the
  spritemap SVG markup (what `injectSvgOnDev` inlines). In a build, `?raw` puts
  that markup in your JavaScript while the spritemap file is still emitted, so
  the sprite ships twice unless `output` is `false`.

  With several plugin instances, pick one by its route name:
  `virtual:spritemap/<route name>`. The bare `virtual:spritemap` always means the
  instance named `spritemap`, the default, so adding an instance never changes
  what an existing import points to. Importing a name no instance uses fails with
  the list of available names. Types ship in
  `@spiriit/vite-plugin-svg-spritemap/client` ([#135]).

### Changed

- `@oxvg/napi` 0.0.8 to 0.0.10 are supported, and 0.0.7 no longer is. The peer
  range only accepted 0.0.7, so npm refused to install the plugin next to a
  newer OXVG ([#143]). OXVG 0.0.8 fixed the two bugs icons with a `var()` ran
  into, a crash on a `var()` in a style declaration ([oxvg#264]) and a deleted
  `var()` stroke, so the optimizations the plugin skipped for those icons run
  again and a themed icon is optimized like any other. Upgrade OXVG along with
  the plugin: with 0.0.7, a `var()` in a style declaration crashes the build
  again. A custom `prefixIds` job takes `{ type: 'Prefix', prefix }` from OXVG
  0.0.10, and `field0` before it.

### Fixed

- A raw route in a Vue template, `<use xlink:href="/__spritemap#sprite-name">`,
  failed with `Failed to resolve import "/__spritemap"`, in dev and in build.
  Vue's template compiler turns that URL into a module import, which nothing
  resolved. It now resolves to the spritemap URL, so no `transformAssetUrls`
  opt-out or `v-bind` workaround is needed, and any framework whose compiler
  does the same is covered ([#136]).
- Under Nuxt, the same raw route made `nuxt dev` answer with a 500,
  `Failed to load url /_nuxt/__spritemap__<hash>`. Nuxt hands the plugin the URL
  with `config.base` still on it, which the plugin did not recognize. It now
  resolves with or without the base ([#138]).
- A string that only contains the route inside a longer path, such as
  `src/__spritemap`, was taken for a spritemap reference and replaced with the
  spritemap URL, which broke the string. Only the route on its own is replaced
  now.
- A build running several environments at once with the same plugin, as Nuxt 4.7
  does with client and ssr, could fail at random with
  `Unable to get file name for unknown file`, or give one environment the other's
  spritemap path. Each environment's build now keeps its own spritemap and uses
  its own `base` and `assetsDir` ([#144]).
- In dev, the spritemap was sent without cache headers, so every newly mounted
  icon downloaded the whole spritemap again and stayed blank until it arrived.
  The dev server now sends an `ETag` with `Cache-Control: no-cache`: the browser
  shows the copy it has while it checks, and an unchanged spritemap costs an
  empty `304` ([#141]).
- Two icons using the same inner id, for a gradient, a clip path, a mask or a
  filter, both drew with whichever came first in the spritemap: a red icon could
  fill with another icon's blue gradient. SVGO and OXVG make this likely, since
  they shorten every icon's ids to `a`, `b` and so on. Inner ids are now
  prefixed with their symbol's id (`sprite-red__a`), and every reference inside
  the icon follows. Anything outside the spritemap that referenced an inner id
  by its old name has to use the new one ([#142]).
- With Vite's `server.origin` set, as a backend integration (WordPress, Laravel)
  does, spritemap URLs in stylesheets stayed root-relative, so a page served by
  the backend requested the spritemap from itself instead of the dev server.
  `server.origin` is now applied the way Vite applies it to its own assets: in
  stylesheets, generated mixins included, and in the URLs `virtual:spritemap`
  and the Vue components return. A URL written in a script is left alone, as
  Vite leaves its own. Browsers refuse a `<use>` that points at another origin,
  so a page served by the backend should keep using
  [`injectSvgOnDev`](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/options/#injectsvgondev)
  with a local `#sprite-…` reference ([#140]).
- With two instances whose routes start the same way, such as `/__sprite` and
  `/__spritemap`, editing an icon of the first one in dev made the page's
  references to the second spritemap point at the first.
- With a `base` that is a full URL, such as `https://cdn.example.com/app/`, the
  spritemap URL lost a slash in build (`https:/cdn.example.com/app/assets/…`),
  and a protocol-relative base (`//cdn.example.com/app/`) became root-relative.
- The generated SCSS file now starts with its `@use "sass:*"` rules instead of
  declaring them after the sprites map. Sass accepted both, so this only changes
  how the file reads.

## [7.2.0] - 2026-08-25

### Added

- Icon variables. A `var(--name, default)` in an svg presentation attribute, a
  `style` attribute or a `<style>` element becomes a themable value: the
  generated SCSS, Stylus and Less mixin takes a `$variables` map, a list of
  `'name' value` pairs in Less, to override it per call site. A `style`
  attribute reaches a property with no presentation attribute of its own
  (`mix-blend-mode`, `transform-origin`), and a `<style>` element is the only way
  to theme a state or a media query. Substitution happens at compile time, so
  each call site gets its own copy of the icon with the values inlined. The
  emitted spritemap keeps the
  `var()` as a real custom property, so a `<use>` element is themable at runtime
  through the CSS cascade as well, external reference included. Adds the
  `variables` and `variables.spritemap` options, plus a `styles.names.variables`
  name for the generated defaults map. Inspired by the same feature in
  [svg-spritemap-webpack-plugin], with a standard `var()` notation in place of
  its `var:name.attribute` xml namespace.

- The option and sprite types are exported from the package entry point, so a
  config built outside `vite.config.ts` and a `styles.callback` or `idify`
  extracted to a named function can be typed: `UserOptions`, the resolved
  `Options`, `SvgMapObject`, `SvgDataUriMapObject`, `SvgVariables`, the option
  shapes themselves, and `StylesCallback` with its parts
  (`StylesCallbackContext`, `SpritemapGenerator`). Only the plugin's internal
  plumbing stays unexported.

### Changed

- The `styles.include` entry named `'variables'` is now `'data'`. It always named
  the block of declarations the mixin reads (the prefix and the sprites map, plus
  the variable defaults map added in this release), which the icon variables of
  this same release made an ambiguous name: the feature itself is the `variables`
  option, and `variables: false` is what drops the defaults map and the
  compile-time substitution while keeping the sprites map and a working mixin.
  `'variables'` is still accepted, renamed with a warning, and will be dropped in
  the next major. `StylesInclude` no longer carries it, `StylesIncludeInput`, the
  type `styles.include` accepts, does.

- The Less mixin takes `@mode` before `@route`, the order the SCSS and Stylus
  mixins already used, so the three signatures now read the same. `@route` moves
  from the fourth argument to the fifth, which only matters if you passed it
  positionally: `.sprite('name', false, 'fragment', '/other-spritemap')` becomes
  `.sprite('name', false, 'fragment', background, '/other-spritemap')`. Naming
  the argument, `@route: '/other-spritemap'`, keeps working either way.

### Fixed

- An icon carrying a `var()` was mangled by OXVG. Its
  `removeUselessStrokeAndFill` job reads an unresolvable `var()` as "no stroke"
  and deleted `stroke` along with every sibling `stroke-*`; worse, a `var()`
  inside a `style` attribute or a `<style>` element made four jobs panic through
  the native binding, aborting the whole build or dev server with a signal no
  `try`/`catch` could intercept. `removeUselessStrokeAndFill` is now dropped for
  any icon containing a `var()`, plus `convertPathData`, `removeHiddenElems` and
  `mergePaths` when that `var()` sits in a style declaration, user-supplied
  `oxvg` configurations included. Those icons are optimized slightly less until
  [oxvg#264] is fixed upstream.
- The Less mixin had no `@mode` parameter, so `.sprite('name', @mode: mask)`
  failed with "no matching definition" while the SCSS and Stylus mixins both
  accepted it.
- The Less mixin silently dropped part or all of its output when a keyword
  argument was spelled the other way round. `@mode: 'mask'`, the quoting the
  documentation uses at every other call site, emitted `'mask':` with the quotes
  the browser discards; `@include-size: box` matched no guard, so the sizing was
  skipped; and `@type: fragment` matched neither branch, so nothing was emitted at
  all. SCSS and Stylus read the two spellings as one value, and now so does Less.
- `styles.include: ['mixin']` generated a stylesheet that could not compile. The
  mixin looks every sprite up in the declarations the `'data'` entry writes, so
  without it the first call was an undefined variable in SCSS, Stylus and Less
  alike. `'data'` is now added back with a warning.
- A `null` `svgo` or `oxvg` option, which is what a conditional config produces
  (`oxvg: isProd ? jobs : null`), was taken for a configuration object. OXVG
  received it as "run your own preset", the one thing the `var()` mitigations
  above exist to avoid, so an icon with a `var()` in a style declaration aborted
  the process; SVGO read it as a config with no plugins and threw per icon. Both
  now fall back to the default configuration, as an omitted option does.

## [7.1.1] - 2026-08-10

### Changed

- The SVGO or OXVG configuration is built once when the optimizer loads instead
  of being rebuilt for every icon ([#119]).
- Content hashes are computed with `node:crypto` instead of the `hash-sum`
  dependency, which has been removed. Generated `[hash]` filenames and the dev
  cache-busting token change once after upgrading ([#121]).
- A single-icon change during dev no longer regenerates everything: unchanged
  icons keep their encoded data URI, the style template is read from disk once
  per language, and the styles and types files are only rewritten when their
  content actually changed. A file that is missing from disk is always written
  again, so removing a generated file still brings it back ([#122]).

### Removed

- The unused `c8` and `@types/xmldom` devDependencies ([#121]).

### Fixed

- A custom `styles.names` entry or a route containing `$$` or `$&` came out
  corrupted in the generated mixin, because those are replacement patterns for
  `String.replace` ([#119]).
- Watched icon directories are derived with `path.dirname`, so they resolve on
  Windows paths too ([#119]).
- Icons with a comma-separated `viewBox`, such as `viewBox="0,0,32,32"`, were
  skipped as if they had no dimensions. Whitespace and commas are both valid
  separators ([#117]).
- Vue components were skipped entirely when `vite:vue` sat inside a nested
  plugin array, a normal shape for presets and conditional plugin lists
  ([#118]).
- `?use` and `?view` ids carrying extra params were not recognised as component
  requests: the `&t=…` Vite appends on a hot update broke the import, and
  `?view&lang.js` rendered a `<use>` element instead of an image ([#118]).
- Vue-rendered references now carry the dev cache-busting hash that HTML and
  other modules already received, so an edited icon is no longer served from the
  browser cache ([#118]).
- When the OXVG native binding fails to load (no prebuilt binding exists for
  musl/Alpine or ARM Linux), the warning now names the platform and suggests
  SVGO or `oxvg: false`, instead of a raw loader error. The supported platforms
  are documented in the `oxvg` option section ([#123]).
- Rebuilding the icon collection no longer keeps the previous run's state, so
  icons deleted in between are dropped from the spritemap and every icon no
  longer warns about colliding with its own stale entry. Genuine collisions
  between two icons of the same run are still reported ([#124]).
- An array passed to `build.rollupOptions.external` is no longer written to in
  place. The route matcher is contributed through the config the plugin
  returns, so the array you pass keeps its own entries ([#125]).
- `vite build --watch` never rebuilt when an icon changed, because the build
  plugin did not register the icon directories with the watcher the way the dev
  server already did. Editing, adding and deleting an icon now each trigger a
  rebuild with a fresh spritemap ([#126]).
- Removing one of several icons sharing an id no longer frees that id while
  the others still use it, and an icon whose `idify` result changes no longer
  leaves the previous id claimed forever. Both cases reported duplicate ids
  that were not duplicates, or stayed quiet about ones that were ([#127]).
- A relative `width`/`height`, such as `100%` or `1.5em`, was read as that many
  user units, so `width="100%"` became a 100x100 sprite and overrode a perfectly
  good `viewBox`. Relative units and non-positive values now count as no
  dimension at all: the `viewBox` is used when there is one, and the icon is
  skipped with the usual warning when there is not. Absolute units are
  unchanged ([#128]).
- The dev HMR client was only injected when the entry HTML contained a
  lowercase `</body>`. An uppercase end tag, whitespace before its `>`, or an
  entry with no body tag at all left the client out with no warning, so icons
  rendered but never hot-updated ([#129]).
- `injectSvgOnDev: false` was overridden by a leftover `injectSVGOnDev: true`,
  so the deprecated option won over the current one during a migration
  ([#130]).
- A style filename with an uppercase extension, such as `out.SCSS`, produced
  plain CSS and an "invalid styles lang" warning. Extensions are matched
  case-insensitively now ([#131]).
- `styles.callback` output was thrown away when `styles.include` was `false`,
  leaving an empty file. `include` selects which generated blocks are emitted,
  so it no longer suppresses your own callback content. With no callback the
  file stays empty, as before ([#131]).
- A `route` of `/`, which `route: ''` also resolved to, made the dev server
  answer the site root with the spritemap and hid the application. It now warns
  and falls back to `/__spritemap` ([#132]).

## [7.1.0] - 2026-07-27

### Added

- `output.hrefAttribute` option to control the reference emitted on generated
  `<use>` elements: `'xlink:href'` (default), `'href'`, or `'both'`. Based on
  ([#99]) by @ChrisAdels.
- Object form for the `types` option with a `groups` key, generating several
  named union types from a single spritemap. Based on ([#108]) by @spaansba.
- This changelog.

### Changed

- The spritemap is now generated once per icon-set change instead of once per
  access. It was re-parsed and re-serialized on every read: three times per
  build, once per dev-server request to the route, and up to three times per
  icon change in dev ([#111]).
- The dev server answers the spritemap route only on an exact `GET` match, or
  the route plus its `__<hash>` suffix. A prefix match meant a second plugin
  instance on a route sharing the prefix never received its own requests.
- Type generation no longer emits `Prefix` and `IconsPrefixed` when
  `prefix: false`. Based on ([#107]) by @spaansba.

### Fixed

- `oxvg: true` barely optimized anything: it passed an empty job list, which OXVG
  reads as every job disabled. It now runs the `svgo` default configuration
  translated to OXVG jobs, so both optimizers produce the same output.
- A short route, or one containing regex metacharacters, could rewrite
  unrelated imports during build. `route: '/fla'` matched inside
  `svelte/internal/flags/async` and corrupted that specifier ([#97]).
- `output.name` had no effect on the emitted filename; its base name now fills
  the `[name]` token of `output.filename` ([#112]).
- New icons were ignored in dev on Windows until the server restarted ([#96]).
- One malformed SVG aborted the whole build or dev startup. It is now skipped
  with a warning naming the file ([#110]).
- The dev cache-busting hash was computed before the icons were sorted, so it
  described an ordering that was never served ([#111]).
- Silent failures now warn: an empty glob, and any icon skipped for missing
  dimensions ([#114]).
- The deprecated `injectSVGOnDev` casing warns, and optimizer errors name the
  optimizer actually in use ([#115]).
- The `createSpritemap` docs example used the wrong callback signature
  ([#113]).

## [7.0.1] - 2026-07-20

### Fixed

- Respect the Vite `base` for the `__spritemap` route in dev, and keep relative
  references correct ([#102]).
- Encode internal `url()` references inside the generated style data URI ([#98]).
- Keep the generated style `__route__` token base-agnostic so the output stays
  consistent across dev and build.

## [7.0.0] - 2026-04-01

### Added

- TypeScript icon-name type generation via the `types` option — emit a `.d.ts`
  with a union type of every icon name ([#90]).
- `styles.sizes` option to control the unit and base divisor of the generated
  width/height values (e.g. `px` → `em`/`rem`) ([#95]).
- Vite 8 support.

### Fixed

- Nuxt `viteEnvironmentApi` handling in dev ([#93]).

## [6.0.0] - 2025-12-22

### Added

- `route.name` option to name the spritemap route (used in logging and style
  generation).
- Typings for the client-side HMR events.

### Changed

- **Breaking:** dropped Node 18 support.
- Share a single `SVGManager` across all plugins, fixing Vue event pollution and
  several multiple-instance issues.
- Switched HMR to Vite's `hotUpdate` hook (from the deprecated
  `handleHotUpdate`), and use Vite hook filters for better performance.

### Fixed

- HMR when the spritemap is served from an absolute path.
- Prevent `hotUpdate` from leaking across multiple plugin instances.
- Nuxt TypeScript reference compatibility ([#38]).

## [5.0.0] - 2025-07-29

### Added

- OXVG optimizer support as an alternative to SVGO, via the `oxvg` option ([#80]).

### Changed

- **Breaking:** build moved to tsdown and the CommonJS build was dropped — the
  package is now ESM-only.

## [4.1.0] - 2025-04-29

### Added

- `gutter` option to add spacing (in pixels) between sprites and avoid overlap
  ([#75]).

## [4.0.1] - 2025-03-19

### Fixed

- `idify` typo affecting generated ids ([#71]).

## [4.0.0] - 2025-02-27

### Added

- Documentation site ([#65]).

### Changed

- Process SVGs in parallel for faster builds.
- Replaced `fast-glob` with `tinyglobby` for glob matching.

### Fixed

- Handle SVGs that share the same filename in different directories ([#69]).

## [3.0.1] - 2025-02-26

### Changed

- Dependency updates and maintenance.

## [3.0.0] - 2024-12-09

### Changed

- **Breaking:** renamed the `injectSVGOnDev` option to `injectSvgOnDev`
  (the old name is deprecated).
- **Breaking:** SVGO is now an optional peer dependency — install it only if you
  want SVGO optimization.
- Vite 6 support.

### Fixed

- SCSS warning raised during optimization.

## [2.3.1] - 2024-10-10

### Changed

- Test coverage improvements and maintenance.

## [2.3.0] - 2024-10-09

### Added

- Multiple-instance support via the `route` option, so several spritemaps can be
  generated in one project.
- Style customization: configurable variable/mixin `names`, the `include`
  (mixin) option, and a `callback` to customize the generated stylesheet.

### Fixed

- SVGs without a `viewBox` attribute.
- Style option handling in multi-instance dev mode.

## [2.2.4] - 2024-01-21

### Fixed

- Path formatting on Windows (use Vite's URL segment join).
- Peer dependency declarations.

## [2.2.3] - 2024-01-17

### Fixed

- Vue error raised when the referenced template is not found.
- Vue component with `use: false` ([#43]).
- Vue `view` warning handling.

## [2.2.2] - 2024-01-14

### Fixed

- Svelte `base` handling ([#40]).
- Wrong `href` attribute in the Vue component.

## [2.2.1] - 2024-01-13

### Fixed

- Vue component width/height.
- CJS warning when used with Nuxt ([#37]).

## [2.2.0] - 2024-01-10

### Fixed

- Miscellaneous fixes ([#34]); added a Nuxt demo.

## [2.1.0] - 2023-12-18

### Added

- `idify` option to customize each symbol's id.

## [2.0.1] - 2023-11-28

### Fixed

- Mark `__spritemap` as an external resource ([#30]).

## [2.0.0] - 2023-11-24

### Added

- Optional `prefix` option for sprite ids ([#29]).

### Changed

- **Breaking:** Vite 5 support and full ESM support.

### Fixed

- `ReferenceError: __dirname is not defined` under ESM ([#22]).

## [1.4.0] - 2023-11-08

### Added

- Basic `emitFile` support and a configurable manifest name (with typings).

### Fixed

- Transform issue ([#21]).

## [1.3.0] - 2023-08-11

### Added

- Vue component support (`.svg?use`), with a usage warning in the console.

## [1.2.0] - 2023-08-09

### Added

- `injectSVGOnDev` option to inject the spritemap into the body during dev.

### Fixed

- SVG update path handling.

## [1.1.0] - 2023-08-07

### Added

- `<mask>` element inside the spritemap ([#8]).

## [1.0.2] - 2023-05-23

### Fixed

- Bug fix ([#6]).

## [1.0.1] - 2023-04-18

### Changed

- Switched from Prettier to `@antfu/eslint-config` ([#2]).

## [1.0.0] - 2023-02-24

### Added

- Initial release: generate a symbol-based SVG spritemap from `.svg` files
  matched by a glob, with optional SVGO optimization, stylesheet generation, and
  HMR in dev.

[7.4.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.3.1...HEAD
[7.3.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.3.0...v7.3.1
[7.3.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.2.0...v7.3.0
[7.2.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.1.1...v7.2.0
[7.1.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.1.0...v7.1.1
[7.1.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.0.1...v7.1.0
[7.0.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v7.0.0...v7.0.1
[7.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v6.0.0...v7.0.0
[6.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v5.0.0...v6.0.0
[5.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v4.1.0...v5.0.0
[4.1.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v4.0.1...v4.1.0
[4.0.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v4.0.0...v4.0.1
[4.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v3.0.1...v4.0.0
[3.0.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v3.0.0...v3.0.1
[3.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.3.1...v3.0.0
[2.3.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.3.0...v2.3.1
[2.3.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.2.4...v2.3.0
[2.2.4]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.2.3...v2.2.4
[2.2.3]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.2.2...v2.2.3
[2.2.2]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.2.1...v2.2.2
[2.2.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.0.1...v2.1.0
[2.0.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.4.0...v2.0.0
[1.4.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/releases/tag/v1.0.0

[#8]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/8
[#2]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/2
[#6]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/6
[#21]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/21
[#22]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/22
[#29]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/29
[#30]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/30
[#34]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/34
[#37]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/37
[#38]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/38
[#40]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/40
[#43]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/43
[#65]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/65
[#69]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/69
[#71]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/71
[#75]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/75
[#80]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/80
[#90]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/90
[#93]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/93
[#95]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/95
[#98]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/98
[#102]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/102
[#96]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/96
[#97]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/97
[#99]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/99
[#107]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/107
[#108]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/108
[#110]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/110
[#111]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/111
[#112]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/112
[#113]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/113
[#114]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/114
[#115]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/115
[#117]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/117
[#118]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/118
[#119]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/119
[#121]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/121
[#122]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/122
[#123]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/123
[#124]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/124
[#125]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/125
[#126]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/126
[#127]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/127
[#128]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/128
[#129]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/129
[#130]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/130
[#131]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/131
[#132]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/132
[#135]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/135
[#136]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/136
[#138]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/138
[#140]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/140
[#141]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/141
[#142]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/142
[#143]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/143
[#144]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/144
[#145]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/145
[#146]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/146
[#148]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/148
[#149]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/149
[#151]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/151
[#155]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/155
[#156]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/156
[#157]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/157
[#159]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/159
[#161]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/161
[#172]: https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/172
[oxvg#264]: https://github.com/noahbald/oxvg/issues/264
[svg-spritemap-webpack-plugin]: https://github.com/cascornelissen/svg-spritemap-webpack-plugin/blob/master/docs/variables.md
