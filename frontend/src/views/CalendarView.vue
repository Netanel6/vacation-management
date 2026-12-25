<script setup lang="ts">
import { parseDate } from "@internationalized/date";
import { ChevronLeft, ChevronRight, Plus } from "@lucide/vue";
import { useMediaQuery } from "@vueuse/core";
import { computed, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { CalendarItem } from "@/api/types";
import CalendarEventDialog from "@/components/calendar/CalendarEventDialog.vue";
import CalendarGrid from "@/components/calendar/CalendarGrid.vue";
import CompactCalendar from "@/components/calendar/CompactCalendar.vue";
import VacationList from "@/components/calendar/VacationList.vue";
import RequestFormDialog from "@/components/requests/RequestFormDialog.vue";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { onDay, weekOf, weeksOfMonth } from "@/lib/calendarLayout";
import { businessToday, formatDate, formatRange } from "@/lib/dates";
import { rescueFocus } from "@/lib/focus";
import { useStore } from "@/store";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const store = useStore();
const route = useRoute();
const router = useRouter();
const calendar = computed(() => store.state.calendar);
// Null for a moment after sign-out, while this page is still on screen.
const user = computed(() => store.state.auth.user);
const wide = useMediaQuery("(min-width: 768px)");
const today = businessToday();
// Dragging across days works with a mouse only.
const mouse = useMediaQuery("(pointer: fine)");

// The URL holds the view and the date it shows.
const view = computed(() => (route.query.view === "week" ? "week" : "month"));
const anchor = computed(() => {
  try {
    return parseDate(String(route.query.date));
  } catch {
    return today;
  }
});
const weeks = computed(() => (view.value === "week" ? [weekOf(anchor.value)] : weeksOfMonth(anchor.value)));
const from = computed(() => weeks.value[0][0]);
const to = computed(() => weeks.value[weeks.value.length - 1][6]);
const month = computed(() => (view.value === "month" ? anchor.value.toString().slice(0, 7) : undefined));
const title = computed(() =>
  view.value === "month" ? `${MONTHS[anchor.value.month - 1]} ${anchor.value.year}` : formatRange(from.value, to.value),
);

const load = () => store.dispatch("calendar/fetch", { from: from.value, to: to.value });
watch([from, to], load, { immediate: true });

const show = (next: { view?: string; date?: string }) =>
  router.push({
    name: "calendar",
    query: {
      view: (next.view ?? view.value) === "week" ? "week" : undefined,
      date: "date" in next ? next.date : route.query.date,
    },
  });
const step = (direction: number) =>
  show({
    date: (view.value === "week"
      ? anchor.value.add({ weeks: direction })
      : anchor.value.set({ day: 1 }).add({ months: direction })
    ).toString(),
  });

// A requester picks free days on the calendar: not in the past and not already asked for.
const canRequest = computed(() => user.value?.role === "REQUESTER");
const own = computed(() => calendar.value.items.filter((item) => item.requester.id === user.value?.id));
const isFree = (date: string) => date >= today.toString() && !onDay(own.value, date).length;

const opened = shallowRef<CalendarItem | null>(null);
const listedDay = ref("");
const formOpen = ref(false);
const formDates = ref<{ startDate: string; endDate: string }>();

function request(startDate?: string, endDate = startDate) {
  formDates.value = startDate && endDate ? { startDate, endDate } : undefined;
  formOpen.value = true;
}

function openFromList(item: CalendarItem) {
  listedDay.value = "";
  opened.value = item;
}

async function changed() {
  opened.value = null;
  await load();
  rescueFocus();
}

// On a phone one day is always chosen: today when it is on screen, otherwise the first day of the period.
const chosen = ref("");
const phoneDay = computed(() => {
  const days = weeks.value.flat().filter((date) => !month.value || date.startsWith(month.value));
  if (days.includes(chosen.value)) return chosen.value;
  return days.includes(today.toString()) ? today.toString() : days[0];
});
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h1 class="text-2xl font-bold tracking-tight">Team calendar</h1>
    <Button v-if="canRequest" @click="request()">
      <Plus aria-hidden="true" />
      New request
    </Button>
  </div>

  <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2">
      <Button variant="outline" size="icon" class="bg-card" :aria-label="`Previous ${view}`" @click="step(-1)">
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button variant="outline" class="bg-card" @click="show({ date: undefined })">Today</Button>
      <Button variant="outline" size="icon" class="bg-card" :aria-label="`Next ${view}`" @click="step(1)">
        <ChevronRight aria-hidden="true" />
      </Button>
      <h2 class="ml-1 text-base font-semibold tabular-nums" aria-live="polite">{{ title }}</h2>
    </div>
    <div class="flex gap-1" role="group" aria-label="Calendar view">
      <Button
        v-for="option in ['month', 'week']"
        :key="option"
        size="sm"
        class="capitalize"
        :variant="view === option ? 'default' : 'ghost'"
        :aria-pressed="view === option"
        @click="show({ view: option })"
      >
        {{ option }}
      </Button>
    </div>
  </div>

  <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
    <span class="inline-flex items-center gap-1.5"><span class="h-3 w-6 rounded-sm bg-approved" aria-hidden="true" />Approved</span>
    <span class="inline-flex items-center gap-1.5">
      <span class="pencil h-3 w-6 rounded-sm border border-dashed border-pending" aria-hidden="true" />Pending
    </span>
    <span v-if="canRequest">
      {{
        !wide
          ? "Choose a day to see who is away."
          : mouse
            ? "Choose a free day, or drag across several, to ask for time off."
            : "Choose a free day to ask for time off."
      }}
    </span>
  </div>

  <div class="mt-3">
    <div v-if="calendar.loading" class="rounded-lg border bg-card p-3" aria-busy="true" aria-label="Loading calendar">
      <div class="grid grid-cols-7 gap-2">
        <Skeleton v-for="cell in weeks.flat().length" :key="cell" class="h-12 md:h-24" />
      </div>
    </div>

    <div v-else-if="calendar.error" role="alert" class="rounded-lg border bg-card px-6 py-14 text-center">
      <p class="font-semibold">The calendar did not load</p>
      <p class="mt-1 text-sm text-muted-foreground">{{ calendar.error }}</p>
      <Button variant="outline" class="mt-4 bg-card" @click="load">Try again</Button>
    </div>

    <template v-else>
      <p v-if="!calendar.items.length" class="mb-2 text-sm text-muted-foreground">No vacations in this {{ view }}.</p>
      <CalendarGrid
        v-if="wide"
        :weeks="weeks"
        :items="calendar.items"
        :today="today.toString()"
        :month="month"
        :max-lanes="view === 'month' ? 3 : undefined"
        :is-free="canRequest ? isFree : undefined"
        @open="opened = $event"
        @day="listedDay = $event"
        @select="request"
      />
      <template v-else>
        <CompactCalendar
          :weeks="weeks"
          :items="calendar.items"
          :today="today.toString()"
          :selected="phoneDay"
          :month="month"
          @day="chosen = $event"
        />
        <section class="mt-4" aria-live="polite">
          <div class="mb-2 flex items-center justify-between gap-3">
            <h3 class="text-sm font-semibold tabular-nums">{{ formatDate(phoneDay) }}</h3>
            <Button v-if="canRequest && isFree(phoneDay)" variant="outline" size="sm" class="bg-card" @click="request(phoneDay)">
              Request this day
            </Button>
          </div>
          <VacationList :items="onDay(calendar.items, phoneDay)" @open="opened = $event" />
        </section>
      </template>
    </template>
  </div>

  <Dialog :open="Boolean(listedDay)" @update:open="!$event && (listedDay = '')">
    <DialogContent class="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-card">
      <DialogHeader>
        <DialogTitle>{{ listedDay ? formatDate(listedDay) : "" }}</DialogTitle>
        <DialogDescription>Everyone away on this day</DialogDescription>
      </DialogHeader>
      <VacationList :items="onDay(calendar.items, listedDay)" @open="openFromList" />
    </DialogContent>
  </Dialog>

  <CalendarEventDialog :item="opened" @close="opened = null" @changed="changed" />
  <RequestFormDialog v-model:open="formOpen" :initial-dates="formDates" @saved="load" />
</template>
