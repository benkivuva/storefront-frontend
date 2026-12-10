<script setup lang="ts">
import { computed } from 'vue'
import type { Refund } from '~/types/models'
import type { ApiError } from '~/types/problem'
import { formatDateTime } from '~/utils/date'
import { formatMoney } from '~/utils/money'
import { refundStatusLabel, refundStatusTone } from '~/utils/status'

const props = withDefaults(
  defineProps<{
    refunds: Refund[]
    loading?: boolean
    error?: ApiError | null
  }>(),
  {
    loading: false,
    error: null,
  },
)

const emit = defineEmits<{
  retry: []
}>()

const problem = useProblem()
const errorMessage = computed(() => problem.message(props.error))
const errorSupportId = computed(() => problem.supportId(props.error))
</script>

<template>
  <section class="mt-8 border-t border-line pt-6">
    <h2 class="text-lg font-semibold tracking-[-0.01em] text-ink">
      Refunds
    </h2>

    <div
      v-if="props.loading"
      class="mt-4 space-y-3"
    >
      <BaseSkeleton
        :lines="2"
        height="0.875rem"
        width="100%"
        label="Loading refunds"
      />
    </div>

    <BaseAlert
      v-else-if="props.error"
      tone="danger"
      title="We couldn’t load refunds"
      class="mt-4"
    >
      <p>{{ errorMessage }}</p>
      <p
        v-if="errorSupportId"
        class="mt-1 font-mono text-xs"
      >
        Request ID: {{ errorSupportId }}
      </p>
      <BaseButton
        variant="secondary"
        size="sm"
        class="mt-3"
        @click="emit('retry')"
      >
        Try again
      </BaseButton>
    </BaseAlert>

    <ul
      v-else-if="props.refunds.length > 0"
      class="mt-4 divide-y divide-line border-y border-line"
    >
      <li
        v-for="refund in props.refunds"
        :key="refund.refund_id"
        class="py-4"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <BaseBadge :tone="refundStatusTone(refund.status)">
              {{ refundStatusLabel(refund.status) }}
            </BaseBadge>
            <span class="text-sm font-medium tabular-nums text-ink">
              {{ formatMoney(refund.amount_minor, refund.currency) }}
            </span>
          </div>
          <p class="text-xs text-ink-faint">
            Requested
            <time :datetime="refund.created_at">
              {{ formatDateTime(refund.created_at) }}
            </time>
          </p>
        </div>

        <p
          v-if="refund.reason"
          class="mt-2 text-sm text-ink-muted"
        >
          {{ refund.reason }}
        </p>
        <p
          v-if="refund.failure_reason"
          class="mt-1 text-sm text-danger"
        >
          {{ refund.failure_reason }}
        </p>
      </li>
    </ul>

    <p
      v-else
      class="mt-3 text-sm text-ink-muted"
    >
      No refund details are available for this order yet.
    </p>
  </section>
</template>
