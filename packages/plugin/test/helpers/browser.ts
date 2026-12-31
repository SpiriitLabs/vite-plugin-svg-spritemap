import type { Browser, Page } from 'playwright'

/** A page in a context of its own, allowed to use the clipboard: close it with `page.context().close()` */
export async function newClipboardPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  return context.newPage()
}

export async function readClipboard(page: Page): Promise<string> {
  const text = await page.evaluate(() => navigator.clipboard.readText())
  // The Windows clipboard turns \n into \r\n
  return text.replaceAll('\r\n', '\n')
}

/** Hides the tab of a page, or shows it again, as far as the page can tell */
export async function setVisibility(page: Page, state: DocumentVisibilityState): Promise<void> {
  await page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
}
