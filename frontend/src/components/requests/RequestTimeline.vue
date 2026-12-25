<script setup lang="ts">
import type { RequestEvent } from "@/api/types";
import { formatDate, formatMoment } from "@/lib/dates";

defineProps<{ events: RequestEvent[] }>();

const VERBS = { SUBMITTED: "Submitted", EDITED: "Edited", APPROVED: "Approved", REJECTED: "Rejected", CANCELLED: "Cancelled" };

function describe({ changes }: RequestEvent): string[] {
  const lines: string[] = [];
  if (changes?.startDate) lines.push(`Start date changed from ${formatDate(changes.startDate.from!)} to ${formatDate(changes.startDate.to!)}`);
  if (changes?.endDate) lines.push(`End date changed from ${formatDate(changes.endDate.from!)} to ${formatDate(changes.endDate.to!)}`);
  if (changes?.reason) lines.push("Reason changed");
  return lines;
}
</script>

<template>
  <ol class="space-y-4 border-l border-input pl-4">
    <li v-for="event in events" :key="event.id" class="relative text-sm">
      <span class="absolute -left-[1.3rem] top-1.5 size-2 rounded-full bg-primary" aria-hidden="true" />
      <p>
        <span class="font-semibold">{{ VERBS[event.type] }}</span> by <bdi>{{ event.actor.fullName }}</bdi>
      </p>
      <p class="text-xs text-muted-foreground">{{ formatMoment(event.createdAt) }}</p>
      <p v-for="line in describe(event)" :key="line" class="text-muted-foreground">{{ line }}</p>
    </li>
  </ol>
</template>
