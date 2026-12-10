<script setup lang="ts">
import type { Address } from '~/types/models'

const props = defineProps<{
  addresses: Address[]
  modelValue: string | null
  limitReached?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'add': []
}>()
</script>

<template>
  <fieldset :disabled="props.disabled">
    <legend class="text-sm font-semibold text-ink">
      Delivery address
    </legend>

    <p
      v-if="props.addresses.length === 0"
      class="mt-2 text-sm text-ink-muted"
    >
      Add an address so we know where to deliver this order.
    </p>

    <div
      v-else
      class="mt-3 space-y-2"
    >
      <label
        v-for="address in props.addresses"
        :key="address.id"
        :class="[
          'flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors duration-[120ms]',
          props.modelValue === address.id
            ? 'border-ink bg-canvas-subtle'
            : 'border-line bg-surface hover:bg-surface-hover',
        ]"
      >
        <input
          type="radio"
          name="delivery-address"
          class="mt-1 size-4 shrink-0 accent-primary"
          :value="address.id"
          :checked="props.modelValue === address.id"
          @change="emit('update:modelValue', address.id)"
        >

        <span class="min-w-0">
          <span class="block text-sm font-medium text-ink">
            {{ address.recipient }}
          </span>
          <span class="mt-1 block text-sm text-ink-muted">
            {{ address.line1 }}<template v-if="address.line2">, {{ address.line2 }}</template>
          </span>
          <span class="mt-1 block text-sm text-ink-muted">
            {{ address.town }}<template v-if="address.county">, {{ address.county }}</template>
          </span>
          <span class="mt-1 block font-mono text-xs text-ink-faint">
            {{ address.phone }}
          </span>
        </span>
      </label>
    </div>

    <div class="mt-3">
      <BaseButton
        variant="secondary"
        size="sm"
        :disabled="props.disabled || props.limitReached"
        @click="emit('add')"
      >
        <BaseIcon
          name="plus"
          :size="14"
        />
        Add address
      </BaseButton>
      <p
        v-if="props.limitReached"
        class="mt-2 text-xs text-ink-faint"
      >
        You have reached the maximum of 10 saved addresses.
      </p>
    </div>
  </fieldset>
</template>
