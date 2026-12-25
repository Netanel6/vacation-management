<script setup lang="ts">
import { Ban, Check, Clock, X } from "@lucide/vue";
import type { RequestStatus } from "@/api/types";

defineProps<{ status: RequestStatus }>();

// The same language as the calendar: approved in ink, pending in pencil.
const STYLES = {
  PENDING: { label: "Pending", icon: Clock, class: "pencil border-dashed border-pending text-pending" },
  APPROVED: { label: "Approved", icon: Check, class: "border-approved bg-approved text-white" },
  REJECTED: { label: "Rejected", icon: X, class: "border-rejected/40 bg-rejected/5 text-rejected" },
  CANCELLED: { label: "Cancelled", icon: Ban, class: "border-border bg-muted text-muted-foreground" },
};
</script>

<template>
  <span class="inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-semibold" :class="STYLES[status].class">
    <component :is="STYLES[status].icon" class="size-3" aria-hidden="true" />
    {{ STYLES[status].label }}
  </span>
</template>
