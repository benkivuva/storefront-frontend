<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title?: string
    message: string
    supportId?: string
    retryable?: boolean
    retrying?: boolean
    retryLabel?: string
  }>(),
  {
    title: 'Something went wrong',
    retryable: false,
    retrying: false,
    retryLabel: 'Try again',
  },
)

defineEmits<{
  retry: []
}>()
</script>

<template>
  <div
    role="alert"
    class="rounded-lg border border-danger-line bg-danger-surface p-4"
  >
    <div class="flex gap-3">
      <BaseIcon
        name="alert-circle"
        :size="18"
        class="mt-0.5 shrink-0 text-danger"
      />

      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium text-danger">
          {{ props.title }}
        </p>
        <p class="mt-1 text-sm text-ink-muted">
          {{ props.message }}
        </p>

        <details
          v-if="props.supportId"
          class="mt-3"
        >
          <summary class="cursor-pointer text-xs font-medium text-ink-muted">
            Details
          </summary>
          <p class="mt-1 font-mono text-xs text-ink-muted">
            Request ID: {{ props.supportId }}
          </p>
        </details>

        <BaseButton
          v-if="props.retryable"
          variant="secondary"
          size="sm"
          class="mt-4"
          :loading="props.retrying"
          @click="$emit('retry')"
        >
          {{ props.retryLabel }}
        </BaseButton>
      </div>
    </div>
  </div>
</template>
