<script setup lang="ts">
import { computed } from 'vue'
import type { PaymentMethod } from '~/types/models'
import {
  paymentMethodLabel,
  paymentMethodRequiresPhone,
} from '~/utils/payment'

const props = withDefaults(
  defineProps<{
    modelValue: PaymentMethod | null
    phone: string
    phoneError?: string
    methodError?: string
    disabled?: boolean
  }>(),
  {
    phoneError: '',
    methodError: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: PaymentMethod]
  'update:phone': [value: string]
}>()

const methods: Array<{
  value: PaymentMethod
  mark: string
  description: string
}> = [
  {
    value: 'card',
    mark: 'CARD',
    description: 'Continue on the provider’s secure checkout page.',
  },
  {
    value: 'mpesa',
    mark: 'M-PESA',
    description: 'Approve an M-Pesa prompt on your phone.',
  },
  {
    value: 'airtel_money',
    mark: 'AIRTEL',
    description: 'Approve an Airtel Money prompt on your phone.',
  },
]

const needsPhone = computed(
  () => props.modelValue !== null && paymentMethodRequiresPhone(props.modelValue),
)

const selectedLabel = computed(() =>
  props.modelValue ? paymentMethodLabel(props.modelValue) : null,
)
</script>

<template>
  <fieldset :disabled="props.disabled">
    <legend class="text-sm font-semibold text-ink">
      Payment method
    </legend>
    <p class="mt-1 text-sm text-ink-muted">
      Choose how you want to pay. No method is selected for you.
    </p>

    <div class="mt-3 space-y-2">
      <label
        v-for="method in methods"
        :key="method.value"
        :class="[
          'flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors duration-[120ms]',
          props.modelValue === method.value
            ? 'border-ink bg-canvas-subtle'
            : 'border-line bg-surface hover:bg-surface-hover',
          props.disabled ? 'cursor-not-allowed opacity-60' : undefined,
        ]"
      >
        <input
          type="radio"
          name="payment-method"
          class="mt-1 size-4 shrink-0 accent-primary"
          :value="method.value"
          :checked="props.modelValue === method.value"
          :disabled="props.disabled"
          @change="emit('update:modelValue', method.value)"
        >

        <span class="min-w-0">
          <span class="flex flex-wrap items-center gap-2">
            <span
              class="rounded-sm border border-line bg-canvas px-1.5 py-0.5 font-mono text-2xs font-semibold tracking-[0.06em] text-ink-muted"
            >
              {{ method.mark }}
            </span>
            <span class="text-sm font-medium text-ink">
              {{ paymentMethodLabel(method.value) }}
            </span>
          </span>
          <span class="mt-1 block text-sm text-ink-muted">
            {{ method.description }}
          </span>
        </span>
      </label>
    </div>

    <p
      v-if="props.methodError"
      role="alert"
      class="mt-2 text-xs text-danger"
    >
      {{ props.methodError }}
    </p>

    <div
      v-if="needsPhone"
      class="mt-4"
    >
      <BaseInput
        id="payment-phone"
        :model-value="props.phone"
        label="Mobile money phone number"
        name="payment-phone"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        hint="Use international format, for example +254712345678."
        :error="props.phoneError"
        required
        :disabled="props.disabled"
        @update:model-value="emit('update:phone', $event)"
      />
    </div>

    <p
      v-if="selectedLabel"
      class="mt-3 text-xs text-ink-faint"
    >
      You selected {{ selectedLabel }}.
    </p>
  </fieldset>
</template>
