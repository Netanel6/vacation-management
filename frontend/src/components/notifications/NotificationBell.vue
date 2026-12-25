<script setup lang="ts">
import { Bell } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import type { Notification } from "@/api/types";
import StatusBadge from "@/components/requests/StatusBadge.vue";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatMoment, formatRange } from "@/lib/dates";
import { useStore } from "@/store";

const store = useStore();
const router = useRouter();
const open = ref(false);
const state = computed(() => store.state.notifications);

watch(open, (isOpen) => isOpen && void store.dispatch("notifications/fetch"));

const TITLES = {
  REQUEST_SUBMITTED: "asked for time off",
  REQUEST_APPROVED: "Your request was approved",
  REQUEST_REJECTED: "Your request was rejected",
};

async function follow({ id, readAt, request }: Notification) {
  open.value = false;
  if (!readAt) void store.dispatch("notifications/markRead", [id]);
  const name = store.state.auth.user?.role === "VALIDATOR" ? "all-requests" : "my-requests";
  await router.push({ name, params: { id: request.id } });
  store.commit("notifications/followed");
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        variant="ghost"
        size="icon"
        class="relative"
        :aria-label="state.unreadCount ? `Notifications, ${state.unreadCount} unread` : 'Notifications'"
      >
        <Bell aria-hidden="true" />
        <span
          v-if="state.unreadCount"
          class="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-primary px-1 text-[0.65rem] font-bold leading-4 text-white"
          aria-hidden="true"
        >
          {{ state.unreadCount > 99 ? "99+" : state.unreadCount }}
        </span>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-[min(20rem,calc(100vw-2rem))] bg-card p-0" align="start">
      <div class="flex items-center justify-between gap-3 border-b px-3 py-2">
        <p class="text-sm font-semibold">Notifications</p>
        <!-- Stays in place once everything is read, so focus is not lost with it. -->
        <Button
          variant="ghost"
          size="sm"
          class="aria-disabled:opacity-50"
          :aria-disabled="!state.unreadCount"
          @click="state.unreadCount && store.dispatch('notifications/markRead')"
        >
          Mark all as read
        </Button>
      </div>
      <p v-if="state.loading" class="px-3 py-6 text-center text-sm text-muted-foreground">Loading</p>
      <div v-else-if="state.failed && !state.items.length" role="alert" class="px-3 py-6 text-center text-sm">
        <p class="text-muted-foreground">Notifications did not load</p>
        <Button variant="outline" size="sm" class="mt-2 bg-card" @click="store.dispatch('notifications/fetch')">Try again</Button>
      </div>
      <p v-else-if="!state.items.length" class="px-3 py-6 text-center text-sm text-muted-foreground">Nothing new yet.</p>
      <ul v-else class="max-h-80 divide-y overflow-y-auto">
        <li v-for="item in state.items" :key="item.id">
          <button
            type="button"
            class="flex w-full gap-2 px-3 py-2.5 text-left text-sm outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring"
            @click="follow(item)"
          >
            <span class="mt-1.5 size-2 shrink-0 rounded-full" :class="!item.readAt && 'bg-primary'" aria-hidden="true" />
            <span class="min-w-0">
              <span class="block" :class="!item.readAt && 'font-semibold'">
                <template v-if="item.type === 'REQUEST_SUBMITTED'"><bdi>{{ item.request.requester.fullName }}</bdi>{{ " " }}</template>
                {{ TITLES[item.type] }}
                <span v-if="!item.readAt" class="sr-only">(unread)</span>
              </span>
              <span class="block text-xs tabular-nums text-muted-foreground">
                {{ formatRange(item.request.startDate, item.request.endDate) }}
              </span>
              <span class="block text-xs text-muted-foreground">{{ formatMoment(item.createdAt) }}</span>
              <!-- A submission that no longer waits for a decision says so. -->
              <StatusBadge
                v-if="item.type === 'REQUEST_SUBMITTED' && item.request.status !== 'PENDING'"
                class="mt-1"
                :status="item.request.status"
              />
            </span>
          </button>
        </li>
      </ul>
    </PopoverContent>
  </Popover>
</template>
