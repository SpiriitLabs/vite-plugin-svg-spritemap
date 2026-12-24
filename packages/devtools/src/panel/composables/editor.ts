import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import { openInEditor } from '../utils/editor'
import { resolveFile } from '../utils/files'
import { useToast } from './toast'

export function useEditor() {
  const { show } = useToast()

  async function openIcon(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon): Promise<void> {
    if (await openInEditor(resolveFile(spritemap.root, icon.file)))
      show(`Asked the dev server to open ${icon.file}`)
    else
      show('Could not reach the dev server', { failed: true })
  }

  return { openIcon }
}
