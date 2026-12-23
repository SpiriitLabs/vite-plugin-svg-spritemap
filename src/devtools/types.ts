export type CopyFormat = 'name' | 'symbol' | 'use' | 'img' | 'css' | 'mixin' | 'import' | 'component' | 'importView'
export type PreviewBackground = 'theme' | 'light' | 'dark' | 'checker'
export type CardSize = 's' | 'm' | 'l'
export type GlyphName = 'copy' | 'check' | 'close' | 'chevron' | 'edit'
/** A variable of an icon, with its default or the value typed for it */
export type VariableEntry = [name: string, value: string]

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  swatch?: PreviewBackground
  hue?: number
}

export interface Settings {
  copy: CopyFormat
  bg: PreviewBackground
  size: CardSize
  /** The formats moved by hand, in their new order: the others follow in the default one */
  formatOrder: CopyFormat[]
  hiddenCopyAs: CopyFormat[]
  hiddenDetails: CopyFormat[]
  detailsWidth?: number
  /** The spritemaps whose section is closed, each by the root of its project and its id */
  collapsed: string[]
}
