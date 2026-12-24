// written by hand, so the dev transform writes the hash served at load in
const baked = '/__spritemap#sprite-vite'

// a later mount of a reference written before an edit
window.mount = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', baked)
  svg.append(use)
  document.getElementById('mounts').replaceChildren(svg)
  return use
}
