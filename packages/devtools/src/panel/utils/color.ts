const CURRENT_COLOR_RE = /currentcolor/i

let probe: CanvasRenderingContext2D | null | undefined

export function isColor(value: string): boolean {
  return value !== '' && CSS.supports('color', value)
}

/**
 * The #rrggbb a color input needs, or null for a color it can't hold (alpha, transparent).
 * `currentColor` reads as `color`, the one typed for the icon, and is null without one
 */
export function toHex(value: string, color = ''): string | null {
  probe ??= document.createElement('canvas').getContext('2d')
  // A detached canvas resolves currentColor to black
  if (!probe || (CURRENT_COLOR_RE.test(value) && (!isColor(color) || CURRENT_COLOR_RE.test(color))))
    return null
  probe.fillStyle = '#000'
  probe.fillStyle = value.replace(/currentcolor/gi, color)
  return /^#[\da-f]{6}$/i.test(probe.fillStyle)
    ? probe.fillStyle
    : null
}
