let probe: CanvasRenderingContext2D | null | undefined

export function isColor(value: string): boolean {
  return value !== '' && !/currentcolor/i.test(value) && CSS.supports('color', value)
}

/** The #rrggbb a color input needs, or null for a color it can't hold (alpha, keywords like transparent) */
export function toHex(value: string): string | null {
  probe ??= document.createElement('canvas').getContext('2d')
  if (!probe)
    return null
  probe.fillStyle = '#000'
  probe.fillStyle = value
  return /^#[\da-f]{6}$/i.test(probe.fillStyle)
    ? probe.fillStyle
    : null
}
