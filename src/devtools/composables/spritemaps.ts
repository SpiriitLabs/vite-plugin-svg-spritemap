import type { DevtoolsSpritemap } from '@/helpers/devtools'
import { createGlobalState, useEventListener, useEventSource, useFetch } from '@vueuse/core'
import { computed, ref } from 'vue'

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
  const { eventSource } = useEventSource('events')
  useEventListener(eventSource, 'message', () => execute())

  // A stream that opens again may have missed a change, or reached another server
  let opened = false
  useEventListener(eventSource, 'open', () => {
    if (opened)
      execute()
    opened = true
  })

  return { spritemaps, loaded, failed }
})
