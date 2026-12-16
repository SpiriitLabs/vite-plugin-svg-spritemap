import { createGlobalState, useTimeoutFn } from '@vueuse/core'
import { ref } from 'vue'
import { copyText } from '../utils/clipboard'

const DURATION = 1600

export const useToast = createGlobalState(() => {
  const message = ref('')
  const failed = ref(false)
  /** The `useId()` of the control whose copy just succeeded */
  const copied = ref<string>()
  let lastMessage = ''

  const { start } = useTimeoutFn(() => {
    message.value = ''
    copied.value = undefined
  }, DURATION, { immediate: false })

  function show(text: string, options: { failed?: boolean, source?: string } = {}): void {
    failed.value = options.failed === true
    copied.value = options.source

    // VoiceOver skips a message identical to the previous one
    let next = text
    if (next === lastMessage)
      next += '\u00A0'
    lastMessage = next

    // Emptied first, so the live region announces the message as a new one
    message.value = ''
    requestAnimationFrame(() => {
      message.value = next
    })
    start()
  }

  async function copy(text: string, source: string): Promise<void> {
    if (await copyText(text))
      show(`Copied ${text}`, { source })
    else
      show('Copy failed', { failed: true })
  }

  return { message, failed, copied, show, copy }
})
