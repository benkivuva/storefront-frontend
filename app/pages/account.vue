<script setup lang="ts">
import { computed, ref } from 'vue'

definePageMeta({ middleware: 'auth' })

useSeoMeta({
  title: 'Account',
  description: 'Your Storefront account details.',
})

const auth = useAuthStore()

const signingOut = ref(false)
const signOutError = ref('')

const memberSince = computed(() => {
  const createdAt = auth.user?.created_at
  if (!createdAt) return null

  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeZone: 'Africa/Nairobi',
  }).format(date)
})

async function signOut() {
  if (signingOut.value) return

  signingOut.value = true
  signOutError.value = ''

  try {
    await auth.logout()
    await navigateTo('/login')
  }
  catch {
    signOutError.value = 'Could not sign out. Please try again.'
  }
  finally {
    signingOut.value = false
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
    <div v-if="!auth.restored || auth.isRestoring">
      <BaseSkeleton
        height="2rem"
        width="10rem"
        label="Loading account"
      />
      <BaseSkeleton
        height="1rem"
        width="18rem"
        class="mt-4"
      />
      <BaseSkeleton
        :lines="3"
        height="0.875rem"
        width="100%"
        class="mt-10 max-w-[420px]"
        label="Loading account details"
      />
    </div>

    <template v-else-if="auth.user">
      <header>
        <p class="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
          Account
        </p>
        <h1 class="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
          {{ auth.displayName }}
        </h1>
        <p class="mt-2 text-md text-ink-muted">
          Details for this Storefront account.
        </p>
      </header>

      <dl class="mt-8 divide-y divide-line border-y border-line">
        <div class="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt class="text-sm font-medium text-ink-muted">
            Name
          </dt>
          <dd class="text-md text-ink">
            {{ auth.user.name || 'Not set' }}
          </dd>
        </div>

        <div class="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt class="text-sm font-medium text-ink-muted">
            Email
          </dt>
          <dd class="flex flex-wrap items-center gap-2 text-md text-ink">
            <span class="break-all">{{ auth.user.email }}</span>
            <BaseBadge :tone="auth.user.is_email_verified ? 'success' : 'warning'">
              {{ auth.user.is_email_verified ? 'Verified' : 'Unverified' }}
            </BaseBadge>
          </dd>
        </div>

        <div class="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
          <dt class="text-sm font-medium text-ink-muted">
            Phone
          </dt>
          <dd class="font-mono text-md text-ink">
            {{ auth.user.phone || 'Not set' }}
          </dd>
        </div>

        <div
          v-if="memberSince"
          class="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-4"
        >
          <dt class="text-sm font-medium text-ink-muted">
            Member since
          </dt>
          <dd class="text-md text-ink">
            {{ memberSince }}
          </dd>
        </div>
      </dl>

      <div class="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
        <NuxtLink
          to="/orders"
          class="link self-start py-2 text-sm"
        >
          View orders
        </NuxtLink>
        <BaseButton
          variant="secondary"
          :loading="signingOut"
          @click="signOut"
        >
          Sign out
        </BaseButton>
        <NuxtLink
          to="/"
          class="link self-start py-2 text-sm"
        >
          Continue shopping
        </NuxtLink>
      </div>

      <p
        v-if="signOutError"
        class="mt-3 text-sm text-danger"
      >
        {{ signOutError }}
      </p>
    </template>
  </section>
</template>
