<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import type { ApiError } from '~/types/problem'
import { safeRedirectPath } from '~/utils/redirect'

definePageMeta({ middleware: 'guest' })

useSeoMeta({
  title: 'Sign in',
  description: 'Sign in to your Storefront account.',
})

const route = useRoute()
const auth = useAuthStore()
const problem = useProblem()
const config = useRuntimeConfig()

const email = ref('')
const password = ref('')
const submitting = ref(false)
const error = shallowRef<ApiError | null>(null)

const redirectTarget = computed(() => safeRedirectPath(route.query.redirect, '/account'))

const sessionNotice = computed(() => {
  if (route.query.reason === 'reused') {
    return 'For your security, please sign in again.'
  }

  if (route.query.reason === 'expired') {
    return 'Your session expired. Please sign in again.'
  }

  return null
})

const registerLink = computed(() => {
  const redirect = redirectTarget.value
  return redirect === '/account' ? '/register' : `/register?redirect=${encodeURIComponent(redirect)}`
})

async function onSubmit() {
  if (submitting.value) return

  error.value = null
  submitting.value = true

  try {
    await auth.login(email.value.trim(), password.value)
    await navigateTo(redirectTarget.value)
  }
  catch (caught) {
    error.value = caught as ApiError
  }
  finally {
    submitting.value = false
  }
}

function useDemoAccount() {
  email.value = 'demo@example.test'
  password.value = 'Demo-Password-123!'
}
</script>

<template>
  <AuthPanel
    title="Sign in"
    description="Use the email and password for your Storefront account."
  >
    <BaseAlert
      v-if="sessionNotice"
      tone="info"
      class="mb-5"
    >
      {{ sessionNotice }}
    </BaseAlert>

    <BaseAlert
      v-if="error"
      tone="danger"
      title="Could not sign in"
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
        id="login-email"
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
        id="login-password"
        v-model="password"
        label="Password"
        type="password"
        name="password"
        autocomplete="current-password"
        required
        revealable
      />

      <BaseButton
        type="submit"
        block
        :loading="submitting"
      >
        Sign in
      </BaseButton>
    </form>

    <template #footer>
      <p>
        New to the Storefront?
        <NuxtLink
          :to="registerLink"
          class="link"
        >Create an account</NuxtLink>
      </p>

      <p
        v-if="config.public.demoMode"
        class="mt-2 text-xs text-ink-faint"
      >
        Demo account:
        <button
          type="button"
          class="font-medium text-info underline underline-offset-2"
          @click="useDemoAccount"
        >
          demo@example.test
        </button>
      </p>
    </template>
  </AuthPanel>
</template>
