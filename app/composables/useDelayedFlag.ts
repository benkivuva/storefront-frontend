import { onScopeDispose, ref, watch, type Ref } from 'vue'

/**
 * Wait before showing a loading surface so fast navigations do not flash a
 * skeleton. When the source settles, the flag drops immediately.
 */
export function useDelayedFlag(source: Ref<boolean>, delay = 400): Ref<boolean> {
  const visible = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function clearTimer() {
    if (timer) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  watch(source, (active) => {
    clearTimer()

    if (!active) {
      visible.value = false
      return
    }

    timer = setTimeout(() => {
      visible.value = true
      timer = undefined
    }, delay)
  }, { immediate: true })

  onScopeDispose(clearTimer)

  return visible
}
