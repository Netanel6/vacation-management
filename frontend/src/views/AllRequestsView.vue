<script setup lang="ts">
import { ChevronDown, ChevronRight } from "@lucide/vue";
import { computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { RequestStatus } from "@/api/types";
import CoverageInsight from "@/components/requests/CoverageInsight.vue";
import DecisionActions from "@/components/requests/DecisionActions.vue";
import ListPagination from "@/components/requests/ListPagination.vue";
import RequestDetailsSheet from "@/components/requests/RequestDetailsSheet.vue";
import StatusBadge from "@/components/requests/StatusBadge.vue";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDays, formatRange } from "@/lib/dates";
import { useStore } from "@/store";

const FILTERS: { value?: RequestStatus; label: string }[] = [
  { label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];
const EVERYONE = "everyone";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const store = useStore();
const route = useRoute();
const router = useRouter();
const list = computed(() => store.state.requests);

// The URL holds the filters, the page and the open request, so each of them can be linked and survives a reload.
const status = computed(() => FILTERS.find((filter) => filter.value && filter.value === route.query.status)?.value);
// Anything that is not an id is ignored, so a mistyped link still shows the list.
const userId = computed(() => (typeof route.query.user === "string" && UUID.test(route.query.user) ? route.query.user : undefined));
const page = computed(() => Math.max(1, Math.trunc(Number(route.query.page)) || 1));
const selectedId = computed(() => (typeof route.params.id === "string" ? route.params.id : ""));
const userName = computed(() => list.value.requesters.find((person) => person.id === userId.value)?.fullName);
const filtered = computed(() => Boolean(status.value || userId.value));

const load = () => store.dispatch("requests/fetchAll", { status: status.value, userId: userId.value, page: page.value });
const loadSelected = () => selectedId.value && store.dispatch("requests/fetchOne", selectedId.value);

void store.dispatch("requests/fetchRequesters");
watch([status, userId, page], load, { immediate: true });
watch(selectedId, loadSelected, { immediate: true });

interface Filters {
  status?: RequestStatus;
  user?: string;
  page?: number;
}
const current = (): Filters => ({ status: status.value, user: userId.value, page: page.value });
const go = (query: Filters, id = "") =>
  router.push({
    name: "all-requests",
    params: id ? { id } : {},
    query: { status: query.status, user: query.user, page: query.page && query.page > 1 ? query.page : undefined },
  });
const open = (id: string) => go(current(), id);
const close = () => go(current());
const chooseUser = (value: unknown) => go({ status: status.value, user: value === EVERYONE ? undefined : String(value) });

function refresh() {
  void load();
  void loadSelected();
}

// Following a notification means something changed, so what is behind the sheet is stale too.
watch(() => store.state.notifications.followed, refresh);

const pending = computed(() => (list.value.selected?.status === "PENDING" ? list.value.selected : null));
</script>

<template>
  <h1 class="text-2xl font-bold tracking-tight">All requests</h1>

  <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap gap-1" role="group" aria-label="Filter by status">
      <Button
        v-for="filter in FILTERS"
        :key="filter.label"
        size="sm"
        :variant="filter.value === status ? 'default' : 'ghost'"
        :aria-pressed="filter.value === status"
        @click="go({ status: filter.value, user: userId })"
      >
        {{ filter.label }}
      </Button>
    </div>

    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="outline" size="sm" class="bg-card" :aria-label="`Filter by person: ${userName ?? 'Everyone'}`">
          <bdi>{{ userName ?? "Everyone" }}</bdi>
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="min-w-48 bg-card">
        <DropdownMenuRadioGroup :model-value="userId ?? EVERYONE" @update:model-value="chooseUser">
          <DropdownMenuRadioItem :value="EVERYONE">Everyone</DropdownMenuRadioItem>
          <DropdownMenuRadioItem v-for="person in list.requesters" :key="person.id" :value="person.id">
            <bdi>{{ person.fullName }}</bdi>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <div class="mt-3 overflow-hidden rounded-lg border bg-card">
    <div v-if="list.loading" class="divide-y" aria-busy="true" aria-label="Loading requests">
      <div v-for="row in 5" :key="row" class="flex items-center justify-between gap-4 px-4 py-4">
        <div class="space-y-2">
          <Skeleton class="h-4 w-48" />
          <Skeleton class="h-3 w-28" />
        </div>
        <Skeleton class="h-6 w-20" />
      </div>
    </div>

    <div v-else-if="list.error" role="alert" class="px-6 py-14 text-center">
      <p class="font-semibold">The requests did not load</p>
      <p class="mt-1 text-sm text-muted-foreground">{{ list.error }}</p>
      <Button variant="outline" class="mt-4 bg-card" @click="load">Try again</Button>
    </div>

    <div v-else-if="!list.items.length" class="px-6 py-14 text-center">
      <template v-if="list.total">
        <p class="font-semibold">This page is empty</p>
        <Button variant="outline" class="mt-4 bg-card" @click="go({ status, user: userId })">Go to the first page</Button>
      </template>
      <template v-else-if="filtered">
        <p class="font-semibold">No requests match these filters</p>
        <Button variant="outline" class="mt-4 bg-card" @click="go({})">Clear filters</Button>
      </template>
      <template v-else>
        <p class="font-semibold">No requests yet</p>
        <p class="mt-1 text-sm text-muted-foreground">The team's requests will appear here.</p>
      </template>
    </div>

    <ul v-else class="divide-y">
      <li v-for="request in list.items" :key="request.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
          @click="open(request.id)"
        >
          <span class="min-w-0 flex-1 sm:grid sm:grid-cols-[12rem_1fr] sm:items-center sm:gap-4">
            <bdi class="block truncate font-semibold">{{ request.requester.fullName }}</bdi>
            <span class="block min-w-0">
              <span class="block text-sm tabular-nums">{{ formatRange(request.startDate, request.endDate) }}</span>
              <span class="block truncate text-sm text-muted-foreground">
                {{ formatDays(request.days) }}<template v-if="request.reason">, <bdi>{{ request.reason }}</bdi></template>
              </span>
            </span>
          </span>
          <StatusBadge :status="request.status" />
          <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>

  <ListPagination :page="page" :page-size="list.pageSize" :total="list.total" @change="go({ status, user: userId, page: $event })" />

  <RequestDetailsSheet
    :open="Boolean(selectedId)"
    :request="list.selected"
    :error="list.selectedError"
    show-requester
    @close="close"
    @retry="loadSelected"
  >
    <CoverageInsight
      v-if="pending"
      :start-date="pending.startDate"
      :end-date="pending.endDate"
      :requester-id="pending.requester.id"
    />
    <template v-if="pending" #actions>
      <DecisionActions :request="pending" @changed="refresh" />
    </template>
  </RequestDetailsSheet>
</template>
