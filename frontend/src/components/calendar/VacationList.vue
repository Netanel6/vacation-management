<script setup lang="ts">
import type { CalendarItem } from "@/api/types";
import StatusBadge from "@/components/requests/StatusBadge.vue";
import { formatRange } from "@/lib/dates";

defineProps<{ items: CalendarItem[] }>();
const emit = defineEmits<{ open: [item: CalendarItem] }>();
</script>

<template>
  <p v-if="!items.length" class="text-sm text-muted-foreground">Nobody is away on this day.</p>
  <ul v-else class="divide-y rounded-md border bg-card">
    <li v-for="item in items" :key="item.id">
      <button
        type="button"
        class="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
        @click="emit('open', item)"
      >
        <span class="min-w-0">
          <bdi class="block truncate text-sm font-semibold">{{ item.requester.fullName }}</bdi>
          <span class="block text-xs tabular-nums text-muted-foreground">{{ formatRange(item.startDate, item.endDate) }}</span>
        </span>
        <StatusBadge :status="item.status" />
      </button>
    </li>
  </ul>
</template>
