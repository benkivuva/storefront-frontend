import { effectScope, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedValue } from '~/composables/useDebouncedValue'
import { useDelayedFlag } from '~/composables/useDelayedFlag'

afterEach(() => {
  vi.useRealTimers()
})

describe('useDebouncedValue', () => {
  it('emits only the last value after the delay', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const source = ref('')
    const debounced = scope.run(() => useDebouncedValue(source, 300))!

    source.value = 'a'
    await vi.advanceTimersByTimeAsync(200)
    source.value = 'ab'
    await vi.advanceTimersByTimeAsync(299)
    expect(debounced.value).toBe('')

    await vi.advanceTimersByTimeAsync(1)
    expect(debounced.value).toBe('ab')

    scope.stop()
  })

  it('cancels a pending timer when the scope stops', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const source = ref('')
    const debounced = scope.run(() => useDebouncedValue(source, 300))!

    source.value = 'ignored'
    scope.stop()
    await vi.advanceTimersByTimeAsync(300)

    expect(debounced.value).toBe('')
  })
})

describe('useDelayedFlag', () => {
  it('waits before showing a loading surface and clears immediately', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const pending = ref(false)
    const visible = scope.run(() => useDelayedFlag(pending, 400))!

    pending.value = true
    await vi.advanceTimersByTimeAsync(399)
    expect(visible.value).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    expect(visible.value).toBe(true)

    pending.value = false
    await nextTick()
    expect(visible.value).toBe(false)

    scope.stop()
  })

  it('cancels a scheduled surface when loading finishes early', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const pending = ref(false)
    const visible = scope.run(() => useDelayedFlag(pending, 400))!

    pending.value = true
    await vi.advanceTimersByTimeAsync(100)
    pending.value = false
    await vi.advanceTimersByTimeAsync(400)

    expect(visible.value).toBe(false)
    scope.stop()
  })
})
