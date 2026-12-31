import type { DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import { createGlobalState, useEventListener, useFetch } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useEvents } from './events'

export const useSpritemaps = createGlobalState(() => {
  // A newer request aborts the one before it, so a late answer never rolls the list back
  const { data, error, execute, onFetchFinally } = useFetch('api', { cache: 'no-store' }).json<DevtoolsSpritemap[]>()
  const spritemaps = computed(() => data.value ?? [])
  const loaded = ref(false)
  const failed = computed(() => error.value != null)

  onFetchFinally(() => {
    loaded.value = true
  })

  // Every message reads the same, so the event is listened to rather than its data watched
  const { eventSource, onReopen } = useEvents()
  useEventListener(eventSource, 'message', () => execute())
  onReopen(() => execute())

  return { spritemaps, loaded, failed }
})
