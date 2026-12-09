<script setup lang="ts">
import { computed } from 'vue'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from 'reka-ui'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    size?: 'sm' | 'md'
    placement?: 'center' | 'sheet'
  }>(),
  { size: 'sm', placement: 'center' },
)

const open = defineModel<boolean>('open', { default: false })

const placementClass = computed(() => {
  if (props.placement === 'sheet') {
    return [
      'inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-xl border-t p-6',
      'sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[80dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border',
      props.size === 'md' ? 'sm:w-[640px]' : 'sm:w-[480px]',
    ]
  }

  return [
    'left-1/2 top-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border p-6',
    props.size === 'md' ? 'max-w-[640px]' : 'max-w-[480px]',
  ]
})
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogTrigger
      v-if="$slots.trigger"
      as-child
    >
      <slot name="trigger" />
    </DialogTrigger>

    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/50" />

      <DialogContent
        :class="[
          'fixed z-50 border-line bg-surface shadow-overlay',
          placementClass,
        ]"
      >
        <DialogTitle class="pe-8 text-lg font-semibold tracking-[-0.01em] text-ink">
          {{ props.title }}
        </DialogTitle>
        <DialogDescription
          v-if="props.description"
          class="mt-1 text-sm text-ink-muted"
        >
          {{ props.description }}
        </DialogDescription>

        <div class="mt-4">
          <slot />
        </div>

        <div
          v-if="$slots.footer"
          class="mt-6 flex flex-wrap justify-end gap-2"
        >
          <slot name="footer" />
        </div>

        <DialogClose as-child>
          <button
            type="button"
            class="absolute end-4 top-4 grid size-8 place-items-center rounded-md text-ink-muted hover:bg-canvas-subtle hover:text-ink"
            aria-label="Close dialog"
          >
            <BaseIcon
              name="x"
              :size="18"
            />
          </button>
        </DialogClose>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
