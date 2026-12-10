<script setup lang="ts">
import type { Order } from '~/types/models'
import { orderStatusLabel, orderStatusTone } from '~/utils/status'

const props = defineProps<{
  status: Order['status']
}>()
</script>

<template>
  <BaseBadge :tone="orderStatusTone(props.status)">
    {{ orderStatusLabel(props.status) }}
  </BaseBadge>
</template>
