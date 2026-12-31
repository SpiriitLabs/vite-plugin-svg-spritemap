/** The logo as a mask: the dock paints it in the button colour, which turns to the primary colour while the panel is open */
function dockIcon(): string {
  const tiles = [
    [0, 0, 1],
    [116, 0, 0.35],
    [232, 0, 1],
    [0, 116, 0.35],
    [232, 116, 0.35],
    [0, 232, 1],
    [116, 232, 0.35],
    [232, 232, 1],
  ]
    .map(([x, y, opacity]) => `<rect x="${x}" y="${y}" width="88" height="88" rx="4" opacity="${opacity}"/>`)
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-36 -36 392 392"><g transform="translate(160 160) skewX(-10) translate(-160 -160)">${tiles}</g><path d="M143 112H162L145 208H126Z M176 112H195L178 208H159Z M118 133H214L210 153H114Z M110 168H206L202 188H106Z" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg>`
  return `mask:data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const DOCK_ICON: string = dockIcon()
