import { createEventHook, createGlobalState, useDocumentVisibility, useEventListener, useEventSource } from '@vueuse/core'
import { watch } from 'vue'

/** The events of the dev server, on the one stream the panel opens */
export const useEvents = createGlobalState(() => {
  const visibility = useDocumentVisibility()
  const { eventSource, open, close } = useEventSource('events', [], { immediate: false })
  const { on: onReopen, trigger } = createEventHook()

  // A stream that opens again may have missed a change, or reached another server
  let opened = visibility.value === 'hidden'
  useEventListener(eventSource, 'open', () => {
    if (opened)
      trigger()
    opened = true
  })

  // A browser opens six connections to a server at most, which the panels of hidden tabs would use up
  watch(visibility, (state) => {
    if (state === 'hidden')
      close()
    else
      open()
  }, { immediate: true })

  return { eventSource, onReopen }
})
