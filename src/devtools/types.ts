export type CopyFormat = 'name' | 'symbol' | 'use' | 'img' | 'css' | 'mixin' | 'import' | 'component' | 'importView'
/** The formats the copy button of a card offers */
export type QuickFormat = Exclude<CopyFormat, 'mixin' | 'import' | 'component' | 'importView'>
export type PreviewBackground = 'theme' | 'light' | 'dark' | 'checker'
export type CardSize = 's' | 'm' | 'l'
export type GlyphName = 'copy' | 'check' | 'close' | 'chevron' | 'edit'
/** A variable of an icon, with its default or the value typed for it */
export type VariableEntry = [name: string, value: string]

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Shown in place of the label, which then only names the option */
  short?: string
  swatch?: PreviewBackground
  hue?: number
}

export interface Settings {
  copy: QuickFormat
  bg: PreviewBackground
  size: CardSize
  detailsWidth?: number
  collapsed: string[]
}
