<script setup lang="ts">
import { ChevronRight, Download, Plus } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { ApiError } from "@/api/client";
import { exportCalendar } from "@/api/requests";
import type { RequestStatus } from "@/api/types";
import CoverageInsight from "@/components/requests/CoverageInsight.vue";
import ListPagination from "@/components/requests/ListPagination.vue";
import RequestDetailsSheet from "@/components/requests/RequestDetailsSheet.vue";
import RequestFormDialog from "@/components/requests/RequestFormDialog.vue";
import StatusBadge from "@/components/requests/StatusBadge.vue";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDays, formatRange } from "@/lib/dates";
import { saveFile } from "@/lib/download";
import { useStore } from "@/store";

const FILTERS: { value?: RequestStatus; label: string }[] = [
  { label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

const store = useStore();
const route = useRoute();
const router = useRouter();
const list = computed(() => store.state.requests);

// The URL holds the filter, the page and the open request, so each of them can be linked and survives a reload.
const status = computed(() => FILTERS.find((filter) => filter.value && filter.value === route.query.status)?.value);
const page = computed(() => Math.max(1, Math.trunc(Number(route.query.page)) || 1));
const selectedId = computed(() => (typeof route.params.id === "string" ? route.params.id : ""));

const load = () => store.dispatch("requests/fetchMine", { status: status.value, page: page.value });
const loadSelected = () => selectedId.value && store.dispatch("requests/fetchOne", selectedId.value);

watch([status, page], load, { immediate: true });
watch(selectedId, loadSelected, { immediate: true });

const go = (query: { status?: RequestStatus; page?: number }, id = "") =>
  router.push({
    name: "my-requests",
    params: id ? { id } : {},
    query: { status: query.status, page: query.page && query.page > 1 ? query.page : undefined },
  });
const open = (id: string) => go({ status: status.value, page: page.value }, id);
const close = () => go({ status: status.value, page: page.value });

const formOpen = ref(false);
const editing = ref(false);
const confirmingCancel = ref(false);

function startNew() {
  editing.value = false;
  formOpen.value = true;
}

function startEdit() {
  editing.value = true;
  formOpen.value = true;
}

function refresh() {
  void load();
  void loadSelected();
}

// Following a notification means something changed, so what is behind the sheet is stale too.
watch(() => store.state.notifications.followed, refresh);

async function saved() {
  // A new request is the newest, so show the top of the unfiltered list.
  if (!editing.value && (status.value || page.value > 1)) await go({});
  else refresh();
}

async function confirmCancel() {
  try {
    await store.dispatch("requests/cancel", selectedId.value);
    toast.success("Request cancelled");
  } catch (error) {
    toast.error(error instanceof ApiError ? error.message : "The request could not be cancelled");
  }
  refresh();
}

const exporting = ref(false);
async function download() {
  exporting.value = true;
  try {
    saveFile(await exportCalendar(), "vacations.ics");
    toast.success("Calendar file downloaded");
  } catch {
    toast.error("The calendar could not be exported. Try again.");
  } finally {
    exporting.value = false;
  }
}

const pending = computed(() => (list.value.selected?.status === "PENDING" ? list.value.selected : null));
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h1 class="text-2xl font-bold tracking-tight">My requests</h1>
    <div class="flex gap-2">
      <Button variant="outline" class="bg-card" :disabled="exporting" title="Download approved leave as a calendar file" @click="download">
        <Download aria-hidden="true" />
        Export .ics
      </Button>
      <Button @click="startNew">
        <Plus aria-hidden="true" />
        New request
      </Button>
    </div>
  </div>

  <div class="mt-5 flex flex-wrap gap-1" role="group" aria-label="Filter by status">
    <Button
      v-for="filter in FILTERS"
      :key="filter.label"
      size="sm"
      :variant="filter.value === status ? 'default' : 'ghost'"
      :aria-pressed="filter.value === status"
      @click="go({ status: filter.value })"
    >
      {{ filter.label }}
    </Button>
  </div>

  <div class="mt-3 overflow-hidden rounded-lg border bg-card">
    <div v-if="list.loading" class="divide-y" aria-busy="true" aria-label="Loading requests">
      <div v-for="row in 4" :key="row" class="flex items-center justify-between gap-4 px-4 py-4">
        <div class="space-y-2">
          <Skeleton class="h-4 w-48" />
          <Skeleton class="h-3 w-28" />
        </div>
        <Skeleton class="h-6 w-20" />
      </div>
    </div>

    <div v-else-if="list.error" role="alert" class="px-6 py-14 text-center">
      <p class="font-semibold">Your requests did not load</p>
      <p class="mt-1 text-sm text-muted-foreground">{{ list.error }}</p>
      <Button variant="outline" class="mt-4 bg-card" @click="load">Try again</Button>
    </div>

    <div v-else-if="!list.items.length" class="px-6 py-14 text-center">
      <template v-if="list.total">
        <p class="font-semibold">This page is empty</p>
        <Button variant="outline" class="mt-4 bg-card" @click="go({ status })">Go to the first page</Button>
      </template>
      <template v-else-if="status">
        <p class="font-semibold">No {{ status.toLowerCase() }} requests</p>
        <Button variant="outline" class="mt-4 bg-card" @click="go({})">Show all requests</Button>
      </template>
      <template v-else>
        <p class="font-semibold">No requests yet</p>
        <p class="mt-1 text-sm text-muted-foreground">Ask for your first days off.</p>
        <Button class="mt-4" @click="startNew">New request</Button>
      </template>
    </div>

    <ul v-else class="divide-y">
      <li v-for="request in list.items" :key="request.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
          @click="open(request.id)"
        >
          <span class="min-w-0 flex-1">
            <span class="block font-semibold tabular-nums">{{ formatRange(request.startDate, request.endDate) }}</span>
            <span class="block truncate text-sm text-muted-foreground">
              {{ formatDays(request.days) }}<template v-if="request.reason">, <bdi>{{ request.reason }}</bdi></template>
            </span>
          </span>
          <StatusBadge :status="request.status" />
          <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>

  <ListPagination :page="page" :page-size="list.pageSize" :total="list.total" @change="go({ status, page: $event })" />

  <RequestDetailsSheet
    :open="Boolean(selectedId)"
    :request="list.selected"
    :error="list.selectedError"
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
      <Button variant="outline" class="bg-card text-destructive" @click="confirmingCancel = true">Cancel request</Button>
      <Button @click="startEdit">Edit</Button>
    </template>
  </RequestDetailsSheet>

  <RequestFormDialog v-model:open="formOpen" :request="editing ? pending : null" @saved="saved" @stale="refresh" />

  <AlertDialog v-model:open="confirmingCancel">
    <AlertDialogContent class="bg-card">
      <AlertDialogHeader>
        <AlertDialogTitle>Cancel this request?</AlertDialogTitle>
        <AlertDialogDescription v-if="pending">
          {{ formatRange(pending.startDate, pending.endDate) }} will no longer be requested. This cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel class="bg-card">Keep request</AlertDialogCancel>
        <AlertDialogAction class="bg-destructive hover:bg-destructive/90" @click="confirmCancel">Cancel request</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
