import type { SvgVariablesResult } from '@helpers/variables'
import type { Jobs as OxvgConfig } from '@oxvg/napi'
import type { Config as SvgoConfig } from 'svgo'
import type { HotUpdateOptions, ResolvedConfig } from 'vite'
import type { Glob, Options, SvgMapObject, SvgVariables } from '@/types'
import { promises as fs } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { isStylesKey, needsEscaping } from '@helpers/escape'
import { hashContent } from '@helpers/hash'
import { toUserUnits } from '@helpers/length'
import { log } from '@helpers/log'
import { getOptimize as getOptimiseOxvg, getOptions as getOptionsOxvg } from '@helpers/oxvg'
import { getOptimize as getOptimizeSvgo, getOptions as getOptionsSvgo } from '@helpers/svgo'
import { extractSvgVariables, hasVariables, resolvesSpritemap, resolveVariableTokens, sortVariableDefaults } from '@helpers/variables'
import { DOMImplementation, DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { glob } from 'tinyglobby'
import { Styles } from '@/core/styles'
import { Types } from '@/core/types'
import { calculateY } from '@/helpers/calculateY'
import { cleanAttributes } from '@/helpers/cleanAttributes'
import { comparePaths } from '@/helpers/comparePaths'
import { scopeIds } from '@/helpers/scopeIds'

/**
 * Manages SVG files for creating a sprite map
 */
export class SVGManager {
  private _options: Options
  private _parser: DOMParser
  /** Files claiming each derived id, so one of them going away frees it only once none is left. */
  private _ids: Map<string, Set<string>>
  /** Every file read, a second claimant of an id included, so it can take over once the first goes away. */
  private _svgs: Map<string, SvgMapObject>
  /** Memoized `_keptSvgs()`. `null` means "recompute". */
  private _kept: Map<string, SvgMapObject> | null = null
  private _iconsPattern: Glob
  private _config: ResolvedConfig
  /** Memoized `_generateSpritemap()` output. `null` means "regenerate". */
  private _spritemap: string | null = null
  /** Cache-busting hash of `_spritemap`. Invalidated alongside it. */
  private _hash: string | null = null
  private _optimizeType: 'svgo' | 'oxvg' | null = null
  private _optimize: Awaited<ReturnType<typeof getOptimizeSvgo | typeof getOptimiseOxvg>> | null = null
  /** Built once alongside `_optimize`, it does not vary per file. */
  private _optimizeConfig: SvgoConfig | OxvgConfig | undefined
  /** Last content written per file, to skip byte-identical rewrites. */
  private _written = new Map<string, string>()
  /** Last variable warnings logged per file, so a re-save stays silent. */
  private _warned = new Map<string, string>()
  /** Last unusual id warned about per file, so a re-save stays silent. */
  private _idWarned = new Map<string, string>()
  /** Last files warned about per shared id, so a re-save stays silent. */
  private _duplicateWarned = new Map<string, string>()
  private _variablesLangWarned = false
  private _routeUrl: string
  /** The scan in flight, joined by any `updateAll()` called before it settles. */
  private _updatingAll: Promise<void> | null = null
  /** The last generated-files write scheduled, so the next one starts after it. */
  private _filesTail: Promise<void> = Promise.resolve()
  /** A write scheduled but not started yet, which any new change can join. */
  private _filesPending: Promise<void> | null = null

  constructor(iconsPattern: Glob, options: Options, config: ResolvedConfig, routeUrl: string) {
    this._parser = new DOMParser()
    this._options = options
    this._ids = new Map()
    this._svgs = new Map()
    this._iconsPattern = iconsPattern
    this._config = config
    this._routeUrl = routeUrl
  }

  /**
   * Update a single SVG file in the spritemap
   * @param filePath - The path of the SVG file to update
   * @param loop - Whether this update is part of a bulk update (to optimize performance)
   * @param read - How to read the file, straight from the disk by default
   * @returns True if the SVG file was updated, false otherwise
   */
  async update(filePath: string, loop = false, read: HotUpdateOptions['read'] = () => fs.readFile(filePath, 'utf8')): Promise<boolean> {
    const name = basename(filePath, '.svg')
    let svg: string
    try {
      svg = await read()
    }
    catch (error) {
      log({ level: 'error', message: `Failed to read file '${filePath}': ${error}`, logger: this._config.logger })
      return false
    }

    const { width, height, viewBox } = this._extractSvgDimensions(svg, filePath)
    if (!width || !height || !viewBox)
      return false

    if (!loop) {
      await this._initializeOptimizer()
    }

    svg = await this._optimizeSvg(svg)

    let extracted: SvgVariablesResult | null = null
    if (this._options.variables !== false) {
      extracted = extractSvgVariables(svg)
      // unconditional: an empty set is what resets the memo, so an icon that loses
      // its `var()` and gets it back warns again
      this._logVariableWarnings(filePath, extracted?.warnings ?? [])
    }

    let source = svg
    let variables: SvgVariables | undefined
    if (extracted && extracted.defaults.size > 0) {
      variables = {
        defaults: sortVariableDefaults(extracted.defaults),
        sourceTemplate: extracted.template,
      }
      if (resolvesSpritemap(this._options.variables))
        source = resolveVariableTokens(variables.sourceTemplate, variables.defaults)
    }

    const svgData = {
      width,
      height,
      viewBox,
      filePath,
      source,
      ...(variables && { variables }),
    }

    const id = this._options.idify(name, svgData)
    this._logIdWarning(filePath, id)

    // `idify` can derive a different id from the same file, so a re-update
    // has to give the previous one back before claiming the new one
    const previous = this._svgs.get(filePath)
    if (previous && previous.id !== id)
      this._releaseId(previous.id, filePath)

    this._claimId(id, filePath)
    this._svgs.set(filePath, {
      ...svgData,
      id,
    })
    this._invalidateSpritemap()

    if (!loop) {
      this._sortSvgs()
      this._logDuplicateIds()
      await this._writeGeneratedFiles()
    }

    return true
  }

  /**
   * Remove a single SVG file from the spritemap
   * @param filePath - The path of the SVG file to remove
   * @returns True if the SVG file was removed, false if it was not found
   */
  async delete(filePath: string): Promise<boolean> {
    const svg = this._svgs.get(filePath)
    if (!svg)
      return false

    this._releaseId(svg.id, filePath)
    this._svgs.delete(filePath)
    this._warned.delete(filePath)
    this._idWarned.delete(filePath)
    this._invalidateSpritemap()
    this._sortSvgs()
    this._logDuplicateIds()
    await this._writeGeneratedFiles()
    return true
  }

  /**
   * Record that a file uses an id
   */
  private _claimId(id: string, filePath: string): void {
    const owners = this._ids.get(id)
    if (owners)
      owners.add(filePath)
    else
      this._ids.set(id, new Set([filePath]))
  }

  /**
   * Give up a file's claim on an id, freeing it once no file is left
   */
  private _releaseId(id: string, filePath: string): void {
    const owners = this._ids.get(id)
    // callers only release an id they just read off a tracked file
    /* v8 ignore next 2 -- @preserve */
    if (!owners)
      return

    owners.delete(filePath)
    if (!owners.size)
      this._ids.delete(id)
  }

  /**
   * Warn once per set of files sharing an id, naming each of them
   */
  private _logDuplicateIds(): void {
    const warned = new Map<string, string>()
    for (const [id, owners] of this._ids) {
      if (owners.size < 2)
        continue

      const files = [...owners].sort(comparePaths)
      const key = files.join('\n')
      warned.set(id, key)
      if (this._duplicateWarned.get(id) === key)
        continue

      log({
        level: 'warn',
        message: `Sprites ${files.map(file => `'${file}'`).join(', ')} have the same id (${id}). Only the first by path, '${files[0]}', is kept: give the others their own id with \`idify\`.`,
        logger: this._config.logger,
      })
    }
    this._duplicateWarned = warned
  }

  /**
   * Extract width, height and viewBox from SVG
   * @param svg - The SVG content as a string
   * @param filePath - The path of the SVG file (for logging purposes)
   * @returns An object containing width, height and viewBox (if available)
   */
  private _extractSvgDimensions(svg: string, filePath: string): { width?: number, height?: number, viewBox?: number[] } {
    let document: ReturnType<DOMParser['parseFromString']>
    try {
      document = this._parser.parseFromString(svg, 'image/svg+xml')
    }
    catch (error) {
      log({ level: 'warn', message: `Sprite '${filePath}' could not be parsed and was skipped: ${error}`, logger: this._config.logger })
      return {}
    }
    const documentElement = document.documentElement

    // viewBox values may be separated by whitespace and/or a comma (SVG 1.1 §7.7)
    let viewBox = (
      documentElement?.getAttribute('viewBox')
      || documentElement?.getAttribute('viewbox')
    )
      ?.trim()
      .split(/[\s,]+/)
      .map(a => Number.parseFloat(a))

    let width = toUserUnits(documentElement?.getAttribute('width'))
    let height = toUserUnits(documentElement?.getAttribute('height'))

    const hasUsableViewBox
      = Array.isArray(viewBox) && viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0

    if (!hasUsableViewBox && (!width || !height)) {
      log({ level: 'warn', message: `Sprite '${filePath}' was skipped: it needs a valid viewBox or both width and height attributes.`, logger: this._config.logger })
      return {}
    }

    if (!hasUsableViewBox && width && height)
      viewBox = [0, 0, width, height]

    if (!width && viewBox)
      width = viewBox[2]

    if (!height && viewBox)
      height = viewBox[3]

    return { width, height, viewBox }
  }

  /** Skips a set already logged: the dev server re-processes an icon per save. */
  /**
   * An id outside letters, digits, `-` and `_` is escaped in the generated files, which
   * keeps them valid but makes a class name awkward to write, and Less (or Stylus, for an
   * id holding both quotes) cannot hold it at all.
   */
  private _logIdWarning(filePath: string, id: string): void {
    const lang = typeof this._options.styles === 'object'
      ? this._options.styles.lang
      : undefined
    const escaped = needsEscaping(id)
    const omitted = typeof lang !== 'undefined' && !isStylesKey(lang, id)

    if (!escaped && !omitted) {
      this._idWarned.delete(filePath)
      return
    }
    if (this._idWarned.get(filePath) === id)
      return
    this._idWarned.set(filePath, id)

    const message = [
      `Sprite '${filePath}' has the id "${id}"${escaped
        ? ', which the generated stylesheet and types escape'
        : ''}.`,
      omitted && `It is left out of the ${lang} stylesheet, which cannot reference it.`,
      'Give it a plain id (letters, digits, `-` and `_`) with `idify`.',
    ].filter(Boolean).join(' ')
    log({ level: 'warn', message, logger: this._config.logger })
  }

  private _logVariableWarnings(filePath: string, warnings: string[]): void {
    const key = warnings.join('\n')
    if (this._warned.get(filePath) === key)
      return

    this._warned.set(filePath, key)
    for (const warning of warnings)
      log({ level: 'warn', message: `Sprite '${filePath}': ${warning}`, logger: this._config.logger })
  }

  /**
   * Optimize SVG using SVGO or OXVG if available
   * @param svg - The SVG content as a string
   * @returns The optimized SVG content as a string
   */
  private async _optimizeSvg(svg: string): Promise<string> {
    if (this._optimize && this._optimizeType) {
      try {
        const optimizedSvg = this._optimize(svg, this._optimizeConfig)
        if (typeof optimizedSvg === 'string')
          return optimizedSvg
        // OXVG returns a string, SVGO an object with `data`
        /* v8 ignore else -- @preserve */
        if ('data' in optimizedSvg)
          return optimizedSvg.data
      }
      catch (error) {
        log({ level: 'warn', message: `${this._optimizeType.toUpperCase()} optimization failed: ${error}`, logger: this._config.logger })
      }
    }

    return svg
  }

  /**
   * Initialize SVGO optimizer
   */
  private async _initializeOptimizer(): Promise<void> {
    if (this._optimize !== null)
      return

    // Try to load SVGO first, if not available, fallback to OXVG
    if (this._options.svgo !== false)
      this._optimize = await getOptimizeSvgo()
    if (this._optimize) {
      log({ level: 'info', message: `Using SVGO for SVG optimization on ${this._options.route.name}.`, logger: this._config.logger })
      this._optimizeType = 'svgo'
      this._optimizeConfig = getOptionsSvgo(this._options.svgo, this._options.prefix)
    }
    if (this._options.svgo && !this._optimize) {
      log({ level: 'warn', message: `You need to install SVGO to be able to optimize your SVG with it.`, logger: this._config.logger })
    }

    if (this._optimize)
      return

    if (this._options.oxvg !== false)
      this._optimize = await getOptimiseOxvg(this._config.logger)
    if (this._optimize) {
      log({ level: 'info', message: `Using OXVG for SVG optimization on ${this._options.route.name}.`, logger: this._config.logger })
      this._optimizeType = 'oxvg'
      this._optimizeConfig = await getOptionsOxvg(this._options.oxvg, this._options.prefix)
    }
    if (this._options.oxvg && !this._optimize) {
      log({ level: 'warn', message: `You need to install OXVG to be able to optimize your SVG with it.`, logger: this._config.logger })
    }
  }

  /**
   * Update all SVG files in the glob pattern
   *
   * Concurrent environment builds share this manager (#144), and a second scan
   * starting over would empty the set the first is still loading, so a call made
   * while one runs joins it rather than starting its own.
   */
  updateAll(): Promise<void> {
    this._updatingAll ??= this._updateAll().finally(() => {
      this._updatingAll = null
    })
    return this._updatingAll
  }

  private async _updateAll(): Promise<void> {
    const iconsPath = await glob(this._iconsPattern, {
      cwd: this._config.root,
      absolute: true,
    })

    if (iconsPath.length === 0) {
      const pattern = Array.isArray(this._iconsPattern)
        ? this._iconsPattern.join(', ')
        : this._iconsPattern
      log({ level: 'warn', message: `No SVG files found for pattern '${pattern}' on route '${this._options.route.name}'. The spritemap will be empty.`, logger: this._config.logger })
    }

    // A second run (a watch rebuild) must not inherit the first one's state:
    // deleted icons would linger and every id would collide with itself.
    this._svgs.clear()
    this._ids.clear()
    this._warned.clear()
    this._idWarned.clear()
    this._duplicateWarned.clear()
    this._invalidateSpritemap()

    // Initialize SVGO before parallel processing to avoid race conditions
    await this._initializeOptimizer()

    // Process files in parallel for better performance.
    // Use allSettled so a single failing icon cannot abort the whole batch.
    const results = await Promise.allSettled(
      iconsPath.map(iconPath => this.update(iconPath, true)),
    )
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        log({ level: 'error', message: `Failed to process '${iconsPath[index]}': ${result.reason}`, logger: this._config.logger })
      }
    })
    this._sortSvgs()
    this._logDuplicateIds()
    await this._writeGeneratedFiles()
  }

  /**
   * The SVG sprite map, memoized. Regenerating re-parses every icon
   */
  get spritemap(): string {
    if (this._spritemap === null)
      this._spritemap = this._generateSpritemap()
    return this._spritemap
  }

  /**
   * Cache-busting token for the dev route, derived from the served spritemap
   */
  public get hash(): string {
    if (this._hash === null)
      this._hash = hashContent(this.spritemap)
    return this._hash
  }

  /**
   * Call after every `_svgs` write, reorders included. Order affects output
   */
  private _invalidateSpritemap(): void {
    this._spritemap = null
    this._hash = null
    this._kept = null
  }

  /**
   * Generate the SVG sprite map
   */
  private _generateSpritemap(): string {
    const DOM = new DOMImplementation().createDocument(null, '', null)
    const Serializer = new XMLSerializer()
    const spritemap = DOM.createElement('svg')
    spritemap.setAttribute('xmlns', 'http://www.w3.org/2000/svg')

    if (this._options.output && this._options.output.use && this._options.output.hrefAttribute !== 'href')
      spritemap.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink')

    // return empty spritemap
    if (!this.svgs.size)
      return Serializer.serializeToString(spritemap)

    const sizes: { width: number[], height: number[] } = {
      width: [],
      height: [],
    }
    this.svgs.forEach((svg) => {
      const symbol = DOM.createElement('symbol')
      const document = this._parser.parseFromString(svg.source, 'image/svg+xml')
      const documentElement = document.documentElement
      // svg.source already parsed once, the root element is always there
      /* v8 ignore else -- @preserve */
      if (documentElement)
        scopeIds(documentElement, this._options.prefix + svg.id)
      /* v8 ignore next 6 -- @preserve */
      let attributes = documentElement
        ? cleanAttributes(
            Array.from(documentElement.attributes),
            'symbol',
          )
        : []

      // spritemap attributes
      // unreachable while cleanAttributes strips namespaced attributes
      /* v8 ignore next 4 -- @preserve */
      attributes.forEach((attr) => {
        if (attr.name.toLowerCase().startsWith('xmlns:'))
          spritemap.setAttribute(attr.name, attr.value)
      })

      // symbol attributes
      attributes.forEach((attr) => {
        symbol.setAttribute(attr.name, attr.value)
      })
      symbol.setAttribute('id', this._options.prefix + svg.id)
      symbol.setAttribute('viewBox', svg.viewBox.join(' '))

      // add childs
      /* v8 ignore else -- @preserve */
      if (documentElement) {
        Array.from(documentElement.childNodes).forEach((child) => {
          symbol.appendChild(child)
        })
      }

      spritemap.appendChild(symbol)
      const y = calculateY(sizes.height, this._options.gutter)

      // use
      if (this._options.output && this._options.output.use) {
        const use = DOM.createElement('use')
        const hrefAttribute = this._options.output.hrefAttribute
        const reference = `#${this._options.prefix + svg.id}`
        if (hrefAttribute !== 'xlink:href')
          use.setAttribute('href', reference)
        if (hrefAttribute !== 'href')
          use.setAttribute('xlink:href', reference)
        use.setAttribute('width', svg.width.toString())
        use.setAttribute('height', svg.height.toString())
        use.setAttribute('y', y.toString())
        spritemap.appendChild(use)
      }

      // view
      if (this._options.output && this._options.output.view) {
        const view = DOM.createElement('view')
        /* v8 ignore next 6 -- @preserve */
        attributes = documentElement
          ? cleanAttributes(
              Array.from(documentElement.attributes),
              'view',
            )
          : []
        attributes.forEach((attr) => {
          view.setAttribute(attr.name, attr.value)
        })
        view.setAttribute('id', `${this._options.prefix + svg.id}-view`)
        view.setAttribute(
          'viewBox',
          `0 ${Math.max(0, y)} ${svg.width} ${svg.height}`,
        )
        spritemap.appendChild(view)
      }

      sizes.width.push(svg.width)
      sizes.height.push(svg.height)
    })

    return Serializer.serializeToString(spritemap)
  }

  /**
   * Regenerate the stylesheet and types from the current set. Changes run
   * concurrently, so writes made from their own snapshots would land in any order
   * (#145): writes go one at a time instead, and a change arriving while one is
   * waiting joins it, since that write has not read the set yet.
   */
  private _writeGeneratedFiles(): Promise<void> {
    if (this._filesPending)
      return this._filesPending

    const write = this._filesTail.then(async () => {
      this._filesPending = null
      await this.createFileStyle()
      await this.createFileTypes()
    })
    this._filesPending = write
    this._filesTail = write
    return write
  }

  /**
   * Write a generated file. The cache alone cannot decide to skip: the file
   * may have been removed since, and would then never come back.
   */
  private async _writeGenerated(path: string, content: string): Promise<void> {
    if (this._written.get(path) === content && await this._isOnDisk(path))
      return

    await fs.mkdir(dirname(path), { recursive: true })
    await fs.writeFile(path, content, 'utf8')
    this._written.set(path, content)
  }

  /**
   * Check if the file is present
   */
  private async _isOnDisk(path: string): Promise<boolean> {
    try {
      await fs.access(path)
      return true
    }
    catch {
      return false
    }
  }

  /**
   * Generate and write CSS styles file
   */
  private async createFileStyle(): Promise<void> {
    if (typeof this._options.styles !== 'object')
      return

    const { lang } = this._options.styles
    if (!this._variablesLangWarned && lang === 'css' && hasVariables(this.svgs)) {
      this._variablesLangWarned = true
      log({ level: 'warn', message: `Icon variables cannot be substituted with \`styles.lang: 'css'\`, the default values are used. Use \`scss\`, \`styl\` or \`less\` for themable icons.`, logger: this._config.logger })
    }

    try {
      const styleGen: Styles = new Styles(this.svgs, this._options, this._routeUrl)
      const content = await styleGen.generate()
      const path = resolve(this._config.root, this._options.styles.filename)
      await this._writeGenerated(path, content)
    }
    catch (error) {
      log({ level: 'error', message: `Failed to create style file: ${error}`, logger: this._config.logger })
    }
  }

  /**
   * Generate and write TypeScript type definition file
   */
  private async createFileTypes(): Promise<void> {
    if (!this._options.types)
      return

    try {
      const typesGen: Types = new Types(this.svgs, this._options, this._config.root)
      const content = typesGen.generate()
      const path = resolve(this._config.root, this._options.types.filename)
      await this._writeGenerated(path, content)
    }
    catch (error) {
      log({ level: 'error', message: `Failed to create type file: ${error}`, logger: this._config.logger })
    }
  }

  /**
   * The icons of the spritemap: one per id, the first file by path when several share it
   */
  public get svgs(): Map<string, SvgMapObject> {
    this._kept ??= this._keptSvgs()
    return this._kept
  }

  private _keptSvgs(): Map<string, SvgMapObject> {
    const kept = new Map<string, SvgMapObject>()
    this._svgs.forEach((svg, filePath) => {
      const owners = this._ids.get(svg.id)!
      if (owners.size === 1 || [...owners].sort(comparePaths)[0] === filePath)
        kept.set(filePath, svg)
    })
    return kept
  }

  /**
   * The icon the spritemap holds for a file: its own, or the one kept under the id it shares
   * @param filePath - The path of a managed SVG file
   */
  public iconFor(filePath: string): SvgMapObject | undefined {
    const svg = this._svgs.get(filePath)
    if (!svg)
      return
    if (this.svgs.has(filePath))
      return svg
    return [
      ...this.svgs.values(),
    ].find(icon => icon.id === svg.id)
  }

  /**
   * Get all directories containing SVGs
   */
  public get directories(): Set<string> {
    const directories = new Set<string>()
    this._svgs.forEach((svg) => {
      directories.add(dirname(svg.filePath))
    })
    return directories
  }

  /**
   * Sort the internal SVGs Map alphabetically by file path
   */
  private _sortSvgs(): void {
    const entries = [
      ...this._svgs.entries(),
    ]
    entries.sort((a, b) => comparePaths(a[0], b[0]))

    this._svgs.clear()
    for (const [key, value] of entries) {
      this._svgs.set(key, value)
    }
    this._invalidateSpritemap()
  }

  /**
   * Check if an SVG file is already managed
   * @param filePath - The path of the SVG file to check
   * @returns True if the SVG file is managed, false otherwise
   */
  public has(filePath: string): boolean {
    return this._svgs.has(filePath)
  }

  /**
   * Get the icons glob pattern
   * @return The icons glob pattern
   */
  public get iconsPattern(): Glob {
    return this._iconsPattern
  }
}
