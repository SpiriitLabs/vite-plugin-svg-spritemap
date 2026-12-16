let probe: CanvasRenderingContext2D | null | undefined

export function isColor(value: string): boolean {
  return value !== '' && !/currentcolor/i.test(value) && CSS.supports('color', value)
}

/** The #rrggbb a color input needs, or null for a color it can't hold (alpha, transparent, currentColor) */
export function toHex(value: string): string | null {
  probe ??= document.createElement('canvas').getContext('2d')
  // A detached canvas resolves currentColor to black
  if (!probe || /currentcolor/i.test(value))
    return null
  probe.fillStyle = '#000'
  probe.fillStyle = value
  return /^#[\da-f]{6}$/i.test(probe.fillStyle)
    ? probe.fillStyle
    : null
}
