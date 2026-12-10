<script setup lang="ts">
import type { PaymentStatus } from '~/types/models'
import { paymentStatusLabel, paymentStatusTone } from '~/utils/payment'

const props = defineProps<{
  status: PaymentStatus['status']
}>()
</script>

<template>
  <BaseBadge :tone="paymentStatusTone(props.status)">
    {{ paymentStatusLabel(props.status) }}
  </BaseBadge>
</template>
