<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  hasAddress: boolean
}>()

type StepState = 'complete' | 'current' | 'upcoming'

const steps = computed<Array<{ label: string, description: string, state: StepState }>>(
  () => [
    {
      label: 'Cart',
      description: 'Review items and quantities',
      state: 'complete',
    },
    {
      label: 'Delivery',
      description: 'Choose where it goes',
      state: props.hasAddress ? 'complete' : 'current',
    },
    {
      label: 'Payment',
      description: 'Choose a method after placing the order',
      state: props.hasAddress ? 'current' : 'upcoming',
    },
  ],
)
</script>

<template>
  <nav aria-label="Checkout progress">
    <ol class="grid gap-3 sm:grid-cols-3">
      <li
        v-for="(step, index) in steps"
        :key="step.label"
        :aria-current="step.state === 'current' ? 'step' : undefined"
        :class="[
          'flex items-start gap-2.5 rounded-lg border p-3',
          step.state === 'current'
            ? 'border-ink bg-canvas-subtle'
            : 'border-line bg-surface',
        ]"
      >
        <span
          :class="[
            'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-2xs font-semibold',
            step.state === 'complete'
              ? 'border-primary bg-primary text-on-primary'
              : step.state === 'current'
                ? 'border-ink text-ink'
                : 'border-line-strong text-ink-faint',
          ]"
          aria-hidden="true"
        >
          <BaseIcon
            v-if="step.state === 'complete'"
            name="check"
            :size="12"
          />
          <template v-else>{{ index + 1 }}</template>
        </span>

        <span class="min-w-0">
          <span class="block text-sm font-medium text-ink">
            {{ step.label }}
          </span>
          <span class="mt-0.5 block text-xs text-ink-faint">
            {{ step.description }}
          </span>
        </span>
      </li>
    </ol>
  </nav>
</template>
