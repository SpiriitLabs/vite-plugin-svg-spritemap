function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement
  const field = Object.assign(document.createElement('textarea'), { value: text })
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0'
  document.body.append(field)
  field.select()
  try {
    return document.execCommand('copy')
  }
  finally {
    field.remove()
    if (previousFocus instanceof HTMLElement)
      previousFocus.focus({ preventScroll: true })
  }
}

export async function copyText(text: string): Promise<boolean> {
  // The DevTools iframe may not be granted `clipboard-write`
  try {
    await navigator.clipboard.writeText(text)
    return true
  }
  catch {
    return legacyCopy(text)
  }
}
