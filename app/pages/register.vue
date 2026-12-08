<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import type { ApiError } from '~/types/problem'
import { safeRedirectPath } from '~/utils/redirect'

definePageMeta({ middleware: 'guest' })

useSeoMeta({
  title: 'Create account',
  description: 'Create a Storefront account to check out and track orders.',
})

const route = useRoute()
const auth = useAuthStore()
const problem = useProblem()

const name = ref('')
const email = ref('')
const password = ref('')
const confirmation = ref('')
const submitting = ref(false)
const error = shallowRef<ApiError | null>(null)
const confirmationError = ref('')

const redirectTarget = computed(() => safeRedirectPath(route.query.redirect, '/account'))

const loginLink = computed(() => {
  const redirect = redirectTarget.value
  return redirect === '/account' ? '/login' : `/login?redirect=${encodeURIComponent(redirect)}`
})

function validate(): boolean {
  confirmationError.value = ''

  if (password.value.length < 8) {
    confirmationError.value = 'Use at least 8 characters for your password.'
    return false
  }

  if (password.value !== confirmation.value) {
    confirmationError.value = 'Passwords do not match.'
    return false
  }

  return true
}

async function onSubmit() {
  if (submitting.value || !validate()) return

  error.value = null
  submitting.value = true

  try {
    await auth.register(email.value.trim(), password.value, name.value.trim() || undefined)
    await navigateTo(redirectTarget.value)
  }
  catch (caught) {
    error.value = caught as ApiError
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthPanel
    title="Create account"
    description="An account keeps your details and order history in one place."
  >
    <BaseAlert
      v-if="error"
      tone="danger"
      title="Could not create your account"
      class="mb-5"
    >
      <p>{{ problem.message(error) }}</p>
      <p
        v-if="problem.supportId(error)"
        class="mt-1 font-mono text-xs"
      >
        Request ID: {{ problem.supportId(error) }}
      </p>
    </BaseAlert>

    <form
      class="space-y-5"
      novalidate
      @submit.prevent="onSubmit"
    >
      <BaseInput
        id="register-name"
        v-model="name"
        label="Name"
        name="name"
        autocomplete="name"
        placeholder="Your name"
        hint="Optional. Used on your orders."
      />

      <BaseInput
        id="register-email"
        v-model="email"
        label="Email"
        type="email"
        name="email"
        autocomplete="email"
        inputmode="email"
        placeholder="you@example.com"
        required
      />

      <BaseInput
        id="register-password"
        v-model="password"
        label="Password"
        type="password"
        name="password"
        autocomplete="new-password"
        hint="At least 8 characters."
        required
        revealable
      />

      <BaseInput
        id="register-confirmation"
        v-model="confirmation"
        label="Confirm password"
        type="password"
        name="password-confirmation"
        autocomplete="new-password"
        :error="confirmationError || undefined"
        required
        revealable
      />

      <BaseButton
        type="submit"
        block
        :loading="submitting"
      >
        Create account
      </BaseButton>
    </form>

    <template #footer>
      <p>
        Already have an account?
        <NuxtLink
          :to="loginLink"
          class="link"
        >Sign in</NuxtLink>
      </p>
    </template>
  </AuthPanel>
</template>
