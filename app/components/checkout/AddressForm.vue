<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { CreateAddressRequest } from '~/types/models'

const props = withDefaults(
  defineProps<{
    submitting?: boolean
    serverError?: string
  }>(),
  { submitting: false, serverError: '' },
)

const emit = defineEmits<{
  submit: [payload: CreateAddressRequest]
  cancel: []
}>()

const recipient = ref('')
const phone = ref('')
const line1 = ref('')
const line2 = ref('')
const town = ref('')
const county = ref('')

const errors = reactive({
  recipient: '',
  phone: '',
  line1: '',
  town: '',
})

function normalizePhone(value: string): string {
  const compact = value.replace(/[\s()-]/g, '')

  if (/^0\d{9}$/.test(compact)) {
    return `+254${compact.slice(1)}`
  }

  return compact
}

function validateRecipient(): boolean {
  errors.recipient = recipient.value.trim() ? '' : 'Enter the recipient’s name.'
  return !errors.recipient
}

function validatePhone(): boolean {
  const normalized = normalizePhone(phone.value)
  errors.phone = /^\+[1-9]\d{7,14}$/.test(normalized)
    ? ''
    : 'Use international format, for example +254712345678.'
  return !errors.phone
}

function validateLine1(): boolean {
  errors.line1 = line1.value.trim() ? '' : 'Enter the delivery address.'
  return !errors.line1
}

function validateTown(): boolean {
  errors.town = town.value.trim() ? '' : 'Enter the town or city.'
  return !errors.town
}

function onSubmit() {
  if (props.submitting) return

  const valid = [
    validateRecipient(),
    validatePhone(),
    validateLine1(),
    validateTown(),
  ].every(Boolean)

  if (!valid) return

  const payload: CreateAddressRequest = {
    recipient: recipient.value.trim(),
    phone: normalizePhone(phone.value),
    line1: line1.value.trim(),
    town: town.value.trim(),
  }

  const optionalLine2 = line2.value.trim()
  const optionalCounty = county.value.trim()
  if (optionalLine2) payload.line2 = optionalLine2
  if (optionalCounty) payload.county = optionalCounty

  emit('submit', payload)
}
</script>

<template>
  <form
    class="space-y-4"
    novalidate
    @submit.prevent="onSubmit"
  >
    <BaseAlert
      v-if="props.serverError"
      tone="danger"
      title="Could not save this address"
    >
      {{ props.serverError }}
    </BaseAlert>

    <BaseInput
      id="address-recipient"
      v-model="recipient"
      label="Recipient"
      name="recipient"
      autocomplete="name"
      :error="errors.recipient"
      required
      @blur="validateRecipient"
    />

    <BaseInput
      id="address-phone"
      v-model="phone"
      label="Phone"
      type="tel"
      name="phone"
      autocomplete="tel"
      inputmode="tel"
      hint="Used for delivery updates. International format."
      placeholder="+254712345678"
      :error="errors.phone"
      required
      @blur="validatePhone"
    />

    <BaseInput
      id="address-line1"
      v-model="line1"
      label="Address line 1"
      name="address-line1"
      autocomplete="address-line1"
      placeholder="Street, building, house number"
      :error="errors.line1"
      required
      @blur="validateLine1"
    />

    <BaseInput
      id="address-line2"
      v-model="line2"
      label="Address line 2 (optional)"
      name="address-line2"
      autocomplete="address-line2"
      placeholder="Apartment, floor, landmark"
    />

    <div class="grid gap-4 sm:grid-cols-2">
      <BaseInput
        id="address-town"
        v-model="town"
        label="Town or city"
        name="address-town"
        autocomplete="address-level2"
        :error="errors.town"
        required
        @blur="validateTown"
      />

      <BaseInput
        id="address-county"
        v-model="county"
        label="County (optional)"
        name="address-county"
        autocomplete="address-level1"
      />
    </div>

    <div class="flex flex-wrap justify-end gap-2 pt-2">
      <BaseButton
        variant="secondary"
        :disabled="props.submitting"
        @click="emit('cancel')"
      >
        Cancel
      </BaseButton>
      <BaseButton
        type="submit"
        :loading="props.submitting"
      >
        Save address
      </BaseButton>
    </div>
  </form>
</template>
