<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '~/types/ui'

type AlertTone = 'info' | 'success' | 'warning' | 'danger'

const props = withDefaults(
  defineProps<{
    tone?: AlertTone
    title?: string
  }>(),
  { tone: 'info' },
)

const tones: Record<AlertTone, { box: string, icon: IconName }> = {
  info: { box: 'border-info-line bg-info-surface text-info', icon: 'info' },
  success: {
    box: 'border-success-line bg-success-surface text-success',
    icon: 'check',
  },
  warning: {
    box: 'border-warning-line bg-warning-surface text-warning',
    icon: 'alert-circle',
  },
  danger: {
    box: 'border-danger-line bg-danger-surface text-danger',
    icon: 'alert-circle',
  },
}

const tone = computed(() => tones[props.tone])
const role = computed(() =>
  props.tone === 'danger' || props.tone === 'warning' ? 'alert' : 'status',
)
</script>

<template>
  <div
    :class="['flex gap-3 rounded-lg border p-4', tone.box]"
    :role="role"
  >
    <BaseIcon
      :name="tone.icon"
      :size="18"
      class="mt-0.5 shrink-0"
    />
    <div class="min-w-0">
      <p
        v-if="props.title"
        class="text-sm font-medium"
      >
        {{ props.title }}
      </p>
      <div
        class="text-sm"
        :class="props.title ? 'mt-1 text-ink-muted' : undefined"
      >
        <slot />
      </div>
    </div>
  </div>
</template>
