import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtools'
import { openInEditor } from '../utils/editor'
import { useToast } from './toast'

export function useEditor() {
  const { show } = useToast()

  async function openIcon(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon): Promise<void> {
    if (await openInEditor(`${spritemap.root}/${icon.file}`))
      show(`Asked the dev server to open ${icon.file}`)
    else
      show('Could not reach the dev server', { failed: true })
  }

  return { openIcon }
}
