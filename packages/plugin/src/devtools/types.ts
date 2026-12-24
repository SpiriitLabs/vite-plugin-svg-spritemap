import type { PreviewBackground } from '@/helpers/devtoolsSettings'

export type { CardSize, CopyFormat, PreviewBackground, DevtoolsSettings as Settings } from '@/helpers/devtoolsSettings'
export type GlyphName = 'copy' | 'check' | 'close' | 'chevron' | 'edit'
/** A variable of an icon, with its default or the value typed for it */
export type VariableEntry = [name: string, value: string]

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  swatch?: PreviewBackground
  hue?: number
}
