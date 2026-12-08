<script setup lang="ts">
import { computed, ref, useId } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    id?: string
    label: string
    type?: 'text' | 'email' | 'password' | 'tel' | 'search' | 'url'
    name?: string
    autocomplete?: string
    placeholder?: string
    hint?: string
    error?: string
    required?: boolean
    disabled?: boolean
    inputmode?: 'text' | 'email' | 'tel' | 'numeric' | 'decimal' | 'search' | 'url'
    revealable?: boolean
  }>(),
  {
    type: 'text',
    required: false,
    disabled: false,
    revealable: false,
  },
)

const model = defineModel<string>({ default: '' })

const fallbackId = useId()
const inputId = computed(() => props.id ?? `field-${fallbackId}`)
const errorId = computed(() => `${inputId.value}-error`)
const hintId = computed(() => `${inputId.value}-hint`)
const describedBy = computed(() => {
  if (props.error) return errorId.value
  if (props.hint) return hintId.value
  return undefined
})

const revealed = ref(false)
const inputType = computed(() =>
  props.type === 'password' && revealed.value ? 'text' : props.type,
)

const controlClass = computed(() => [
  'h-10 w-full rounded-md border bg-surface px-3 text-md text-ink transition-colors duration-[120ms] sm:text-base',
  'placeholder:text-ink-muted disabled:cursor-not-allowed disabled:opacity-50',
  props.error ? 'border-danger' : 'border-line-strong',
  props.revealable && props.type === 'password' ? 'pe-10' : undefined,
])
</script>

<template>
  <div>
    <label
      :for="inputId"
      class="mb-1.5 block text-sm font-medium text-ink"
    >
      {{ props.label }}
      <span
        v-if="props.required"
        class="text-danger"
        aria-hidden="true"
      >*</span>
      <span
        v-if="props.required"
        class="sr-only"
      >(required)</span>
    </label>

    <div class="relative">
      <input
        :id="inputId"
        v-model="model"
        v-bind="$attrs"
        :type="inputType"
        :name="props.name"
        :autocomplete="props.autocomplete"
        :placeholder="props.placeholder"
        :inputmode="props.inputmode"
        :required="props.required"
        :disabled="props.disabled"
        :aria-invalid="props.error ? true : undefined"
        :aria-describedby="describedBy"
        :class="controlClass"
      >

      <button
        v-if="props.revealable && props.type === 'password'"
        type="button"
        class="absolute inset-y-0 end-0 grid w-10 place-items-center text-ink-muted hover:text-ink"
        :aria-label="revealed ? 'Hide password' : 'Show password'"
        :aria-pressed="revealed"
        @click="revealed = !revealed"
      >
        <BaseIcon
          :name="revealed ? 'eye-off' : 'eye'"
          :size="18"
        />
      </button>
    </div>

    <p
      v-if="props.error"
      :id="errorId"
      class="mt-1.5 text-xs text-danger"
    >
      {{ props.error }}
    </p>
    <p
      v-else-if="props.hint"
      :id="hintId"
      class="mt-1.5 text-xs text-ink-faint"
    >
      {{ props.hint }}
    </p>
  </div>
</template>
