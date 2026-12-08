import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import BaseBadge from '~/components/base/BaseBadge.vue'
import BaseSkeleton from '~/components/base/BaseSkeleton.vue'

describe('BaseBadge', () => {
  it('renders text alongside the semantic tone', async () => {
    const wrapper = await mountSuspended(BaseBadge, {
      props: { tone: 'success' },
      slots: { default: 'Paid' },
    })

    expect(wrapper.text()).toBe('Paid')
    expect(wrapper.classes()).toContain('text-success')
    expect(wrapper.classes()).toContain('border-success-line')
  })
})

describe('BaseSkeleton', () => {
  it('exposes a busy status and the requested number of lines', async () => {
    const wrapper = await mountSuspended(BaseSkeleton, {
      props: { lines: 3, label: 'Loading account' },
    })

    expect(wrapper.get('[role="status"]').attributes('aria-busy')).toBe('true')
    expect(wrapper.get('[role="status"]').attributes('aria-label')).toBe(
      'Loading account',
    )
    expect(wrapper.findAll('.skeleton')).toHaveLength(3)
  })
})
