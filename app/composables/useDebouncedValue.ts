import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'

/** Debounce a reactive value without pulling in a utility dependency. */
export function useDebouncedValue<T>(source: Ref<T>, delay = 300): Ref<T> {
  const debounced = shallowRef(source.value)
  let timer: ReturnType<typeof setTimeout> | undefined

  watch(source, (value) => {
    if (timer) clearTimeout(timer)

    timer = setTimeout(() => {
      debounced.value = value
      timer = undefined
    }, delay)
  })

  onScopeDispose(() => {
    if (timer) clearTimeout(timer)
  })

  return debounced
}
