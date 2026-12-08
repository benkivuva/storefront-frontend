import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import BaseButton from '~/components/base/BaseButton.vue'

describe('BaseButton', () => {
  it('renders a button and emits click', async () => {
    const wrapper = await mountSuspended(BaseButton, {
      slots: { default: 'Place order' },
    })

    const button = wrapper.get('button')
    expect(button.attributes('type')).toBe('button')
    expect(button.text()).toContain('Place order')

    await button.trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('blocks interaction while loading and keeps the label width', async () => {
    const wrapper = await mountSuspended(BaseButton, {
      props: { loading: true },
      slots: { default: 'Placing order' },
    })

    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('aria-busy')).toBe('true')
    expect(wrapper.get('[aria-hidden="true"]').exists()).toBe(true)

    await button.trigger('click')
    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('applies the danger variant and block width', async () => {
    const wrapper = await mountSuspended(BaseButton, {
      props: { variant: 'danger', block: true },
      slots: { default: 'Cancel order' },
    })

    const classes = wrapper.get('button').classes()
    expect(classes).toContain('bg-danger')
    expect(classes).toContain('w-full')
  })
})
