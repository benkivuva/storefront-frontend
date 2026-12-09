<script setup lang="ts">
import type { IconName } from '~/types/ui'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: number
  }>(),
  { size: 16 },
)

const paths: Record<IconName, string[]> = {
  'alert-circle': [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
    'M12 8v4',
    'M12 16h.01',
  ],
  'arrow-right': ['M4 12h16', 'm14 6 6 6-6 6'],
  'check': ['m5 12 4 4L19 6'],
  'chevron-down': ['m6 9 6 6 6-6'],
  'chevron-left': ['m15 6-6 6 6 6'],
  'chevron-right': ['m9 6 6 6-6 6'],
  'eye': [
    'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z',
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  ],
  'eye-off': [
    'M3 3l18 18',
    'M10.6 6.2A10.4 10.4 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.5',
    'M6.5 6.5C4 8.2 2.5 12 2.5 12S6 18 12 18c1.4 0 2.7-.3 3.8-.8',
    'M9.9 9.9a3 3 0 0 0 4.2 4.2',
  ],
  'info': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 11v5', 'M12 8h.01'],
  'logout': [
    'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4',
    'm10 17 5-5-5-5',
    'M15 12H3',
  ],
  'moon': ['M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z'],
  'search': ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z', 'm20 20-4-4'],
  'sliders': [
    'M4 7h10',
    'M18 7h2',
    'M14 4v6',
    'M4 17h2',
    'M10 17h10',
    'M6 14v6',
  ],
  'sun': [
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    'M12 2v2',
    'M12 20v2',
    'm4.9 4.9 1.4 1.4',
    'm17.7 17.7 1.4 1.4',
    'M2 12h2',
    'M20 12h2',
    'm4.9 19.1 1.4-1.4',
    'm17.7 6.3 1.4-1.4',
  ],
  'user': ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4 21a8 8 0 0 1 16 0'],
  'x': ['M6 6l12 12', 'M18 6 6 18'],
}
</script>

<template>
  <svg
    :width="props.size"
    :height="props.size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path
      v-for="(d, index) in paths[props.name]"
      :key="index"
      :d="d"
    />
  </svg>
</template>
