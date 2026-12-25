<script setup lang="ts">
import { computed } from "vue";
import type { CalendarItem } from "@/api/types";
import CoverageInsight from "@/components/requests/CoverageInsight.vue";
import DecisionActions from "@/components/requests/DecisionActions.vue";
import StatusBadge from "@/components/requests/StatusBadge.vue";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatDays } from "@/lib/dates";
import { useStore } from "@/store";

const props = defineProps<{ item: CalendarItem | null }>();
const emit = defineEmits<{ close: []; changed: [] }>();

const store = useStore();
const user = computed(() => store.state.auth.user);
// Only for showing the controls; the server refuses everyone else.
const canDecide = computed(() => user.value?.role === "VALIDATOR" && props.item?.status === "PENDING");
const details = computed(() => {
  if (!props.item || !user.value) return null;
  if (user.value.role === "VALIDATOR") return { name: "all-requests", params: { id: props.item.id } };
  return props.item.requester.id === user.value.id ? { name: "my-requests", params: { id: props.item.id } } : null;
});
</script>

<template>
  <Dialog :open="Boolean(item)" @update:open="!$event && emit('close')">
    <DialogContent v-if="item" class="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-card">
      <DialogHeader>
        <DialogTitle><bdi>{{ item.requester.fullName }}</bdi></DialogTitle>
        <DialogDescription>Vacation details</DialogDescription>
      </DialogHeader>
      <StatusBadge :status="item.status" class="justify-self-start" />
      <dl class="grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt class="text-muted-foreground">Start date</dt>
          <dd class="mt-1 tabular-nums">{{ formatDate(item.startDate) }}</dd>
        </div>
        <div>
          <dt class="text-muted-foreground">End date</dt>
          <dd class="mt-1 tabular-nums">{{ formatDate(item.endDate) }}</dd>
        </div>
        <div>
          <dt class="text-muted-foreground">Length</dt>
          <dd class="mt-1">{{ formatDays(item.days) }}</dd>
        </div>
      </dl>
      <CoverageInsight v-if="canDecide" :start-date="item.startDate" :end-date="item.endDate" :requester-id="item.requester.id" />
      <RouterLink v-if="details" :to="details" class="justify-self-start text-sm font-semibold text-primary underline">
        Open the full request
      </RouterLink>
      <DialogFooter v-if="canDecide">
        <DecisionActions :request="item" @changed="emit('changed')" />
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
