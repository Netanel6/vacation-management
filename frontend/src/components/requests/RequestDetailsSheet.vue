<script setup lang="ts">
import type { RequestDetails } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDays, formatMoment, formatRange } from "@/lib/dates";
import { rescueFocus } from "@/lib/focus";
import RequestTimeline from "./RequestTimeline.vue";
import StatusBadge from "./StatusBadge.vue";

defineProps<{ open: boolean; request: RequestDetails | null; error: string | null; showRequester?: boolean }>();
const emit = defineEmits<{ close: []; retry: [] }>();
</script>

<template>
  <Sheet :open="open" @update:open="!$event && emit('close')">
    <SheetContent class="w-full gap-0 overflow-y-auto bg-card sm:max-w-md" @close-auto-focus="rescueFocus">
      <SheetHeader class="border-b p-5">
        <SheetTitle class="text-lg">
          {{ request ? formatRange(request.startDate, request.endDate) : "Request details" }}
        </SheetTitle>
        <SheetDescription>
          <template v-if="request && showRequester"><bdi>{{ request.requester.fullName }}</bdi>, </template>
          {{ request ? formatDays(request.days) : "Dates, status and history of this request" }}
        </SheetDescription>
      </SheetHeader>

      <div v-if="error" class="p-5" role="alert">
        <p class="text-sm text-destructive">{{ error }}</p>
        <Button variant="outline" class="mt-3 bg-card" @click="emit('retry')">Try again</Button>
      </div>

      <div v-else-if="!request" class="space-y-3 p-5" aria-busy="true">
        <Skeleton class="h-6 w-24" />
        <Skeleton class="h-16 w-full" />
        <Skeleton class="h-24 w-full" />
      </div>

      <div v-else class="space-y-6 p-5">
        <StatusBadge :status="request.status" />
        <dl class="space-y-4 text-sm">
          <div>
            <dt class="text-muted-foreground">Reason</dt>
            <dd class="mt-1 whitespace-pre-wrap break-words" dir="auto">{{ request.reason ?? "No reason given" }}</dd>
          </div>
          <div v-if="request.decisionComment">
            <dt class="text-muted-foreground">Validator's comment</dt>
            <dd class="mt-1 whitespace-pre-wrap break-words" dir="auto">{{ request.decisionComment }}</dd>
          </div>
          <div v-if="request.decidedBy">
            <dt class="text-muted-foreground">Decided by</dt>
            <dd class="mt-1">
              <bdi>{{ request.decidedBy.fullName }}</bdi>, {{ formatMoment(request.decidedAt!) }}
            </dd>
          </div>
        </dl>
        <slot />
        <section>
          <h3 class="mb-3 text-sm font-semibold">History</h3>
          <RequestTimeline :events="request.events" />
        </section>
      </div>

      <div v-if="request && $slots.actions" class="mt-auto flex justify-end gap-2 border-t p-5">
        <slot name="actions" />
      </div>
    </SheetContent>
  </Sheet>
</template>
