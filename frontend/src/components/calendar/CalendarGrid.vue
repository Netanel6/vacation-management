<script setup lang="ts">
import { useEventListener } from "@vueuse/core";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import type { CalendarItem } from "@/api/types";
import { freeRange, layoutWeek, onDay } from "@/lib/calendarLayout";
import { formatDate, formatRange } from "@/lib/dates";

const props = defineProps<{
  /** One week for the week view, several for the month view. */
  weeks: string[][];
  items: CalendarItem[];
  today: string;
  /** `YYYY-MM` of the shown month; days outside it are faded. */
  month?: string;
  /** Vacations beyond this many rows are summed up as "+n more". */
  maxLanes?: number;
  /** Which days can start or continue a new request. Without it no day can be chosen. */
  isFree?: (date: string) => boolean;
}>();
const emit = defineEmits<{ open: [item: CalendarItem]; day: [date: string]; select: [startDate: string, endDate: string] }>();

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const days = computed(() => props.weeks.flat());
const rows = computed(() =>
  props.weeks.map((week) => {
    const segments = layoutWeek(props.items, week);
    const limit = props.maxLanes ?? Infinity;
    const lanes = Math.max(props.maxLanes ?? 6, ...(props.maxLanes ? [] : segments.map((segment) => segment.lane + 1)));
    return {
      week,
      lanes,
      segments: segments.filter((segment) => segment.lane < limit),
      hidden: week.map((date) => onDay(segments.filter((s) => s.lane >= limit).map((s) => s.item), date).length),
    };
  }),
);

// Choosing days: drag with the mouse, or move with the arrows and hold Shift to stretch.
const anchor = ref("");
const cursor = ref("");
const dragging = ref(false);
const selection = computed(() => (anchor.value && props.isFree ? freeRange(anchor.value, cursor.value, props.isFree) : null));
const isSelected = (date: string) => Boolean(selection.value && date >= selection.value[0] && date <= selection.value[1]);

function clear() {
  anchor.value = "";
  dragging.value = false;
}

function commit(from: string, to: string) {
  const range = props.isFree && freeRange(from, to, props.isFree);
  clear();
  if (range) emit("select", ...range);
}

function press(date: string, event: PointerEvent) {
  if (event.pointerType !== "mouse" || event.button !== 0 || !props.isFree?.(date)) return;
  anchor.value = cursor.value = date;
  dragging.value = true;
}

function enter(date: string) {
  // A range cannot jump over a day that is not free, so it stops growing there.
  if (dragging.value && props.isFree && freeRange(anchor.value, date, props.isFree)) cursor.value = date;
}

// A drag that ends on another day; a plain click is handled by the day itself.
useEventListener(window, "pointerup", () => {
  if (!dragging.value) return;
  if (cursor.value !== anchor.value) commit(anchor.value, cursor.value);
  else clear();
});
useEventListener(window, "pointercancel", clear);

// One day at a time is in the Tab order; the arrows move between days.
const focused = ref("");
const tabStop = computed(() =>
  days.value.includes(focused.value) ? focused.value : days.value.includes(props.today) ? props.today : days.value[0],
);
const root = useTemplateRef<HTMLElement>("root");
watch(days, clear);

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

async function key(date: string, event: KeyboardEvent) {
  if (event.key === "Escape") return clear();
  if ((event.key === "Enter" || event.key === " ") && anchor.value) {
    event.preventDefault();
    return commit(anchor.value, cursor.value);
  }
  const step = STEPS[event.key];
  const next = step && days.value[days.value.indexOf(date) + step];
  if (!next) return;
  event.preventDefault();
  if (event.shiftKey && props.isFree?.(anchor.value || date)) {
    if (!anchor.value) anchor.value = date;
    if (!freeRange(anchor.value, next, props.isFree)) return;
    cursor.value = next;
  } else {
    clear();
  }
  focused.value = next;
  await nextTick();
  root.value?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus();
}
</script>

<template>
  <div ref="root" class="select-none overflow-hidden rounded-lg border bg-card">
    <div class="grid grid-cols-7 border-b text-xs font-semibold text-muted-foreground" aria-hidden="true">
      <span v-for="name in WEEKDAYS" :key="name" class="px-2 py-2">{{ name }}</span>
    </div>

    <div
      v-for="row in rows"
      :key="row.week[0]"
      class="grid grid-cols-7 gap-y-1 border-b last:border-b-0"
      :style="{ gridTemplateRows: `2rem repeat(${row.lanes}, 1.5rem) 1.25rem` }"
    >
      <component
        :is="isFree ? 'button' : 'div'"
        v-for="(date, column) in row.week"
        :key="date"
        :type="isFree ? 'button' : undefined"
        :data-date="date"
        class="flex items-start border-r p-1 text-left outline-none last:border-r-0 focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring"
        :class="[
          (column === 5 || column === 6) && 'bg-background',
          isFree?.(date) && 'cursor-pointer hover:bg-accent/60',
          isSelected(date) && '!bg-accent',
        ]"
        :style="{ gridColumn: column + 1, gridRow: '1 / -1' }"
        :tabindex="isFree ? (date === tabStop ? 0 : -1) : undefined"
        :aria-label="isFree ? (isFree(date) ? `Request time off on ${formatDate(date)}` : `${formatDate(date)}, not available`) : undefined"
        :aria-disabled="isFree && !isFree(date) ? true : undefined"
        @pointerdown="press(date, $event)"
        @pointerenter="enter(date)"
        @click="isFree && commit(date, date)"
        @keydown="key(date, $event)"
        @focus="focused = date"
      >
        <span
          class="grid size-6 place-items-center rounded-full text-sm tabular-nums"
          :class="[
            date === today && 'bg-primary font-bold text-white',
            date !== today && month && !date.startsWith(month) && 'text-muted-foreground',
          ]"
          :aria-current="date === today ? 'date' : undefined"
        >
          {{ Number(date.slice(8)) }}
        </span>
      </component>

      <button
        v-for="segment in row.segments"
        :key="segment.item.id"
        type="button"
        class="z-10 mx-0.5 flex min-w-0 items-center rounded-sm border px-1.5 text-left text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring"
        :class="[
          segment.item.status === 'APPROVED'
            ? 'border-approved bg-approved text-white'
            : 'pencil border-dashed border-pending bg-card text-pending',
          segment.startsBefore && 'ml-0 rounded-l-none border-l-0',
          segment.endsAfter && 'mr-0 rounded-r-none border-r-0',
          dragging && 'pointer-events-none',
        ]"
        :style="{ gridColumn: `${segment.start + 1} / span ${segment.span}`, gridRow: segment.lane + 2 }"
        :title="segment.item.requester.fullName"
        :aria-label="`${segment.item.requester.fullName}, ${formatRange(segment.item.startDate, segment.item.endDate)}, ${segment.item.status.toLowerCase()}`"
        @click="emit('open', segment.item)"
      >
        <bdi class="truncate">{{ segment.item.requester.fullName }}</bdi>
      </button>

      <template v-for="(count, column) in row.hidden" :key="`more-${column}`">
        <button
          v-if="count"
          type="button"
          class="z-10 justify-self-start rounded-sm px-2 text-xs font-semibold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          :style="{ gridColumn: column + 1, gridRow: row.lanes + 2 }"
          :aria-label="`${count} more on ${formatDate(row.week[column])}`"
          @click="emit('day', row.week[column])"
        >
          +{{ count }} more
        </button>
      </template>
    </div>
  </div>
</template>
