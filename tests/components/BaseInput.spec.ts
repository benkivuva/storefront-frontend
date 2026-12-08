import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import BaseInput from '~/components/base/BaseInput.vue'

describe('BaseInput', () => {
  it('associates the label, error, and input', async () => {
    const wrapper = await mountSuspended(BaseInput, {
      props: {
        id: 'email',
        label: 'Email',
        modelValue: '',
        error: 'Enter a valid email address.',
      },
    })

    const input = wrapper.get('input')
    expect(wrapper.get('label').attributes('for')).toBe('email')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('email-error')
    expect(wrapper.text()).toContain('Enter a valid email address.')
  })

  it('emits the typed value', async () => {
    const wrapper = await mountSuspended(BaseInput, {
      props: { id: 'email', label: 'Email', modelValue: '' },
    })

    await wrapper.get('input').setValue('demo@example.test')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([
      'demo@example.test',
    ])
  })

  it('reveals a password without changing its value', async () => {
    const wrapper = await mountSuspended(BaseInput, {
      props: {
        id: 'password',
        label: 'Password',
        type: 'password',
        modelValue: 'secret-value',
        revealable: true,
      },
    })

    expect(wrapper.get('input').attributes('type')).toBe('password')

    await wrapper.get('button[aria-label="Show password"]').trigger('click')

    expect(wrapper.get('input').attributes('type')).toBe('text')
    expect(wrapper.get('input').element.value).toBe('secret-value')
    expect(wrapper.get('button[aria-label="Hide password"]').attributes('aria-pressed')).toBe(
      'true',
    )
  })

  it('renders hint text and required state accessibly', async () => {
    const wrapper = await mountSuspended(BaseInput, {
      props: {
        id: 'name',
        label: 'Full name',
        modelValue: '',
        hint: 'As it should appear on the order.',
        required: true,
      },
    })

    expect(wrapper.get('input').attributes('required')).toBeDefined()
    expect(wrapper.get('input').attributes('aria-describedby')).toBe('name-hint')
    expect(wrapper.text()).toContain('(required)')
    expect(wrapper.text()).toContain('As it should appear on the order.')
  })
})
