import { createGlobalState, useTimeoutFn } from '@vueuse/core'
import { ref } from 'vue'
import { copyText } from '../utils/clipboard'

const DURATION = 1600

export const useToast = createGlobalState(() => {
  const message = ref('')
  const failed = ref(false)
  /** The `useId()` of the control whose copy just succeeded */
  const copied = ref<string>()
  /** Whether the message repeats the previous one, see `UiToast` */
  const repeated = ref(false)
  let lastText = ''
  let again = false

  const { start, stop } = useTimeoutFn(() => {
    message.value = ''
    copied.value = undefined
  }, DURATION, { immediate: false })

  function show(text: string, options: { failed?: boolean, source?: string } = {}): void {
    failed.value = options.failed === true
    copied.value = options.source

    // Every other repeat, so two messages in a row never read the same
    again = text === lastText && !again
    lastText = text

    // Emptied first, so the live region announces the message as a new one
    stop()
    message.value = ''
    // The time runs from there: a hidden window, behind the editor for one, waits for its next frame
    requestAnimationFrame(() => {
      message.value = text
      repeated.value = again
      start()
    })
  }

  async function copy(text: string, source: string): Promise<void> {
    if (await copyText(text))
      show(`Copied ${text}`, { source })
    else
      show('Copy failed', { failed: true })
  }

  return {
    message,
    failed,
    repeated,
    copied,
    show,
    copy,
  }
})
