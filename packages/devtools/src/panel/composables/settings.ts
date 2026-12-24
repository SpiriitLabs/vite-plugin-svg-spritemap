import type { Settings } from '../types'
import type { DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import { createGlobalState, useEventListener, useFetch } from '@vueuse/core'
import { ref, watch } from 'vue'
import { HIDDEN_FROM_COPY_AS } from '../utils/formats'
import { toggled } from '../utils/lists'
import { useEvents } from './events'

const DEFAULTS: Settings = {
  copy: 'name',
  bg: 'theme',
  size: 'm',
  formatOrder: [],
  hiddenCopyAs: HIDDEN_FROM_COPY_AS,
  hiddenDetails: [],
  detailsWidth: null,
  collapsed: [],
}

function isSame(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export const useSettings = createGlobalState(() => {
  const settings = ref<Settings>({ ...DEFAULTS })
  /** False until the saved settings are read: the panel would show the defaults first */
  const loaded = ref(false)

  /** The settings the server has, as far as the panel knows */
  let saved = DEFAULTS
  let read = false
  let saving = false

  function unsaved(): Partial<Settings> {
    const changed = Object.entries(settings.value).filter(([key, value]) => !isSame(value, saved[key as keyof Settings]))
    return Object.fromEntries(changed)
  }

  /** Takes the settings of the server, except the ones changed here and not saved yet */
  function receive(values: Partial<Settings>): void {
    const changes = unsaved()
    saved = {
      ...saved,
      ...values,
    }
    settings.value = {
      ...saved,
      ...changes,
    }
  }

  /** One request at a time, so the last value sent is the one kept */
  async function save(): Promise<void> {
    // Before a first read, a list would be saved without what the server already holds
    if (saving || !read)
      return
    saving = true
    let changes = unsaved()
    while (Object.keys(changes).length > 0) {
      // Before the answer: the server tells every panel, and this one would undo its own newer change
      const before = saved
      saved = {
        ...saved,
        ...changes,
      }
      // Kept alive for a change made just before the panel closes
      const request = useFetch('settings', { keepalive: true })
      const { error } = await request.patch(JSON.stringify(changes))
      if (error.value) {
        // Sent with the next change, or once the server is back
        saved = before
        break
      }
      changes = unsaved()
    }
    saving = false
  }

  const request = useFetch('settings', { cache: 'no-store' })
  const { data, execute, onFetchResponse, onFetchFinally } = request.json<Partial<Settings>>()

  onFetchResponse(() => {
    receive(data.value ?? {})
    read = true
    save()
  })
  onFetchFinally(() => {
    loaded.value = true
  })
  watch(settings, () => save(), { deep: true })

  // Another panel saved a setting
  const { eventSource, onReopen } = useEvents()
  useEventListener(eventSource, 'settings', ({ data }: MessageEvent<string>) => receive(JSON.parse(data)))
  onReopen(() => execute())

  function isCollapsed({ id }: DevtoolsSpritemap): boolean {
    return settings.value.collapsed.includes(id)
  }

  function toggleCollapsed({ id }: DevtoolsSpritemap): void {
    settings.value.collapsed = toggled(settings.value.collapsed, id)
  }

  return {
    settings,
    loaded,
    isCollapsed,
    toggleCollapsed,
  }
})
