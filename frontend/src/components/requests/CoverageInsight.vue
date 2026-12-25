<script setup lang="ts">
import { parseDate } from "@internationalized/date";
import { computed, ref, watch } from "vue";
import { listVacations } from "@/api/requests";
import type { CalendarItem } from "@/api/types";
import { Skeleton } from "@/components/ui/skeleton";
import { coverage } from "@/lib/coverage";
import { formatDate, formatRange } from "@/lib/dates";
import StatusBadge from "./StatusBadge.vue";

const props = defineProps<{ startDate: string; endDate: string; requesterId: string }>();

const items = ref<CalendarItem[] | null>(null);
const failed = ref(false);
let call = 0;

async function load() {
  const current = ++call;
  items.value = null;
  failed.value = false;
  // The calendar answers for at most 366 days.
  const limit = parseDate(props.startDate).add({ days: 365 }).toString();
  try {
    const answer = await listVacations(props.startDate, props.endDate < limit ? props.endDate : limit);
    if (current === call) items.value = answer;
  } catch {
    if (current === call) failed.value = true;
  }
}
watch(() => [props.startDate, props.endDate], load, { immediate: true });

const result = computed(() => items.value && coverage(items.value, props.startDate, props.endDate, props.requesterId));
</script>

<template>
  <section aria-live="polite" class="text-sm">
    <h3 class="mb-2 font-semibold">Also away</h3>
    <p v-if="failed" class="text-muted-foreground">
      Could not check who else is away.
      <button type="button" class="font-semibold text-primary underline" @click="load">Try again</button>
    </p>
    <Skeleton v-else-if="!result" class="h-10 w-full" />
    <p v-else-if="!result.others.length" class="text-muted-foreground">Nobody else is away on these dates.</p>
    <template v-else>
      <p v-if="result.busiest" class="mb-2 text-muted-foreground">
        Busiest day: {{ formatDate(result.busiest.date) }},
        {{ result.busiest.count === 1 ? "1 other person" : `${result.busiest.count} other people` }} away or waiting for approval.
      </p>
      <ul class="divide-y rounded-md border">
        <li v-for="item in result.others" :key="item.id" class="flex items-center justify-between gap-3 px-3 py-2">
          <span class="min-w-0">
            <bdi class="block truncate font-medium">{{ item.requester.fullName }}</bdi>
            <span class="block text-xs tabular-nums text-muted-foreground">{{ formatRange(item.startDate, item.endDate) }}</span>
          </span>
          <StatusBadge :status="item.status" />
        </li>
      </ul>
    </template>
  </section>
</template>
