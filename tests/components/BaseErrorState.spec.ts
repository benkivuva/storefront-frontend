import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import BaseErrorState from '~/components/base/BaseErrorState.vue'

describe('BaseErrorState', () => {
  it('shows the message, request id, and retry action', async () => {
    const wrapper = await mountSuspended(BaseErrorState, {
      props: {
        title: 'Could not load your account',
        message: 'Check your connection and try again.',
        supportId: 'req-abc-123',
        retryable: true,
      },
    })

    expect(wrapper.get('[role="alert"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Could not load your account')
    expect(wrapper.text()).toContain('Check your connection and try again.')
    expect(wrapper.text()).toContain('req-abc-123')

    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('hides details when no request id is available', async () => {
    const wrapper = await mountSuspended(BaseErrorState, {
      props: { message: 'Please try again.' },
    })

    expect(wrapper.find('details').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
